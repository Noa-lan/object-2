<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { ArrowRight, Sparkles } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'

const emit = defineEmits(['enter'])
const store = useArchiveStore()

const root = ref(null)
const canvas = ref(null)
const px = ref(0)
const py = ref(0)
const charge = ref(0)
const pressed = ref(false)
const leaving = ref(false)
const btnShift = ref({ x: 0, y: 0 })
const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const roomCount = computed(() => String(store.stats.exhibitions).padStart(2, '0'))
const stageStyle = computed(() => ({
  '--gx': px.value,
  '--gy': py.value,
  transform: `rotateX(${-py.value * 4.5}deg) rotateY(${px.value * 6}deg)`
}))
const spotStyle = computed(() => ({
  left: `${50 + px.value * 26}%`,
  top: `${50 + py.value * 22}%`
}))
const ringStyle = computed(() => ({ strokeDashoffset: 264 - 264 * charge.value }))
const btnStyle = computed(() => ({
  transform: `translate(${btnShift.value.x}px, ${btnShift.value.y}px) scale(${1 + charge.value * 0.06})`
}))

function onMove(e) {
  const w = window.innerWidth, h = window.innerHeight
  px.value = (e.clientX / w) * 2 - 1
  py.value = (e.clientY / h) * 2 - 1
}
function onBtnMove(e) {
  const r = e.currentTarget.getBoundingClientRect()
  btnShift.value = {
    x: (e.clientX - r.left - r.width / 2) * 0.22,
    y: (e.clientY - r.top - r.height / 2) * 0.22
  }
}
function onBtnLeave() { btnShift.value = { x: 0, y: 0 } }

let chargeTimer = 0
function onBtnDown() {
  if (leaving.value) return
  pressed.value = true
  const t0 = performance.now()
  const step = () => {
    if (leaving.value) return
    const k = Math.min(1, (performance.now() - t0) / (reduce ? 60 : 760))
    charge.value = k
    if (k < 1) chargeTimer = window.setTimeout(step, 16)
    else enter()
  }
  step()
}
function onBtnUp() {
  pressed.value = false
  clearTimeout(chargeTimer)
  if (charge.value > 0.14 && charge.value < 1) enter()
}
function onBtnClick() { enter() }

function enter() {
  if (leaving.value) return
  leaving.value = true
  clearTimeout(chargeTimer)
  burst()
  window.setTimeout(() => emit('enter'), reduce ? 120 : 880)
}

