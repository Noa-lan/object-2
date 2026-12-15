<script setup>
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeft, Plus, ChevronLeft, ChevronRight, ArrowUpRight, Pencil, Eye, BookOpen } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import { useAiAssistant } from '@/composables/useAiAssistant'
import ExhibitionGate from '@/components/ExhibitionGate.vue'
import ExhibitionAudioBar from '@/components/ExhibitionAudioBar.vue'

const store = useArchiveStore()
const router = useRouter()
const entered = ref(false)
const page = ref(0)
const flip = ref(0) // 0 静止 / 1 往后翻 / -1 往前翻
const flipFrom = ref(0)
const flipTo = ref(0)
const tilt = ref({ x: 0, y: 0 })
const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const list = computed(() => store.exhibitions)
const count = computed(() => list.value.length)
const shownIndex = computed(() => flip.value ? flipTo.value : page.value)
const current = computed(() => list.value[shownIndex.value])
const flippingItem = computed(() => list.value[flipFrom.value])
const items = computed(() => current.value
  ? current.value.objectIds.map(id => store.objectById(id)).filter(Boolean).slice(0, 4)
  : [])
const pageNo = computed(() => String(shownIndex.value + 1).padStart(2, '0'))
const totalNo = computed(() => String(Math.max(count.value, 1)).padStart(2, '0'))
const fmt = (d) => d ? new Date(d).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' }) : ''

const bookStyle = computed(() => ({
  transform: `rotateX(${tilt.value.x}deg) rotateY(${tilt.value.y}deg)`
}))

function turn(dir) {
  if (flip.value || count.value < 2) return
  const to = (page.value + dir + count.value) % count.value
  flipFrom.value = page.value
  flipTo.value = to
  flip.value = dir
  window.setTimeout(() => { page.value = to; flip.value = 0 }, reduce ? 80 : 780)
}
function onStageMove(e) {
  const r = e.currentTarget.getBoundingClientRect()
  tilt.value = {
    x: -((e.clientY - r.top) / r.height - 0.5) * 5,
    y: ((e.clientX - r.left) / r.width - 0.5) * 7
  }
}
function onStageLeave() { tilt.value = { x: 0, y: 0 } }

/* 拖拽翻页 */
let dragStart = 0, dragActive = false
function onDragDown(e) {
  if (e.target.closest('button, a')) return
  dragStart = e.clientX; dragActive = true
}
function onDragUp(e) {
  if (!dragActive) return
  dragActive = false
  const dx = e.clientX - dragStart
  if (dx < -55) turn(1)
  else if (dx > 55) turn(-1)
}
/* 滚轮翻页（节流） */
let wheelLock = 0
function onWheel(e) {
  if (Math.abs(e.deltaY) < 12 || Date.now() - wheelLock < 900) return
  wheelLock = Date.now()
  turn(e.deltaY > 0 ? 1 : -1)
}
function onKey(e) {
  if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); turn(1) }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); turn(-1) }
}
onMounted(() => { window.addEventListener('keydown', onKey); window.scrollTo(0, 0) })
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

function openExhibition() {
  if (!current.value) return
  if (current.value.visibility === 'public') router.push(`/exhibition/${current.value.slug}`)
  else router.push(`/exhibition/${current.value.slug}?preview=1`)
}
function editExhibition() {
  if (current.value) router.push(`/app/exhibitions/${current.value.id}/edit`)
}
function onEnter() {
  entered.value = true
  useAiAssistant().say('欢迎进入自己的小世界，嘻嘻', { force: true })
}
</script>

