/* ============================================================
   存储适配层（SQLite 实现，接口与文件版完全一致）
   - 保留旧的「space + table」接口：accountStore.js / routes/archive.js
     的调用方式与返回形状都不变，无需改动上层
   - 重要：写回采用 diff + UPSERT，绝不整表 DELETE 后重建。
     否则 users 表被清空会经外键级联删掉 sessions，导致用户被登出。
   ============================================================ */
import { db, DATA_DIR } from './sqlite.js'

export { DATA_DIR }
export const AUTH_SPACE = 'auth'
export const archiveSpace = (userId) => String(userId)

const parseJson = (v, fallback) => {
  if (v == null) return fallback
  try { return JSON.parse(v) } catch { return fallback }
}

/* ---------- 行 ↔ 旧版对象形状 ---------- */
const hydrateUser = (r) => r ? { ...r, emailVerified: Number(r.emailVerified) === 1 } : r
const hydrateCol = (r) => r ? { ...r, objectIds: parseJson(r.objectIds, []) } : r
const dehydrateUser = (u) => {
  const o = { ...u }
  if ('emailVerified' in o) o.emailVerified = o.emailVerified ? 1 : 0
  return o
}
const dehydrateCol = (c) => {
  const o = { ...c }
  if ('objectIds' in o) o.objectIds = JSON.stringify(o.objectIds || [])
  return o
}

/** 读取认证空间，还原成旧版内存对象形状（codes 是字典，其余是数组） */
function loadAuthState() {
  return {
    users: db.prepare('SELECT * FROM users').all().map(hydrateUser),
    sessions: db.prepare('SELECT * FROM sessions').all(),
    codes: Object.fromEntries(db.prepare('SELECT * FROM email_codes').all().map(r => [r.cacheKey, { ...r }])),
    resets: db.prepare('SELECT * FROM reset_tokens').all(),
    collections: db.prepare('SELECT * FROM private_collections').all().map(hydrateCol)
  }
}

export function read(space, table) {
  if (space !== AUTH_SPACE) return []
  const s = loadAuthState()
  if (!(table in s)) return []
  return s[table]
}

export function readObject(space) {
  return space === AUTH_SPACE ? loadAuthState() : {}
}

/** 只保留 SQL 里实际用到的命名参数，避免 node:sqlite 报 Unknown named parameter */
function pickParams(sql, row) {
  const out = {}
  for (const m of sql.matchAll(/@([A-Za-z_]\w*)/g)) {
    const k = m[1]
    if (k in row) out[k] = row[k]
    else throw new Error(`SQL 缺少参数 @${k}`)
  }
  return out
}

/** 增量同步单表：存在则更新、不存在则插入、内存里删掉的才删除 */
function syncTable(table, idCol, rows, insertSql, updateSql, dehydrate = (x) => x) {
  const existing = db.prepare(`SELECT ${idCol} AS k FROM ${table}`).all().map(r => String(r.k))
  const have = new Set(existing)
  const keep = new Set()
  const ins = db.prepare(insertSql)
  const upd = db.prepare(updateSql)
  for (const raw of rows) {
    const row = dehydrate(raw)
    const key = String(row[idCol])
    keep.add(key)
    if (have.has(key)) upd.run(pickParams(updateSql, row))
    else ins.run(pickParams(insertSql, row))
  }
  const del = db.prepare(`DELETE FROM ${table} WHERE ${idCol} = ?`)
  for (const key of existing) if (!keep.has(key)) del.run(key)
}

/**
 * 在 auth 空间上同步变更：fn 拿到与旧版一致的可变对象，
 * 变更后整体写回数据库（事务保证原子性；fn 抛错则回滚）。
 */
