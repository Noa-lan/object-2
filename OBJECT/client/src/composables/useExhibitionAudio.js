/* ============================================================
   展厅声音引擎（全局单例）
   每个展览可以配：上传的音频文件 / 内置氛围音 / 完全不配乐
   - 切换展览时淡出淡入，保证「每个展不同音频」的沉浸感
   - 内置氛围音用 Web Audio 实时合成，无需任何音频资源，离线可用
   ============================================================ */
import { reactive } from 'vue'
import { loadAudio } from '@/utils/audioStore'

export const AMBIENT_PRESETS = [
  { id: 'rain', name: '窗外的雨', hint: '细密雨声 · 适合旧照片', color: '#8fb0e0' },
  { id: 'vinyl', name: '唱片底噪', hint: '轻微噼啪 · 老唱片', color: '#d2ae82' },
  { id: 'wind', name: '穿过树林的风', hint: '缓慢起落 · 自然', color: '#9fc7a6' },
  { id: 'sea', name: '远处的海', hint: '一层一层 · 宽阔', color: '#7fb6c9' },
  { id: 'room', name: '空房间的低频', hint: '极简 · 安静', color: '#b6a9d8' },
  { id: 'night', name: '夜里的虫鸣', hint: '细碎高频 · 夏夜', color: '#c9b0e8' }
]
export const presetById = (id) => AMBIENT_PRESETS.find(p => p.id === id) || AMBIENT_PRESETS[0]

const CFG = {
  rain:  { noise: 'white', filter: 'lowpass', freq: 2400, gain: 0.30, pulse: 0.010 },
  vinyl: { noise: 'brown', filter: 'lowpass', freq: 4200, gain: 0.16, pulse: 0.006 },
  wind:  { noise: 'brown', filter: 'bandpass', freq: 380, gain: 0.42, pulse: 0 },
  sea:   { noise: 'brown', filter: 'lowpass', freq: 700, gain: 0.46, pulse: 0 },
  room:  { noise: 'brown', filter: 'lowpass', freq: 180, gain: 0.30, pulse: 0 },
  night: { noise: 'white', filter: 'bandpass', freq: 4200, gain: 0.20, pulse: 0.014 }
}

const state = reactive({
  kind: 'none',           // none | ambient | file
  label: '安静的展厅',
  sub: '这场展览没有配乐',
  volume: 0.7,
  loop: true,
  muted: false,
  playing: false,
  needGesture: false,
  error: '',
  warning: '',
  preset: 'rain',
  key: '',
  mode: ''
})

let el = null
let ambient = null          // { ctx, src, gain, filter }
let fadeTimer = null
let currentToken = ''
let currentMeta = null
let userActivated = false

function ensureEl() {
  if (el) return el
  el = new Audio()
  el.preload = 'auto'
  el.addEventListener('ended', () => { if (!el.loop) state.playing = false })
  el.addEventListener('error', () => {
    state.error = '这段声音没能播放，重新上传一次就好'
    state.playing = false
  })
  return el
}

function clearFade() { if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = null } }

function fadeEl(to, ms = 420) {
  if (!el) return
  clearFade()
  const from = el.volume
  const steps = Math.max(1, Math.round(ms / 30))
  let i = 0
  fadeTimer = setInterval(() => {
    i++
    el.volume = Math.max(0, Math.min(1, from + (to - from) * (i / steps)))
    if (i >= steps) clearFade()
  }, 30)
}

function stopCurrent() {
  clearFade()
  if (el) {
    try { el.pause(); el.volume = 0 } catch (e) {}
  }
  if (ambient) {
    const a = ambient
    ambient = null
    try {
      a.gain.gain.setTargetAtTime(0, a.ctx.currentTime, 0.08)
      setTimeout(() => {
        try { a.src.stop() } catch (e) {}
        try { a.ctx.close() } catch (e) {}
      }, 420)
    } catch (e) {}
  }
  state.playing = false
  state.needGesture = false
}

function buildNoise(ctx, cfg) {
  const dur = 5
  const len = Math.floor(ctx.sampleRate * dur)
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  let brown = 0
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1
    brown = (brown + 0.02 * w) / 1.02
    let v = cfg.noise === 'brown' ? brown * 3.2 : w * 0.55
    if (cfg.pulse && Math.random() < cfg.pulse) v += (Math.random() * 2 - 1) * 0.85
    d[i] = Math.max(-1, Math.min(1, v))
  }
  // 首尾交叉淡化，循环时没有爆音
  const edge = Math.floor(ctx.sampleRate * 0.08)
  for (let i = 0; i < edge; i++) {
    const k = i / edge
    d[i] *= k
    d[len - 1 - i] *= k
  }
  return buf
}

