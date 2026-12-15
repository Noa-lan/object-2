<script setup>
/* ============================================================
   MemoryBlindBox — 随机盲盒回忆
   撕拉盒：横向撕拉带 + 金色拉环；可拖拽撕开 → 光柱 → 彩带 → 回忆卡片 3D 翻转揭示。
   从已有记忆中随机抽取，连续两次不重复。
   ============================================================ */
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { Sparkles, X, RotateCw, ArrowUpRight, Gift } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'

const store = useArchiveStore()
const router = useRouter()
const count = computed(() => store.memories.length)

const open = ref(false)          // 全屏开箱层是否存在
const active = ref(false)        // 触发进入动画
const phase = ref('idle')        // idle | shaking | opening | revealed | closing
const current = ref(null)
const lastId = ref(null)
const drawCount = ref(0)
const tilt = ref({ x: 0, y: 0 })
const pageBoxEl = ref(null)
const canvasEl = ref(null)
let ctx = null, raf = 0, confetti = [], ink = '47,79,232', ink2 = '107,124,240', reduce = false
const timers = []

/* ---------- 撕拉进度 ---------- */
const tear = ref(0)              // 页面内盒子 0..1
const sparking = ref(false)
let dragging = false, dragStartX = 0, dragBase = 0, tearTimer = 0, playToken = 0

function later(fn, ms) { const t = setTimeout(fn, ms); timers.push(t); return t }
function clearTimers() { while (timers.length) clearTimeout(timers.pop()) }

function hexToRgb(hex) {
  const h = (hex || '').trim().replace('#', '')
  if (h.length === 3) return [0, 1, 2].map(i => parseInt(h[i] + h[i], 16)).join(',')
  if (h.length >= 6) return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)).join(',')
  return '47,79,232'
}

/* ---------- 彩带纸屑：带重力、旋转与景深 ---------- */
function resizeCanvas() {
  if (!canvasEl.value) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = window.innerWidth, h = window.innerHeight
  canvasEl.value.width = Math.round(w * dpr)
  canvasEl.value.height = Math.round(h * dpr)
  canvasEl.value.style.width = w + 'px'
  canvasEl.value.style.height = h + 'px'
  ctx = canvasEl.value.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
}
function burst() {
  if (!ctx || reduce) return
  const cx = window.innerWidth / 2
  const cy = window.innerHeight / 2 + 40
  for (let i = 0; i < 150; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.5
    const sp = 5 + Math.random() * 12
    confetti.push({
      x: cx + (Math.random() - 0.5) * 90,
      y: cy + (Math.random() - 0.5) * 30,
      vx: Math.cos(a) * sp * (0.6 + Math.random() * 0.8),
      vy: Math.sin(a) * sp,
      w: 3 + Math.random() * 6, h: 5 + Math.random() * 9,
      rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 0.32,
      z: 0.5 + Math.random() * 0.8,
      c: [ink, ink2, '255,180,120', '255,255,255'][Math.floor(Math.random() * 4)],
      life: 1
    })
  }
}
function frame() {
  if (!ctx) return
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
  confetti = confetti.filter(p => p.life > 0 && p.y < window.innerHeight + 60)
  for (const p of confetti) {
    p.x += p.vx; p.y += p.vy
    p.vy += 0.24 * p.z; p.vx *= 0.992
    p.rot += p.vr; p.life -= 0.0055
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(p.rot)
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life))
    ctx.fillStyle = `rgba(${p.c},1)`
    ctx.fillRect(-p.w * p.z / 2, -p.h * p.z / 2, p.w * p.z, p.h * p.z)
    ctx.restore()
  }
  raf = requestAnimationFrame(frame)
}

/* ---------- 抽取逻辑 ---------- */
function pick() {
  const list = store.memories
  if (!list.length) return null
  let pool = list.filter(m => m.id !== lastId.value)
  if (!pool.length) pool = list
  const m = pool[Math.floor(Math.random() * pool.length)]
  lastId.value = m.id
  drawCount.value += 1
  return m
}

