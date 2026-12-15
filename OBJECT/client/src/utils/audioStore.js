/* ============================================================
   展览配乐的音频文件存储
   - 部署版（http/https）：优先 IndexedDB 存 Blob，大小不限
   - 离线双击版（file://）：IndexedDB 的 opaque origin 不可用，
     降级到 localStorage dataURL（限 2.2MB 二进制），再降级到内存
   档案里只保存 audio 元数据（名称/大小/模式/音量等），音频本体不进档案 JSON，
   避免把整份 archive 撑爆。
   ============================================================ */
const DB_NAME = 'object.audio'
const STORE = 'files'
const LS_PREFIX = 'object.audio.'
const MAX_LS = 2.2 * 1024 * 1024
const memory = new Map()
let idbBlocked = false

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
  // 1) IndexedDB：部署版走这里
  try {
    const db = await openDB()
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put(file, key)
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error || new Error('idb put'))
      tx.onabort = () => reject(tx.error || new Error('idb abort'))
    })
    db.close()
    return { ...base, mode: 'idb' }
  } catch (e) { /* 落到下一级 */ }

  // 2) 离线 file://：小文件转 dataURL 存 localStorage
  if (base.size <= MAX_LS) {
    try {
      const url = await readDataURL(file)
      localStorage.setItem(LS_PREFIX + key, url)
      return { ...base, mode: 'dataurl' }
    } catch (e) { /* 配额或读文件失败，落到内存 */ }
  }

  // 3) 兜底：本次浏览有效（大文件在离线演示里常见）
  if (typeof URL !== 'undefined' && URL.createObjectURL) {
    memory.set(key, URL.createObjectURL(file))
    return { ...base, mode: 'memory', warning: '文件较大，离线演示里这段声音只在本次浏览中有效；部署后可保存完整音频。' }
  }
  throw new Error('无法保存音频文件')
}

/** 按元数据取回可播放地址；取不到返回 null */
export async function loadAudio(meta) {
  if (!meta || meta.kind !== 'file' || !meta.key) return null
  const key = meta.key
  if (meta.mode === 'dataurl') {
    try { return localStorage.getItem(LS_PREFIX + key) } catch (e) { return null }
  }
  if (meta.mode === 'memory') return memory.get(key) || null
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

export async function removeAudio(key) {
  if (!key) return
  try { localStorage.removeItem(LS_PREFIX + key) } catch (e) {}
  const old = memory.get(key)
  if (old && typeof URL !== 'undefined' && URL.revokeObjectURL) {
    try { URL.revokeObjectURL(old) } catch (e) {}
  }
  memory.delete(key)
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
