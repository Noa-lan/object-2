<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Search, Plus, SlidersHorizontal, X, ArrowUpRight } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import GrowthTree from '@/components/GrowthTree.vue'

const store = useArchiveStore()
const route = useRoute()
const router = useRouter()
const query = ref('')
const activeType = ref('全部')
const activeTag = ref('')
const sort = ref('recent')
const searchEl = ref(null)

const filters = computed(() => ['全部', ...store.types])
const tags = computed(() => store.tags.slice(0, 12))
const results = computed(() => {
  let list = [...store.objects]
  const q = query.value.trim().toLowerCase()
  if (q) list = list.filter(o => [o.title, o.description, o.creator, o.type, ...(o.tags || [])].join(' ').toLowerCase().includes(q))
  if (activeType.value !== '全部') list = list.filter(o => o.type === activeType.value)
  if (activeTag.value) list = list.filter(o => (o.tags || []).includes(activeTag.value))
  switch (sort.value) {
    case 'oldest': list.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '')); break
    case 'title': list.sort((a, b) => a.title.localeCompare(b.title)); break
    case 'rating': list.sort((a, b) => (b.rating || 0) - (a.rating || 0)); break
    default: list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
  }
  return list
})
const hasFilters = computed(() => query.value || activeType.value !== '全部' || activeTag.value)
function clearFilters() { query.value = ''; activeType.value = '全部'; activeTag.value = ''; router.replace({ name: 'archive' }) }
function toggleTag(t) { activeTag.value = activeTag.value === t ? '' : t }

onMounted(() => {
  if (route.query.focus === 'search') window.setTimeout(() => searchEl.value?.focus(), 260)
  if (route.query.type && store.types.includes(route.query.type)) activeType.value = route.query.type
  if (route.query.q) query.value = String(route.query.q)
})
</script>

<template>
  <div class="archive-page">
    <header class="archive-head reveal">
      <div>
        <h1 class="display">tree<span class="accent-text">.</span></h1>
        <p class="head-sub">所有你决定要留下的东西，都放在同一个地方。</p>
      </div>
      <div class="head-right">
        <span class="head-count serif-num">{{ String(store.stats.objects).padStart(3, '0') }}</span>
        <span class="head-count-label">件物件<br />已收藏</span>
      </div>
    </header>

    <div class="toolbar reveal" :data-reveal-delay="60">
      <div class="search-field toolbar-search">
        <Search :size="16" :stroke-width="1.6" />
        <input ref="searchEl" v-model="query" class="input" placeholder="搜索标题、描述、标签…" />
        <button v-if="query" class="icon-btn clear-search" title="清除" @click="query = ''"><X :size="15" /></button>
      </div>
      <div class="toolbar-right">
        <select v-model="sort" class="select sort-select" aria-label="排序">
          <option value="recent">最近收进</option>
          <option value="oldest">最早优先</option>
          <option value="title">标题 A–Z</option>
          <option value="rating">评分最高</option>
        </select>
        <button class="btn btn-primary" @click="store.openModal('object')"><Plus :size="15" :stroke-width="1.8" /><span>添加物件</span></button>
      </div>
    </div>

    <div class="filterbar reveal" :data-reveal-delay="100">
      <span class="filter-label"><SlidersHorizontal :size="13" :stroke-width="1.6" /> 筛选</span>
      <div class="filter-chips">
        <button v-for="f in filters" :key="f" class="tag interactive" :class="{ active: activeType === f }" @click="activeType = f">
          {{ f }} <small v-if="f !== '全部'">{{ store.objects.filter(o => o.type === f).length }}</small>
        </button>
      </div>
      <span class="filter-sep"></span>
      <div class="filter-chips tag-chips">
        <button v-for="t in tags" :key="t" class="tag interactive" :class="{ active: activeTag === t }" @click="toggleTag(t)">#{{ t }}</button>
      </div>
    </div>

    <div class="result-line">
      <span>{{ String(results.length).padStart(2, '0') }} LEAVES ON THE TREE <span class="divider-dot">·</span> 点击一片叶子，走进那件东西</span>
      <button v-if="hasFilters" class="reset" @click="clearFilters">清除筛选 <X :size="12" :stroke-width="1.8" /></button>
    </div>

    <GrowthTree :objects="results" :total="store.stats.objects" @plant="store.openModal('object')" />

    <div class="archive-end">
      <span>每一片叶子，都是你留下的东西 <span class="divider-dot">·</span> {{ String(store.stats.objects).padStart(3, '0') }} RECORDS</span>
      <button class="link-more" @click="store.openModal('object')">再收一件 <ArrowUpRight :size="14" :stroke-width="1.6" /></button>
    </div>
  </div>
</template>

<style scoped>
.archive-page { padding-top: 48px; }
.archive-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 30px; padding-bottom: 38px; }
.archive-head h1 { font-size: clamp(56px, 8vw, 112px); line-height: 0.94; margin: 14px 0 10px; }
.head-sub { font-family: var(--font-display); font-style: italic; font-size: 20px; color: var(--text-2); }
.head-right { display: flex; align-items: center; gap: 14px; padding-bottom: 8px; }
.head-count { font-size: 54px; color: var(--accent); }
.head-count-label { font-size: 9px; line-height: 1.6; letter-spacing: 0.18em; color: var(--text-3); }

.toolbar { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 22px 0; flex-wrap: wrap; }
.toolbar-search { width: min(380px, 100%); }
.toolbar-search .input { padding-right: 38px; }
.clear-search { position: absolute; right: 4px; }
.toolbar-right { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.sort-select { width: 160px; height: 38px; padding-top: 0; padding-bottom: 0; background-position: calc(100% - 17px) 16px, calc(100% - 12px) 16px; }

.filterbar { display: flex; align-items: center; gap: 14px; padding: 14px 0 18px; flex-wrap: wrap; }
.filter-label { display: inline-flex; align-items: center; gap: 7px; font-size: 9px; font-weight: 600; letter-spacing: 0.18em; color: var(--text-3); flex-shrink: 0; }
.filter-chips { display: flex; gap: 6px; flex-wrap: wrap; }
.filter-chips small { margin-left: 5px; opacity: 0.6; font-size: 9px; }
.filter-sep { width: 1px; height: 22px; background: var(--border); margin: 0 4px; }
.tag-chips { opacity: 0.85; }

.result-line { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 20px 0 6px; font-size: 9.5px; letter-spacing: 0.16em; color: var(--text-3); }
.reset { display: inline-flex; align-items: center; gap: 6px; font-size: 9.5px; letter-spacing: 0.14em; color: var(--accent); }
.reset:hover { text-decoration: underline; }

.archive-end { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-top: 56px; padding-top: 22px; font-size: 9.5px; letter-spacing: 0.16em; color: var(--text-3); }

@media (max-width: 700px) {
  .archive-page { padding-top: 30px; }
  .archive-head h1 { font-size: clamp(46px, 13vw, 76px); }
  .head-right { display: none; }
  .toolbar-right { width: 100%; }
  .toolbar-search { width: 100%; }
  .sort-select { flex: 1; width: auto; }
  .filter-sep { display: none; }
  .archive-end { flex-direction: column; align-items: flex-start; gap: 14px; }
}
</style>
