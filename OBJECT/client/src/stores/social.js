/* ============================================================
   交友 / 私信 / 管理员状态
   - 成员、关注、会话、消息全部来自服务端 SQLite（/api/social/*）
   - 没有任何预置示例成员、假会话或自动回复；没有其他注册用户时就是空的
   - 离线静态版没有后端，成员与消息自然为空，不会伪造用户
   - 管理员身份只来自服务端 /api/auth/me 的 isAdmin 字段（ADMIN_EMAILS 白名单）
   ============================================================ */
import { defineStore } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { useArchiveStore } from '@/stores/archive'
import { useCommunityStore } from '@/stores/community'
import { screenContent } from '@/data/communitySeed'
import { socialApi, adminApi } from '@/api'

const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
const now = () => new Date().toISOString()
const COLORS = ['#8b9cf5', '#7ab8a6', '#e0b184', '#c9a7e8', '#9dbf7e', '#8ea9d8']

function fmtJoined(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10)
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}`
}

function normalizeExhibition(e = {}) {
  const raw = String(e.date || e.updatedAt || e.createdAt || '')
  return {
    ...e,
    id: String(e.id || e.slug || ''),
    title: e.title || '未命名展览',
    subtitle: e.subtitle || '',
    description: e.description || '',
    cover: e.cover || '',
    date: e.date || (raw ? raw.slice(0, 7).replace('-', '.') : ''),
    tone: e.tone || '主色调',
    objectCount: Number(e.objectCount ?? (Array.isArray(e.objectIds) ? e.objectIds.length : 0)) || 0,
    audio: e.audio || null,
    objectIds: Array.isArray(e.objectIds) ? e.objectIds : []
  }
}

function normalizeMember(m = {}, prev = null) {
  const n = Number(m.id)
  const ex = Array.isArray(m.exhibitions)
    ? m.exhibitions.map(normalizeExhibition)
    : (prev?.exhibitions || [])
  return {
    ...(prev || {}),
    ...m,
    id: Number.isFinite(n) ? n : m.id,
    displayName: m.displayName || prev?.displayName || '未命名成员',
    username: m.username ?? prev?.username ?? '',
    avatar: m.avatar ?? prev?.avatar ?? '',
    bio: m.bio ?? prev?.bio ?? '',
    location: m.location ?? prev?.location ?? '',
    tags: Array.isArray(m.tags) ? m.tags : (prev?.tags || []),
    color: m.color || prev?.color || COLORS[Math.abs(Number(m.id) || 0) % COLORS.length],
    joined: m.joined || (m.createdAt ? fmtJoined(m.createdAt) : (prev?.joined || '')),
    exhibitions: ex,
    exhibitionCount: m.exhibitionCount ?? ex.length,
    followerCount: m.followerCount ?? prev?.followerCount ?? 0,
    followingCount: m.followingCount ?? prev?.followingCount ?? 0,
    following: Boolean(m.following),
    banned: Boolean(m.banned),
    muted: Boolean(m.muted)
  }
}

export const useSocialStore = defineStore('social', {
  state: () => ({
    members: [],
    threads: [],
    activeThreadId: null,
    loadedMembers: false,
    loadingMembers: false,
    loadingThreads: false,
    membersError: '',
    threadsError: '',
    // 仅保留管理台需要的本地展示字段；真实数据在服务端
    flaggedMessages: [],
    moderationLog: []
  }),

  getters: {
    isAdmin() { return Boolean(useAuthStore().user?.isAdmin) },
    member: (s) => (id) => s.members.find(m => Number(m.id) === Number(id)) || null,
    followingMembers: (s) => s.members.filter(m => m.following),
    banned: (s) => s.members.filter(m => m.banned),
    unreadTotal: (s) => s.threads.reduce((n, t) => n + (t.unread || 0), 0),
    sortedThreads: (s) => [...s.threads].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))),
    activeThread: (s) => s.threads.find(t => t.id === s.activeThreadId) || null,
    pendingCount() {
      const c = useCommunityStore()
      return c.pendingItems.length + c.pendingReports.length + this.flaggedMessages.filter(m => m.status === 'pending').length
    }
  },

  actions: {
    toast(msg, kind) { useArchiveStore().toast(msg, kind) },
    log(action, targetType, targetId, reason = '') {
      this.moderationLog.unshift({
        id: uid('log'), action, targetType, targetId: String(targetId),
        reason, at: now(), by: useAuthStore().displayName || '管理员'
      })
      this.moderationLog = this.moderationLog.slice(0, 120)
    },

    /* ---------- 成员目录（真实注册用户） ---------- */
    async loadMembers(force = false) {
      if (this.loadingMembers) return
      if (this.loadedMembers && !force) return
      this.loadingMembers = true
      try {
        const { items = [] } = await socialApi.members()
        const prev = new Map(this.members.map(m => [Number(m.id), m]))
        this.members = items.map(it => normalizeMember(it, prev.get(Number(it.id)) || null))
        this.loadedMembers = true
        this.membersError = ''
      } catch (e) {
        this.membersError = e?.message || '成员列表加载失败'
      } finally {
        this.loadingMembers = false
      }
    },

    mergeMember(raw, exhibitions) {
      if (!raw || raw.id == null) return null
      const id = Number(raw.id)
      const patch = exhibitions ? { ...raw, exhibitions } : raw
      const i = this.members.findIndex(m => Number(m.id) === id)
      const merged = normalizeMember(patch, i >= 0 ? this.members[i] : null)
      if (i >= 0) this.members.splice(i, 1, merged)
      else this.members.push(merged)
      return merged
    },

    async loadMember(id) {
      try {
        const { member, exhibitions } = await socialApi.member(id)
        if (!member) return null
        return this.mergeMember(member, exhibitions || member.exhibitions || [])
      } catch (e) {
        this.membersError = e?.message || '成员主页加载失败'
        return null
      }
    },

    async toggleFollow(id) {
      const m = this.member(id)
      if (!m) return false
      try {
        if (m.following) {
          await socialApi.unfollow(id)
          m.following = false
          m.followerCount = Math.max(0, (m.followerCount || 1) - 1)
          this.toast('已取消关注')
        } else {
          await socialApi.follow(id)
          m.following = true
          m.followerCount = (m.followerCount || 0) + 1
          this.toast('已关注，之后可以在「遇见」里找到 TA')
        }
      } catch (e) {
        this.toast(e?.message || '操作失败，请稍后再试', 'info')
      }
      return m.following
    },

    /* ---------- 私信（服务端会话与消息） ---------- */
    ensureThread(memberId) {
      const idStr = String(memberId)
      let t = this.threads.find(x => x.id === idStr)
      if (!t) {
        t = {
          id: idStr, memberId: Number(memberId), unread: 0,
          updatedAt: now(), lastText: '', messages: []
        }
        this.threads.unshift(t)
      }
      return t
    },

    async loadThreads(force = true) {
      if (this.loadingThreads) return
      if (!force && this.threads.length) return
      this.loadingThreads = true
      try {
        const { items = [] } = await socialApi.threads()
        const prev = new Map(this.threads.map(t => [Number(t.memberId), t]))
        this.threads = items.map(t => {
          const peerId = Number(t.peerId ?? t.member?.id)
          const p = prev.get(peerId)
          if (t.member) this.mergeMember({ ...t.member, id: peerId })
          const last = p?.messages?.at?.(-1)
          const updatedAt = t.lastAt || last?.at || p?.updatedAt || now()
          return {
            id: String(peerId),
            memberId: peerId,
            unread: Number(t.unread) || 0,
            updatedAt,
            lastText: t.lastText || last?.text || p?.lastText || '',
            messages: p?.messages || []
          }
        })
        this.threadsError = ''
      } catch (e) {
        this.threadsError = e?.message || '消息加载失败'
      } finally {
        this.loadingThreads = false
      }
    },

    async loadThread(memberId) {
      const idStr = String(memberId)
      try {
        const data = await socialApi.thread(idStr)
        const items = data?.items || []
        if (data?.member) this.mergeMember(data.member)
        let t = this.threads.find(x => x.id === idStr)
        if (!t) {
          t = {
            id: idStr, memberId: Number(memberId), unread: 0,
            updatedAt: now(), lastText: '', messages: []
          }
          this.threads.unshift(t)
        }
        t.messages = items.map(m => ({
          id: m.id, from: m.from === 'me' ? 'me' : 'them', text: m.text,
          at: m.at, status: m.status || 'published', reason: m.reason || ''
        }))
        t.lastText = t.messages.at(-1)?.text || t.lastText || ''
        if (t.messages.length) t.updatedAt = t.messages.at(-1).at || t.updatedAt
        t.unread = 0
        this.threadsError = ''
        return t
      } catch (e) {
        this.threadsError = e?.message || '消息加载失败'
        return this.threads.find(x => x.id === idStr) || null
      }
    },

    /** 轮询当前会话的新消息（不打断发送/不产生错误提示） */
    async refreshThread(memberId) {
      const idStr = String(memberId)
      try {
        const data = await socialApi.thread(idStr)
        const t = this.threads.find(x => x.id === idStr)
        if (!t || !Array.isArray(data?.items)) return
        const incoming = data.items.map(m => ({
          id: m.id, from: m.from === 'me' ? 'me' : 'them', text: m.text,
          at: m.at, status: m.status || 'published', reason: m.reason || ''
        }))
        if (incoming.length !== t.messages.length || incoming.at(-1)?.id !== t.messages.at(-1)?.id) {
          t.messages = incoming
          t.lastText = incoming.at(-1)?.text || t.lastText
          if (incoming.length) t.updatedAt = incoming.at(-1).at || t.updatedAt
        }
        t.unread = 0
      } catch (e) { /* 静默 */ }
    },

    openThread(memberId) {
      const t = this.ensureThread(memberId)
      this.activeThreadId = t.id
      return t
    },

    markRead(id) {
      const t = this.threads.find(x => x.id === id)
      if (t) t.unread = 0
    },

    async sendMessage(memberId, text) {
      const content = String(text || '').trim()
      if (!content) return { ok: false, reason: '还没写点什么。' }
      if (content.length > 1000) return { ok: false, reason: '消息太长了。' }
      const t = this.ensureThread(memberId)
      try {
        const res = await socialApi.sendMessage(memberId, content)
        const msg = {
          id: res.id, from: 'me', text: res.text ?? content,
          at: res.at || now(), status: res.status || 'published', reason: res.reason || ''
        }
        t.messages.push(msg)
        t.lastText = msg.text
        t.updatedAt = msg.at
        if (res.screened) this.toast('这条消息命中了内容安全规则，已送管理员审核', 'info')
        return { ok: true, screened: Boolean(res.screened), reason: res.reason || '', message: msg }
      } catch (e) {
        return { ok: false, reason: e?.message || '发送失败，请稍后再试' }
      }
    },

    async loadAll() {
      const jobs = [this.loadMembers(), this.loadThreads(false)]
      // 管理员的待审核数来自服务端全站内容，侧栏徽标与控制台共用
      if (this.isAdmin) jobs.push(useCommunityStore().loadAdmin())
      await Promise.allSettled(jobs)
    },

    /* ---------- 管理员：内容审核 / 举报 / 成员处置 ---------- */
    async approveContent(targetType, id) {
      const c = useCommunityStore()
      const ok = await c.moderate(targetType, id, 'published')
      if (ok) { this.log('通过内容', targetType, id); this.toast('内容已公开') }
      return ok
    },
    async hideContent(targetType, id, reason = '管理员判定不宜公开') {
      const c = useCommunityStore()
      const ok = await c.moderate(targetType, id, 'hidden', reason)
      if (ok) { this.log('隐藏内容', targetType, id, reason); this.toast('内容已隐藏') }
      return ok
    },
    async removeContent(targetType, id, reason = '管理员移除') {
      const c = useCommunityStore()
      const ok = await c.moderate(targetType, id, 'removed', reason)
      if (ok) { this.log('移除内容', targetType, id, reason); this.toast('内容已移除') }
      return ok
    },
    async resolveReport(id, status) {
      const c = useCommunityStore()
      const ok = await c.setReportStatus(id, status)
      if (ok) { this.log(status === 'reviewed' ? '处理举报' : '忽略举报', 'report', id); this.toast(status === 'reviewed' ? '举报已处理' : '举报已忽略') }
      return ok
    },
    approveMessage(id) {
      const f = this.flaggedMessages.find(x => x.id === id)
      if (!f) return false
      f.status = 'published'
      this.log('通过私信', 'message', id)
      this.toast('私信已放行')
      return true
    },
    discardMessage(id) {
      const f = this.flaggedMessages.find(x => x.id === id)
      if (!f) return false
      f.status = 'removed'
      this.log('拦截私信', 'message', id, f.reason)
      this.toast('私信已拦截')
      return true
    },
    async setMemberFlag(id, kind, value, reason = '') {
      try {
        await adminApi.setMemberFlag(id, { [kind]: Boolean(value), reason })
        const m = this.member(id)
        if (m) {
          if (kind === 'banned') m.banned = Boolean(value)
          if (kind === 'muted') m.muted = Boolean(value)
        }
        this.log(value ? (kind === 'banned' ? '停用账号' : '禁言账号') : '恢复账号', 'member', id, reason)
        this.toast(value ? (kind === 'banned' ? '账号已停用' : '账号已禁言') : '账号已恢复')
        await this.loadMembers(true)
      } catch (e) {
        this.toast(e?.message || '操作失败，请稍后再试', 'info')
      }
    }
  }
})
