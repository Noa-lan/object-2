<script setup>
/* ============================================================
   LetterRain — 留白的环境粒子层
   落下的不是雨，是零碎的英文字母：5x7 点阵字模 + canvas 多粒子。
   canvas 永远在内容层之下，且中央阅读列透明度衰减，
   因此不会遮掩评论文字；pointer-events:none 不影响任何交互。
   ============================================================ */
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useArchiveStore } from '@/stores/archive'

const archive = useArchiveStore()
const canvas = ref(null)

/* 5x7 点阵字模：每个字母 7 行 x 5 列 */
const FONT = {
  A: '01110 10001 10001 11111 10001 10001 10001',
  B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01111 10000 10000 10000 10000 10000 01111',
  D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111',
  F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01111 10000 10000 10111 10001 10001 01111',
  H: '10001 10001 10001 11111 10001 10001 10001',
  I: '11111 00100 00100 00100 00100 00100 11111',
  J: '00111 00010 00010 00010 10010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001',
  L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001',
  N: '10001 11001 10101 10011 10001 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101',
  R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110',
  T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 10101 01010',
  X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100',
  Z: '11111 00001 00010 00100 01000 10000 11111'
}
const GLYPHS = Object.fromEntries(Object.entries(FONT).map(([k, v]) => [k, v.split(' ')]))
const LETTERS = Object.keys(GLYPHS)
/* 夜间落字统一为紫色：单一色相，靠透明度与位置自然产生层次。
   白天仍只用原来的像素蓝，颜色与透明度分支互不影响。 */
const NIGHT_TINT = '190,150,255'

let ctx = null
let raf = 0
let w = 0, h = 0, dpr = 1
let particles = []
let last = 0
let reduced = false

function spawn(p, initial) {
  p.ch = LETTERS[(Math.random() * LETTERS.length) | 0]
  p.x = Math.random() * w
  p.y = initial ? Math.random() * (h + 80) - 40 : -30 - Math.random() * h * 0.45
  p.px = 1.1 + Math.random() * 1.7          // 单个像素块边长
  p.speed = 0.18 + Math.random() * 0.62     // 缓慢下落
  p.alpha = 0.05 + Math.random() * 0.085    // 始终很淡
  p.phase = Math.random() * Math.PI * 2
  p.sway = 0.2 + Math.random() * 0.6
  return p
}

function resize() {
  if (!canvas.value) return
  dpr = Math.min(2, window.devicePixelRatio || 1)
  w = window.innerWidth
  h = window.innerHeight
  canvas.value.width = Math.round(w * dpr)
  canvas.value.height = Math.round(h * dpr)
  ctx = canvas.value.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const count = Math.max(42, Math.min(112, Math.round(w * h / 15000)))
  particles = Array.from({ length: count }, () => spawn({}, true))
}

function draw(ts) {
  if (!ctx) return
  const dt = last ? Math.min(2.5, (ts - last) / 16.67) : 1
  last = ts
  ctx.clearRect(0, 0, w, h)
  const night = archive.theme === 'night'
  const centerHalf = Math.min(390, w * 0.43)

  for (const p of particles) {
    p.y += p.speed * dt
    p.phase += 0.011 * dt
    const x = p.x + Math.sin(p.phase) * p.sway * 6
    if (p.y > h + 40) spawn(p, false)

    // 中央阅读列平滑衰减：越靠中间越淡，不干扰评论阅读
    const t = Math.min(1, Math.abs(x - w / 2) / centerHalf)
    let a = p.alpha * (0.26 + 0.74 * t * t)
    // 夜间整体提亮并加发光，白天保持原来的低透明度像素蓝
    if (night) a = Math.min(0.6, a * 3.2)
    const rgb = night ? NIGHT_TINT : '47,79,232'

    ctx.fillStyle = `rgba(${rgb},${a.toFixed(3)})`
    if (night) { ctx.shadowColor = `rgba(${rgb},0.55)`; ctx.shadowBlur = 7 }
    const rows = GLYPHS[p.ch]
    const px = Math.ceil(p.px)
    const bx = Math.round(x), by = Math.round(p.y)
    ctx.beginPath()
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (rows[r][c] === '1') ctx.rect(bx + c * p.px, by + r * p.px, px, px)
      }
    }
    ctx.fill()
    if (night) { ctx.shadowBlur = 0; ctx.shadowColor = 'transparent' }
  }
  if (!reduced && !document.hidden) raf = requestAnimationFrame(draw)
}

function onVisibility() {
  if (document.hidden) { cancelAnimationFrame(raf); raf = 0 }
  else if (!reduced && !raf) { last = 0; raf = requestAnimationFrame(draw) }
}

onMounted(() => {
  reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  resize()
  window.addEventListener('resize', resize)
  document.addEventListener('visibilitychange', onVisibility)
  if (reduced) draw(0)                  // 静态一帧，不做持续动画
  else raf = requestAnimationFrame(draw)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  window.removeEventListener('resize', resize)
  document.removeEventListener('visibilitychange', onVisibility)
})
</script>

<template>
  <canvas ref="canvas" class="letter-rain" aria-hidden="true"></canvas>
</template>

<style scoped>
.letter-rain {
  position: fixed; inset: 0; z-index: 1;
  width: 100%; height: 100%;
  pointer-events: none;
}
</style>
