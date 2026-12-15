/* ============================================================
   交友 / 私信 / 管理员审核的 SQLite 数据层
   - 所有查询都带当前会话用户 id，绝不采信 body 里的 userId
   - 管理员动作写 moderation_log，可追溯
   ============================================================ */
import { db } from './sqlite.js'
import { readArchive } from './storage.js'

const now = () => new Date().toISOString()
const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
const parse = (v, fb = []) => { try { return JSON.parse(v) } catch { return fb } }

/* ---------- 成员目录 ---------- */
export function userRow(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(String(id)) || null
}

export function publicExhibitions(userId) {
  const archive = readArchive(userId)
  return (archive.exhibitions || [])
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

export function publicMember(row, viewerId = null) {
  if (!row) return null
  const id = Number(row.id)
  const flags = db.prepare('SELECT banned, muted, note FROM user_flags WHERE userId = ?').get(id) || {}
  const ex = publicExhibitions(id)
  return {
    id, displayName: row.displayName || '', username: row.username || '',
    avatar: row.avatar || '', bio: row.bio || '', location: row.location || '',
    createdAt: row.createdAt,
    exhibitionCount: ex.length,
    followerCount: db.prepare('SELECT COUNT(*) AS n FROM social_follows WHERE followeeId = ?').get(id).n,
    followingCount: db.prepare('SELECT COUNT(*) AS n FROM social_follows WHERE followerId = ?').get(id).n,
    following: viewerId ? Boolean(db.prepare('SELECT 1 FROM social_follows WHERE followerId = ? AND followeeId = ?').get(viewerId, id)) : false,
    banned: Boolean(flags.banned), muted: Boolean(flags.muted), note: flags.note || ''
  }
}

export function listMembers(viewerId) {
  return db.prepare('SELECT * FROM users WHERE id != ? ORDER BY createdAt DESC').all(String(viewerId))
    .map(u => publicMember(u, viewerId))
}

/* ---------- 关注 ---------- */
export function follow(viewerId, targetId) {
  if (Number(viewerId) === Number(targetId)) return { ok: false, error: '不能关注自己' }
  db.prepare('INSERT OR IGNORE INTO social_follows(followerId, followeeId, createdAt) VALUES(?,?,?)')
    .run(viewerId, targetId, now())
  return { ok: true, following: true }
}
export function unfollow(viewerId, targetId) {
  db.prepare('DELETE FROM social_follows WHERE followerId = ? AND followeeId = ?').run(viewerId, targetId)
  return { ok: true, following: false }
}
export function followingIds(viewerId) {
  return db.prepare('SELECT followeeId FROM social_follows WHERE followerId = ?').all(viewerId).map(r => Number(r.followeeId))
}

/* ---------- 私信（iOS 短信风格的数据源） ---------- */
export function ensureThread(ownerId, peerId) {
  let t = db.prepare('SELECT * FROM dm_threads WHERE ownerId = ? AND peerId = ?').get(ownerId, peerId)
  if (!t) {
    const id = uid('th')
    db.prepare('INSERT INTO dm_threads(id, ownerId, peerId, updatedAt) VALUES(?,?,?,?)').run(id, ownerId, peerId, now())
    t = { id, ownerId, peerId }
  }
  return t
}

export function threadMessages(ownerId, peerId, limit = 200) {
  const t = db.prepare('SELECT * FROM dm_threads WHERE ownerId = ? AND peerId = ?').get(ownerId, peerId)
  if (!t) return []
  return db.prepare('SELECT * FROM dm_messages WHERE threadId = ? ORDER BY createdAt ASC LIMIT ?').all(t.id, limit)
    .map(m => ({
      id: m.id, from: Number(m.senderId) === Number(ownerId) ? 'me' : 'them',
      text: m.content, at: m.createdAt, status: m.status, reason: m.reason,
      read: Boolean(m.readAt)
    }))
}

export function listThreads(ownerId) {
  return db.prepare('SELECT * FROM dm_threads WHERE ownerId = ? ORDER BY updatedAt DESC').all(ownerId)
    .map(t => {
      const last = db.prepare('SELECT * FROM dm_messages WHERE threadId = ? ORDER BY createdAt DESC LIMIT 1').get(t.id)
      const peer = userRow(t.peerId)
      return {
        peerId: Number(t.peerId),
        member: peer ? { id: peer.id, displayName: peer.displayName, avatar: peer.avatar, username: peer.username } : null,
        lastText: last?.content || '', lastAt: last?.createdAt || t.updatedAt,
        unread: db.prepare('SELECT COUNT(*) AS n FROM dm_messages WHERE threadId = ? AND receiverId = ? AND readAt IS NULL').get(t.id, ownerId).n
      }
    }).filter(t => t.member)
}

export function sendMessage(ownerId, peerId, text, screening) {
  const t = ensureThread(ownerId, peerId)
  const m = {
    id: uid('dm'), threadId: t.id, senderId: ownerId, receiverId: peerId,
    content: text, status: screening.status, reason: screening.reason || '', createdAt: now()
  }
  db.prepare(`INSERT INTO dm_messages(id,threadId,senderId,receiverId,content,status,reason,createdAt)
              VALUES(@id,@threadId,@senderId,@receiverId,@content,@status,@reason,@createdAt)`).run(m)
  db.prepare('UPDATE dm_threads SET updatedAt = ? WHERE id = ?').run(m.createdAt, t.id)
  // 对方会话里同步一条（双向可见，各存各的线程）
  if (screening.status === 'published') {
    const mirror = ensureThread(peerId, ownerId)
    db.prepare(`INSERT INTO dm_messages(id,threadId,senderId,receiverId,content,status,reason,createdAt)
                VALUES(@id,@threadId,@senderId,@receiverId,@content,@status,@reason,@createdAt)`)
      .run({ ...m, id: uid('dm'), threadId: mirror.id, senderId: ownerId, receiverId: peerId })
    db.prepare('UPDATE dm_threads SET updatedAt = ? WHERE id = ?').run(m.createdAt, mirror.id)
  }
  return { id: m.id, from: 'me', text, at: m.createdAt, status: m.status, reason: m.reason }
}

export function markRead(ownerId, peerId) {
  const t = db.prepare('SELECT * FROM dm_threads WHERE ownerId = ? AND peerId = ?').get(ownerId, peerId)
  if (!t) return 0
  return db.prepare('UPDATE dm_messages SET readAt = ? WHERE threadId = ? AND receiverId = ? AND readAt IS NULL')
    .run(now(), t.id, ownerId).changes
}

/* ---------- 管理员：审核 / 举报 / 成员处置 ---------- */
export function contentItems(status = null) {
  const postRows = status
    ? db.prepare('SELECT * FROM community_posts WHERE status = ? ORDER BY createdAt DESC').all(status)
    : db.prepare('SELECT * FROM community_posts ORDER BY createdAt DESC').all()
  const cmRows = status
    ? db.prepare('SELECT * FROM community_comments WHERE status = ? ORDER BY createdAt DESC').all(status)
    : db.prepare('SELECT * FROM community_comments ORDER BY createdAt DESC').all()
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

export function setContentStatus(adminId, targetType, id, status, reason = '') {
  const table = targetType === 'post' ? 'community_posts' : targetType === 'comment' ? 'community_comments' : null
  if (!table) return false
  const hit = db.prepare(`SELECT id FROM ${table} WHERE id = ?`).get(id)
  if (!hit) return false
  db.prepare(`UPDATE ${table} SET status = ?, reason = ? WHERE id = ?`).run(status, String(reason).slice(0, 200), id)
  log(adminId, `content:${status}`, targetType, id, reason)
  return true
}

export function removeContent(adminId, targetType, id, reason = '') {
  return setContentStatus(adminId, targetType, id, 'removed', reason)
}

export function reportItems(status = null) {
  const rows = status
    ? db.prepare('SELECT * FROM community_reports WHERE status = ? ORDER BY createdAt DESC').all(status)
    : db.prepare('SELECT * FROM community_reports ORDER BY createdAt DESC').all()
  return rows.map(r => {
    const table = r.targetType === 'post' ? 'community_posts' : 'community_comments'
    const target = db.prepare(`SELECT content, displayName, status FROM ${table} WHERE id = ?`).get(r.targetId)
    return {
      id: r.id, targetType: r.targetType, targetId: r.targetId,
      reason: r.reason, status: r.status, createdAt: r.createdAt,
      handledAt: r.handledAt, excerpt: target?.content || '（内容已删除）',
      author: target?.displayName || '', contentStatus: target?.status || ''
    }
  })
}

export function setReportStatus(adminId, id, status) {
  const hit = db.prepare('SELECT id FROM community_reports WHERE id = ?').get(id)
  if (!hit) return false
  db.prepare('UPDATE community_reports SET status = ?, handledBy = ?, handledAt = ? WHERE id = ?')
    .run(status, adminId, now(), id)
  log(adminId, `report:${status}`, 'report', id, '')
  return true
}

export function createReportRecord(reporterId, targetType, targetId, reason) {
  if (!['post', 'comment'].includes(targetType)) return null
  try {
    const id = uid('rep')
    db.prepare(`INSERT INTO community_reports(id,reporterId,targetType,targetId,reason,status,createdAt)
                VALUES(?,?,?,?,?, 'pending', ?)`).run(id, reporterId, targetType, targetId, String(reason || '').slice(0, 200), now())
    return { id, status: 'pending' }
  } catch { return null } // 唯一约束：重复举报
}

export function setUserFlag(adminId, userId, patch, reason = '') {
  const u = userRow(userId)
  if (!u) return false
  const cur = db.prepare('SELECT * FROM user_flags WHERE userId = ?').get(userId) || { banned: 0, muted: 0, note: '' }
  const next = {
    banned: 'banned' in patch ? (patch.banned ? 1 : 0) : cur.banned,
    muted: 'muted' in patch ? (patch.muted ? 1 : 0) : cur.muted,
    note: String(reason).slice(0, 200)
  }
  db.prepare(`INSERT INTO user_flags(userId,banned,muted,note) VALUES(?,?,?,?)
              ON CONFLICT(userId) DO UPDATE SET banned=excluded.banned, muted=excluded.muted, note=excluded.note`)
    .run(userId, next.banned, next.muted, next.note)
  log(adminId, next.banned ? 'user:ban' : next.muted ? 'user:mute' : 'user:restore', 'user', String(userId), reason)
  return true
}

export function log(adminId, action, targetType, targetId, reason = '') {
  db.prepare('INSERT INTO moderation_log(adminId,action,targetType,targetId,reason,createdAt) VALUES(?,?,?,?,?,?)')
    .run(adminId, action, targetType, String(targetId), String(reason).slice(0, 200), now())
}

export function moderationLog(limit = 60) {
  return db.prepare('SELECT * FROM moderation_log ORDER BY id DESC LIMIT ?').all(limit)
}

export function adminOverview() {
  const one = (sql, ...args) => db.prepare(sql).get(...args).n
  return {
    users: one('SELECT COUNT(*) AS n FROM users'),
    posts: one('SELECT COUNT(*) AS n FROM community_posts'),
    published: one("SELECT COUNT(*) AS n FROM community_posts WHERE status = 'published'"),
    pending: one("SELECT COUNT(*) AS n FROM community_posts WHERE status = 'pending'") +
             one("SELECT COUNT(*) AS n FROM community_comments WHERE status = 'pending'"),
    hidden: one("SELECT COUNT(*) AS n FROM community_posts WHERE status IN ('hidden','removed')") +
            one("SELECT COUNT(*) AS n FROM community_comments WHERE status IN ('hidden','removed')"),
    reports: one("SELECT COUNT(*) AS n FROM community_reports WHERE status = 'pending'"),
    follows: one('SELECT COUNT(*) AS n FROM social_follows'),
    messages: one('SELECT COUNT(*) AS n FROM dm_messages'),
    banned: one('SELECT COUNT(*) AS n FROM user_flags WHERE banned = 1')
  }
}

/** 用户被封禁 / 禁言时阻止写操作 */
export function writeBlocked(userId) {
  const f = db.prepare('SELECT banned, muted FROM user_flags WHERE userId = ?').get(userId)
  if (!f) return null
  if (f.banned) return '账号已被管理员停用，暂时不能发布内容'
  if (f.muted) return '账号处于禁言状态，暂时不能发布内容'
  return null
}

export function archiveStats(userId) {
  const a = readArchive(userId)
  return {
    objects: (a.objects || []).length,
    exhibitions: publicExhibitions(userId).length,
    memories: (a.memories || []).length
  }
}

/* ---------- 社区内容写入（与管理员审核共用同一张表） ---------- */
export function createPostRecord(userId, u, { content, topic, status, reason }) {
  const p = {
    id: uid('post'), userId, displayName: u.displayName || '', avatar: u.avatar || '',
    content, topic: String(topic || '').slice(0, 32), status, reason: reason || '',
    createdAt: now(), updatedAt: now()
  }
  db.prepare(`INSERT INTO community_posts(id,userId,displayName,avatar,content,topic,status,reason,createdAt,updatedAt)
              VALUES(@id,@userId,@displayName,@avatar,@content,@topic,@status,@reason,@createdAt,@updatedAt)`).run(p)
  return p
}
export function findPostRecord(id) {
  return db.prepare('SELECT * FROM community_posts WHERE id = ?').get(String(id)) || null
}
export function updatePostRecord(id, { content, status, reason }) {
  const p = findPostRecord(id); if (!p) return null
  db.prepare('UPDATE community_posts SET content = ?, status = ?, reason = ?, updatedAt = ? WHERE id = ?')
    .run(content, status, reason || '', now(), id)
  return findPostRecord(id)
}
export function removePostRecord(id) {
  db.prepare("UPDATE community_posts SET status = 'removed', updatedAt = ? WHERE id = ?").run(now(), id)
  db.prepare("UPDATE community_comments SET status = 'removed' WHERE postId = ?").run(id)
}
export function listPostRecords({ page = 1, limit = 4, sort = 'latest' } = {}) {
  const total = db.prepare("SELECT COUNT(*) AS n FROM community_posts WHERE status = 'published'").get().n
  const order = sort === 'popular'
    ? `ORDER BY (SELECT COUNT(*) FROM community_likes l WHERE l.targetType='post' AND l.targetId = community_posts.id) DESC, createdAt DESC`
    : 'ORDER BY createdAt DESC'
  const rows = db.prepare(`SELECT * FROM community_posts WHERE status = 'published' ${order} LIMIT ? OFFSET ?`)
    .all(limit, (page - 1) * limit)
  return { items: rows, total, page, limit }
}
export function createCommentRecord(userId, u, { postId, parentId, content, status, reason }) {
  const c = {
    id: uid('cm'), postId, userId, parentId: parentId || null,
    displayName: u.displayName || '', avatar: u.avatar || '',
    content, status, reason: reason || '', createdAt: now()
  }
  db.prepare(`INSERT INTO community_comments(id,postId,userId,parentId,displayName,avatar,content,status,reason,createdAt)
              VALUES(@id,@postId,@userId,@parentId,@displayName,@avatar,@content,@status,@reason,@createdAt)`).run(c)
  return c
}
export function findCommentRecord(id) {
  return db.prepare('SELECT * FROM community_comments WHERE id = ?').get(String(id)) || null
}
export function listCommentRecords(postId) {
  return db.prepare("SELECT * FROM community_comments WHERE postId = ? AND status = 'published' ORDER BY createdAt ASC").all(postId)
}
export function removeCommentRecord(id) {
  db.prepare("UPDATE community_comments SET status = 'removed' WHERE id = ? OR parentId = ?").run(id, id)
}
export function likeCount(targetType, targetId) {
  return db.prepare('SELECT COUNT(*) AS n FROM community_likes WHERE targetType = ? AND targetId = ?').get(targetType, targetId).n
}
export function isLiked(userId, targetType, targetId) {
  return Boolean(userId && db.prepare('SELECT 1 FROM community_likes WHERE userId = ? AND targetType = ? AND targetId = ?').get(userId, targetType, targetId))
}
export function toggleLike(userId, targetType, targetId) {
  const hit = db.prepare('SELECT 1 FROM community_likes WHERE userId = ? AND targetType = ? AND targetId = ?').get(userId, targetType, targetId)
  if (hit) {
    db.prepare('DELETE FROM community_likes WHERE userId = ? AND targetType = ? AND targetId = ?').run(userId, targetType, targetId)
    return false
  }
  db.prepare('INSERT OR IGNORE INTO community_likes(userId,targetType,targetId,createdAt) VALUES(?,?,?,?)')
    .run(userId, targetType, targetId, now())
  return true
}
export function communityStats() {
  const one = (sql) => db.prepare(sql).get().n
  return {
    thoughts: one("SELECT COUNT(*) AS n FROM community_posts WHERE status = 'published'"),
    voices: one("SELECT COUNT(DISTINCT userId) AS n FROM community_posts WHERE status = 'published'"),
    replies: one("SELECT COUNT(*) AS n FROM community_comments WHERE status = 'published'")
  }
}

export { parse }
