# OBJECT. — 物件档案馆

一个「把散落在各处的收藏，整理成一间只属于自己的小美术馆」的全栈 Web 作品。
前端 Vue 3 + Vite，后端 Node/Express，数据库 SQLite（libSQL 客户端：本地文件 / 云端 Turso 云库），个人独立完成的真实可用作品。

> 部署链接：_（部署后填写，例如 https://object-2.netlify.app）_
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
| 数据库 | **SQLite 兼容 libSQL（`@libsql/client`）** | 本地开发用单文件 `server/data/object.db`（零安装）；云端把同一套 SQL 指向 Turso 托管云库，免费托管平台没有持久磁盘也不会丢数据；由后端统一访问，前端不直连 |
| 密码 | Argon2id（@node-rs/argon2） | OWASP 推荐，防暴力破解 |
| 会话 | 服务端会话 + HttpOnly Cookie | 比前端自签 JWT 更难伪造，JS 读不到 |
| 邮件 | HTTPS 邮件 API（Mailjet / SendGrid / Brevo，云端）+ Nodemailer SMTP（本地/可选） | 免费额度 Mailjet 200、SendGrid 100、Brevo 300 封/天；只走 443 端口，不受免费托管封 SMTP 端口影响；未配置时退回开发模式控制台验证码 |
| 智能体 | DeepSeek `deepseek-chat`（服务端调用）+ SSE 流式 | 密钥不下发到浏览器；按页注入情境与本人档案摘要，形成能聊也能提建议的 agent；失败自动降级本地人格引擎 |
| 部署 | Netlify Free + GitHub + Turso + Mailjet/Brevo/SendGrid | **$0/月、注册无需信用卡/手机号**；仓库里的 `netlify.toml` + `netlify/functions/api.mjs` 把 Vue 静态页与 Express API 一起部署，数据存 Turso，验证码走 HTTPS 邮件 API |

## 5. 运维（环境变量 / 日志 / 备份 / 回滚）

- **环境变量**：所有密钥只在服务端，见 `server/.env.example`；`.env` 与数据库文件均被 `.gitignore` 排除。`DEEPSEEK_API_KEY` / `DEEPSEEK_MODEL` / `DEEPSEEK_BASE_URL` 控制智能体模型，可选的 `DEEPSEEK_TRACKING_ID` 随请求以 `X-Tracking-Id` 头发送（不参与鉴权）；未配置密钥时自动回退服务端内置回复，前端仍保留本地人格引擎兜底。`ADMIN_EMAILS` 指定管理员邮箱白名单（部署者才有权限改；只有名单里的邮箱是管理员，留空则无人可进入管理台），`SENSITIVE_WORDS` 可追加自定义敏感词。数据库：`TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN`（都留空则用本地文件）；邮件：`MAIL_API_PROVIDER`（`mailjet` / `sendgrid` / `brevo`，可留空自动选）+ `MAILJET_API_KEY`/`MAILJET_API_SECRET` 或 `SENDGRID_API_KEY` 或 `BREVO_API_KEY` + `MAIL_FROM`（优先）或 `SMTP_*`。
- **日志**：服务启动打印存储 / 邮件 / AI 状态；请求错误打 `[api]` 日志；`npm run mail:check [收件邮箱]` 自检当前邮件通道并真发一封测试信。
- **备份**：本地模式备份 `server/data/object.db` 即可；Turso 云库可在控制台创建数据库备份/导出，或本地执行 `turso db export`；换实例只需带着同一个 `TURSO_DATABASE_URL` 即可恢复。
- **回滚**：本地保留上一份 `object.db` 替换后重启即可；代码侧直接回退 Git 提交让 Netlify 自动重新部署；表结构变更通过 `npm run migrate`（幂等）执行。
- **守护进程**：Netlify Functions 由平台自动拉起实例，无需守护进程；若部署在自有服务器，用 pm2 / systemd 守护 Node 进程。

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

