import { defineStore } from 'pinia'
import { TYPES } from '@/data/mock'
import { archiveApi } from '@/api'
import { useAuthStore } from '@/stores/auth'
import { removeAudio } from '@/utils/audioStore'

const clone = (v) => JSON.parse(JSON.stringify(v))
const uid = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const today = () => new Date().toISOString().slice(0, 10)

const emptyCollections = () => ({ objects: [], collections: [], exhibitions: [], memories: [], tags: [], activity: [] })

/* 整份档案同步到服务端。若首屏还没拉到服务端数据、或 PUT 暂时失败，
   把快照按用户暂存本地，等加载成功后按 id 合并回传，避免"以为存好了、换设备却没有"。 */
const PENDING_PREFIX = 'object.archive.pending.'
const payloadOf = (s) => ({
  objects: s.objects, collections: s.collections, exhibitions: s.exhibitions,
  memories: s.memories, tags: s.tags, activity: s.activity
})
function savePending(uid, payload) {
  try { localStorage.setItem(PENDING_PREFIX + uid, JSON.stringify(payload)) } catch (e) {}
}
function takePending(uid) {
  try {
    const raw = localStorage.getItem(PENDING_PREFIX + uid)
    if (!raw) return null
    localStorage.removeItem(PENDING_PREFIX + uid)
    return JSON.parse(raw)
  } catch (e) { return null }
}
let unloadBound = false

/** 由服务端账号资料派生档案主人展示对象（页面只读它的这些字段） */
function userFromAccount(account) {
  if (!account) {
    return { displayName: '', username: '', bio: '', location: '', avatar: '/images/avatar.jpg', joined: '', email: '' }
  }
  let joined = ''
  try {
    const d = new Date(account.createdAt)
    if (!Number.isNaN(d.getTime())) joined = `${d.getFullYear()} 年 ${d.getMonth() + 1} 月`
  } catch (e) {}
  return {
    displayName: account.displayName || account.email?.split('@')[0] || '',
    username: account.username || '',
    bio: account.bio || '',
    location: account.location || '',
    avatar: account.avatar || '/images/avatar.jpg',
    joined,
    email: account.email || ''
  }
}

