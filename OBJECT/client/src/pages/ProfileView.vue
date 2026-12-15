<script setup>
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { ArrowUpRight, MapPin, CalendarDays, Pencil } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import CollectionCard from '@/components/CollectionCard.vue'

const store = useArchiveStore()
const router = useRouter()
const published = computed(() => store.exhibitions.filter(e => e.visibility === 'public'))
const featured = computed(() => store.collections.slice(0, 2))
const statItems = computed(() => [
  ['件物件', store.stats.objects], ['清单', store.stats.collections],
  ['展览', store.stats.exhibitions], ['记忆', store.stats.memories]
])

/* 四套本地字体：中文粗笔刷 / 中文细手札 / 英文粗印刷 / 经典衬线，可实时切换名字的语气 */
const fontFaces = [
  { key: 'brush', label: '毛笔', hint: '香蕉宽毛刷灵感体' },
  { key: 'hand', label: '手札', hint: '乐米拾光手札体' },
  { key: 'poster', label: '印刷', hint: 'Chunk Five Print' },
  { key: 'serif', label: '衬线', hint: 'Cormorant Garamond' }
]
const fontFamily = {
  brush: 'var(--font-brush)', hand: 'var(--font-hand)',
  poster: 'var(--font-poster)', serif: 'var(--font-display)'
}
const activeFont = ref(0)
const nameFont = computed(() => fontFamily[fontFaces[activeFont.value].key])

/* 多层视差 / 头像 3D 倾斜 / 跟随光斑 */
const hero = ref(null)
const px = ref(0)
const py = ref(0)
const tilt = ref({ x: 0, y: 0 })
const glare = ref({ x: 50, y: 50 })
const heroStyle = computed(() => ({ '--px': px.value, '--py': py.value }))
const tiltStyle = computed(() => ({
  transform: `rotateX(${tilt.value.x}deg) rotateY(${tilt.value.y}deg) translate3d(${px.value * 9}px, ${py.value * 9}px, 0)`
}))
const glareStyle = computed(() => ({
  background: `radial-gradient(circle at ${glare.value.x}% ${glare.value.y}%, rgba(255,255,255,.42), transparent 55%)`
}))
const heroGlow = computed(() => ({
  transform: `translate3d(${px.value * 34}px, ${py.value * 26}px, 0)`
}))
const layerStyle = (f) => ({ transform: `translate3d(${px.value * f}px, ${py.value * f}px, 0)` })