> 也可在注册页用任意邮箱自助注册（开发模式验证码会回传到页面，便于演示；生产环境须把 `AUTH_DEV_EXPOSE_CODES` 设为 `0` 并配置 Brevo 或 SMTP）。用 `ADMIN_EMAILS` 里的邮箱完成注册与邮箱验证后，登录即自动拥有管理员入口，无需其他操作。

## 零成本上线（Netlify Free + Turso + Mailjet/Brevo/SendGrid，电脑关机也能用）

> 为什么不能只靠本机：网站服务跑在 `127.0.0.1` 时，电脑休眠/关机/断网网站就停了。把前后端放到 **Netlify Free**（`$0/月`、GitHub/邮箱注册不需要信用卡或手机号），数据库放 Turso 云库、验证码走 HTTPS 邮件 API，就能让用户随时访问，且**不花一分钱**：
> - **Netlify Free**：同时托管 Vue 构建产物与 Express API（仓库根目录的 `netlify.toml` 已配置好构建命令、SPA 回退和 API 重写）。免费额度为每月 300 credits（10 次生产部署 / 5 GB·h 计算 / 1 GB 流量 / 10 万次请求），教学演示足够。
> - **Turso**：与 SQLite 兼容的托管云数据库，填了 `TURSO_DATABASE_URL` 后后端自动从本地文件切到云库；Netlify 函数重启、重新部署都不丢注册、档案、社区和私信。
> - **HTTPS 邮件 API**：只走 443 端口，不受免费托管封 SMTP 影响，负责发注册验证码与重置密码链接；支持 **Mailjet**（免费 200 封/天）、**SendGrid**（免费 100 封/天）、**Brevo**（免费 300 封/天），任选其一即可。
> - **小 o**：Netlify Functions 可能截断 SSE 流式输出，后端已增加 `/api/ai/chat-sync` 非流式兜底，前端自动回退，DeepSeek 仍可用。

### 第 1 步：建 Turso 云数据库（约 3 分钟）

1. 打开 https://turso.tech 用 GitHub 账号登录 → 新建一个数据库（名字随意，如 `object`；区域可选离用户近的，如 `aws-ap-southeast-1` 新加坡）。
2. 在数据库详情页复制 **Database URL**（形如 `libsql://object-xxx.turso.io`）；在 **Tokens / Create Token** 生成一个读写 Token 并复制（只显示一次）。
3. 记下两项，稍后填到 Netlify：`TURSO_DATABASE_URL`、`TURSO_AUTH_TOKEN`。

### 第 2 步：开通 HTTPS 邮件 API（Mailjet / SendGrid / Brevo，任选一家，约 5 分钟）

**方案 A：Mailjet（免费 200 封/天）**
1. 打开 https://www.mailjet.com 注册（免费计划）；先去注册邮箱点激活邮件完成账号激活，再登录控制台；若注册受阻可换方案 B。
2. **Sender addresses & domains → Sender addresses → Add a sender address**：填发件 QQ 邮箱（可与注册邮箱不同，例如 `2975415609@qq.com`）和名称 `OBJECT.`，去**这个发件邮箱**点验证邮件里的确认链接完成发件人验证。
3. **Account settings → API Key management**（或右上角头像 → API keys）：查看复制 **API Key** 与 **Secret Key**（也可点 Create a new API key 生成一对新的）。
4. 记下：`MAILJET_API_KEY`、`MAILJET_API_SECRET`、`MAIL_FROM=OBJECT. <你的QQ邮箱>`（发件邮箱必须与已验证的 Sender 一致）。
5. 可选自检：`cd server && MAILJET_API_KEY=... MAILJET_API_SECRET=... MAIL_FROM="OBJECT. <你的QQ邮箱>" npm run mail:check 你的邮箱`，收到测试邮件即成功（也可用官方变量名 `MJ_APIKEY_PUBLIC` / `MJ_APIKEY_PRIVATE`）。

