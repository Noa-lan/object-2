import { Router } from 'express'
import { requireUser, optionalUser } from '../auth.js'
import { requireAdmin } from '../admin.js'
import { limit } from '../rateLimit.js'
import { screen, validContent, GUIDELINES } from '../moderation.js'
import * as s from '../socialStore.js'

const r = Router()
// 公开内容可匿名浏览；任何写操作都必须有服务端会话
r.use((req, res, next) => (req.method === 'GET' ? optionalUser(req, res, next) : requireUser(req, res, next)))

/* 只输出公开字段：绝不返回 email / 登录标识 / 他人私有信息 */
const publicPost = (p, uid) => ({
  id: p.id, displayName: p.displayName, avatar: p.avatar || '',
  content: p.content, topic: p.topic, status: p.status,
  createdAt: p.createdAt, updatedAt: p.updatedAt,
  likeCount: s.likeCount('post', p.id),
  commentCount: s.listCommentRecords(p.id).length,
  liked: s.isLiked(uid, 'post', p.id),
  isOwner: Number(p.userId) === Number(uid)
})
const publicComment = (c, uid) => ({
  id: c.id, postId: c.postId, parentId: c.parentId,
  displayName: c.displayName, avatar: c.avatar || '',
  content: c.content, status: c.status, createdAt: c.createdAt,
  likeCount: s.likeCount('comment', c.id),
  liked: s.isLiked(uid, 'comment', c.id),
  isOwner: Number(c.userId) === Number(uid)
})

/** 被封禁 / 禁言的用户不能发布任何内容 */
function blocked(req, res) {
  const reason = s.writeBlocked(req.user.id)
  if (reason) { res.status(403).json({ error: reason }); return true }
  return false
}

/* ---------- Feed ---------- */
r.get('/posts', (req, res) => {
  const page = Math.max(1, Math.min(200, Number(req.query.page) || 1))
  const limitN = Math.max(1, Math.min(20, Number(req.query.limit) || 4))
  const sort = req.query.sort === 'popular' ? 'popular' : 'latest'
  const data = s.listPostRecords({ page, limit: limitN, sort })
  res.json({ ...data, items: data.items.map(p => publicPost(p, req.user?.id ?? null)) })
})

r.post('/posts', limit('post-create', 3, 60000), (req, res) => {
  if (blocked(req, res)) return
  const v = validContent(req.body?.content, 500)
  if (!v.ok) return res.status(400).json({ error: v.error })
  const sc = screen(v.text)
  const topic = String(req.body?.topic || '').slice(0, 32)
  const p = s.createPostRecord(req.user.id, req.account, { content: v.text, topic, status: sc.status, reason: sc.reason })
  res.status(201).json({ ...publicPost(p, req.user.id), screened: !sc.ok, reason: sc.reason })
})

r.patch('/posts/:id', limit('post-edit', 10, 60000), (req, res) => {
  if (blocked(req, res)) return
  const p = s.findPostRecord(req.params.id)
  if (!p || Number(p.userId) !== req.user.id) return res.status(403).json({ error: '只能修改自己的内容' })
  const v = validContent(req.body?.content, 500)
  if (!v.ok) return res.status(400).json({ error: v.error })
  const sc = screen(v.text)
  const next = s.updatePostRecord(p.id, { content: v.text, status: sc.status, reason: sc.reason })
  res.json({ ...publicPost(next, req.user.id), screened: !sc.ok, reason: sc.reason })
})

r.delete('/posts/:id', (req, res) => {
  const p = s.findPostRecord(req.params.id)
  if (!p || Number(p.userId) !== req.user.id) return res.status(403).json({ error: '只能删除自己的内容' })
  s.removePostRecord(p.id)
  res.json({ ok: true })
})

/* ---------- Comments（两层） ---------- */
r.get('/posts/:id/comments', (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1)
  const limitN = Math.min(50, Number(req.query.limit) || 30)
  const all = s.listCommentRecords(req.params.id)
  res.json({
    total: all.length, page, limit: limitN,
    items: all.slice((page - 1) * limitN, page * limitN).map(c => publicComment(c, req.user?.id ?? null))
  })
})

r.post('/posts/:id/comments', limit('comment-create', 5, 60000), (req, res) => {
  if (blocked(req, res)) return
  const p = s.findPostRecord(req.params.id)
  if (!p || p.status !== 'published') return res.status(404).json({ error: '帖子不存在' })
  const v = validContent(req.body?.content, 300)
  if (!v.ok) return res.status(400).json({ error: v.error })
  let parentId = null
  if (req.body?.parentId) {
    const parent = s.findCommentRecord(req.body.parentId)
    if (!parent || parent.postId !== p.id) return res.status(400).json({ error: '回复目标无效' })
    parentId = parent.parentId || parent.id // 回复回复时归到同一层，嵌套最多两层
  }
  const sc = screen(v.text)
  const c = s.createCommentRecord(req.user.id, req.account, { postId: p.id, parentId, content: v.text, status: sc.status, reason: sc.reason })
  res.status(201).json({ ...publicComment(c, req.user.id), screened: !sc.ok, reason: sc.reason })
})

r.delete('/comments/:id', (req, res) => {
  const c = s.findCommentRecord(req.params.id)
  if (!c || Number(c.userId) !== req.user.id) return res.status(403).json({ error: '只能删除自己的评论' })
  s.removeCommentRecord(c.id)
  res.json({ ok: true })
})

/* ---------- Likes ---------- */
const likeHandler = (targetType) => (req, res) => {
  const target = targetType === 'post' ? s.findPostRecord(req.params.id) : s.findCommentRecord(req.params.id)
  if (!target) return res.status(404).json({ error: '目标不存在' })
  const liked = req.method === 'POST'
    ? (s.isLiked(req.user.id, targetType, target.id) ? true : s.toggleLike(req.user.id, targetType, target.id))
    : (s.isLiked(req.user.id, targetType, target.id) ? s.toggleLike(req.user.id, targetType, target.id) : false)
  res.json({ liked, likeCount: s.likeCount(targetType, target.id) })
}
r.post('/posts/:id/like', likeHandler('post'))
r.delete('/posts/:id/like', likeHandler('post'))
r.post('/comments/:id/like', likeHandler('comment'))
r.delete('/comments/:id/like', likeHandler('comment'))

/* ---------- Reports ---------- */
r.post('/reports', limit('report', 10, 60000), (req, res) => {
  const { targetType, targetId, reason } = req.body || {}
  const rep = s.createReportRecord(req.user.id, targetType, targetId, reason)
  if (!rep) return res.status(409).json({ error: '这条已经举报过了' })
  res.status(201).json({ ok: true, status: rep.status })
})

/* ---------- 内容状态管理：仅管理员（普通用户不能自己改状态） ---------- */
r.patch('/moderation/:targetType/:id', requireAdmin, (req, res) => {
  const { targetType, id } = req.params
  const status = req.body?.status
  if (!['pending', 'published', 'hidden', 'removed'].includes(status)) return res.status(400).json({ error: '状态无效' })
  const ok = s.setContentStatus(req.user.id, targetType, id, status, req.body?.reason)
  if (!ok) return res.status(404).json({ error: '内容不存在' })
  res.json({ ok: true, status })
})

r.get('/daily-question', (req, res) => res.json({
  question: '今天有什么微小的事，让你好过一点？',
  displayDate: new Date().toISOString().slice(0, 10), status: 'active'
}))
r.get('/guidelines', (req, res) => res.json({ items: GUIDELINES }))
r.get('/stats', (req, res) => res.json(s.communityStats()))

export default r