/* 撕裂进度插值：定时器步进（不依赖 rAF，虚拟时间/后台标签页也能推进） */
function playTear(to, ms = 560) {
  clearTimeout(tearTimer)
  const token = ++playToken
  const from = tear.value
  if (reduce || Math.abs(to - from) < 0.001 || ms <= 0) {
    tear.value = to
    return Promise.resolve()
  }
  const steps = Math.max(1, Math.round(ms / 16))
  let i = 0
  return new Promise(resolve => {
    const step = () => {
      if (token !== playToken) { resolve(); return }
      i++
      const k = Math.min(1, i / steps)
      const e = 1 - Math.pow(1 - k, 2.6)
      tear.value = from + (to - from) * e
      if (k < 1) tearTimer = setTimeout(step, 16)
      else resolve()
    }
    tearTimer = setTimeout(step, 16)
  })
}

async function draw() {
  if (!count.value) { store.toast('先写一段记忆，才有盲盒可以拆', 'error'); return }
  clearTimers()
  const m = pick()
  current.value = m
  phase.value = 'shaking'
  if (!open.value) {
    open.value = true
    await nextTick()
    resizeCanvas()
    window.setTimeout(() => { active.value = true }, 40)
  }
  later(() => { phase.value = 'opening'; burst() }, reduce ? 80 : 720)
  later(() => { phase.value = 'revealed' }, reduce ? 140 : 1180)
}

/* 从任意入口开始：先把页面里的盒子撕开，再进入全屏开箱 */
let tearing = false
async function startDraw() {
  if (!count.value) { store.toast('先写一段记忆，才有盲盒可以拆', 'error'); return }
  if (tearing) return
  tearing = true
  sparking.value = true
  if (tear.value < 0.98) await playTear(1, reduce ? 60 : 520)
  sparking.value = false
  await draw()
  tearing = false
  // 开箱层关闭后让页面盒子恢复密封，方便下次再撕
  later(() => { if (!open.value) playTear(0, reduce ? 60 : 420) }, reduce ? 120 : 700)
}
function again() { draw() }
function close() {
  if (!open.value) return
  active.value = false
  phase.value = 'closing'
  clearTimers()
  later(() => {
    open.value = false
    phase.value = 'idle'
    current.value = null
    confetti = []
    tilt.value = { x: 0, y: 0 }
    playTear(0, reduce ? 60 : 420)
  }, reduce ? 80 : 560)
}

/* ---------- 撕拉拖拽 ---------- */
function onTabDown(e) {
  if (reduce) return
  const el = e.currentTarget
  if (el.setPointerCapture) { try { el.setPointerCapture(e.pointerId) } catch (_) {} }
  dragging = true
  clearTimeout(tearTimer)
  playToken++
  dragStartX = e.clientX
  dragBase = tear.value
  sparking.value = true
}
function onTabMove(e) {
  if (!dragging) return
  const w = pageBoxEl.value?.getBoundingClientRect().width || 108
  const v = dragBase + (e.clientX - dragStartX) / (w * 1.15)
  tear.value = Math.max(0, Math.min(1, v))
  tilt.value = { x: -2, y: (tear.value - 0.5) * 8 }
}
function onTabUp() {
  if (!dragging) return
  dragging = false
  if (tear.value > 0.42) startDraw()
  else { playTear(0, 300); sparking.value = false }
}
function onBoxClick() {
  if (dragging || tear.value > 0.05) return
  startDraw()
}

function onTilt(e) {
  if (reduce || dragging) return
  const el = e.currentTarget
  const r = el.getBoundingClientRect()
  tilt.value = {
    x: -((e.clientY - r.top) / r.height - 0.5) * 12,
    y: ((e.clientX - r.left) / r.width - 0.5) * 16
  }
}
function onTiltLeave() { tilt.value = { x: 0, y: 0 } }
function onPortalMove(e) {
  if (reduce) return
  tilt.value = {
    x: -((e.clientY / window.innerHeight) - 0.5) * 9,
    y: ((e.clientX / window.innerWidth) - 0.5) * 12
  }
}
function gotoObject() {
  const id = current.value?.objectId
  if (!id || !store.objectById(id)) return
  close()
  window.setTimeout(() => router.push(`/app/objects/${id}`), reduce ? 40 : 320)
}
function onKey(e) {
  if (!open.value) return
  if (e.key === 'Escape') close()
  else if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); again() }
}
function coverFallback(e) { e.target.style.opacity = '0' }

