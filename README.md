# OBJECT. — 物件档案馆

一个「把散落在各处的收藏，整理成一间只属于自己的小美术馆」的全栈 Web 作品。
前端 Vue 3 + Vite，后端 Node/Express，数据库 SQLite（Node 内置 `node:sqlite`），个人独立完成的真实可用作品。

> 部署链接：_（部署后填写，例如 https://object-archive.onrender.com）_
> 源代码仓库：https://github.com/Noa-lan/object-2

---

## 1. 需求（谁在用 / 什么场景 / 解决什么问题）

- **谁在用**：喜欢电影、书籍、音乐、摄影、旅行等收藏，却把条目散落在备忘录、豆瓣、网盘和脑子里的普通收藏者。
- **什么场景**：想在某一刻快速回看「我为什么喜欢它」「什么时候遇见的」「和谁有关」，而不是只留一条标题。
- **现有方案哪里不够**：社交平台的收藏是公开的、按别人算法排的；备忘录能记但无法结构化，也做不成展览。
- **本作品的做法**：用一个安静、克制私人空间，把**物件 → 清单 → 展览 → 记忆**串成闭环，数据只属于自己、按账号隔离。

## 2. 功能（核心业务流程 / 用户角色 / 权限）

- **账号**：邮箱注册 → 验证码激活（Argon2id 存密码）→ 登录；邮箱找回密码；会话用 HttpOnly Cookie + 服务端会话表，验证码/令牌只存 SHA-256 摘要并带过期。
- **核心业务闭环**：收录物件（支持评分、标签、来源、封面）→ 组清单 → 策展（公开/私密）→ 为物件写记忆 → 时间线活动。
- **查询**：列表支持分页、关键词搜索、类型筛选、排序。
- **权限**：所有档案接口强制 `user_id = 会话用户`，请求体里夹带的 `userId` 一律剥离；跨用户读不到也写不了；未登录 401。
- **AI 伙伴「O」（已接 DeepSeek）**：小 o 是住在档案馆里的智能体，不只是固定台词机。前端把当前页面情境（所在页面、当前物件/清单/展览、主题模式）随消息上传；服务端把**当前用户自己的档案摘要**（物件/清单/展览数量、最近收进的物件、类型分布）注入 system prompt，因此它能回答「我收了什么」、给展览起标题、建议清单主题，但不会编造档案里没有的东西。调用由服务端以 SSE 流式转发，回复逐字出现在 3D 白气泡里；密钥只存在于服务端环境变量，前端拿不到。除此之外还有动作触发台词（添加物件、删除、进入展览、切主题）、随机自言自语与拖拽定位。
- **其它**：留白社区（发帖/评论/点赞/举报）、个人资料设置。
- **交友与私信**：社区成员目录 → 点击头像进入对方主页（内容为其公开发布的展览）→ 关注 / 发私信；仿 iOS 短信的双栏会话界面，气泡分组、未读计数、自动回复。
- **展厅声音**：每个展览可独立配乐 —— 上传自己的音频、选六种由 Web Audio 实时合成的氛围音（不需要任何音频资源）、或完全不配乐；翻书空间每翻一页自动淡出淡入换曲，走进展览的公开页继续播放。音频文件存浏览器 IndexedDB（离线演示降级到 localStorage / 内存），配乐元数据随档案整份同步到服务端，并可调音量、自动播放与循环。
- **角色与内容安全**：两类角色 —— 普通用户、管理员。管理员由服务端 `ADMIN_EMAILS` 白名单唯一指定，系统不提供申请或切换角色的接口；管理员进入独立的深色控制台，审核发帖/评论/私信、处理举报、停用或禁言成员，所有动作写 `moderation_log`。所有用户内容写入前都过 `moderation.js` 的分组规则筛查（联系方式、自伤暴力、色情、赌博诈骗、辱骂、广告引流、自定义敏感词），命中即进入待审核而不公开。

## 3. 设计（页面 / 交互 / 数据库 ER / 接口）

