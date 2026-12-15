/* ============================================================
   数据库启动自检（SQLite / libSQL，本地文件或 Turso 云库）
   - ping() 会真正建表（幂等）并查询一次版本，确认库可连接、可写
   - 连不上就如实报错，由 index.js 明确退出，绝不静默降级
   ============================================================ */
import { initSchema, get, USING_TURSO, STORAGE_TARGET } from './sqlite.js'

/**
 * 启动自检：确认数据库可用。
 * 返回 { ok, mode, database, version, error }
 */
export async function ping() {
  try {
    await initSchema()
    const row = await get('SELECT sqlite_version() AS v')
    return {
      ok: true,
      mode: USING_TURSO ? 'turso' : 'sqlite',
      database: STORAGE_TARGET,
      version: row?.v
    }
  } catch (e) {
    return { ok: false, mode: USING_TURSO ? 'turso' : 'sqlite', error: String(e?.message || e) }
  }
}

/** 兼容旧导出（libSQL 客户端无需手动关闭连接池） */
export async function closePool() {}
