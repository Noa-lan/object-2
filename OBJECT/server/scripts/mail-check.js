/* ============================================================
   邮件服务自检：node scripts/mail-check.js [收件邮箱]
   1) 优先使用 HTTPS 邮件 API（Mailjet 或 Brevo + MAIL_FROM），否则走 SMTP
   2) 三种通道都没配齐会明确报错（不会假装发送成功）
   3) 发一封测试邮件到指定邮箱（默认发给自己）
   运行：cd server && npm run mail:check
   ============================================================ */
import 'dotenv/config'
import { mailChannel, mailApiProvider, sendMail } from '../src/mailer.js'

const channel = mailChannel()
const provider = mailApiProvider()
const providerName = provider === 'mailjet' ? 'Mailjet' : provider === 'sendgrid' ? 'SendGrid' : 'Brevo'
const to = process.argv[2] || process.env.SMTP_USER

if (channel === 'dev-console') {
  console.error('邮件通道未配置：二选一（HTTPS API，云端推荐，只走 443）：')
  console.error('  · Mailjet  ：MAILJET_API_KEY + MAILJET_API_SECRET + MAIL_FROM')
  console.error('  · SendGrid ：SENDGRID_API_KEY + MAIL_FROM')
  console.error('  · Brevo    ：BREVO_API_KEY + MAIL_FROM')
  console.error('或传统 SMTP：SMTP_HOST + SMTP_USER + SMTP_PASSWORD 三者齐全。')
  process.exit(1)
}
if (!to) {
  console.error('缺少收件邮箱：请传入参数，例如 node scripts/mail-check.js you@example.com')
  process.exit(1)
}

console.log(`当前通道：${channel === 'http' ? `HTTPS 邮件 API（${providerName}）` : `SMTP（${process.env.SMTP_HOST}:${process.env.SMTP_PORT || 587}）`}`)
if (provider === 'mailjet') {
  console.log('提示：发件邮箱须已在 Mailjet 控制台 Sender addresses 里完成验证，否则会返回 401/400。')
} else if (provider === 'sendgrid') {
  console.log('提示：发件邮箱须已在 SendGrid 控制台 Single Sender Verification 里完成验证，否则会返回 403。')
} else if (channel === 'http') {
  console.log('提示：发件人邮箱须已在 Brevo 控制台完成 Sender 验证，否则会返回 400。')
}

const res = await sendMail(to, 'OBJECT. 邮件服务测试', '这是一封测试邮件。收到它说明 OBJECT. 的邮件服务已经配置成功。')
if (res.channel === 'http' || res.channel === 'smtp') {
  console.log(`发送成功 → ${to}（通道：${res.channel === 'http' ? `${providerName} HTTPS API` : 'SMTP'}）`)
} else {
  console.error(`发送失败：${res.error || '未知错误'}`)
  if (channel === 'smtp') {
    console.error('常见原因：授权码填错 / 端口与 secure 不匹配（465 要配 SMTP_SECURE=1）/ 邮箱未开启 SMTP 服务 / 云平台封禁 SMTP 端口（改用 HTTPS 邮件 API）')
  } else {
    console.error(`常见原因：${providerName} 的 API Key/Secret 填错或已失效 / MAIL_FROM 发件人邮箱未在 ${providerName} 验证 / 免费额度用尽 / 发件人与账号不一致`)
  }
  process.exit(1)
}