- **页面**：落地页、登录注册、仪表盘、物件库、清单、展览、记忆、社区、静室、设置等 17 个视图；桌面与手机自适应。
- **状态**：Pinia store 登录时从后端拉取档案，改动防抖整体回写。
- **数据库 ER**（SQLite，见 `server/src/sqlite.js` 建表）：

  | 表 | 主键 | 说明 / 关系 |
  |---|---|---|
  | `users` | `id` | 用户；email/username 唯一索引 |
  | `sessions` | `tokenHash` | 会话；`userId` 外键 → users（级联删除），过期索引 |
  | `email_codes` | `cacheKey` | 邮箱验证码摘要，带过期索引 |
  | `reset_tokens` | `tokenHash` | 重置令牌；`userId` 外键 → users，一次性 |
  | `private_collections` | `id` | 私人收藏；`userId` 外键 → users |
  | `archives` | `userId` | 用户档案；`userId` 外键 → users，六个 JSON 列存物件/清单/展览/记忆/标签/活动 |
  | `community_posts` / `community_comments` / `community_likes` / `community_reports` | 各自 id | 社区内容与举报；审核状态 `pending/published/hidden/removed` |
  | `social_follows` | `(followerId, followeeId)` | 关注关系，双外键级联删除 |
  | `dm_threads` / `dm_messages` | 各自 id | 私信会话与消息，带 `status`、`readAt`，双向线程隔离 |
  | `user_flags` | `userId` | 管理员对账号的停用 / 禁言标记 |
  | `moderation_log` | `id` | 管理员操作留痕 |

- **接口**：`/api/auth/*` 认证、`/api/me/*` 个人、`/api/archive/*` 档案（整份同步 + 资源化 CRUD）、`/api/ai/chat` 智能体对话（SSE：`delta` / `done` / `error`）、`/api/community/*` 社区、`/api/social/*` 成员/关注/私信、`/api/admin/*` 管理员控制台（整体 `requireAdmin`）、`/api/health` 自检（返回 `deepseek` 配置状态，前端据此切换在线/本地模式）。

## 4. 技术栈与选型理由

| 层 | 选型 | 理由 |
|---|---|---|
| 前端 | Vue 3 + Vite + Pinia + Vue Router | 组件化、响应式、构建快，适合多页面交互 |
| 后端 | Node.js + Express | 与前端同语言、接口开发快、部署简单 |
| 数据库 | **SQLite（Node 内置 `node:sqlite`）** | 主流数据库、零安装零费用、单文件便于备份；WAL 提升并发；由后端统一访问，前端不直连 |
| 密码 | Argon2id（@node-rs/argon2） | OWASP 推荐，防暴力破解 |
| 会话 | 服务端会话 + HttpOnly Cookie | 比前端自签 JWT 更难伪造，JS 读不到 |
| 邮件 | Nodemailer + QQ SMTP | 真实发验证码与重置链接 |
| 智能体 | DeepSeek `deepseek-chat`（服务端调用）+ SSE 流式 | 密钥不下发到浏览器；按页注入情境与本人档案摘要，形成能聊也能提建议的 agent；失败自动降级本地人格引擎 |
| 部署 | Render（Web Service）+ 可选 GitHub 仓库 | 免费公网可访问，支持单 Node 服务托管前后端 |

## 5. 运维（环境变量 / 日志 / 备份 / 回滚）

- **环境变量**：所有密钥只在服务端，见 `server/.env.example`；`.env` 与数据库文件均被 `.gitignore` 排除。`DEEPSEEK_API_KEY` / `DEEPSEEK_MODEL` / `DEEPSEEK_BASE_URL` 控制智能体模型，可选的 `DEEPSEEK_TRACKING_ID` 随请求以 `X-Tracking-Id` 头发送（不参与鉴权）；未配置密钥时自动回退服务端内置回复，前端仍保留本地人格引擎兜底。`ADMIN_EMAILS` 指定管理员邮箱白名单（部署者才有权限改；只有名单里的邮箱是管理员，留空则无人可进入管理台），`SENSITIVE_WORDS` 可追加自定义敏感词。
- **日志**：服务启动打印存储/邮件/AI 状态；请求错误打 `[api]` 日志；`npm run mail:check` 自检邮件通道。
- **备份**：SQLite 是单文件 `server/data/object.db`，定期复制该文件即可（备份前先停服或执行 `PRAGMA wal_checkpoint`；本项目的健康检查会确保 WAL 合并）。
- **回滚**：保留上一份 `object.db`，替换后重启即回滚；表结构变更通过 `npm run migrate`（幂等）执行。
- **守护进程**：服务器上用 pm2 / systemd 守护 Node 进程；Render 平台自带进程守护与自动重启。

