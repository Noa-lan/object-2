<script setup>
import { ref, computed, onBeforeUnmount } from 'vue'
import { Scissors, ArrowDown } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import BaseModal from './BaseModal.vue'

const store = useArchiveStore()
const payload = computed(() => store.modal?.payload || {})
const card = computed(() => ({
  title: payload.value.title || '未命名档案',
  no: payload.value.no || '—',
  type: payload.value.type || 'RECORD',
  cover: payload.value.cover || '',
  meta: payload.value.meta || ''
}))

const phase = ref('idle') // idle | dragging | feeding | shredding | done
const pos = ref({ x: -64, y: 6 })
const tilt = ref(-5)
const slotHot = ref(false)
const cardEl = ref(null)
const slotEl = ref(null)
const strips = ref([])
const busy = computed(() => ['feeding', 'shredding', 'done'].includes(phase.value))
const running = computed(() => phase.value === 'shredding')

const holderStyle = computed(() => ({
  transform: `translate(-50%, 0) translate(${pos.value.x}px, ${pos.value.y}px) rotate(${tilt.value}deg)`
}))
const hint = computed(() => ({
  idle: '把这张档案卡拖进进料口，或者按下面的按钮',
  dragging: slotHot.value ? '松手，就会开始粉碎' : '再往进料口靠近一点',
  feeding: '纸张已送入，滚轮开始转动…',
  shredding: '正在粉碎，无法撤销',
  done: '已粉碎，档案已移除'
}[phase.value]))

const timers = []
const later = (fn, ms) => { timers.push(window.setTimeout(fn, ms)) }
onBeforeUnmount(() => timers.forEach(clearTimeout))

/* ---------- Drag the record into the slot ---------- */
let drag = null
function nearSlot(x, y) {
  const r = slotEl.value?.getBoundingClientRect()
  if (!r) return false
  return x > r.left - 25 && x < r.right + 25 && y > r.top - 28 && y < r.bottom + 34
}
function cardInSlot() {
  const c = cardEl.value?.getBoundingClientRect()
  const s = slotEl.value?.getBoundingClientRect()
  if (!c || !s) return false
  const cx = c.left + c.width / 2
  const cy = c.bottom - 14
  return cx > s.left - 30 && cx < s.right + 30 && cy > s.top - 46 && cy < s.bottom + 56
}
function onPointerDown(e) {
  if (phase.value !== 'idle' && phase.value !== 'dragging') return
  e.preventDefault()
  cardEl.value?.setPointerCapture?.(e.pointerId)
  drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: pos.value.x, oy: pos.value.y }
  phase.value = 'dragging'
}
function onPointerMove(e) {
  if (!drag || e.pointerId !== drag.id) return
  const dx = e.clientX - drag.sx
  const dy = e.clientY - drag.sy
  pos.value = { x: drag.ox + dx, y: drag.oy + dy }
  tilt.value = Math.max(-11, Math.min(11, -5 + dx * 0.02))
  slotHot.value = nearSlot(e.clientX, e.clientY) || cardInSlot()
}
function onPointerUp(e) {
  if (!drag) return
  drag = null
  if (nearSlot(e.clientX, e.clientY) || cardInSlot()) { begin() ; return }
  phase.value = 'idle'
  pos.value = { x: -64, y: 6 }
  tilt.value = -5
  slotHot.value = false
}