**方案 B：Brevo（免费 300 封/天）**
1. 打开 https://www.brevo.com 注册（免费计划 300 封/天）。
2. **Senders & Domains → Senders → Add a sender**：填你的 QQ 邮箱和显示名 `OBJECT.`，去 QQ 邮箱点验证链接完成发件人验证。
3. **SMTP & API → API Keys** 生成一个 API Key 并复制。
4. 记下：`BREVO_API_KEY`、`MAIL_FROM=OBJECT. <你的QQ邮箱>`；可选自检：`cd server && BREVO_API_KEY=... MAIL_FROM="OBJECT. <你的QQ邮箱>" npm run mail:check 你的邮箱`。

**方案 C：SendGrid（免费 100 封/天）**
1. 打开 https://sendgrid.com 注册（免费计划 100 封/天，注册时需填真实姓名、地址等信息）。
2. **Settings → Sender Authentication → Verify a Single Sender**：填发件邮箱与名称 `OBJECT.`，去该邮箱点验证链接完成验证（单个邮箱验证即可，无需域名）。
3. **Settings → API Keys → Create API Key**：权限选 **Restricted**，至少勾选 **Mail Send → Full Access**，复制生成的 Key（只显示一次）。
4. 记下：`SENDGRID_API_KEY`、`MAIL_FROM=OBJECT. <已验证的发件邮箱>`；可选自检：`cd server && SENDGRID_API_KEY=... MAIL_FROM="OBJECT. <已验证发件邮箱>" npm run mail:check 你的邮箱`。

### 第 3 步：Netlify 导入仓库并部署（约 5 分钟）

1. 代码已推送到 GitHub 仓库 https://github.com/Noa-lan/object-2 （`.gitignore` 已排除 `.env`、数据库与 `node_modules`）。
2. 打开 https://app.netlify.com/start ，用 **GitHub 或邮箱**注册/登录 → **Add new site → Import an existing project** → 选中 `Noa-lan/object-2`。
3. 构建设置由仓库根目录的 `netlify.toml` 自动读入：

   | 项 | 值 |
   |---|---|
   | Base directory | **留空**（仓库根目录） |
   | Build command | `cd OBJECT/client && npm install --no-audit --no-fund && npm run build && cd ../server && npm install --omit=dev --no-audit --no-fund` |
   | Publish directory | `OBJECT/client/dist` |
   | Functions directory | `netlify/functions` |

4. 在 **Environment variables** 逐项添加（密钥只放 Netlify 控制台，不进仓库）：

   ```text
   # 数据库（Turso）
   TURSO_DATABASE_URL=libsql://object-xxx.turso.io
   TURSO_AUTH_TOKEN=<Turso Token>

   # 邮件（HTTPS 邮件 API，Mailjet / Brevo / SendGrid 三选一；不要填 SMTP_HOST/USER/PASSWORD）
   MAIL_API_PROVIDER=mailjet
   MAILJET_API_KEY=<Mailjet API Key>
   MAILJET_API_SECRET=<Mailjet Secret Key>
   # 若用 Brevo 则改成：
   # MAIL_API_PROVIDER=brevo
   # BREVO_API_KEY=<Brevo API Key>
   # 若用 SendGrid 则改成：
   # MAIL_API_PROVIDER=sendgrid
   # SENDGRID_API_KEY=<SendGrid API Key>
   MAIL_FROM=OBJECT. <你的QQ邮箱>

   # 站点（部署完成后把 xxx 换成 Netlify 分配的地址，或你的自定义域名）
   PUBLIC_URL=https://<项目名>.netlify.app
   CORS_ORIGIN=https://<项目名>.netlify.app
   COOKIE_SECURE=1
   AUTH_DEV_EXPOSE_CODES=0

   # 管理员（唯一入口；填你的 QQ 邮箱，用该邮箱注册并验证后自动成为管理员）
   ADMIN_EMAILS=<你的QQ邮箱>

   # 小 o（DeepSeek）
   DEEPSEEK_API_KEY=<你的密钥>
   DEEPSEEK_MODEL=deepseek-chat
   DEEPSEEK_BASE_URL=https://api.deepseek.com
   DEEPSEEK_TRACKING_ID=<可选>
   ```

   建表迁移已通过本地直连 Turso 完成，**不必在 Netlify 上执行 migrate**。