const fmtDate = (d) => {
  if (!d) return ''
  const dt = new Date(d)
  return Number.isNaN(dt.getTime()) ? d : dt.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })
}
const related = computed(() => current.value ? store.objectById(current.value.objectId) : null)
const tiltStyle = computed(() => ({ '--rx': tilt.value.x + 'deg', '--ry': tilt.value.y + 'deg' }))

onMounted(() => {
  reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const cs = getComputedStyle(document.documentElement)
  ink = hexToRgb(cs.getPropertyValue('--accent'))
  ink2 = hexToRgb(cs.getPropertyValue('--accent-2'))
  window.addEventListener('keydown', onKey)
  window.addEventListener('resize', resizeCanvas)
  raf = requestAnimationFrame(frame)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  clearTimeout(tearTimer)
  clearTimers()
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', resizeCanvas)
})
</script>

<template>
  <!-- ===== 页面内联盲盒（无独立框架，直接融入页面） ===== -->
  <section class="bb-inline" @mousemove="onTilt" @mouseleave="onTiltLeave">
    <div class="bb-copy">
      <span class="eyebrow">BLIND BOX <span class="divider-dot">/</span> 随机盲盒回忆</span>
      <h2 class="display">不知道会拆到<span class="accent-text">哪一天.</span></h2>
      <p>把写过的记忆装进盒子里。撕开它，随机还给你一段。</p>
      <button class="btn btn-primary bb-btn" :class="{ disabled: !count }" @click="startDraw">
        <Gift :size="15" :stroke-width="1.8" /><span>{{ count ? '撕开一个盲盒' : '还没有记忆可拆' }}</span>
        <Sparkles :size="13" :stroke-width="1.8" class="bb-spark" />
      </button>
      <span class="bb-tip">{{ String(count).padStart(2, '0') }} 段记忆已装盒 <span class="divider-dot">·</span> 按住拉环往右拖，或直接点盒子</span>
    </div>

    <div ref="pageBoxEl" class="bb-box-wrap" :style="tiltStyle" @click="onBoxClick">
      <div class="box-scene">
        <div class="box" :style="{ '--tear': tear }">
          <div class="face front">
            <span class="tear-line"></span>
            <span class="tear-split"></span>
            <span class="pull-tab"
              @pointerdown.stop="onTabDown" @pointermove.stop="onTabMove"
              @pointerup.stop="onTabUp" @pointercancel.stop="onTabUp" @click.stop></span>
            <span class="seal">O</span>
          </div>
          <div class="face back"><span class="tear-line"></span></div>
          <div class="face left"><span class="tear-line"></span></div>
          <div class="face right"><span class="tear-line"></span></div>
          <div class="face top"></div>
          <div class="face bottom"></div>
          <span v-if="sparking" class="tear-sparks"><i v-for="n in 14" :key="n" :style="{ '--i': n }"></i></span>
        </div>
      </div>
      <span class="bb-shadow"></span>
      <span class="bb-prompt">拖住拉环撕开 ↗</span>
    </div>
  </section>

  <!-- ===== 全屏开箱层 ===== -->
  <Teleport to="body">
    <div v-if="open" class="bb-portal" :class="{ active, ['phase-' + phase]: true }" @mousemove="onPortalMove">
      <div class="bb-veil" @click="close"></div>
      <div class="bb-halo"></div>
      <canvas ref="canvasEl" class="bb-confetti" aria-hidden="true"></canvas>

      <div class="bb-center">
        <span class="bb-eyebrow">MEMORY BLIND BOX <i>/</i> 第 {{ String(drawCount).padStart(2, '0') }} 次拆盒</span>

        <div class="bb-open-scene" :style="tiltStyle">
          <div :key="drawCount" class="box big" :class="['phase-' + phase]">
            <div class="face front">
              <span class="tear-line"></span>
              <span class="tear-split"></span>
              <span class="pull-tab"></span>
              <span class="seal">O</span>
            </div>
            <div class="face back"><span class="tear-line"></span></div>
            <div class="face left"><span class="tear-line"></span></div>
            <div class="face right"><span class="tear-line"></span></div>
            <div class="face top"></div>
            <div class="face bottom"></div>
          </div>
          <div class="bb-light"></div>
          <div class="bb-rays"><i v-for="n in 10" :key="n" :style="{ '--i': n }"></i></div>
        </div>

        <article v-if="current" :key="current.id" class="bb-card">
            <div class="bb-card-glow"></div>
            <div class="bb-card-in">
              <div class="bb-card-top">
                <span class="bb-card-label">拆到了 <i>/</i> {{ current.category }}</span>
                <span class="bb-card-date">{{ fmtDate(current.date) }}</span>
              </div>
              <p class="bb-card-text">{{ current.content }}</p>
              <div class="bb-card-foot">
                <button v-if="related" class="bb-related" @click="gotoObject">
                  <img :src="related.cover" alt="" @error="coverFallback" />
                  <span><strong>{{ related.title }}</strong><small>OBJECT NO. {{ related.no }}</small></span>
                  <ArrowUpRight :size="15" :stroke-width="1.6" />
                </button>
                <img v-if="current.image && current.image !== related?.cover" :src="current.image" class="bb-card-img" alt="记忆配图" @error="coverFallback" />
                <span v-if="!related && !current.image" class="bb-card-note">一段没有挂在任何物件上的记忆</span>
              </div>
            </div>
          </article>
      </div>

      <div class="bb-actions">
        <button class="bb-again" @click="again"><RotateCw :size="15" :stroke-width="1.8" /><span>再拆一次</span></button>
        <button class="bb-close" @click="close"><X :size="15" :stroke-width="1.8" /><span>收好这段回忆</span></button>
      </div>
      <span class="bb-keyhint">空格 / → 再拆一次 <span class="divider-dot">·</span> ESC 关闭</span>
      <button class="bb-x" title="关闭 (Esc)" @click="close"><X :size="18" :stroke-width="1.7" /></button>
    </div>
  </Teleport>
