// Netlify Functions 入口：复用现有 Express 应用。
// 数据与邮件都走外部服务（Turso + HTTPS 邮件 API），不依赖函数本地磁盘。
import serverless from 'serverless-http'
import app from '../../OBJECT/server/src/index.js'

const fn = serverless(app)

export const handler = (event, context) => {
  // 不同版本的 Netlify 重写 /api/* → /.netlify/functions/api/:splat 时，
  // 传给函数的 event.path 可能是原始 /api/*，也可能是函数路径，这里统一还原。
  if (typeof event.path === 'string' && event.path.startsWith('/.netlify/functions/')) {
    const rest = event.path.replace(/^\/\.netlify\/functions\/api\/?/, '')
    event.path = '/api' + (rest ? '/' + rest : '')
  }
  return fn(event, context)
}
