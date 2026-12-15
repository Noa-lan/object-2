/* ============================================================
   /api/me/* —— 私人数据接口
   用户 ID 一律取自服务端会话（req.user.id），
   绝不读取 query / body / header 里传来的 userId，
   因此请求 `?userId=别人` 也只会拿到自己的数据。
   ============================================================ */
import { Router } from 'express'
import { requireUser } from '../auth.js'
import { publicUser, listPrivateCollections, addPrivateCollection, removePrivateCollection } from '../accountStore.js'
import { listConversations, getSettings } from '../store.js'
import { limit } from '../rateLimit.js'

const r = Router()
r.use(requireUser)

const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

/** 个人资料（含服务端可见的私有字段，仍不含 passwordHash） */
r.get('/profile', (req, res) => {
  res.json({ user: publicUser(req.account), aiSettings: getSettings(req.user.id) })
})

/** 私人收藏清单 */
r.get('/collections', ah(async (req, res) => {
  res.json({ items: await listPrivateCollections(req.user.id) })
}))

r.post('/collections', limit('me-collection', 20, 60000), ah(async (req, res) => {
  const title = String(req.body?.title || '').trim().slice(0, 80)
  if (!title) return res.status(400).json({ error: '请填写清单名称' })
  res.status(201).json(await addPrivateCollection(req.user.id, title))
}))

r.delete('/collections/:id', ah(async (req, res) => {
  if (!await removePrivateCollection(req.user.id, req.params.id)) return res.status(404).json({ error: '清单不存在' })
  res.json({ ok: true })
}))

/** 与 O 的对话：只列会话表中 userId === 当前会话用户的记录 */
r.get('/conversations', (req, res) => {
  res.json({ items: listConversations(req.user.id) })
})

/** 汇总：前端「我的」页一次性拿自己的东西 */
r.get('/', ah(async (req, res) => {
  res.json({
    user: publicUser(req.account),
    collections: await listPrivateCollections(req.user.id),
    conversations: listConversations(req.user.id)
  })
}))

export default r
