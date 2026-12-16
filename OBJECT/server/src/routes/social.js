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
const noSelf = async (req, res, id) => {
  const n = Number(id)
  if (!Number.isInteger(n) || !(await s.userRow(n))) { res.status(404).json({ error: '成员不存在' }); return null }
  return n
}

/* ---------- 成员与主页 ---------- */
socialRouter.use(optionalUser)
socialRouter.get('/me', (req, res) => res.json({
  isAdmin: isAdminUser(req.account),
  adminCount: adminEmails().length,
  userId: req.user?.id ?? null
}))
socialRouter.get('/members', ah(async (req, res) => {
  res.json({ items: await s.listMembers(req.user?.id ?? 0) })
}))
socialRouter.get('/members/:id', ah(async (req, res) => {
  const id = await noSelf(req, res, req.params.id); if (id === null) return
  const row = await s.userRow(id)
  const [member, exhibitions, stats] = await Promise.all([
    s.publicMember(row, req.user?.id ?? null),
    s.publicExhibitions(id),
    s.archiveStats(id)
  ])
  res.json({ member, exhibitions, stats })
}))
socialRouter.get('/members/:id/exhibitions', ah(async (req, res) => {
  const id = await noSelf(req, res, req.params.id); if (id === null) return
  res.json({ items: await s.publicExhibitions(id) })
}))

/* ---------- 关注 ---------- */
socialRouter.post('/follows/:id', requireUser, limit('follow', 30, 60000), ah(async (req, res) => {
  const id = await noSelf(req, res, req.params.id); if (id === null) return
  res.json(await s.follow(req.user.id, id))
}))
socialRouter.delete('/follows/:id', requireUser, ah(async (req, res) => {
  res.json(await s.unfollow(req.user.id, Number(req.params.id)))
}))
socialRouter.get('/follows', requireUser, ah(async (req, res) => {
  res.json({ items: await s.followingIds(req.user.id) })
}))

/* ---------- 私信 ---------- */
socialRouter.get('/threads', requireUser, ah(async (req, res) => {
  res.json({ items: await s.listThreads(req.user.id) })
}))
socialRouter.get('/threads/:id', requireUser, ah(async (req, res) => {
  const id = await noSelf(req, res, req.params.id); if (id === null) return
  await s.markRead(req.user.id, id)
  const row = await s.userRow(id)
  const [items, member] = await Promise.all([
    s.threadMessages(req.user.id, id),
    s.publicMember(row, req.user.id)
  ])
  res.json({ items, member })
}))
socialRouter.post('/messages/:id', requireUser, limit('dm', 20, 60000), ah(async (req, res) => {
  const id = await noSelf(req, res, req.params.id); if (id === null) return
  const blocked = await s.writeBlocked(req.user.id)
  if (blocked) return res.status(403).json({ error: blocked })
  const v = validContent(req.body?.content, 1000)
  if (!v.ok) return res.status(400).json({ error: v.error })
  const sc = screen(v.text)
  const msg = await s.sendMessage(req.user.id, id, v.text, sc)
  res.status(201).json({ ...msg, screened: !sc.ok, reason: sc.reason })
}))

/* ---------- 管理员控制台（整体 requireAdmin） ---------- */
adminRouter.use(requireUser, requireAdmin)
adminRouter.get('/overview', ah(async (req, res) => {
  const [overview, log] = await Promise.all([s.adminOverview(), s.moderationLog(20)])
  res.json({ ...overview, log })
}))
adminRouter.get('/content', ah(async (req, res) => {
  res.json({ items: await s.contentItems(req.query.status || null) })
}))
adminRouter.patch('/content/:type/:id', ah(async (req, res) => {
  const status = String(req.body?.status || '')
  if (!['pending', 'published', 'hidden', 'removed'].includes(status)) return res.status(400).json({ error: '状态无效' })
  const ok = await s.setContentStatus(req.user.id, req.params.type, req.params.id, status, req.body?.reason)
  if (!ok) return res.status(404).json({ error: '内容不存在' })
  res.json({ ok: true, status })
}))
adminRouter.delete('/content/:type/:id', ah(async (req, res) => {
  const ok = await s.removeContent(req.user.id, req.params.type, req.params.id, req.body?.reason)
  res.json({ ok })
}))
adminRouter.get('/reports', ah(async (req, res) => {
  res.json({ items: await s.reportItems(req.query.status || null) })
}))
adminRouter.patch('/reports/:id', ah(async (req, res) => {
  const status = ['pending', 'reviewed', 'dismissed'].includes(req.body?.status) ? req.body.status : null
  if (!status) return res.status(400).json({ error: '状态无效' })
  res.json({ ok: await s.setReportStatus(req.user.id, req.params.id, status) })
}))
adminRouter.get('/members', ah(async (req, res) => {
  res.json({ items: await s.listMembers(0) })
}))
adminRouter.patch('/members/:id', ah(async (req, res) => {
  const patch = {}
  if (typeof req.body?.banned === 'boolean') patch.banned = req.body.banned
  if (typeof req.body?.muted === 'boolean') patch.muted = req.body.muted
  res.json({ ok: await s.setUserFlag(req.user.id, Number(req.params.id), patch, req.body?.reason) })
}))
adminRouter.get('/rules', (req, res) => res.json({
  groups: RULE_GROUPS.map(g => ({ key: g.key, label: g.label, count: g.rules.length })),
  adminEmails: adminEmails().length
}))