/* ---------- Shred sequence ---------- */
function spawnStrips() {
  strips.value = Array.from({ length: 20 }, (_, i) => ({
    i,
    left: 4 + ((i * 37) % 88),
    delay: i * 45,
    w: 7 + (i % 3) * 3,
    h: 30 + (i % 4) * 8,
    rot: (i % 2 ? 1 : -1) * (4 + (i % 6) * 2),
    fall: 12 + (i % 5) * 14 + Math.floor(i / 7) * 8
  }))
}
function finish() {
  if (typeof payload.value.onConfirm === 'function') payload.value.onConfirm()
  store.closeModal()
}
function startFeed() {
  const s = slotEl.value?.getBoundingClientRect()
  const c = cardEl.value?.getBoundingClientRect()
  if (s && c) {
    pos.value = {
      x: pos.value.x + (s.left + s.width / 2) - (c.left + c.width / 2),
      y: pos.value.y + (s.top - 4) - c.bottom
    }
  }
  tilt.value = 0
  slotHot.value = false
  phase.value = 'feeding'
  later(() => {
    phase.value = 'shredding'
    spawnStrips()
    later(() => {
      phase.value = 'done'
      later(finish, 420)
    }, 1600)
  }, 520)
}
function begin() {
  if (busy.value) return
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduced) { finish(); return }
  startFeed()
}
function close() {
  if (busy.value) return
  store.closeModal()
}
</script>

<template>
  <BaseModal :title="payload.modalTitle || '碎纸机'" :subtitle="payload.modalSubtitle || '删除 · 不可撤销'" @close="close">
    <div class="shred" :class="`phase-${phase}`">
      <div class="shred-hint">
        <span class="eyebrow">SHRED-01 <span class="divider-dot">/</span> CROSS CUT</span>
        <p>{{ hint }}</p>
        <div class="progress"><i :class="{ on: running }"></i></div>
      </div>

      <div class="shred-stage">
        <!-- The record itself -->
        <div
          ref="cardEl" class="paper-holder" :class="{ dragging: phase === 'dragging' }"
          :style="holderStyle"
          @pointerdown="onPointerDown" @pointermove="onPointerMove"
          @pointerup="onPointerUp" @pointercancel="onPointerUp"
        >
          <div class="paper" :class="{ eaten: phase === 'shredding' || phase === 'done' }">
            <div class="paper-head"><span>OBJECT. ARCHIVE</span><span>NO. {{ card.no }}</span></div>
            <div class="paper-body">
              <img v-if="card.cover" :src="card.cover" :alt="card.title" />
              <div class="paper-text">
                <span class="paper-kicker">{{ card.type }}</span>
                <h4>{{ card.title }}</h4>
                <p>{{ card.meta }}</p>
              </div>
            </div>
            <div class="paper-lines"><i v-for="n in 3" :key="n" :style="{ width: `${[92, 76, 84][n - 1]}%` }"></i></div>
            <div class="paper-foot"><span>PRIVATE RECORD</span><span>DRAG ↘</span></div>
          </div>
        </div>

        <!-- Shredder -->
        <div class="machine" :class="{ running }">
          <div class="machine-head">
            <div class="brandline">
              <span class="brand">OBJECT.</span>
              <span class="model">SHRED-01 / CROSS CUT</span>
              <span class="lamp" :class="{ on: running }"></span>
            </div>
            <div ref="slotEl" class="slot" :class="{ hot: slotHot }">
              <span class="slot-label">FEED</span>
              <ArrowDown v-if="phase === 'idle'" :size="11" :stroke-width="1.8" class="slot-arrow" />
            </div>
          </div>
          <div class="machine-body">
            <div class="grill"></div>
            <span class="machine-mark">碎纸机</span>
            <div class="switch" :class="{ on: running }"><i></i></div>
          </div>
          <div class="out-slot"></div>
        </div>

        <!-- Bin -->
        <div class="bin">
          <span class="bin-label">SHREDDED <span class="divider-dot">·</span> 碎屑</span>
          <div
            v-for="s in strips" :key="s.i" class="strip"
            :style="{
              left: `${s.left}%`, width: `${s.w}px`, height: `${s.h}px`,
              '--d': `${s.delay}ms`, '--fall': `${s.fall}px`, '--rot': `${s.rot}deg`
            }"
          ></div>
        </div>
      </div>

      <p class="shred-note">此操作不可撤销 <span class="divider-dot">·</span> THIS CANNOT BE UNDONE</p>
    </div>

    <template #footer>
      <button class="btn" :disabled="busy" @click="close">取消</button>
      <button class="btn btn-primary" :disabled="busy" @click="begin">
        <Scissors :size="14" :stroke-width="1.8" /> {{ payload.confirmLabel || '送入碎纸机' }}
      </button>
    </template>
  </BaseModal>
