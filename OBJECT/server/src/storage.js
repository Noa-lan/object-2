/* ============================================================
   档案存储层（libSQL 异步版，接口形状与原同步版一致）
   - archives 表：每个用户一行，六个 JSON 列（物件 / 清单 / 展览 / 记忆 / 标签 / 动态）
   - 所有读写都按 userId 隔离；mutateArchive 用「同用户串行队列」避免
     异步读改写交错造成更新丢失（例如同时保存两次档案）
   ============================================================ */
import { get, run } from './sqlite.js'

export { DATA_DIR, DB_FILE, USING_TURSO } from './sqlite.js'

const parseJson = (v, fallback) => {
  if (v == null) return fallback
  try { return JSON.parse(v) } catch { return fallback }
}

export function emptyArchive() {
  return { objects: [], collections: [], exhibitions: [], memories: [], tags: [], activity: [] }
}

const ARCHIVE_COLS = ['objects', 'collections', 'exhibitions', 'memories', 'tags', 'activity']

/** 读取用户档案；没有则返回空档案 */
export async function readArchive(userId) {
  const row = await get('SELECT * FROM archives WHERE userId = ?', [String(userId)])
  const base = emptyArchive()
  if (!row) return base
  for (const k of ARCHIVE_COLS) base[k] = parseJson(row[k], [])
  return base
}

/** 整体写入档案（upsert），单条语句天然原子 */
export async function writeArchive(userId, payload) {
  const cols = ARCHIVE_COLS.map(k => JSON.stringify(Array.isArray(payload?.[k]) ? payload[k] : []))
  await run(`
    INSERT INTO archives(userId,objects,collections,exhibitions,memories,tags,activity,updatedAt)
    VALUES(?,?,?,?,?,?,?,?)
    ON CONFLICT(userId) DO UPDATE SET
      objects=excluded.objects, collections=excluded.collections,
      exhibitions=excluded.exhibitions, memories=excluded.memories,
      tags=excluded.tags, activity=excluded.activity, updatedAt=excluded.updatedAt
  `, [String(userId), ...cols, new Date().toISOString()])
}

/* 同用户写操作串行化：把并发 mutate 排成队列，避免后写覆盖先写 */
const locks = new Map()
function withUserLock(userId, task) {
  const key = String(userId)
  const prev = locks.get(key) || Promise.resolve()
  const next = prev.catch(() => {}).then(task)
  const guard = next.catch(() => {})
  locks.set(key, guard)
  guard.finally(() => {
    if (locks.get(key) === guard) locks.delete(key)
  })
  return next
}

/** readArchive 后 mutate 再 writeArchive；同一用户的并发调用会排队执行 */
export function mutateArchive(userId, fn) {
  return withUserLock(userId, async () => {
    const data = await readArchive(userId)
    const out = await fn(data)
    await writeArchive(userId, data)
    return out
  })
}
