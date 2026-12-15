/* ============================================================
   账号存储（本地持久化实现，接口与 MySQL 版完全一致）
   安全约定：
   - 只存 Argon2id 密码哈希，绝不存明文
   - 会话 / 验证码 / 重置令牌只存 SHA-256 摘要，明文只在下发时出现一次
   - 验证码、重置令牌都有 expiresAt，且校验时强制检查（过期即作废）
   - 重置令牌一次性（usedAt），验证码有尝试次数上限
   - 所有私有数据按 userId 取，绝不采信请求体里的 userId
   存储：服务端 data/ 目录下的 JSON 文件，原子写入，重启不丢。
   ============================================================ */
import crypto from 'node:crypto'
import { read, write, nextSeq, AUTH_SPACE } from './storage.js'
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
const afterMs = (seconds) => new Date(nowMs() + seconds * 1000).toISOString()
const expired = (isoStr) => !isoStr || new Date(isoStr).getTime() <= nowMs()

export const normalizeEmail = (v) => String(v || '').trim().toLowerCase()
export function validEmail(v) {
  const e = normalizeEmail(v)
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 254
}

/* ---------- 用户 ---------- */
const mapUser = (row) => row ? { ...row } : null

export async function findUserByEmail(email) {
  const e = normalizeEmail(email)
  return mapUser(read(AUTH_SPACE, 'users').find(u => u.email === e) || null)
}
export async function findUserById(id) {
  return mapUser(read(AUTH_SPACE, 'users').find(u => String(u.id) === String(id)) || null)
}

/** 创建用户；邮箱已存在返回 null。用户名为 @邮箱前缀，撞名自动加后缀 */
export async function createUser({ email, passwordHash, displayName }) {
  const e = normalizeEmail(email)
  if (await findUserByEmail(e)) return null
  const prefix = e.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 24) || 'user'
  const name = String(displayName || '').trim().slice(0, 32) || prefix
  let username = `@${prefix}`
  for (let attempt = 0; attempt < 6; attempt++) {
    const result = write(AUTH_SPACE, (db) => {
      if (!Array.isArray(db.users)) db.users = []
      if (db.users.some(u => u.email === e)) return { taken: true }
      if (db.users.some(u => u.username === username)) return { clash: true }
      const id = nextSeq(db, 'user')
      const ts = new Date().toISOString()
      const user = {
        id, email: e, passwordHash, username, displayName: name,
        avatar: '', bio: '', location: '', emailVerified: false,
        createdAt: ts, updatedAt: ts
      }
      db.users.push(user)
      return { user }
    })
    if (result.taken) return null
    if (result.clash) { username = `@${prefix}${crypto.randomBytes(2).toString('hex')}`; continue }
    return result.user
  }
  throw new Error('无法生成唯一用户名')
}

const PATCHABLE = ['displayName', 'username', 'avatar', 'bio', 'location', 'emailVerified', 'passwordHash']
export async function updateUser(id, patch) {
  write(AUTH_SPACE, (db) => {
    const u = (db.users || []).find(x => String(x.id) === String(id))
    if (!u) return
    for (const k of PATCHABLE) if (k in patch) u[k] = patch[k]
    u.updatedAt = new Date().toISOString()
  })
  return findUserById(id)
}

/** 返回给前端的公开字段：绝不含 passwordHash */
export function publicUser(u) {
  if (!u) return null
  return {
    id: u.id, email: u.email, displayName: u.displayName, username: u.username,
    avatar: u.avatar || '', bio: u.bio || '', location: u.location || '',
    emailVerified: Boolean(u.emailVerified), createdAt: u.createdAt,
    isAdmin: isAdminEmail(u.email)
  }
}

/* ---------- 会话（服务端持有，前端只有 HttpOnly cookie） ---------- */
export async function createSession(userId, meta = {}) {
  const token = randomToken()
  const tokenHash = sha256(token)
  write(AUTH_SPACE, (db) => {
    if (!Array.isArray(db.sessions)) db.sessions = []
    db.sessions.push({
      tokenHash, userId, expiresAt: afterMs(TTL.session),
      userAgent: String(meta.userAgent || '').slice(0, 200), createdAt: new Date().toISOString()
    })
  })
  return { token, tokenHash }
}

/** 解析会话：过期 / 用户不存在即清掉 */
export async function resolveSession(token) {
  if (!token) return null
  const tokenHash = sha256(token)
  const hit = write(AUTH_SPACE, (db) => {
    if (!Array.isArray(db.sessions)) db.sessions = []
    const s = db.sessions.find(x => x.tokenHash === tokenHash)
    const user = s ? (db.users || []).find(u => String(u.id) === String(s.userId)) : null
    const valid = Boolean(s && user && !expired(s.expiresAt))
    // 顺手清理所有已过期会话，但保留当前仍有效的 token
    db.sessions = db.sessions.filter(x => !expired(x.expiresAt))
    return valid ? { session: { tokenHash: s.tokenHash, expiresAt: s.expiresAt }, user: mapUser(user) } : null
  })
  return hit
}

export async function revokeSession(token) {
  if (!token) return
  const tokenHash = sha256(token)
  write(AUTH_SPACE, (db) => { db.sessions = (db.sessions || []).filter(s => s.tokenHash !== tokenHash) })
}

export async function revokeUserSessions(userId) {
  write(AUTH_SPACE, (db) => {
    db.sessions = (db.sessions || []).filter(s => String(s.userId) !== String(userId))
  })
}

