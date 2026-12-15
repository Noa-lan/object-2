/* ============================================================
   MySQL 连接层（mysql2/promise 连接池）
   - 只有 DB_HOST / DB_USER / DB_DATABASE 齐全才启用
   - 任何一处连不上都如实抛错，由调用方决定报错，绝不静默回退到内存
   - dateStrings: true —— DATE/DATETIME 一律以字符串返回，
     前端按 'YYYY-MM-DD' 排序/比较，避免时区偏移
   ============================================================ */
import mysql from 'mysql2/promise'

const {
  DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_DATABASE,
  DB_CONNECTION_LIMIT, DB_SSL
} = process.env

export const dbConfigured = () => Boolean(DB_HOST && DB_USER && DB_DATABASE)

let pool = null

function baseConfig() {
  const cfg = {
    host: DB_HOST,
    port: Number(DB_PORT) || 3306,
    user: DB_USER,
    password: DB_PASSWORD || '',
    charset: 'utf8mb4',
    dateStrings: true,
    timezone: 'Z',
    waitForConnections: true,
    connectionLimit: Number(DB_CONNECTION_LIMIT) || 10,
    queueLimit: 0,
    connectTimeout: 15000
  }
  if (DB_SSL === '1') cfg.ssl = { rejectUnauthorized: false }
  return cfg
}

/** 取连接池；未配置时抛错，让上层明确知道数据库不可用 */
export function getPool() {
  if (!dbConfigured()) throw new Error('数据库未配置：需要 DB_HOST / DB_USER / DB_DATABASE')
  if (!pool) {
    pool = mysql.createPool({ ...baseConfig(), database: DB_DATABASE })
    // 每个新连接都把会话时区钉成 UTC：NOW()/CURRENT_TIMESTAMP/默认值与我们的写入、过期判断保持一致
    pool.on('connection', (conn) => {
      conn.query("SET time_zone = '+00:00'", () => {})
    })
  }
  return pool
}

export const query = (sql, params = []) => getPool().query(sql, params)

/** 返回首行（没有则 null） */
export async function queryOne(sql, params = []) {
  const [rows] = await query(sql, params)
  return Array.isArray(rows) && rows.length ? rows[0] : null
}

/** 返回结果行数组 */
export async function queryAll(sql, params = []) {
  const [rows] = await query(sql, params)
  return Array.isArray(rows) ? rows : []
}

/** 在事务里跑一段逻辑；抛错自动回滚 */
export async function withTransaction(fn) {
  const conn = await getPool().getConnection()
  try {
    await conn.beginTransaction()
    const out = await fn(conn)
    await conn.commit()
    return out
  } catch (e) {
    await conn.rollback().catch(() => {})
    throw e
  } finally {
    conn.release()
  }
}

/**
 * 启动自检：真正打开 SQLite 数据库并做一次查询，确认可读写。
 * 返回 { ok, mode, database, version, error }
 */
export async function ping() {
  try {
    const { db, DB_FILE } = await import('./sqlite.js')
    const row = db.prepare('SELECT sqlite_version() AS v').get()
    // 真写一次再回滚，确认库可写（只读环境会在这里报错）
    db.exec('BEGIN IMMEDIATE')
    db.exec('ROLLBACK')
    return { ok: true, mode: 'sqlite', database: DB_FILE, version: row?.v }
  } catch (e) {
    return { ok: false, mode: 'sqlite', error: String(e?.message || e) }
  }
}

/** 关闭连接池（迁移脚本 / 进程退出时用） */
export async function closePool() {
  if (pool) { await pool.end(); pool = null }
}
