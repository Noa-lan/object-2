// Netlify Functions 入口：复用现有 Express 应用。
// 数据与邮件都走外部服务（Turso + HTTPS 邮件 API），不依赖函数本地磁盘。
import serverless from 'serverless-http'
import app from '../../OBJECT/server/src/index.js'

export const handler = serverless(app)
