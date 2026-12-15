/* ============================================================
   交友 / 私信 / 管理员审核数据层（libSQL 异步版）
   - 所有查询都带当前会话用户 id，绝不采信 body 里的 userId
   - 管理员动作写 moderation_log，可追溯
   - 列表接口尽量合并查询，减少云数据库往返次数
   ============================================================ */
import { get, all, run, batch } from './sqlite.js'
import { readArchive } from './storage.js'

const now = () => new Date().toISOString()
const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
const parse = (v, fb = []) => { try { return JSON.parse(v) } catch { return fb } }
const idArg = (id) => (Number.isFinite(Number(id)) ? Number(id) : String(id))

/* ---------- 成员目录 ---------- */
export async function userRow(id) {
  return get('SELECT * FROM users WHERE id = ?', [idArg(id)]) || null
}

function mapPublicExhibitions(archive) {
  return (archive?.exhibitions || [])
    .filter(e => e && e.visibility === 'public')
    .map(e => ({
      id: String(e.id || e.slug || ''), slug: e.slug || '',
      title: e.title || '未命名展览', subtitle: e.subtitle || '',
      description: e.description || '', cover: e.cover || '',
      objectIds: Array.isArray(e.objectIds) ? e.objectIds : [],
      audio: e.audio || null,
      updatedAt: e.updatedAt || e.createdAt || ''
    }))
}

export async function publicExhibitions(userId) {
  const archive = await readArchive(userId)
  return mapPublicExhibitions(archive)
}

export async function publicMember(row, viewerId = null) {
  if (!row) return null
  const id = Number(row.id)
  const [flags, archive, followers, followingCount, followingRow] = await Promise.all([
    get('SELECT banned, muted, note FROM user_flags WHERE userId = ?', [id]),
    readArchive(id),
    get('SELECT COUNT(*) AS n FROM social_follows WHERE followeeId = ?', [id]),
    get('SELECT COUNT(*) AS n FROM social_follows WHERE followerId = ?', [id]),
    viewerId
      ? get('SELECT 1 AS y FROM social_follows WHERE followerId = ? AND followeeId = ?', [Number(viewerId), id])
      : Promise.resolve(null)
  ])
  const ex = mapPublicExhibitions(archive)
  return {
    id, displayName: row.displayName || '', username: row.username || '',
    avatar: row.avatar || '', bio: row.bio || '', location: row.location || '',
    createdAt: row.createdAt,
    exhibitionCount: ex.length,
    followerCount: Number(followers?.n) || 0,
    followingCount: Number(followingCount?.n) || 0,
    following: Boolean(viewerId) && Boolean(followingRow),
    banned: Boolean(flags?.banned), muted: Boolean(flags?.muted), note: flags?.note || ''
  }
}

/** 成员目录：批量聚合关注数 / 展览数 / 状态，避免每人多次查询 */
export async function listMembers(viewerId) {
  const viewer = Number(viewerId) || 0
  const users = await all('SELECT * FROM users WHERE id != ? ORDER BY createdAt DESC', [viewer])
  if (!users.length) return []
  const [flags, followerRows, followingRows, myFollows, archives] = await Promise.all([
    all('SELECT userId, banned, muted, note FROM user_flags'),
    all('SELECT followeeId, COUNT(*) AS n FROM social_follows GROUP BY followeeId'),
    all('SELECT followerId, COUNT(*) AS n FROM social_follows GROUP BY followerId'),
    viewer ? all('SELECT followeeId FROM social_follows WHERE followerId = ?', [viewer]) : Promise.resolve([]),
    all('SELECT userId, exhibitions FROM archives')
  ])
  const flagMap = new Map(flags.map(f => [Number(f.userId), f]))
  const followerMap = new Map(followerRows.map(r => [Number(r.followeeId), Number(r.n) || 0]))
  const followingMap = new Map(followingRows.map(r => [Number(r.followerId), Number(r.n) || 0]))
  const myFollowSet = new Set(myFollows.map(r => Number(r.followeeId)))
  const exCountMap = new Map(archives.map(a => {
    const ex = parse(a.exhibitions, []).filter(e => e && e.visibility === 'public')
    return [Number(a.userId), ex.length]
  }))
  return users.map(row => {
    const id = Number(row.id)
    const f = flagMap.get(id) || {}
    return {
      id, displayName: row.displayName || '', username: row.username || '',
      avatar: row.avatar || '', bio: row.bio || '', location: row.location || '',
      createdAt: row.createdAt,
      exhibitionCount: exCountMap.get(id) || 0,
      followerCount: followerMap.get(id) || 0,
      followingCount: followingMap.get(id) || 0,
      following: Boolean(viewer) && myFollowSet.has(id),
      banned: Boolean(f.banned), muted: Boolean(f.muted), note: f.note || ''
    }
  })
}

