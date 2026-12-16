/* ============================================================
   AI 伙伴状态：对话、消息、偏好设置
   对应 ai_conversations / ai_messages / ai_settings
   原型阶段落在 localStorage；后端接入后由 useAiAssistant 走 /api/ai/*
   ============================================================ */
import { defineStore } from 'pinia'

const KEY = 'object.ai.v1'
const USER_ID = 'me' // 本地原型里的当前用户标识，服务端绝不信任前端传入的 user_id

function load() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch (e) { return null }
}
const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const now = () => new Date().toISOString()

export const useAiStore = defineStore('ai', {
  state: () => {
    const saved = load() || {}
    return {
      conversations: saved.conversations || [],
      messages: saved.messages || {},
      settings: {
        proactiveGreetingsEnabled: true,
        widgetPosition: null,
        preferredTheme: null,
        ...(saved.settings || {})
      },
      activeConversationId: saved.activeConversationId || null,
      lastGreetingAt: saved.lastGreetingAt || 0,
      greetingCountToday: saved.greetingCountToday || 0,
      mode: 'local', // 'local' | 'server'
      panelOpen: false
    }
  },

  getters: {
    activeMessages: (s) => s.messages[s.activeConversationId] || [],
    historyForApi: (s) => (s.messages[s.activeConversationId] || [])
      .filter(m => m.role === 'user' || m.role === 'assistant')
      .slice(-12)
      .map(m => ({ role: m.role, content: m.content }))
  },

  actions: {
    persist() {
      try {
        localStorage.setItem(KEY, JSON.stringify({
          conversations: this.conversations,
          messages: this.messages,
          settings: this.settings,
          activeConversationId: this.activeConversationId,
          lastGreetingAt: this.lastGreetingAt,
          greetingCountToday: this.greetingCountToday
        }))
      } catch (e) { /* storage unavailable */ }
    },
    ensureConversation() {
      if (this.activeConversationId && this.messages[this.activeConversationId]) return this.activeConversationId
      const id = uid('conv')
      this.conversations.unshift({ id, userId: USER_ID, title: '与 O 的对话', createdAt: now(), updatedAt: now() })
      this.messages[id] = []
      this.activeConversationId = id
      this.persist()
      return id
    },
    addMessage(role, content) {
      const id = this.ensureConversation()
      const m = { id: uid('msg'), conversationId: id, role, content, createdAt: now() }
      this.messages[id].push(m)
      const c = this.conversations.find(x => x.id === id)
      if (c) c.updatedAt = now()
      this.persist()
      return m
    },
    /** 流式过程中就地更新最后一条 assistant 消息 */
    appendToLastAssistant(chunk) {
      const arr = this.messages[this.activeConversationId]
      if (!arr || !arr.length) return
      const last = arr[arr.length - 1]
      if (last.role !== 'assistant') return
      last.content += chunk
      this.persist()
    },
    /** 流式失败后清空已拼出的半成品，改用非流式回复填充同一条气泡 */
    resetLastAssistant() {
      const arr = this.messages[this.activeConversationId]
      if (!arr || !arr.length) return
      const last = arr[arr.length - 1]
      if (last.role !== 'assistant') return
      last.content = ''
      delete last.error
      this.persist()
    },
    setLastAssistantError(text) {
      const arr = this.messages[this.activeConversationId]
      if (!arr || !arr.length) return
      arr[arr.length - 1].content = text
      arr[arr.length - 1].error = true
      this.persist()
    },
    clearConversation() {
      if (this.activeConversationId) this.messages[this.activeConversationId] = []
      this.persist()
    },
    deleteConversation(id) {
      this.conversations = this.conversations.filter(c => c.id !== id)
      delete this.messages[id]
      if (this.activeConversationId === id) this.activeConversationId = null
      this.persist()
    },
    savePosition(pos) {
      this.settings.widgetPosition = pos
      this.persist()
    },
    setGreetings(enabled) {
      this.settings.proactiveGreetingsEnabled = enabled
      this.persist()
    },
    markGreeting() {
      this.lastGreetingAt = Date.now()
      this.greetingCountToday += 1
      this.persist()
    },
    /** 通知频率限制：至少间隔 6 小时，每天最多 2 次，面板打开时不打扰 */
    canGreet() {
      if (!this.settings.proactiveGreetingsEnabled || this.panelOpen) return false
      if (Date.now() - this.lastGreetingAt < 6 * 60 * 60 * 1000) return false
      if (this.greetingCountToday >= 2) return false
      return true
    },
    setMode(mode) { this.mode = mode },
    setPanelOpen(v) { this.panelOpen = v }
  }
})
