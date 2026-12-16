/* ============================================================
   邮件发送：验证码 / 重置链接一律由服务端生成、服务端发送。
   投递通道（按优先级自动选择）：
   1) HTTPS 邮件 API（只走 443，绕过云平台对 SMTP 端口的封禁）：
      · Mailjet：MAILJET_API_KEY + MAILJET_API_SECRET（或 MJ_APIKEY_PUBLIC / MJ_APIKEY_PRIVATE）
      · SendGrid：SENDGRID_API_KEY
      · Brevo：BREVO_API_KEY
      · 可用 MAIL_API_PROVIDER=mailjet|sendgrid|brevo 显式指定；留空时按 Mailjet → SendGrid → Brevo 顺序自动选择
      · 以上都需 MAIL_FROM（"OBJECT. <你的邮箱>" 或纯邮箱）
   2) 传统 SMTP（nodemailer）：本地或允许 SMTP 的服务器使用
   3) 开发模式：都没配置时只打印到服务端控制台，不下发给客户端。
   注意：AUTH_DEV_EXPOSE_CODES=1 时额外把码回给前端（仅本地演示，生产必须关闭）
   ============================================================ */
import nodemailer from 'nodemailer'

const DEV_EXPOSE = process.env.AUTH_DEV_EXPOSE_CODES === '1'
const APP_NAME = 'OBJECT. 个人档案馆'
const PUBLIC_URL = process.env.PUBLIC_URL || 'http://127.0.0.1:5173'

/** 解析 "昵称 <邮箱>" 或纯邮箱；整体被引号包住（部分平台粘贴 .env 不去引号）也能识别 */
function parseSender(raw, fallbackEmail = '') {
  const s = String(raw || '').trim().replace(/^["']+|["']+$/g, '').trim()
  const m = s.match(/^(.*?)<([^>]+)>\s*$/)
  if (m) return { name: m[1].trim().replace(/^"|"$/g, '') || 'OBJECT.', email: m[2].trim() }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return { name: 'OBJECT.', email: s }
  return { name: 'OBJECT.', email: String(fallbackEmail || '').trim() }
}

const SENDER = parseSender(process.env.MAIL_FROM || process.env.SMTP_FROM, process.env.SMTP_USER || '')
const SENDER_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(SENDER.email)
const FROM = process.env.MAIL_FROM || process.env.SMTP_FROM || process.env.SMTP_USER || 'OBJECT. <no-reply@object.local>'

/* ---------- HTTPS 邮件 API 凭证 ---------- */
const RAW_PROVIDER = String(process.env.MAIL_API_PROVIDER || process.env.MAIL_PROVIDER || '').trim().toLowerCase()
const BREVO_API_KEY = String(process.env.BREVO_API_KEY || '').trim()
const MAILJET_API_KEY = String(process.env.MAILJET_API_KEY || process.env.MJ_APIKEY_PUBLIC || '').trim()
const MAILJET_API_SECRET = String(process.env.MAILJET_API_SECRET || process.env.MJ_APIKEY_PRIVATE || '').trim()
const MAILJET_CREDS_OK = Boolean(MAILJET_API_KEY && MAILJET_API_SECRET)
const BREVO_CREDS_OK = Boolean(BREVO_API_KEY)
const SENDGRID_API_KEY = String(process.env.SENDGRID_API_KEY || '').trim()
const SENDGRID_CREDS_OK = Boolean(SENDGRID_API_KEY)

/** 本次启用的 HTTPS 提供商：显式配置优先；否则按凭证完整度 Mailjet → SendGrid → Brevo */
const MAIL_PROVIDER = ['mailjet', 'sendgrid', 'brevo'].includes(RAW_PROVIDER)
  ? RAW_PROVIDER
  : (MAILJET_CREDS_OK ? 'mailjet' : (SENDGRID_CREDS_OK ? 'sendgrid' : 'brevo'))
const PROVIDER_CREDS_OK = MAIL_PROVIDER === 'mailjet' ? MAILJET_CREDS_OK
  : MAIL_PROVIDER === 'sendgrid' ? SENDGRID_CREDS_OK : BREVO_CREDS_OK
const PROVIDER_LABEL = MAIL_PROVIDER === 'mailjet' ? 'Mailjet'
  : MAIL_PROVIDER === 'sendgrid' ? 'SendGrid' : 'Brevo'

// HTTPS 邮件 API 就绪条件：提供商凭证 + 有效的发件人邮箱
const HTTP_READY = Boolean(PROVIDER_CREDS_OK && SENDER_OK)
// SMTP 就绪条件：主机 + 账号 + 授权码齐全，缺任意一项都不启用，避免「以为在发信其实没发」
const SMTP_READY = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD)

if (MAIL_PROVIDER === 'mailjet') {
  if (MAILJET_API_KEY && !MAILJET_API_SECRET) console.warn('[mail] MAILJET_API_KEY 已配置，但缺少 MAILJET_API_SECRET → 未启用 Mailjet HTTPS 邮件 API')
  else if (MAILJET_API_SECRET && !MAILJET_API_KEY) console.warn('[mail] MAILJET_API_SECRET 已配置，但缺少 MAILJET_API_KEY → 未启用 Mailjet HTTPS 邮件 API')
  else if (MAILJET_CREDS_OK && !SENDER_OK) console.warn('[mail] Mailjet 凭证已配置，但 MAIL_FROM（发件人邮箱）缺失或无效 → 未启用 HTTPS 邮件 API')
} else if (BREVO_API_KEY && !SENDER_OK) {
  console.warn('[mail] BREVO_API_KEY 已配置，但缺少 MAIL_FROM 或格式无效 → 未启用 HTTPS 邮件 API')
}
if (RAW_PROVIDER && !['mailjet', 'sendgrid', 'brevo'].includes(RAW_PROVIDER)) {
  console.warn(`[mail] MAIL_API_PROVIDER=${RAW_PROVIDER} 不支持（可选 mailjet / sendgrid / brevo），已自动选择 ${PROVIDER_LABEL}`)
}
if (!HTTP_READY && process.env.SMTP_HOST && !SMTP_READY) {
  console.warn('[mail] SMTP_HOST 已配置，但缺少 SMTP_USER / SMTP_PASSWORD → 回退开发模式（只打印到控制台，不发邮件）')
}

let transporter = null
if (SMTP_READY) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === '1',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
    // 云函数有执行时限，避免海外节点连国内 SMTP 时把请求挂死
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 12000
  })
}

