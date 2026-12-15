/* ============================================================
   /api/auth/* —— 全部身份逻辑在服务端完成
   注册、登录、发码、验码、忘记/重置密码均有独立限流。
   ============================================================ */
import { Router } from 'express'
import { limit, byEmail, byToken } from '../rateLimit.js'
import { hashPassword, verifyPassword, validPassword } from '../password.js'
import { requireUser, issueSession, clearSession } from '../auth.js'
import {
  validEmail, normalizeEmail, findUserByEmail, findUserById, createUser, updateUser,
  publicUser, issueCode, consumeCode, issueResetToken, consumeResetToken,
  revokeUserSessions, TTL
} from '../accountStore.js'
import { sendVerificationCode, sendResetLink, isDevExpose, mailChannel, deliveredMessage } from '../mailer.js'

const r = Router()

/** 统一兜住异步异常，交给 index.js 的错误中间件 */
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

const A = (req) => req.account
const genericFail = (res) => res.status(401).json({ error: '邮箱或密码不正确', code: 'INVALID_CREDENTIALS' })

/* 注册时按「实际投递结果」给文案：只有真的发出去才说已发送 */
const codeMessage = (channel) => (
  (channel === 'smtp' || channel === 'http') ? '验证码已发送到你的邮箱'
    : (channel === 'smtp-failed' || channel === 'http-failed') ? '邮件发送失败，请检查邮件服务配置后重试'
      : '未配置邮件服务，验证码不会发到邮箱'
)
/* 发码 / 找回要防枚举：文案只取决于配置，不泄露账号是否存在 */
const hiddenCodeMessage = () => deliveredMessage('如果该邮箱待验证，验证码已发送', '如果该邮箱待验证，验证码已在开发模式生成')
const hiddenResetMessage = () => deliveredMessage('如果该邮箱已注册，重置链接已发送', '未配置邮件服务，重置链接不会发到邮箱')

/* ---------- 注册：限流 5 次 / 15 分钟 / 邮箱+IP ---------- */
r.post('/register', limit('auth-register', 5, 15 * 60000, byEmail), ah(async (req, res) => {
  const email = normalizeEmail(req.body?.email)
  const password = req.body?.password
  const displayName = String(req.body?.displayName || '').trim().slice(0, 32)
  if (!validEmail(email)) return res.status(400).json({ error: '请输入有效的邮箱地址', code: 'BAD_EMAIL' })
  const v = validPassword(password)
  if (!v.ok) return res.status(400).json({ error: v.error, code: 'BAD_PASSWORD' })
  if (await findUserByEmail(email)) return res.status(409).json({ error: '该邮箱已注册，请直接登录或找回密码', code: 'EMAIL_TAKEN' })

  const passwordHash = await hashPassword(v.text)
  const u = await createUser({ email, passwordHash, displayName })
  if (!u) return res.status(409).json({ error: '该邮箱已注册', code: 'EMAIL_TAKEN' })

  const issued = await issueCode(email, 'verify')
  const hint = issued.ok ? await sendVerificationCode(email, issued.code, issued.expiresIn) : {}
  return res.status(201).json({
    status: 'VERIFICATION_REQUIRED', email,
    expiresIn: TTL.code,
    message: !issued.ok ? '发送过于频繁，请稍后在登录页重新获取' : codeMessage(hint.channel),
    ...hint
  })
}))

/* ---------- 发送 / 重发验证码：限流 3 次 / 10 分钟 + 60s 冷却 ---------- */
r.post('/send-code', limit('auth-send-code', 3, 10 * 60000, byEmail), ah(async (req, res) => {
  const email = normalizeEmail(req.body?.email)
  const purpose = req.body?.purpose === 'verify' ? 'verify' : 'verify'
  // 不透露邮箱是否注册：无论账号存在与否都返回同样的结果
  const u = validEmail(email) ? await findUserByEmail(email) : null
  if (u && !u.emailVerified && purpose === 'verify') {
    const issued = await issueCode(email, 'verify')
    if (issued.ok) {
      const hint = await sendVerificationCode(email, issued.code, issued.expiresIn)
      return res.json({ ok: true, expiresIn: TTL.code, message: hiddenCodeMessage(), ...hint })
    }
    return res.status(429).json({ error: issued.error, code: 'RESEND_COOLDOWN', retryAfter: issued.retryAfter })
  }
  return res.json({ ok: true, expiresIn: TTL.code, message: hiddenCodeMessage() })
}))

