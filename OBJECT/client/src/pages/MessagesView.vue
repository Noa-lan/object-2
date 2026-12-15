<script setup>
import { ref, computed, nextTick, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronLeft, ChevronRight, Search, ArrowUp, Info, Plus, ShieldAlert, UserRound, MessageCircle } from 'lucide-vue-next'
import { useSocialStore } from '@/stores/social'

const route = useRoute()
const router = useRouter()
const social = useSocialStore()
const draft = ref('')
const notice = ref('')
const search = ref('')
const listEl = ref(null)
const mobileChat = ref(false)
const loading = ref(false)
const sending = ref(false)
let pollTimer = null

const previewOf = (t) => t.messages.at(-1)?.text || t.lastText || ''
const threads = computed(() => social.sortedThreads.filter(t => {
  const m = social.member(t.memberId)
  if (!search.value.trim()) return true
  const q = search.value.toLowerCase()
  return (m?.displayName || '').toLowerCase().includes(q) || previewOf(t).toLowerCase().includes(q)
}))
const active = computed(() => social.activeThread || null)
const peer = computed(() => active.value ? social.member(active.value.memberId) : null)
const messages = computed(() => active.value?.messages || [])
const peerInitial = (m) => (m?.displayName || '').slice(0, 1) || '·'

function fmtTime(iso) {
  const t = new Date(iso).getTime()
  if (!t) return ''
  const d = new Date(t), n = new Date()
  const same = d.toDateString() === n.toDateString()
  return same ? d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }) : `${d.getMonth() + 1}/${d.getDate()}`
}
function fmtDay(iso) {
  const d = new Date(iso), n = new Date()
  if (d.toDateString() === n.toDateString()) return '今天'
  const y = new Date(n); y.setDate(n.getDate() - 1)
  if (d.toDateString() === y.toDateString()) return '昨天'
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`
}
function dayLabel(i) {
  if (!messages.value.length) return ''
  const prev = messages.value[i - 1]
  const cur = messages.value[i]
  if (!prev || new Date(prev.at).toDateString() !== new Date(cur.at).toDateString()) return `${fmtDay(cur.at)} ${fmtTime(cur.at)}`
  if (new Date(cur.at).getTime() - new Date(prev.at).getTime() > 6 * 60000) return fmtTime(cur.at)
  return ''
}
function grouped(i) {
  const prev = messages.value[i - 1], cur = messages.value[i]
  return Boolean(prev && prev.from === cur.from && new Date(cur.at) - new Date(prev.at) < 3 * 60000)
}
function scrollBottom() {
  nextTick(() => { if (listEl.value) listEl.value.scrollTop = listEl.value.scrollHeight })
}

async function openWith(memberId) {
  const idStr = String(memberId)
  social.openThread(idStr)
  mobileChat.value = true
  loading.value = true
  try { await social.loadThread(idStr) } finally { loading.value = false }
  scrollBottom()
}

async function select(id) {
  const t = social.threads.find(x => x.id === id)
  if (!t) return
  social.activeThreadId = id
  social.markRead(id)
  mobileChat.value = true
  loading.value = true
  try { await social.loadThread(t.memberId) } finally { loading.value = false }
  scrollBottom()
}

async function send() {
  if (!active.value || !draft.value.trim() || sending.value) return
  const text = draft.value
  sending.value = true
  try {
    const res = await social.sendMessage(active.value.memberId, text)
    if (!res.ok) { notice.value = res.reason || '发送失败，请稍后再试'; return }
    notice.value = res.screened ? res.reason : ''
    draft.value = ''
    scrollBottom()
  } finally { sending.value = false }
}
function onKey(e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }

onMounted(async () => {
  await social.loadThreads(true)
  const withId = route.query.with
  if (withId) await openWith(String(withId))
  else if (!social.activeThreadId && social.sortedThreads.length) await select(social.sortedThreads[0].id)
  scrollBottom()
  pollTimer = window.setInterval(() => {
    if (active.value && !sending.value && !loading.value) social.refreshThread(active.value.memberId)
  }, 4000)
})
onBeforeUnmount(() => { if (pollTimer) clearInterval(pollTimer) })
watch(() => route.query.with, (v) => { if (v) openWith(String(v)) })
watch(() => messages.value.length, scrollBottom)
watch(active, () => { notice.value = '' }, { deep: false })
</script>

<template>
  <div class="im-page">
    <div class="im-shell" :class="{ 'show-chat': mobileChat }">
      <!-- 左：会话列表 -->
      <aside class="im-sidebar">
        <div class="im-side-head">
          <div>
            <span class="im-eyebrow">OBJECT. <span>/</span> MESSAGES</span>
            <h1>消息<span class="im-blue">.</span></h1>
          </div>
          <span class="im-unread" v-if="social.unreadTotal">{{ social.unreadTotal }} 条未读</span>
        </div>
        <div class="im-search"><Search :size="14" /><input v-model="search" placeholder="搜索" /></div>
        <div class="im-list">
          <button v-for="t in threads" :key="t.id" class="im-row" :class="{ on: active?.id === t.id }" @click="select(t.id)">
            <span class="im-avatar">
              <img v-if="social.member(t.memberId)?.avatar" :src="social.member(t.memberId).avatar" alt="" />
              <span v-else class="im-initial">{{ peerInitial(social.member(t.memberId)) }}</span>
              <i v-if="t.unread"></i>
            </span>
            <span class="im-row-main">
              <span class="im-row-top"><strong>{{ social.member(t.memberId)?.displayName || '成员' }}</strong><small>{{ fmtTime(t.updatedAt) }}</small></span>
              <span class="im-row-preview">{{ previewOf(t) || '还没有消息，打个招呼吧' }}</span>
            </span>
            <ChevronRight :size="14" class="im-chev" />
          </button>
          <div v-if="!threads.length" class="im-empty">暂时没有会话。<br />去「遇见」找个人聊聊吧。</div>
        </div>
        <button class="im-side-foot" @click="router.push('/app/people')"><Plus :size="13" /> 找新朋友</button>
      </aside>

      <!-- 右：仿 iOS 短信聊天 -->
      <section class="im-chat" v-if="active && peer">
        <header class="im-nav">
          <button class="im-nav-back" @click="mobileChat = false"><ChevronLeft :size="22" /></button>
          <div class="im-nav-person">
            <img v-if="peer.avatar" :src="peer.avatar" alt="" />
            <span v-else class="im-nav-initial">{{ peerInitial(peer) }}</span>
            <div><strong>{{ peer.displayName }}</strong><small>iMessage · {{ peer.username }}</small></div>
          </div>
          <button class="im-nav-info" title="查看主页" @click="router.push({ name: 'member', params: { id: peer.id } })"><Info :size="18" /></button>
        </header>

        <div ref="listEl" class="im-scroll">
          <div class="im-day-top">{{ fmtDay(messages[0]?.at || new Date().toISOString()) }}</div>
          <template v-for="(m, i) in messages" :key="m.id">
            <div v-if="dayLabel(i)" class="im-time">{{ dayLabel(i) }}</div>
            <div class="im-line" :class="[m.from === 'me' ? 'mine' : 'theirs', grouped(i) ? 'tight' : '']">
              <template v-if="m.from === 'them' && !grouped(i)">
                <img v-if="peer.avatar" class="im-mini-avatar" :src="peer.avatar" alt="" />
                <span v-else class="im-mini-avatar im-mini-initial">{{ peerInitial(peer) }}</span>
              </template>
              <span v-else-if="m.from === 'them'" class="im-mini-space"></span>
              <div class="im-bubble" :class="{ pending: m.status === 'pending' }">
                <span class="im-text">{{ m.text }}</span>
                <span v-if="m.status === 'pending'" class="im-flag"><ShieldAlert :size="11" /> 待管理员审核</span>
              </div>
            </div>
          </template>
          <div v-if="loading && !messages.length" class="im-chat-empty"><p>正在加载消息…</p></div>
          <div v-else-if="!messages.length" class="im-chat-empty"><MessageCircle :size="26" /><p>发第一条消息，打个招呼吧。</p></div>
        </div>

        <div class="im-compose">
          <button class="im-plus" title="查看资料" @click="router.push({ name: 'member', params: { id: peer.id } })"><UserRound :size="17" /></button>
          <div class="im-input-wrap">
            <input v-model="draft" placeholder="iMessage" @keydown="onKey" />
          </div>
          <button class="im-send" :disabled="!draft.trim() || sending" @click="send" aria-label="发送"><ArrowUp :size="17" :stroke-width="2.4" /></button>
        </div>
        <div class="im-compose-note">
          <span v-if="notice">{{ notice }}</span>
          <span v-else>内容会自动过一遍安全筛查，涉及联系方式或不良信息会先送管理员审核。</span>
        </div>
      </section>
      <section v-else class="im-chat im-nochat">
        <span class="im-nochat-icon"><MessageCircle :size="34" /></span>
        <p>选择一段对话</p>
        <small>或者在「遇见」里找个人开始</small>
      </section>
    </div>
  </div>
</template>

<style scoped>
.im-page { padding-top: 30px; font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', 'PingFang SC', 'Microsoft YaHei', sans-serif; }
.im-shell {
  display: grid; grid-template-columns: 320px 1fr; height: min(720px, calc(100vh - 150px)); min-height: 480px;
  border: 1px solid var(--border-soft); border-radius: 20px; overflow: hidden;
  background: var(--surface); box-shadow: 0 18px 60px rgba(20,20,40,.08);
}
/* ---- 会话列表 ---- */
.im-sidebar { display: flex; flex-direction: column; border-right: 1px solid var(--border-soft); background: color-mix(in srgb, var(--surface) 92%, var(--bg)); min-width: 0; }
.im-side-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; padding: 22px 20px 14px; }
.im-eyebrow { font-size: 9px; letter-spacing: .18em; color: var(--text-3); }
.im-eyebrow span { margin: 0 5px; opacity: .6; }
.im-side-head h1 { font-size: 30px; font-weight: 700; letter-spacing: -.03em; margin-top: 4px; }
.im-blue { color: #3478f6; }
.im-unread { font-size: 10px; color: #3478f6; padding-bottom: 5px; }
.im-search { display: flex; align-items: center; gap: 7px; margin: 0 16px 10px; padding: 8px 11px; border-radius: 10px; background: color-mix(in srgb, var(--text) 7%, transparent); color: var(--text-3); }
.im-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; font-size: 13px; color: var(--text); }
.im-list { flex: 1; overflow-y: auto; }
.im-row { width: 100%; display: flex; align-items: center; gap: 11px; padding: 11px 16px; text-align: left; border-bottom: 1px solid color-mix(in srgb, var(--text) 6%, transparent); }
.im-row:hover { background: color-mix(in srgb, var(--text) 4%, transparent); }
.im-row.on { background: #3478f6; }
.im-avatar { position: relative; flex-shrink: 0; width: 44px; height: 44px; border-radius: 50%; overflow: visible; }
.im-avatar img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; display: block; }
.im-initial { width: 100%; height: 100%; border-radius: 50%; display: grid; place-items: center; background: #d8e4fb; color: #27529d; font-size: 17px; font-weight: 700; }
.im-row.on .im-initial { background: #fff; color: #3478f6; }
.im-avatar i { position: absolute; left: -3px; top: 18px; width: 10px; height: 10px; border-radius: 50%; background: #3478f6; border: 2px solid var(--surface); }
.im-row.on .im-avatar i { border-color: #3478f6; background: #fff; }
.im-row-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.im-row-top { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.im-row-top strong { font-size: 14px; font-weight: 600; color: var(--text); }
.im-row-top small { font-size: 10px; color: var(--text-3); }
.im-row-preview { font-size: 12px; color: var(--text-3); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.im-row.on .im-row-top strong, .im-row.on .im-row-top small, .im-row.on .im-row-preview, .im-row.on .im-chev { color: #fff; }
.im-row.on .im-row-preview { opacity: .82; }
.im-chev { color: var(--text-3); opacity: .6; flex-shrink: 0; }
.im-empty, .im-chat-empty { padding: 50px 20px; text-align: center; color: var(--text-3); font-size: 12px; line-height: 2; }
.im-side-foot { margin: 12px 16px 16px; padding: 10px; border-radius: 10px; border: 1px dashed var(--border-soft); font-size: 11px; color: var(--text-3); display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
.im-side-foot:hover { color: #3478f6; border-color: #3478f6; }
/* ---- 聊天区 ---- */
.im-chat { display: flex; flex-direction: column; min-width: 0; background: var(--surface); }
.im-nav { position: relative; flex-shrink: 0; display: flex; align-items: center; justify-content: center; gap: 10px; height: 66px; padding: 0 16px; border-bottom: 1px solid var(--border-soft); background: color-mix(in srgb, var(--surface) 88%, transparent); backdrop-filter: blur(14px); }
.im-nav-person { display: flex; align-items: center; gap: 10px; }
.im-nav-person img { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; }
.im-nav-initial { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: #d8e4fb; color: #27529d; font-size: 14px; font-weight: 700; }
.im-nav-person div { display: flex; flex-direction: column; gap: 2px; text-align: center; }
.im-nav-person strong { font-size: 14px; font-weight: 600; }
.im-nav-person small { font-size: 9.5px; color: var(--text-3); letter-spacing: .02em; }
.im-nav-back, .im-nav-info { position: absolute; color: #3478f6; display: none; place-items: center; }
.im-nav-info { right: 20px; display: grid; }
.im-scroll { flex: 1; overflow-y: auto; padding: 16px 20px 20px; scroll-behavior: smooth; }
.im-day-top, .im-time { text-align: center; font-size: 10px; color: var(--text-3); letter-spacing: .02em; padding: 8px 0 12px; }
.im-time { padding: 12px 0 10px; }
.im-line { display: flex; align-items: flex-end; gap: 8px; margin-bottom: 10px; }
.im-line.tight { margin-bottom: 3px; }
.im-line.mine { justify-content: flex-end; }
.im-mini-avatar { width: 26px; height: 26px; border-radius: 50%; object-fit: cover; flex-shrink: 0; }
.im-mini-initial { display: grid; place-items: center; background: #d8e4fb; color: #27529d; font-size: 11px; font-weight: 700; }
.im-mini-space { width: 26px; flex-shrink: 0; }
.im-bubble { position: relative; max-width: min(74%, 460px); padding: 10px 15px; border-radius: 19px; font-size: 14px; line-height: 1.5; word-break: break-word; animation: bubble-pop 300ms var(--ease-out); }
@keyframes bubble-pop { from { transform: scale(.9); } to { transform: scale(1); } }
.im-line.theirs .im-bubble { background: #e9e9eb; color: #1c1c1e; border-bottom-left-radius: 6px; }
.im-line.mine .im-bubble { background: #3478f6; color: #fff; border-bottom-right-radius: 6px; }
.im-line.tight.theirs .im-bubble { border-bottom-left-radius: 19px; }
.im-line.tight.mine .im-bubble { border-bottom-right-radius: 19px; }
.im-bubble.pending { outline: 2px dashed #ff9f0a; outline-offset: 2px; }
.im-text { display: block; white-space: pre-wrap; }
.im-flag { display: flex; align-items: center; gap: 4px; margin-top: 6px; font-size: 10px; opacity: .82; }
.im-nochat { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; color: var(--text-3); }
.im-nochat-icon { color: #3478f6; opacity: .6; }
.im-nochat p { font-size: 16px; color: var(--text-2); }
.im-nochat small { font-size: 11px; }
.im-compose { flex-shrink: 0; display: flex; align-items: center; gap: 10px; padding: 12px 18px 6px; border-top: 1px solid var(--border-soft); }
.im-plus { color: var(--text-3); }
.im-plus:hover { color: #3478f6; }
.im-input-wrap { flex: 1; display: flex; align-items: center; border: 1px solid var(--border-soft); border-radius: 20px; padding: 0 14px; min-height: 38px; background: color-mix(in srgb, var(--text) 3%, transparent); }
.im-input-wrap:focus-within { border-color: #3478f6; }
.im-input-wrap input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--text); font-size: 14px; font-family: inherit; }
.im-send { width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; background: #3478f6; color: #fff; transition: transform 180ms, opacity 180ms; }
.im-send:hover:not(:disabled) { transform: scale(1.08); }
.im-send:disabled { opacity: .35; cursor: not-allowed; }
.im-compose-note { flex-shrink: 0; text-align: center; padding: 4px 18px 12px; font-size: 9.5px; color: var(--text-3); min-height: 24px; }
@media (max-width: 760px) {
  .im-page { padding-top: 16px; }
  .im-shell { grid-template-columns: 1fr; height: min(680px, calc(100vh - 130px)); }
  .im-sidebar { display: flex; }
  .im-chat { display: none; }
  .im-shell.show-chat .im-sidebar { display: none; }
  .im-shell.show-chat .im-chat { display: flex; }
  .im-nav-back { display: grid; left: 14px; }
}
</style>