</template>

<style scoped>
/* ================= 内联区域：无背景、无边框、无圆角 ================= */
.bb-inline {
  position: relative; display: flex; align-items: center; justify-content: space-between; gap: 30px;
  margin: 2px 0 6px; padding: 0; background: none; border: 0; border-radius: 0; overflow: visible;
}
.bb-copy { position: relative; z-index: 2; max-width: 520px; }
.bb-copy h2 { font-size: clamp(28px, 3.4vw, 46px); line-height: 1.08; margin: 12px 0 10px; }
.bb-copy p { font-family: var(--font-display); font-style: italic; font-size: 17px; color: var(--text-2); margin: 0 0 20px; }
.bb-btn { gap: 9px; }
.bb-btn.disabled { opacity: .55; cursor: not-allowed; }
.bb-spark { opacity: .8; animation: twinkle 2.4s ease-in-out infinite; }
@keyframes twinkle { 0%,100% { opacity: .35; transform: scale(.9) rotate(0); } 50% { opacity: 1; transform: scale(1.15) rotate(30deg); } }
.bb-tip { display: block; margin-top: 12px; font-size: 9px; letter-spacing: .16em; color: var(--text-3); }

.bb-box-wrap { position: relative; width: 190px; height: 196px; flex-shrink: 0; cursor: pointer; display: flex; align-items: center; justify-content: center; }
.bb-shadow {
  position: absolute; bottom: 18px; left: 50%; width: 130px; height: 18px; transform: translateX(-50%);
  background: var(--accent); opacity: .13; filter: blur(10px); border-radius: 50%;
}
.bb-prompt { position: absolute; bottom: -2px; left: 50%; transform: translateX(-50%); white-space: nowrap; font-size: 9px; letter-spacing: .14em; color: var(--text-3); }

