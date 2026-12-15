<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowUpRight, Star, Pencil, Plus } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'

const props = defineProps({
  object: { type: Object, required: true },
  variant: { type: String, default: 'masonry' }, // masonry | row | feature
  delay: { type: Number, default: 0 }
})
const store = useArchiveStore()
const aspect = computed(() => ({ portrait: '3 / 4', square: '1 / 1', landscape: '4 / 3' }[props.object.aspect] || '3 / 4'))
const fmtDate = (d) => d ? new Date(d).toLocaleDateString('zh-CN', { day: '2-digit', month: 'short', year: 'numeric' }) : ''
const stars = computed(() => '★'.repeat(Math.round(props.object.rating || 0)) + '☆'.repeat(Math.max(0, 5 - Math.round(props.object.rating || 0))))
</script>

<template>
  <article v-if="variant === 'row'" class="obj-row reveal" :data-reveal-delay="delay">
    <RouterLink :to="`/app/objects/${object.id}`" class="row-media media" data-cursor="VIEW">
      <img :src="object.cover" :alt="object.title" loading="lazy" />
    </RouterLink>
    <div class="row-info">
      <span class="eyebrow">OBJECT NO. {{ object.no }} <span class="divider-dot">·</span> {{ object.type }}</span>
      <RouterLink :to="`/app/objects/${object.id}`" class="row-title display">{{ object.title }}</RouterLink>
      <p class="row-desc truncate">{{ object.description || object.creator || '还没有写描述。' }}</p>
      <div class="row-foot">
        <span class="stars" :title="`评分 ${object.rating}/5`">{{ stars }}</span>
        <span class="meta">{{ fmtDate(object.collectedAt) }}</span>
        <span class="grow"></span>
        <button class="icon-btn" title="编辑物件" @click="store.openModal('object', { id: object.id })"><Pencil :size="15" /></button>
        <RouterLink :to="`/app/objects/${object.id}`" class="icon-btn" title="查看物件"><ArrowUpRight :size="16" /></RouterLink>
      </div>
    </div>
  </article>

  <article v-else class="obj-card reveal" :class="[`aspect-${object.aspect}`, `variant-${variant}`]" :data-reveal-delay="delay">
    <RouterLink :to="`/app/objects/${object.id}`" class="card-media media" data-cursor="VIEW" v-parallax="0.6" :style="{ aspectRatio: aspect }">
      <img :src="object.cover" :alt="object.title" loading="lazy" />
      <div class="card-shade"></div>
      <div class="card-actions">
        <button class="ca-btn" title="加入清单" @click.prevent="store.openModal('add-to-collection', { objectId: object.id })"><Plus :size="15" :stroke-width="1.8" /></button>
        <button class="ca-btn" title="编辑物件" @click.prevent="store.openModal('object', { id: object.id })"><Pencil :size="14" :stroke-width="1.8" /></button>
      </div>
      <div class="card-overlay">
        <span class="overlay-no">NO. {{ object.no }}</span>
        <span class="overlay-type">{{ object.type }}</span>
        <span class="overlay-rating"><Star :size="11" :stroke-width="1.8" /> {{ object.rating || '—' }}</span>
      </div>
    </RouterLink>
    <div class="card-caption">
      <RouterLink :to="`/app/objects/${object.id}`" class="card-title">{{ object.title }}</RouterLink>
      <div class="card-meta">
        <span>{{ object.type }}</span>
        <span class="divider-dot">·</span>
        <span>{{ fmtDate(object.collectedAt) }}</span>
        <span v-if="object.rating >= 4.5" class="card-star">★</span>
      </div>
    </div>
  </article>
</template>

<style scoped>
.obj-card { break-inside: avoid; margin-bottom: 30px; }
.card-media { display: block; border: 1px solid var(--border-soft); border-radius: var(--r-sm); }
.card-media img {
  transform: scale(1.001) translate(calc(var(--px, 0) * -5px), calc(var(--py, 0) * -5px));
}
.obj-card:hover .card-media img { transform: scale(1.055) translate(calc(var(--px, 0) * -7px), calc(var(--py, 0) * -7px)); }
.card-shade {
  position: absolute; inset: 0; z-index: 1; background: var(--image-scrim);
  opacity: 0; transition: opacity var(--t-hover) var(--ease); pointer-events: none;
}
.obj-card:hover .card-shade { opacity: 1; }
.card-actions {
  position: absolute; top: 12px; right: 12px; z-index: 2; display: flex; gap: 6px;
  opacity: 0; transform: translateY(-6px); transition: opacity var(--t-hover) var(--ease), transform var(--t-hover) var(--ease-out);
}
.obj-card:hover .card-actions { opacity: 1; transform: none; }
.ca-btn {
  width: 30px; height: 30px; display: flex; align-items: center; justify-content: center;
  background: var(--surface); color: var(--text); border: 1px solid var(--border-soft); border-radius: var(--r-sm);
  transition: background var(--t-micro), color var(--t-micro), transform var(--t-micro);
}
.ca-btn:hover { background: var(--accent); color: var(--text-on-accent); transform: translateY(-2px); }
.card-overlay {
  position: absolute; left: 14px; right: 14px; bottom: 13px; z-index: 2;
  display: flex; align-items: center; gap: 12px;
  font-size: 9px; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase; color: #f6f3ed;
  opacity: 0; transform: translateY(8px); transition: opacity var(--t-hover) var(--ease), transform var(--t-hover) var(--ease-out);
}
.obj-card:hover .card-overlay { opacity: 1; transform: none; }
.overlay-rating { margin-left: auto; display: inline-flex; align-items: center; gap: 5px; }
.card-caption { padding: 13px 2px 0; }
.card-title {
  display: block; font-family: var(--font-display); font-size: 20px; line-height: 1.2; letter-spacing: -0.015em;
  transition: color var(--t-micro);
}
.card-title:hover { color: var(--accent); }
.card-meta { display: flex; align-items: center; gap: 2px; margin-top: 5px; font-size: 10px; letter-spacing: 0.06em; color: var(--text-3); }
.card-star { margin-left: auto; color: var(--accent); font-size: 12px; }

/* List / row variant */
.obj-row {
  display: flex; align-items: center; gap: 22px; padding: 16px 0;
  border-bottom: 1px solid var(--border-soft);
}
.row-media { width: 96px; height: 76px; flex-shrink: 0; border-radius: var(--r-sm); border: 1px solid var(--border-soft); }
.row-media img { transition: transform var(--t-hover) var(--ease); }
.obj-row:hover .row-media img { transform: scale(1.09); }
.row-info { flex: 1; min-width: 0; }
.row-title { display: block; font-size: 23px; margin: 3px 0 3px; transition: color var(--t-micro); }
.row-title:hover { color: var(--accent); }
.row-desc { font-size: 12px; color: var(--text-3); max-width: 640px; }
.row-foot { display: flex; align-items: center; gap: 14px; margin-top: 6px; }
.stars { color: var(--accent); font-size: 11px; letter-spacing: 0.12em; }

@media (max-width: 640px) {
  .card-title { font-size: 18px; }
  .obj-card { margin-bottom: 22px; }
  .row-media { width: 72px; height: 62px; }
  .obj-row { gap: 14px; }
  .row-title { font-size: 19px; }
  .row-desc { display: none; }
}
</style>
