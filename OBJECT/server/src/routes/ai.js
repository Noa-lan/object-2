import { Router } from 'express'
import { requireUser } from '../auth.js'
import { limit } from '../rateLimit.js'
import { handleChat } from '../aiService.js'
import {
  getSettings, patchSettings, listConversations, getConversation,
  getMessages, deleteConversation, clearConversation
} from '../store.js'

const r = Router()
r.use(requireUser)

/* 流式对话：SSE */
r.post('/chat', limit('ai-chat', 20, 60000), handleChat)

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