<template>
  <ExhibitionGate v-if="!entered" @enter="onEnter" />

  <Teleport to="body">
    <div v-if="entered" class="world">
      <div class="world-ambient"></div>
      <div class="world-spot"></div>
      <span class="world-outline">EXHIBITION</span>
      <span class="world-grain"></span>

      <header class="world-top">
        <button class="world-back" @click="router.push('/app/dashboard')"><ArrowLeft :size="15" :stroke-width="1.6" /> 离开这个空间</button>
        <span class="world-title"><BookOpen :size="14" :stroke-width="1.5" /> 一间自己的展厅 <span class="divider-dot">/</span> {{ pageNo }} OF {{ totalNo }}</span>
        <div class="world-actions">
          <button class="world-new" @click="store.openModal('exhibition')"><Plus :size="14" :stroke-width="1.8" /> 新建展览</button>
        </div>
      </header>

      <!-- 书本舞台 -->
      <main class="book-stage" @pointermove="onStageMove" @pointerleave="onStageLeave"
        @pointerdown="onDragDown" @pointerup="onDragUp" @wheel="onWheel">
        <div class="book" :style="bookStyle">
          <span class="book-edges"></span>
          <div class="book-spread">
            <!-- 左页：封面 -->
            <section class="page page-left">
              <template v-if="current">
                <div class="page-picture"><img :src="current.cover" alt="" @error="($event.target.style.visibility = 'hidden')" /></div>
                <span class="page-pic-label">封面 <span class="divider-dot">·</span> {{ current.layout === 'editorial' ? 'EDITORIAL' : 'GALLERY' }}</span>
              </template>
              <template v-else>
                <div class="page-picture blank"></div>
                <span class="page-pic-label">空白的第一页</span>
              </template>
              <span class="page-folio">{{ pageNo }}</span>
            </section>
            <!-- 右页：内容 -->
            <section class="page page-right">
              <template v-if="current">
                <span class="page-eyebrow">AN 展览 <span class="divider-dot">·</span> {{ fmt(current.updatedAt) }}</span>
                <h1 class="page-title">{{ current.title }}<span class="pd">.</span></h1>
                <p class="page-sub">{{ current.subtitle }}</p>
                <p class="page-desc">{{ current.description || '挑一组物件，定好顺序，再给它一种语气。' }}</p>
                <div class="page-items">
                  <div v-for="o in items" :key="o.id" class="page-thumb"><img :src="o.cover" alt="" @error="($event.target.style.visibility = 'hidden')" /></div>
                  <span v-if="!items.length" class="page-no-items">这一页还没有放进展品</span>
                </div>
                <div class="page-meta">{{ String(current.objectIds.length).padStart(2, '0') }} 件物件 <span class="divider-dot">·</span> {{ current.visibility === 'public' ? '已公开' : '私密草稿' }} <span class="divider-dot">·</span> <span class="page-sound-note">♪ {{ current.audio ? (current.audio.name || '一段氛围音') : '没有配乐' }}</span></div>
                <div class="page-cta">
                  <button class="page-enter" @click="openExhibition">走进展览 <ArrowUpRight :size="15" :stroke-width="1.7" /></button>
                  <button class="page-edit" title="编辑展览" @click="editExhibition"><Pencil :size="14" :stroke-width="1.6" /></button>
                </div>
              </template>
              <template v-else>
                <span class="page-eyebrow">A ROOM OF YOUR OWN</span>
                <h1 class="page-title blank-title">还没有展览<span class="pd">.</span></h1>
                <p class="page-desc">这本册子还是空的。挑一组物件，写下第一页，之后每翻一页就是一间新的房间。</p>
                <button class="page-enter" @click="store.openModal('exhibition')">写下第一页 <Plus :size="15" :stroke-width="1.7" /></button>
              </template>
              <span class="page-folio right">{{ pageNo }}</span>
            </section>
          </div>

          <!-- 翻动的书页 -->
          <div v-if="flip" :key="flipFrom + '-' + flipTo" class="book-flip" :class="flip === 1 ? 'to-next' : 'to-prev'">
            <div class="flip-face front">
              <img v-if="flippingItem" :src="flippingItem.cover" alt="" @error="($event.target.style.visibility = 'hidden')" />
              <span class="flip-shade"></span>
              <span class="flip-folio">{{ String(flipFrom + 1).padStart(2, '0') }}</span>
            </div>
            <div class="flip-face back"><span class="flip-back-mark">OBJECT.</span></div>
          </div>
          <span class="book-spine"></span>
        </div>
        <span class="book-shadow"></span>
      </main>

      <div class="world-sound"><ExhibitionAudioBar :exhibition="current" theme="dark" /></div>

      <footer class="world-bottom">
        <button class="turn-btn" :disabled="count < 2" @click="turn(-1)"><ChevronLeft :size="17" :stroke-width="1.6" /></button>
        <div class="turn-info">
          <div class="turn-dots">
            <button v-for="(e, i) in list" :key="e.id" :class="{ on: i === shownIndex }" :title="e.title" @click="!flip && (page = i)"></button>
            <span v-if="!count" class="dot-empty"></span>
          </div>
          <span class="turn-hint">拖动书页 · 滚轮 · ← → 翻页</span>
        </div>
        <button class="turn-btn" :disabled="count < 2" @click="turn(1)"><ChevronRight :size="17" :stroke-width="1.6" /></button>
      </footer>
    </div>
  </Teleport>
