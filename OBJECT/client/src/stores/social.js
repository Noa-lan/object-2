/* ============================================================
   交友 / 私信 / 管理员状态
   - 关注、会话、消息、封禁与审核日志本地持久化（离线双击也能玩）
   - 管理员身份只来自服务端 /api/auth/me 的 isAdmin 字段，
     由部署者在 ADMIN_EMAILS 白名单里指定，前端不提供任何自封入口
   ============================================================ */
import { defineStore } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { useArchiveStore } from '@/stores/archive'
import { useCommunityStore } from '@/stores/community'
import { screenContent } from '@/data/communitySeed'
import { MEMBERS, memberById, AUTO_REPLIES, REPLY_BY_MEMBER, SEED_THREADS } from '@/data/socialSeed'

const KEY = 'object.social.v1'
const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
const now = () => new Date().toISOString()
const minutesAgo = (n) => new Date(Date.now() - n * 60000).toISOString()

function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch { return null } }

function seedThreads() {
  return SEED_THREADS.map(t => ({
    id: uid('th'), memberId: t.memberId, unread: t.unread,
    updatedAt: minutesAgo(Math.abs(t.messages[t.messages.length - 1].at)),
    messages: t.messages.map((m, i) => ({
      id: `${t.memberId}-seed-${i}`, from: m.from, text: m.text,
      at: minutesAgo(Math.abs(m.at)), status: 'published', reason: ''
    }))
  }))
}

