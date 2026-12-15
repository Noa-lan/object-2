/* ============================================================
   账号存储（libSQL 异步实现，接口与旧版完全一致）
   安全约定：
   - 只存 Argon2id 密码哈希，绝不存明文
   - 会话 / 验证码 / 重置令牌只存 SHA-256 摘要，明文只在下发时出现一次
   - 验证码、重置令牌都有 expiresAt，且校验时强制检查（过期即作废）
   - 重置令牌一次性（usedAt），验证码有尝试次数上限
   - 所有私有数据按 userId 取，绝不采信请求体里的 userId
   存储：本地 SQLite 文件或 Turso 云库（见 sqlite.js）
   ============================================================ */
import crypto from 'node:crypto'
import { get, all, run } from './sqlite.js'
import { isAdminEmail } from './admin.js'

const S = (name, def) => {
  const n = Number(process.env[name])
  return Number.isFinite(n) && n > 0 ? n : def
}
export const TTL = {
  session: S('AUTH_SESSION_TTL_SECONDS', 7 * 86400),
  code: S('AUTH_CODE_TTL_SECONDS', 600),
  reset: S('AUTH_RESET_TTL_SECONDS', 1800),
  resend: S('AUTH_CODE_RESEND_SECONDS', 60)
}
const MAX_CODE_ATTEMPTS = 5

const sha256 = (v) => crypto.createHash('sha256').update(String(v)).digest('hex')
const randomToken = () => crypto.randomBytes(32).toString('base64url')
const randomCode = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0')
const nowMs = () => Date.now()
const nowIso = () => new Date().toISOString()
const afterMs = (seconds) => new Date(nowMs() + seconds * 1000).toISOString()
const expired = (isoStr) => !isoStr || new Date(isoStr).getTime() <= nowMs()
const idArg = (id) => (Number.isFinite(Number(id)) ? Number(id) : String(id))

export const normalizeEmail = (v) => String(v || '').trim().toLowerCase()
export function validEmail(v) {
  const e = normalizeEmail(v)
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 254
}

/* ---------- 用户 ---------- */
const mapUser = (row) => row ? { ...row } : null

export async function findUserByEmail(email) {
  const e = normalizeEmail(email)
  const row = await get('SELECT * FROM users WHERE email = ?', [e])
  return mapUser(row)
}
export async function findUserById(id) {
  const row = await get('SELECT * FROM users WHERE id = ?', [idArg(id)])
  return mapUser(row)
}

/** 创建用户；邮箱已存在返回 null。用户名为 @邮箱前缀，撞名自动加后缀 */
export async function createUser({ email, passwordHash, displayName }) {
  const e = normalizeEmail(email)
  if (await findUserByEmail(e)) return null
  const prefix = e.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 24) || 'user'
  const name = String(displayName || '').trim().slice(0, 32) || prefix
  let username = `@${prefix}`
  for (let attempt = 0; attempt < 6; attempt++) {
    const ts = nowIso()
    try {
      const info = await run(`
        INSERT INTO users(email,passwordHash,username,displayName,avatar,bio,location,emailVerified,createdAt,updatedAt)
        VALUES(?,?,?,?,?,?,?,?,?,?)
      `, [e, passwordHash, username, name, '', '', '', 0, ts, ts])
      return await findUserById(info.lastInsertRowid)
    } catch (err) {
      const msg = String(err?.message || err)
      if (/users\.email/i.test(msg)) return null // 并发注册同一邮箱
      if (/users\.username/i.test(msg)) { username = `@${prefix}${crypto.randomBytes(2).toString('hex')}`; continue }
      throw err
    }
  }
  throw new Error('无法生成唯一用户名')
}

const PATCHABLE = ['displayName', 'username', 'avatar', 'bio', 'location', 'emailVerified', 'passwordHash']
export async function updateUser(id, patch) {
  const sets = []
  const args = []
  for (const k of PATCHABLE) {
    if (patch && k in patch) {
      sets.push(`${k} = ?`)
      args.push(k === 'emailVerified' ? (patch[k] ? 1 : 0) : (patch[k] ?? ''))
    }
  }
  if (sets.length) {
    sets.push('updatedAt = ?')
    args.push(nowIso(), idArg(id))
    await run(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, args)
  }
  return findUserById(id)
}

