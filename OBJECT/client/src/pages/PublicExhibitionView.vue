<script setup>
import { computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { ArrowLeft, ArrowUpRight, LockKeyhole, ArrowDown } from 'lucide-vue-next'
import ThemeToggle from '@/components/ThemeToggle.vue'
import ExhibitionAudioBar from '@/components/ExhibitionAudioBar.vue'
import { useArchiveStore } from '@/stores/archive'
import { observeReveals } from '@/composables/useReveal'

const store = useArchiveStore()
const route = useRoute()
const exhibition = computed(() => store.exhibitions.find(e => e.slug === route.params.slug))
const isPreview = computed(() => route.query.preview === '1')
const visible = computed(() => exhibition.value && (exhibition.value.visibility === 'public' || isPreview.value))
const items = computed(() => exhibition.value ? exhibition.value.objectIds.map(id => store.objectById(id)).filter(Boolean) : [])
const fmt = (d) => d ? new Date(d).toLocaleDateString('zh-CN', { month: 'long', year: 'numeric' }) : ''
let timer
onMounted(() => {
  // 直接打开公开链接时也要把档案取回来，配乐与展品才不会是空的
  if (!store._loadedFor) store.loadFromServer()
  timer = window.setTimeout(() => observeReveals(document), 120)
})
onBeforeUnmount(() => clearTimeout(timer))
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

    <template v-if="visible">
      <div class="pub-player"><ExhibitionAudioBar :exhibition="exhibition" theme="light" /></div>
      <section class="pub-hero">
        <div class="pub-hero-text reveal">
          <span class="eyebrow">AN 展览 BY {{ store.user.displayName.toUpperCase() }} <span class="divider-dot">·</span> {{ fmt(exhibition.updatedAt).toUpperCase() }}</span>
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
        <figure v-for="(o, i) in items" :key="o.id" class="pub-figure reveal" :class="[`a-${o.aspect}`, i % 5 === 0 ? 'wide' : '']" :data-reveal-delay="(i % 4) * 70" v-parallax="0.3">
          <div class="pub-fig-media media" data-cursor="VIEW"><img :src="o.cover" :alt="o.title" loading="lazy" /></div>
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
          <div class="chapter-media media" v-parallax="0.35"><img :src="o.cover" :alt="o.title" loading="lazy" /></div>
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
          <p>Curated by {{ store.user.displayName }} · {{ fmt(exhibition.createdAt) }}</p>
          <RouterLink to="/app/dashboard" class="link-more">去逛逛档案 <ArrowUpRight :size="14" :stroke-width="1.6" /></RouterLink>
          <span class="pub-wordmark-small">OBJECT<span>.</span> YOUR WORLD, ARCHIVED.</span>
        </div>
      </footer>
    </template>

    <section v-else class="pub-locked">
      <LockKeyhole :size="30" :stroke-width="1.2" />
      <span class="eyebrow">访问受限</span>
      <h1 class="display">{{ exhibition ? '这场展览还是私密的。' : '没有找到这场展览' }}</h1>
      <p>{{ exhibition ? '主人还没有公开这场展览，也可能是链接被改回了私密。' : '这个链接没有指向 OBJECT. 里的展览。' }}</p>
      <RouterLink to="/app/dashboard" class="btn">回到 OBJECT. 首页 <ArrowUpRight :size="14" /></RouterLink>
    </section>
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

.pub-gallery { columns: 3; column-gap: clamp(20px, 2.6vw, 42px); padding: 60px var(--page-pad) 90px; }
.pub-figure { break-inside: avoid; margin-bottom: clamp(36px, 4vw, 64px); }
.pub-figure.wide { column-span: all; }
.pub-fig-media { border: 1px solid var(--border-soft); }
.pub-figure.a-portrait .pub-fig-media { aspect-ratio: 3 / 4; }
.pub-figure.a-square .pub-fig-media { aspect-ratio: 1; }
.pub-figure.a-landscape .pub-fig-media { aspect-ratio: 4 / 3; }
.pub-figure.wide .pub-fig-media { aspect-ratio: 21 / 9; }
.pub-fig-media img { transform: scale(1.001) translate(calc(var(--px, 0) * -5px), calc(var(--py, 0) * -5px)); }
.pub-figure:hover .pub-fig-media img { transform: scale(1.05) translate(calc(var(--px, 0) * -8px), calc(var(--py, 0) * -8px)); }
.pub-figure figcaption { padding-top: 16px; max-width: 420px; }
.fig-no { font-size: 9px; letter-spacing: 0.18em; color: var(--accent); }
.pub-figure h3 { font-size: clamp(24px, 2.6vw, 38px); line-height: 1.1; margin: 8px 0 8px; }
.pub-figure p { font-size: 12px; line-height: 1.8; color: var(--text-3); }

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

.pub-locked { min-height: calc(100vh - 68px); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; text-align: center; padding: 40px; }
.pub-locked > svg { color: var(--accent); }
.pub-locked h1 { font-size: clamp(40px, 6vw, 72px); }
.pub-locked p { font-size: 13px; color: var(--text-2); max-width: 420px; line-height: 1.8; }
.pub-locked .btn { margin-top: 12px; }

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
