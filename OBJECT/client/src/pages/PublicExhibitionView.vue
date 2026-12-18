<script setup>
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { ArrowLeft, ArrowUpRight, LockKeyhole, ArrowDown, X } from 'lucide-vue-next'
import ThemeToggle from '@/components/ThemeToggle.vue'
import ExhibitionAudioBar from '@/components/ExhibitionAudioBar.vue'
import { useArchiveStore } from '@/stores/archive'
import { publicExhibitionApi } from '@/api'
import { observeReveals } from '@/composables/useReveal'

const store = useArchiveStore()
const route = useRoute()
/* ?u=<ownerId> 表示参观别人的公开展；不带则沿用自己档案里的展览（含编辑预览） */
const ownerId = computed(() => /^[0-9]{1,18}$/.test(String(route.query.u || '')) ? String(route.query.u) : '')
const remote = ref(null)
const loadError = ref('')
const loading = ref(Boolean(ownerId.value))
const exhibition = computed(() => remote.value?.exhibition || store.exhibitions.find(e => e.slug === route.params.slug))
const isPreview = computed(() => route.query.preview === '1')
const visible = computed(() => !loading.value && exhibition.value && (exhibition.value.visibility === 'public' || isPreview.value))
const items = computed(() => {
  if (remote.value) return remote.value.objects
  return exhibition.value ? (exhibition.value.objectIds || []).map(id => store.objectById(id)).filter(Boolean) : []
})
const curator = computed(() => remote.value?.owner?.displayName || store.user?.displayName || '')
const fmt = (d) => d ? new Date(d).toLocaleDateString('zh-CN', { month: 'long', year: 'numeric' }) : ''

let loadSeq = 0
async function loadRemote() {
  const seq = ++loadSeq
  const u = ownerId.value
  const slug = route.params.slug
  remote.value = null
  loadError.value = ''
  loading.value = true
  try {
    const data = await publicExhibitionApi.view(u, slug)
    if (seq !== loadSeq) return
    const ex = { ...data.exhibition }
    // 先渲染展品与文字：几 MB 的图片已经在这份响应里，配乐不必再挡在前面
    remote.value = { exhibition: ex, objects: data.objects || [], owner: data.owner || null }
    loading.value = false
    // 配乐本体异步补齐（失败就当安静展厅），url 内联进 audio 供声音引擎直接播放
    if (ex.audio?.kind === 'file' && ex.audio.mode === 'cloud') {
      publicExhibitionApi.audio(u, slug).then(a => {
        if (seq !== loadSeq || !remote.value) return
        remote.value.exhibition.audio = { ...remote.value.exhibition.audio, url: a.url }
      }).catch(() => { /* 取不到就当安静展厅 */ })
    }
  } catch (e) {
    if (seq !== loadSeq) return
    loadError.value = e?.message || '这个链接没有指向 OBJECT. 里的展览。'
  } finally {
    if (seq === loadSeq) loading.value = false
  }
}
watch([ownerId, () => route.params.slug], () => {
  if (ownerId.value) loadRemote()
  else { ++loadSeq; remote.value = null; loadError.value = ''; loading.value = false; if (!store._loadedFor) store.loadFromServer() }
})

/* 网格里的图缩小后，细节交给点击看大图：不牺牲原图可看性 */
const lightbox = ref(null)
function openLightbox(o) {
  if (!o?.cover) return
  lightbox.value = o
  document.body.style.overflow = 'hidden'
}
function closeLightbox() {
  lightbox.value = null
  document.body.style.overflow = ''
}
function onKey(e) { if (e.key === 'Escape') closeLightbox() }

let timer
onMounted(() => {
  // 参观别人的展走公开端点；自己的展仍从档案同步，配乐与展品才不会是空的
  if (ownerId.value) loadRemote()
  else if (!store._loadedFor) store.loadFromServer()
  timer = window.setTimeout(() => observeReveals(document), 120)
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  window.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
})
</script>

