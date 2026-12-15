/* ============================================================
   会话认证中间件
   身份只能由后端决定：
   - 会话是不透明随机令牌，服务端只存 SHA-256 摘要
   - 前端拿到的是 HttpOnly / SameSite=Lax cookie，JS 读不到、也不能伪造
   - 每次请求都查服务端会话表 + 校验过期 + 取用户，绝不采信
     请求体 / 查询参数里的 userId、email、displayName
   - 同时允许 Authorization: Bearer <同一会话令牌> 供 API 客户端使用，
     依然是服务端查表校验，不是前端自签 JWT
   ============================================================ */
import { resolveSession, publicUser, createSession, revokeSession } from './accountStore.js'
import { TTL } from './accountStore.js'

export const COOKIE_NAME = 'ob_session'

export function readToken(req) {
  const raw = req.headers.cookie || ''
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === COOKIE_NAME) return decodeURIComponent(v.join('='))
  }
  const bearer = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim()
  return bearer || null
}

async function resolve(req) {
  const token = readToken(req)
  if (!token) return null
  const hit = await resolveSession(token)
  if (!hit) return null
  return { ...hit, token }
}

/** 必须登录：校验服务端会话，失败一律 401 */
export async function requireUser(req, res, next) {
  try {
    const hit = await resolve(req)
    if (!hit) return res.status(401).json({ error: '请先登录', code: 'UNAUTHENTICATED' })
    req.user = { id: hit.user.id, displayName: hit.user.displayName, email: hit.user.email, emailVerified: hit.user.emailVerified }
    req.sessionToken = hit.token
    req.account = hit.user
    next()
  } catch (e) { next(e) }
}

/** 可选登录：公开内容可匿名浏览，但身份仍由后端判定 */
export async function optionalUser(req, res, next) {
  try {
    const hit = await resolve(req)
    if (hit) {
      req.user = { id: hit.user.id, displayName: hit.user.displayName, email: hit.user.email, emailVerified: hit.user.emailVerified }
      req.sessionToken = hit.token
      req.account = hit.user
    } else {
      req.user = null
      req.sessionToken = null
    }
    next()
  } catch (e) { next(e) }
}

export async function issueSession(res, userId, req) {
  const { token } = await createSession(userId, { userAgent: req?.headers?.['user-agent'] || '' })
  const secure = process.env.COOKIE_SECURE === '1'
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/', 'HttpOnly', 'SameSite=Lax',
    `Max-Age=${TTL.session}`
  ]
  if (secure) parts.push('Secure')
  res.setHeader('Set-Cookie', parts.join('; '))
  return token
}

export async function clearSession(req, res) {
  await revokeSession(readToken(req))
  const secure = process.env.COOKIE_SECURE === '1'
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`)
}

/** 同源防护：带 Origin 的跨站写请求直接拒绝（配合 SameSite=Lax 防 CSRF） */
export function requireSameOrigin(req, res, next) {
  const origin = req.headers.origin
  if (!origin) return next()
  const allowed = (process.env.CORS_ORIGIN || 'http://127.0.0.1:5173').split(',').map(s => s.trim())
  if (allowed.includes(origin)) return next()
  // 正式部署是前后端同源：浏览器带上的 Origin 与 Host 相同，天然不是跨站请求，应放行
  // （开发期走 5173 → 3001 代理时，仍由上面的 CORS_ORIGIN 白名单控制）
  try {
    if (new URL(origin).host === (req.headers.host || '')) return next()
  } catch (e) { /* 非法 Origin 落到下面拒绝 */ }
  return res.status(403).json({ error: '请求来源不被允许', code: 'BAD_ORIGIN' })
}

export const currentUser = (req) => publicUser(req.account)
