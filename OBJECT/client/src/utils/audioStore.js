/* ============================================================
   展览配乐的音频文件存储（云端优先 · 第一版）
   - 部署版（http/https）：上传到 /api/audio/:key，本体落在服务端
     云端库的 BLOB 列；登录同一账号的任何设备都能取到。
     IndexedDB 退居「本地缓存」，避免每次切展览重复下载几 MB。
   - 云端不可用（离线 file:// 双击版、未登录、网络失败、文件超限）：
     自动降级到 IndexedDB Blob → localStorage dataURL → 内存，
     行为与旧版一致，并在元数据里给出 warning。
   - 档案里只保存 audio 元数据（名称/大小/模式/音量等），音频本体
     不进档案 JSON，避免把整份 archive 撑爆。
   ============================================================ */
import { audioApi } from '@/api'

const DB_NAME = 'object.audio'
const STORE = 'files'
const LS_PREFIX = 'object.audio.'
const MAX_LS = 2.2 * 1024 * 1024
/** 与后端 routes/audio.js 的 MAX_AUDIO 保持一致 */
export const MAX_CLOUD_AUDIO = 3 * 1024 * 1024
const memory = new Map()
let idbBlocked = false

/** 只有真正部署在 http(s) 上才有云端接口可调用 */
const isDeployed = () => {
  try { return /^https?:$/.test(location.protocol) } catch { return false }
}

function openDB() {
  return new Promise((resolve, reject) => {
    if (idbBlocked || typeof indexedDB === 'undefined') return reject(new Error('idb unavailable'))
    let settled = false
    const finish = (fn, val) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      fn(val)
    }
    const timer = setTimeout(() => {
      idbBlocked = true
      finish(reject, new Error('idb timeout'))
    }, 1200)
    try {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
      }
      req.onsuccess = () => finish(resolve, req.result)
      req.onerror = () => { idbBlocked = true; finish(reject, req.error || new Error('idb error')) }
      req.onblocked = () => { idbBlocked = true; finish(reject, new Error('idb blocked')) }
    } catch (e) {
      idbBlocked = true
      finish(reject, e)
    }
  })
}

function readDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error || new Error('read error'))
    r.readAsDataURL(file)
  })
}

/** 写一份本地缓存（云端音频的副本，或离线版的本体） */
async function putLocal(key, blob) {
  const db = await openDB()
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put(blob, key)
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error || new Error('idb put'))
      tx.onabort = () => reject(tx.error || new Error('idb abort'))
    })
  } finally { db.close() }
}

/** 读本地缓存，命中则返回可播放的 objectURL */
async function getLocalUrl(key) {
  try {
    const db = await openDB()
    const blob = await new Promise((resolve, reject) => {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error || new Error('idb get'))
    })
    db.close()
    return blob && URL.createObjectURL ? URL.createObjectURL(blob) : null
  } catch (e) { return null }
}

/** 把云端返回的 dataURL 还原成 Blob，用于回填 IndexedDB 缓存 */
function base64Blob(url) {
  const [head, b64] = String(url).split(',')
  const mime = /^data:([^;]+);base64$/i.exec(head)?.[1] || 'audio/mpeg'
  const bin = atob(b64 || '')
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

const fmtMB = (n) => (n / 1048576).toFixed(1) + ' MB'

/** 存入音频，返回可写进 exhibition.audio 的元数据片段 */
export async function saveAudio(key, file) {
  const base = {
    key,
    kind: 'file',
    name: (file.name || '一段声音').replace(/\.[^.]+$/, ''),
    size: file.size || 0,
    mime: file.type || 'audio/mpeg',
    volume: 0.7,
    loop: true,
    autoplay: true
  }

  // 1) 云端优先：上传成功才算真正跨设备保存
  if (isDeployed() && base.size <= MAX_CLOUD_AUDIO) {
    try {
      const url = await readDataURL(file)
      const data = url.slice(url.indexOf(',') + 1)
      await audioApi.upload(key, { name: base.name, mime: base.mime, size: base.size, data })
      // 本地留一份副本，切展览、弱网时不用反复下载
      try { await putLocal(key, file) } catch (e) { /* 缓存失败不影响云端 */ }
      return { ...base, mode: 'cloud' }
    } catch (e) {
      base.warning = e?.status === 401
        ? '还没登录，这段声音暂时只在这台设备上可用。'
        : '云端没存上，这段声音目前只在这台设备可用；网络恢复后重新上传一次就能同步。'
      // 继续走本地降级，别让用户连试听都用不了
    }
  } else if (isDeployed() && base.size > MAX_CLOUD_AUDIO) {
    base.warning = `这段声音有 ${fmtMB(base.size)}，超过云端 3 MB 上限，只保存在这台设备，换设备听不到。`
  }

  // 2) 本地 IndexedDB：部署版降级 / 离线版主力
  try {
    await putLocal(key, file)
    return { ...base, mode: 'idb' }
  } catch (e) { /* 落到下一级 */ }

  // 3) 离线 file://：小文件转 dataURL 存 localStorage
  if (base.size <= MAX_LS) {
    try {
      const url = await readDataURL(file)
      localStorage.setItem(LS_PREFIX + key, url)
      return { ...base, mode: 'dataurl' }
    } catch (e) { /* 配额或读文件失败，落到内存 */ }
  }

  // 4) 兜底：本次浏览有效（大文件在离线演示里常见）
  if (typeof URL !== 'undefined' && URL.createObjectURL) {
    memory.set(key, URL.createObjectURL(file))
    return { ...base, mode: 'memory', warning: base.warning || '文件较大，离线演示里这段声音只在本次浏览中有效；部署后可保存完整音频。' }
  }
  throw new Error('无法保存音频文件')
}

/** 按元数据取回可播放地址；取不到返回 null */
export async function loadAudio(meta) {
  if (!meta || meta.kind !== 'file' || !meta.key) return null
  // 看别人的公开展时，配乐本体由公开端点内联返回，不能走按会话隔离的 /api/audio
  if (meta.url && /^data:audio\//i.test(meta.url)) return meta.url
  const key = meta.key

  // 云端音频：先读本地缓存，未命中再向云端取并回填缓存
  if (meta.mode === 'cloud') {
    const cached = await getLocalUrl(key)
    if (cached) return cached
    try {
      const r = await audioApi.get(key)
      if (!r?.url) return null
      try {
        const blob = base64Blob(r.url)
        putLocal(key, blob).catch(() => {}) // 不阻塞播放
      } catch (e) { /* 缓存写不进去不影响本次播放 */ }
      return r.url
    } catch (e) { return null }
  }

  // 旧版本地模式，保持兼容
  if (meta.mode === 'dataurl') {
    try { return localStorage.getItem(LS_PREFIX + key) } catch (e) { return null }
  }
  if (meta.mode === 'memory') return memory.get(key) || null
  return getLocalUrl(key)
}

/** 清掉本地副本，并尽力删云端那份（失败不阻塞界面） */
export async function removeAudio(key) {
  if (!key) return
  try { localStorage.removeItem(LS_PREFIX + key) } catch (e) {}
  const old = memory.get(key)
  if (old && typeof URL !== 'undefined' && URL.revokeObjectURL) {
    try { URL.revokeObjectURL(old) } catch (e) {}
  }
  memory.delete(key)
  if (isDeployed()) {
    try { await audioApi.remove(key) } catch (e) { /* 未登录 / 离线时忽略 */ }
  }
  if (idbBlocked) return
  try {
    const db = await openDB()
    await new Promise((resolve) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).delete(key)
      tx.oncomplete = resolve
      tx.onerror = resolve
    })
    db.close()
  } catch (e) {}
}
