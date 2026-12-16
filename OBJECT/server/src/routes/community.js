/* ============================================================
   /api/community/* —— 留白社区（真实持久化到数据库）
   公开内容可匿名浏览；任何写操作都必须有服务端会话。
   所有数据库调用均为异步（本地 SQLite / Turso 云库）。
   ============================================================ */
import { Router } from 'express'
import { requireUser, optionalUser } from '../auth.js'
import { requireAdmin } from '../admin.js'
import { limit } from '../rateLimit.js'
import { screen, validContent, GUIDELINES } from '../moderation.js'
import * as s from '../socialStore.js'

const r = Router()
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

// 公开内容可匿名浏览；任何写操作都必须有服务端会话
r.use((req, res, next) => (req.method === 'GET' ? optionalUser(req, res, next) : requireUser(req, res, next)))

/* 只输出公开字段：绝不返回 email / 登录标识 / 他人私有信息 */
const publicPost = async (p, uid) => {
  const [likeCount, comments, liked] = await Promise.all([
    s.likeCount('post', p.id),
    s.listCommentRecords(p.id),
    s.isLiked(uid, 'post', p.id)
  ])
  return {
    id: p.id, userId: Number(p.userId), displayName: p.displayName, avatar: p.avatar || '',
    content: p.content, topic: p.topic, status: p.status,
    createdAt: p.createdAt, updatedAt: p.updatedAt,
    likeCount, commentCount: comments.length, liked,
    isOwner: Number(p.userId) === Number(uid)
  }
}
const publicComment = async (c, uid) => {
  const [likeCount, liked] = await Promise.all([
    s.likeCount('comment', c.id),
    s.isLiked(uid, 'comment', c.id)
  ])
  return {
    id: c.id, postId: c.postId, parentId: c.parentId, userId: Number(c.userId),
    displayName: c.displayName, avatar: c.avatar || '',
    content: c.content, status: c.status, createdAt: c.createdAt,
    likeCount, liked,
    isOwner: Number(c.userId) === Number(uid)
  }
}

/** 被封禁 / 禁言的用户不能发布任何内容 */
async function blocked(req, res) {
  const reason = await s.writeBlocked(req.user.id)
  if (reason) { res.status(403).json({ error: reason }); return true }
  return false
}

/* ---------- Feed ---------- */
r.get('/posts', ah(async (req, res) => {
  const page = Math.max(1, Math.min(200, Number(req.query.page) || 1))
  const limitN = Math.max(1, Math.min(20, Number(req.query.limit) || 4))
  const sort = req.query.sort === 'popular' ? 'popular' : 'latest'
  const uid = req.user?.id ?? null
  const data = await s.listPostRecords({ page, limit: limitN, sort })
  const items = await Promise.all(data.items.map(p => publicPost(p, uid)))
  res.json({ ...data, items })
}))

r.post('/posts', limit('post-create', 3, 60000), ah(async (req, res) => {
  if (await blocked(req, res)) return
  const v = validContent(req.body?.content, 500)
  if (!v.ok) return res.status(400).json({ error: v.error })
  const sc = screen(v.text)
  const topic = String(req.body?.topic || '').slice(0, 32)
  const p = await s.createPostRecord(req.user.id, req.account, { content: v.text, topic, status: sc.status, reason: sc.reason })
  res.status(201).json({ ...(await publicPost(p, req.user.id)), screened: !sc.ok, reason: sc.reason })
}))

r.patch('/posts/:id', limit('post-edit', 10, 60000), ah(async (req, res) => {
  if (await blocked(req, res)) return
  const p = await s.findPostRecord(req.params.id)
  if (!p || Number(p.userId) !== Number(req.user.id)) return res.status(403).json({ error: '只能修改自己的内容' })
  const v = validContent(req.body?.content, 500)
  if (!v.ok) return res.status(400).json({ error: v.error })
  const sc = screen(v.text)
  const next = await s.updatePostRecord(p.id, { content: v.text, status: sc.status, reason: sc.reason })
  res.json({ ...(await publicPost(next, req.user.id)), screened: !sc.ok, reason: sc.reason })
}))