export const useArchiveStore = defineStore('archive', {
  state: () => {
    let theme = 'day'
    try {
      const t = localStorage.getItem('object.theme')
      theme = t || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day')
    } catch (e) {}
    document.documentElement.setAttribute('data-theme', theme)
    return {
      // 空档案起步；登录后由 loadFromServer 从服务端拉取本用户数据
      ...emptyCollections(),
      user: userFromAccount(null),
      theme,
      sidebarCollapsed: false,
      mobileNavOpen: false,
      toasts: [],
      modal: null,
      viewMode: 'grid',
      cursor: { label: '', mode: '' },
      isPrototype: false,
      _loadedFor: null,     // 已加载数据的用户 id，换账号自动重拉
      _syncTimer: null,
      _syncing: false,
      _dirty: false,
      _retry: 0
    }
  },

  getters: {
    /** 预设类型 + 用户自定义类型（从已有物件派生，随档案一起持久化） */
    types: (s) => {
      const extra = [...new Set(s.objects.map(o => o.type).filter(Boolean))]
        .filter(t => !TYPES.includes(t))
      return [...TYPES, ...extra]
    },
    stats: (s) => ({
      objects: s.objects.length,
      collections: s.collections.length,
      exhibitions: s.exhibitions.length,
      memories: s.memories.length,
      publicExhibitions: s.exhibitions.filter(e => e.visibility === 'public').length,
      tags: s.tags.length
    }),
    recentlyAdded: (s) => [...s.objects].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 6),
    objectById: (s) => (id) => s.objects.find(o => o.id === id),
    collectionById: (s) => (id) => s.collections.find(c => c.id === id),
    exhibitionById: (s) => (id) => s.exhibitions.find(e => e.id === id),
    typeCounts() {
      return this.types.map(t => ({ name: t, count: this.objects.filter(o => o.type === t).length })).filter(t => t.count > 0)
    },
    collectionsForObject: (s) => (id) => s.collections.filter(c => c.objectIds.includes(id)),
    exhibitionsForObject: (s) => (id) => s.exhibitions.filter(e => e.objectIds.includes(id)),
    publicExhibitionBySlug: (s) => (slug) => s.exhibitions.find(e => e.slug === slug && e.visibility === 'public')
  },

  actions: {
    /** 登录后拉取当前用户档案；未登录则清空内存态，杜绝上一账号数据残留 */
    async loadFromServer(force = false, attempt = 0) {
      const auth = useAuthStore()
      const uidCur = auth.user?.id || null
      if (!uidCur) {
        this.clearLocal()
        return
      }
      if (!force && this._loadedFor === uidCur) {
        // 已加载过，仅同步一下用户资料展示
        this.user = userFromAccount(auth.user)
        return
      }
      try {
        const data = await archiveApi.all()
        this.objects = Array.isArray(data.objects) ? data.objects : []
        this.collections = Array.isArray(data.collections) ? data.collections : []
        this.exhibitions = Array.isArray(data.exhibitions) ? data.exhibitions : []
        this.memories = Array.isArray(data.memories) ? data.memories : []
        this.tags = Array.isArray(data.tags) ? data.tags : []
        this.activity = Array.isArray(data.activity) ? data.activity : []
        this._loadedFor = uidCur
        await this._mergePending(uidCur)
      } catch (e) {
        // 拉取失败也要清空，避免展示别人的数据；本地暂存的内容会在下次成功加载时合并
        this.clearLocal()
        if (attempt < 2) {
          await new Promise(r => setTimeout(r, 1200))
          return this.loadFromServer(force, attempt + 1)
        }
        this.toast('档案加载失败，请检查网络后刷新', 'error')
      }
      this.user = userFromAccount(auth.user)
      if (!unloadBound && typeof window !== 'undefined') {
        unloadBound = true
        window.addEventListener('pagehide', () => {
          if (this._dirty) savePending(useAuthStore().user?.id || 'anon', payloadOf(this))
        })
      }
    },

    /** 退出或换账号时清空内存态（主题是 UI 偏好，保留） */
    clearLocal() {
      Object.assign(this, emptyCollections())
      this.user = userFromAccount(null)
      this._loadedFor = null
    },

    /** 用账号资料刷新档案主人展示（资料页保存后调用） */
    refreshUser() {
      const auth = useAuthStore()
      this.user = userFromAccount(auth.user || this.user)
    },

    /** 整份回写服务端：防抖合并，保持 action 的同步调用方式不变 */
    snapshot() {
      this._dirty = true
      if (this._syncTimer) clearTimeout(this._syncTimer)
      this._syncTimer = setTimeout(() => this._flush(), 150)
    },
    /** 关页 / 切后台前尽力立即回写一次 */
    async flushNow() {
      if (this._syncTimer) { clearTimeout(this._syncTimer); this._syncTimer = null }
      await this._flush()
    },
    async _flush() {
      const uid = useAuthStore().user?.id || null
      if (!uid) return
      const payload = payloadOf(this)
      // 服务端档案还没加载到位：先暂存，避免用空档案覆盖掉另一台设备存的内容
      if (!this._loadedFor) { savePending(uid, payload); return }
      if (this._syncing) { this._dirty = true; return }
      this._syncing = true
      try {
        await archiveApi.save(payload)
        this._dirty = false
        this._retry = 0
      } catch (e) {
        // 失败绝不静默：本地留底 + 明确提示 + 退避重试
        savePending(uid, payload)
        this._dirty = true
        this.toast(`保存失败：${e?.message || '网络异常'}，已暂存，稍后自动重试`, 'error')
        if (this._retry < 5) {
          const delay = Math.min(15000, 1000 * (2 ** this._retry))
          this._retry++
          if (this._syncTimer) clearTimeout(this._syncTimer)
          this._syncTimer = setTimeout(() => this._flush(), delay)
        }
      } finally {
        this._syncing = false
        // 上传期间又发生了改动，补一次同步
        if (this._dirty && !this._syncTimer) this.snapshot()
      }
    },
    /** 服务端档案加载成功后，把本地暂存的改动按 id 并集补回去 */
    async _mergePending(uid) {
      const pending = takePending(uid)
      if (!pending) return
      let changed = false
      for (const key of ['objects', 'collections', 'exhibitions', 'memories', 'activity']) {
        const local = Array.isArray(pending[key]) ? pending[key] : []
        const remote = Array.isArray(this[key]) ? this[key] : []
        const ids = new Set(remote.map(x => String(x?.id)))
        const extra = local.filter(x => x?.id && !ids.has(String(x.id)))
        if (extra.length) { this[key] = [...remote, ...extra]; changed = true }
      }
      if (Array.isArray(pending.tags)) {
        for (const t of pending.tags) if (typeof t === 'string' && !this.tags.includes(t)) { this.tags.push(t); changed = true }
      }
      if (changed) { this._dirty = true; await this._flush() }
      else this._dirty = false
    },

    logActivity(kind, text, detail, extra = {}) {
      this.activity.unshift({ id: uid('act'), kind, text, detail, ...extra })
      this.activity = this.activity.slice(0, 24)
    },

    /* ---------- Theme（纯 UI 偏好，仍留本地） ---------- */
    setTheme(theme, animate = true) {
      if (animate) {
        document.documentElement.classList.add('theme-anim')
        window.setTimeout(() => document.documentElement.classList.remove('theme-anim'), 500)
      }
      this.theme = theme
      document.documentElement.setAttribute('data-theme', theme)
      try { localStorage.setItem('object.theme', theme) } catch (e) {}
    },
    toggleTheme() { this.setTheme(this.theme === 'day' ? 'night' : 'day') },
    toggleSidebar() { this.sidebarCollapsed = !this.sidebarCollapsed },
    toggleMobileNav(v) { this.mobileNavOpen = v === undefined ? !this.mobileNavOpen : v },

    /* ---------- Feedback ---------- */
    toast(message, kind = 'success') {
      const id = uid('toast')
      this.toasts.push({ id, message, kind })
      window.setTimeout(() => this.dismissToast(id), 3600)
    },
    dismissToast(id) { this.toasts = this.toasts.filter(t => t.id !== id) },
    openModal(type, payload = {}) { this.modal = { type, payload } },
    closeModal() { this.modal = null },
    setCursor(label = '', mode = '') { this.cursor = { label, mode } },

    /* ---------- Objects ---------- */
    addObject(data) {
      const count = this.objects.length + 1
      const obj = {
        id: uid('obj'), no: String(count).padStart(3, '0'),
        title: data.title.trim(), type: data.type,
        cover: data.cover || '/images/o27-stilllife.jpg',
        aspect: data.aspect || 'portrait',
        year: data.year || '', creator: data.creator || '',
        description: data.description || '', sourceUrl: data.sourceUrl || '',
        sourceLabel: data.sourceLabel || '个人记录',
        rating: Number(data.rating) || 0,
        collectedAt: data.collectedAt || today(),
        createdAt: today(),
        tags: Array.isArray(data.tags) ? data.tags : [],
        note: data.note || ''
      }
      this.objects.unshift(obj)
      for (const t of obj.tags) if (!this.tags.includes(t)) this.tags.push(t)
      this.logActivity('object', `收进了「${obj.title}」`, `${obj.type} · ${obj.collectedAt}`, { objectId: obj.id })
      this.snapshot()
      this.toast(`「${obj.title}」已收进档案`)
      return obj
    },
    updateObject(id, data) {
      const idx = this.objects.findIndex(o => o.id === id)
      if (idx < 0) return
      this.objects[idx] = { ...this.objects[idx], ...data, rating: Number(data.rating) || 0 }
      for (const t of (data.tags || [])) if (!this.tags.includes(t)) this.tags.push(t)
      this.logActivity('object', `更新了「${this.objects[idx].title}」`, `物件 · ${today()}`, { objectId: id })
      this.snapshot()
      this.toast('物件已更新')
    },
    deleteObject(id) {
      const obj = this.objects.find(o => o.id === id)
      if (!obj) return
      this.objects = this.objects.filter(o => o.id !== id)
      this.collections.forEach(c => { c.objectIds = c.objectIds.filter(x => x !== id) })
      this.exhibitions.forEach(e => { e.objectIds = e.objectIds.filter(x => x !== id) })
      this.memories = this.memories.filter(m => m.objectId !== id)
      this.logActivity('object', `移除了「${obj.title}」`, `物件 · ${today()}`)
      this.snapshot()
      this.toast(`已移除「${obj.title}」，相关关联也清理好了`)
    },

    /* ---------- Collections ---------- */
    addCollection(data) {
      const col = {
        id: uid('col'), title: data.title.trim(), subtitle: data.subtitle || '',
        description: data.description || '', cover: data.cover || '/images/c01-editorial.jpg',
        objectIds: [], createdAt: today(), updatedAt: today()
      }
      this.collections.unshift(col)
      this.logActivity('collection', `建好了「${col.title}」`, `清单 · ${today()}`, { collectionId: col.id })
      this.snapshot()
      this.toast(`清单「${col.title}」已建好`)
      return col
    },
    updateCollection(id, data) {
      const c = this.collections.find(x => x.id === id)
      if (!c) return
      Object.assign(c, data, { updatedAt: today() })
      this.snapshot(); this.toast('清单已更新')
    },
    addToCollection(collectionId, objectIds) {
      const c = this.collections.find(x => x.id === collectionId)
      if (!c) return 0
      let added = 0
      for (const id of objectIds) if (!c.objectIds.includes(id) && this.objectById(id)) { c.objectIds.push(id); added++ }
      c.updatedAt = today()
      this.snapshot()
      if (added) this.toast(`已把 ${added} 件放进「${c.title}」`)
      return added
    },
    removeFromCollection(collectionId, objectId) {
      const c = this.collections.find(x => x.id === collectionId)
      if (!c) return
      c.objectIds = c.objectIds.filter(x => x !== objectId)
      c.updatedAt = today(); this.snapshot()
      this.toast('已从清单移除，物件仍留在档案里')
    },
    reorderCollection(collectionId, from, to) {
      const c = this.collections.find(x => x.id === collectionId)
      if (!c || from === to) return
      const arr = c.objectIds
      const [item] = arr.splice(from, 1)
      arr.splice(to, 0, item)
      c.updatedAt = today(); this.snapshot()
      this.toast('顺序已保存')
    },
    deleteCollection(id) {
      const c = this.collections.find(x => x.id === id)
      if (!c) return
      this.collections = this.collections.filter(x => x.id !== id)
      this.snapshot(); this.toast(`「${c.title}」已删除，物件仍在档案里`)
    },

    /* ---------- Exhibitions ---------- */
    addExhibition(data) {
      const slug = (data.title || 'untitled').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Math.random().toString(36).slice(2, 6)
      const exh = {
        id: uid('exh'), title: data.title.trim(), slug,
        subtitle: data.subtitle || '', description: data.description || '',
        cover: data.cover || '/images/e01-museum.jpg',
        visibility: 'private', layout: data.layout || 'gallery',
        objectIds: Array.isArray(data.objectIds) ? data.objectIds : [],
        audio: data.audio || null,   // 每个展览独立的配乐：文件 / 氛围音 / 不配乐
        createdAt: today(), updatedAt: today()
      }
      this.exhibitions.unshift(exh)
      this.logActivity('exhibition', `建好了展览「${exh.title}」`, `草稿 · ${today()}`, { exhibitionId: exh.id })
      this.snapshot(); this.toast('展览草稿已建好')
      return exh
    },
    updateExhibition(id, data) {
      const e = this.exhibitions.find(x => x.id === id)
      if (!e) return
      Object.assign(e, data, { updatedAt: today() })
      this.logActivity('exhibition', `更新了「${e.title}」`, `${e.visibility === 'public' ? '已公开' : '草稿'} · ${today()}`, { exhibitionId: id })
      this.snapshot()
    },
    setExhibitionVisibility(id, visibility) {
      this.updateExhibition(id, { visibility })
      this.toast(visibility === 'public' ? '展览已公开，链接可以分享了' : '已设为私密，公开链接已失效')
    },
    /** 单独设置这个展览的配乐；传 null 表示回到安静展厅并清掉旧音频 */
    setExhibitionAudio(id, audio) {
      const e = this.exhibitions.find(x => x.id === id)
      if (!e) return
      const prev = e.audio
      if (prev?.kind === 'file' && (!audio || audio.key !== prev.key)) removeAudio(prev.key)
      e.audio = audio || null
      e.updatedAt = today()
      if (audio) this.logActivity('exhibition', `为「${e.title}」放上了一段声音`, `${audio.name || '氛围音'} · ${today()}`, { exhibitionId: id })
      this.snapshot()
    },
    reorderExhibition(id, from, to) {
      const e = this.exhibitions.find(x => x.id === id)
      if (!e || from === to) return
      const [item] = e.objectIds.splice(from, 1)
      e.objectIds.splice(to, 0, item)
      e.updatedAt = today(); this.snapshot(); this.toast('顺序已保存')
    },
    deleteExhibition(id) {
      const e = this.exhibitions.find(x => x.id === id)
      if (!e) return
      if (e.audio?.kind === 'file') removeAudio(e.audio.key)
      this.exhibitions = this.exhibitions.filter(x => x.id !== id)
      this.snapshot(); this.toast('展览已删除')
    },

    /* ---------- Memories ---------- */
    addMemory(data) {
      const m = {
        id: uid('mem'), objectId: data.objectId, date: data.date || today(),
        category: data.category || '随手记', content: data.content.trim(), image: data.image || ''
      }
      this.memories.unshift(m)
      this.logActivity('memory', `为「${this.objectById(m.objectId)?.title || '一件物件'}」写了一段记忆`, `记忆 · ${m.date}`, { objectId: m.objectId })
      this.snapshot(); this.toast('记忆已保存')
      return m
    },
    updateMemory(id, data) {
      const m = this.memories.find(x => x.id === id)
      if (!m) return
      Object.assign(m, data); this.snapshot(); this.toast('记忆已更新')
    },
    deleteMemory(id) {
      this.memories = this.memories.filter(m => m.id !== id)
      this.snapshot(); this.toast('记忆已删除')
    },

    /* ---------- Reset（改为清空档案，不再还原示例数据） ---------- */
    resetDemoData() {
      Object.assign(this, emptyCollections())
      this.snapshot()
      this.toast('档案已清空')
    }
  }
})
