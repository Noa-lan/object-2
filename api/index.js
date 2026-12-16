// Vercel Serverless 入口：复用现有 Express 应用，不重复实现 API。
// 数据库走 Turso，邮件走 Mailjet/SendGrid/Brevo HTTPS API，均无本地持久文件依赖。
import app from '../OBJECT/server/src/index.js'

export default app
