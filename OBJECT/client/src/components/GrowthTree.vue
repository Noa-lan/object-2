<script setup>
/* ============================================================
   GrowthTree — 生长之树 / 3D 叶子入口
   一棵有景深的大树 + 可交互的漂浮粒子。
   objects = 当前树上的物件（一一对应一片叶子），total = 档案总数。
   点击叶子 → 镜头推进 + 全屏 3D 卡片沉浸式进入。
   舞台尺寸恒定，物件增减只影响叶子，不会改变模块大小。
   ============================================================ */
import { computed, ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { X, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-vue-next'

const props = defineProps({
  objects: { type: Array, default: () => [] },
  total: { type: Number, default: 0 }
})
const emit = defineEmits(['plant'])
const router = useRouter()
const count = computed(() => props.objects.length)

/* ---------- 确定性伪随机，保证每次构建出的树完全一致 ---------- */
let seed = 0
function rnd() {
  seed += 1
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

/* ---------- 分形生成一棵大树 ---------- */
function buildTree() {
  const branches = []
  const tips = []

  function grow(x, y, angle, len, width, depth) {
    if (depth <= 0 || len < 7) return
    const ex = x + Math.cos(angle) * len
    const ey = y + Math.sin(angle) * len
    const bend = (rnd() - 0.5) * 0.24
    const cx = x + Math.cos(angle + bend) * len * 0.52
    const cy = y + Math.sin(angle + bend) * len * 0.52
    const layer = rnd() > 0.62 ? 'back' : 'front'
    branches.push({ d: `M${x.toFixed(1)} ${y.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`, width, depth, layer })
    if (depth === 1) { tips.push({ x: ex, y: ey, angle }); return }
    const n = depth >= 5 ? 2 : (rnd() > 0.72 ? 3 : 2)
    for (let i = 0; i < n; i++) {
      const spread = (i - (n - 1) / 2) * (0.54 + rnd() * 0.22)
      const na = angle + spread + (rnd() - 0.5) * 0.16
      grow(ex, ey, na, len * (0.71 + rnd() * 0.09), width * 0.66, depth - 1)
    }
  }
  grow(380, 528, -Math.PI / 2, 128, 17, 6)
  return { branches, tips }
}

const { branches, tips } = buildTree()

/* 把枝头打散成确定性的生长顺序：收得越多，叶子越均匀地铺满树冠 */
const leafSlots = tips
  .map((t, i) => ({
    x: t.x,
    y: t.y,
    r: t.angle * 180 / Math.PI + 90 + (rnd() - 0.5) * 70,
    scale: 0.82 + rnd() * 0.5,
    alt: (i % 4) === 0
  }))
  .sort((a, b) => (Math.sin(a.x * 0.37 + a.y * 0.11) - Math.sin(b.x * 0.37 + b.y * 0.11)))

const shown = computed(() => leafSlots
  .slice(0, Math.min(count.value, leafSlots.length))
  .map((s, i) => ({ ...s, object: props.objects[i], index: i })))
const maxLeaves = leafSlots.length

/* ---------- 交互粒子层 ---------- */
const stage = ref(null)
const canvasEl = ref(null)
let ctx = null, raf = 0, ro = null, W = 0, H = 0, dpr = 1
let particles = [], ripples = [], ink = '47,79,232', reduce = false
const pointer = { x: -9999, y: -9999, active: false }

function hexToRgb(hex) {
  const h = (hex || '').trim().replace('#', '')
  if (h.length === 3) return [0, 1, 2].map(i => parseInt(h[i] + h[i], 16)).join(',')
  if (h.length >= 6) return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)).join(',')
  return '47,79,232'
}

function resize() {
  if (!stage.value || !canvasEl.value) return
  const r = stage.value.getBoundingClientRect()
  dpr = Math.min(window.devicePixelRatio || 1, 2)
  W = r.width; H = r.height
  canvasEl.value.width = Math.round(W * dpr)
  canvasEl.value.height = Math.round(H * dpr)
  canvasEl.value.style.width = W + 'px'
  canvasEl.value.style.height = H + 'px'
  ctx = canvasEl.value.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const want = Math.max(46, Math.min(104, Math.round(W / 9)))
  particles = Array.from({ length: want }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    z: 0.35 + Math.random() * 0.65,
    r: 0.7 + Math.random() * 1.9,
    vx: (Math.random() - 0.5) * 0.16,
    vy: -(0.06 + Math.random() * 0.20),
    phase: Math.random() * Math.PI * 2,
    alpha: 0.10 + Math.random() * 0.42
  }))
}

