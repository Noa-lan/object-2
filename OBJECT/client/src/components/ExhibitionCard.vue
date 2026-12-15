<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowUpRight, Eye, Pencil } from 'lucide-vue-next'
defineProps({ exhibition: { type: Object, required: true }, delay: { type: Number, default: 0 } })
const fmt = (d) => d ? new Date(d).toLocaleDateString('zh-CN', { month: 'short', year: 'numeric' }) : ''
</script>

<template>
  <article class="exh-card reveal" :data-reveal-delay="delay">
    <RouterLink :to="`/app/exhibitions/${exhibition.id}/edit`" class="exh-media media" data-cursor="EDIT" v-parallax="0.45">
      <img :src="exhibition.cover" :alt="exhibition.title" loading="lazy" />
      <span class="exh-layout">{{ exhibition.layout === 'editorial' ? 'EDITORIAL' : 'GALLERY' }} LAYOUT</span>
    </RouterLink>
    <div class="exh-body">
      <span class="status" :class="{ public: exhibition.visibility === 'public' }">
        <span class="dot"></span>{{ exhibition.visibility === 'public' ? '已公开' : '私密草稿' }}
      </span>
      <h3 class="display">{{ exhibition.title }}</h3>
      <p class="exh-sub">{{ exhibition.subtitle }}</p>
      <div class="exh-foot">
        <span>{{ String(exhibition.objectIds.length).padStart(2, '0') }} 件物件 <span class="divider-dot">·</span> {{ fmt(exhibition.updatedAt) }}</span>
        <span class="grow"></span>
        <RouterLink v-if="exhibition.visibility === 'public'" :to="`/exhibition/${exhibition.slug}`" class="icon-btn" title="打开公开展览页"><Eye :size="16" :stroke-width="1.6" /></RouterLink>
        <RouterLink :to="`/app/exhibitions/${exhibition.id}/edit`" class="icon-btn" title="编辑展览"><Pencil :size="15" :stroke-width="1.6" /></RouterLink>
      </div>
    </div>
  </article>
</template>

<style scoped>
.exh-card { background: var(--surface); border: 1px solid var(--border-soft); border-radius: var(--r-sm); transition: border-color var(--t-hover), box-shadow var(--t-hover) var(--ease), transform var(--t-hover) var(--ease); }
.exh-card:hover { border-color: var(--border-strong); box-shadow: var(--shadow-hover); transform: translateY(-3px); }
.exh-media { display: block; aspect-ratio: 3 / 2; border-bottom: 1px solid var(--border-soft); }
.exh-media img { transform: scale(1.001) translate(calc(var(--px, 0) * -4px), calc(var(--py, 0) * -4px)); }
.exh-card:hover .exh-media img { transform: scale(1.06) translate(calc(var(--px, 0) * -6px), calc(var(--py, 0) * -6px)); }
.exh-layout { position: absolute; left: 14px; bottom: 13px; z-index: 2; font-size: 9px; font-weight: 600; letter-spacing: 0.18em; color: #f6f3ed; text-shadow: 0 1px 8px rgba(0,0,0,.4); }
.exh-body { padding: 20px 20px 14px; }
.exh-body h3 { font-size: clamp(25px, 2.1vw, 33px); margin: 10px 0 4px; }
.exh-sub { font-family: var(--font-display); font-style: italic; font-size: 16px; color: var(--text-2); line-height: 1.4; min-height: 44px; }
.exh-foot { display: flex; align-items: center; gap: 8px; margin-top: 16px; padding-top: 13px; border-top: 1px solid var(--border-soft); font-size: 9.5px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text-3); }
@media (max-width: 640px) { .exh-body { padding: 16px; } }
</style>
