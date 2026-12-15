/* ============================================================
   SQLite 数据层（Node 内置 node:sqlite，零外部依赖）
   - 主流关系型数据库，考核认可的 SQLite；单文件、无需安装服务
   - WAL 模式：读写并发更稳，崩溃后自动恢复
   - 外键约束开启：users → sessions / archives / collections 级联删除
   - 所有表有主键；常用查询字段建索引；建表脚本见 scripts/migrate.js
   - 数据文件：data/object.db（可用 OBJECT_DB_FILE 覆盖）
   ============================================================ */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const DATA_DIR = process.env.OBJECT_DATA_DIR
  ? path.resolve(process.env.OBJECT_DATA_DIR)
  : path.join(HERE, '..', 'data')
export const DB_FILE = process.env.OBJECT_DB_FILE
  ? path.resolve(process.env.OBJECT_DB_FILE)
  : path.join(DATA_DIR, 'object.db')

fs.mkdirSync(path.dirname(DB_FILE), { recursive: true })

/** 单例连接（Node 单线程 + 同步 API，天然串行，无交错写） */
export const db = new DatabaseSync(DB_FILE)
db.exec('PRAGMA journal_mode = WAL')
db.exec('PRAGMA foreign_keys = ON')
db.exec('PRAGMA busy_timeout = 5000')