function frame(t) {
  if (!ctx) return
  ctx.clearRect(0, 0, W, H)

  if (pointer.active && !reduce) {
    const g = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 190)
    g.addColorStop(0, `rgba(${ink},0.055)`)
    g.addColorStop(1, `rgba(${ink},0)`)
    ctx.fillStyle = g
    ctx.fillRect(pointer.x - 190, pointer.y - 190, 380, 380)
  }

  const speed = portalVisible.value ? 1.9 : 1
  for (const p of particles) {
    if (!reduce) {
      const dx = p.x - pointer.x, dy = p.y - pointer.y
      const d2 = dx * dx + dy * dy
      if (pointer.active && d2 < 160 * 160 && d2 > 1) {
        const d = Math.sqrt(d2)
        const f = (1 - d / 160) * 1.5 * p.z
        p.x += dx / d * f
        p.y += dy / d * f
      }
      p.x += (p.vx + Math.sin(t * 0.0006 + p.phase) * 0.12 * p.z) * speed
      p.y += p.vy * p.z * speed
      p.vx *= 0.994; p.vy *= 0.994
      if (p.y < -8) { p.y = H + 6; p.x = Math.random() * W }
      if (p.x < -8) p.x = W + 6
      if (p.x > W + 8) p.x = -6
    }
    ctx.beginPath()
    ctx.arc(p.x, p.y, p.r * p.z, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(${ink},${(p.alpha * p.z).toFixed(3)})`
    ctx.fill()
  }

  ripples = ripples.filter(rp => t - rp.t0 < 900)
  for (const rp of ripples) {
    const k = (t - rp.t0) / 900
    ctx.beginPath()
    ctx.arc(rp.x, rp.y, 8 + k * 96, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(${ink},${(0.30 * (1 - k)).toFixed(3)})`
    ctx.lineWidth = 1.2
    ctx.stroke()
    if (k < 0.35) {
      ctx.beginPath()
      ctx.arc(rp.x, rp.y, 4 + k * 160, 0, Math.PI * 2)
      ctx.strokeStyle = `rgba(${ink},${(0.16 * (1 - k / 0.35)).toFixed(3)})`
      ctx.stroke()
    }
  }
  raf = requestAnimationFrame(frame)
}

function onMove(e) {
  const r = stage.value.getBoundingClientRect()
  pointer.x = e.clientX - r.left
  pointer.y = e.clientY - r.top
  pointer.active = true
  // 树随指针做轻微视差摆动，强化空间感
  if (!reduce && stage.value) {
    const nx = (pointer.x / r.width - 0.5) * 2
    const ny = (pointer.y / r.height - 0.5) * 2
    stage.value.style.setProperty('--px', (nx * 9).toFixed(2) + 'px')
    stage.value.style.setProperty('--py', (ny * 6).toFixed(2) + 'px')
    stage.value.style.setProperty('--rx', (-ny * 1.6).toFixed(2) + 'deg')
    stage.value.style.setProperty('--ry', (nx * 2.2).toFixed(2) + 'deg')
  }
}
function onLeave() {
  pointer.active = false; pointer.x = -9999; pointer.y = -9999
  if (stage.value) {
    stage.value.style.setProperty('--px', '0px')
    stage.value.style.setProperty('--py', '0px')
    stage.value.style.setProperty('--rx', '0deg')
    stage.value.style.setProperty('--ry', '0deg')
  }
}
function onClick(e) {
  if (!stage.value) return
  const r = stage.value.getBoundingClientRect()
  const x = e.clientX - r.left, y = e.clientY - r.top
  ripples.push({ x, y, t0: performance.now() })
  for (const p of particles) {
    const dx = p.x - x, dy = p.y - y
    const d = Math.hypot(dx, dy) || 1
    if (d < 180) { p.vx += dx / d * 1.4; p.vy += dy / d * 1.4 }
  }
}
/** 点击叶子时的粒子爆发：远近两层冲量，形成「被吸入」的动势 */
function burst(x, y) {
  ripples.push({ x, y, t0: performance.now() })
  ripples.push({ x, y, t0: performance.now() + 90 })
  for (const p of particles) {
    const dx = p.x - x, dy = p.y - y
    const d = Math.hypot(dx, dy) || 1
    const f = Math.max(0.4, 3.4 - d / 90) * p.z
    p.vx += -dx / d * f * 0.7 + (Math.random() - 0.5) * 0.8
    p.vy += -dy / d * f * 0.7 + (Math.random() - 0.5) * 0.8
  }
}

