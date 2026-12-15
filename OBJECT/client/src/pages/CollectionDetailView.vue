<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { ArrowLeft, ArrowUpRight, Plus, Pencil, Trash2, GripVertical, ArrowUp, ArrowDown, X } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import EmptyState from '@/components/EmptyState.vue'

const store = useArchiveStore()
const route = useRoute()
const router = useRouter()
const collection = computed(() => store.collectionById(route.params.id))
const items = computed(() => collection.value ? collection.value.objectIds.map(id => store.objectById(id)).filter(Boolean) : [])
const dragFrom = ref(-1)
const dragOver = ref(-1)

function remove(id) { store.removeFromCollection(route.params.id, id) }
function move(from, to) {
  if (to < 0 || to >= items.value.length) return
  store.reorderCollection(route.params.id, from, to)
}
function onDrop(e, index) {
  e.preventDefault()
  if (dragFrom.value >= 0 && dragFrom.value !== index) store.reorderCollection(route.params.id, dragFrom.value, index)
  dragFrom.value = -1; dragOver.value = -1
}
function shredCollection() {
  const c = collection.value
  store.openModal('shredder', {
    id: c.id,
    modalSubtitle: '删除清单 · 不可撤销',
    title: c.title,
    type: 'COLLECTION / 清单',
    cover: c.cover,
    meta: c.subtitle || `${c.objectIds.length} 件物件`,
    confirmLabel: '送入碎纸机',
    onConfirm: () => { store.deleteCollection(c.id); router.push('/app/collections') }
  })
}
</script>

<template>
  <div v-if="collection" class="col-detail">
    <div class="detail-nav reveal">
      <button class="back-link" @click="router.back()"><ArrowLeft :size="15" :stroke-width="1.6" /> 返回清单</button>
      <div class="detail-actions">
        <button class="btn btn-sm" @click="store.openModal('collection', { id: collection.id })"><Pencil :size="13" :stroke-width="1.7" /><span>编辑</span></button>
        <button class="icon-btn danger" title="送进碎纸机" @click="shredCollection"><Trash2 :size="16" :stroke-width="1.6" /></button>
      </div>
    </div>

    <header class="cd-hero reveal">
      <div class="cd-media media" v-parallax="0.4" data-cursor="VIEW">
        <img :src="collection.cover" :alt="collection.title" />
      </div>
      <div class="cd-info">
        <span class="eyebrow">清单 <span class="divider-dot">/</span> {{ String(items.length).padStart(2, '0') }} 件物件</span>
        <h1 class="display">{{ collection.title }}</h1>
        <p class="cd-sub display-italic">{{ collection.subtitle }}</p>
        <hr class="hairline" />
        <p class="cd-desc">{{ collection.description }}</p>
        <div class="cd-foot">
          <span class="meta">UPDATED {{ collection.updatedAt.toUpperCase() }}</span>
          <button class="btn btn-primary btn-sm" @click="store.openModal('pick-objects', { target: 'collection', id: collection.id })">
            <Plus :size="14" :stroke-width="1.8" /><span>添加物件</span>
          </button>
        </div>
      </div>
    </header>

    <section class="cd-list-section reveal">
      <div class="section-head">
        <div><span class="eyebrow">排列顺序</span><h2 class="display">这个清单里的物件</h2></div>
        <span class="meta">拖动排序 <span class="divider-dot">·</span> 顺序会自动保存</span>
      </div>

      <div v-if="items.length" class="order-list">
        <div v-for="(o, i) in items" :key="o.id" class="order-item"
             :class="{ dragging: dragFrom === i, 'drag-over': dragOver === i }"
             draggable="true"
             @dragstart="dragFrom = i" @dragend="dragFrom = -1; dragOver = -1"
             @dragover.prevent="dragOver = i" @dragleave="dragOver = -1" @drop="onDrop($event, i)">
          <span class="order-no">{{ String(i + 1).padStart(2, '0') }}</span>
          <GripVertical :size="16" :stroke-width="1.5" class="grip" />
          <RouterLink :to="`/app/objects/${o.id}`" class="order-thumb media"><img :src="o.cover" alt="" loading="lazy" /></RouterLink>
          <div class="order-text">
            <RouterLink :to="`/app/objects/${o.id}`" class="order-title">{{ o.title }}</RouterLink>
            <span class="order-meta">{{ o.type }} <span class="divider-dot">·</span> NO. {{ o.no }} <span class="divider-dot">·</span> ★ {{ o.rating || '—' }}</span>
          </div>
          <div class="order-actions">
            <button class="icon-btn" :disabled="i === 0" title="上移" @click="move(i, i - 1)"><ArrowUp :size="14" /></button>
            <button class="icon-btn" :disabled="i === items.length - 1" title="下移" @click="move(i, i + 1)"><ArrowDown :size="14" /></button>
            <RouterLink :to="`/app/objects/${o.id}`" class="icon-btn" title="打开"><ArrowUpRight :size="15" /></RouterLink>
            <button class="icon-btn" title="从清单移除" @click="remove(o.id)"><X :size="15" /></button>
          </div>
        </div>
      </div>
      <EmptyState v-else title="空着的一格" text="从档案里加几件东西，再排成你想要的次序。" action="添加物件" @action="store.openModal('pick-objects', { target: 'collection', id: collection.id })" />
    </section>
  </div>
  <div v-else class="detail-missing"><h1 class="display">没有找到这个清单</h1><RouterLink to="/app/collections" class="btn">返回清单</RouterLink></div>
