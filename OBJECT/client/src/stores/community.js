/* ============================================================
   THE QUIET ROOM — 社区状态（服务端镜像）
   想法 / 回应 / 喜欢 / 举报 / 审核全部读写 /api/community/* 与 /api/admin/*，
   对应 community_posts / community_comments / community_likes / community_reports。
   不再使用 localStorage：任何设备、任何账号看到的都是同一份公开内容。
   ============================================================ */
import { defineStore } from 'pinia'
import { useArchiveStore } from '@/stores/archive'
import { communityApi, adminApi } from '@/api'
import { DAILY_QUESTIONS } from '@/data/communitySeed'

const ME = 'me'

/** 把服务端公开字段适配成原有组件使用的形状 */
const adaptPost = (p) => ({
  ...p,
  userId: p.isOwner ? ME : String(p.userId),
  likedBy: p.liked ? [ME] : [],
  likeCount: Number(p.likeCount) || 0,
  commentCount: Number(p.commentCount) || 0,
  status: p.status || 'published'
})
const adaptComment = (c) => ({
  ...c,
  userId: c.isOwner ? ME : String(c.userId),
  likedBy: c.liked ? [ME] : [],
  likeCount: Number(c.likeCount) || 0,
  status: c.status || 'published'
})
const adaptItem = (x) => ({
  ...x,
  kindLabel: x.targetType === 'post' ? '想法' : '回应',
  label: x.reason || ''
})
const why = (e, fallback = '请稍后重试') => e?.message || fallback