</template>

<style scoped>
.shred-hint { text-align: center; margin-bottom: 6px; }
.shred-hint p { font-size: 13px; color: var(--text-2); margin-top: 8px; min-height: 22px; transition: color var(--t-micro); }
.phase-dragging .shred-hint p { color: var(--accent); }
.progress { width: 150px; height: 2px; margin: 9px auto 0; background: var(--border); overflow: hidden; }
.progress i { display: block; height: 100%; width: 0; background: var(--accent); }
.progress i.on { animation: fill 1600ms linear forwards; }
@keyframes fill { to { width: 100%; } }

.shred-stage { position: relative; height: 450px; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; }

/* ---------- Paper ---------- */
.paper-holder {
  position: absolute; top: 0; left: 50%; z-index: 4;
  width: 264px; cursor: grab; touch-action: none; user-select: none;
  transition: transform 520ms var(--ease-out);
}
.paper-holder.dragging { cursor: grabbing; transition: none; }
.paper {
  background: var(--surface); border: 1px solid var(--border-strong);
  border-radius: 2px; box-shadow: var(--shadow);
  padding: 10px 13px 9px; transform-origin: 50% 100%;
}
.paper-holder.dragging .paper { box-shadow: var(--shadow-hover); border-color: var(--accent-line); }
.paper.eaten { animation: eat 720ms var(--ease) forwards; }
@keyframes eat {
  0% { clip-path: inset(0 0 0 0); transform: translateY(0); opacity: 1; }
  80% { opacity: 1; }
  100% { clip-path: inset(0 0 100% 0); transform: translateY(54px); opacity: 0; }
}
.paper-head { display: flex; justify-content: space-between; font-size: 8px; font-weight: 600; letter-spacing: 0.16em; color: var(--text-3); }
.paper-body { display: flex; gap: 11px; align-items: center; margin: 9px 0 8px; }
.paper-body img { width: 46px; height: 54px; object-fit: cover; border: 1px solid var(--border-soft); flex-shrink: 0; }
.paper-text { min-width: 0; }
.paper-kicker { font-size: 8px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--accent); }
.paper-text h4 { font-family: var(--font-display); font-weight: 400; font-size: 23px; line-height: 1.15; margin: 3px 0 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.paper-text p { font-size: 9.5px; color: var(--text-3); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.paper-lines { display: flex; flex-direction: column; gap: 6px; }
.paper-lines i { height: 1px; background: var(--border); }
.paper-foot { display: flex; justify-content: space-between; margin-top: 9px; padding-top: 7px; border-top: 1px dashed var(--border); font-size: 8px; letter-spacing: 0.14em; color: var(--text-3); }
.paper-foot span:last-child { color: var(--accent); }

/* ---------- Machine ---------- */
.machine { width: min(100%, 430px); position: relative; z-index: 3; }
.machine.running { animation: shake 170ms linear infinite; }
@keyframes shake {
  0%, 100% { transform: translate(0, 0); }
  25% { transform: translate(-1px, 1px); }
  50% { transform: translate(1px, -1px); }
  75% { transform: translate(-1px, 0); }
}
.machine-head { padding: 8px 16px 11px; background: var(--surface); border: 1px solid var(--border-strong); border-radius: 4px 4px 0 0; }
.brandline { display: flex; align-items: center; gap: 10px; }
.brand { font-size: 10px; font-weight: 700; letter-spacing: 0.12em; }
.model { font-size: 8px; letter-spacing: 0.16em; color: var(--text-3); }
.lamp { width: 7px; height: 7px; border-radius: 50%; background: var(--border-strong); margin-left: auto; transition: background var(--t-micro); }
.lamp.on { background: var(--accent); box-shadow: 0 0 0 4px var(--accent-soft); animation: blink 500ms steps(2) infinite; }
@keyframes blink { 50% { opacity: 0.35; } }
.slot {
  width: 62%; height: 10px; margin: 10px auto 0; border-radius: 6px;
  background: var(--text); position: relative;
  box-shadow: inset 0 2px 3px rgba(0, 0, 0, 0.35), 0 0 0 3px var(--surface), 0 0 0 4px var(--border-strong);
  transition: background var(--t-micro), box-shadow var(--t-micro);
}
.slot.hot { background: var(--accent); box-shadow: inset 0 2px 3px rgba(0, 0, 0, 0.2), 0 0 0 3px var(--surface), 0 0 0 5px var(--accent-line), 0 8px 26px var(--accent-soft); }
.slot-label { position: absolute; top: -13px; left: 0; font-size: 7.5px; letter-spacing: 0.2em; color: var(--text-3); }
.slot-arrow { position: absolute; top: -15px; right: 0; color: var(--accent); animation: nudge 1.4s var(--ease) infinite; }
@keyframes nudge { 50% { transform: translateY(3px); } }
.machine-body { height: 78px; position: relative; overflow: hidden; border: 1px solid var(--border-strong); border-top: 0; background: var(--surface-2); }
.grill { position: absolute; inset: 12px 16px; background: repeating-linear-gradient(90deg, var(--border) 0 1px, transparent 1px 13px); opacity: 0.85; }
.machine-mark { position: absolute; left: 16px; bottom: 11px; font-size: 9px; letter-spacing: 0.24em; color: var(--text-3); }
.switch { position: absolute; right: 16px; bottom: 12px; width: 26px; height: 12px; border: 1px solid var(--border-strong); border-radius: 8px; background: var(--surface); }
.switch i { display: block; width: 8px; height: 8px; margin: 1px; border-radius: 50%; background: var(--text-3); transition: transform var(--t-micro), background var(--t-micro); }
.switch.on i { transform: translateX(14px); background: var(--accent); }
.out-slot { width: 62%; height: 5px; margin: 0 auto; background: var(--text); border-radius: 0 0 4px 4px; }

/* ---------- Bin ---------- */
.bin {
  width: min(100%, 430px); height: 96px; position: relative; z-index: 2; overflow: hidden;
  border: 1px dashed var(--border-strong); border-top: 0; border-radius: 0 0 4px 4px;
}
.bin-label { position: absolute; left: 12px; bottom: 8px; font-size: 8px; letter-spacing: 0.16em; color: var(--text-3); }
.strip {
  position: absolute; top: -4px; background: var(--surface); border: 1px solid var(--border-strong);
  border-radius: 1px; opacity: 0;
  animation: strip-fall 900ms var(--ease-out) var(--d) both;
}
.strip::after {
  content: ''; position: absolute; left: 3px; right: 3px; top: 5px; height: 1px;
  background: var(--border-strong); box-shadow: 0 4px 0 var(--border-strong), 0 8px 0 var(--border-strong);
  opacity: 0.75;
}
@keyframes strip-fall {
  0% { transform: translateY(-30px) rotate(0deg) scaleY(0.35); opacity: 0; }
  22% { opacity: 1; }
  100% { transform: translateY(var(--fall)) rotate(var(--rot)) scaleY(1); opacity: 0.96; }
}

.shred-note { text-align: center; margin-top: 9px; font-size: 9px; letter-spacing: 0.16em; color: var(--text-3); }

@media (max-width: 560px) {
  .shred-stage { height: 420px; }
  .paper-holder { width: 214px; }
  .paper { padding: 9px 11px 8px; }
  .paper-body { margin: 8px 0; }
  .paper-body img { width: 42px; height: 52px; }
  .paper-text h4 { font-size: 19px; }
  .paper-lines { gap: 4px; }
  .paper-lines i:nth-child(n+3) { display: none; }
  .paper-foot { margin-top: 8px; padding-top: 6px; }
  .machine-head { padding: 8px 12px 11px; }
  .slot { margin-top: 10px; }
  .machine-body { height: 72px; }
  .bin { height: 88px; }
}
</style>