/* ---------- 3D 叶子入口 ---------- */
const hovered = ref(null)
const portalVisible = ref(false)
const portalActive = ref(false)
const portalObj = ref(null)
const portalIndex = ref(0)
const origin = ref({ x: 0, y: 0 })
const shuttle = ref({ dx: 0, dy: 0 })
const tilt = ref({ x: 0, y: 0, mx: 50, my: 50 })
const veilStyle = computed(() => ({
  '--ox': origin.value.x + 'px',
  '--oy': origin.value.y + 'px'
}))
const shuttleStyle = computed(() => ({
  left: origin.value.x + 'px',
  top: origin.value.y + 'px',
  '--dx': shuttle.value.dx + 'px',
  '--dy': shuttle.value.dy + 'px'
}))
const tiltStyle = computed(() => ({
  '--rx': tilt.value.x + 'deg',
  '--ry': tilt.value.y + 'deg',
  '--mx': tilt.value.mx + '%',
  '--my': tilt.value.my + '%'
}))
let closeTimer = null

function svgToStage(l) {
  const r = stage.value.getBoundingClientRect()
  const scale = Math.min(r.width / 760, r.height / 560)
  return {
    x: (r.width - 760 * scale) / 2 + l.x * scale,
    y: (r.height - 560 * scale) / 2 + l.y * scale
  }
}
function onLeafEnter(l) {
  if (!l.object) return
  const p = svgToStage(l)
  hovered.value = { title: l.object.title, type: l.object.type, x: p.x, y: p.y }
}
function onLeafLeave() { hovered.value = null }

async function openLeaf(l, e) {
  if (!l.object || portalVisible.value) return
  const r = stage.value.getBoundingClientRect()
  const p = svgToStage(l)
  const ox = e && e.clientX ? e.clientX : r.left + p.x
  const oy = e && e.clientY ? e.clientY : r.top + p.y
  origin.value = { x: ox, y: oy }
  shuttle.value = { dx: window.innerWidth / 2 - ox, dy: window.innerHeight / 2 - oy }
  portalObj.value = l.object
  portalIndex.value = l.index
  burst(p.x, p.y)
  hovered.value = null
  portalVisible.value = true
  await nextTick()
  // 等插入 DOM 后完成一次布局再挂 .open，确保 transition 从初始态起播
  window.setTimeout(() => { portalActive.value = true }, reduce ? 0 : 60)
}

function closePortal() {
  if (!portalVisible.value) return
  portalActive.value = false
  clearTimeout(closeTimer)
  closeTimer = setTimeout(() => {
    portalVisible.value = false
    portalObj.value = null
    tilt.value = { x: 0, y: 0, mx: 50, my: 50 }
  }, reduce ? 80 : 620)
}

function step(dir) {
  const list = props.objects
  if (!list.length) return
  const next = (portalIndex.value + dir + list.length) % list.length
  portalIndex.value = next
  portalObj.value = list[next]
  tilt.value = { x: 0, y: 0, mx: 50, my: 50 }
}

function onCardMove(e) {
  if (reduce) return
  const r = e.currentTarget.getBoundingClientRect()
  const nx = (e.clientX - r.left) / r.width - 0.5
  const ny = (e.clientY - r.top) / r.height - 0.5
  tilt.value = { x: -ny * 5, y: nx * 7, mx: (nx + 0.5) * 100, my: (ny + 0.5) * 100 }
}
function onCardLeave() { tilt.value = { x: 0, y: 0, mx: 50, my: 50 } }
function gotoDetail() {
  const id = portalObj.value?.id
  closePortal()
  if (id) setTimeout(() => router.push(`/app/objects/${id}`), reduce ? 60 : 380)
}
function onKey(e) {
  if (!portalVisible.value) return
  if (e.key === 'Escape') closePortal()
  else if (e.key === 'ArrowLeft') step(-1)
  else if (e.key === 'ArrowRight') step(1)
}
function coverFallback(e) { e.target.style.opacity = '0' }

const fmtDate = (d) => {
  if (!d) return ''
  const dt = new Date(d)
  return Number.isNaN(dt.getTime()) ? d : dt.toLocaleDateString('zh-CN', { day: '2-digit', month: 'short', year: 'numeric' })
}
const stars = (n) => '★'.repeat(Math.round(n || 0)) + '☆'.repeat(Math.max(0, 5 - Math.round(n || 0)))