export const useSocialStore = defineStore('social', {
  state: () => {
    const saved = load() || {}
    return {
      follows: Array.isArray(saved.follows) ? saved.follows : [],
      threads: Array.isArray(saved.threads) ? saved.threads : seedThreads(),
      banned: Array.isArray(saved.banned) ? saved.banned : [],
      muted: Array.isArray(saved.muted) ? saved.muted : [],
      moderationLog: Array.isArray(saved.moderationLog) ? saved.moderationLog : [],
      flaggedMessages: Array.isArray(saved.flaggedMessages) ? saved.flaggedMessages : [],
      activeThreadId: null
    }
  },

  getters: {
    isAdmin() { return Boolean(useAuthStore().user?.isAdmin) },
    members() {
      return MEMBERS.map(m => ({
        ...m, following: this.follows.includes(m.id),
        banned: this.banned.includes(m.id), muted: this.muted.includes(m.id),
        followerCount: 12 + MEMBERS.indexOf(m) * 7 + (this.follows.includes(m.id) ? 1 : 0),
        exhibitionCount: m.exhibitions.length
      }))
    },
    member() { return (id) => this.members.find(m => m.id === id) || memberById(id) },
    followingMembers() { return this.members.filter(m => m.following) },
    unreadTotal: (s) => s.threads.reduce((n, t) => n + (t.unread || 0), 0),
    sortedThreads() {
      return [...this.threads].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    },
    activeThread: (s) => s.threads.find(t => t.id === s.activeThreadId) || null,
    pendingCount() {
      const c = useCommunityStore()
      return c.pendingItems.length + c.pendingReports.length + this.flaggedMessages.filter(m => m.status === 'pending').length
    }
  },

  actions: {
    persist() {
      try {
        localStorage.setItem(KEY, JSON.stringify({
          follows: this.follows, threads: this.threads, banned: this.banned, muted: this.muted,
          moderationLog: this.moderationLog, flaggedMessages: this.flaggedMessages
        }))
      } catch { /* storage unavailable */ }
    },
    toast(msg, kind) { useArchiveStore().toast(msg, kind) },
    log(action, targetType, targetId, reason = '') {
      this.moderationLog.unshift({
        id: uid('log'), action, targetType, targetId: String(targetId),
        reason, at: now(), by: useAuthStore().displayName || '管理员'
      })
      this.moderationLog = this.moderationLog.slice(0, 120)
      this.persist()
    },

    /* ---------- 关注 ---------- */
    toggleFollow(id) {
      const i = this.follows.indexOf(id)
      if (i >= 0) { this.follows.splice(i, 1); this.toast('已取消关注') }
      else { this.follows.push(id); this.toast('已关注，之后可以在「遇见」里找到 TA') }
      this.persist()
      return this.follows.includes(id)
    },

    /* ---------- 私信 ---------- */
    ensureThread(memberId) {
      let t = this.threads.find(x => x.memberId === memberId)
      if (!t) {
        t = { id: uid('th'), memberId, unread: 0, updatedAt: now(), messages: [] }
        this.threads.unshift(t)
        this.persist()
      }
      return t
    },
    openThread(memberId) {
      const t = this.ensureThread(memberId)
      this.activeThreadId = t.id
      this.markRead(t.id)
      return t
    },
    markRead(id) {
      const t = this.threads.find(x => x.id === id)
      if (t) { t.unread = 0; this.persist() }
    },
    sendMessage(memberId, text) {
      const content = String(text || '').trim()
      if (!content) return { ok: false, reason: '还没写点什么。' }
      if (content.length > 1000) return { ok: false, reason: '消息太长了。' }
      const m = this.member(memberId)
      if (m?.banned) return { ok: false, reason: '该账号已被管理员停用。' }
      const t = this.ensureThread(memberId)
      const sc = screenContent(content)
      const msg = { id: uid('dm'), from: 'me', text: content, at: now(), status: sc.status, reason: sc.reason }
      t.messages.push(msg)
      t.updatedAt = msg.at
      if (!sc.ok) {
        this.flaggedMessages.unshift({ ...msg, memberId, label: sc.label, group: sc.group })
        this.toast('这条消息命中了内容安全规则，已送管理员审核', 'info')
      }
      this.persist()
      if (sc.ok) this.scheduleReply(memberId)
      return { ok: true, screened: !sc.ok, reason: sc.reason, message: msg }
    },
    scheduleReply(memberId) {
      const t = this.threads.find(x => x.memberId === memberId)
      if (!t) return
      const pool = REPLY_BY_MEMBER[memberId] || AUTO_REPLIES
      const text = pool[Math.floor(Math.random() * pool.length)]
      window.setTimeout(() => {
        const cur = this.threads.find(x => x.memberId === memberId)
        if (!cur) return
        cur.messages.push({ id: uid('dm'), from: 'them', text, at: now(), status: 'published', reason: '' })
        cur.updatedAt = now()
        if (this.activeThreadId !== cur.id) cur.unread = (cur.unread || 0) + 1
        this.persist()
      }, 1500 + Math.random() * 1400)
    },
    clearThread(id) {
      const t = this.threads.find(x => x.id === id)
      if (!t) return
      t.messages = []; t.unread = 0; t.updatedAt = now()
      this.persist(); this.toast('对话已清空')
    },

    /* ---------- 管理员：内容审核 / 举报 / 成员处置 ---------- */
    approveContent(targetType, id) {
      const c = useCommunityStore()
      const ok = c.moderate(targetType, id, 'published')
      if (ok) { this.log('通过内容', targetType, id); this.toast('内容已公开') }
      return ok
    },
    hideContent(targetType, id, reason = '管理员判定不宜公开') {
      const c = useCommunityStore()
      const ok = c.moderate(targetType, id, 'hidden', reason)
      if (ok) { this.log('隐藏内容', targetType, id, reason); this.toast('内容已隐藏') }
      return ok
    },
    removeContent(targetType, id, reason = '管理员移除') {
      const c = useCommunityStore()
      const ok = c.moderate(targetType, id, 'removed', reason)
      if (ok) { this.log('移除内容', targetType, id, reason); this.toast('内容已移除') }
      return ok
    },
    resolveReport(id, status) {
      const c = useCommunityStore()
      const ok = c.setReportStatus(id, status)
      if (ok) { this.log(status === 'reviewed' ? '处理举报' : '忽略举报', 'report', id); this.toast(status === 'reviewed' ? '举报已处理' : '举报已忽略') }
      return ok
    },
    approveMessage(id) {
      const f = this.flaggedMessages.find(x => x.id === id)
      if (!f) return false
      f.status = 'published'
      const t = this.threads.find(x => x.memberId === f.memberId)
      const m = t?.messages.find(x => x.id === id)
      if (m) { m.status = 'published'; t.updatedAt = now() }
      this.log('通过私信', 'message', id)
      this.persist(); this.toast('私信已放行')
      return true
    },
    discardMessage(id) {
      const f = this.flaggedMessages.find(x => x.id === id)
      if (!f) return false
      f.status = 'removed'
      const t = this.threads.find(x => x.memberId === f.memberId)
      if (t) { t.messages = t.messages.filter(x => x.id !== id); t.updatedAt = now() }
      this.log('拦截私信', 'message', id, f.reason)
      this.persist(); this.toast('私信已拦截')
      return true
    },
    setMemberFlag(id, kind, value, reason = '') {
      const list = kind === 'banned' ? this.banned : this.muted
      const i = list.indexOf(id)
      if (value && i < 0) list.push(id)
      if (!value && i >= 0) list.splice(i, 1)
      this.log(value ? (kind === 'banned' ? '停用账号' : '禁言账号') : '恢复账号', 'member', id, reason)
      this.persist()
      this.toast(value ? (kind === 'banned' ? '账号已停用' : '账号已禁言') : '账号已恢复')
    }
  }
})