export const useCommunityStore = defineStore('community', {
  state: () => ({
    posts: [],          // 已加载的公开想法（分页累积）
    comments: [],       // 已展开帖子的回应缓存
    reports: [],        // 管理员：举报列表
    adminItems: [],     // 管理员：全站内容（含未公开）
    sort: 'latest',
    page: 1,
    pageSize: 4,
    total: 0,
    stats: { thoughts: 0, voices: 0, replies: 0, pending: 0 },
    loading: false,
    loaded: false,
    guidelineOpen: false
  }),

  getters: {
    me: () => {
      const a = useArchiveStore()
      return { userId: ME, displayName: a.user.displayName || '我', avatar: a.user.avatar || '' }
    },
    visiblePosts: (s) => s.posts.filter(p => p.status === 'published'),
    sortedPosts() {
      const arr = [...this.visiblePosts]
      if (this.sort === 'popular') {
        arr.sort((a, b) => (b.likeCount || 0) - (a.likeCount || 0) || String(b.createdAt).localeCompare(String(a.createdAt)))
      } else {
        arr.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      }
      return arr
    },
    pagedPosts() { return this.sortedPosts.slice(0, this.page * this.pageSize) },
    hasMore() { return this.posts.length < this.total },
    dailyQuestion() {
      const day = Math.floor(Date.now() / 86400000)
      return DAILY_QUESTIONS[day % DAILY_QUESTIONS.length]
    },
    commentsFor: (s) => (postId) => s.comments.filter(c => String(c.postId) === String(postId) && c.status === 'published'),
    commentCount() {
      return (postId) => {
        const cached = this.commentsFor(postId).length
        const post = this.posts.find(p => String(p.id) === String(postId))
        return cached || post?.commentCount || 0
      }
    },
    isLiked: () => (target) => !!(target?.likedBy || []).includes(ME),
    contentItems: (s) => s.adminItems,
    pendingItems() { return this.contentItems.filter(x => x.status === 'pending') },
    hiddenItems() { return this.contentItems.filter(x => ['hidden', 'removed'].includes(x.status)) },
    pendingReports: (s) => s.reports.filter(r => r.status === 'pending')
  },

  actions: {
    toast(msg, kind) { useArchiveStore().toast(msg, kind) },

    /** 首次进入留白：拉第一页 + 统计。失败不清空已有内容，可重试 */
    async load() {
      if (this.loading) return
      this.loading = true
      try {
        const [data, stats] = await Promise.all([
          communityApi.posts({ page: 1, limit: this.pageSize, sort: this.sort }),
          communityApi.stats().catch(() => null)
        ])
        this.posts = (data.items || []).map(adaptPost)
        this.total = Number(data.total) || 0
        this.page = 1
        if (stats) this.stats = {
          thoughts: Number(stats.thoughts) || 0,
          voices: Number(stats.voices) || 0,
          replies: Number(stats.replies) || 0,
          pending: 0
        }
        this.loaded = true
        await this.refreshComments()
      } catch (e) {
        this.toast(`社区内容加载失败：${why(e)}`, 'error')
      } finally {
        this.loading = false
      }
    },
    async setSort(v) {
      if (v !== 'latest' && v !== 'popular') return
      if (v === this.sort) return
      this.sort = v
      await this.load()
    },
    async loadMore() {
      if (this.loading || !this.hasMore) return
      this.loading = true
      try {
        const next = this.page + 1
        const data = await communityApi.posts({ page: next, limit: this.pageSize, sort: this.sort })
        const fresh = (data.items || []).map(adaptPost)
        const seen = new Set(this.posts.map(p => String(p.id)))
        this.posts = [...this.posts, ...fresh.filter(p => !seen.has(String(p.id)))]
        this.total = Number(data.total) || this.total
        this.page = next
        await this.refreshComments()
      } catch (e) {
        this.toast(`加载更多失败：${why(e)}`, 'error')
      } finally {
        this.loading = false
      }
    },
    /** 展开过评论的帖子，重新拉一次，保证跨设备 / 他人评论能看到 */
    async refreshComments() {
      const ids = [...new Set(this.comments.map(c => String(c.postId)))]
      if (!ids.length) return
      await Promise.allSettled(ids.map(id => this.loadComments(id)))
    },
    async loadComments(postId) {
      try {
        const data = await communityApi.comments(postId)
        const fresh = (data.items || []).map(adaptComment)
        this.comments = [
          ...this.comments.filter(c => String(c.postId) !== String(postId)),
          ...fresh
        ]
        return fresh
      } catch (e) {
        this.toast(`回应加载失败：${why(e)}`, 'error')
        return []
      }
    },

    /** 发帖：内容筛查、限流、归属都由服务端决定 */
    async createPost({ content, topic }) {
      const text = String(content || '').trim()
      if (!text) return { ok: false, reason: '还没写点什么。' }
      if (text.length > 500) return { ok: false, reason: '超过 500 字了。' }
      try {
        const post = await communityApi.createPost({ content: text, topic: topic || '' })
        await this.load()
        const screened = !!post.screened
        this.toast(screened ? '内容进入待审核，暂不公开' : '已经留下一句', screened ? 'info' : 'success')
        return { ok: true, screened, reason: post.reason || '', post }
      } catch (e) {
        return { ok: false, reason: why(e, '发布失败') }
      }
    },
    async updatePost(id, content) {
      const text = String(content || '').trim()
      if (!text || text.length > 500) return { ok: false, reason: '内容需在 500 字以内。' }
      try {
        const post = await communityApi.updatePost(id, { content: text })
        await this.load()
        this.toast(post.screened ? '改动进入待审核，暂不公开' : '已改好', post.screened ? 'info' : 'success')
        return { ok: true, screened: !!post.screened, reason: post.reason || '' }
      } catch (e) {
        this.toast(`修改失败：${why(e)}`, 'error')
        return { ok: false, reason: why(e, '修改失败') }
      }
    },
    async deletePost(id) {
      try {
        await communityApi.deletePost(id)
        this.comments = this.comments.filter(c => String(c.postId) !== String(id))
        await this.load()
        this.toast('这句已经收回')
        return true
      } catch (e) {
        this.toast(`删除失败：${why(e)}`, 'error')
        return false
      }
    },

    async toggleLike(targetType, id) {
      const target = targetType === 'post'
        ? this.posts.find(p => String(p.id) === String(id))
        : this.comments.find(c => String(c.id) === String(id))
      if (!target) return
      const on = !this.isLiked(target)
      try {
        const r = await communityApi.like(targetType, id, on)
        target.likedBy = r.liked ? [ME] : []
        target.likeCount = Number(r.likeCount) || 0
        if (targetType === 'post' && this.sort === 'popular') await this.load()
      } catch (e) {
        this.toast(e?.status === 401 ? '登录后才能喜欢' : `操作失败：${why(e)}`, 'error')
      }
    },

    async addComment({ postId, parentId = null, content }) {
      const text = String(content || '').trim()
      if (!text) return { ok: false, reason: '还没写点什么。' }
      if (text.length > 300) return { ok: false, reason: '评论请控制在 300 字以内。' }
      try {
        const c = await communityApi.createComment(postId, { content: text, parentId: parentId || null })
        await Promise.all([this.loadComments(postId), this.load()])
        return { ok: true, screened: !!c.screened, reason: c.reason || '' }
      } catch (e) {
        return { ok: false, reason: why(e, '发送失败') }
      }
    },
    async deleteComment(id) {
      const c = this.comments.find(x => String(x.id) === String(id))
      if (!c) return false
      try {
        await communityApi.deleteComment(id)
        await Promise.all([this.loadComments(c.postId), this.load()])
        this.toast('评论已删除')
        return true
      } catch (e) {
        this.toast(`删除失败：${why(e)}`, 'error')
        return false
      }
    },

    async report({ targetType, targetId, reason }) {
      try {
        await communityApi.report({ targetType, targetId, reason })
        this.toast('已收到，会有人来看')
        return { ok: true }
      } catch (e) {
        return { ok: false, reason: e?.status === 409 ? '这条已经举报过了' : why(e, '提交失败') }
      }
    },

    /* ---------- 管理员：只从服务端读，审核写回服务端 ---------- */
    async loadAdmin() {
      try {
        const [content, reports] = await Promise.all([adminApi.content(), adminApi.reports()])
        this.adminItems = (content.items || []).map(adaptItem)
        this.reports = reports.items || []
      } catch (e) {
        this.toast(`管理数据加载失败：${why(e)}`, 'error')
      }
    },
    async moderate(targetType, id, status, reason = '') {
      try {
        await adminApi.setContentStatus(targetType, id, status)
        await Promise.all([this.loadAdmin(), this.load()])
        return true
      } catch (e) {
        this.toast(`审核失败：${why(e)}`, 'error')
        return false
      }
    },
    async setReportStatus(id, status) {
      try {
        await adminApi.setReportStatus(id, status)
        await this.loadAdmin()
        return true
      } catch (e) {
        this.toast(`处理失败：${why(e)}`, 'error')
        return false
      }
    },
    /** 头像在发帖时由服务端快照，改头像后历史内容不回写，保留接口兼容 */
    syncMyAvatar() { return true },
    async resetCommunity() { await Promise.all([this.load(), this.loadAdmin()]) }
  }
})