function startAmbient(presetId) {
  const Ctx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
  if (!Ctx) { state.needGesture = true; return }
  const cfg = CFG[presetId] || CFG.rain
  try {
    const ctx = new Ctx()
    const src = ctx.createBufferSource()
    src.buffer = buildNoise(ctx, cfg)
    src.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = cfg.filter
    filter.frequency.value = cfg.freq
    filter.Q.value = 0.7
    const gain = ctx.createGain()
    gain.gain.value = 0
    src.connect(filter); filter.connect(gain); gain.connect(ctx.destination)
    src.start()
    ambient = { ctx, src, gain, filter }
    applyGain(cfg.gain * state.volume * 1.6, 0.9)
    Promise.resolve(ctx.resume?.()).catch(() => {})
    state.playing = true
  } catch (e) {
    ambient = null
    state.needGesture = true
  }
}

function applyGain(target, ramp = 0.12) {
  if (ambient) {
    try { ambient.gain.gain.setTargetAtTime(target, ambient.ctx.currentTime, ramp) } catch (e) {}
  }
  if (el) el.volume = Math.max(0, Math.min(1, target))
}

function gainTarget() {
  if (state.kind === 'ambient') {
    const cfg = CFG[state.preset] || CFG.rain
    return cfg.gain * state.volume * 1.6
  }
  return state.muted ? 0 : state.volume
}

async function playFile(meta) {
  const src = await loadAudio(meta)
  if (!src) {
    state.error = '这段声音没有找到，重新上传一次就好'
    state.playing = false
    state.needGesture = false
    return
  }
  const a = ensureEl()
  try {
    a.src = src
    a.loop = meta.loop !== false
    a.volume = 0
    await a.play()
    state.playing = true
    state.needGesture = false
    fadeEl(state.muted ? 0 : state.volume, 700)
  } catch (e) {
    state.playing = false
    state.needGesture = true
  }
}

function applyMeta(a) {
  state.error = ''
  state.warning = a?.warning || ''
  state.volume = typeof a?.volume === 'number' ? a.volume : 0.7
  state.loop = a?.loop !== false
  state.preset = a?.preset || 'rain'
  if (!a || a.kind === 'none') {
    state.kind = 'none'; state.label = '安静的展厅'; state.sub = '这场展览没有配乐'
  } else if (a.kind === 'ambient') {
    const p = presetById(a.preset)
    state.kind = 'ambient'; state.label = a.name || p.name; state.sub = '内置氛围音 · ' + p.hint
  } else {
    state.kind = 'file'; state.label = a.name || '一段声音'
    const size = a.size ? (a.size / 1048576).toFixed(1) + ' MB · ' : ''
    state.sub = a.mode === 'memory' ? '本次浏览有效'
      : a.mode === 'cloud' ? size + '云端音频 · 所有设备可用'
      : (size ? size + '你的音频' : '你的音频')
  }
}

/** 绑定当前展览；同一展览重复调用不会打断播放 */
function bind(exhibition) {
  const id = exhibition?.id || ''
  const a = exhibition?.audio || null
  const sig = a ? [a.kind, a.key || '', a.preset || '', a.volume, a.loop, a.autoplay, a.url ? 'url' : ''].join('|') : ''
  const token = id + '|' + sig
  if (token === currentToken) return
  currentToken = token
  stopCurrent()
  currentMeta = a
  state.key = a?.key || ''
  state.mode = a?.mode || ''
  applyMeta(a)
  if (!a || a.kind === 'none') return
  const shouldStart = a.autoplay !== false || userActivated
  if (!shouldStart) { state.needGesture = true; return }
  if (a.kind === 'ambient') startAmbient(a.preset || 'rain')
  else if (a.kind === 'file') playFile(a)
}

/** 用户手动点播放（满足浏览器自动播放策略） */
function toggle() {
  userActivated = true
  if (state.playing) {
    stopCurrent()
    return
  }
  if (state.kind === 'none') return
  state.needGesture = false
  if (state.kind === 'ambient') startAmbient(state.preset)
  else if (state.kind === 'file' && currentMeta) playFile(currentMeta)
}

function setVolume(v) {
  state.volume = Math.max(0, Math.min(1, Number(v) || 0))
  if (state.playing) applyGain(gainTarget(), 0.08)
}

function stop() {
  currentToken = ''
  currentMeta = null
  stopCurrent()
  applyMeta(null)
}

export function useExhibitionAudio() {
  return { state, AMBIENT_PRESETS, presetById, bind, toggle, setVolume, stop }
}
