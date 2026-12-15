/* ============================================================
   THE QUIET ROOM — 社区状态
   对应 community_posts / community_comments / community_likes /
        community_reports / daily_questions
   原型阶段落在 localStorage，按 user_id 做归属与隔离。
   ============================================================ */
import { defineStore } from 'pinia'
import { useArchiveStore } from '@/stores/archive'
import {
  DAILY_QUESTIONS, TOPICS, screenContent
} from '@/data/communitySeed'

const KEY = 'object.community.v1'
const ME = 'me'

function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch (e) { return null } }
const clone = (v) => JSON.parse(JSON.stringify(v))
const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const now = () => new Date().toISOString()

export const useCommunityStore = defineStore('community', {
  state: () => {
    const saved = load() || {}
    return {
      // 首次进入为空，不再预置示例内容；每日一问/话题/公约等功能性文案照常保留
      posts: saved.posts || [],
      comments: saved.comments || [],
      reports: saved.reports || [],
      sort: 'latest',
      page: 1,
      pageSize: 4,
      guidelineOpen: false
    }
  },

  getters: {
    me: () => {
      const a = useArchiveStore()
      return { userId: ME, displayName: a.user.displayName || '我', avatar: a.user.avatar || '' }
    },
    visiblePosts: (s) => s.posts.filter(p => p.status === 'published'),
    sortedPosts() {
      const arr = [...this.visiblePosts]
      if (this.sort === 'popular') {
        arr.sort((a, b) => (b.likedBy?.length || 0) - (a.likedBy?.length || 0) || b.createdAt.localeCompare(a.createdAt))
      } else {
        arr.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      }
      return arr
    },
    pagedPosts() { return this.sortedPosts.slice(0, this.page * this.pageSize) },
    hasMore() { return this.pagedPosts.length < this.sortedPosts.length },
    stats: (s) => ({
      thoughts: s.posts.filter(p => p.status === 'published').length,
      voices: new Set(s.posts.filter(p => p.status === 'published').map(p => p.userId)).size,
      replies: s.comments.filter(c => c.status === 'published').length,
      pending: s.posts.filter(p => p.status === 'pending').length
    }),
    dailyQuestion() {
      const day = Math.floor(Date.now() / 86400000)
      return DAILY_QUESTIONS[day % DAILY_QUESTIONS.length]
    },
    commentsFor: (s) => (postId) => s.comments.filter(c => c.postId === postId && c.status === 'published'),
    commentCount: (s) => (postId) => s.comments.filter(c => c.postId === postId && c.status === 'published').length,
    isLiked: () => (target) => !!(target?.likedBy || []).includes(ME),
    /** 管理员视图：帖子 + 评论统一成一条审核流 */
    contentItems: (s) => [
      ...s.posts.map(p => ({ ...p, targetType: 'post', kindLabel: '想法' })),
      ...s.comments.map(c => ({ ...c, targetType: 'comment', kindLabel: '回应' }))
    ].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
    pendingItems() { return this.contentItems.filter(x => x.status === 'pending') },
    hiddenItems() { return this.contentItems.filter(x => ['hidden', 'removed'].includes(x.status)) },
    pendingReports: (s) => s.reports.filter(r => r.status === 'pending')
  },

  actions: {
    persist() {
      try {
        localStorage.setItem(KEY, JSON.stringify({ posts: this.posts, comments: this.comments, reports: this.reports }))
      } catch (e) { /* storage unavailable */ }
    },
    toast(msg, kind) { useArchiveStore().toast(msg, kind) },

    setSort(v) { this.sort = v; this.page = 1 },
    loadMore() { if (this.hasMore) this.page += 1 },

    /** 发帖：500 字上限、基础自动筛查、限流 */
    createPost({ content, topic }) {
      const text = String(content || '').trim()
      if (!text) return { ok: false, reason: '还没写点什么。' }
      if (text.length > 500) return { ok: false, reason: '超过 500 字了。' }
      const recent = this.posts.filter(p => p.userId === ME && Date.now() - new Date(p.createdAt).getTime() < 60000)
      if (recent.length >= 3) return { ok: false, reason: '慢一点，一分钟里已经留下三句了。' }
      const screen = screenContent(text)
      const post = {
        id: uid('post'), userId: ME,
        displayName: this.me.displayName, avatar: this.me.avatar,
        content: text, topic: TOPICS.includes(topic) ? topic : '',
        status: screen.status, createdAt: now(), updatedAt: now(), likedBy: []
      }
      this.posts.unshift(post)
      this.persist()
      if (screen.ok) { this.toast('已经留下一句'); this.sort = 'latest'; this.page = 1 }
      else this.toast('内容进入待审核，暂不公开', 'info')
      return { ok: true, screened: !screen.ok, reason: screen.reason, post }
    },
    updatePost(id, content) {
      const p = this.posts.find(x => x.id === id)
      if (!p || p.userId !== ME) return { ok: false }
      const text = String(content || '').trim()
      if (!text || text.length > 500) return { ok: false, reason: '内容需在 500 字以内。' }
      const screen = screenContent(text)
      Object.assign(p, { content: text, status: screen.status, updatedAt: now() })
      this.persist(); this.toast(screen.ok ? '已改好' : '改动进入待审核，暂不公开', screen.ok ? 'success' : 'info')
      return { ok: true, screened: !screen.ok, reason: screen.reason }
    },
    deletePost(id) {
      const p = this.posts.find(x => x.id === id)
      if (!p || p.userId !== ME) return
      this.posts = this.posts.filter(x => x.id !== id)
      this.comments = this.comments.filter(c => c.postId !== id)
      this.persist(); this.toast('这句已经收回')
    },

    /** 头像更换后，同步"我"已发布内容里的头像快照 */
    syncMyAvatar(avatar) {
      this.posts.forEach(p => { if (p.userId === ME) p.avatar = avatar })
      this.comments.forEach(c => { if (c.userId === ME) c.avatar = avatar })
      this.persist()
    },

    /** 点赞 / 取消点赞：likedBy 里同一个用户只出现一次（唯一约束语义） */
    toggleLike(targetType, id) {
      const target = targetType === 'post'
        ? this.posts.find(p => p.id === id)
        : this.comments.find(c => c.id === id)
      if (!target) return
      target.likedBy = target.likedBy || []
      const i = target.likedBy.indexOf(ME)
      if (i >= 0) target.likedBy.splice(i, 1)
      else target.likedBy.push(ME)
      this.persist()
    },

    /** 评论 / 回复：parentId 只能指向一级评论，嵌套最多两层 */
    addComment({ postId, parentId = null, content }) {
      const text = String(content || '').trim()
      if (!text) return { ok: false, reason: '还没写点什么。' }
      if (text.length > 300) return { ok: false, reason: '评论请控制在 300 字以内。' }
      const post = this.posts.find(p => p.id === postId)
      if (!post || post.status !== 'published') return { ok: false }
      let pid = null
      if (parentId) {
        const parent = this.comments.find(c => c.id === parentId && c.postId === postId)
        if (!parent) return { ok: false }
        pid = parent.parentId || parent.id // 回复回复时归到同一层
      }
      const recent = this.comments.filter(c => c.userId === ME && Date.now() - new Date(c.createdAt).getTime() < 60000)
      if (recent.length >= 5) return { ok: false, reason: '慢一点，稍后再写。' }
      const screen = screenContent(text)
      this.comments.push({
        id: uid('cm'), postId, userId: ME,
        displayName: this.me.displayName, avatar: this.me.avatar,
        parentId: pid, content: text, status: screen.status,
        createdAt: now(), likedBy: []
      })
      this.persist()
      return { ok: true, screened: !screen.ok, reason: screen.reason }
    },
    deleteComment(id) {
      const c = this.comments.find(x => x.id === id)
      if (!c || c.userId !== ME) return
      this.comments = this.comments.filter(x => x.id !== id && x.parentId !== id)
      this.persist(); this.toast('评论已删除')
    },

    /** 举报：同一个用户对同一目标只记一次 */
    report({ targetType, targetId, reason }) {
      if (this.reports.some(r => r.reporterId === ME && r.targetType === targetType && r.targetId === targetId)) {
        return { ok: false, reason: '这条已经举报过了。' }
      }
      this.reports.push({
        id: uid('rep'), reporterId: ME, targetType, targetId,
        reason: String(reason || '').slice(0, 200), status: 'pending', createdAt: now()
      })
      this.persist(); this.toast('已收到，会有人来看')
      return { ok: true }
    },

    /** 管理员专用：改内容状态（普通用户界面不暴露这些入口） */
    moderate(targetType, id, status, reason = '') {
      const target = targetType === 'post'
        ? this.posts.find(p => p.id === id)
        : this.comments.find(c => c.id === id)
      if (!target) return false
      Object.assign(target, { status, reason, updatedAt: now() })
      this.persist()
      return true
    },
    setReportStatus(id, status) {
      const r = this.reports.find(x => x.id === id)
      if (!r) return false
      Object.assign(r, { status, handledAt: now() })
      this.persist()
      return true
    },
    resetCommunity() {
      this.posts = []; this.comments = []
      this.reports = []; this.page = 1; this.sort = 'latest'
      this.persist(); this.toast('留白已清空')
    }
  }
})
