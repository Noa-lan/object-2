/* ============================================================
   /api/archive/* —— 用户私人档案内容
   身份一律取自服务端会话（req.user.id），数据按用户隔离存储，
   请求里带的 userId / user_id 一律忽略，无法读写他人内容。

   两类接口：
   - 整份同步：GET /api/archive  与  PUT /api/archive
     前端 store 登录后一次性拉取、每次改动整体回写（主力路径）。
   - 资源化 CRUD：/api/archive/:resource[/:id]
     resource ∈ objects|collections|exhibitions|memories|tags|activity
     列表支持 page/limit/q/type/sort/order 分页搜索筛选排序。
   ============================================================ */
import { Router } from 'express'
import { requireUser } from '../auth.js'
import { readArchive, mutateArchive } from '../storage.js'
import { limit } from '../rateLimit.js'

const r = Router()
r.use(requireUser)

const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
const RESOURCES = ['objects', 'collections', 'exhibitions', 'memories', 'tags', 'activity']
const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
const today = () => new Date().toISOString().slice(0, 10)

/** 去掉客户端可能夹带的身份字段，彻底杜绝越权写入 */
function stripIdentity(v) {
  if (Array.isArray(v)) return v.map(stripIdentity)
  if (v && typeof v === 'object') {
    const out = {}
    for (const [k, val] of Object.entries(v)) {
      if (k === 'userId' || k === 'user_id' || k === 'ownerId' || k === 'owner_id') continue
      out[k] = stripIdentity(val)
    }
    return out
  }
  return v
}

const asArray = (v) => Array.isArray(v) ? v : []

/* ---------------- 整份同步 ---------------- */
r.get('/', ah(async (req, res) => {
  const d = await readArchive(req.user.id)
  res.json({
    objects: d.objects, collections: d.collections, exhibitions: d.exhibitions,
    memories: d.memories, tags: d.tags, activity: d.activity
  })
}))

r.put('/', limit('archive-sync', 240, 60000), ah(async (req, res) => {
  const b = req.body || {}
  const payload = {
    objects: asArray(stripIdentity(b.objects)),
    collections: asArray(stripIdentity(b.collections)),
    exhibitions: asArray(stripIdentity(b.exhibitions)),
    memories: asArray(stripIdentity(b.memories)),
    tags: asArray(stripIdentity(b.tags)).filter(x => typeof x === 'string'),
    activity: asArray(stripIdentity(b.activity))
  }
  // 上限保护：防止异常数据把档案撑爆
  const cap = 5000
  for (const k of Object.keys(payload)) payload[k] = payload[k].slice(0, cap)
  await mutateArchive(req.user.id, (store) => { Object.assign(store, payload) })
  res.json({ ok: true, saved: true })
}))

/* ---------------- 资源化 CRUD ---------------- */
function listSort(items, resource, sort, order) {
  const dir = order === 'asc' ? 1 : -1
  const key = sort || 'createdAt'
  const getv = (x) => (x?.[key] ?? '')
  return [...items].sort((a, b) => {
    const av = getv(a), bv = getv(b)
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir
    return String(av).localeCompare(String(bv)) * dir
  })
}

r.get('/:resource', ah(async (req, res) => {
  const { resource } = req.params
  if (!RESOURCES.includes(resource)) return res.status(404).json({ error: '资源不存在' })
  let items = (await readArchive(req.user.id))[resource] || []
  const q = String(req.query.q || '').trim().toLowerCase()
  if (q) {
    items = items.filter(x => JSON.stringify(x).toLowerCase().includes(q))
  }
  if (resource === 'objects' && req.query.type) {
    const t = String(req.query.type)
    items = items.filter(x => x.type === t)
  }
  const total = items.length
  items = listSort(items, resource, req.query.sort, req.query.order)
  const limitN = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200)
  const page = Math.max(Number(req.query.page) || 1, 1)
  const start = (page - 1) * limitN
  res.json({ items: items.slice(start, start + limitN), total, page, limit: limitN })
}))

r.get('/:resource/:id', ah(async (req, res) => {
  const { resource, id } = req.params
  if (!RESOURCES.includes(resource)) return res.status(404).json({ error: '资源不存在' })
  const hit = ((await readArchive(req.user.id))[resource] || []).find(x => String(x.id) === String(id))
  if (!hit) return res.status(404).json({ error: '记录不存在' })
  res.json({ item: hit })
}))

r.post('/:resource', limit('archive-create', 120, 60000), ah(async (req, res) => {
  const { resource } = req.params
  if (!RESOURCES.includes(resource)) return res.status(404).json({ error: '资源不存在' })
  const raw = stripIdentity(req.body || {})
  const item = resource === 'tags'
    ? (typeof raw === 'string' ? raw : String(raw.name || '').trim())
    : { id: raw.id || uid(resource.slice(0, 3)), createdAt: raw.createdAt || today(), ...raw }
  if (resource === 'tags' && !item) return res.status(400).json({ error: '标签名不能为空' })
  await mutateArchive(req.user.id, (store) => {
    if (!Array.isArray(store[resource])) store[resource] = []
    const exists = store[resource].some(x => (typeof x === 'string' ? x : x.id) === (typeof item === 'string' ? item : item.id))
    if (!exists) store[resource].unshift(item)
  })
  res.status(201).json({ ok: true, item })
}))

r.patch('/:resource/:id', ah(async (req, res) => {
  const { resource, id } = req.params
  if (!RESOURCES.includes(resource)) return res.status(404).json({ error: '资源不存在' })
  const patch = stripIdentity(req.body || {})
  const updated = await mutateArchive(req.user.id, (store) => {
    if (!Array.isArray(store[resource])) return null
    const idx = store[resource].findIndex(x => String(x.id) === String(id))
    if (idx < 0) return null
    store[resource][idx] = { ...store[resource][idx], ...patch }
    return store[resource][idx]
  })
  if (!updated) return res.status(404).json({ error: '记录不存在' })
  res.json({ ok: true, item: updated })
}))

r.delete('/:resource/:id', ah(async (req, res) => {
  const { resource, id } = req.params
  if (!RESOURCES.includes(resource)) return res.status(404).json({ error: '资源不存在' })
  const removed = await mutateArchive(req.user.id, (store) => {
    if (!Array.isArray(store[resource])) return false
    const before = store[resource].length
    store[resource] = store[resource].filter(x => String(x.id) !== String(id))
    if (resource === 'objects') {
      // 删除物件时清理跨集合关联，保持与前端 deleteObject 一致
      for (const key of ['collections', 'exhibitions']) {
        store[key] = (store[key] || []).map(c => ({ ...c, objectIds: asArray(c.objectIds).filter(oid => String(oid) !== String(id)) }))
      }
      store.memories = (store.memories || []).filter(m => String(m.objectId) !== String(id))
    }
    return before !== store[resource].length
  })
  if (!removed) return res.status(404).json({ error: '记录不存在' })
  res.json({ ok: true })
}))

export default r