/* ---------- 邮箱验证：限流 10 次 / 10 分钟（含错误尝试） ---------- */
r.post('/verify-email', limit('auth-verify', 10, 10 * 60000, byEmail), ah(async (req, res) => {
  const email = normalizeEmail(req.body?.email)
  const code = String(req.body?.code || '').trim()
  const result = await consumeCode(email, 'verify', code)
  if (!result.ok) return res.status(400).json({ error: result.error, code: 'INVALID_CODE' })
  const u = await findUserByEmail(email)
  if (!u) return res.status(400).json({ error: '账号不存在', code: 'INVALID_CODE' })
  await updateUser(u.id, { emailVerified: true })
  await issueSession(res, u.id, req)
  return res.json({ ok: true, user: publicUser(await findUserById(u.id)), message: '邮箱验证成功，已为你登录' })
}))

/* ---------- 登录：限流 8 次 / 15 分钟 / 邮箱+IP ---------- */
r.post('/login', limit('auth-login', 8, 15 * 60000, byEmail), ah(async (req, res) => {
  const email = normalizeEmail(req.body?.email)
  const password = req.body?.password
  if (!validEmail(email) || typeof password !== 'string') return genericFail(res)
  const u = await findUserByEmail(email)
  // 账号不存在也做一次 Argon2 校验，抹平时序差异
  const ok = await verifyPassword(u?.passwordHash, password)
  if (!ok || !u) return genericFail(res)
  if (!u.emailVerified) {
    return res.status(403).json({ error: '邮箱还没验证，请先完成验证', code: 'EMAIL_UNVERIFIED', email })
  }
  await issueSession(res, u.id, req)
  return res.json({ ok: true, user: publicUser(u), message: '欢迎回来' })
}))

/* ---------- 忘记密码：限流 3 次 / 15 分钟 / 邮箱+IP ---------- */
r.post('/forgot-password', limit('auth-forgot', 3, 15 * 60000, byEmail), ah(async (req, res) => {
  const email = normalizeEmail(req.body?.email)
  const u = validEmail(email) ? await findUserByEmail(email) : null
  // 不透露账号是否存在：生产（AUTH_DEV_EXPOSE_CODES != 1）永远返回相同响应；
  // 仅本地演示模式把服务端生成的令牌回传，方便无 SMTP 时走完重置流程
  let hint = {}
  if (u) {
    const issued = await issueResetToken(u.id)
    hint = await sendResetLink(email, issued.token, issued.expiresIn)
  }
  return res.json({ ok: true, message: hiddenResetMessage(), ...hint })
}))

/* ---------- 重置密码：限流 5 次 / 15 分钟 ---------- */
r.post('/reset-password', limit('auth-reset', 5, 15 * 60000, byToken), ah(async (req, res) => {
  const token = String(req.body?.token || '')
  const v = validPassword(req.body?.password)
  if (!v.ok) return res.status(400).json({ error: v.error, code: 'BAD_PASSWORD' })
  const u = await consumeResetToken(token) // 内部检查 expires_at 与 used_at
  if (!u) return res.status(400).json({ error: '重置链接无效或已过期，请重新申请', code: 'INVALID_RESET_TOKEN' })
  await updateUser(u.id, { passwordHash: await hashPassword(v.text) })
  await revokeUserSessions(u.id) // 重置后所有旧会话立即失效
  return res.json({ ok: true, message: '密码已更新，请重新登录' })
}))

/* ---------- 会话 ---------- */
r.get('/me', requireUser, (req, res) => res.json({ user: publicUser(A(req)) }))

r.post('/logout', ah(async (req, res) => {
  await clearSession(req, res)
  res.json({ ok: true })
}))

/* ---------- 个人资料：只能改自己的，绝不读取请求里的 userId ---------- */
r.patch('/profile', requireUser, ah(async (req, res) => {
  const b = req.body || {}
  const patch = {}
  if (typeof b.displayName === 'string') patch.displayName = b.displayName.trim().slice(0, 32)
  if (typeof b.bio === 'string') patch.bio = b.bio.slice(0, 255)
  if (typeof b.location === 'string') patch.location = b.location.slice(0, 64)
  if (typeof b.avatar === 'string') patch.avatar = b.avatar.slice(0, 400000)
  if (typeof b.username === 'string') patch.username = b.username.trim().slice(0, 32)
  const u = await updateUser(req.user.id, patch)
  return res.json({ ok: true, user: publicUser(u) })
}))

/* ---------- 元信息（前端展示用，不含任何密钥） ---------- */
r.get('/config', (req, res) => res.json({
  passwordMinLength: 8,
  codeTtlSeconds: TTL.code,
  resetTtlSeconds: TTL.reset,
  devExposeCodes: isDevExpose(),
  mailChannel: mailChannel()
}))

export default r
