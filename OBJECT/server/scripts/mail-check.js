/* ============================================================
   邮件服务自检：node scripts/mail-check.js [收件邮箱]
   1) 校验 .env 里的 SMTP 配置是否齐全
   2) 验证能否连上邮件服务器
   3) 发一封测试邮件（默认发给自己）
   ============================================================ */
import 'dotenv/config'
import nodemailer from 'nodemailer'

const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env

if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD) {
  console.error('配置不完整：需要同时填写 SMTP_HOST / SMTP_USER / SMTP_PASSWORD')
  process.exit(1)
}

const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port: Number(SMTP_PORT) || 587,
  secure: SMTP_SECURE === '1',
  auth: { user: SMTP_USER, pass: SMTP_PASSWORD }
})

const to = process.argv[2] || SMTP_USER

try {
  await transporter.verify()
  console.log(`SMTP 连接成功：${SMTP_HOST}:${SMTP_PORT || 587}（secure=${SMTP_SECURE === '1'}）`)
} catch (e) {
  console.error('SMTP 连接失败：', e?.message || e)
  console.error('常见原因：授权码填错 / 端口与 secure 不匹配（465 要配 SMTP_SECURE=1）/ 邮箱未开启 SMTP 服务')
  process.exit(1)
}

try {
  const info = await transporter.sendMail({
    from: SMTP_FROM || SMTP_USER,
    to,
    subject: 'OBJECT. 邮件服务测试',
    text: '这是一封测试邮件。收到它说明 OBJECT. 的邮件服务已经配置成功。'
  })
  console.log(`已发送到 ${to}（messageId: ${info.messageId}）`)
} catch (e) {
  console.error('发送失败：', e?.message || e)
  process.exit(1)
}