/* ================= 3D 撕拉盒 ================= */
.box-scene, .bb-open-scene { perspective: 900px; transform-style: preserve-3d; }
.box {
  --s: 108px; --h: 108px; --lh: 30px; --tear: 0;
  position: relative; width: var(--s); height: var(--h);
  transform-style: preserve-3d;
  transform: rotateX(var(--rx, -14deg)) rotateY(var(--ry, -26deg));
  transition: transform 420ms var(--ease-out);
}
.bb-box-wrap .box { transform: rotateX(calc(-14deg + var(--rx, 0deg))) rotateY(calc(-26deg + var(--ry, 0deg))) translateY(-6px); }
.box.big { --s: 168px; --h: 168px; --lh: 46px; }
.face { position: absolute; transform-style: preserve-3d; }
.face {
  width: var(--s); height: var(--h);
  background: linear-gradient(145deg, color-mix(in srgb, var(--accent) 82%, white), color-mix(in srgb, var(--accent) 58%, black));
  border: 1px solid rgba(255,255,255,.22);
  box-shadow: inset 0 0 30px rgba(255,255,255,.10);
}
.face.front { transform: translateZ(calc(var(--s) / 2)); }
.face.back { transform: rotateY(180deg) translateZ(calc(var(--s) / 2)); filter: brightness(.72); }
.face.right { transform: rotateY(90deg) translateZ(calc(var(--s) / 2)); filter: brightness(.86); }
.face.left { transform: rotateY(-90deg) translateZ(calc(var(--s) / 2)); filter: brightness(.66); }
.face.bottom { transform: rotateX(-90deg) translateZ(calc(var(--h) / 2)); width: var(--s); height: var(--s); filter: brightness(.5); }
.face.top {
  width: var(--s); height: var(--s);
  transform: rotateX(90deg) translateZ(calc(var(--h) / 2));
  background: linear-gradient(135deg, color-mix(in srgb, var(--accent-2) 88%, white), color-mix(in srgb, var(--accent) 70%, white));
  border: 1px solid rgba(255,255,255,.4); box-shadow: inset 0 0 30px rgba(255,255,255,.25);
  transition: transform 760ms cubic-bezier(.2,.9,.24,1), opacity 700ms ease;
}
/* 撕开后：顶面被掀起飞走，形成「盒子打开」的空间关系 */
.box.phase-opening .face.top, .box.phase-revealed .face.top {
  transform: rotateX(90deg) translateZ(calc(var(--h) / 2 + 96px)) rotateZ(15deg) translateX(46px);
  opacity: .5;
}

/* 横向撕拉带：齿状银白纸条，从左侧被逐段撕掉 */
.tear-line {
  position: absolute; left: 0; right: 0; top: 27%; height: 13%; z-index: 3;
  background: repeating-linear-gradient(90deg, rgba(255,255,255,.96) 0 3px, rgba(214,226,255,.92) 3px 5px);
  border-top: 1px solid rgba(255,255,255,.9);
  border-bottom: 1px solid rgba(12,22,70,.3);
  box-shadow: 0 0 12px rgba(180,205,255,.5), inset 0 2px 3px rgba(255,255,255,.7), 0 2px 5px rgba(10,20,70,.22);
  clip-path: inset(0 0 0 calc(var(--tear) * 100%));
}
.tear-line::after {
  content: ''; position: absolute; inset: 0;
  background: repeating-linear-gradient(0deg, rgba(90,110,190,.35) 0 1px, transparent 1px 3px);
  opacity: .55;
}
/* 撕开后的裂口：锯齿状高光，随进度向右延伸 */
.tear-split {
  position: absolute; left: 0; top: calc(27% + 13%); width: calc(var(--tear) * 100%); height: 6px; z-index: 4;
  background: repeating-linear-gradient(135deg, rgba(255,255,255,.95) 0 3px, rgba(170,200,255,.75) 3px 6px);
  filter: drop-shadow(0 0 7px rgba(160,195,255,.95));
  pointer-events: none;
}
/* 金色拉环 */
.pull-tab {
  position: absolute; top: calc(27% + 6.5% - var(--s) * .12); left: calc(var(--s) * -.03);
  width: calc(var(--s) * .24); height: calc(var(--s) * .24); border-radius: 50%; z-index: 6;
  border: max(2px, calc(var(--s) * .026)) solid rgba(255,232,178,.96);
  background: radial-gradient(circle at 35% 28%, rgba(255,248,220,.6), rgba(255,214,140,.14) 62%, transparent 74%);
  box-shadow: 0 0 15px rgba(255,220,150,.8), inset 0 0 8px rgba(255,240,200,.55);
  transform: translateX(calc(var(--tear) * var(--s) * .8)) rotate(calc(var(--tear) * 260deg));
  cursor: grab; touch-action: none;
}
.pull-tab:active { cursor: grabbing; }
.bb-box-wrap .pull-tab:hover { box-shadow: 0 0 22px rgba(255,225,160,1), inset 0 0 10px rgba(255,245,215,.8); }
.seal {
  position: absolute; left: 50%; top: 68%; transform: translate(-50%,-50%);
  width: 30%; height: 30%; display: flex; align-items: center; justify-content: center;
  border-radius: 50%; background: rgba(255,255,255,.92); color: var(--accent);
  font-family: var(--font-display); font-size: 20px; font-weight: 600;
  box-shadow: 0 4px 14px rgba(0,0,0,.18);
}
/* 撕裂时飞出的纸屑 */
.tear-sparks { position: absolute; left: 0; right: 0; top: 34%; height: 0; transform: translateZ(calc(var(--s) / 2 + 8px)); transform-style: preserve-3d; pointer-events: none; z-index: 7; }
.tear-sparks i {
  position: absolute; left: 50%; top: 0; width: 5px; height: 8px; border-radius: 1px;
  background: rgba(255,255,255,.95); box-shadow: 0 0 8px rgba(180,205,255,.9);
  animation: spark-fly 760ms cubic-bezier(.15,.8,.3,1) forwards;
  animation-delay: calc(var(--i) * 26ms);
  transform: translate(0,0) rotate(0);
}
@keyframes spark-fly {
  0% { opacity: 0; transform: translate(0,0) rotate(0) scale(.4); }
  18% { opacity: 1; }
  100% { opacity: 0; transform: translate(calc((var(--i) - 7) * 13px), calc(-30px - (var(--i) % 5) * 22px)) rotate(calc(var(--i) * 47deg)) scale(.7); }
}