5. 点 **Deploy site**。首次构建约 2–4 分钟。完成后打开 `https://<项目名>.netlify.app/api/health`，检查：`ok: true`、`storage: "sqlite"`、`storageBackend: "turso"`、`mail: "http"`、`deepseek: "configured"`。
6. 回到首页用邮箱注册 → QQ 邮箱收 Mailjet（或 Brevo / SendGrid）发来的 6 位验证码 → 验证后自动登录；用 `ADMIN_EMAILS` 里的邮箱注册并验证后，侧栏自动出现「管理」入口。把 `https://<项目名>.netlify.app` 填到 README 顶部「部署链接」和超星在线文档即可。

### 免费方案说明与边界

- **冷启动**：Netlify Functions 首次请求或长时间无访问后会拉起新实例，通常约 1–3 秒；答辩前可先打开一次页面预热。
- **数据不丢**：业务数据都在 Turso 云库，函数实例重启、重新部署都不丢；AI 对话的服务端短期历史存在进程内存中，实例回收后会重置（页面里已加载的聊天显示不受影响）。
- **邮件额度**：按配置的提供商计，Mailjet 免费 200 封/天、SendGrid 免费 100 封/天、Brevo 免费 300 封/天，对小规模注册与找回足够；验证码有 60 秒重发冷却和每邮箱/IP 限流。
- **免费额度**：Netlify Free 每月 300 credits（生产部署 10 次 / 计算 5 GB·h / 流量 1 GB / 请求 10 万次），用完会暂停到下个周期；注意不要频繁改代码反复部署。Turso 免费额度见其官网。
- **小 o**：Netlify Functions 可能截断 SSE；前端会自动回退到 `/api/ai/chat-sync` 非流式接口，仍能调用 DeepSeek，只是回复不是逐字出现。
- **之后想更稳定**：若访问量变大，可升级 Netlify 付费计划或改用国内轻量云服务器（`git pull` + `npm run build` + `pm2` 守护，数据库可继续用 Turso 或换回本地 SQLite 文件）。
- **离线静态版**：GitHub Pages 仍只能展示根目录静态预览（`index.html` + `app.js` + `style.css`，无真实注册/社区/私信），仅供无网演示；正式可用的链接请用上面的 Netlify 地址。

## 其他平台说明（Vercel / Render / Koyeb）

- **Vercel Hobby**：原本也可用（仓库保留了 `vercel.json` 与 `api/index.js`），但近期对中国大陆注册/登录账号普遍触发**手机号短信风控**；GitHub 授权和邮箱注册都会跳到 4 位短信验证页，+86 号码经常收不到。若你没有遇到该风控，仍可按 `vercel.json` 部署，环境变量与 Netlify 通用。
- **Render Free**：仍可作为备选，但目前创建 Web Service 时强制要求绑定银行卡（$1 临时授权会退还）；免费实例 15 分钟无访问会休眠，唤醒需约 30–60 秒，且封禁 SMTP 端口，所以仍需 Turso + HTTPS 邮件 API。
- **Koyeb**：已被 Mistral 收购并转向 AI/GPU 业务，控制台显示 “Koyeb is joining Mistral”，**新用户不再有免费 Starter 层**，新部署需要付费计划与银行卡，因此不建议作为零成本方案。仓库根目录的 `Dockerfile` 保留，方便以后迁移到任何支持 Docker 的平台。

## 考核提交清单

- [ ] 项目压缩包：`序号_学号_姓名_网站项目名字.zip`（含源码 + README）
- [ ] 部署网站链接填入超星在线文档
- [ ] GitHub 仓库地址（开源网址链接）
- [ ] 测试账号：`demo@object.space` / `Object2026`
- [ ] 答辩准备：需求 / 功能 / 设计 / 技术栈 / 运维 五方面陈述 + 现场代码讲解

---

_本项目允许使用智能体辅助开发；需求分析、功能设计、技术选型、数据库设计与验收由作者完成，核心代码与关键取舍可现场讲解。_