function onHeroMove(e) {
  const r = hero.value?.getBoundingClientRect()
  if (!r) return
  px.value = ((e.clientX - r.left) / r.width) * 2 - 1
  py.value = ((e.clientY - r.top) / r.height) * 2 - 1
}
function onHeroLeave() {
  px.value = 0; py.value = 0
  tilt.value = { x: 0, y: 0 }
}
function onAvatarMove(e) {
  const r = e.currentTarget.getBoundingClientRect()
  const nx = (e.clientX - r.left) / r.width - 0.5
  const ny = (e.clientY - r.top) / r.height - 0.5
  tilt.value = { x: -ny * 12, y: nx * 15 }
  glare.value = { x: (nx + 0.5) * 100, y: (ny + 0.5) * 100 }
}
function onAvatarLeave() { tilt.value = { x: 0, y: 0 } }
function magnetic(e) {
  const r = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.28}px, ${(e.clientY - r.top - r.height / 2) * 0.32}px)`
}
function unmagnetic(e) { e.currentTarget.style.transform = '' }
</script>

<template>
  <div class="profile-page">
    <header ref="hero" class="prof-hero" :style="heroStyle" @pointermove="onHeroMove" @pointerleave="onHeroLeave">
      <span class="hero-glow" :style="heroGlow"></span>

      <!-- 头像排版：空心轮廓字 / 3D 相板 / 手札贴纸 / 印刷印章 / 准星 -->
      <div class="prof-avatar-wrap">
        <span class="avatar-ghost" :style="layerStyle(24)">O</span>
        <div class="avatar-tilt" :style="tiltStyle" @pointermove.stop="onAvatarMove" @pointerleave="onAvatarLeave">
          <div class="avatar-plate">
            <img :src="store.user.avatar" :alt="store.user.displayName" class="prof-avatar" />
            <span class="avatar-grid"></span>
            <span class="avatar-glare" :style="glareStyle"></span>
            <span class="avatar-frame"></span>
            <span class="avatar-frame second"></span>
          </div>
          <span class="avatar-sticker">私藏 · NO.001</span>
          <span class="avatar-stamp">O<span>.</span></span>
          <span class="avatar-cross c1"></span>
          <span class="avatar-cross c2"></span>
          <span class="avatar-cross c3"></span>
          <span class="avatar-cross c4"></span>
          <span class="avatar-side">PERSONAL ARCHIVE / 2024</span>
        </div>
        <span class="avatar-caption">图 / 像 <span class="divider-dot">·</span> 档案编号 001</span>
      </div>

      <div class="prof-main">
        <span class="eyebrow">PERSONAL 档案库 <span class="divider-dot">/</span> 我的</span>
        <div class="name-stage">
          <span class="name-ghost" :style="layerStyle(-16)">OBJECT</span>
          <h1 :key="activeFont" class="prof-name" :style="{ fontFamily: nameFont }">{{ store.user.displayName }}<span class="accent-text">.</span></h1>
          <span class="name-en" :style="layerStyle(-7)">A PERSONAL ARCHIVE</span>
        </div>
        <p class="prof-username">{{ store.user.username }}</p>
        <p class="prof-bio">{{ store.user.bio }}</p>

        <div class="font-lab">
          <span class="lab-label">字 · 换一种语气</span>
          <button v-for="(f, i) in fontFaces" :key="f.key" class="font-chip" :class="{ on: activeFont === i }"
            :style="{ fontFamily: fontFamily[f.key] }" @click="activeFont = i">{{ f.label }}</button>
          <span class="lab-hint">{{ fontFaces[activeFont].hint }}</span>
        </div>

        <div class="prof-meta">
          <span><MapPin :size="13" :stroke-width="1.6" /> {{ store.user.location }}</span>
          <span><CalendarDays :size="13" :stroke-width="1.6" /> Joined {{ store.user.joined }}</span>
        </div>
        <button class="btn btn-sm prof-edit" @pointermove="magnetic" @pointerleave="unmagnetic" @click="router.push('/app/settings')"><Pencil :size="13" :stroke-width="1.7" /> 编辑资料</button>
      </div>

      <div class="prof-stats">
        <div v-for="[label, val] in statItems" :key="label" class="prof-stat">
          <span class="stat-num">{{ String(val).padStart(2, '0') }}</span>
          <span class="eyebrow">{{ label }}</span>
        </div>
      </div>
    </header>

    <section class="prof-section">
      <div class="section-head"><div><span class="eyebrow">与世界分享的</span><h2 class="display">公开展览</h2></div>
        <RouterLink to="/app/exhibitions" class="link-more">管理展览 <ArrowUpRight :size="14" :stroke-width="1.6" /></RouterLink></div>
      <div v-if="published.length" class="prof-exh">
        <RouterLink v-for="e in published" :key="e.id" :to="`/exhibition/${e.slug}`" class="prof-exh-item" data-cursor="VIEW">
          <img :src="e.cover" alt="" loading="lazy" />
          <div><span class="status public"><span class="dot"></span>已公开</span><h3 class="display">{{ e.title }}</h3><p>{{ e.subtitle }}</p></div>
          <ArrowUpRight :size="18" :stroke-width="1.4" class="prof-exh-arrow" />
        </RouterLink>
      </div>
      <div v-else class="prof-none">还没有公开的内容，现在只有你能看到这份档案。</div>
    </section>

    <section class="prof-section">
      <div class="section-head"><div><span class="eyebrow">书架上</span><h2 class="display">精选清单</h2></div>
        <RouterLink to="/app/collections" class="link-more">全部清单 <ArrowUpRight :size="14" :stroke-width="1.6" /></RouterLink></div>
      <div class="prof-col"><CollectionCard v-for="(c, i) in featured" :key="c.id" :collection="c" :delay="i * 80" /></div>
    </section>
  </div>
</template>

<style scoped>
.profile-page { padding-top: 48px; }
.prof-hero {
  position: relative; display: grid; grid-template-columns: 232px 1fr auto;
  gap: clamp(28px, 3.6vw, 58px); align-items: start;
  padding-bottom: 58px; border-bottom: 1px solid var(--border-soft);
  perspective: 1100px; isolation: isolate;
}
.hero-glow {
  position: absolute; left: 32%; top: -120px; width: 520px; height: 460px; z-index: -1;
  background: radial-gradient(ellipse, color-mix(in srgb, var(--accent) 12%, transparent), transparent 68%);
  pointer-events: none; transition: transform 420ms var(--ease-out);
}

/* ---------- 头像 ---------- */
.prof-avatar-wrap { position: relative; width: 232px; height: 288px; }
.avatar-ghost {
  position: absolute; left: -54px; top: -78px; z-index: 0;
  font-family: var(--font-outline); font-size: 260px; line-height: 1;
  color: color-mix(in srgb, var(--accent) 20%, transparent);
  pointer-events: none; white-space: nowrap; transition: transform 520ms var(--ease-out);
}
.avatar-tilt {
  position: relative; width: 210px; height: 252px; margin: 14px 0 0 12px;
  transform-style: preserve-3d; transition: transform 480ms var(--ease-out);
  cursor: crosshair;
}
.avatar-plate { position: absolute; inset: 0; transform-style: preserve-3d; }
.prof-avatar {
  width: 100%; height: 100%; object-fit: cover; display: block;
  border: 1px solid var(--border-soft); border-radius: var(--r-sm);
  filter: var(--img-filter); transform: translateZ(0);
  transition: filter 420ms var(--ease), transform 420ms var(--ease);
}
.avatar-tilt:hover .prof-avatar { filter: saturate(1.12) contrast(1.04); transform: translateZ(16px); }
.avatar-grid {
  position: absolute; inset: 0; pointer-events: none; opacity: 0;
  background-image: linear-gradient(color-mix(in srgb, var(--accent) 34%, transparent) 1px, transparent 1px),
                    linear-gradient(90deg, color-mix(in srgb, var(--accent) 34%, transparent) 1px, transparent 1px);
  background-size: 26px 26px; transition: opacity 420ms var(--ease); mix-blend-mode: screen;
}
.avatar-tilt:hover .avatar-grid { opacity: .55; }
.avatar-glare {
  position: absolute; inset: 0; pointer-events: none; opacity: 0;
  transition: opacity 320ms var(--ease); mix-blend-mode: soft-light;
}
.avatar-tilt:hover .avatar-glare { opacity: 1; }
.avatar-frame {
  position: absolute; inset: 12px -12px -12px 12px; border: 1px solid var(--accent-line);
  border-radius: var(--r-sm); z-index: -1; transform: translateZ(-14px);
  transition: transform 480ms var(--ease-out), border-color 320ms var(--ease);
}
.avatar-frame.second { inset: 22px -22px -22px 22px; border-color: var(--border-soft); transform: translateZ(-28px); }
.avatar-tilt:hover .avatar-frame { transform: translateZ(-14px) translate(6px, -6px); border-color: var(--accent); }
.avatar-tilt:hover .avatar-frame.second { transform: translateZ(-28px) translate(-5px, 7px); }
.avatar-sticker {
  position: absolute; right: -34px; top: 34px; z-index: 3;
  font-family: var(--font-hand); font-size: 15px; letter-spacing: .04em;
  padding: 7px 14px; color: var(--accent); white-space: nowrap;
  background: color-mix(in srgb, var(--bg) 86%, var(--accent) 14%);
  border: 1px solid var(--accent-line); border-radius: 2px;
  transform: rotate(-9deg) translateZ(38px); box-shadow: 0 8px 22px rgba(0,0,0,.09);
  transition: transform 480ms var(--ease-out);
}
.avatar-tilt:hover .avatar-sticker { transform: rotate(-4deg) translate(4px, -6px) translateZ(52px); }
.avatar-stamp {
  position: absolute; left: -26px; bottom: -18px; z-index: 3;
  width: 62px; height: 62px; border-radius: 50%; display: grid; place-items: center;
  font-family: var(--font-poster); font-size: 24px; color: var(--accent);
  background: var(--bg); border: 1px solid var(--accent-line);
  box-shadow: inset 0 0 0 4px var(--bg), inset 0 0 0 5px var(--accent-line), 0 10px 24px rgba(0,0,0,.1);
  transform: rotate(-14deg) translateZ(46px); transition: transform 620ms var(--ease-out);
}
.avatar-stamp span { color: var(--text); }
.avatar-tilt:hover .avatar-stamp { transform: rotate(14deg) translateZ(60px); }
.avatar-cross { position: absolute; width: 12px; height: 12px; z-index: 2; opacity: .55; }
.avatar-cross::before, .avatar-cross::after { content: ''; position: absolute; background: var(--accent); }
.avatar-cross::before { left: 5px; top: 0; width: 1px; height: 12px; }
.avatar-cross::after { top: 5px; left: 0; height: 1px; width: 12px; }
.avatar-cross.c1 { left: -8px; top: -8px; }
.avatar-cross.c2 { right: -8px; top: -8px; }
.avatar-cross.c3 { left: -8px; bottom: -8px; }
.avatar-cross.c4 { right: -8px; bottom: -8px; }
.avatar-side {
  position: absolute; right: -30px; top: 84px; font-family: var(--font-outline);
  font-size: 13px; letter-spacing: .1em; color: var(--text-3);
  writing-mode: vertical-rl; transform: translateZ(20px);
}
.avatar-caption {
  position: absolute; left: 12px; bottom: -4px; font-size: 9px;
  letter-spacing: .16em; color: var(--text-3);
}

/* ---------- 名字与字体混排 ---------- */
.prof-main { position: relative; min-width: 0; padding-top: 4px; }
.name-stage { position: relative; margin: 12px 0 0; }
.name-ghost {
  position: absolute; left: -12px; top: -54px; z-index: 0;
  font-family: var(--font-outline); font-size: clamp(58px, 7.2vw, 108px);
  line-height: 1; letter-spacing: -.02em; white-space: nowrap;
  color: color-mix(in srgb, var(--accent) 9%, transparent);
  pointer-events: none; transition: transform 520ms var(--ease-out);
}
.prof-name {
  position: relative; z-index: 1; font-size: clamp(58px, 6.6vw, 96px);
  line-height: 1.12; margin: 0; font-weight: 400; letter-spacing: .01em;
  animation: font-pop 420ms var(--ease-out);
}
@keyframes font-pop { from { transform: scale(.965) translateY(5px); } to { transform: scale(1) translateY(0); } }
.name-en {
  display: block; margin-top: 6px; font-family: var(--font-poster);
  font-size: 11px; letter-spacing: .22em; color: var(--text-3);
  transition: transform 520ms var(--ease-out);
}
.prof-username { font-family: var(--font-hand); font-size: 19px; letter-spacing: .06em; color: var(--accent); margin-top: 12px; }
.prof-bio { font-family: var(--font-hand); font-size: 16px; line-height: 2; color: var(--text-2); max-width: 520px; margin-top: 14px; }
.font-lab { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 22px; }
.lab-label { font-size: 9px; letter-spacing: .18em; color: var(--text-3); margin-right: 4px; }
.font-chip {
  height: 30px; padding: 0 12px; font-size: 13px; color: var(--text-2);
  border: 1px solid var(--border-soft); border-radius: 2px; background: transparent;
  transition: all var(--t-micro) var(--ease); cursor: pointer;
}
.font-chip:hover { color: var(--accent); border-color: var(--accent-line); transform: translateY(-2px); }
.font-chip.on { color: var(--bg); background: var(--accent); border-color: var(--accent); box-shadow: var(--glow); }
.lab-hint { font-size: 9.5px; letter-spacing: .1em; color: var(--text-3); margin-left: 6px; }
.prof-meta { display: flex; gap: 24px; flex-wrap: wrap; margin: 22px 0 20px; font-size: 10.5px; letter-spacing: .06em; color: var(--text-3); }
.prof-meta span { display: inline-flex; align-items: center; gap: 7px; }
.prof-edit { transition: transform 240ms var(--ease-out), color var(--t-micro), border-color var(--t-micro); }

/* ---------- 统计 ---------- */
.prof-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 24px 30px; padding-top: 14px; }
.prof-stat { display: flex; flex-direction: column; gap: 4px; cursor: default; transition: transform var(--t-hover) var(--ease); }
.prof-stat:hover { transform: translateY(-4px); }
.stat-num {
  font-family: var(--font-poster); font-size: 42px; line-height: 1; color: var(--text);
  transition: color var(--t-hover) var(--ease), transform var(--t-hover) var(--ease);
}
.prof-stat:hover .stat-num { color: var(--accent); transform: scale(1.09) rotate(-3deg); }

.prof-section { margin: 72px 0; animation: float-in 620ms var(--ease-out) both; }
@keyframes float-in { from { transform: translateY(14px); } to { transform: translateY(0); } }
.prof-exh { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.prof-exh-item { display: flex; align-items: center; gap: 18px; padding: 14px; background: var(--surface); border: 1px solid var(--border-soft); border-radius: var(--r-sm); transition: all var(--t-hover) var(--ease); }
.prof-exh-item:hover { border-color: var(--accent); transform: translateY(-3px); box-shadow: var(--shadow-hover); }
.prof-exh-item img { width: 84px; height: 84px; object-fit: cover; border-radius: 2px; filter: var(--img-filter); }
.prof-exh-item h3 { font-size: 26px; margin: 5px 0 2px; }
.prof-exh-item p { font-family: var(--font-display); font-style: italic; font-size: 14px; color: var(--text-3); }
.prof-exh-arrow { margin-left: auto; color: var(--text-3); flex-shrink: 0; transition: transform var(--t-hover), color var(--t-hover); }
.prof-exh-item:hover .prof-exh-arrow { color: var(--accent); transform: translate(3px, -3px); }
.prof-none { padding: 34px; background: var(--surface-2); border-radius: var(--r-sm); font-size: 12.5px; color: var(--text-3); text-align: center; }
.prof-col { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }

@media (max-width: 1180px) {
  .prof-hero { grid-template-columns: 210px 1fr; }
  .prof-stats { grid-column: 1 / -1; grid-template-columns: repeat(4, 1fr); border-top: 1px solid var(--border-soft); padding-top: 26px; }
}
@media (max-width: 720px) {
  .profile-page { padding-top: 30px; }
  .prof-hero { grid-template-columns: 1fr; }
  .prof-avatar-wrap { width: 200px; height: 262px; }
  .avatar-tilt { width: 180px; height: 216px; }
  .avatar-ghost { font-size: 200px; left: -34px; }
  .prof-stats { grid-column: auto; grid-template-columns: 1fr 1fr; }
  .prof-exh, .prof-col { grid-template-columns: 1fr; }
  .name-ghost { font-size: 62px; }
}
</style>
