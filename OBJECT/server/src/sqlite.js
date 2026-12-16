/* ============================================================
   数据库访问层（libSQL 异步客户端，SQLite 兼容）
   - 本地开发 / 单机部署：默认使用 server/data/object.db（file: 本地库）
   - 零成本云端部署：配置 TURSO_DATABASE_URL + TURSO_AUTH_TOKEN 后
     自动切换到 Turso 托管云库（免费托管平台无持久磁盘也不丢数据）
   - 所有上层统一走下面的 all / get / run / batch 异步助手；
     SQL 方言仍是 SQLite，表结构与 scripts/migrate.js 建表脚本一致
   - 数据文件：data/object.db（可用 OBJECT_DB_FILE 覆盖）
   ============================================================ */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@libsql/client'

// esbuild 把函数打包成 CJS 时 import.meta 会退化为空对象，需容错降级
const HERE = (() => {
  try { return path.dirname(fileURLToPath(import.meta.url)) } catch { return process.cwd() }
})()
export const DATA_DIR = process.env.OBJECT_DATA_DIR
  ? path.resolve(process.env.OBJECT_DATA_DIR)
  : path.join(HERE, '..', 'data')
export const DB_FILE = process.env.OBJECT_DB_FILE
  ? path.resolve(process.env.OBJECT_DB_FILE)
  : path.join(DATA_DIR, 'object.db')

const TURSO_URL = String(process.env.TURSO_DATABASE_URL || '').trim()
const TURSO_TOKEN = String(process.env.TURSO_AUTH_TOKEN || '').trim()

/** true = 远程 Turso 云库；false = 本地 SQLite 文件 */
export const USING_TURSO = Boolean(TURSO_URL)
/** 给健康检查 / 日志展示的存储位置（不含任何凭据） */
export const STORAGE_TARGET = USING_TURSO ? 'Turso 云数据库（libSQL）' : DB_FILE

