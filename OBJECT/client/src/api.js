/* ============================================================
   服务端 API 封装
   - 会话在 HttpOnly cookie 里，浏览器自动带上（credentials: include）
   - 前端不保存、不生成、不伪造任何身份令牌
   - 401 统一抛 ApiError，由 auth store 决定清空登录态
   ============================================================ */
export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error || `请求失败（${status}）`)
    this.status = status
    this.code = body?.code || ''
    this.body = body || {}
  }
}

export async function api(path, { method = 'GET', body, signal, headers = {} } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'include',
    signal,
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', ...headers },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  })
  let data = {}
  try { data = await res.json() } catch (e) { /* 空响应 */ }
  if (!res.ok) throw new ApiError(res.status, data)
  return data
}

export const authApi = {
  config: () => api('/auth/config'),
  me: () => api('/auth/me'),
  register: (payload) => api('/auth/register', { method: 'POST', body: payload }),
  sendCode: (payload) => api('/auth/send-code', { method: 'POST', body: payload }),
  verifyEmail: (payload) => api('/auth/verify-email', { method: 'POST', body: payload }),
  login: (payload) => api('/auth/login', { method: 'POST', body: payload }),
  forgot: (payload) => api('/auth/forgot-password', { method: 'POST', body: payload }),
  reset: (payload) => api('/auth/reset-password', { method: 'POST', body: payload }),
  logout: () => api('/auth/logout', { method: 'POST' }),
  patchProfile: (payload) => api('/auth/profile', { method: 'PATCH', body: payload })
}

/* 展览配乐音频本体：上传/取回/删除都按服务端会话隔离，不进档案 JSON */
export const audioApi = {
  upload: (key, payload) => api(`/audio/${encodeURIComponent(key)}`, { method: 'POST', body: payload }),
  get: (key) => api(`/audio/${encodeURIComponent(key)}`),
  remove: (key) => api(`/audio/${encodeURIComponent(key)}`, { method: 'DELETE' })
}

/* 他人的公开展览：按 (ownerId, slug) 只读，匿名可访问；配乐本体单独取 */
export const publicExhibitionApi = {
  view: (ownerId, slug) => api(`/exhibitions/${encodeURIComponent(ownerId)}/${encodeURIComponent(slug)}`),
  audio: (ownerId, slug) => api(`/exhibitions/${encodeURIComponent(ownerId)}/${encodeURIComponent(slug)}/audio`)
}

export const archiveApi = {
  all: () => api('/archive'),
  save: (payload) => api('/archive', { method: 'PUT', body: payload }),
  list: (resource, params = {}) => {
    const q = new URLSearchParams(params).toString()
    return api(`/archive/${resource}${q ? '?' + q : ''}`)
  },
  create: (resource, payload) => api(`/archive/${resource}`, { method: 'POST', body: payload }),
  get: (resource, id) => api(`/archive/${resource}/${id}`),
  update: (resource, id, payload) => api(`/archive/${resource}/${id}`, { method: 'PATCH', body: payload }),
  remove: (resource, id) => api(`/archive/${resource}/${id}`, { method: 'DELETE' })
}

/* 交友 / 成员 / 关注 / 私信：全部走后端 SQLite，前端不再保存演示成员或假会话 */
export const socialApi = {
  me: () => api('/social/me'),
  members: () => api('/social/members'),
  member: (id) => api(`/social/members/${encodeURIComponent(id)}`),
  follow: (id) => api(`/social/follows/${encodeURIComponent(id)}`, { method: 'POST' }),
  unfollow: (id) => api(`/social/follows/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  follows: () => api('/social/follows'),
  threads: () => api('/social/threads'),
  thread: (id) => api(`/social/threads/${encodeURIComponent(id)}`),
  sendMessage: (id, content) => api(`/social/messages/${encodeURIComponent(id)}`, { method: 'POST', body: { content } })
}

/* 留白 / THE QUIET ROOM：公开内容走服务端，任何人跨设备看到的是同一份数据 */
export const communityApi = {
  posts: (params = {}) => {
    const q = new URLSearchParams(params).toString()
    return api(`/community/posts${q ? '?' + q : ''}`)
  },
  createPost: (payload) => api('/community/posts', { method: 'POST', body: payload }),
  updatePost: (id, payload) => api(`/community/posts/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  deletePost: (id) => api(`/community/posts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  comments: (postId) => api(`/community/posts/${encodeURIComponent(postId)}/comments?limit=50`),
  createComment: (postId, payload) => api(`/community/posts/${encodeURIComponent(postId)}/comments`, { method: 'POST', body: payload }),
  deleteComment: (id) => api(`/community/comments/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  like: (targetType, id, on) => api(`/community/${targetType === 'post' ? 'posts' : 'comments'}/${encodeURIComponent(id)}/like`, { method: on ? 'POST' : 'DELETE' }),
  report: (payload) => api('/community/reports', { method: 'POST', body: payload }),
  stats: () => api('/community/stats')
}

export const adminApi = {
  overview: () => api('/admin/overview'),
  members: () => api('/admin/members'),
  setMemberFlag: (id, patch) => api(`/admin/members/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch }),
  content: () => api('/admin/content'),
  reports: () => api('/admin/reports'),
  setContentStatus: (type, id, status) => api(`/admin/content/${type}/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status } }),
  removeContent: (type, id) => api(`/admin/content/${type}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  setReportStatus: (id, status) => api(`/admin/reports/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status } })
}