/* ---------- 关注 ---------- */
export async function follow(viewerId, targetId) {
  if (Number(viewerId) === Number(targetId)) return { ok: false, error: '不能关注自己' }
  await run('INSERT OR IGNORE INTO social_follows(followerId, followeeId, createdAt) VALUES(?,?,?)',
    [Number(viewerId), Number(targetId), now()])
  return { ok: true, following: true }
}
export async function unfollow(viewerId, targetId) {
  await run('DELETE FROM social_follows WHERE followerId = ? AND followeeId = ?', [Number(viewerId), Number(targetId)])
  return { ok: true, following: false }
}
export async function followingIds(viewerId) {
  const rows = await all('SELECT followeeId FROM social_follows WHERE followerId = ?', [Number(viewerId)])
  return rows.map(r => Number(r.followeeId))
}

/* ---------- 私信（iOS 短信风格的数据源） ---------- */
export async function ensureThread(ownerId, peerId) {
  const args = [Number(ownerId), Number(peerId)]
  let t = await get('SELECT * FROM dm_threads WHERE ownerId = ? AND peerId = ?', args)
  if (!t) {
    await run('INSERT OR IGNORE INTO dm_threads(id,ownerId,peerId,updatedAt) VALUES(?,?,?,?)',
      [uid('th'), ...args, now()])
    t = await get('SELECT * FROM dm_threads WHERE ownerId = ? AND peerId = ?', args)
  }
  return t
}

export async function threadMessages(ownerId, peerId, limit = 200) {
  const t = await get('SELECT * FROM dm_threads WHERE ownerId = ? AND peerId = ?', [Number(ownerId), Number(peerId)])
  if (!t) return []
  const rows = await all('SELECT * FROM dm_messages WHERE threadId = ? ORDER BY createdAt ASC LIMIT ?', [t.id, limit])
  return rows.map(m => ({
    id: m.id, from: Number(m.senderId) === Number(ownerId) ? 'me' : 'them',
    text: m.content, at: m.createdAt, status: m.status, reason: m.reason,
    read: Boolean(m.readAt)
  }))
}

export async function listThreads(ownerId) {
  const owner = Number(ownerId)
  const rows = await all(`
    SELECT t.id, t.peerId, t.updatedAt,
      u.id AS peerUserId, u.displayName AS peerDisplayName, u.avatar AS peerAvatar, u.username AS peerUsername,
      (SELECT m.content FROM dm_messages m WHERE m.threadId = t.id ORDER BY m.createdAt DESC LIMIT 1) AS lastText,
      (SELECT m.createdAt FROM dm_messages m WHERE m.threadId = t.id ORDER BY m.createdAt DESC LIMIT 1) AS lastAt,
      (SELECT COUNT(*) FROM dm_messages m WHERE m.threadId = t.id AND m.receiverId = ? AND m.readAt IS NULL) AS unread
    FROM dm_threads t JOIN users u ON u.id = t.peerId
    WHERE t.ownerId = ?
    ORDER BY t.updatedAt DESC
  `, [owner, owner])
  return rows.map(t => ({
    peerId: Number(t.peerId),
    member: {
      id: Number(t.peerUserId), displayName: t.peerDisplayName || '',
      avatar: t.peerAvatar || '', username: t.peerUsername || ''
    },
    lastText: t.lastText || '', lastAt: t.lastAt || t.updatedAt,
    unread: Number(t.unread) || 0
  }))
}

export async function sendMessage(ownerId, peerId, text, screening) {
  const owner = Number(ownerId)
  const peer = Number(peerId)
  const t = await ensureThread(owner, peer)
  const m = {
    id: uid('dm'), threadId: t.id, senderId: owner, receiverId: peer,
    content: text, status: screening.status, reason: screening.reason || '', createdAt: now()
  }
  const insSql = `INSERT INTO dm_messages(id,threadId,senderId,receiverId,content,status,reason,createdAt)
                  VALUES(?,?,?,?,?,?,?,?)`
  const stmts = [
    [insSql, [m.id, m.threadId, m.senderId, m.receiverId, m.content, m.status, m.reason, m.createdAt]],
    ['UPDATE dm_threads SET updatedAt = ? WHERE id = ?', [m.createdAt, t.id]]
  ]
  // 对方会话里同步一条（双向可见，各存各的线程）；审核中的消息只留在发送方
  if (screening.status === 'published') {
    const mirror = await ensureThread(peer, owner)
    stmts.push([insSql, [uid('dm'), mirror.id, m.senderId, m.receiverId, m.content, m.status, m.reason, m.createdAt]])
    stmts.push(['UPDATE dm_threads SET updatedAt = ? WHERE id = ?', [m.createdAt, mirror.id]])
  }
  await batch(stmts)
  return { id: m.id, from: 'me', text, at: m.createdAt, status: m.status, reason: m.reason }
}