---

## 本地运行

```bash
# 一次性：建库建表 + 演示账号 + 演示档案（幂等）
cd server
cp .env.example .env          # 按需修改；本地可保持默认
npm install
npm run migrate

# 启动后端（3001，单端口同时托管 API 与前端 dist）
npm run dev

# 开发前端（5173，/api 代理到 3001）
cd ../client
npm install
npm run dev
```

浏览器打开 `http://127.0.0.1:5173`（开发）或 `http://127.0.0.1:3001`（托管构建产物）。

**启用小 o 的真模型**：在 `server/.env` 填 `DEEPSEEK_API_KEY`（可加 `DEEPSEEK_TRACKING_ID`），重启后端；`/api/health` 会返回 `deepseek: configured`，聊天面板显示「DeepSeek 在线」。不填密钥也能跑，只是走内置回复；离线双击版因为没有服务端，固定显示「本地演示」，用内置人格引擎聊天。

### 测试账号（答辩用）

| 邮箱 | 密码 | 说明 |
|---|---|---|
| `demo@object.space` | `Object2026` | 普通已验证账号；**首次登录为空档案**（页面自带「还没有长出新叶子」空态引导），自行收进物件即可看到成长树长叶。管理员仅由 `ADMIN_EMAILS` 指定的邮箱担任（本项目为部署者 QQ 邮箱），演示账号默认没有管理权限 |

> 也可在注册页用任意邮箱自助注册（开发模式验证码会回传到页面，便于演示；生产环境须把 `AUTH_DEV_EXPOSE_CODES` 设为 `0` 并配置 SMTP）。用 `ADMIN_EMAILS` 里的邮箱完成注册与邮箱验证后，登录即自动拥有管理员入口，无需其他操作。

## 部署到 Render（公网真实注册 / 真实验证码 / 真模型）

> 说明：GitHub Pages 只能托管静态文件，**不能**运行 Node 后端，所以公网真实注册需要的服务端（Express + SQLite + SMTP 发码 + DeepSeek）必须部署到 Render 这类 Node 托管平台。本仓库根目录下另有 `index.html` 等 GitHub Pages 静态预览文件，**不影响** Render 使用 `OBJECT/server` 启动；Render 的 Root Directory 保持留空即可。

1. 代码已推送到 GitHub 仓库（含本 README，`.gitignore` 已排除 `.env`、数据库与 `node_modules`）。Render 用 GitHub 账号登录后会自动识别仓库。
2. Render 控制台 **New → Web Service**，连接本仓库，按下面填写：
   - **Root Directory**：留空（不要填 `OBJECT/server`，否则会找不到同级 `client`）
   - **Runtime**：Node（仓库根目录 `.node-version` 为 `22`，需 Node 22.5+ 才有内置 `node:sqlite`）
   - **Build Command**：`cd OBJECT/client && npm install && npm run build && cd ../server && npm install`
   - **Start Command**：`node OBJECT/server/src/index.js`
   - **Instance Type**：Starter（约 $7/月）。原因见下方「免费层限制」；只是临时演示可先选 Free 体验，但真实注册与数据保留必须用付费实例 + 磁盘。
3. **添加持久磁盘**（让 SQLite 注册数据不丢）：服务页 **Disks → Add Disk**，Mount Path 填 `/var/data`，大小 1 GB；随后在 **Environment** 增加 `OBJECT_DATA_DIR=/var/data`。首次部署后打开 **Shell** 执行：
   ```bash
   cd OBJECT/server && npm run migrate
   ```
   这会幂等建表并创建演示账号（只需执行一次；重复执行不会覆盖已有用户数据）。
