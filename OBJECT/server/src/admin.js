/* ============================================================
   管理员身份：只能由服务端配置决定（部署者/我），用户无法自封。
   - ADMIN_EMAILS 逗号分隔，写在 server/.env 或部署平台环境变量里
   - 不提供任何「申请成为管理员 / 设置角色」的接口
   - 未配置 ADMIN_EMAILS 时没有任何管理员（不会回退到演示账号，避免生产误用）
   ============================================================ */
import { normalizeEmail } from './accountStore.js'

export function adminEmails() {
  const raw = String(process.env.ADMIN_EMAILS || '').trim()
  return raw ? raw.split(',').map(normalizeEmail).filter(Boolean) : []
}

export function isAdminEmail(email) {
  return adminEmails().includes(normalizeEmail(email))
}

export function isAdminUser(user) {
  return Boolean(user && isAdminEmail(user.email))
}

/** 挂在 /api/admin/* 上：先校验会话，再校验管理员白名单 */
export function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: '请先登录', code: 'UNAUTHENTICATED' })
  if (!isAdminUser(req.account)) return res.status(403).json({ error: '没有访问权限', code: 'FORBIDDEN' })
  next()
}