r.delete('/posts/:id', ah(async (req, res) => {
  const p = await s.findPostRecord(req.params.id)
  if (!p || Number(p.userId) !== Number(req.user.id)) return res.status(403).json({ error: '只能删除自己的内容' })
  await s.removePostRecord(p.id)
  res.json({ ok: true })
}))

/* ---------- Comments（两层） ---------- */
r.get('/posts/:id/comments', ah(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1)
  const limitN = Math.min(50, Number(req.query.limit) || 30)
  const uid = req.user?.id ?? null
  const allComments = await s.listCommentRecords(req.params.id)
  const items = await Promise.all(
    allComments.slice((page - 1) * limitN, page * limitN).map(c => publicComment(c, uid))
  )
  res.json({ total: allComments.length, page, limit: limitN, items })
}))

r.post('/posts/:id/comments', limit('comment-create', 5, 60000), ah(async (req, res) => {
  if (await blocked(req, res)) return
  const p = await s.findPostRecord(req.params.id)
  if (!p || p.status !== 'published') return res.status(404).json({ error: '帖子不存在' })
  const v = validContent(req.body?.content, 300)
  if (!v.ok) return res.status(400).json({ error: v.error })
  let parentId = null
  if (req.body?.parentId) {
    const parent = await s.findCommentRecord(req.body.parentId)
    if (!parent || parent.postId !== p.id) return res.status(400).json({ error: '回复目标无效' })
    parentId = parent.parentId || parent.id // 回复回复时归到同一层，嵌套最多两层
  }
  const sc = screen(v.text)
  const c = await s.createCommentRecord(req.user.id, req.account, { postId: p.id, parentId, content: v.text, status: sc.status, reason: sc.reason })
  res.status(201).json({ ...(await publicComment(c, req.user.id)), screened: !sc.ok, reason: sc.reason })
}))

r.delete('/comments/:id', ah(async (req, res) => {
  const c = await s.findCommentRecord(req.params.id)
  if (!c || Number(c.userId) !== Number(req.user.id)) return res.status(403).json({ error: '只能删除自己的评论' })
  await s.removeCommentRecord(c.id)
  res.json({ ok: true })
}))

/* ---------- Likes ---------- */
const likeHandler = (targetType) => ah(async (req, res) => {
  const target = targetType === 'post' ? await s.findPostRecord(req.params.id) : await s.findCommentRecord(req.params.id)
  if (!target) return res.status(404).json({ error: '目标不存在' })
  const already = await s.isLiked(req.user.id, targetType, target.id)
  const liked = req.method === 'POST'
    ? (already ? true : await s.toggleLike(req.user.id, targetType, target.id))
    : (already ? await s.toggleLike(req.user.id, targetType, target.id) : false)
  const likeCount = await s.likeCount(targetType, target.id)
  res.json({ liked, likeCount })
})
r.post('/posts/:id/like', likeHandler('post'))
r.delete('/posts/:id/like', likeHandler('post'))
r.post('/comments/:id/like', likeHandler('comment'))
r.delete('/comments/:id/like', likeHandler('comment'))

/* ---------- Reports ---------- */
r.post('/reports', limit('report', 10, 60000), ah(async (req, res) => {
  const { targetType, targetId, reason } = req.body || {}
  const rep = await s.createReportRecord(req.user.id, targetType, targetId, reason)
  if (!rep) return res.status(409).json({ error: '这条已经举报过了' })
  res.status(201).json({ ok: true, status: rep.status })
}))

/* ---------- 内容状态管理：仅管理员（普通用户不能自己改状态） ---------- */
r.patch('/moderation/:targetType/:id', requireAdmin, ah(async (req, res) => {
  const { targetType, id } = req.params
  const status = req.body?.status
  if (!['pending', 'published', 'hidden', 'removed'].includes(status)) return res.status(400).json({ error: '状态无效' })
  const ok = await s.setContentStatus(req.user.id, targetType, id, status, req.body?.reason)
  if (!ok) return res.status(404).json({ error: '内容不存在' })
  res.json({ ok: true, status })
}))

r.get('/daily-question', (req, res) => res.json({
  question: '今天有什么微小的事，让你好过一点？',
  displayDate: new Date().toISOString().slice(0, 10), status: 'active'
}))
r.get('/guidelines', (req, res) => res.json({ items: GUIDELINES }))
r.get('/stats', ah(async (req, res) => res.json(await s.communityStats())))

export default r
