import { Router } from 'express'
import { requireUser } from '../auth.js'
import { limit } from '../rateLimit.js'
import { cleanContext, validContent } from '../moderation.js'
import { handleChat, generateReply, buildSystemPrompt, archiveBrief } from '../aiService.js'
import {
  getSettings, patchSettings, listConversations, getConversation,
  getMessages, deleteConversation, clearConversation, addMessage, ensureConversation
} from '../store.js'

const r = Router()
r.use(requireUser)

/* 流式对话：SSE */
r.post('/chat', limit('ai-chat', 20, 60000), handleChat)

/* 非流式兜底：Netlify Functions 等不支持长 SSE 的平台使用 */
r.post('/chat-sync', limit('ai-chat', 20, 60000), async (req, res, next) => {
  try {
    const check = validContent(req.body?.message, 2000)
    if (!check.ok) return res.status(400).json({ error: check.error })
    const cid = ensureConversation(req.user.id, req.body.conversationId)
    if (!req.body?.skipUser) addMessage(cid, 'user', check.text)
    const ctx = cleanContext(req.body.context)
    const brief = await archiveBrief(req.user.id)
    const system = buildSystemPrompt(ctx, brief)
    const history = getMessages(cid, 12)
    const reply = await generateReply(system, history)
    addMessage(cid, 'assistant', reply)
    res.json({ reply, conversationId: cid })
  } catch (e) { next(e) }
})

r.get('/conversations', (req, res) => {
  res.json({ items: listConversations(req.user.id) })
})
r.get('/conversations/:id', (req, res) => {
  const c = getConversation(req.user.id, req.params.id)
  if (!c) return res.status(404).json({ error: '对话不存在' })
  res.json({ conversation: c, messages: getMessages(c.id, 100) })
})
r.delete('/conversations/:id', (req, res) => {
  if (!deleteConversation(req.user.id, req.params.id)) return res.status(404).json({ error: '对话不存在' })
  res.json({ ok: true })
})
r.post('/conversations/:id/clear', (req, res) => {
  if (!clearConversation(req.user.id, req.params.id)) return res.status(404).json({ error: '对话不存在' })
  res.json({ ok: true })
})

r.get('/settings', (req, res) => res.json(getSettings(req.user.id)))
r.patch('/settings', (req, res) => res.json(patchSettings(req.user.id, req.body || {})))

export default r
