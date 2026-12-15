/* ============================================================
   内存存储（DEMO / 无 MySQL 时）
   接入 MySQL 时，把这些方法替换成 schema.sql 对应的 SQL，
   路由层与前端契约不变。绝不在此存放 API 密钥。
   ============================================================ */
const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
const now = () => new Date().toISOString()

const conversations = new Map()
const messages = new Map()
const settings = new Map()
let posts = []
let comments = []
let likes = []
let reports = []

const QUESTIONS = [
  '今天有什么微小的事，让你好过一点？',
  '你最近发现了什么？',
  '有什么是你想记住的？',
  '你会给今天起个什么标题？'
]

/* ---------- AI ---------- */
export function getSettings(userId) {
  if (!settings.has(userId)) {
    settings.set(userId, {
      id: uid('set'), userId, proactiveGreetingsEnabled: true,
      widgetPosition: null, preferredTheme: null, createdAt: now(), updatedAt: now()
    })
  }
  return settings.get(userId)
}
export function patchSettings(userId, patch) {
  const s = getSettings(userId)
  if (typeof patch.proactiveGreetingsEnabled === 'boolean') s.proactiveGreetingsEnabled = patch.proactiveGreetingsEnabled
  if (patch.widgetPosition && typeof patch.widgetPosition === 'object') s.widgetPosition = patch.widgetPosition
  if (['day', 'night'].includes(patch.preferredTheme)) s.preferredTheme = patch.preferredTheme
  s.updatedAt = now()
  return s
}
export function listConversations(userId) {
  return [...conversations.values()].filter(c => c.userId === userId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}
export function ensureConversation(userId, id) {
  if (id && conversations.has(id) && conversations.get(id).userId === userId) return id
  const cid = uid('conv')
  conversations.set(cid, { id: cid, userId, title: '与 O 的对话', createdAt: now(), updatedAt: now() })
  messages.set(cid, [])
  return cid
}
export function getConversation(userId, id) {
  const c = conversations.get(id)
  return c && c.userId === userId ? c : null
}
export function getMessages(conversationId, limit = 12) {
  return (messages.get(conversationId) || []).slice(-limit).map(m => ({ role: m.role, content: m.content }))
}
export function addMessage(conversationId, role, content) {
  const arr = messages.get(conversationId) || []
  const m = { id: uid('msg'), conversationId, role, content, createdAt: now() }
  arr.push(m); messages.set(conversationId, arr)
  const c = conversations.get(conversationId)
  if (c) c.updatedAt = now()
  return m
}
export function deleteConversation(userId, id) {
  const c = conversations.get(id)
  if (!c || c.userId !== userId) return false
  conversations.delete(id); messages.delete(id)
  return true
}
export function clearConversation(userId, id) {
  const c = getConversation(userId, id)
  if (!c) return false
  messages.set(id, [])
  return true
}

/* ---------- 社区 ---------- */
export function listPosts({ page = 1, limit = 4, sort = 'latest' } = {}) {
  const arr = posts.filter(p => p.status === 'published')
  arr.sort(sort === 'popular'
    ? (a, b) => likeCount('post', b.id) - likeCount('post', a.id) || b.createdAt.localeCompare(a.createdAt)
    : (a, b) => b.createdAt.localeCompare(a.createdAt))
  const total = arr.length
  return { items: arr.slice((page - 1) * limit, page * limit), total, page, limit }
}
export function findPost(id) { return posts.find(p => p.id === id) || null }
export function createPost(userId, displayName, { content, topic, status }) {
  const p = { id: uid('post'), userId, displayName, avatar: '', content, topic: topic || '', status, createdAt: now(), updatedAt: now() }
  posts.unshift(p); return p
}
export function updatePost(id, patch) {
  const p = findPost(id); if (!p) return null
  Object.assign(p, patch, { updatedAt: now() }); return p
}
export function removePost(id) {
  const before = posts.length
  posts = posts.filter(p => p.id !== id)
  comments = comments.filter(c => c.postId !== id)
  likes = likes.filter(l => !(l.targetType === 'post' && l.targetId === id))
  return before !== posts.length
}
export function listComments(postId) { return comments.filter(c => c.postId === postId && c.status === 'published') }
export function findComment(id) { return comments.find(c => c.id === id) || null }
export function createComment(userId, displayName, { postId, parentId, content, status }) {
  const c = { id: uid('cm'), postId, userId, displayName, avatar: '', parentId: parentId || null, content, status, createdAt: now() }
  comments.push(c); return c
}
export function removeComment(id) {
  const ids = new Set([id, ...comments.filter(c => c.parentId === id).map(c => c.id)])
  const before = comments.length
  comments = comments.filter(c => !ids.has(c.id))
  likes = likes.filter(l => !(l.targetType === 'comment' && ids.has(l.targetId)))
  return before !== comments.length
}
export function likeCount(targetType, targetId) {
  return likes.filter(l => l.targetType === targetType && l.targetId === targetId).length
}
export function isLiked(userId, targetType, targetId) {
  return likes.some(l => l.userId === userId && l.targetType === targetType && l.targetId === targetId)
}
export function toggleLike(userId, targetType, targetId) {
  const i = likes.findIndex(l => l.userId === userId && l.targetType === targetType && l.targetId === targetId)
  if (i >= 0) { likes.splice(i, 1); return false }
  likes.push({ id: uid('like'), userId, targetType, targetId, createdAt: now() })
  return true
}
export function createReport(userId, { targetType, targetId, reason }) {
  if (reports.some(r => r.reporterId === userId && r.targetType === targetType && r.targetId === targetId)) return null
  const r = { id: uid('rep'), reporterId: userId, targetType, targetId, reason: String(reason || '').slice(0, 200), status: 'pending', createdAt: now() }
  reports.push(r); return r
}
export function dailyQuestion() {
  const day = Math.floor(Date.now() / 86400000)
  return { question: QUESTIONS[day % QUESTIONS.length], displayDate: new Date().toISOString().slice(0, 10), status: 'active' }
}
export function communityStats() {
  const pub = posts.filter(p => p.status === 'published')
  return {
    thoughts: pub.length,
    voices: new Set(pub.map(p => p.userId)).size,
    replies: comments.filter(c => c.status === 'published').length
  }
}

/* 演示种子数据（仅内存模式） */
export function seed() {
  const demo = [
    ['u-lin', '林间', '今天把书架最上层重新排了一遍，什么都没扔，只是让两本常翻的书离手近了一点。', '随手记'],
    ['u-mo', '默', '发现一首没有歌词的曲子，适合在下雨天整理旧照片。听了四遍，一张也没整理完。', '今日小发现'],
    ['u-yu', '雨生', '外婆家窗台上一直有个空罐头盒，里面什么都没有，几十年了谁也没动过。', '关于收藏'],
    ['u-an', '安', '有些想法不一定需要答案，只是想找个地方放下。', '无题'],
    ['u-qiao', '桥', '给去年拍的一卷胶卷起了名字，叫「还没到夏天」。冲出来其实已经是秋天了。', '想记住的']
  ]
  demo.forEach(([userId, displayName, content, topic], i) => {
    const p = createPost(userId, displayName, { content, topic, status: 'published' })
    p.createdAt = new Date(Date.now() - i * 3600000 * 7).toISOString()
  })
  if (posts[0]) {
    likes.push({ id: uid('like'), userId: 'u-mo', targetType: 'post', targetId: posts[0].id, createdAt: now() })
    likes.push({ id: uid('like'), userId: 'u-yu', targetType: 'post', targetId: posts[0].id, createdAt: now() })
    createComment('u-yu', '雨生', { postId: posts[0].id, parentId: null, content: '「离手近了一点」这个说法很好。', status: 'published' })
  }
}