/** 当前真实投递方式：显式配置 SMTP 时优先（自家域名发信送达率更高），否则 HTTPS 邮件 API，最后开发模式 */
const MODE = SMTP_READY ? 'smtp' : (HTTP_READY ? 'http' : 'dev-console')

function parseJson(text) {
  try { return JSON.parse(text) } catch { return null }
}

async function postJson(url, headers, bodyObj, label) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 12000)
  try {
    const resp = await fetch(url, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', accept: 'application/json', ...headers },
      body: JSON.stringify(bodyObj)
    })
    const raw = await resp.text().catch(() => '')
    return { ok: resp.ok, status: resp.status, data: parseJson(raw), raw }
  } catch (e) {
    console.error(`[mail:${label}] 发送失败: ${e?.message || e}`)
    return { ok: false, status: 0, data: null, raw: '', networkError: String(e?.message || e) }
  } finally {
    clearTimeout(timer)
  }
}

async function sendViaBrevo(to, subject, text) {
  const r = await postJson('https://api.brevo.com/v3/smtp/email', { 'api-key': BREVO_API_KEY }, {
    sender: { name: SENDER.name, email: SENDER.email },
    to: [{ email: to }],
    subject,
    textContent: text
  }, 'brevo')
  if (!r.ok) {
    console.error(`[mail:brevo] 发送失败 → ${to}: ${r.networkError || `HTTP ${r.status} ${String(r.raw || '').slice(0, 300)}`}`)
    return { channel: 'http-failed', error: r.networkError || `HTTP ${r.status}` }
  }
  return { channel: 'http' }
}

async function sendViaMailjet(to, subject, text) {
  const basic = Buffer.from(`${MAILJET_API_KEY}:${MAILJET_API_SECRET}`).toString('base64')
  const r = await postJson('https://api.mailjet.com/v3.1/send', { authorization: `Basic ${basic}` }, {
    Messages: [{
      From: { Email: SENDER.email, Name: SENDER.name },
      To: [{ Email: to }],
      Subject: subject,
      TextPart: text
    }]
  }, 'mailjet')
  if (!r.ok) {
    const detail = r.data?.ErrorMessage
      || r.data?.Messages?.[0]?.Errors?.map?.(e => e.ErrorMessage || e.ErrorCode).filter(Boolean).join('; ')
      || String(r.raw || '').slice(0, 300)
    console.error(`[mail:mailjet] 发送失败 → ${to}: ${r.networkError || `HTTP ${r.status} ${detail || ''}`}`)
    return { channel: 'http-failed', error: r.networkError || `HTTP ${r.status}` }
  }
  // Mailjet 正常返回 200，但仍要核对每条消息的 Status 是否为 success
  const msg = r.data?.Messages?.[0]
  if (msg && msg.Status && msg.Status !== 'success') {
    const detail = msg.Errors?.map?.(e => e.ErrorMessage || e.ErrorCode).filter(Boolean).join('; ') || msg.Status
    console.error(`[mail:mailjet] 发送未成功 → ${to}: ${detail}`)
    return { channel: 'http-failed', error: String(detail) }
  }
  return { channel: 'http' }
}