<template>
  <div class="public">
    <header class="pub-top">
      <RouterLink to="/app/dashboard" class="pub-wordmark">OBJECT<span>.</span></RouterLink>
      <span class="pub-top-label">展览 <span class="divider-dot">/</span> {{ exhibition?.slug || '—' }}</span>
      <div class="pub-top-right">
        <span v-if="isPreview && exhibition?.visibility !== 'public'" class="preview-badge">私密预览</span>
        <ThemeToggle />
        <RouterLink to="/app/exhibitions" class="pub-back"><ArrowLeft :size="14" :stroke-width="1.6" /> 返回 OBJECT.</RouterLink>
      </div>
    </header>

    <section v-if="loading" class="pub-loading" aria-live="polite">
      <span class="eyebrow">展览 <span class="divider-dot">/</span> {{ route.params.slug }}</span>
      <div class="pub-loading-mark"><span></span><span></span><span></span></div>
      <h1 class="display">正在布展…</h1>
      <p>正在把这场展览的展品与配乐送到你面前，请稍候。</p>
      <div class="pub-loading-track"><i></i></div>
    </section>

    <template v-else-if="visible">
      <div class="pub-player"><ExhibitionAudioBar :exhibition="exhibition" theme="light" /></div>
      <section class="pub-hero">
        <div class="pub-hero-text reveal">
          <span class="eyebrow">AN 展览 BY {{ curator.toUpperCase() }} <span class="divider-dot">·</span> {{ fmt(exhibition.updatedAt).toUpperCase() }}</span>
          <h1 class="display" v-parallax="0.25">{{ exhibition.title }}</h1>
          <p class="pub-sub display-italic">{{ exhibition.subtitle }}</p>
          <hr class="hairline" />
          <p class="pub-intro">{{ exhibition.description }}</p>
          <div class="pub-meta">
            <span>{{ String(items.length).padStart(2, '0') }} 件物件</span>
            <span class="divider-dot">·</span>
            <span>{{ exhibition.layout.toUpperCase() }} LAYOUT</span>
            <span class="divider-dot">·</span>
            <span>CURATED {{ fmt(exhibition.createdAt).toUpperCase() }}</span>
            <template v-if="exhibition.audio">
              <span class="divider-dot">·</span>
              <span class="pub-sound">♪ {{ exhibition.audio.name || '一段氛围音' }}</span>
            </template>
          </div>
          <span class="scroll-cue"><ArrowDown :size="15" :stroke-width="1.5" /> 向下滚动进入</span>
        </div>
        <div class="pub-hero-media reveal" :data-reveal-delay="120" v-parallax="0.35">
          <img :src="exhibition.cover" :alt="exhibition.title" />
          <span class="hero-caption">封面 <span class="divider-dot">·</span> {{ exhibition.title.toUpperCase() }}</span>
        </div>
      </section>

      <div class="pub-divider"><span>01 <span class="divider-dot">/</span> 展品</span><span class="rule"></span><span>{{ exhibition.layout.toUpperCase() }}</span></div>

      <!-- GALLERY LAYOUT -->
      <section v-if="exhibition.layout === 'gallery'" class="pub-gallery">
        <figure v-for="(o, i) in items" :key="o.id" class="pub-figure reveal" :class="`a-${o.aspect}`" :data-reveal-delay="(i % 4) * 70" v-parallax="0.3">
          <div class="pub-fig-media media" data-cursor="VIEW" role="button" tabindex="0" :aria-label="`看大图：${o.title}`"
            @click="openLightbox(o)" @keydown.enter="openLightbox(o)">
            <img :src="o.cover" :alt="o.title" loading="lazy" />
          </div>
          <figcaption>
            <span class="fig-no">{{ String(i + 1).padStart(2, '0') }} <span class="divider-dot">/</span> {{ o.type.toUpperCase() }}</span>
            <h3 class="display">{{ o.title }}</h3>
            <p>{{ o.description }}</p>
          </figcaption>
        </figure>
      </section>

      <!-- EDITORIAL LAYOUT -->
      <section v-else class="pub-editorial">
        <article v-for="(o, i) in items" :key="o.id" class="pub-chapter reveal" :class="{ reverse: i % 2 === 1 }">
          <div class="chapter-media media" data-cursor="VIEW" role="button" tabindex="0" :aria-label="`看大图：${o.title}`"
            v-parallax="0.35" @click="openLightbox(o)" @keydown.enter="openLightbox(o)">
            <img :src="o.cover" :alt="o.title" loading="lazy" />
          </div>
          <div class="chapter-copy">
            <span class="chapter-no">CHAPTER {{ String(i + 1).padStart(2, '0') }}</span>
            <span class="eyebrow">{{ o.type.toUpperCase() }} <span class="divider-dot">·</span> NO. {{ o.no }} <span class="divider-dot">·</span> ★ {{ o.rating || '—' }}</span>
            <h2 class="display">{{ o.title }}</h2>
            <p class="chapter-byline display-italic">{{ o.creator }}<span v-if="o.year"> · {{ o.year }}</span></p>
            <hr class="hairline" />
            <p class="chapter-desc">{{ o.description }}</p>
            <blockquote v-if="o.note" class="chapter-note">“{{ o.note }}”</blockquote>
          </div>
        </article>
      </section>

      <footer class="pub-footer">
        <div>
          <span class="eyebrow">展览结束</span>
          <h2 class="display">谢谢你<br /><em>来过这里。</em></h2>
        </div>
        <div class="pub-footer-right">
          <p>Curated by {{ curator }} · {{ fmt(exhibition.createdAt) }}</p>
          <RouterLink to="/app/dashboard" class="link-more">去逛逛档案 <ArrowUpRight :size="14" :stroke-width="1.6" /></RouterLink>
          <span class="pub-wordmark-small">OBJECT<span>.</span> YOUR WORLD, ARCHIVED.</span>
        </div>
      </footer>
    </template>

    <section v-else class="pub-locked">
      <LockKeyhole :size="30" :stroke-width="1.2" />
      <span class="eyebrow">访问受限</span>
      <h1 class="display">{{ exhibition ? '这场展览还是私密的。' : '没有找到这场展览' }}</h1>
      <p>{{ exhibition ? '主人还没有公开这场展览，也可能是链接被改回了私密。' : (loadError || '这个链接没有指向 OBJECT. 里的展览。') }}</p>
      <RouterLink to="/app/dashboard" class="btn">回到 OBJECT. 首页 <ArrowUpRight :size="14" /></RouterLink>
    </section>

    <!-- 小图网格的补充：点开看完整原图（Esc / 点遮罩 / 关闭按钮退出） -->
    <Teleport to="body">
      <div v-if="lightbox" class="pub-lightbox" @click.self="closeLightbox">
        <button class="lb-close" aria-label="关闭大图" @click="closeLightbox"><X :size="20" :stroke-width="1.6" /></button>
        <figure class="lb-figure">
          <img :src="lightbox.cover" :alt="lightbox.title" />
          <figcaption>
            <span class="lb-no">NO. {{ String(lightbox.no || '').padStart(3, '0') }} <span class="divider-dot">·</span> {{ String(lightbox.type || '').toUpperCase() }}</span>
            <h3 class="display">{{ lightbox.title }}</h3>
            <p v-if="lightbox.description">{{ lightbox.description }}</p>
          </figcaption>
        </figure>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.public { min-height: 100vh; background: var(--bg); }
