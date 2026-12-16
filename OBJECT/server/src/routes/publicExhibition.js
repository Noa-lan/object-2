/* ============================================================
   /api/exhibitions/* —— 他人「公开展览」只读接口
   - 按 (ownerId, slug) 读对方档案，只放行 visibility === 'public'
     的展览；私密展览与不存在的展览一律 404，不泄露是否存在。
   - 只返回白名单字段：不含 email、userId、会话、动态、记忆、清单，
     也不返回未在该展览 objectIds 里的其它物件。
   - 匿名可访问（公开页本来就不要求登录），全部为 GET。
   - 配乐本体单独一个端点，避免把主响应撑到云函数上限之外。
   ============================================================ */
import { Router } from 'express'
import { readArchive } from '../storage.js'
import { get } from '../sqlite.js'
import { limit } from '../rateLimit.js'

const r = Router()
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
const SAFE_SLUG = /^[A-Za-z0-9._-]{1,160}$/
const SAFE_OWNER = /^[0-9]{1,18}$/
const SAFE_MIME = /^audio\/[a-z0-9.+-]+$/i

const EXH_FIELDS = [
  'id', 'slug', 'title', 'subtitle', 'description', 'cover', 'visibility',
  'layout', 'tone', 'objectIds', 'createdAt', 'updatedAt', 'audio'
]
const OBJ_FIELDS = [
  'id', 'no', 'title', 'type', 'cover', 'aspect', 'year', 'creator',
  'description', 'sourceUrl', 'sourceLabel', 'rating', 'collectedAt',
  'createdAt', 'tags', 'note'
]
const AUDIO_FIELDS = [
  'kind', 'key', 'name', 'size', 'mime', 'mode', 'preset', 'volume', 'loop', 'autoplay', 'warning'
]

function pick(src, fields) {
  const out = {}
  for (const k of fields) if (src?.[k] !== undefined) out[k] = src[k]
  return out
}

function toBuffer(v) {
  if (v == null) return Buffer.alloc(0)
  if (Buffer.isBuffer(v)) return v
  if (v instanceof ArrayBuffer) return Buffer.from(new Uint8Array(v))
  if (ArrayBuffer.isView(v)) return Buffer.from(v.buffer, v.byteOffset, v.byteLength)
  if (typeof v === 'string') return Buffer.from(v, 'base64')
  return Buffer.alloc(0)
}

/** 找不到 / 不公开 / 参数不合法都返回 null，统一按 404 处理 */
async function loadPublic(ownerId, slug) {
  const owner = String(ownerId || '')
  const s = String(slug || '')
  if (!SAFE_OWNER.test(owner) || !SAFE_SLUG.test(s)) return null
  const archive = await readArchive(owner)
  const raw = (archive.exhibitions || []).find(e => e && String(e.slug) === s && e.visibility === 'public')
  if (!raw) return null

  const byId = new Map((archive.objects || []).filter(o => o && o.id != null).map(o => [String(o.id), o]))
  const ids = Array.isArray(raw.objectIds) ? raw.objectIds : []
  const objects = ids.map(id => byId.get(String(id))).filter(Boolean).map(o => pick(o, OBJ_FIELDS))

  const exhibition = pick(raw, EXH_FIELDS)
  exhibition.objectIds = ids.map(String)
  if (exhibition.audio) exhibition.audio = pick(exhibition.audio, AUDIO_FIELDS)

  const row = await get('SELECT id, displayName, avatar FROM users WHERE id = ?', [Number(owner)])
  return {
    exhibition,
    objects,
    owner: {
      id: Number(owner),
      displayName: row?.displayName || '一位收藏者',
      avatar: row?.avatar || ''
    }
  }
}

const notFound = (res) => res.status(404).json({ error: '没有找到这场公开展览' })

/* 公开配乐本体：只在展览公开且配乐是云端文件时可取，返回可直接播放的 dataURL */
r.get('/:ownerId/:slug/audio', limit('public-exhibition-audio', 40, 60000), ah(async (req, res) => {
  const hit = await loadPublic(req.params.ownerId, req.params.slug)
  if (!hit) return notFound(res)
  const a = hit.exhibition.audio
  if (!a || a.kind !== 'file' || a.mode !== 'cloud') return notFound(res)
  const row = await get(
    'SELECT name, mime, size, data FROM audio_files WHERE userId = ? AND key = ?',
    [String(hit.owner.id), String(a.key || hit.exhibition.id)]
  )
  const buf = toBuffer(row?.data)
  if (!buf.length) return notFound(res)
  const mime = SAFE_MIME.test(row?.mime || '') ? String(row.mime).toLowerCase() : 'audio/mpeg'
  res.json({
    ok: true,
    url: `data:${mime};base64,${buf.toString('base64')}`,
    name: row.name || a.name || '一段声音',
    mime,
    size: buf.length
  })
}))

/* 展览详情 + 展品本体 */
r.get('/:ownerId/:slug', limit('public-exhibition-view', 60, 60000), ah(async (req, res) => {
  const hit = await loadPublic(req.params.ownerId, req.params.slug)
  if (!hit) return notFound(res)
  res.json({ ok: true, ...hit })
}))

export default r