async function sendViaSendgrid(to, subject, text) {
  const r = await postJson('https://api.sendgrid.com/v3/mail/send', { authorization: `Bearer ${SENDGRID_API_KEY}` }, {
    personalizations: [{ to: [{ email: to }] }],
    from: { email: SENDER.email, name: SENDER.name },
    subject,
    content: [{ type: 'text/plain', value: text }]
  }, 'sendgrid')
  if (!r.ok) {
    const detail = r.data?.errors?.[0]?.message || String(r.raw || '').slice(0, 300)
    console.error(`[mail:sendgrid] 发送失败 → ${to}: ${r.networkError || `HTTP ${r.status} ${detail || ''}`}`)
    return { channel: 'http-failed', error: r.networkError || `HTTP ${r.status}` }
  }
  return { channel: 'http' }
}

/** 发送纯文本邮件；失败不让注册/找回流程 500，返回失败通道由上层给提示 */
async function sendViaHttp(to, subject, text) {
  if (MAIL_PROVIDER === 'mailjet') return sendViaMailjet(to, subject, text)
  if (MAIL_PROVIDER === 'sendgrid') return sendViaSendgrid(to, subject, text)
  return sendViaBrevo(to, subject, text)
}

async function deliver(to, subject, text) {
  if (MODE === 'http') return sendViaHttp(to, subject, text)
  if (MODE === 'smtp') {
    try {
      await transporter.sendMail({ from: FROM, to, subject, text })
      return { channel: 'smtp' }
    } catch (e) {
      // 发信失败不能让注册/找回流程直接 500：记录原因；若 HTTPS 通道可用则自动兜底
      console.error(`[mail:smtp] 发送失败 → ${to}: ${e?.message || e}`)
      if (HTTP_READY) return sendViaHttp(to, subject, text)
      return { channel: 'smtp-failed', error: String(e?.message || e) }
    }
  }
  // 本地开发：只在服务端控制台输出，绝不把邮件内容写进前端日志
  console.log(`\n[mail:dev] ───────────────────────────────\n收件人: ${to}\n主题: ${subject}\n${text}\n[mail:dev] ───────────────────────────────\n`)
  return { channel: 'dev-console' }
}

function devHint(payload) {
  return DEV_EXPOSE ? payload : {}
}

export async function sendVerificationCode(email, code, expiresIn) {
  const mins = Math.max(1, Math.round(expiresIn / 60))
  const res = await deliver(email, `${APP_NAME} · 邮箱验证码`, `你的邮箱验证码是 ${code}。\n${mins} 分钟内有效，最多尝试 5 次。\n如果不是你本人操作，请忽略这封邮件。`)
  return { ...res, ...devHint({ devCode: code }) }
}

export async function sendResetLink(email, token, expiresIn) {
  const mins = Math.max(1, Math.round(expiresIn / 60))
  const link = `${PUBLIC_URL}/#/login?mode=reset&token=${encodeURIComponent(token)}`
  const res = await deliver(email, `${APP_NAME} · 重置密码`, `点击链接重置密码（${mins} 分钟内有效，仅可使用一次）：\n${link}\n\n如果不是你本人操作，请忽略这封邮件。`)
  return { ...res, ...devHint({ devToken: token, resetLink: link }) }
}

export const isDevExpose = () => DEV_EXPOSE

/** 当前投递通道：'http' = HTTPS 邮件 API；'smtp' = SMTP；'dev-console' = 只打印到服务端控制台 */
export const mailChannel = () => MODE

/** 当前 HTTPS 邮件 API 提供商：'mailjet' | 'brevo'（未启用 http 时为 null） */
export const mailApiProvider = () => (MODE === 'http' ? MAIL_PROVIDER : null)

/** 是否真实发信（http 或 smtp） */
export const isRealMail = () => MODE === 'http' || MODE === 'smtp'

/** 提示语按通道区分：只有真实发信才说「已发送到邮箱」 */
export const deliveredMessage = (realText, devText) => (isRealMail() ? realText : devText)

/** 自检脚本使用：直接走当前通道发一封测试邮件 */
export const sendMail = deliver
