/* ============================================================
   /api/audio/* —— 展览配乐音频本体（云端文件存储，第一版）
   - 存进 audio_files 表的 BLOB 列；本地开发是 SQLite 文件，
     线上是已有的 Turso 云库，无需额外注册对象存储服务。
   - 身份一律取服务端会话 req.user.id，按 (userId, key) 隔离：
     同一 key 只能读写自己的音频，无法越权拿别人的文件。
   - 走 JSON + base64 而不是二进制流：与站点其余接口共用已验证的
     云函数链路，避开 serverless 网关对二进制响应的差异。
   - 单个文件上限 3 MiB（base64 后约 4 MiB），留在 Netlify 函数
     6 MB 请求/响应上限之内。
   ============================================================ */
import { Router } from 'express'
import { requireUser } from '../auth.js'
import { get, run } from '../sqlite.js'
import { limit } from '../rateLimit.js'

const r = Router()
r.use(requireUser)

const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
const MAX_AUDIO = 3 * 1024 * 1024
const MAX_B64 = Math.ceil(MAX_AUDIO * 4 / 3) + 4096
const SAFE_KEY = /^[A-Za-z0-9._-]{1,160}$/
const SAFE_MIME = /^audio\/[a-z0-9.+-]+$/i

/** key 是前端的展览 id，允许字母数字与 . _ - ，拒绝路径穿越 */
function validKey(k) { return typeof k === 'string' && SAFE_KEY.test(k) }
function safeMime(v) { return SAFE_MIME.test(String(v || '')) ? String(v).toLowerCase() : 'audio/mpeg' }
/** libSQL 的 BLOB 结果可能是 ArrayBuffer / Uint8Array / Buffer */
function toBuffer(v) {
  if (v == null) return Buffer.alloc(0)
  if (Buffer.isBuffer(v)) return v
  if (v instanceof ArrayBuffer) return Buffer.from(new Uint8Array(v))
  if (ArrayBuffer.isView(v)) return Buffer.from(v.buffer, v.byteOffset, v.byteLength)
  if (typeof v === 'string') return Buffer.from(v, 'base64')
  return Buffer.alloc(0)
}
/** 转成 libSQL 接受的 ArrayBuffer（不能传 Node Buffer 之外的 typed array） */
function toArrayBuffer(buf) {
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
}

/* 上传 / 覆盖同一展览的音频 */
r.post('/:key', limit('audio-upload', 20, 60000), ah(async (req, res) => {
  const key = req.params.key
  if (!validKey(key)) return res.status(400).json({ error: '音频标识不合法' })
  const b = req.body || {}
  const raw = typeof b.data === 'string' ? b.data.trim() : ''
  if (!raw) return res.status(400).json({ error: '没有收到音频数据' })
  if (raw.length > MAX_B64) return res.status(413).json({ error: '音频太大了，换一个 3 MB 以内的吧' })

  const buf = Buffer.from(raw, 'base64')
  // Buffer.from 会静默吞掉非法字符，重编码比对防止夹带垃圾数据
  if (!buf.length || buf.toString('base64').replace(/=+$/, '') !== raw.replace(/=+$/, '')) {
    return res.status(400).json({ error: '音频数据格式不对' })
  }
  if (buf.length > MAX_AUDIO) return res.status(413).json({ error: '音频太大了，换一个 3 MB 以内的吧' })

  const now = new Date().toISOString()
  const mime = safeMime(b.mime)
  const name = String(b.name || '一段声音').slice(0, 120)
  await run(`
    INSERT INTO audio_files(userId, key, name, mime, size, data, createdAt, updatedAt)
    VALUES(?,?,?,?,?,?,?,?)
    ON CONFLICT(userId, key) DO UPDATE SET
      name=excluded.name, mime=excluded.mime, size=excluded.size,
      data=excluded.data, updatedAt=excluded.updatedAt
  `, [req.user.id, key, name, mime, buf.length, toArrayBuffer(buf), now, now])
  res.json({ ok: true, key, size: buf.length, mode: 'cloud' })
}))

/* 取回：返回可直接塞进 <audio src> 的 dataURL */
r.get('/:key', ah(async (req, res) => {
  const key = req.params.key
  if (!validKey(key)) return res.status(400).json({ error: '音频标识不合法' })
  const row = await get(
    'SELECT name, mime, size, data FROM audio_files WHERE userId = ? AND key = ?',
    [req.user.id, key]
  )
  if (!row) return res.status(404).json({ error: '这段音频不在云端' })
  const buf = toBuffer(row.data)
  if (!buf.length) return res.status(404).json({ error: '这段音频不在云端' })
  res.json({
    ok: true,
    key,
    name: row.name,
    mime: safeMime(row.mime),
    size: buf.length,
    url: `data:${safeMime(row.mime)};base64,${buf.toString('base64')}`
  })
}))

/* 删除 */
r.delete('/:key', ah(async (req, res) => {
  const key = req.params.key
  if (!validKey(key)) return res.status(400).json({ error: '音频标识不合法' })
  const out = await run('DELETE FROM audio_files WHERE userId = ? AND key = ?', [req.user.id, key])
  res.json({ ok: true, deleted: out.changes > 0 })
}))

export default r