/* 摇晃 / 开盖 */
.box.phase-shaking { animation: box-shake 700ms cubic-bezier(.36,.07,.19,.97); }
@keyframes box-shake {
  0%,100% { transform: rotateX(-14deg) rotateY(-26deg) translateY(-6px); }
  12% { transform: rotateX(-14deg) rotateY(-26deg) translate(-9px,-10px) rotateZ(-5deg); }
  25% { transform: rotateX(-14deg) rotateY(-26deg) translate(10px,-3px) rotateZ(6deg); }
  38% { transform: rotateX(-14deg) rotateY(-26deg) translate(-10px,-12px) rotateZ(-7deg); }
  52% { transform: rotateX(-14deg) rotateY(-26deg) translate(9px,-4px) rotateZ(5deg); }
  66% { transform: rotateX(-14deg) rotateY(-26deg) translate(-6px,-9px) rotateZ(-4deg); }
  82% { transform: rotateX(-14deg) rotateY(-26deg) translate(4px,-6px) rotateZ(2deg); }
}
/* 全屏层：撕拉带在镜头推进时再撕一次 */
.bb-portal .box.big .tear-line { animation: bb-tear 700ms cubic-bezier(.55,.02,.7,.4) forwards; }
.bb-portal .box.big .tear-split { animation: bb-split 700ms cubic-bezier(.55,.02,.7,.4) forwards; }
.bb-portal .box.big .pull-tab { animation: bb-tab 700ms cubic-bezier(.55,.02,.7,.4) forwards; }
@keyframes bb-tear { from { clip-path: inset(0 0 0 0); } to { clip-path: inset(0 0 0 100%); } }
@keyframes bb-split { from { width: 0; } to { width: 100%; } }
@keyframes bb-tab { from { transform: translateX(0) rotate(0); opacity: 1; } to { transform: translateX(calc(var(--s) * .8)) rotate(260deg); opacity: 1; } }
.box.phase-opening, .box.phase-revealed { animation: box-lift 700ms cubic-bezier(.2,.9,.24,1) forwards; }
@keyframes box-lift { from { filter: brightness(1); } to { filter: brightness(1.15); } }