export async function markRead(ownerId, peerId) {
  const t = await get('SELECT * FROM dm_threads WHERE ownerId = ? AND peerId = ?', [Number(ownerId), Number(peerId)])
  if (!t) return 0
  const info = await run('UPDATE dm_messages SET readAt = ? WHERE threadId = ? AND receiverId = ? AND readAt IS NULL',
    [now(), t.id, Number(ownerId)])
  return info.changes
}

/* ---------- 管理员：审核 / 举报 / 成员处置 ---------- */
export async function contentItems(status = null) {
  const postSql = 'SELECT * FROM community_posts' + (status ? ' WHERE status = ?' : '') + ' ORDER BY createdAt DESC'
  const cmSql = 'SELECT * FROM community_comments' + (status ? ' WHERE status = ?' : '') + ' ORDER BY createdAt DESC'
  const args = status ? [status] : []
  const [postRows, cmRows] = await Promise.all([all(postSql, args), all(cmSql, args)])
  return [
    ...postRows.map(p => ({
      id: p.id, targetType: 'post', userId: p.userId, displayName: p.displayName,
      avatar: p.avatar, content: p.content, status: p.status, reason: p.reason,
      createdAt: p.createdAt, topic: p.topic
    })),
    ...cmRows.map(c => ({
      id: c.id, targetType: 'comment', userId: c.userId, displayName: c.displayName,
      avatar: c.avatar, content: c.content, status: c.status, reason: c.reason,
      createdAt: c.createdAt, topic: ''
    }))
  ].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
}

export async function setContentStatus(adminId, targetType, id, status, reason = '') {
  const table = targetType === 'post' ? 'community_posts' : targetType === 'comment' ? 'community_comments' : null
  if (!table) return false
  const hit = await get(`SELECT id FROM ${table} WHERE id = ?`, [String(id)])
  if (!hit) return false
  const r = String(reason || '').slice(0, 200)
  await batch([
    [`UPDATE ${table} SET status = ?, reason = ? WHERE id = ?`, [status, r, String(id)]],
    ['INSERT INTO moderation_log(adminId,action,targetType,targetId,reason,createdAt) VALUES(?,?,?,?,?,?)',
      [adminId, `content:${status}`, targetType, String(id), r, now()]]
  ])
  return true
}

export async function removeContent(adminId, targetType, id, reason = '') {
  return setContentStatus(adminId, targetType, id, 'removed', reason)
}

export async function reportItems(status = null) {
  const rows = await all(
    'SELECT * FROM community_reports' + (status ? ' WHERE status = ?' : '') + ' ORDER BY createdAt DESC',
    status ? [status] : []
  )
  return Promise.all(rows.map(async r => {
    const table = r.targetType === 'post' ? 'community_posts' : 'community_comments'
    const target = await get(`SELECT content, displayName, status FROM ${table} WHERE id = ?`, [r.targetId])
    return {
      id: r.id, targetType: r.targetType, targetId: r.targetId,
      reason: r.reason, status: r.status, createdAt: r.createdAt,
      handledAt: r.handledAt, excerpt: target?.content || '（内容已删除）',
      author: target?.displayName || '', contentStatus: target?.status || ''
    }
  }))
}

export async function setReportStatus(adminId, id, status) {
  const hit = await get('SELECT id FROM community_reports WHERE id = ?', [id])
  if (!hit) return false
  await batch([
    ['UPDATE community_reports SET status = ?, handledBy = ?, handledAt = ? WHERE id = ?', [status, adminId, now(), id]],
    ['INSERT INTO moderation_log(adminId,action,targetType,targetId,reason,createdAt) VALUES(?,?,?,?,?,?)',
      [adminId, `report:${status}`, 'report', String(id), '', now()]]
  ])
  return true
}