/** 返回给前端的公开字段：绝不含 passwordHash */
export function publicUser(u) {
  if (!u) return null
  return {
    id: u.id, email: u.email, displayName: u.displayName, username: u.username,
    avatar: u.avatar || '', bio: u.bio || '', location: u.location || '',
    emailVerified: Boolean(Number(u.emailVerified)), createdAt: u.createdAt,
    isAdmin: isAdminEmail(u.email)
  }
}

/* ---------- 会话（服务端持有，前端只有 HttpOnly cookie） ---------- */
export async function createSession(userId, meta = {}) {
  const token = randomToken()
  const tokenHash = sha256(token)
  await run(`
    INSERT INTO sessions(tokenHash,userId,expiresAt,userAgent,createdAt) VALUES(?,?,?,?,?)
  `, [tokenHash, idArg(userId), afterMs(TTL.session), String(meta.userAgent || '').slice(0, 200), nowIso()])
  return { token, tokenHash }
}

let resolveHits = 0

/** 解析会话：过期 / 用户不存在即清掉 */
export async function resolveSession(token) {
  if (!token) return null
  const tokenHash = sha256(token)
  const s = await get('SELECT tokenHash, userId, expiresAt FROM sessions WHERE tokenHash = ?', [tokenHash])
  if (!s || expired(s.expiresAt)) {
    if (s) await run('DELETE FROM sessions WHERE tokenHash = ?', [tokenHash]).catch(() => {})
    return null
  }
  const user = await findUserById(s.userId)
  if (!user) {
    await run('DELETE FROM sessions WHERE tokenHash = ?', [tokenHash]).catch(() => {})
    return null
  }
  // 抽样顺手清理过期会话，避免每次请求都写库（云数据库按行计费）
  if (++resolveHits % 100 === 0) {
    run('DELETE FROM sessions WHERE expiresAt <= ?', [nowIso()]).catch(() => {})
  }
  return { session: { tokenHash: s.tokenHash, expiresAt: s.expiresAt }, user }
}

export async function revokeSession(token) {
  if (!token) return
  await run('DELETE FROM sessions WHERE tokenHash = ?', [sha256(token)])
}

export async function revokeUserSessions(userId) {
  await run('DELETE FROM sessions WHERE userId = ?', [idArg(userId)])
}

/* ---------- 邮箱验证码（有过期 / 尝试次数 / 重发冷却） ---------- */
export async function issueCode(email, purpose) {
  const e = normalizeEmail(email)
  const key = `${e}::${purpose}`
  const prev = await get('SELECT issuedAt FROM email_codes WHERE cacheKey = ?', [key])
  if (prev) {
    const ago = Math.floor((nowMs() - new Date(prev.issuedAt).getTime()) / 1000)
    if (ago < TTL.resend) return { ok: false, error: '发送太频繁，请稍后再试', retryAfter: TTL.resend - ago }
  }
  const code = randomCode()
  const codeHash = sha256(`${e}:${purpose}:${code}`)
  const ts = nowIso()
  await run(`
    INSERT INTO email_codes(cacheKey,codeHash,issuedAt,expiresAt,attempts) VALUES(?,?,?,?,0)
    ON CONFLICT(cacheKey) DO UPDATE SET
      codeHash=excluded.codeHash, issuedAt=excluded.issuedAt, expiresAt=excluded.expiresAt, attempts=0
  `, [key, codeHash, ts, afterMs(TTL.code)])
  return { ok: true, code, expiresIn: TTL.code }
}

