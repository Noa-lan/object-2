/* ============================================================
   轻量内存限流（滑动窗口）。生产可换成 Redis 以保证多实例一致。
   默认按「动作 + IP + 会话用户」分桶；认证接口额外按邮箱分桶，
   防止同一 IP 下针对单个账号的撞库 / 刷码。
   ============================================================ */
const buckets = new Map()

export function limit(name, max, windowMs, keyFn) {
  return (req, res, next) => {
    const key = keyFn
      ? `${name}:${keyFn(req)}`
      : `${name}:${req.ip || req.socket?.remoteAddress || 'anon'}:${req.user?.id || '-'}`
    const t = Date.now()
    const arr = (buckets.get(key) || []).filter(x => t - x < windowMs)
    if (arr.length >= max) {
      res.setHeader('Retry-After', Math.max(1, Math.ceil((windowMs - (t - arr[0])) / 1000)))
      return res.status(429).json({ error: '操作太频繁，请稍后再试', code: 'RATE_LIMITED' })
    }
    arr.push(t)
    buckets.set(key, arr)
    next()
  }
}

/** 认证接口用：IP + 归一化邮箱，注册/登录/发码/重置都走这个 */
export const byEmail = (req) => {
  const e = String(req.body?.email || '').trim().toLowerCase()
  return `${req.ip || 'anon'}:${e || '-'}`
}

/** 重置密码用：IP + 令牌摘要前缀，避免把所有重置请求挤进同一个桶 */
export const byToken = (req) => {
  const t = String(req.body?.token || '')
  return `${req.ip || 'anon'}:${t ? t.slice(0, 12) : '-'}`
}

setInterval(() => {
  const t = Date.now()
  for (const [k, arr] of buckets) {
    const alive = arr.filter(x => t - x < 600000)
    if (alive.length) buckets.set(k, alive); else buckets.delete(k)
  }
}, 600000).unref()

export const _buckets = buckets
