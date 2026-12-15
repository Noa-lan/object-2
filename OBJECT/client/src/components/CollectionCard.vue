<script setup>
import { RouterLink } from 'vue-router'
import { ArrowUpRight } from 'lucide-vue-next'
defineProps({ collection: { type: Object, required: true }, delay: { type: Number, default: 0 } })
const fmt = (d) => d ? new Date(d).toLocaleDateString('zh-CN', { month: 'short', year: 'numeric' }) : ''
</script>

<template>
  <RouterLink :to="`/app/collections/${collection.id}`" class="col-card reveal" :data-reveal-delay="delay" data-cursor="VIEW">
    <div class="col-media media" v-parallax="0.5">
      <img :src="collection.cover" :alt="collection.title" loading="lazy" />
      <span class="col-count">{{ String(collection.objectIds.length).padStart(2, '0') }} 件物件</span>
    </div>
    <div class="col-body">
      <div class="col-title-row">
        <div>
          <span class="eyebrow">清单</span>
          <h3 class="display">{{ collection.title }}</h3>
        </div>
        <span class="col-arrow"><ArrowUpRight :size="19" :stroke-width="1.4" /></span>
      </div>
      <p class="col-desc">{{ collection.description }}</p>
      <div class="col-foot">
        <span>{{ collection.subtitle || '个人清单' }}</span>
        <span class="grow"></span>
        <span>UPDATED {{ fmt(collection.updatedAt) }}</span>
      </div>
    </div>
  </RouterLink>
</template>

<style scoped>
.col-card {
  display: block; background: var(--surface); border: 1px solid var(--border-soft); border-radius: var(--r-sm);
  transition: border-color var(--t-hover) var(--ease), box-shadow var(--t-hover) var(--ease), transform var(--t-hover) var(--ease);
}
.col-card:hover { border-color: var(--border-strong); box-shadow: var(--shadow-hover); transform: translateY(-3px); }
.col-media { aspect-ratio: 16 / 10; border-bottom: 1px solid var(--border-soft); }
.col-media img { transform: scale(1.001) translate(calc(var(--px, 0) * -4px), calc(var(--py, 0) * -4px)); }
.col-card:hover .col-media img { transform: scale(1.055) translate(calc(var(--px, 0) * -6px), calc(var(--py, 0) * -6px)); }
.col-count {
  position: absolute; left: 16px; bottom: 14px; z-index: 2;
  font-size: 9px; font-weight: 600; letter-spacing: 0.18em; color: #f6f3ed;
  padding: 5px 9px; background: rgba(20, 18, 15, 0.42); backdrop-filter: blur(4px); border-radius: 2px;
}
.col-body { padding: 22px 22px 18px; }
.col-title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.col-title-row h3 { font-size: clamp(24px, 2vw, 31px); margin-top: 6px; }
.col-arrow { color: var(--text-3); padding-top: 8px; transition: color var(--t-hover), transform var(--t-hover) var(--ease); }
.col-card:hover .col-arrow { color: var(--accent); transform: translate(4px, -4px); }
.col-desc { margin: 12px 0 20px; font-size: 12.5px; line-height: 1.75; color: var(--text-2); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.col-foot { display: flex; align-items: center; gap: 12px; padding-top: 14px; border-top: 1px solid var(--border-soft); font-size: 9.5px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text-3); }
.col-foot > span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (max-width: 640px) { .col-body { padding: 18px; } }
</style>