export async function createReportRecord(reporterId, targetType, targetId, reason) {
  if (!['post', 'comment'].includes(targetType)) return null
  try {
    const id = uid('rep')
    await run(`INSERT INTO community_reports(id,reporterId,targetType,targetId,reason,status,createdAt)
               VALUES(?,?,?,?,?, 'pending', ?)`,
      [id, Number(reporterId), targetType, String(targetId), String(reason || '').slice(0, 200), now()])
    return { id, status: 'pending' }
  } catch (e) { return null } // 唯一约束：重复举报
}

export async function setUserFlag(adminId, userId, patch, reason = '') {
  const u = await userRow(userId)
  if (!u) return false
  const uidNum = Number(userId)
  const cur = await get('SELECT * FROM user_flags WHERE userId = ?', [uidNum]) || { banned: 0, muted: 0, note: '' }
  const next = {
    banned: 'banned' in patch ? (patch.banned ? 1 : 0) : cur.banned,
    muted: 'muted' in patch ? (patch.muted ? 1 : 0) : cur.muted,
    note: String(reason || '').slice(0, 200)
  }
  const action = next.banned ? 'user:ban' : next.muted ? 'user:mute' : 'user:restore'
  await batch([
    [`INSERT INTO user_flags(userId,banned,muted,note) VALUES(?,?,?,?)
      ON CONFLICT(userId) DO UPDATE SET banned=excluded.banned, muted=excluded.muted, note=excluded.note`,
      [uidNum, next.banned, next.muted, next.note]],
    ['INSERT INTO moderation_log(adminId,action,targetType,targetId,reason,createdAt) VALUES(?,?,?,?,?,?)',
      [adminId, action, 'user', String(userId), next.note, now()]]
  ])
  return true
}

export async function log(adminId, action, targetType, targetId, reason = '') {
  await run('INSERT INTO moderation_log(adminId,action,targetType,targetId,reason,createdAt) VALUES(?,?,?,?,?,?)',
    [adminId, action, targetType, String(targetId), String(reason || '').slice(0, 200), now()])
}

export async function moderationLog(limit = 60) {
  return all('SELECT * FROM moderation_log ORDER BY id DESC LIMIT ?', [limit])
}

export async function adminOverview() {
  const row = await get(`
    SELECT
      (SELECT COUNT(*) FROM users) AS users,
      (SELECT COUNT(*) FROM community_posts) AS posts,
      (SELECT COUNT(*) FROM community_posts WHERE status = 'published') AS published,
      ((SELECT COUNT(*) FROM community_posts WHERE status = 'pending') +
       (SELECT COUNT(*) FROM community_comments WHERE status = 'pending')) AS pending,
      ((SELECT COUNT(*) FROM community_posts WHERE status IN ('hidden','removed')) +
       (SELECT COUNT(*) FROM community_comments WHERE status IN ('hidden','removed'))) AS hidden,
      (SELECT COUNT(*) FROM community_reports WHERE status = 'pending') AS reports,
      (SELECT COUNT(*) FROM social_follows) AS follows,
      (SELECT COUNT(*) FROM dm_messages) AS messages,
      (SELECT COUNT(*) FROM user_flags WHERE banned = 1) AS banned
  `)
  const out = {}
  for (const k of ['users', 'posts', 'published', 'pending', 'hidden', 'reports', 'follows', 'messages', 'banned']) {
    out[k] = Number(row?.[k]) || 0
  }
  return out
}

/** 用户被封禁 / 禁言时阻止写操作 */
export async function writeBlocked(userId) {
  const f = await get('SELECT banned, muted FROM user_flags WHERE userId = ?', [Number(userId)])
  if (!f) return null
  if (f.banned) return '账号已被管理员停用，暂时不能发布内容'
  if (f.muted) return '账号处于禁言状态，暂时不能发布内容'
  return null
}

export async function archiveStats(userId) {
  const a = await readArchive(userId)
  return {
    objects: (a.objects || []).length,
    exhibitions: mapPublicExhibitions(a).length,
    memories: (a.memories || []).length
  }
}