if (!USING_TURSO) {
  const dir = path.dirname(DB_FILE)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

/** 单例 libSQL 客户端（本地 file: 或 Turso libsql://） */
export const client = USING_TURSO
  ? createClient({ url: TURSO_URL, authToken: TURSO_TOKEN || undefined })
  : createClient({ url: `file:${DB_FILE.replace(/\\/g, '/')}` })

/** libSQL 只接受 null/string/number/bigint/ArrayBuffer；这里统一清洗参数 */
const cleanArg = (v) => {
  if (v === undefined) return null
  if (typeof v === 'boolean') return v ? 1 : 0
  if (v instanceof Date) return v.toISOString()
  return v
}
const toArgs = (args) => (args || []).map(cleanArg)

/** 把 libSQL 的 Row 转成普通对象，上层拿到的永远是 { 列名: 值 } */
function toObject(row, columns) {
  const out = {}
  for (const col of columns) out[col] = row[col]
  return out
}

/** 查询多行 */
export async function all(sql, args = []) {
  const res = await client.execute({ sql, args: toArgs(args) })
  return res.rows.map((row) => toObject(row, res.columns))
}

/** 查询首行（没有则 null） */
export async function get(sql, args = []) {
  const res = await client.execute({ sql, args: toArgs(args) })
  return res.rows.length ? toObject(res.rows[0], res.columns) : null
}

/** 执行写语句，返回 { changes, lastInsertRowid } */
export async function run(sql, args = []) {
  const res = await client.execute({ sql, args: toArgs(args) })
  return {
    changes: Number(res.rowsAffected || 0),
    lastInsertRowid: Number(res.lastInsertRowid || 0)
  }
}

/**
 * 原子批量执行多条语句（libSQL 事务批处理，远端一次往返）
 * stmts: [{ sql, args }] 或 [[sql, args]]
 */
export async function batch(stmts) {
  const mapped = stmts.map((s) => Array.isArray(s)
    ? { sql: s[0], args: toArgs(s[1]) }
    : { sql: s.sql, args: toArgs(s.args) })
  return client.batch(mapped, 'write')
}

/* ---------- 幂等建表（主键 / 外键 / 索引一次到位，可重复执行） ---------- */
const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT    NOT NULL UNIQUE,
  passwordHash  TEXT    NOT NULL,
  username      TEXT    NOT NULL UNIQUE,
  displayName   TEXT    NOT NULL DEFAULT '',
  avatar        TEXT    NOT NULL DEFAULT '',
  bio           TEXT    NOT NULL DEFAULT '',
  location      TEXT    NOT NULL DEFAULT '',
  emailVerified INTEGER NOT NULL DEFAULT 0,
  createdAt     TEXT    NOT NULL,
  updatedAt     TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

CREATE TABLE IF NOT EXISTS sessions (
  tokenHash TEXT    PRIMARY KEY,
  userId    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expiresAt TEXT    NOT NULL,
  userAgent TEXT    NOT NULL DEFAULT '',
  createdAt TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user    ON sessions(userId);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expiresAt);

CREATE TABLE IF NOT EXISTS email_codes (
  cacheKey  TEXT    PRIMARY KEY,
  codeHash  TEXT    NOT NULL,
  issuedAt  TEXT    NOT NULL,
  expiresAt TEXT    NOT NULL,
  attempts  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_codes_expiry ON email_codes(expiresAt);

CREATE TABLE IF NOT EXISTS reset_tokens (
  tokenHash TEXT    PRIMARY KEY,
  userId    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expiresAt TEXT    NOT NULL,
  usedAt    TEXT,
  createdAt TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_resets_user ON reset_tokens(userId);

CREATE TABLE IF NOT EXISTS private_collections (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  userId     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT    NOT NULL DEFAULT '',
  objectIds  TEXT    NOT NULL DEFAULT '[]',
  createdAt  TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pcollections_user ON private_collections(userId);

CREATE TABLE IF NOT EXISTS archives (
  userId      INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  objects     TEXT NOT NULL DEFAULT '[]',
  collections TEXT NOT NULL DEFAULT '[]',
  exhibitions TEXT NOT NULL DEFAULT '[]',
  memories    TEXT NOT NULL DEFAULT '[]',
  tags        TEXT NOT NULL DEFAULT '[]',
  activity    TEXT NOT NULL DEFAULT '[]',
  updatedAt   TEXT NOT NULL
);

/* 展览配乐音频本体：Turso/SQLite 的 BLOB 列，按用户 + 展览 id 隔离。
   档案 JSON 里只留元数据，音频不跟着整份档案来回传输。 */
CREATE TABLE IF NOT EXISTS audio_files (
  userId    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key       TEXT    NOT NULL,
  name      TEXT    NOT NULL DEFAULT '',
  mime      TEXT    NOT NULL DEFAULT 'audio/mpeg',
  size      INTEGER NOT NULL DEFAULT 0,
  data      BLOB    NOT NULL,
  createdAt TEXT    NOT NULL,
  updatedAt TEXT    NOT NULL,
  PRIMARY KEY (userId, key)
);

CREATE TABLE IF NOT EXISTS community_posts (
  id          TEXT PRIMARY KEY,
  userId      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  displayName TEXT NOT NULL DEFAULT '',
  avatar      TEXT NOT NULL DEFAULT '',
  content     TEXT NOT NULL,
  topic       TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'published',
  reason      TEXT NOT NULL DEFAULT '',
  createdAt   TEXT NOT NULL,
  updatedAt   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cposts_status ON community_posts(status, createdAt);
CREATE INDEX IF NOT EXISTS idx_cposts_user ON community_posts(userId);

CREATE TABLE IF NOT EXISTS community_comments (
  id          TEXT PRIMARY KEY,
  postId      TEXT NOT NULL,
  userId      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parentId    TEXT,
  displayName TEXT NOT NULL DEFAULT '',
  avatar      TEXT NOT NULL DEFAULT '',
  content     TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'published',
  reason      TEXT NOT NULL DEFAULT '',
  createdAt   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ccomments_post ON community_comments(postId);

CREATE TABLE IF NOT EXISTS community_likes (
  userId     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  targetType TEXT NOT NULL,
  targetId   TEXT NOT NULL,
  createdAt  TEXT NOT NULL,
  PRIMARY KEY (userId, targetType, targetId)
);
CREATE INDEX IF NOT EXISTS idx_clikes_target ON community_likes(targetType, targetId);

CREATE TABLE IF NOT EXISTS community_reports (
  id          TEXT PRIMARY KEY,
  reporterId  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  targetType  TEXT NOT NULL,
  targetId    TEXT NOT NULL,
  reason      TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'pending',
  handledBy   INTEGER,
  handledAt   TEXT,
  createdAt   TEXT NOT NULL,
  UNIQUE (reporterId, targetType, targetId)
);
CREATE INDEX IF NOT EXISTS idx_creports_status ON community_reports(status, createdAt);

CREATE TABLE IF NOT EXISTS social_follows (
  followerId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  followeeId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  createdAt  TEXT NOT NULL,
  PRIMARY KEY (followerId, followeeId)
);
CREATE INDEX IF NOT EXISTS idx_follows_followee ON social_follows(followeeId);

CREATE TABLE IF NOT EXISTS dm_threads (
  id        TEXT PRIMARY KEY,
  ownerId   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  peerId    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  updatedAt TEXT NOT NULL,
  UNIQUE (ownerId, peerId)
);
CREATE TABLE IF NOT EXISTS dm_messages (
  id         TEXT PRIMARY KEY,
  threadId   TEXT NOT NULL REFERENCES dm_threads(id) ON DELETE CASCADE,
  senderId   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  receiverId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content    TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'published',
  reason     TEXT NOT NULL DEFAULT '',
  readAt     TEXT,
  createdAt  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dm_thread_time ON dm_messages(threadId, createdAt);

CREATE TABLE IF NOT EXISTS user_flags (
  userId INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  banned INTEGER NOT NULL DEFAULT 0,
  muted  INTEGER NOT NULL DEFAULT 0,
  note   TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS moderation_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  adminId    INTEGER NOT NULL,
  action     TEXT NOT NULL,
  targetType TEXT NOT NULL DEFAULT '',
  targetId   TEXT NOT NULL DEFAULT '',
  reason     TEXT NOT NULL DEFAULT '',
  createdAt  TEXT NOT NULL
);
`

const SCHEMA_STMTS = SCHEMA_SQL.split(';').map(s => s.trim()).filter(Boolean)

let schemaReady = null

/** 幂等建表：首次调用真正执行，之后复用同一个 Promise（只跑一次） */
export function initSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      // 本地文件库显式开外键；远程 Turso 默认开启，失败也不阻塞建表
      try { await client.execute('PRAGMA foreign_keys = ON') } catch (e) { /* ignore */ }
      try { await client.execute('PRAGMA busy_timeout = 5000') } catch (e) { /* ignore */ }
      await client.batch(SCHEMA_STMTS.map(sql => ({ sql, args: [] })), 'write')
    })().catch((e) => { schemaReady = null; throw e })
  }
  return schemaReady
}