.pub-player { position: fixed; right: clamp(16px, 3vw, 34px); bottom: clamp(16px, 3vw, 30px); z-index: 60; }
.pub-sound { color: var(--accent); }
@media (max-width: 640px) { .pub-player { right: 12px; bottom: 12px; } }
.pub-top { display: flex; align-items: center; justify-content: space-between; gap: 20px; height: 68px; padding: 0 var(--page-pad); border-bottom: 1px solid var(--border-soft); }
.pub-wordmark { font-family: var(--font-display); font-size: 28px; font-weight: 600; letter-spacing: -0.04em; }
.pub-wordmark span { color: var(--accent); }
.pub-top-label { font-size: 9px; letter-spacing: 0.2em; color: var(--text-3); }
.pub-top-right { display: flex; align-items: center; gap: 14px; }
.preview-badge { font-size: 9px; font-weight: 600; letter-spacing: 0.16em; color: var(--accent); border: 1px solid var(--accent-line); padding: 5px 9px; border-radius: 2px; }
.pub-back { display: inline-flex; align-items: center; gap: 7px; font-size: 9px; font-weight: 600; letter-spacing: 0.14em; color: var(--text-2); transition: color var(--t-micro), gap var(--t-micro); }
.pub-back:hover { color: var(--accent); gap: 11px; }

