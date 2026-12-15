<script setup>
import { Plus, ArrowUpRight } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import CollectionCard from '@/components/CollectionCard.vue'
import EmptyState from '@/components/EmptyState.vue'
const store = useArchiveStore()
</script>

<template>
  <div class="collections-page">
    <header class="col-head reveal">
      <div>
        <span class="eyebrow">清单 <span class="divider-dot">/</span> 主题清单</span>
        <h1 class="display">清单<span class="accent-text">.</span></h1>
        <p class="head-sub">用留下来的东西，做成主题、书架，和一些小小的主张。</p>
      </div>
      <div class="head-side">
        <div class="head-stat"><span class="serif-num">{{ String(store.stats.collections).padStart(2, '0') }}</span><span class="eyebrow">清单</span></div>
        <button class="btn btn-primary" @click="store.openModal('collection')"><Plus :size="15" :stroke-width="1.8" /><span>新建清单</span></button>
      </div>
    </header>

    <div class="col-intro reveal" :data-reveal-delay="60">
      <span class="eyebrow">怎么用</span>
      <p>按主题把物件分组，排好顺序，等它准备好被看见，就把它变成一场展览。</p>
      <button class="link-more" @click="store.openModal('exhibition')">做成展览 <ArrowUpRight :size="14" :stroke-width="1.6" /></button>
    </div>

    <div v-if="store.collections.length" class="col-grid">
      <CollectionCard v-for="(c, i) in store.collections" :key="c.id" :collection="c" :delay="(i % 3) * 70" />
    </div>
    <EmptyState v-else title="还没有清单" text="建第一个主题清单，开始整理这份档案。" action="新建清单" @action="store.openModal('collection')" />
  </div>
</template>

<style scoped>
.collections-page { padding-top: 48px; }
.col-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 30px; padding-bottom: 34px; border-bottom: 1px solid var(--border-soft); }
.col-head h1 { font-size: clamp(54px, 7.6vw, 106px); line-height: 0.94; margin: 14px 0 8px; }
.head-sub { font-family: var(--font-display); font-style: italic; font-size: 20px; color: var(--text-2); }
.head-side { display: flex; align-items: center; gap: 32px; padding-bottom: 8px; }
.head-stat { display: flex; flex-direction: column; align-items: flex-end; }
.head-stat .serif-num { font-size: 48px; color: var(--accent); }
.col-intro { display: flex; align-items: center; gap: 28px; padding: 18px 0 24px; }
.col-intro p { flex: 1; font-size: 12.5px; line-height: 1.8; color: var(--text-2); max-width: 680px; }
.col-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 26px; padding-top: 12px; }
@media (max-width: 900px) { .col-grid { grid-template-columns: 1fr; } .col-head { align-items: flex-start; flex-direction: column; } .head-side { width: 100%; justify-content: space-between; } }
@media (max-width: 620px) { .collections-page { padding-top: 30px; } .col-intro { flex-wrap: wrap; gap: 12px; } .col-intro p { flex-basis: 100%; } }
</style>
