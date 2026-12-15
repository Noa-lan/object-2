/* ============================================================
   邮件发送：验证码 / 重置链接一律由服务端生成、服务端发送。
   - 配置 SMTP_HOST 后走真实 SMTP（nodemailer）
   - 未配置时为本地开发模式：只打印到服务端控制台，不下发给客户端
   - AUTH_DEV_EXPOSE_CODES=1 时额外把码回给前端（仅本地演示，生产必须关闭）
   ============================================================ */
import nodemailer from 'nodemailer'

const DEV_EXPOSE = process.env.AUTH_DEV_EXPOSE_CODES === '1'
const APP_NAME = 'OBJECT. 个人档案馆'
const FROM = process.env.SMTP_FROM || process.env.SMTP_USER || 'OBJECT. <no-reply@object.local>'
const PUBLIC_URL = process.env.PUBLIC_URL || 'http://127.0.0.1:5173'

// 只有主机 + 账号 + 授权码齐全才走真 SMTP；配了一半就回退开发模式，避免「以为在发信其实没发」
const SMTP_READY = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD)
if (process.env.SMTP_HOST && !SMTP_READY) {
  console.warn('[mail] SMTP_HOST 已配置，但缺少 SMTP_USER / SMTP_PASSWORD → 回退开发模式（只打印到控制台，不发邮件）')
}

let transporter = null
if (SMTP_READY) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === '1',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
  })
}

async function deliver(to, subject, text) {
  if (transporter) {
    try {
      await transporter.sendMail({ from: FROM, to, subject, text })
      return { channel: 'smtp' }
    } catch (e) {
      // 发信失败不能让注册/找回流程直接 500：记录原因，返回失败通道由上层给提示
      console.error(`[mail:smtp] 发送失败 → ${to}: ${e?.message || e}`)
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

/** 当前投递通道：'smtp' = 真发邮件；'dev-console' = 未配置 SMTP，只打印到服务端控制台 */
export const mailChannel = () => (transporter ? 'smtp' : 'dev-console')

/** 提示语按通道区分：只有真的走了 SMTP 才说「已发送到邮箱」 */
export const deliveredMessage = (smtpText, devText) => (mailChannel() === 'smtp' ? smtpText : devText)