.pub-hero { display: grid; grid-template-columns: 1fr 1.08fr; gap: clamp(30px, 5vw, 90px); padding: clamp(50px, 7vw, 110px) var(--page-pad) clamp(50px, 6vw, 90px); align-items: center; }
.pub-hero-text h1 { font-size: clamp(58px, 7.4vw, 116px); line-height: 0.94; margin: 22px 0 10px; letter-spacing: -0.04em; }
.pub-sub { font-size: clamp(19px, 2vw, 26px); color: var(--text-2); }
.pub-hero-text .hairline { width: 70px; margin: 32px 0 26px; background: var(--accent); }
.pub-intro { font-size: 14px; line-height: 1.95; color: var(--text-2); max-width: 480px; }
.pub-meta { display: flex; align-items: center; gap: 9px; flex-wrap: wrap; margin-top: 34px; font-size: 9px; letter-spacing: 0.16em; color: var(--text-3); }
.scroll-cue { display: inline-flex; align-items: center; gap: 9px; margin-top: 58px; font-size: 9px; letter-spacing: 0.2em; color: var(--accent); }
.pub-hero-media { position: relative; }
.pub-hero-media img { width: 100%; aspect-ratio: 4 / 5; object-fit: cover; border: 1px solid var(--border-soft); transform: scale(1.001) translate(calc(var(--px, 0) * -6px), calc(var(--py, 0) * -6px)); transition: transform 800ms var(--ease-out), filter var(--t-hover); filter: var(--img-filter); }
.pub-hero-media:hover img { transform: scale(1.025) translate(calc(var(--px, 0) * -9px), calc(var(--py, 0) * -9px)); }
.hero-caption { position: absolute; right: 0; bottom: -24px; font-size: 9px; letter-spacing: 0.14em; color: var(--text-3); }

.pub-divider { display: flex; align-items: center; gap: 20px; padding: 0 var(--page-pad); font-size: 9px; letter-spacing: 0.2em; color: var(--text-3); }
.pub-divider .rule { flex: 1; height: 1px; background: var(--border); }

/* 展品网格：桌面四列、更紧的间距，单图不再占满一屏；细节交给点击看大图 */
.pub-gallery { columns: 4; column-gap: clamp(14px, 1.8vw, 26px); padding: 48px var(--page-pad) 80px; }
.pub-figure { break-inside: avoid; margin-bottom: clamp(22px, 2.4vw, 38px); }
.pub-fig-media { border: 1px solid var(--border-soft); cursor: zoom-in; }
.pub-figure.a-portrait .pub-fig-media { aspect-ratio: 3 / 4; }
.pub-figure.a-square .pub-fig-media { aspect-ratio: 1; }
.pub-figure.a-landscape .pub-fig-media { aspect-ratio: 4 / 3; }
.pub-fig-media img { transform: scale(1.001) translate(calc(var(--px, 0) * -5px), calc(var(--py, 0) * -5px)); }
.pub-figure:hover .pub-fig-media img { transform: scale(1.05) translate(calc(var(--px, 0) * -8px), calc(var(--py, 0) * -8px)); }
.pub-figure figcaption { padding-top: 11px; max-width: 320px; }
.fig-no { font-size: 9px; letter-spacing: 0.18em; color: var(--accent); }
.pub-figure h3 { font-size: clamp(17px, 1.5vw, 24px); line-height: 1.15; margin: 6px 0 6px; }
.pub-figure p { font-size: 11px; line-height: 1.7; color: var(--text-3); }
.chapter-media { cursor: zoom-in; }

.pub-editorial { padding: 30px var(--page-pad) 60px; }
.pub-chapter { display: grid; grid-template-columns: 1.15fr 0.85fr; gap: clamp(34px, 6vw, 100px); align-items: center; padding: clamp(50px, 7vw, 110px) 0; border-bottom: 1px solid var(--border-soft); }
.pub-chapter.reverse { grid-template-columns: 0.85fr 1.15fr; }
.pub-chapter.reverse .chapter-media { order: 2; }
.chapter-media { border: 1px solid var(--border-soft); overflow: hidden; }
.chapter-media img { aspect-ratio: 4 / 3; object-fit: cover; transform: scale(1.001) translate(calc(var(--px, 0) * -6px), calc(var(--py, 0) * -6px)); }
.pub-chapter:hover .chapter-media img { transform: scale(1.045) translate(calc(var(--px, 0) * -9px), calc(var(--py, 0) * -9px)); }
.chapter-no { display: block; font-family: var(--font-display); font-size: 30px; color: var(--accent); margin-bottom: 20px; }
.chapter-copy h2 { font-size: clamp(38px, 4.6vw, 68px); line-height: 1.02; margin: 14px 0 6px; }
.chapter-byline { font-size: 19px; color: var(--text-2); }
.chapter-copy .hairline { width: 56px; background: var(--accent); margin: 26px 0; }
.chapter-desc { font-size: 13.5px; line-height: 1.95; color: var(--text-2); }
.chapter-note { margin: 26px 0 0; font-family: var(--font-display); font-style: italic; font-size: 19px; line-height: 1.6; color: var(--text); border-left: 2px solid var(--accent); padding-left: 18px; }

