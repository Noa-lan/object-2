/* ============================================================
   OBJECT. — AI 伙伴 / THE QUIET ROOM 后端服务
   启动：npm install && cp .env.example .env && npm run dev
   前端 vite 已把 /api 代理到 3001。
   部署：单端口同时托管 API 与前端构建产物（client/dist）。
         Cloudflare / Render / Koyeb 等长驻容器直接 node 本文件；
         Vercel 等 Serverless 平台由根目录 api/index.js 导入本文件的 app，不监听端口。
   ============================================================ */
import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import aiRoutes from './routes/ai.js'
import communityRoutes from './routes/community.js'
import authRoutes from './routes/auth.js'
import meRoutes from './routes/me.js'
import archiveRoutes from './routes/archive.js'
import audioRoutes from './routes/audio.js'
import publicExhibitionRoutes from './routes/publicExhibition.js'
import { socialRouter, adminRouter } from './routes/social.js'
import { requireSameOrigin } from './auth.js'
import { isDevExpose, mailChannel, mailApiProvider } from './mailer.js'
import { ping } from './db.js'

const app = express()
const PORT = Number(process.env.PORT) || 3001

app.use(cors({ origin: (process.env.CORS_ORIGIN || 'http://127.0.0.1:5173').split(','), credentials: true }))
// 档案同步含压缩封面、音频上传含 base64 本体，都需要比普通 JSON 更大的上限
app.use(express.json({ limit: '5mb' }))
// 写请求的同源校验：配合 HttpOnly + SameSite=Lax 的会话 cookie 防 CSRF
app.use('/api', (req, res, next) => (req.method === 'GET' || req.method === 'HEAD' ? next() : requireSameOrigin(req, res, next)))

let dbState = { ok: false, error: '尚未检测' }
let readyPromise = null

/** 首次请求前真连一次库；Serverless 中复用同一个 Promise，不会每个请求重连 */
function ready() {
  if (!readyPromise) {
    readyPromise = ping().then((state) => {
      dbState = state
      if (!state.ok) throw new Error(state.error)
      return state
    })
  }
  return readyPromise
}

app.use('/api', async (req, res, next) => {
  try { await ready(); next() } catch (e) { next(e) }
})

app.get('/api/health', (req, res) => res.json({
  ok: true,
  auth: 'server-session',
  passwordHash: 'argon2id',
  deepseek: process.env.DEEPSEEK_API_KEY ? 'configured' : 'demo-fallback',
  storage: dbState.ok ? 'sqlite' : 'unavailable',
  storageBackend: dbState.ok ? dbState.mode : null, // sqlite（本地文件）| turso（云库）
  database: dbState.ok ? dbState.database : null,
  storageError: dbState.ok ? null : dbState.error,
  mail: mailChannel() // smtp | http（Mailjet/SendGrid/Brevo HTTPS API）| dev-console
}))

app.use('/api/auth', authRoutes)
app.use('/api/me', meRoutes)
app.use('/api/archive', archiveRoutes)
app.use('/api/audio', audioRoutes)
app.use('/api/exhibitions', publicExhibitionRoutes)
app.use('/api/ai', aiRoutes)
app.use('/api/community', communityRoutes)
app.use('/api/social', socialRouter)
app.use('/api/admin', adminRouter)

// 生产模式：托管前端构建产物，单端口对外（Render / 容器部署用）
const __filename = (() => {
  try { return fileURLToPath(import.meta.url) } catch { return '' }
})()
const __dirname = path.dirname(__filename)
const clientDist = path.resolve(__dirname, '..', '..', 'client', 'dist')
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist))
  // SPA 兜底：非 /api 且非真实文件的 GET 一律回 index.html
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(clientDist, 'index.html')))
}

app.use((err, req, res, next) => {
  console.error('[api]', err)
  if (res.headersSent) return next(err)
  res.status(500).json({ error: '服务器开小差了', detail: process.env.NODE_ENV === 'development' ? String(err?.message || err) : undefined })
})

const mailLog = () => {
  const c = mailChannel()
  if (c === 'smtp') return `SMTP（${process.env.SMTP_HOST}）`
  if (c === 'http') {
    const p = mailApiProvider()
    return `HTTPS 邮件 API（${p === 'mailjet' ? 'Mailjet' : p === 'sendgrid' ? 'SendGrid' : 'Brevo'}）`
  }
  return '开发模式（只打印到控制台，不发邮件）'
}

const isDirectRun = Boolean(__filename) && process.argv[1] && path.resolve(process.argv[1]) === __filename

if (isDirectRun) {
  ready().then(() => {
    app.listen(PORT, () => {
      console.log(`OBJECT. API → http://127.0.0.1:${PORT}`)
      console.log(`  认证: 服务端会话（HttpOnly cookie）· 密码 Argon2id · 验证码/重置令牌带过期`)
      console.log(`  邮件: ${mailLog()}${isDevExpose() ? ' · 开发回传验证码已开启（生产须关闭 AUTH_DEV_EXPOSE_CODES）' : ''}`)
      console.log(`  DeepSeek: ${process.env.DEEPSEEK_API_KEY ? process.env.DEEPSEEK_MODEL || 'deepseek-chat' : '未配置密钥 → 服务端降级回复，SSE 链路照常可用'}`)
      console.log(`  存储: SQLite ${dbState.version}（${dbState.mode === 'turso' ? 'Turso 云库' : '本地文件'}）· 库 ${dbState.database}`)
    })
  }).catch((e) => {
    console.error('数据库连接失败，服务未启动。')
    console.error(`  ${e?.message || e}`)
    console.error('  → 本地：检查数据目录是否可写（默认 server/data/，或环境变量 OBJECT_DB_FILE）')
    console.error('  → 云端：检查 TURSO_DATABASE_URL / TURSO_AUTH_TOKEN 是否正确、是否过期')
    process.exit(1)
  })
}

export default app
