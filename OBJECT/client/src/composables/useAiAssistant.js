/* ============================================================
   useAiAssistant — 单例：对话编排、SSE 流式、后端降级、主动问候
   后端可用时走 /api/ai/chat（DeepSeek 在服务端）；
   否则用本地人格引擎做逐字流式回复，保证原型阶段依然真能聊。
   ============================================================ */
import { ref, computed } from 'vue'
import router from '@/router'
import { useAiStore } from '@/stores/ai'
import { useArchiveStore } from '@/stores/archive'
import { buildAiContext } from './useAiContext'
import { useMascotAnimation } from './useMascotAnimation'
import { offlineReply, contextGreeting } from '@/data/aiPersona'
import { ACTION_LINES, ROUTE_LINES, IDLE_LINES, pickLine } from '@/data/mascotLines'

const sleep = (ms) => new Promise(r => setTimeout(r, ms))

let instance = null

export function useAiAssistant() {
  if (instance) return instance

  const ai = useAiStore()
  const archive = useArchiveStore()
  const anim = useMascotAnimation()
  const sending = ref(false)
  const greeting = ref('')
  const greetingVisible = ref(false)
  const context = computed(() => buildAiContext(router.currentRoute.value, archive))
  let greetingTimer = null

  /* ---------- 自言自语：3D 气泡里的即时短句，不写进对话历史 ---------- */
  let sayTimer = null, idleTimer = null, lastSayAt = 0
  let stopAction = null, stopRoute = null, installed = false

  function say(text, opts = {}) {
    const t = String(text || '').trim()
    if (!t) return
    const now = Date.now()
    if (t === greeting.value && now - lastSayAt < 6000) return // 同一句短时间内不重复念
    if (!opts.force && now - lastSayAt < 1600) return
    lastSayAt = now
    greeting.value = t
    greetingVisible.value = true
    anim.temporarily('speaking', 1500)
    clearTimeout(sayTimer)
    clearTimeout(greetingTimer)
    sayTimer = window.setTimeout(() => { greetingVisible.value = false }, opts.duration || 5200)
  }

  function scheduleIdle() {
    clearTimeout(idleTimer)
    idleTimer = window.setTimeout(() => {
      if (!ai.panelOpen && !greetingVisible.value) say(pickLine(IDLE_LINES), { duration: 4600 })
      scheduleIdle()
    }, 20000 + Math.random() * 18000)
  }

  function installLines() {
    if (installed) return
    installed = true
    // 监听档案动作：添加 / 删除 / 布展 / 主题等
    stopAction = archive.$onAction(({ name, after }) => {
      const lines = ACTION_LINES[name]
      if (!lines) return
      after(() => say(pickLine(lines), { force: true }))
    })
    // 监听页面：进入展览时那句固定的欢迎；顺便在切页/登录后重新确认模型是否在线
    let lastProbe = 0
    stopRoute = router.afterEach((to) => {
      const lines = ROUTE_LINES[to.name]
      if (lines) window.setTimeout(() => say(pickLine(lines), { force: true }), 950)
      const now = Date.now()
      if (ai.mode !== 'server' && now - lastProbe > 4000) { lastProbe = now; probe() }
    })
    // 首屏直接落在展览等页面时也要说
    const first = ROUTE_LINES[router.currentRoute.value.name]
    if (first) window.setTimeout(() => say(pickLine(first), { force: true }), 1800)
    scheduleIdle()
  }
  installLines()

  /** 探测后端是否真的接上了模型：
      用免登录的 /api/health（返回 deepseek 状态），避免匿名进留白时被 401 误判成离线；
      只有服务端确认已配置密钥才走在线模式，否则用本地人格引擎。 */
  async function probe(retry = true) {
    // 云函数冷启动 + Turso 连接常需 1.5~3s，超时给足 8s，避免误判为离线降级到本地人格
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), 8000)
    try {
      const res = await fetch('/api/health', { signal: ctl.signal, credentials: 'include' })
      if (res.ok) {
        const health = await res.json().catch(() => ({}))
        const online = health.deepseek === 'configured'
        ai.setMode(online ? 'server' : 'local')
        return online
      }
    } catch (e) { /* backend offline */ }
    finally { clearTimeout(t) }
    ai.setMode('local')
    // 首次冷启动超时后再补探一次，不重复排队
    if (retry) window.setTimeout(() => { if (ai.mode !== 'server') probe(false) }, 2600)
    return false
  }

  async function streamOffline(text) {
    const reply = offlineReply(text, context.value, ai.historyForApi)
    await sleep(340) // thinking
    anim.set('speaking')
    const chars = Array.from(reply)
    for (let i = 0; i < chars.length; i += 2) {
      ai.appendToLastAssistant(chars.slice(i, i + 2).join(''))
      await sleep(24)
    }
  }

  /** 非流式兜底：Netlify Functions 等平台可能截断 SSE，改用一次性 JSON 回复 */
  async function sendSync(text, userAlreadyStored) {
    const res = await fetch('/api/ai/chat-sync', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({
        message: text,
        context: context.value,
        conversationId: ai.activeConversationId,
        skipUser: !!userAlreadyStored
      })
    })
    if (!res.ok) throw new Error(`服务返回 ${res.status}`)
    const data = await res.json().catch(() => ({}))
    const reply = String(data.reply || '')
    if (!reply) throw new Error('空回复')
    ai.resetLastAssistant()
    anim.set('speaking')
    const chars = Array.from(reply)
    for (let i = 0; i < chars.length; i += 2) {
      ai.appendToLastAssistant(chars.slice(i, i + 2).join(''))
      await sleep(24)
    }
    anim.set('idle')
  }

  async function streamFromServer(text) {
    let reachedServer = false
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({
          message: text,
          context: context.value,
          conversationId: ai.activeConversationId
        })
      })
      if (!res.ok || !res.body) throw new Error(`服务返回 ${res.status}`)
      reachedServer = true
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buf = ''
      let spoken = false
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += decoder.decode(value, { stream: true })
        const parts = buf.split('\n\n')
        buf = parts.pop() || ''
        for (const part of parts) {
          for (const line of part.split('\n')) {
            if (!line.startsWith('data: ')) continue
            let payload
            try { payload = JSON.parse(line.slice(6)) } catch (e) { continue }
            if (payload.error) throw new Error(payload.error)
            if (payload.delta) {
              if (!spoken) { anim.set('speaking'); spoken = true }
              ai.appendToLastAssistant(payload.delta)
            }
            if (payload.done) { anim.set('idle'); return }
          }
        }
      }
      anim.set('idle')
      // SSE 正常结束但没有 done 包：平台可能截断了流，补一次非流式回复
      await sendSync(text, true)
    } catch (e) {
      if (reachedServer) {
        await sendSync(text, true)
        return
      }
      throw e
    }
  }

  async function send(text) {
    const t = String(text || '').trim()
    if (!t || sending.value) return
    sending.value = true
    greetingVisible.value = false
    ai.ensureConversation()
    ai.addMessage('user', t)
    ai.addMessage('assistant', '')
    anim.set('thinking')
    try {
      if (ai.mode === 'server') await streamFromServer(t)
      else await streamOffline(t)
    } catch (e) {
      // 后端临时不可用时退回本地人格，而不是把错误甩给用户
      ai.setMode('local')
      try { await streamOffline(t) }
      catch (e2) { ai.setLastAssistantError('刚走神了一下，再说一遍？') }
    } finally {
      sending.value = false
      if (anim.state === 'speaking' || anim.state === 'thinking') anim.set('idle')
    }
  }

  function maybeGreet() {
    if (!ai.canGreet()) return
    const text = contextGreeting(context.value) || pickLine(IDLE_LINES)
    say(text)
    ai.markGreeting()
  }
  function dismissGreeting() { greetingVisible.value = false }
  function clearHistory() {
    ai.clearConversation()
    archive.toast('对话已清空')
  }
  function togglePanel(v) {
    const next = v === undefined ? !ai.panelOpen : v
    ai.setPanelOpen(next)
    if (next) { greetingVisible.value = false; anim.noteActivity() }
  }

  instance = {
    ai, anim, context, sending, greeting, greetingVisible,
    probe, send, say, maybeGreet, dismissGreeting, clearHistory, togglePanel
  }
  return instance
}