/* ================= 全屏开箱层 ================= */
.bb-portal { position: fixed; inset: 0; z-index: 9998; perspective: 1200px; pointer-events: none; }
.bb-portal > * { pointer-events: auto; }
.bb-veil {
  position: absolute; inset: 0; opacity: 0;
  background: radial-gradient(circle at 50% 58%, rgba(70, 86, 180, .34), rgba(8, 11, 26, .92) 62%, rgba(6, 8, 20, .97));
  backdrop-filter: blur(18px);
  transition: opacity 620ms ease;
}
.bb-portal.active .bb-veil { opacity: 1; }
.bb-halo {
  position: absolute; inset: 0; pointer-events: none; opacity: 0;
  background: radial-gradient(circle at 50% 56%, rgba(140,160,255,.28), transparent 42%),
              radial-gradient(circle at 24% 78%, rgba(195,161,255,.16), transparent 40%);
  transition: opacity 900ms ease 160ms;
}
.bb-portal.active .bb-halo { opacity: 1; }
.bb-confetti { position: absolute; inset: 0; pointer-events: none; z-index: 6; }
.bb-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: none; }
.bb-eyebrow {
  position: absolute; top: 7vh; font-size: 9px; letter-spacing: .24em; color: rgba(255,255,255,.6);
  opacity: 0; transition: opacity 500ms ease 200ms;
}
.bb-eyebrow i { font-style: normal; margin: 0 8px; opacity: .5; }
.bb-portal.active .bb-eyebrow { opacity: 1; }

.bb-open-scene {
  position: relative; width: 240px; height: 240px; display: flex; align-items: center; justify-content: center;
  transform-style: preserve-3d;
  transition: transform 780ms cubic-bezier(.16,.86,.24,1), opacity 620ms ease;
}
.bb-portal.phase-revealed .bb-open-scene, .bb-portal.phase-closing .bb-open-scene {
  transform: translateY(190px) scale(.74); opacity: .92;
}
.bb-open-scene .box { transform: rotateX(calc(-16deg + var(--rx, 0deg))) rotateY(calc(-24deg + var(--ry, 0deg))); }
.bb-light {
  position: absolute; left: 50%; top: 8%; width: 170px; height: 300px; transform: translateX(-50%) scaleY(0);
  transform-origin: bottom center; opacity: 0; pointer-events: none;
  background: linear-gradient(to top, rgba(150,175,255,.55), rgba(190,200,255,.14) 55%, transparent);
  filter: blur(14px); clip-path: polygon(38% 100%, 62% 100%, 100% 0, 0 0);
  transition: transform 760ms cubic-bezier(.16,.86,.24,1), opacity 620ms ease;
}
.bb-portal.phase-opening .bb-light, .bb-portal.phase-revealed .bb-light { transform: translateX(-50%) scaleY(1); opacity: 1; }
.bb-rays { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity 700ms ease 100ms; }
.bb-portal.phase-opening .bb-rays, .bb-portal.phase-revealed .bb-rays { opacity: 1; }
.bb-rays i {
  position: absolute; left: 50%; top: 46%; width: 2px; height: 130px; transform-origin: top center;
  transform: rotate(calc(var(--i) * 36deg));
  background: linear-gradient(to bottom, rgba(180,200,255,.5), transparent);
  animation: ray 2.6s ease-in-out infinite alternate; animation-delay: calc(var(--i) * -0.18s);
}
@keyframes ray { from { opacity: .2; height: 90px; } to { opacity: .8; height: 160px; } }