</template>

<style scoped>
.col-detail { padding-top: 34px; }
.detail-nav { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-bottom: 26px; }
.back-link { display: inline-flex; align-items: center; gap: 9px; font-size: 10px; font-weight: 600; letter-spacing: 0.16em; color: var(--text-2); transition: color var(--t-micro), gap var(--t-micro); }
.back-link:hover { color: var(--accent); gap: 13px; }
.detail-actions { display: flex; align-items: center; gap: 8px; }
.danger:hover { color: var(--accent); border-color: var(--accent); }
.cd-hero { display: grid; grid-template-columns: 1.1fr 1fr; gap: clamp(30px, 5vw, 80px); padding-bottom: 46px; border-bottom: 1px solid var(--border-soft); }
.cd-media { aspect-ratio: 4 / 3; border: 1px solid var(--border-soft); border-radius: var(--r-sm); }
.cd-media img { transform: scale(1.001) translate(calc(var(--px, 0) * -6px), calc(var(--py, 0) * -6px)); }
.cd-media:hover img { transform: scale(1.05) translate(calc(var(--px, 0) * -9px), calc(var(--py, 0) * -9px)); }
.cd-info { display: flex; flex-direction: column; align-items: flex-start; padding-top: 10px; }
.cd-info h1 { font-size: clamp(44px, 5vw, 76px); line-height: 1; margin: 18px 0 6px; }
.cd-sub { font-size: 20px; color: var(--text-2); }
.cd-info .hairline { width: 100%; margin: 26px 0; }
.cd-desc { font-size: 13.5px; line-height: 1.9; color: var(--text-2); }
.cd-foot { display: flex; align-items: center; justify-content: space-between; gap: 18px; width: 100%; margin-top: auto; padding-top: 30px; }
.cd-list-section { padding: 56px 0 20px; }
.order-list { border-top: 1px solid var(--border-soft); }
.order-item { display: flex; align-items: center; gap: 16px; padding: 12px 8px; border-bottom: 1px solid var(--border-soft); cursor: grab; transition: background var(--t-micro), opacity var(--t-micro), box-shadow var(--t-micro); }
.order-item:hover { background: var(--accent-soft); }
.order-item.dragging { opacity: 0.4; }
.order-item.drag-over { box-shadow: inset 0 2px 0 var(--accent); }
.order-no { font-family: var(--font-display); font-size: 22px; color: var(--text-3); width: 34px; flex-shrink: 0; }
.grip { color: var(--text-3); flex-shrink: 0; }
.order-thumb { width: 62px; height: 62px; flex-shrink: 0; border-radius: 2px; border: 1px solid var(--border-soft); }
.order-text { display: flex; flex-direction: column; min-width: 0; flex: 1; }
.order-title { font-family: var(--font-display); font-size: 22px; line-height: 1.2; transition: color var(--t-micro); }
.order-title:hover { color: var(--accent); }
.order-meta { font-size: 10px; letter-spacing: 0.06em; color: var(--text-3); margin-top: 3px; }
.order-actions { display: flex; gap: 2px; flex-shrink: 0; }
.order-actions .icon-btn:disabled { opacity: 0.25; cursor: default; }
.detail-missing { padding: 120px 0; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 18px; }
.detail-missing h1 { font-size: 54px; }
@media (max-width: 900px) { .cd-hero { grid-template-columns: 1fr; gap: 30px; } .cd-media { aspect-ratio: 16 / 9; } }
@media (max-width: 620px) {
  .order-item { gap: 10px; padding: 10px 2px; }
  .order-no { display: none; }
  .grip { display: none; }
  .order-thumb { width: 50px; height: 50px; }
  .order-title { font-size: 18px; }
  .order-actions .icon-btn:nth-child(3) { display: none; }
  .cd-foot { flex-wrap: wrap; }
}
</style>