/* ---------- 邮箱验证码（有过期 / 尝试次数 / 重发冷却） ---------- */
export async function issueCode(email, purpose) {
  const e = normalizeEmail(email)
  const key = `${e}::${purpose}`
  const prev = write(AUTH_SPACE, (db) => {
    if (!db.codes || typeof db.codes !== 'object') db.codes = {}
    return db.codes[key] || null
  })
  if (prev) {
    const ago = Math.floor((nowMs() - new Date(prev.issuedAt).getTime()) / 1000)
    if (ago < TTL.resend) return { ok: false, error: '发送太频繁，请稍后再试', retryAfter: TTL.resend - ago }
  }
  const code = randomCode()
  const codeHash = sha256(`${e}:${purpose}:${code}`)
  write(AUTH_SPACE, (db) => {
    if (!db.codes || typeof db.codes !== 'object') db.codes = {}
    db.codes[key] = { codeHash, issuedAt: new Date().toISOString(), expiresAt: afterMs(TTL.code), attempts: 0 }
  })
  return { ok: true, code, expiresIn: TTL.code }
}

/** 校验并消费验证码；返回 { ok, error } —— 过期即作废 */
export async function consumeCode(email, purpose, input) {
  const e = normalizeEmail(email)
  const key = `${e}::${purpose}`
  const rec = write(AUTH_SPACE, (db) => {
    if (!db.codes || typeof db.codes !== 'object') db.codes = {}
    return db.codes[key] || null
  })
  if (!rec) return { ok: false, error: '请先获取验证码' }
  if (expired(rec.expiresAt)) {
    write(AUTH_SPACE, (db) => { delete db.codes[key] })
    return { ok: false, error: '验证码已过期，请重新获取' }
  }
  if (Number(rec.attempts) >= MAX_CODE_ATTEMPTS) {
    write(AUTH_SPACE, (db) => { delete db.codes[key] })
    return { ok: false, error: '尝试次数过多，请重新获取验证码' }
  }
  const guess = crypto.createHash('sha256').update(`${e}:${purpose}:${String(input || '')}`).digest()
  let matched = false
  try { matched = crypto.timingSafeEqual(Buffer.from(rec.codeHash, 'hex'), guess) } catch (e) { matched = false }
  if (!matched) {
    write(AUTH_SPACE, (db) => { if (db.codes[key]) db.codes[key].attempts = Number(db.codes[key].attempts || 0) + 1 })
    return { ok: false, error: `验证码不正确，还可尝试 ${MAX_CODE_ATTEMPTS - Number(rec.attempts) - 1} 次` }
  }
  write(AUTH_SPACE, (db) => { delete db.codes[key] }) // 一次性
  return { ok: true }
}

/* ---------- 密码重置令牌（有过期 / 一次性） ---------- */
export async function issueResetToken(userId) {
  const token = randomToken()
  write(AUTH_SPACE, (db) => {
    if (!Array.isArray(db.resets)) db.resets = []
    db.resets.push({ tokenHash: sha256(token), userId, expiresAt: afterMs(TTL.reset), usedAt: null, createdAt: new Date().toISOString() })
  })
  return { token, expiresIn: TTL.reset }
}

/** 原子消费：只有「未使用且未过期」的一次会生效，防并发重放 */
export async function consumeResetToken(token) {
  if (!token) return null
  const tokenHash = sha256(token)
  const user = write(AUTH_SPACE, (db) => {
    if (!Array.isArray(db.resets)) db.resets = []
    const rec = db.resets.find(r => r.tokenHash === tokenHash)
    if (!rec || rec.usedAt || expired(rec.expiresAt)) return null
    rec.usedAt = new Date().toISOString()
    return mapUser((db.users || []).find(u => String(u.id) === String(rec.userId)) || null)
  })
  return user
}

/* ---------- 私人收藏（服务端按 userId 隔离，前端无法指定他人） ---------- */
const mapPrivate = (row) => ({
  id: row.id, userId: row.userId, title: row.title,
  objectIds: Array.isArray(row.objectIds) ? row.objectIds : [],
  createdAt: row.createdAt
})

export async function listPrivateCollections(userId) {
  return read(AUTH_SPACE, 'collections')
    .filter(c => String(c.userId) === String(userId))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .map(mapPrivate)
}

export async function addPrivateCollection(userId, title) {
  const t = String(title || '新清单').trim().slice(0, 80) || '新清单'
  return write(AUTH_SPACE, (db) => {
    if (!Array.isArray(db.collections)) db.collections = []
    const c = { id: nextSeq(db, 'pcol'), userId, title: t, objectIds: [], createdAt: new Date().toISOString() }
    db.collections.push(c)
    return mapPrivate(c)
  })
}

export async function removePrivateCollection(userId, id) {
  return write(AUTH_SPACE, (db) => {
    const before = (db.collections || []).length
    db.collections = (db.collections || []).filter(c => !(String(c.id) === String(id) && String(c.userId) === String(userId)))
    return before !== db.collections.length
  })
}

/* 定期清理过期记录（会话 / 验证码 / 重置令牌） */
const CLEANUP_MS = 10 * 60 * 1000
setInterval(() => {
  try {
    write(AUTH_SPACE, (db) => {
      if (Array.isArray(db.sessions)) db.sessions = db.sessions.filter(s => !expired(s.expiresAt))
      if (db.codes && typeof db.codes === 'object') {
        for (const [k, v] of Object.entries(db.codes)) if (expired(v.expiresAt)) delete db.codes[k]
      }
      if (Array.isArray(db.resets)) db.resets = db.resets.filter(r => !r.usedAt && !expired(r.expiresAt))
    })
  } catch (e) { /* 清理失败不影响主流程 */ }
}, CLEANUP_MS).unref()