/* 回忆卡片：从盒中 3D 飞出并翻转揭示 */
.bb-card {
  position: absolute; top: 50%; left: 50%; width: min(620px, 88vw);
  transform-style: preserve-3d; pointer-events: auto;
  transform: translate(-50%, -30%) translateZ(-420px) rotateX(72deg) rotateY(-180deg) scale(.5);
  opacity: 0;
  transition: transform 820ms cubic-bezier(.16,.86,.24,1), opacity 620ms ease;
}
.bb-portal.phase-revealed .bb-card {
  transform: translate(-50%, -58%) translateZ(0) rotateX(0deg) rotateY(0deg) scale(1); opacity: 1;
}
.bb-card-glow {
  position: absolute; inset: -20%; z-index: -1; pointer-events: none;
  background: radial-gradient(circle, rgba(130,155,255,.30), transparent 65%); filter: blur(26px);
}
.bb-card-in {
  position: relative; padding: 36px 40px 30px; border-radius: 12px;
  background: var(--surface); border: 1px solid rgba(255,255,255,.2);
  box-shadow: 0 50px 120px rgba(0,0,0,.55), 0 0 0 1px rgba(140,165,255,.12);
  transform: rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg));
  transition: transform 300ms var(--ease-out);
}
.bb-card-in::before {
  content: ''; position: absolute; inset: 0; border-radius: 12px; pointer-events: none;
  background: radial-gradient(circle at 50% 0%, rgba(140,165,255,.10), transparent 60%);
}
.bb-card-top { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.bb-card-label { font-size: 9px; letter-spacing: .22em; color: var(--text-3); }
.bb-card-label i { font-style: normal; margin: 0 6px; opacity: .5; }
.bb-card-date { font-family: var(--font-display); font-style: italic; font-size: 15px; color: var(--accent); }
.bb-card-text {
  font-family: var(--font-display); font-size: clamp(23px, 2.8vw, 34px); line-height: 1.5;
  margin: 22px 0 26px; max-height: 260px; overflow-y: auto; padding-right: 8px;
}
.bb-card-foot { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
.bb-related {
  display: inline-flex; align-items: center; gap: 12px; padding: 7px 13px 7px 7px;
  border: 1px solid var(--border-soft); border-radius: var(--r-sm); background: var(--surface);
  transition: border-color var(--t-micro), transform var(--t-micro);
}
.bb-related:hover { border-color: var(--accent); transform: translateX(3px); }
.bb-related img { width: 42px; height: 42px; object-fit: cover; border-radius: 2px; }
.bb-related span { display: flex; flex-direction: column; text-align: left; }
.bb-related strong { font-size: 12px; font-weight: 500; }
.bb-related small { font-size: 9px; letter-spacing: .08em; color: var(--text-3); }
.bb-related svg { color: var(--text-3); }
.bb-card-img { width: 96px; height: 64px; object-fit: cover; border: 1px solid var(--border-soft); border-radius: var(--r-sm); }
.bb-card-note { font-size: 10px; letter-spacing: .1em; color: var(--text-3); }

.bb-actions {
  position: absolute; bottom: 7vh; left: 50%; transform: translateX(-50%);
  display: flex; gap: 12px; z-index: 7; opacity: 0; transition: opacity 500ms ease 400ms;
}
.bb-portal.phase-closing .bb-card {
  transform: translate(-50%, -20%) translateZ(-420px) rotateX(70deg) scale(.5) !important;
  opacity: 0; transition: transform 520ms ease-in, opacity 420ms ease;
}
.bb-portal.active .bb-actions { opacity: 1; }
.bb-again, .bb-close {
  display: inline-flex; align-items: center; gap: 9px; padding: 12px 20px; border-radius: var(--r-sm);
  font-size: 10.5px; letter-spacing: .14em; font-weight: 600;
  transition: transform 240ms var(--ease-out), box-shadow 240ms, filter 240ms;
}
.bb-again { background: var(--accent); color: var(--text-on-accent); }
.bb-close { background: rgba(255,255,255,.10); color: #fff; border: 1px solid rgba(255,255,255,.25); }
.bb-again:hover, .bb-close:hover { transform: translateY(-3px); filter: brightness(1.08); }
.bb-keyhint { position: absolute; bottom: 3vh; left: 50%; transform: translateX(-50%); font-size: 9px; letter-spacing: .16em; color: rgba(255,255,255,.4); opacity: 0; transition: opacity 500ms ease 500ms; }
.bb-portal.active .bb-keyhint { opacity: 1; }
.bb-x {
  position: absolute; top: 26px; right: 30px; z-index: 8; width: 38px; height: 38px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  background: rgba(255,255,255,.1); color: #fff; border: 1px solid rgba(255,255,255,.25);
  transition: transform 260ms var(--ease-out), background 260ms;
}
.bb-x:hover { transform: rotate(90deg); background: rgba(255,255,255,.2); }

@media (max-width: 720px) {
  .bb-inline { flex-direction: column; align-items: flex-start; gap: 26px; }
  .bb-box-wrap { align-self: center; }
  .bb-card-in { padding: 26px 24px 22px; }
  .bb-card-text { font-size: 22px; max-height: 190px; }
  .bb-keyhint { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .bb-veil, .bb-halo, .bb-light, .bb-card-in, .bb-card { transition-duration: 80ms; }
  .box.phase-shaking, .box.phase-opening, .bb-rays i, .bb-spark,
  .bb-portal .box.big .tear-line, .bb-portal .box.big .tear-split, .bb-portal .box.big .pull-tab,
  .tear-sparks i { animation: none; }
}
</style>