.pub-footer { display: flex; align-items: flex-end; justify-content: space-between; gap: 40px; padding: 80px var(--page-pad) 60px; border-top: 1px solid var(--border-soft); }
.pub-footer h2 { font-size: clamp(38px, 5vw, 72px); line-height: 1.02; margin-top: 16px; }
.pub-footer h2 em { color: var(--accent); }
.pub-footer-right { display: flex; flex-direction: column; align-items: flex-end; gap: 20px; }
.pub-footer-right p { font-size: 11.5px; color: var(--text-3); }
.pub-wordmark-small { font-size: 9px; letter-spacing: 0.2em; color: var(--text-3); }
.pub-wordmark-small span { color: var(--accent); }

.pub-loading { min-height: calc(100vh - 68px); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; text-align: center; padding: 40px; }
.pub-loading h1 { font-size: clamp(36px, 5vw, 64px); }
.pub-loading p { font-size: 13px; color: var(--text-2); max-width: 400px; line-height: 1.8; }
.pub-loading-mark { display: flex; gap: 8px; align-items: flex-end; height: 26px; }
.pub-loading-mark span { width: 3px; height: 10px; background: var(--accent); animation: pub-beat 1s ease-in-out infinite; }
.pub-loading-mark span:nth-child(2) { animation-delay: .15s; }
.pub-loading-mark span:nth-child(3) { animation-delay: .3s; }
@keyframes pub-beat { 0%, 100% { height: 8px; opacity: .45; } 50% { height: 24px; opacity: 1; } }
.pub-loading-track { width: 120px; height: 1px; background: var(--border); overflow: hidden; }
.pub-loading-track i { display: block; width: 40%; height: 100%; background: var(--accent); animation: pub-slide 1.4s ease-in-out infinite; }
@keyframes pub-slide { 0% { transform: translateX(-100%); } 100% { transform: translateX(300%); } }

.pub-locked { min-height: calc(100vh - 68px); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; text-align: center; padding: 40px; }
.pub-locked > svg { color: var(--accent); }
.pub-locked h1 { font-size: clamp(40px, 6vw, 72px); }
.pub-locked p { font-size: 13px; color: var(--text-2); max-width: 420px; line-height: 1.8; }
.pub-locked .btn { margin-top: 12px; }

/* ---------- 看大图 ---------- */
.pub-lightbox { position: fixed; inset: 0; z-index: 200; display: flex; align-items: center; justify-content: center; padding: clamp(20px, 4vw, 64px); background: color-mix(in srgb, var(--bg) 86%, transparent); backdrop-filter: blur(14px); }
.lb-close { position: absolute; top: clamp(16px, 3vw, 32px); right: clamp(16px, 3vw, 32px); width: 38px; height: 38px; display: grid; place-items: center; border: 1px solid var(--border-soft); border-radius: 50%; color: var(--text-2); background: var(--surface); }
.lb-close:hover { color: var(--accent); border-color: var(--accent); }
.lb-figure { display: flex; flex-direction: column; align-items: center; gap: 14px; max-width: min(92vw, 1200px); max-height: 92vh; margin: 0; }
.lb-figure img { max-width: 100%; max-height: 76vh; width: auto; height: auto; object-fit: contain; border: 1px solid var(--border-soft); box-shadow: 0 20px 70px color-mix(in srgb, var(--text) 18%, transparent); }
.lb-figure figcaption { text-align: center; max-width: 620px; }
.lb-no { font-size: 9px; letter-spacing: 0.18em; color: var(--text-3); }
.lb-figure h3 { font-size: clamp(22px, 3vw, 34px); margin: 8px 0 6px; }
.lb-figure p { font-size: 11.5px; line-height: 1.8; color: var(--text-3); }

@media (min-width: 1800px) { .pub-gallery { columns: 5; } }
@media (max-width: 1280px) { .pub-gallery { columns: 3; } }
@media (max-width: 1000px) {
  .pub-hero, .pub-chapter, .pub-chapter.reverse { grid-template-columns: 1fr; gap: 36px; }
  .pub-chapter.reverse .chapter-media { order: 0; }
  .pub-gallery { columns: 2; }
}
@media (max-width: 640px) {
  .pub-top-label, .pub-back { display: none; }
  .pub-gallery { columns: 1; }
  .pub-hero-text h1 { font-size: clamp(50px, 14vw, 76px); }
  .pub-footer { flex-direction: column; align-items: flex-start; }
  .pub-footer-right { align-items: flex-start; }
}
</style>