/** 幂等建表：主键 / 外键 / 索引一次到位，可重复执行 */
export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      email         TEXT    NOT NULL UNIQUE,
      passwordHash  TEXT    NOT NULL,
      username      TEXT    NOT NULL UNIQUE,
      displayName   TEXT    NOT NULL DEFAULT '',
      avatar        TEXT    NOT NULL DEFAULT '',
      bio           TEXT    NOT NULL DEFAULT '',
      location      TEXT    NOT NULL DEFAULT '',
      emailVerified INTEGER NOT NULL DEFAULT 0,
      createdAt     TEXT    NOT NULL,
      updatedAt     TEXT    NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

    CREATE TABLE IF NOT EXISTS sessions (
      tokenHash TEXT    PRIMARY KEY,
      userId    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expiresAt TEXT    NOT NULL,
      userAgent TEXT    NOT NULL DEFAULT '',
      createdAt TEXT    NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user    ON sessions(userId);
    CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expiresAt);

    CREATE TABLE IF NOT EXISTS email_codes (
      cacheKey  TEXT    PRIMARY KEY,
      codeHash  TEXT    NOT NULL,
      issuedAt  TEXT    NOT NULL,
      expiresAt TEXT    NOT NULL,
      attempts  INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_codes_expiry ON email_codes(expiresAt);

    CREATE TABLE IF NOT EXISTS reset_tokens (
      tokenHash TEXT    PRIMARY KEY,
      userId    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expiresAt TEXT    NOT NULL,
      usedAt    TEXT,
      createdAt TEXT    NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_resets_user ON reset_tokens(userId);

    CREATE TABLE IF NOT EXISTS private_collections (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      userId     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title      TEXT    NOT NULL DEFAULT '',
      objectIds  TEXT    NOT NULL DEFAULT '[]',
      createdAt  TEXT    NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_pcollections_user ON private_collections(userId);

    CREATE TABLE IF NOT EXISTS archives (
      userId      INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      objects     TEXT NOT NULL DEFAULT '[]',
      collections TEXT NOT NULL DEFAULT '[]',
      exhibitions TEXT NOT NULL DEFAULT '[]',
      memories    TEXT NOT NULL DEFAULT '[]',
      tags        TEXT NOT NULL DEFAULT '[]',
      activity    TEXT NOT NULL DEFAULT '[]',
      updatedAt   TEXT NOT NULL
    );

    /* ---------- 社区内容（持久化，供管理员审核） ---------- */
    CREATE TABLE IF NOT EXISTS community_posts (
      id          TEXT PRIMARY KEY,
      userId      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      displayName TEXT NOT NULL DEFAULT '',
      avatar      TEXT NOT NULL DEFAULT '',
      content     TEXT NOT NULL,
      topic       TEXT NOT NULL DEFAULT '',
      status      TEXT NOT NULL DEFAULT 'published',
      reason      TEXT NOT NULL DEFAULT '',
      createdAt   TEXT NOT NULL,
      updatedAt   TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_cposts_status ON community_posts(status, createdAt);
    CREATE INDEX IF NOT EXISTS idx_cposts_user ON community_posts(userId);

    CREATE TABLE IF NOT EXISTS community_comments (
      id          TEXT PRIMARY KEY,
      postId      TEXT NOT NULL,
      userId      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      parentId    TEXT,
      displayName TEXT NOT NULL DEFAULT '',
      avatar      TEXT NOT NULL DEFAULT '',
      content     TEXT NOT NULL,
      status      TEXT NOT NULL DEFAULT 'published',
      reason      TEXT NOT NULL DEFAULT '',
      createdAt   TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ccomments_post ON community_comments(postId);

    CREATE TABLE IF NOT EXISTS community_likes (
      userId     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      targetType TEXT NOT NULL,
      targetId   TEXT NOT NULL,
      createdAt  TEXT NOT NULL,
      PRIMARY KEY (userId, targetType, targetId)
    );
    CREATE INDEX IF NOT EXISTS idx_clikes_target ON community_likes(targetType, targetId);

    CREATE TABLE IF NOT EXISTS community_reports (
      id          TEXT PRIMARY KEY,
      reporterId  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      targetType  TEXT NOT NULL,
      targetId    TEXT NOT NULL,
      reason      TEXT NOT NULL DEFAULT '',
      status      TEXT NOT NULL DEFAULT 'pending',
      handledBy   INTEGER,
      handledAt   TEXT,
      createdAt   TEXT NOT NULL,
      UNIQUE (reporterId, targetType, targetId)
    );
    CREATE INDEX IF NOT EXISTS idx_creports_status ON community_reports(status, createdAt);

    /* ---------- 交友：关注 / 私信 / 用户状态 ---------- */
    CREATE TABLE IF NOT EXISTS social_follows (
      followerId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      followeeId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      createdAt  TEXT NOT NULL,
      PRIMARY KEY (followerId, followeeId)
    );
    CREATE INDEX IF NOT EXISTS idx_follows_followee ON social_follows(followeeId);

    CREATE TABLE IF NOT EXISTS dm_threads (
      id        TEXT PRIMARY KEY,
      ownerId   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      peerId    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      updatedAt TEXT NOT NULL,
      UNIQUE (ownerId, peerId)
    );
    CREATE TABLE IF NOT EXISTS dm_messages (
      id         TEXT PRIMARY KEY,
      threadId   TEXT NOT NULL REFERENCES dm_threads(id) ON DELETE CASCADE,
      senderId   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiverId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content    TEXT NOT NULL,
      status     TEXT NOT NULL DEFAULT 'published',
      reason     TEXT NOT NULL DEFAULT '',
      readAt     TEXT,
      createdAt  TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_dm_thread_time ON dm_messages(threadId, createdAt);

    /* 管理员对用户的处置：封禁 / 禁言；只有服务端配置的管理员能改 */
    CREATE TABLE IF NOT EXISTS user_flags (
      userId INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      banned INTEGER NOT NULL DEFAULT 0,
      muted  INTEGER NOT NULL DEFAULT 0,
      note   TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS moderation_log (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      adminId    INTEGER NOT NULL,
      action     TEXT NOT NULL,
      targetType TEXT NOT NULL DEFAULT '',
      targetId   TEXT NOT NULL DEFAULT '',
      reason     TEXT NOT NULL DEFAULT '',
      createdAt  TEXT NOT NULL
    );
  `)
}

/** 启动即确保表结构存在；迁移脚本也会调用它 */
initSchema()