</template>

<style scoped>
.world {
  position: fixed; inset: 0; z-index: 6400; overflow: hidden;
  background: radial-gradient(ellipse at 50% 42%, #1a2348 0%, #0b1026 52%, #05070f 100%);
  color: #f2f4ff; opacity: 1; pointer-events: auto;
  animation: world-in 620ms var(--ease-out) both;
}
@keyframes world-in { from { transform: scale(1.025); } to { transform: scale(1); } }
.world-ambient {
  position: absolute; inset: 0; z-index: 0; pointer-events: none;
  background: radial-gradient(ellipse at 50% 100%, rgba(120,150,255,.16), transparent 62%);
}
.world-spot {
  position: absolute; left: 50%; top: 44%; z-index: 0; width: 900px; height: 700px;
  transform: translate(-50%, -50%); pointer-events: none;
  background: radial-gradient(ellipse, rgba(150,175,255,.13), transparent 66%);
}
.world-outline {
  position: absolute; left: 50%; top: 46%; transform: translate(-50%, -50%); z-index: 0;
  font-family: var(--font-outline); font-size: clamp(120px, 20vw, 300px); line-height: 1;
  color: rgba(130,160,255,.055); white-space: nowrap; pointer-events: none;
}
.world-grain {
  position: absolute; inset: 0; z-index: 1; pointer-events: none; opacity: .18;
  background-image: radial-gradient(rgba(255,255,255,.32) .5px, transparent .5px);
  background-size: 4px 4px; mix-blend-mode: overlay;
}

.world-top {
  position: absolute; left: 0; right: 0; top: 0; z-index: 6;
  display: flex; align-items: center; justify-content: space-between; gap: 20px;
  padding: 26px clamp(22px, 4vw, 60px);
}
.world-back, .world-new {
  display: inline-flex; align-items: center; gap: 8px; height: 34px; padding: 0 14px;
  font-size: 10.5px; letter-spacing: .08em; color: rgba(226,232,255,.8);
  border: 1px solid rgba(160,185,255,.24); border-radius: 100px; background: rgba(255,255,255,.04);
  cursor: pointer; transition: all var(--t-micro) var(--ease);
}
.world-back:hover, .world-new:hover { color: #fff; border-color: rgba(190,205,255,.7); background: rgba(130,160,255,.18); }
.world-title { display: inline-flex; align-items: center; gap: 9px; font-family: var(--font-poster); font-size: 10px; letter-spacing: .18em; color: rgba(200,214,255,.62); }

/* ---------- 书本 ---------- */
.book-stage {
  position: absolute; left: 0; right: 0; top: 50%; transform: translateY(-50%); z-index: 3;
  height: min(66vh, 620px); display: grid; place-items: center;
  perspective: 2200px; touch-action: pan-y;
}
.book {
  position: relative; width: min(1020px, 86vw); height: min(58vh, 540px);
  transform-style: preserve-3d; transition: transform 520ms var(--ease-out);
}
.book-shadow {
  position: absolute; left: 50%; bottom: -46px; transform: translateX(-50%);
  width: min(1000px, 82vw); height: 70px; border-radius: 50%;
  background: radial-gradient(ellipse, rgba(0,0,0,.55), transparent 70%); filter: blur(16px);
}
.book-edges {
  position: absolute; inset: 6px -8px -8px 8px; border-radius: 3px;
  background: repeating-linear-gradient(90deg, #d9d5c8 0 2px, #f7f4ea 2px 4px);
  box-shadow: 0 18px 44px rgba(0,0,0,.45);
}
.book-spread { position: absolute; inset: 0; display: grid; grid-template-columns: 1fr 1fr; border-radius: 2px; overflow: hidden; box-shadow: 0 22px 60px rgba(0,0,0,.5); }
.page {
  position: relative; padding: clamp(22px, 3vw, 42px); overflow: hidden;
  background: linear-gradient(105deg, #fdfbf4, #f2eee1);
  color: #1a1c26;
}
.page-left {
  background: linear-gradient(265deg, #fdfbf4, #ece7d8);
  box-shadow: inset -26px 0 40px -28px rgba(40,30,10,.55);
  display: flex; flex-direction: column;
}
.page-right { box-shadow: inset 26px 0 40px -28px rgba(40,30,10,.5); display: flex; flex-direction: column; }
.page-picture { position: relative; flex: 1; min-height: 0; overflow: hidden; background: #ded8c8; }
.page-picture img { width: 100%; height: 100%; object-fit: cover; }
.page-picture.blank { background: repeating-linear-gradient(45deg, #eee9db, #eee9db 10px, #e8e2d2 10px, #e8e2d2 20px); }
.page-pic-label { display: block; margin-top: 12px; font-size: 9px; letter-spacing: .16em; color: #7b7566; }
.page-folio { position: absolute; bottom: 16px; left: 22px; font-family: var(--font-poster); font-size: 11px; color: #a29b89; }
.page-folio.right { left: auto; right: 22px; }
.page-eyebrow { font-family: var(--font-poster); font-size: 9px; letter-spacing: .2em; color: #8a8372; }
.page-title { font-family: var(--font-brush); font-weight: 400; font-size: clamp(30px, 3.6vw, 54px); line-height: 1.18; margin: 14px 0 6px; }
.page-title .pd { font-family: var(--font-poster); color: #2f4fe8; }
.blank-title { font-size: clamp(26px, 3vw, 42px); }
.page-sub { font-family: var(--font-display); font-style: italic; font-size: 17px; color: #6a6455; margin-bottom: 14px; }
.page-desc { font-size: 12px; line-height: 1.9; color: #55503f; max-width: 400px; margin: 0 0 16px; }
.page-items { display: flex; gap: 8px; align-items: center; min-height: 54px; }
.page-thumb { width: 46px; height: 54px; overflow: hidden; background: #ded8c8; box-shadow: 0 3px 8px rgba(0,0,0,.12); }
.page-thumb img { width: 100%; height: 100%; object-fit: cover; }
.page-no-items { font-family: var(--font-hand); font-size: 14px; color: #968f7e; }
.page-meta { font-size: 9px; letter-spacing: .14em; color: #8a8372; margin-top: auto; padding-top: 14px; }
.page-sound-note { color: #2f4fe8; letter-spacing: .06em; }
.page-cta { display: flex; align-items: center; gap: 9px; margin-top: 14px; }
.page-enter {
  display: inline-flex; align-items: center; gap: 10px; height: 38px; padding: 0 18px;
  background: #1a2348; color: #f2f4ff; border: 0; border-radius: 100px;
  font-size: 11.5px; letter-spacing: .06em; cursor: pointer; transition: all var(--t-hover) var(--ease);
}
.page-enter:hover { background: #2f4fe8; gap: 16px; box-shadow: 0 8px 22px rgba(47,79,232,.35); }
.page-edit { width: 38px; height: 38px; display: grid; place-items: center; border: 1px solid #cfc8b6; border-radius: 100px; color: #6a6455; cursor: pointer; transition: all var(--t-micro); }
.page-edit:hover { color: #2f4fe8; border-color: #2f4fe8; }
.book-spine {
  position: absolute; left: 50%; top: 0; bottom: 0; width: 26px; transform: translateX(-50%); z-index: 4;
  background: linear-gradient(90deg, rgba(60,48,20,.28), rgba(255,255,255,.22) 45%, rgba(60,48,20,.26));
  pointer-events: none;
}

/* 翻动的书页 */
.book-flip {
  position: absolute; right: 0; top: 0; width: 50%; height: 100%; z-index: 5;
  transform-origin: left center; transform-style: preserve-3d; pointer-events: none;
}
.book-flip.to-next { animation: flip-next 760ms cubic-bezier(.42,0,.3,1) forwards; }
.book-flip.to-prev { animation: flip-prev 760ms cubic-bezier(.42,0,.3,1) forwards; }
@keyframes flip-next { from { transform: rotateY(0deg); } to { transform: rotateY(-178deg); } }
@keyframes flip-prev { from { transform: rotateY(-178deg); } to { transform: rotateY(0deg); } }
.flip-face { position: absolute; inset: 0; backface-visibility: hidden; overflow: hidden; }
.flip-face.front { background: linear-gradient(105deg, #fdfbf4, #ece7d8); box-shadow: inset 26px 0 40px -28px rgba(40,30,10,.5); }
.flip-face.front img { width: 100%; height: 100%; object-fit: cover; opacity: .9; }
.flip-shade { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(20,16,6,.42), transparent 40%); }
.flip-folio { position: absolute; right: 20px; bottom: 16px; font-family: var(--font-poster); font-size: 11px; color: #6a6455; }
.flip-face.back {
  transform: rotateY(180deg); background: linear-gradient(265deg, #f7f3e7, #e9e3d2);
  display: grid; place-items: center; box-shadow: -14px 0 34px rgba(0,0,0,.3);
}
.flip-back-mark { font-family: var(--font-poster); font-size: 20px; letter-spacing: .2em; color: rgba(90,84,68,.28); }

/* ---------- 展厅声音 ---------- */
.world-sound { position: absolute; right: clamp(22px, 4vw, 60px); bottom: 26px; z-index: 7; }
.world-sound :deep(.sb-warning) { color: rgba(210,220,255,.7); }

/* ---------- 底部翻页控件 ---------- */
.world-bottom {
  position: absolute; left: 0; right: 0; bottom: 26px; z-index: 6;
  display: flex; align-items: center; justify-content: center; gap: 30px;
}
.turn-btn {
  width: 42px; height: 42px; display: grid; place-items: center; border-radius: 50%;
  border: 1px solid rgba(160,185,255,.28); color: rgba(226,232,255,.8);
  background: rgba(255,255,255,.04); cursor: pointer; transition: all var(--t-micro) var(--ease);
}
.turn-btn:hover:not(:disabled) { color: #fff; border-color: rgba(190,205,255,.8); background: rgba(130,160,255,.2); transform: scale(1.08); }
.turn-btn:disabled { opacity: .3; cursor: not-allowed; }
.turn-info { display: flex; flex-direction: column; align-items: center; gap: 10px; }
.turn-dots { display: flex; align-items: center; gap: 8px; min-height: 8px; }
.turn-dots button { width: 7px; height: 7px; border-radius: 50%; border: 1px solid rgba(160,185,255,.4); background: transparent; cursor: pointer; transition: all var(--t-micro); }
.turn-dots button.on { background: #9db4ff; border-color: #9db4ff; box-shadow: 0 0 10px rgba(157,180,255,.8); transform: scale(1.3); }
.dot-empty { width: 7px; height: 7px; border-radius: 50%; background: rgba(160,185,255,.35); }
.turn-hint { font-family: var(--font-hand); font-size: 13px; letter-spacing: .06em; color: rgba(200,214,255,.55); }

@media (max-width: 900px) {
  .book { width: 92vw; height: min(56vh, 460px); }
  .page { padding: 20px; }
  .page-title { font-size: 28px; }
  .page-desc { font-size: 11px; }
  .world-title { display: none; }
}
@media (max-width: 620px) {
  .book { width: 88vw; height: 54vh; }
  .book-spread { grid-template-columns: 1fr; }
  .page-left { display: none; }
  .book-flip { width: 100%; }
  .book-spine { display: none; }
  .world-top { padding: 18px; }
  .world-bottom { bottom: 16px; gap: 16px; }
  .world-sound { right: 16px; bottom: 76px; }
}
@media (prefers-reduced-motion: reduce) {
  .book-flip { animation-duration: 90ms; }
  .world, .book { transition-duration: 100ms; }
}
</style>
