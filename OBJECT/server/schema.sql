-- ============================================================
-- OBJECT. — AI 伙伴与 THE QUIET ROOM 增量表结构（MySQL 8+）
-- 全部使用 IF NOT EXISTS，可重复执行；不改动已有业务表。
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email          VARCHAR(254) NOT NULL,
  password_hash  VARCHAR(255) NOT NULL COMMENT 'Argon2id，绝不存明文',
  username       VARCHAR(64)  NOT NULL,
  display_name   VARCHAR(64)  NOT NULL,
  avatar_url     TEXT DEFAULT NULL,
  bio            VARCHAR(255) DEFAULT NULL,
  location       VARCHAR(64)  DEFAULT NULL,
  email_verified TINYINT(1) NOT NULL DEFAULT 0,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- 认证：服务端会话 / 验证码 / 重置令牌 ----------
CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash  CHAR(64) NOT NULL COMMENT 'SHA-256(令牌明文)，明文只在 HttpOnly cookie 中',
  user_id     BIGINT UNSIGNED NOT NULL,
  expires_at  DATETIME NOT NULL,
  user_agent  VARCHAR(200) DEFAULT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (token_hash),
  KEY idx_session_user (user_id),
  KEY idx_session_expiry (expires_at),
  CONSTRAINT fk_session_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS email_verification_codes (
  email       VARCHAR(254) NOT NULL,
  purpose     ENUM('verify','reset') NOT NULL DEFAULT 'verify',
  code_hash   CHAR(64) NOT NULL COMMENT 'SHA-256(email:purpose:验证码)',
  expires_at  DATETIME NOT NULL,
  issued_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  attempts    TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (email, purpose),
  KEY idx_code_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  token_hash  CHAR(64) NOT NULL,
  user_id     BIGINT UNSIGNED NOT NULL,
  expires_at  DATETIME NOT NULL,
  used_at     DATETIME DEFAULT NULL COMMENT '一次性：用后即写',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (token_hash),
  KEY idx_reset_user (user_id),
  KEY idx_reset_expiry (expires_at),
  CONSTRAINT fk_reset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 私人收藏：所有查询必须带 user_id = 会话用户，禁止由前端指定
CREATE TABLE IF NOT EXISTS private_collections (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     BIGINT UNSIGNED NOT NULL,
  title       VARCHAR(80) NOT NULL,
  object_ids  JSON DEFAULT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_private_col_user (user_id),
  CONSTRAINT fk_private_col_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- AI 伙伴 ----------
CREATE TABLE IF NOT EXISTS ai_conversations (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     BIGINT UNSIGNED NOT NULL,
  title       VARCHAR(120) DEFAULT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ai_conv_user (user_id, updated_at),
  CONSTRAINT fk_ai_conv_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_messages (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  conversation_id BIGINT UNSIGNED NOT NULL,
  role            ENUM('user','assistant','system') NOT NULL,
  content         TEXT NOT NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ai_msg_conv (conversation_id, created_at),
  CONSTRAINT fk_ai_msg_conv FOREIGN KEY (conversation_id) REFERENCES ai_conversations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_settings (
  id                           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id                      BIGINT UNSIGNED NOT NULL,
  proactive_greetings_enabled  TINYINT(1) NOT NULL DEFAULT 1,
  widget_position              JSON DEFAULT NULL,
  preferred_theme              VARCHAR(16) DEFAULT NULL,
  created_at                   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at                   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_ai_settings_user (user_id),
  CONSTRAINT fk_ai_settings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- THE QUIET ROOM ----------
CREATE TABLE IF NOT EXISTS community_posts (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     BIGINT UNSIGNED NOT NULL,
  content     VARCHAR(500) NOT NULL,
  topic       VARCHAR(32) DEFAULT NULL,
  status      ENUM('pending','published','hidden','removed') NOT NULL DEFAULT 'published',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_posts_status_time (status, created_at DESC),
  KEY idx_posts_user (user_id, created_at DESC),
  CONSTRAINT fk_posts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS community_comments (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  post_id     BIGINT UNSIGNED NOT NULL,
  user_id     BIGINT UNSIGNED NOT NULL,
  parent_id   BIGINT UNSIGNED DEFAULT NULL,
  content     VARCHAR(300) NOT NULL,
  status      ENUM('pending','published','hidden','removed') NOT NULL DEFAULT 'published',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_comments_post (post_id, status, created_at),
  KEY idx_comments_parent (parent_id),
  CONSTRAINT fk_comments_post FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
  CONSTRAINT fk_comments_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_comments_parent FOREIGN KEY (parent_id) REFERENCES community_comments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS community_likes (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id      BIGINT UNSIGNED NOT NULL,
  target_type  ENUM('post','comment') NOT NULL,
  target_id    BIGINT UNSIGNED NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_like (user_id, target_type, target_id),
  KEY idx_like_target (target_type, target_id),
  CONSTRAINT fk_likes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS community_reports (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  reporter_id  BIGINT UNSIGNED NOT NULL,
  target_type  ENUM('post','comment') NOT NULL,
  target_id    BIGINT UNSIGNED NOT NULL,
  reason       VARCHAR(200) DEFAULT NULL,
  status       ENUM('pending','reviewed','dismissed') NOT NULL DEFAULT 'pending',
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_report (reporter_id, target_type, target_id),
  KEY idx_reports_status (status, created_at),
  CONSTRAINT fk_reports_reporter FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS daily_questions (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  question      VARCHAR(200) NOT NULL,
  display_date  DATE NOT NULL,
  status        ENUM('active','archived') NOT NULL DEFAULT 'active',
  PRIMARY KEY (id),
  UNIQUE KEY uq_daily_date (display_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 档案内容：物件 / 清单 / 展览 / 记忆 / 标签 / 活动
-- 每一张表都带 user_id，所有读写必须 WHERE user_id = 会话用户。
-- 删除用户时级联清空其全部内容；删除物件时级联清空关联。
-- 排序统一用 position 列（拖拽排序只需重写受影响区间）。
-- ============================================================

CREATE TABLE IF NOT EXISTS objects (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       BIGINT UNSIGNED NOT NULL,
  no            VARCHAR(16)  NOT NULL DEFAULT '' COMMENT '档案编号，如 001',
  title         VARCHAR(160) NOT NULL,
  type          VARCHAR(32)  NOT NULL,
  cover         TEXT DEFAULT NULL COMMENT '图片链接，不存二进制',
  aspect        VARCHAR(16)  NOT NULL DEFAULT 'portrait',
  year          VARCHAR(16)  DEFAULT NULL,
  creator       VARCHAR(120) DEFAULT NULL,
  description   TEXT DEFAULT NULL,
  source_url    TEXT DEFAULT NULL,
  source_label  VARCHAR(64)  DEFAULT NULL,
  rating        TINYINT UNSIGNED NOT NULL DEFAULT 0,
  collected_at  DATE DEFAULT NULL,
  tags          JSON DEFAULT NULL,
  note          TEXT DEFAULT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_obj_user_created   (user_id, created_at DESC),
  KEY idx_obj_user_type      (user_id, type),
  KEY idx_obj_user_collected (user_id, collected_at DESC),
  KEY idx_obj_user_rating    (user_id, rating DESC),
  CONSTRAINT fk_obj_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS collections (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       BIGINT UNSIGNED NOT NULL,
  title         VARCHAR(160) NOT NULL,
  subtitle      VARCHAR(200) DEFAULT NULL,
  description   TEXT DEFAULT NULL,
  cover         TEXT DEFAULT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_col_user_updated (user_id, updated_at DESC),
  CONSTRAINT fk_col_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS collection_items (
  collection_id BIGINT UNSIGNED NOT NULL,
  object_id     BIGINT UNSIGNED NOT NULL,
  position      INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (collection_id, object_id),
  KEY idx_ci_object (object_id),
  KEY idx_ci_order  (collection_id, position),
  CONSTRAINT fk_ci_collection FOREIGN KEY (collection_id) REFERENCES collections(id) ON DELETE CASCADE,
  CONSTRAINT fk_ci_object     FOREIGN KEY (object_id)     REFERENCES objects(id)     ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exhibitions (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       BIGINT UNSIGNED NOT NULL,
  title         VARCHAR(160) NOT NULL,
  slug          VARCHAR(120) NOT NULL COMMENT '公开链接用，全局唯一',
  subtitle      VARCHAR(200) DEFAULT NULL,
  description   TEXT DEFAULT NULL,
  cover         TEXT DEFAULT NULL,
  visibility    ENUM('private','public') NOT NULL DEFAULT 'private',
  layout        VARCHAR(24)  NOT NULL DEFAULT 'gallery',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_exh_slug (slug),
  KEY idx_exh_user_updated (user_id, updated_at DESC),
  KEY idx_exh_public       (visibility, updated_at DESC),
  CONSTRAINT fk_exh_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exhibition_items (
  exhibition_id BIGINT UNSIGNED NOT NULL,
  object_id     BIGINT UNSIGNED NOT NULL,
  position      INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (exhibition_id, object_id),
  KEY idx_ei_object (object_id),
  KEY idx_ei_order  (exhibition_id, position),
  CONSTRAINT fk_ei_exhibition FOREIGN KEY (exhibition_id) REFERENCES exhibitions(id) ON DELETE CASCADE,
  CONSTRAINT fk_ei_object     FOREIGN KEY (object_id)     REFERENCES objects(id)     ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS memories (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       BIGINT UNSIGNED NOT NULL,
  object_id     BIGINT UNSIGNED DEFAULT NULL COMMENT '物件删除时记忆一并删除',
  date          DATE DEFAULT NULL,
  category      VARCHAR(32)  NOT NULL DEFAULT '随手记',
  content       TEXT NOT NULL,
  image         TEXT DEFAULT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_mem_user_date (user_id, date DESC, id DESC),
  KEY idx_mem_object    (object_id),
  CONSTRAINT fk_mem_user   FOREIGN KEY (user_id)   REFERENCES users(id)   ON DELETE CASCADE,
  CONSTRAINT fk_mem_object FOREIGN KEY (object_id) REFERENCES objects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tags (
  user_id       BIGINT UNSIGNED NOT NULL,
  name          VARCHAR(40) NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, name),
  CONSTRAINT fk_tag_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS activities (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       BIGINT UNSIGNED NOT NULL,
  kind          VARCHAR(24)  NOT NULL COMMENT 'object | collection | exhibition | memory',
  text          VARCHAR(200) NOT NULL,
  detail        VARCHAR(200) DEFAULT NULL,
  object_id     BIGINT UNSIGNED DEFAULT NULL,
  collection_id BIGINT UNSIGNED DEFAULT NULL,
  exhibition_id BIGINT UNSIGNED DEFAULT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_act_user_time (user_id, created_at DESC),
  CONSTRAINT fk_act_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 交友 / 私信 / 管理员审核（与 SQLite initSchema 保持一致）
-- ============================================================
CREATE TABLE IF NOT EXISTS social_follows (
  follower_id  BIGINT UNSIGNED NOT NULL,
  followee_id  BIGINT UNSIGNED NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (follower_id, followee_id),
  KEY idx_follow_followee (followee_id),
  CONSTRAINT fk_follow_follower FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_follow_followee FOREIGN KEY (followee_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS dm_threads (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_id    BIGINT UNSIGNED NOT NULL,
  peer_id     BIGINT UNSIGNED NOT NULL,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_dm_pair (owner_id, peer_id),
  CONSTRAINT fk_dm_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_dm_peer  FOREIGN KEY (peer_id)  REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS dm_messages (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  thread_id    BIGINT UNSIGNED NOT NULL,
  sender_id    BIGINT UNSIGNED NOT NULL,
  receiver_id  BIGINT UNSIGNED NOT NULL,
  content      VARCHAR(1000) NOT NULL,
  status       ENUM('published','pending','hidden','removed') NOT NULL DEFAULT 'published',
  reason       VARCHAR(200) DEFAULT NULL,
  read_at      DATETIME DEFAULT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_dm_thread (thread_id, created_at),
  CONSTRAINT fk_dm_msg_thread   FOREIGN KEY (thread_id)   REFERENCES dm_threads(id) ON DELETE CASCADE,
  CONSTRAINT fk_dm_msg_sender   FOREIGN KEY (sender_id)   REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_dm_msg_receiver FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_flags (
  user_id  BIGINT UNSIGNED NOT NULL,
  banned   TINYINT(1) NOT NULL DEFAULT 0,
  muted    TINYINT(1) NOT NULL DEFAULT 0,
  note     VARCHAR(200) DEFAULT NULL,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_flags_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS moderation_log (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  admin_id     BIGINT UNSIGNED NOT NULL,
  action       VARCHAR(40) NOT NULL,
  target_type  VARCHAR(24) DEFAULT NULL,
  target_id    VARCHAR(64) DEFAULT NULL,
  reason       VARCHAR(200) DEFAULT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_log_time (created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
