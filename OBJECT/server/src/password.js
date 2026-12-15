/* ============================================================
   密码哈希：Argon2id（@node-rs/argon2，带预编译二进制）
   只存 hash，永不存明文、永不记录明文。
   参数：m=19456KiB(19MB), t=2, p=1 —— OWASP 推荐档位。
   ============================================================ */
import { hash, verify, Algorithm } from '@node-rs/argon2'

const OPTS = {
  algorithm: Algorithm.Argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32
}

/** 密码策略：8–72 字符，至少一个字母和一个数字 */
export function validPassword(pw) {
  const s = typeof pw === 'string' ? pw : ''
  if (s.length < 8 || s.length > 72) return { ok: false, error: '密码需为 8–72 个字符' }
  if (!/[A-Za-z]/.test(s) || !/[0-9]/.test(s)) return { ok: false, error: '密码需同时包含字母和数字' }
  return { ok: true, text: s }
}

export async function hashPassword(plain) {
  return hash(plain, OPTS)
}

/** 恒定时间比较由 argon2 的 verify 保证；账号不存在时也走一次假哈希，避免时序枚举 */
const DUMMY_HASH = '$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'
export async function verifyPassword(storedHash, plain) {
  const target = storedHash || DUMMY_HASH
  try {
    const ok = await verify(target, plain, OPTS)
    return Boolean(ok) && Boolean(storedHash)
  } catch (e) {
    return false
  }
}
