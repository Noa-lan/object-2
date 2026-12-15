/* ============================================================
   登录态 store
   唯一身份来源：服务端 /api/auth/me。
   不缓存 userId、不解析 token、不用 localStorage 判定登录，
   也不允许组件直接写 user —— 只能通过 authApi 让后端确认。
   ============================================================ */
import { defineStore } from 'pinia'
import { authApi, ApiError } from '@/api'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null,          // 只由服务端返回的公开字段
    ready: false,        // 首次 /me 校验是否完成
    config: null
  }),
  getters: {
    isLoggedIn: (s) => Boolean(s.user),
    displayName: (s) => s.user?.displayName || '',
    email: (s) => s.user?.email || ''
  },
  actions: {
    /** 每次应用启动都向后端确认一次会话；路由守卫会 await 它 */
    async load() {
      if (this.ready) return this.user
      try {
        const { user } = await authApi.me()
        this.user = user
      } catch (e) {
        this.user = null
      }
      try { this.config = await authApi.config() } catch (e) { /* 配置非关键 */ }
      this.ready = true
      return this.user
    },
    async login(email, password) {
      const data = await authApi.login({ email, password })
      this.user = data.user
      return data
    },
    async register(payload) {
      return authApi.register(payload)
    },
    async verifyEmail(email, code) {
      const data = await authApi.verifyEmail({ email, code })
      this.user = data.user // 后端验证通过后才建立登录态
      return data
    },
    async sendCode(email, purpose = 'verify') { return authApi.sendCode({ email, purpose }) },
    async forgot(email) { return authApi.forgot({ email }) },
    async reset(token, password) { return authApi.reset({ token, password }) },
    async patchProfile(patch) {
      const data = await authApi.patchProfile(patch)
      this.user = data.user
      return data
    },
    async logout() {
      try { await authApi.logout() } catch (e) { /* 即使失败也要清本地视图 */ }
      this.user = null
      // 清空档案内存态，杜绝换账号看到上一用户的数据
      try {
        const { useArchiveStore } = await import('@/stores/archive')
        useArchiveStore().clearLocal()
      } catch (e) { /* ignore */ }
    },
    /** 任意接口返回 401 时调用，避免前端继续假装登录 */
    invalidate() {
      this.user = null
    }
  }
})

export { ApiError }