onMounted(() => {
  reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ink = hexToRgb(getComputedStyle(stage.value).getPropertyValue('--accent'))
  resize()
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(resize)
    ro.observe(stage.value)
  } else window.addEventListener('resize', resize)
  raf = requestAnimationFrame(frame)
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  clearTimeout(closeTimer)
  if (ro) ro.disconnect()
  else window.removeEventListener('resize', resize)
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <section ref="stage" class="forest" :class="{ 'is-diving': portalActive }"
           @mousemove="onMove" @mouseleave="onLeave" @click="onClick">
    <canvas ref="canvasEl" class="forest-particles" aria-hidden="true"></canvas>

    <span class="forest-label">THE GROWING TREE <i>/</i> 生长之树 <i>/</i> CLICK A LEAF TO ENTER</span>

    <svg class="forest-tree" viewBox="0 0 760 560" preserveAspectRatio="xMidYMid meet"
         role="img" :aria-label="`一棵长着 ${count} 片叶子的大树`">
      <defs>
        <radialGradient id="canopyGlow" cx="50%" cy="42%" r="58%">
          <stop offset="0%" class="glow-in" />
          <stop offset="100%" class="glow-out" />
        </radialGradient>
        <radialGradient id="groundGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" class="ground-in" />
          <stop offset="100%" class="ground-out" />
        </radialGradient>
        <filter id="farBlur" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.1" />
        </filter>
        <filter id="leafGlow" x="-120%" y="-120%" width="340%" height="340%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>

      <ellipse cx="380" cy="250" rx="330" ry="250" fill="url(#canopyGlow)" />
      <ellipse cx="380" cy="528" rx="290" ry="46" fill="url(#groundGlow)" />
      <ellipse class="ground-shadow" cx="380" cy="529" rx="96" ry="11" />
      <line class="horizon" x1="70" y1="530" x2="690" y2="530" />

      <g class="branch-back" filter="url(#farBlur)">
        <path v-for="(b, i) in branches" v-show="b.layer === 'back'" :key="'b' + i"
              :d="b.d" :stroke-width="b.width" />
      </g>
      <g class="branch-front">
        <path v-for="(b, i) in branches" v-show="b.layer === 'front'" :key="'f' + i"
              :d="b.d" :stroke-width="b.width" :opacity="0.34 + b.depth * 0.10" />
      </g>
      <path class="trunk" d="M366 546 C 365 486, 370 442, 374 400 L 386 400 C 390 442, 395 486, 394 546 Z" />

      <transition-group name="leaf" tag="g" class="leaves">
        <g v-for="l in shown" :key="l.object?.id || l.index"
           class="leaf-node"
           :transform="`translate(${l.x} ${l.y}) rotate(${l.r}) scale(${l.scale})`"
           @mouseenter="onLeafEnter(l)" @mouseleave="onLeafLeave" @click.stop="openLeaf(l, $event)">
          <circle class="leaf-hit" cx="0" cy="-11" r="19" />
          <path class="leaf-shape" :class="{ alt: l.alt }"
                d="M0 0 C -6 -8, -5.5 -18, 0 -23 C 5.5 -18, 6 -8, 0 0 Z" />
        </g>
      </transition-group>
    </svg>

    <div v-if="hovered" class="leaf-tip" :style="{ left: hovered.x + 'px', top: hovered.y + 'px' }">
      <b>{{ hovered.title }}</b><span>{{ hovered.type }}</span><em>点击进入 ↗</em>
    </div>

    <div class="forest-copy">
      <template v-if="count === 0">
        <h3 class="display">这里还空着</h3>
        <p>收下第一件想留下的东西，这棵树会长出第一片叶子。</p>
        <button class="btn btn-sm" @click="emit('plant')">添加第一件物件</button>
      </template>
      <template v-else>
        <div class="leaf-stat">
          <span class="serif-num">{{ count }}</span>
          <span class="leaf-unit">片叶子<span class="leaf-max"> / 共 {{ total }} 件</span></span>
        </div>
        <p>每一片叶子，都是一件留下的东西。点它，走进去。</p>
      </template>
    </div>
  </section>

  <!-- ============ 3D 进入层：镜头推进 → 卡片从景深飞入 ============ -->
  <Teleport to="body">
    <div v-if="portalVisible" class="leaf-portal" :class="{ open: portalActive }" :style="veilStyle">
      <div class="veil" @click="closePortal"></div>
      <div class="veil-glow"></div>
      <div class="portal-dust" aria-hidden="true"><i v-for="n in 22" :key="n" :style="{ '--i': n }"></i></div>

      <div class="shuttle" :style="shuttleStyle" aria-hidden="true">
        <svg viewBox="0 0 24 32"><path d="M12 32 C 1 22, 2 9, 12 0 C 22 9, 23 22, 12 32 Z" /></svg>
      </div>
      <div class="shuttle-ring" :style="shuttleStyle" aria-hidden="true"></div>

      <div class="portal-stage" :style="tiltStyle" @mousemove="onCardMove" @mouseleave="onCardLeave">
        <div class="portal-tilter">
          <Transition name="card3d" mode="out-in">
            <article v-if="portalObj" :key="portalObj.id" class="portal-card">
              <div class="pc-shadow"></div>
              <div class="pc-glow"></div>
              <div class="pc-cover">
                <img :src="portalObj.cover" :alt="portalObj.title" @error="coverFallback" />
                <div class="pc-cover-scrim"></div>
                <span class="pc-no">NO. {{ portalObj.no || String(portalIndex + 1).padStart(3, '0') }}</span>
                <span class="pc-type">{{ portalObj.type }}</span>
              </div>
              <div class="pc-info">
                <span class="pc-eyebrow">LEAF {{ String(portalIndex + 1).padStart(3, '0') }} <i>/</i> 生长之树</span>
                <h2 class="display">{{ portalObj.title }}</h2>
                <p v-if="portalObj.creator || portalObj.year" class="pc-creator">{{ portalObj.creator }}<span v-if="portalObj.year"> · {{ portalObj.year }}</span></p>
                <div class="pc-rating"><span class="pc-stars">{{ stars(portalObj.rating) }}</span><span>{{ portalObj.rating || '—' }} / 5</span></div>
                <p class="pc-desc">{{ portalObj.description || portalObj.note || '这件东西被留了下来，还没有写下它的故事。' }}</p>
                <div v-if="portalObj.tags && portalObj.tags.length" class="pc-tags">
                  <span v-for="t in portalObj.tags" :key="t" class="tag">#{{ t }}</span>
                </div>
                <div class="pc-meta">
                  <span>收进于 {{ fmtDate(portalObj.collectedAt || portalObj.createdAt) }}</span>
                  <span v-if="portalObj.sourceLabel">{{ portalObj.sourceLabel }}</span>
                </div>
                <button class="pc-enter" @click="gotoDetail">进入完整档案 <ArrowUpRight :size="16" :stroke-width="1.7" /></button>
              </div>
              <button class="pc-close" title="关闭 (Esc)" @click="closePortal"><X :size="17" :stroke-width="1.7" /></button>
            </article>
          </Transition>
        </div>
      </div>

      <div class="portal-nav">
        <button class="pn-btn" title="上一片 (←)" @click="step(-1)"><ChevronLeft :size="18" /></button>
        <span class="pn-count">{{ String(portalIndex + 1).padStart(2, '0') }} <i>/</i> {{ String(count).padStart(2, '0') }}</span>
        <button class="pn-btn" title="下一片 (→)" @click="step(1)"><ChevronRight :size="18" /></button>
        <span class="pn-hint">← → 切换 · ESC 返回树上</span>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.forest {
  --trunk-ink: #98a2b4;
  position: relative; overflow: hidden; isolation: isolate;
  height: 540px; margin: 22px 0 8px;
  border-radius: var(--r-md);
  background: radial-gradient(ellipse 62% 48% at 50% 76%, rgba(47, 79, 232, 0.030), transparent 72%), #ffffff;
  cursor: crosshair;
  transition: transform 900ms cubic-bezier(.22,.9,.24,1), filter 700ms ease;
}
.forest.is-diving { transform: perspective(1200px) scale(1.16) translateZ(40px); filter: blur(7px) brightness(0.9); }
.forest-particles { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
.forest-tree {
  position: absolute; inset: 0; width: 100%; height: 100%; z-index: 2; pointer-events: none;
  transform: perspective(1100px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)) translate3d(var(--px, 0px), var(--py, 0px), 0);
  transition: transform 420ms ease-out;
  will-change: transform;
}
.forest-label {
  position: absolute; top: 22px; left: 26px; z-index: 4;
  font-size: 9px; letter-spacing: 0.22em; color: var(--text-3);
}
.forest-label i { font-style: normal; margin: 0 6px; opacity: 0.5; }

.branch-front path, .branch-back path {
  fill: none; stroke: var(--trunk-ink); stroke-linecap: round; stroke-linejoin: round;
}
.branch-back path { opacity: 0.30; }
.trunk { fill: var(--trunk-ink); opacity: 0.82; }
.horizon { stroke: var(--border); stroke-width: 1; opacity: 0.7; }
.ground-shadow { fill: var(--accent-soft); opacity: 0.75; }
.glow-in { stop-color: var(--accent); stop-opacity: 0.055; }
.glow-out { stop-color: var(--accent); stop-opacity: 0; }
.ground-in { stop-color: var(--accent); stop-opacity: 0.035; }
.ground-out { stop-color: var(--accent); stop-opacity: 0; }

.leaves, .leaf-node { pointer-events: auto; }
.leaf-node { cursor: pointer; }
.leaf-hit { fill: transparent; }
.leaf-shape {
  fill: var(--accent); opacity: 0.92; transform-origin: 0 0;
  transition: transform 320ms cubic-bezier(.2,1.5,.4,1), opacity 260ms, filter 260ms;
}
.leaf-shape.alt { fill: var(--accent-2); opacity: 0.86; }
.leaf-node:hover .leaf-shape { transform: scale(1.85) rotate(-8deg); filter: url(#leafGlow); opacity: 1; }
.leaf-enter-active .leaf-shape { transition: transform 560ms var(--ease-out), opacity 460ms; transform-origin: 0 0; }
.leaf-enter-from .leaf-shape { transform: scale(0); opacity: 0; }
.leaf-leave-active .leaf-shape { transition: transform 420ms ease-in, opacity 420ms; transform-origin: 0 0; }
.leaf-leave-to .leaf-shape { transform: scale(0) rotate(60deg); opacity: 0; }
.leaf-move { transition: transform 520ms cubic-bezier(.22,.9,.24,1); }

.leaf-tip {
  position: absolute; z-index: 6; transform: translate(-50%, -140%);
  display: flex; flex-direction: column; gap: 2px; padding: 9px 12px;
  background: var(--surface); border: 1px solid var(--border-soft); border-radius: var(--r-sm);
  box-shadow: 0 12px 34px rgba(20, 28, 60, 0.14); pointer-events: none; white-space: nowrap;
  animation: tip-in 220ms cubic-bezier(.2,1.3,.4,1);
}
.leaf-tip b { font-family: var(--font-display); font-size: 14px; }
.leaf-tip span { font-size: 9px; letter-spacing: 0.14em; color: var(--text-3); }
.leaf-tip em { font-style: normal; font-size: 9px; letter-spacing: 0.1em; color: var(--accent); margin-top: 3px; }
@keyframes tip-in { from { opacity: 0; transform: translate(-50%, -110%) scale(.9); } to { opacity: 1; transform: translate(-50%, -140%) scale(1); } }

.forest-copy {
  position: absolute; left: 26px; bottom: 26px; z-index: 4;
  display: flex; flex-direction: column; align-items: flex-start; justify-content: flex-end;
  width: min(280px, 42%); min-height: 96px; text-align: left; gap: 2px;
}
.forest-copy h3 { font-size: 27px; margin: 0 0 6px; }
.forest-copy p { font-family: var(--font-display); font-style: italic; font-size: 15px; color: var(--text-2); margin: 0 0 12px; }
.leaf-stat { display: flex; align-items: baseline; justify-content: flex-start; gap: 10px; }
.leaf-stat .serif-num { font-family: var(--font-display); font-size: 40px; line-height: 1; color: var(--accent); }
.leaf-unit { font-size: 10px; letter-spacing: 0.18em; color: var(--text-3); }
.leaf-max { letter-spacing: 0.08em; opacity: 0.65; }

html[data-theme='night'] .forest {
  --trunk-ink: #4a5264;
  background: radial-gradient(ellipse 62% 48% at 50% 76%, rgba(195, 161, 255, 0.045), transparent 72%), var(--bg);
}

/* ================= 3D 进入层 ================= */
.leaf-portal { position: fixed; inset: 0; z-index: 9999; perspective: 1800px; pointer-events: none; }
.leaf-portal > * { pointer-events: auto; }
.veil {
  position: absolute; inset: 0;
  background: radial-gradient(circle at var(--ox) var(--oy), rgba(88, 104, 190, 0.30), rgba(10, 14, 34, 0.90) 62%, rgba(6, 9, 24, 0.96));
  clip-path: circle(0px at var(--ox) var(--oy));
  transition: clip-path 900ms cubic-bezier(.16,.86,.24,1), opacity 620ms ease;
  backdrop-filter: blur(20px) saturate(1.1);
  opacity: 0;
}
.leaf-portal.open .veil { clip-path: circle(160vmax at var(--ox) var(--oy)); opacity: 1; }
.veil-glow {
  position: absolute; inset: 0; pointer-events: none; opacity: 0;
  background: radial-gradient(circle at 50% 46%, rgba(120, 140, 255, 0.20), transparent 46%),
              radial-gradient(circle at 22% 82%, rgba(190, 150, 255, 0.14), transparent 42%);
  transition: opacity 900ms ease 180ms;
}
.leaf-portal.open .veil-glow { opacity: 1; }
.portal-dust { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity 700ms ease 200ms; }
.leaf-portal.open .portal-dust { opacity: 1; }
.portal-dust i {
  position: absolute; left: calc((var(--i) * 37 + 7) % 100 * 1%); top: calc((var(--i) * 61 + 13) % 100 * 1%);
  width: calc(2px + (var(--i) % 3) * 1.5px); height: calc(2px + (var(--i) % 3) * 1.5px);
  border-radius: 50%; background: rgba(200, 214, 255, 0.85);
  box-shadow: 0 0 10px 2px rgba(140, 165, 255, 0.45);
  animation: dust calc(3.4s + (var(--i) % 5) * 0.7s) ease-in-out infinite alternate;
  animation-delay: calc(var(--i) * -0.23s);
}
@keyframes dust { from { transform: translate3d(0, 0, -60px) scale(.6); opacity: .25; } to { transform: translate3d(14px, -26px, 90px) scale(1.35); opacity: .9; } }

.shuttle {
  position: absolute; width: 26px; height: 34px; margin: -17px 0 0 -13px; z-index: 3;
  opacity: 0; pointer-events: none;
}
.shuttle svg { width: 100%; height: 100%; fill: var(--accent); filter: drop-shadow(0 0 14px var(--accent)); }
.leaf-portal.open .shuttle { animation: shuttle-fly 820ms cubic-bezier(.3,.1,.2,1) forwards; }
@keyframes shuttle-fly {
  0% { opacity: 0; transform: translate(0, 0) scale(.6) rotate(0deg); }
  18% { opacity: 1; }
  100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(5.5) rotate(200deg); }
}
.shuttle-ring {
  position: absolute; width: 40px; height: 40px; margin: -20px 0 0 -20px; z-index: 3;
  border: 1px solid rgba(140, 165, 255, .75); border-radius: 50%; opacity: 0; pointer-events: none;
}
.leaf-portal.open .shuttle-ring { animation: ring-out 900ms ease-out forwards; }
.leaf-portal.open .shuttle-ring::after {
  content: ''; position: absolute; inset: -1px; border: 1px solid rgba(190, 150, 255, .5); border-radius: 50%;
  animation: ring-out 900ms ease-out 120ms forwards;
}
@keyframes ring-out { 0% { opacity: .9; transform: scale(.4); } 100% { opacity: 0; transform: scale(9); } }

.portal-stage {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  transform-style: preserve-3d; pointer-events: none;
}
.portal-tilter {
  transform: rotateX(var(--rx)) rotateY(var(--ry));
  transform-style: preserve-3d;
  transition: transform 320ms cubic-bezier(.2,.8,.3,1);
  pointer-events: auto;
}
.portal-card {
  position: relative; display: flex; gap: 0;
  width: min(920px, 92vw); height: min(580px, 78vh);
  background: var(--surface); border: 1px solid rgba(255,255,255,.16); border-radius: 18px;
  box-shadow: 0 60px 140px rgba(0, 0, 0, .55), 0 0 0 1px rgba(140,165,255,.10);
  transform-style: preserve-3d; overflow: visible;
  /* 文字必须落在整数像素栅格上：不做 translateZ，避免透视放大导致重采样模糊 */
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
  backface-visibility: hidden;
  transform: translateZ(-1100px) rotateY(-32deg) rotateX(14deg) scale(.72);
  opacity: 0;
  transition: transform 880ms cubic-bezier(.16,.86,.24,1), opacity 500ms ease;
}
.leaf-portal.open .portal-card { transform: translateZ(0) rotateY(0) rotateX(0) scale(1); opacity: 1; }
.portal-card::before {
  content: ''; position: absolute; inset: 0; border-radius: 18px; pointer-events: none; z-index: 5;
  background: radial-gradient(circle at var(--mx, 50%) var(--my, 50%), rgba(150, 175, 255, .06), transparent 45%);
  transition: background 180ms linear;
}
.pc-shadow {
  position: absolute; inset: 8% 4% -6%; border-radius: 50%; z-index: -1;
  background: rgba(0,0,0,.55); filter: blur(60px); transform: translateZ(-90px);
}
.pc-glow {
  position: absolute; inset: -18%; z-index: -1; pointer-events: none;
  background: radial-gradient(circle, rgba(110, 135, 255, .22), transparent 62%);
  transform: translateZ(-40px); filter: blur(20px);
}
.pc-cover {
  position: relative; width: 46%; height: 100%; flex-shrink: 0;
  border-radius: 18px 0 0 18px; overflow: hidden;
  background: linear-gradient(150deg, rgba(140,165,255,.16), rgba(190,150,255,.10));
  box-shadow: 12px 0 34px rgba(0,0,0,.18);
}
.pc-cover img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 900ms cubic-bezier(.16,.86,.24,1); }
.portal-card:hover .pc-cover img { transform: scale(1.07); }
.pc-cover-scrim { position: absolute; inset: 0; background: linear-gradient(to top, rgba(8,10,26,.72), transparent 42%); }
.pc-no, .pc-type {
  position: absolute; left: 22px; color: #fff; font-size: 10px; letter-spacing: .2em;
}
.pc-no { bottom: 42px; font-weight: 600; }
.pc-type { bottom: 22px; opacity: .8; }
.pc-info {
  position: relative; flex: 1; min-width: 0; padding: 46px 42px 34px;
  display: flex; flex-direction: column; overflow: hidden;
}
.pc-eyebrow { font-size: 10px; font-weight: 600; letter-spacing: .20em; color: var(--text-2); }
.pc-eyebrow i { font-style: normal; margin: 0 6px; opacity: .5; }
.pc-info h2 { font-size: clamp(30px, 3.6vw, 48px); font-weight: 600; line-height: 1.06; margin: 14px 0 6px; }
.pc-creator { font-family: var(--font-display); font-style: italic; font-size: 16px; color: var(--text-2); margin: 0 0 14px; }
.pc-rating { display: flex; align-items: center; gap: 12px; font-size: 11px; letter-spacing: .12em; color: var(--text-2); }
.pc-stars { color: var(--accent); font-size: 15px; letter-spacing: .16em; }
.pc-desc {
  font-size: 14px; line-height: 1.9; color: var(--text); margin: 20px 0 0;
  overflow-y: auto; max-height: 132px; padding-right: 8px;
}
.pc-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 16px; }
.pc-meta { display: flex; gap: 16px; margin-top: auto; padding-top: 18px; font-size: 10.5px; letter-spacing: .10em; color: var(--text-2); }
.pc-enter {
  display: inline-flex; align-items: center; justify-content: space-between; gap: 18px;
  margin-top: 14px; padding: 13px 18px; width: 100%;
  background: var(--accent); color: var(--text-on-accent); border-radius: var(--r-sm);
  font-size: 11px; letter-spacing: .14em; font-weight: 600;
  transition: transform 260ms var(--ease-out), box-shadow 260ms, filter 260ms;
}
.pc-enter:hover { transform: translateY(-3px); box-shadow: 0 14px 30px rgba(47,79,232,.32); filter: brightness(1.06); }
.pc-close {
  position: absolute; top: -18px; right: -18px; z-index: 8;
  width: 38px; height: 38px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  background: var(--surface); color: var(--text); border: 1px solid var(--border-soft);
  box-shadow: 0 10px 26px rgba(0,0,0,.25); transform: translateZ(70px);
  transition: transform 240ms var(--ease-out), background 240ms;
}
.pc-close:hover { transform: translateZ(70px) rotate(90deg); background: var(--accent); color: var(--text-on-accent); }