/* 进入瞬间的尘埃冲量：让粒子向中心聚拢再炸开 */
let particles = []
let raf = 0
let cw = 0, ch = 0
function initCanvas() {
  const c = canvas.value
  if (!c) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  cw = window.innerWidth; ch = window.innerHeight
  c.width = cw * dpr; c.height = ch * dpr
  c.style.width = cw + 'px'; c.style.height = ch + 'px'
  const ctx = c.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const n = reduce ? 0 : Math.min(110, Math.round(cw * ch / 16000))
  particles = Array.from({ length: n }, () => ({
    x: Math.random() * cw, y: Math.random() * ch,
    z: 0.3 + Math.random() * 1.2,
    vx: (Math.random() - 0.5) * 0.22, vy: -0.12 - Math.random() * 0.3,
    r: 0.6 + Math.random() * 1.7, a: 0.18 + Math.random() * 0.5,
    ph: Math.random() * Math.PI * 2
  }))
  const night = document.documentElement.getAttribute('data-theme') === 'night'
  const rgb = night ? '190,150,255' : '120,150,255'
  let t = 0
  const draw = () => {
    ctx.clearRect(0, 0, cw, ch)
    t += 0.016
    for (const p of particles) {
      p.x += p.vx * p.z + px.value * 0.35 * p.z
      p.y += p.vy * p.z
      if (p.y < -10) { p.y = ch + 10; p.x = Math.random() * cw }
      if (p.x < -10) p.x = cw + 10
      if (p.x > cw + 10) p.x = -10
      const tw = 0.6 + 0.4 * Math.sin(t * 1.7 + p.ph)
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r * p.z, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(${rgb},${p.a * tw})`
      ctx.fill()
    }
    raf = requestAnimationFrame(draw)
  }
  draw()
}
function burst() {
  const cx = window.innerWidth / 2, cy = window.innerHeight / 2
  for (const p of particles) {
    const dx = p.x - cx, dy = p.y - cy
    const d = Math.max(40, Math.hypot(dx, dy))
    p.vx += (dx / d) * 7
    p.vy += (dy / d) * 7
  }
}
function onResize() { initCanvas() }

let keyHandler
let prevOverflow = ''
onMounted(() => {
  prevOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  initCanvas()
  window.addEventListener('resize', onResize)
  keyHandler = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enter() } }
  window.addEventListener('keydown', keyHandler)
})
onBeforeUnmount(() => {
  document.body.style.overflow = prevOverflow
  cancelAnimationFrame(raf)
  clearTimeout(chargeTimer)
  window.removeEventListener('resize', onResize)
  window.removeEventListener('keydown', keyHandler)
})
</script>

<template>
  <Teleport to="body">
    <div ref="root" class="gate-root" :class="{ leaving }" @pointermove="onMove">
      <canvas ref="canvas" class="gate-dust"></canvas>
      <div class="gate-grain"></div>
      <div class="gate-spot" :style="spotStyle"></div>
      <div class="gate-wordmark">OBJECT<span>.</span></div>
      <div class="gate-index">展览 <span class="divider-dot">/</span> ENTRANCE <span class="divider-dot">·</span> {{ roomCount }} ROOMS</div>

      <!-- 3D 纵深展厅：多层画框随鼠标摆动 -->
      <div class="gate-stage" :style="stageStyle">
        <div class="corridor">
          <div v-for="n in 6" :key="n" class="frame" :style="{ '--i': n - 1 }">
            <span class="frame-inner"></span>
          </div>
          <div class="frame-art"><img src="/images/e01-museum.jpg" alt="" @error="($event.target.style.display = 'none')" /></div>
        </div>
        <span class="gate-outline">EXHIBITION</span>
        <span class="gate-ghost">01</span>
      </div>

      <!-- 中央内容与进入按钮 -->
      <div class="gate-content">
        <span class="gate-eyebrow">A ROOM OF YOUR OWN <span class="divider-dot">/</span> 招牌功能</span>
        <h1 class="gate-title">走进一间<br /><em>自己的展厅</em><span class="dot">.</span></h1>
        <p class="gate-sub">挑一组物件，定好顺序，再给它一个标题、一张封面和一种语气。</p>
        <p class="gate-hand">同一个故事，可以有两种讲法。</p>

        <div class="gate-action">
          <button class="gate-btn" :class="{ pressed, charged: charge > 0.02 }" :style="btnStyle"
            @pointermove="onBtnMove" @pointerleave="onBtnLeave"
            @pointerdown="onBtnDown" @pointerup="onBtnUp" @click="onBtnClick">
            <svg class="charge-ring" viewBox="0 0 100 100" aria-hidden="true">
              <circle class="ring-bg" cx="50" cy="50" r="42" />
              <circle class="ring-fg" cx="50" cy="50" r="42" :style="ringStyle" />
            </svg>
            <span class="btn-core"><Sparkles :size="16" :stroke-width="1.5" /></span>
            <span class="btn-label">推门进入</span>
            <ArrowRight :size="16" :stroke-width="1.8" class="btn-arrow" />
            <span class="btn-ripple"></span>
          </button>
          <span class="gate-hint">按住蓄力 <span class="divider-dot">·</span> 或点击 / 回车进入</span>
        </div>

        <div class="gate-glyphs" aria-hidden="true">
          <span class="g1">O</span><span class="g2">展</span><span class="g3">02</span><span class="g4">览</span>
        </div>
      </div>

      <div class="gate-footer"><span>MOVE YOUR CURSOR TO LOOK AROUND</span><span>ESC 无效 · 这里是入口</span></div>
      <div class="gate-blast"></div>
    </div>
  </Teleport>
</template>

<style scoped>
.gate-root {
  position: fixed; inset: 0; z-index: 6500; overflow: hidden;
  background: radial-gradient(ellipse at 50% 44%, #1b2447 0%, #0c1128 48%, #05070f 100%);
  color: #f2f4ff; isolation: isolate;
  clip-path: circle(150vmax at 50% 50%);
  transition: clip-path 860ms cubic-bezier(.66,0,.2,1), transform 860ms cubic-bezier(.66,0,.2,1), opacity 860ms ease;
}
.gate-root.leaving { clip-path: circle(0 at 50% 50%); transform: scale(1.08); opacity: .35; }
.gate-dust { position: absolute; inset: 0; z-index: 2; pointer-events: none; }
.gate-grain {
  position: absolute; inset: 0; z-index: 3; pointer-events: none; opacity: .22;
  background-image: radial-gradient(rgba(255,255,255,.35) .5px, transparent .5px);
  background-size: 4px 4px; mix-blend-mode: overlay;
}
.gate-spot {
  position: absolute; z-index: 1; width: 720px; height: 720px; transform: translate(-50%, -50%);
  background: radial-gradient(circle, rgba(120,150,255,.20), rgba(150,120,255,.07) 42%, transparent 68%);
  pointer-events: none; transition: left 420ms var(--ease-out), top 420ms var(--ease-out);
}
.gate-wordmark { position: absolute; left: 42px; top: 34px; z-index: 6; font-size: 13px; font-weight: 600; letter-spacing: .22em; }
.gate-wordmark span { color: #6c8bff; }
.gate-index { position: absolute; right: 42px; top: 36px; z-index: 6; font-family: var(--font-poster); font-size: 10px; letter-spacing: .16em; color: rgba(226,232,255,.62); }
.gate-footer {
  position: absolute; left: 42px; right: 42px; bottom: 30px; z-index: 6;
  display: flex; justify-content: space-between; font-size: 9px; letter-spacing: .2em;
  color: rgba(226,232,255,.4); font-family: var(--font-outline);
}

/* ---------- 3D 纵深展厅 ---------- */
.gate-stage {
  position: absolute; inset: 0; z-index: 1; perspective: 900px;
  transform-style: preserve-3d; pointer-events: none;
  transition: transform 700ms var(--ease-out);
}
.gate-root.leaving .gate-stage { transform: scale(2.5) rotateY(0deg); filter: blur(12px); opacity: 0; transition: transform 860ms cubic-bezier(.66,0,.2,1), filter 700ms ease, opacity 700ms ease; }
.corridor { position: absolute; left: 50%; top: 50%; transform-style: preserve-3d; transform: translate(-50%, -50%); }
.frame {
  position: absolute; left: 50%; top: 50%; width: 620px; height: 420px;
  margin: -210px 0 0 -310px; transform-style: preserve-3d;
  border: 1px solid rgba(150,175,255,.16);
  box-shadow: 0 0 60px rgba(90,120,255,.06), inset 0 0 80px rgba(90,120,255,.05);
  transform: translateZ(calc(var(--i) * -240px)) scale(calc(1 + var(--i) * 0.012));
}
.frame-inner { position: absolute; inset: 22px; border: 1px solid rgba(150,175,255,.08); }
.frame-art {
  position: absolute; left: 50%; top: 50%; width: 300px; height: 210px;
  margin: -105px 0 0 -150px; transform: translateZ(-1400px);
  box-shadow: 0 0 90px rgba(120,150,255,.35); overflow: hidden;
  border: 6px solid rgba(230,236,255,.1);
}
.frame-art img { width: 100%; height: 100%; object-fit: cover; opacity: .24; filter: grayscale(.55) blur(1.5px); }
.gate-outline {
  position: absolute; left: 50%; top: 46%; transform: translate(-50%, -50%) translateZ(-600px);
  font-family: var(--font-outline); font-size: clamp(120px, 22vw, 340px); line-height: 1;
  letter-spacing: -.02em; white-space: nowrap; color: rgba(130,160,255,.075);
  animation: outline-drift 22s linear infinite alternate;
}
@keyframes outline-drift { from { transform: translate(-54%, -50%) translateZ(-600px); } to { transform: translate(-46%, -50%) translateZ(-600px); } }
.gate-ghost {
  position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%) translateZ(-900px);
  font-family: var(--font-poster); font-size: 420px; color: rgba(150,175,255,.035);
}

/* ---------- 中央内容 ---------- */
.gate-content {
  position: absolute; inset: 0; z-index: 5; display: flex; flex-direction: column;
  align-items: center; justify-content: center; text-align: center; padding: 0 24px;
  pointer-events: none; transition: opacity 520ms ease, transform 700ms cubic-bezier(.66,0,.2,1);
}
.gate-root.leaving .gate-content { opacity: 0; transform: scale(1.5); }
.gate-eyebrow { font-family: var(--font-poster); font-size: 10px; letter-spacing: .26em; color: rgba(200,214,255,.6); }
.gate-title {
  font-family: var(--font-brush); font-weight: 400; font-size: clamp(46px, 7vw, 104px);
  line-height: 1.16; margin: 22px 0 10px; letter-spacing: .02em;
  text-shadow: 0 8px 60px rgba(120,150,255,.28);
}
.gate-title em { font-family: var(--font-hand); font-style: normal; color: #93aaff; }
.gate-title .dot { font-family: var(--font-poster); color: #6c8bff; }
.gate-sub { font-size: 12.5px; letter-spacing: .06em; color: rgba(226,232,255,.66); line-height: 1.9; }
.gate-hand { font-family: var(--font-hand); font-size: 18px; color: rgba(200,214,255,.78); margin-top: 6px; }
.gate-action { display: flex; flex-direction: column; align-items: center; gap: 18px; margin-top: 44px; pointer-events: auto; }

.gate-btn {
  position: relative; width: 196px; height: 196px; border-radius: 50%;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;
  background: radial-gradient(circle at 38% 32%, rgba(120,150,255,.22), rgba(30,42,92,.5) 62%, rgba(12,18,44,.8));
  border: 1px solid rgba(160,185,255,.34); color: #f2f4ff; cursor: pointer;
  box-shadow: 0 0 0 10px rgba(120,150,255,.05), 0 0 70px rgba(110,140,255,.28), inset 0 0 40px rgba(120,150,255,.14);
  transition: box-shadow 420ms var(--ease), border-color 320ms var(--ease), transform 260ms var(--ease-out);
  -webkit-tap-highlight-color: transparent;
}
.gate-btn:hover, .gate-btn.charged {
  border-color: rgba(190,205,255,.8);
  box-shadow: 0 0 0 20px rgba(120,150,255,.07), 0 0 110px rgba(130,160,255,.5), inset 0 0 50px rgba(140,170,255,.25);
}
.gate-btn.pressed { box-shadow: 0 0 0 34px rgba(120,150,255,.1), 0 0 150px rgba(140,170,255,.6), inset 0 0 60px rgba(150,180,255,.3); }
.charge-ring { position: absolute; inset: -8px; width: calc(100% + 16px); height: calc(100% + 16px); transform: rotate(-90deg); pointer-events: none; }
.charge-ring circle { fill: none; stroke-width: 1.2; }
.ring-bg { stroke: rgba(160,185,255,.14); }
.ring-fg { stroke: #9db4ff; stroke-dasharray: 264; stroke-linecap: round; transition: stroke-dashoffset 60ms linear; filter: drop-shadow(0 0 6px rgba(150,180,255,.9)); }
.btn-core { color: #b9c8ff; display: grid; place-items: center; transition: transform 420ms var(--ease-out); }
.gate-btn:hover .btn-core { transform: rotate(90deg) scale(1.2); }
.btn-label { font-family: var(--font-brush); font-size: 24px; letter-spacing: .06em; }
.btn-arrow { color: #9db4ff; transition: transform 320ms var(--ease-out); }
.gate-btn:hover .btn-arrow { transform: translateX(6px); }
.btn-ripple {
  position: absolute; inset: 0; border-radius: 50%; border: 1px solid rgba(180,200,255,.5);
  opacity: 0; pointer-events: none; animation: btn-pulse 2.8s ease-out infinite;
}
@keyframes btn-pulse { 0% { transform: scale(1); opacity: .55; } 100% { transform: scale(1.9); opacity: 0; } }
.gate-hint { font-family: var(--font-hand); font-size: 14px; letter-spacing: .08em; color: rgba(200,214,255,.55); }
.gate-glyphs { position: absolute; inset: 0; pointer-events: none; }
.gate-glyphs span { position: absolute; color: rgba(160,185,255,.16); animation: glyph-float 9s ease-in-out infinite alternate; }
.gate-glyphs .g1 { left: 16%; top: 24%; font-family: var(--font-outline); font-size: 62px; }
.gate-glyphs .g2 { right: 17%; top: 30%; font-family: var(--font-brush); font-size: 44px; animation-delay: -2s; }
.gate-glyphs .g3 { left: 20%; bottom: 20%; font-family: var(--font-poster); font-size: 38px; animation-delay: -4s; }
.gate-glyphs .g4 { right: 20%; bottom: 24%; font-family: var(--font-hand); font-size: 50px; animation-delay: -6s; }
@keyframes glyph-float { from { transform: translate(-10px, 8px) rotate(-6deg); } to { transform: translate(12px, -12px) rotate(7deg); } }

.gate-blast {
  position: absolute; left: 50%; top: 50%; z-index: 8; width: 90px; height: 90px;
  margin: -45px 0 0 -45px; border-radius: 50%; pointer-events: none; opacity: 0;
  background: radial-gradient(circle, #fff, rgba(170,195,255,.9) 32%, transparent 72%);
}
.gate-root.leaving .gate-blast { animation: blast 860ms cubic-bezier(.16,.86,.24,1) forwards; }
@keyframes blast { 0% { transform: scale(.4); opacity: 0; } 22% { transform: scale(3); opacity: 1; } 100% { transform: scale(26); opacity: 0; } }

@media (max-width: 720px) {
  .gate-wordmark { left: 20px; top: 22px; }
  .gate-index { right: 20px; top: 24px; font-size: 8px; }
  .gate-footer { left: 20px; right: 20px; bottom: 20px; font-size: 8px; }
  .gate-footer span:last-child { display: none; }
  .gate-title { font-size: clamp(38px, 11vw, 62px); }
  .gate-sub { font-size: 11px; max-width: 300px; }
  .gate-btn { width: 146px; height: 146px; }
  .btn-label { font-size: 19px; }
  .frame { width: 420px; height: 320px; margin: -160px 0 0 -210px; }
  .gate-glyphs { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .gate-outline, .gate-glyphs span, .btn-ripple { animation: none; }
  .gate-root, .gate-stage, .gate-content { transition-duration: 120ms; }
}
</style>