/** 校验并消费验证码；返回 { ok, error } —— 过期即作废 */
export async function consumeCode(email, purpose, input) {
  const e = normalizeEmail(email)
  const key = `${e}::${purpose}`
  const rec = await get('SELECT * FROM email_codes WHERE cacheKey = ?', [key])
  if (!rec) return { ok: false, error: '请先获取验证码' }
  if (expired(rec.expiresAt)) {
    await run('DELETE FROM email_codes WHERE cacheKey = ?', [key])
    return { ok: false, error: '验证码已过期，请重新获取' }
  }
  if (Number(rec.attempts) >= MAX_CODE_ATTEMPTS) {
    await run('DELETE FROM email_codes WHERE cacheKey = ?', [key])
    return { ok: false, error: '尝试次数过多，请重新获取验证码' }
  }
  const guess = crypto.createHash('sha256').update(`${e}:${purpose}:${String(input || '')}`).digest()
  let matched = false
  try { matched = crypto.timingSafeEqual(Buffer.from(rec.codeHash, 'hex'), guess) } catch (err) { matched = false }
  if (!matched) {
    await run('UPDATE email_codes SET attempts = attempts + 1 WHERE cacheKey = ?', [key])
    return { ok: false, error: `验证码不正确，还可尝试 ${MAX_CODE_ATTEMPTS - Number(rec.attempts) - 1} 次` }
  }
  await run('DELETE FROM email_codes WHERE cacheKey = ?', [key]) // 一次性
  return { ok: true }
}

/* ---------- 密码重置令牌（有过期 / 一次性） ---------- */
export async function issueResetToken(userId) {
  const token = randomToken()
  await run(`
    INSERT INTO reset_tokens(tokenHash,userId,expiresAt,usedAt,createdAt) VALUES(?,?,?,NULL,?)
  `, [sha256(token), idArg(userId), afterMs(TTL.reset), nowIso()])
  return { token, expiresIn: TTL.reset }
}

/** 原子消费：只有「未使用且未过期」的一次会生效，防并发重放 */
export async function consumeResetToken(token) {
  if (!token) return null
  const tokenHash = sha256(token)
  const rec = await get('SELECT userId, expiresAt, usedAt FROM reset_tokens WHERE tokenHash = ?', [tokenHash])
  if (!rec || rec.usedAt || expired(rec.expiresAt)) return null
  const upd = await run(`
    UPDATE reset_tokens SET usedAt = ? WHERE tokenHash = ? AND usedAt IS NULL AND expiresAt > ?
  `, [nowIso(), tokenHash, nowIso()])
  if (!upd.changes) return null
  return findUserById(rec.userId)
}

/* ---------- 私人收藏（服务端按 userId 隔离，前端无法指定他人） ---------- */
const parseIds = (v) => {
  if (Array.isArray(v)) return v
  try { return JSON.parse(v || '[]') } catch (e) { return [] }
}
const mapPrivate = (row) => ({
  id: row.id, userId: row.userId, title: row.title,
  objectIds: parseIds(row.objectIds),
  createdAt: row.createdAt
})

export async function listPrivateCollections(userId) {
  const rows = await all('SELECT * FROM private_collections WHERE userId = ? ORDER BY createdAt DESC', [idArg(userId)])
  return rows.map(mapPrivate)
}

export async function addPrivateCollection(userId, title) {
  const t = String(title || '新清单').trim().slice(0, 80) || '新清单'
  const ts = nowIso()
  const info = await run('INSERT INTO private_collections(userId,title,objectIds,createdAt) VALUES(?,?,?,?)',
    [idArg(userId), t, '[]', ts])
  return { id: info.lastInsertRowid, userId: Number(userId), title: t, objectIds: [], createdAt: ts }
}

export async function removePrivateCollection(userId, id) {
  const info = await run('DELETE FROM private_collections WHERE id = ? AND userId = ?', [idArg(id), idArg(userId)])
  return info.changes > 0
}

/* 定期清理过期记录（会话 / 验证码 / 重置令牌）；失败不影响主流程 */
const CLEANUP_MS = 10 * 60 * 1000
setInterval(() => {
  const now = nowIso()
  Promise.allSettled([
    run('DELETE FROM sessions WHERE expiresAt <= ?', [now]),
    run('DELETE FROM email_codes WHERE expiresAt <= ?', [now]),
    run('DELETE FROM reset_tokens WHERE expiresAt <= ?', [now])
  ]).catch(() => {})
}, CLEANUP_MS).unref?.()
