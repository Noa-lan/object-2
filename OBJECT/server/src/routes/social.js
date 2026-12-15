/* ============================================================
   /api/social/*  交友：成员目录 / 关注 / 私信
   /api/admin/*   管理员控制台：审核 / 举报 / 成员处置
   身份一律取服务端会话；管理员白名单由服务端环境变量决定。
   ============================================================ */
import { Router } from 'express'
import { requireUser, optionalUser } from '../auth.js'
import { requireAdmin, isAdminUser, adminEmails } from '../admin.js'
import { limit } from '../rateLimit.js'
import { screen, validContent, RULE_GROUPS } from '../moderation.js'
import * as s from '../socialStore.js'

export const socialRouter = Router()
export const adminRouter = Router()

const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
const noSelf = (req, res, id) => {
  const n = Number(id)
  if (!Number.isInteger(n) || !s.userRow(n)) { res.status(404).json({ error: '成员不存在' }); return null }
  return n
}

/* ---------- 成员与主页 ---------- */
socialRouter.use(optionalUser)
socialRouter.get('/me', (req, res) => res.json({
  isAdmin: isAdminUser(req.account),
  adminCount: adminEmails().length,
  userId: req.user?.id ?? null
}))
socialRouter.get('/members', (req, res) => res.json({ items: s.listMembers(req.user?.id ?? 0) }))
socialRouter.get('/members/:id', (req, res) => {
  const id = noSelf(req, res, req.params.id); if (id === null) return
  const m = s.publicMember(s.userRow(id), req.user?.id ?? null)
  res.json({ member: m, exhibitions: s.publicExhibitions(id), stats: s.archiveStats(id) })
})
socialRouter.get('/members/:id/exhibitions', (req, res) => {
  const id = noSelf(req, res, req.params.id); if (id === null) return
  res.json({ items: s.publicExhibitions(id) })
})

/* ---------- 关注 ---------- */
socialRouter.post('/follows/:id', requireUser, limit('follow', 30, 60000), (req, res) => {
  const id = noSelf(req, res, req.params.id); if (id === null) return
  res.json(s.follow(req.user.id, id))
})
socialRouter.delete('/follows/:id', requireUser, (req, res) => {
  res.json(s.unfollow(req.user.id, Number(req.params.id)))
})
socialRouter.get('/follows', requireUser, (req, res) => res.json({ items: s.followingIds(req.user.id) }))

/* ---------- 私信 ---------- */
socialRouter.get('/threads', requireUser, (req, res) => res.json({ items: s.listThreads(req.user.id) }))
socialRouter.get('/threads/:id', requireUser, (req, res) => {
  const id = noSelf(req, res, req.params.id); if (id === null) return
  s.markRead(req.user.id, id)
  res.json({ items: s.threadMessages(req.user.id, id), member: s.publicMember(s.userRow(id), req.user.id) })
})
socialRouter.post('/messages/:id', requireUser, limit('dm', 20, 60000), ah(async (req, res) => {
  const id = noSelf(req, res, req.params.id); if (id === null) return
  const blocked = s.writeBlocked(req.user.id)
  if (blocked) return res.status(403).json({ error: blocked })
  const v = validContent(req.body?.content, 1000)
  if (!v.ok) return res.status(400).json({ error: v.error })
  const sc = screen(v.text)
  const msg = s.sendMessage(req.user.id, id, v.text, sc)
  res.status(201).json({ ...msg, screened: !sc.ok, reason: sc.reason })
}))

/* ---------- 管理员控制台（整体 requireAdmin） ---------- */
adminRouter.use(requireUser, requireAdmin)
adminRouter.get('/overview', (req, res) => res.json({ ...s.adminOverview(), log: s.moderationLog(20) }))
adminRouter.get('/content', (req, res) => res.json({ items: s.contentItems(req.query.status || null) }))
adminRouter.patch('/content/:type/:id', (req, res) => {
  const status = String(req.body?.status || '')
  if (!['pending', 'published', 'hidden', 'removed'].includes(status)) return res.status(400).json({ error: '状态无效' })
  const ok = s.setContentStatus(req.user.id, req.params.type, req.params.id, status, req.body?.reason)
  if (!ok) return res.status(404).json({ error: '内容不存在' })
  res.json({ ok: true, status })
})
adminRouter.delete('/content/:type/:id', (req, res) => {
  const ok = s.removeContent(req.user.id, req.params.type, req.params.id, req.body?.reason)
  res.json({ ok })
})
adminRouter.get('/reports', (req, res) => res.json({ items: s.reportItems(req.query.status || null) }))
adminRouter.patch('/reports/:id', (req, res) => {
  const status = ['reviewed', 'dismissed'].includes(req.body?.status) ? req.body.status : null
  if (!status) return res.status(400).json({ error: '状态无效' })
  res.json({ ok: s.setReportStatus(req.user.id, req.params.id, status) })
})
adminRouter.get('/members', (req, res) => res.json({ items: s.listMembers(0) }))
adminRouter.patch('/members/:id', (req, res) => {
  const patch = {}
  if (typeof req.body?.banned === 'boolean') patch.banned = req.body.banned
  if (typeof req.body?.muted === 'boolean') patch.muted = req.body.muted
  res.json({ ok: s.setUserFlag(req.user.id, Number(req.params.id), patch, req.body?.reason) })
})
adminRouter.get('/rules', (req, res) => res.json({
  groups: RULE_GROUPS.map(g => ({ key: g.key, label: g.label, count: g.rules.length })),
  adminEmails: adminEmails().length
}))