.leaf-portal.open .portal-card.card3d-enter-active { transition: transform 460ms cubic-bezier(.16,.86,.24,1), opacity 400ms ease; }
.leaf-portal.open .portal-card.card3d-leave-active { transition: transform 260ms cubic-bezier(.5,0,.8,.3), opacity 240ms ease; }
.leaf-portal.open .portal-card.card3d-enter-from { transform: translateZ(-500px) rotateY(26deg) scale(.86); opacity: 0; }
.leaf-portal.open .portal-card.card3d-leave-to { transform: translateZ(-500px) rotateY(-26deg) scale(.86); opacity: 0; }
.leaf-portal.open .portal-card.card3d-enter-to,
.leaf-portal.open .portal-card.card3d-leave-from { transform: translateZ(0) rotateY(0) scale(1); opacity: 1; }

.portal-nav {
  position: absolute; bottom: 4vh; left: 50%; transform: translateX(-50%);
  display: flex; align-items: center; gap: 14px; z-index: 4;
  opacity: 0; transition: opacity 500ms ease 380ms;
}
.leaf-portal.open .portal-nav { opacity: 1; }
.pn-btn {
  width: 38px; height: 38px; display: flex; align-items: center; justify-content: center;
  color: rgba(255,255,255,.85); border: 1px solid rgba(255,255,255,.25); border-radius: 50%;
  transition: all 240ms;
}
.pn-btn:hover { background: rgba(255,255,255,.16); transform: scale(1.1); }
.pn-count { font-family: var(--font-display); font-size: 17px; color: #fff; letter-spacing: .1em; }
.pn-count i { font-style: normal; margin: 0 6px; opacity: .45; }
.pn-hint { margin-left: 14px; font-size: 9px; letter-spacing: .16em; color: rgba(255,255,255,.42); }

@media (max-width: 760px) {
  .portal-card { flex-direction: column; height: min(660px, 82vh); }
  .pc-cover { width: 100%; height: 38%; border-radius: 18px 18px 0 0; box-shadow: 0 12px 30px rgba(0,0,0,.18); }
  .pc-info { padding: 22px 24px 24px; }
  .pc-info h2 { font-size: 28px; }
  .pc-desc { max-height: 76px; }
  .pc-meta { padding-top: 12px; }
  .pn-hint { display: none; }
}
@media (max-width: 700px) {
  .forest { height: 440px; }
  .forest-label { left: 16px; top: 16px; font-size: 8px; }
  .forest-copy { left: 16px; bottom: 16px; width: min(220px, 60%); }
}
@media (prefers-reduced-motion: reduce) {
  .forest, .forest-tree, .portal-card, .veil { transition-duration: 80ms; }
  .leaf-enter-active .leaf-shape, .leaf-enter-from .leaf-shape { transition: none; transform: none; }
  .portal-dust, .shuttle, .shuttle-ring, .card3d-enter-active, .card3d-leave-active { animation: none; transition: none; }
}
</style>