/* ---------- 社区内容写入（与管理员审核共用同一张表） ---------- */
export async function createPostRecord(userId, u, { content, topic, status, reason }) {
  const ts = now()
  const p = {
    id: uid('post'), userId: Number(userId), displayName: u.displayName || '', avatar: u.avatar || '',
    content, topic: String(topic || '').slice(0, 32), status, reason: reason || '',
    createdAt: ts, updatedAt: ts
  }
  await run(`INSERT INTO community_posts(id,userId,displayName,avatar,content,topic,status,reason,createdAt,updatedAt)
             VALUES(?,?,?,?,?,?,?,?,?,?)`,
    [p.id, p.userId, p.displayName, p.avatar, p.content, p.topic, p.status, p.reason, p.createdAt, p.updatedAt])
  return p
}
export async function findPostRecord(id) {
  return get('SELECT * FROM community_posts WHERE id = ?', [String(id)]) || null
}
export async function updatePostRecord(id, { content, status, reason }) {
  const p = await findPostRecord(id)
  if (!p) return null
  await run('UPDATE community_posts SET content = ?, status = ?, reason = ?, updatedAt = ? WHERE id = ?',
    [content, status, reason || '', now(), String(id)])
  return findPostRecord(id)
}
export async function removePostRecord(id) {
  await batch([
    ["UPDATE community_posts SET status = 'removed', updatedAt = ? WHERE id = ?", [now(), String(id)]],
    ["UPDATE community_comments SET status = 'removed' WHERE postId = ?", [String(id)]]
  ])
}
export async function listPostRecords({ page = 1, limit = 4, sort = 'latest' } = {}) {
  const order = sort === 'popular'
    ? `ORDER BY (SELECT COUNT(*) FROM community_likes l WHERE l.targetType='post' AND l.targetId = community_posts.id) DESC, createdAt DESC`
    : 'ORDER BY createdAt DESC'
  const [totalRow, rows] = await Promise.all([
    get("SELECT COUNT(*) AS n FROM community_posts WHERE status = 'published'"),
    all(`SELECT * FROM community_posts WHERE status = 'published' ${order} LIMIT ? OFFSET ?`,
      [limit, (page - 1) * limit])
  ])
  return { items: rows, total: Number(totalRow?.n) || 0, page, limit }
}
export async function createCommentRecord(userId, u, { postId, parentId, content, status, reason }) {
  const c = {
    id: uid('cm'), postId, userId: Number(userId), parentId: parentId || null,
    displayName: u.displayName || '', avatar: u.avatar || '',
    content, status, reason: reason || '', createdAt: now()
  }
  await run(`INSERT INTO community_comments(id,postId,userId,parentId,displayName,avatar,content,status,reason,createdAt)
             VALUES(?,?,?,?,?,?,?,?,?,?)`,
    [c.id, c.postId, c.userId, c.parentId, c.displayName, c.avatar, c.content, c.status, c.reason, c.createdAt])
  return c
}
export async function findCommentRecord(id) {
  return get('SELECT * FROM community_comments WHERE id = ?', [String(id)]) || null
}
export async function listCommentRecords(postId) {
  return all("SELECT * FROM community_comments WHERE postId = ? AND status = 'published' ORDER BY createdAt ASC", [String(postId)])
}
export async function removeCommentRecord(id) {
  await run("UPDATE community_comments SET status = 'removed' WHERE id = ? OR parentId = ?", [String(id), String(id)])
}
export async function likeCount(targetType, targetId) {
  const row = await get('SELECT COUNT(*) AS n FROM community_likes WHERE targetType = ? AND targetId = ?', [targetType, String(targetId)])
  return Number(row?.n) || 0
}
export async function isLiked(userId, targetType, targetId) {
  if (!userId) return false
  const row = await get('SELECT 1 AS y FROM community_likes WHERE userId = ? AND targetType = ? AND targetId = ?',
    [Number(userId), targetType, String(targetId)])
  return Boolean(row)
}
export async function toggleLike(userId, targetType, targetId) {
  const uidNum = Number(userId)
  const tid = String(targetId)
  const hit = await get('SELECT 1 AS y FROM community_likes WHERE userId = ? AND targetType = ? AND targetId = ?',
    [uidNum, targetType, tid])
  if (hit) {
    await run('DELETE FROM community_likes WHERE userId = ? AND targetType = ? AND targetId = ?', [uidNum, targetType, tid])
    return false
  }
  await run('INSERT OR IGNORE INTO community_likes(userId,targetType,targetId,createdAt) VALUES(?,?,?,?)',
    [uidNum, targetType, tid, now()])
  return true
}
export async function communityStats() {
  const row = await get(`
    SELECT
      (SELECT COUNT(*) FROM community_posts WHERE status = 'published') AS thoughts,
      (SELECT COUNT(DISTINCT userId) FROM community_posts WHERE status = 'published') AS voices,
      (SELECT COUNT(*) FROM community_comments WHERE status = 'published') AS replies
  `)
  return {
    thoughts: Number(row?.thoughts) || 0,
    voices: Number(row?.voices) || 0,
    replies: Number(row?.replies) || 0
  }
}

export { parse }