4. **Environment 环境变量**（逐项添加；密钥只放在 Render 控制台，不进代码仓库）：
   - 站点：`PUBLIC_URL=https://<你的服务名>.onrender.com`、`CORS_ORIGIN=https://<你的服务名>.onrender.com`、`COOKIE_SECURE=1`、`AUTH_DEV_EXPOSE_CODES=0`
   - 邮件（真实发验证码）：`SMTP_HOST=smtp.qq.com`、`SMTP_PORT=465`、`SMTP_SECURE=1`、`SMTP_USER=<你的 QQ 邮箱>`、`SMTP_PASSWORD=<QQ 邮箱授权码>`、`SMTP_FROM=OBJECT. <<你的 QQ 邮箱>>`
   - 管理员（唯一）：`ADMIN_EMAILS=<你的 QQ 邮箱>`；未填则**没有任何管理员**
   - 小 o：`DEEPSEEK_API_KEY=<你的密钥>`、`DEEPSEEK_MODEL=deepseek-chat`、`DEEPSEEK_BASE_URL=https://api.deepseek.com`、可选 `DEEPSEEK_TRACKING_ID=<追踪 ID>`
   - 可选：`DEMO_EMAIL` / `DEMO_PASSWORD`（migrate 创建演示账号用）
   - `PORT` 由 Render 自动注入，无需填写；`OBJECT_DATA_DIR` 见上一步磁盘挂载。
5. 部署完成后打开 `https://<你的服务名>.onrender.com`：用注册页填邮箱 → QQ 邮箱收到 6 位真实验证码 → 验证后即创建真实账号并登录。用 `ADMIN_EMAILS` 里的邮箱完成注册验证后自动拥有管理台入口；`/api/health` 应返回 `ok: true`、`mail: smtp`、`deepseek: configured`、`storage: sqlite`。
6. 把这个 `onrender.com` 地址填回 README 顶部「部署链接」，并把 GitHub 仓库地址填到「源代码仓库」；答辩时可直接说明 SQLite 文件位于 Render 持久磁盘 `/var/data/object.db`。

### Render 免费层的限制（2025-09 起，务必了解）

- **出站 SMTP 被封**：免费 Web Service 禁止访问 SMTP 端口 25 / 465 / 587，QQ 邮箱验证码发不出去（连接超时）。需升级任意付费实例（如 Starter $7/月）才允许 465/587；或改走 HTTPS 邮件 API（需改 `mailer.js` 并换成 Resend/SendGrid 等）。
- **文件系统是临时的**：免费实例 15 分钟无请求会休眠，且每次休眠/重启/重新部署都会清空本地 SQLite 文件，读者刚注册的账号会丢；持久磁盘（Persistent Disk，按 GB 计费）只能挂在付费实例上。
- 若只想零成本公网展示：可继续用 GitHub Pages 静态预览版（小 o 为本地演示、不发真实邮件），或用本机运行 `OBJECT/server` 配合内网穿透/Cloudflare Tunnel 临时提供真实注册（电脑需保持开机）。
- Supabase 属于数据库 + 登录 + 存储的 BaaS，不托管本项目现有的 Express + SQLite 后端；要用 Supabase 需把存储层改写为 Postgres / Supabase Auth 并另找后端宿主，改动量远大于直接用 Render，当前项目不采用。

## 考核提交清单

- [ ] 项目压缩包：`序号_学号_姓名_网站项目名字.zip`（含源码 + README）
- [ ] 部署网站链接填入超星在线文档
- [ ] GitHub 仓库地址（开源网址链接）
- [ ] 测试账号：`demo@object.space` / `Object2026`
- [ ] 答辩准备：需求 / 功能 / 设计 / 技术栈 / 运维 五方面陈述 + 现场代码讲解

---

_本项目允许使用智能体辅助开发；需求分析、功能设计、技术选型、数据库设计与验收由作者完成，核心代码与关键取舍可现场讲解。_