export function write(space, fn) {
  if (space !== AUTH_SPACE) throw new Error(`write 不支持的空间: ${space}`)
  const data = loadAuthState()
  const out = fn(data)
  db.exec('BEGIN IMMEDIATE')
  try {
    syncTable('users', 'id', data.users,
      `INSERT INTO users(id,email,passwordHash,username,displayName,avatar,bio,location,emailVerified,createdAt,updatedAt)
       VALUES(@id,@email,@passwordHash,@username,@displayName,@avatar,@bio,@location,@emailVerified,@createdAt,@updatedAt)`,
      `UPDATE users SET email=@email,passwordHash=@passwordHash,username=@username,displayName=@displayName,
       avatar=@avatar,bio=@bio,location=@location,emailVerified=@emailVerified,updatedAt=@updatedAt WHERE id=@id`,
      dehydrateUser)

    syncTable('sessions', 'tokenHash', data.sessions,
      `INSERT INTO sessions(tokenHash,userId,expiresAt,userAgent,createdAt) VALUES(@tokenHash,@userId,@expiresAt,@userAgent,@createdAt)`,
      `UPDATE sessions SET userId=@userId,expiresAt=@expiresAt,userAgent=@userAgent WHERE tokenHash=@tokenHash`)

    syncTable('email_codes', 'cacheKey', Object.entries(data.codes || {}).map(([k, v]) => ({ cacheKey: k, ...v })),
      `INSERT INTO email_codes(cacheKey,codeHash,issuedAt,expiresAt,attempts) VALUES(@cacheKey,@codeHash,@issuedAt,@expiresAt,@attempts)`,
      `UPDATE email_codes SET codeHash=@codeHash,issuedAt=@issuedAt,expiresAt=@expiresAt,attempts=@attempts WHERE cacheKey=@cacheKey`)

    syncTable('reset_tokens', 'tokenHash', data.resets,
      `INSERT INTO reset_tokens(tokenHash,userId,expiresAt,usedAt,createdAt) VALUES(@tokenHash,@userId,@expiresAt,@usedAt,@createdAt)`,
      `UPDATE reset_tokens SET usedAt=@usedAt WHERE tokenHash=@tokenHash`)

    syncTable('private_collections', 'id', data.collections,
      `INSERT INTO private_collections(id,userId,title,objectIds,createdAt) VALUES(@id,@userId,@title,@objectIds,@createdAt)`,
      `UPDATE private_collections SET title=@title,objectIds=@objectIds WHERE id=@id`,
      dehydrateCol)

    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
  return out
}

/** 自增序列：从真实表当前最大 id 推导，重启后继续递增 */
export function nextSeq(data, key) {
  const map = { user: 'users', pcol: 'private_collections' }
  const table = map[key]
  if (table) return Number(db.prepare(`SELECT COALESCE(MAX(id),0) AS m FROM ${table}`).get().m) + 1
  data.seq = data.seq || {}
  data.seq[key] = (Number(data.seq[key]) || 0) + 1
  return data.seq[key]
}

/* ---------- 档案：SQLite archives 表（六个 JSON 列） ---------- */
export function emptyArchive() {
  return { objects: [], collections: [], exhibitions: [], memories: [], tags: [], activity: [] }
}

const ARCHIVE_COLS = ['objects', 'collections', 'exhibitions', 'memories', 'tags', 'activity']

export function readArchive(userId) {
  const row = db.prepare('SELECT * FROM archives WHERE userId = ?').get(String(userId))
  const base = emptyArchive()
  if (!row) return base
  for (const k of ARCHIVE_COLS) base[k] = parseJson(row[k], [])
  return base
}

/** 整体写入档案（upsert），保持原子性 */
export function writeArchive(userId, payload) {
  const cols = ARCHIVE_COLS.map(k => JSON.stringify(Array.isArray(payload[k]) ? payload[k] : []))
  db.prepare(`
    INSERT INTO archives(userId,objects,collections,exhibitions,memories,tags,activity,updatedAt)
    VALUES(?,?,?,?,?,?,?,?)
    ON CONFLICT(userId) DO UPDATE SET
      objects=excluded.objects, collections=excluded.collections,
      exhibitions=excluded.exhibitions, memories=excluded.memories,
      tags=excluded.tags, activity=excluded.activity, updatedAt=excluded.updatedAt
  `).run(String(userId), ...cols, new Date().toISOString())
}

/** readArchive 后 mutate 再 writeArchive；archive 路由改用 writeArchive */
export function mutateArchive(userId, fn) {
  const data = readArchive(userId)
  const out = fn(data)
  writeArchive(userId, data)
  return out
}
