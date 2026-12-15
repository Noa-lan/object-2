<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { Plus, ArrowUpRight, Pencil, Trash2, Clock3 } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import EmptyState from '@/components/EmptyState.vue'
import MemoryBlindBox from '@/components/MemoryBlindBox.vue'

const store = useArchiveStore()
const sorted = computed(() => [...store.memories].sort((a, b) => b.date.localeCompare(a.date)))
const groups = computed(() => {
  const map = new Map()
  for (const m of sorted.value) {
    const key = new Date(m.date).toLocaleDateString('zh-CN', { month: 'long', year: 'numeric' })
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(m)
  }
  return [...map.entries()]
})
const fmtDay = (d) => new Date(d).toLocaleDateString('zh-CN', { day: '2-digit' })
function edit(m) { store.openModal('memory', { id: m.id }) }
function remove(m) {
  const obj = store.objectById(m.objectId)
  store.openModal('shredder', {
    id: m.id,
    modalSubtitle: '删除记忆 · 不可撤销',
    title: m.content.length > 14 ? `${m.content.slice(0, 14)}…` : m.content,
    no: obj?.no || '—',
    type: 'MEMORY / 记忆',
    cover: obj?.cover || m.image,
    meta: `${m.date} · ${m.category}`,
    confirmLabel: '送入碎纸机',
    onConfirm: () => store.deleteMemory(m.id)
  })
}
</script>

<template>
  <div class="memories-page">
    <header class="mem-head reveal">
      <div>
        <span class="eyebrow">记忆 <span class="divider-dot">/</span> 一本私人手记</span>
        <h1 class="display">记忆<span class="accent-text">.</span></h1>
        <p class="head-sub">理由、房间、那些日子——都收在物件旁边。</p>
      </div>
      <div class="head-side">
        <div class="head-stat"><span class="serif-num">{{ String(store.stats.memories).padStart(2, '0') }}</span><span class="eyebrow">条目</span></div>
        <button class="btn btn-primary" @click="store.openModal('memory')"><Plus :size="15" :stroke-width="1.8" /><span>写一段记忆</span></button>
      </div>
    </header>

    <MemoryBlindBox />

    <div v-if="groups.length" class="journal">
      <section v-for="([month, list], gi) in groups" :key="month" class="journal-group reveal" :data-reveal-delay="gi * 60">
        <div class="group-label"><span class="eyebrow">{{ month.toUpperCase() }}</span><span class="group-line"></span><span class="eyebrow">{{ String(list.length).padStart(2, '0') }} 条目</span></div>
        <div class="entries">
          <article v-for="m in list" :key="m.id" class="entry">
            <div class="entry-date"><span class="entry-day serif-num">{{ fmtDay(m.date) }}</span><span class="entry-week">{{ new Date(m.date).toLocaleDateString('zh-CN', { weekday: 'short' }).toUpperCase() }}</span></div>
            <span class="entry-axis"><span class="axis-dot"></span></span>
            <div class="entry-body">
              <div class="entry-top">
                <span class="entry-cat">{{ m.category }}</span>
                <div class="entry-actions">
                  <button class="icon-btn" title="编辑" @click="edit(m)"><Pencil :size="13" :stroke-width="1.6" /></button>
                  <button class="icon-btn" title="删除" @click="remove(m)"><Trash2 :size="13" :stroke-width="1.6" /></button>
                </div>
              </div>
              <p class="entry-text">{{ m.content }}</p>
              <div class="entry-bottom">
                <RouterLink v-if="store.objectById(m.objectId)" :to="`/app/objects/${m.objectId}`" class="entry-object">
                  <img :src="store.objectById(m.objectId).cover" alt="" loading="lazy" />
                  <span><strong>{{ store.objectById(m.objectId).title }}</strong><small>OBJECT NO. {{ store.objectById(m.objectId).no }}</small></span>
                  <ArrowUpRight :size="14" :stroke-width="1.6" />
                </RouterLink>
                <img v-if="m.image && m.image !== store.objectById(m.objectId)?.cover" :src="m.image" alt="记忆配图" class="entry-image" loading="lazy" />
              </div>
            </div>
          </article>
        </div>
      </section>
    </div>
    <EmptyState v-else title="还没有写下记忆" text="给一件物件写点什么，记住当初为什么留下它。" action="写一段记忆" @action="store.openModal('memory')" />
  </div>
</template>

<style scoped>
.memories-page { padding-top: 48px; }
.mem-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 30px; padding-bottom: 34px; }
.mem-head h1 { font-size: clamp(54px, 7.6vw, 106px); line-height: 0.94; margin: 14px 0 8px; }
.head-sub { font-family: var(--font-display); font-style: italic; font-size: 20px; color: var(--text-2); }
.head-side { display: flex; align-items: center; gap: 32px; padding-bottom: 8px; }
.head-stat { display: flex; flex-direction: column; align-items: flex-end; }
.head-stat .serif-num { font-size: 48px; color: var(--accent); }
.journal { padding-top: 20px; }
.journal-group { margin-bottom: 44px; }
.group-label { display: flex; align-items: center; gap: 18px; padding: 24px 0 20px; }
.group-line { flex: 1; height: 1px; background: transparent; }
.entries { display: flex; flex-direction: column; }
.entry { display: grid; grid-template-columns: 62px 30px 1fr; gap: 0; }
.entry-date { display: flex; flex-direction: column; align-items: flex-start; padding-top: 18px; }
.entry-day { font-size: 34px; color: var(--accent); }
.entry-week { font-size: 9px; letter-spacing: 0.16em; color: var(--text-3); margin-top: 3px; }
.entry-axis { position: relative; display: flex; justify-content: center; }
.axis-dot { position: absolute; top: 26px; width: 7px; height: 7px; border-radius: 50%; background: var(--bg); border: 1.5px solid var(--accent); z-index: 1; }
.entry-body { padding: 16px 0 28px 24px; }
.entry-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.entry-cat { font-size: 9px; font-weight: 600; letter-spacing: 0.18em; text-transform: uppercase; color: var(--text-3); }
.entry-actions { display: flex; gap: 2px; opacity: 0; transition: opacity var(--t-micro); }
.entry:hover .entry-actions { opacity: 1; }
.entry-text { font-family: var(--font-display); font-size: clamp(20px, 2.1vw, 27px); line-height: 1.5; margin: 12px 0 18px; max-width: 760px; }
.entry-bottom { display: flex; align-items: center; gap: 18px; flex-wrap: wrap; }
.entry-object { display: inline-flex; align-items: center; gap: 12px; padding: 7px 12px 7px 7px; border: 1px solid var(--border-soft); border-radius: var(--r-sm); background: var(--surface); transition: border-color var(--t-micro), transform var(--t-micro); }
.entry-object:hover { border-color: var(--accent); transform: translateX(3px); }
.entry-object img { width: 36px; height: 36px; object-fit: cover; border-radius: 2px; filter: var(--img-filter); }
.entry-object span { display: flex; flex-direction: column; }
.entry-object strong { font-size: 11.5px; font-weight: 500; }
.entry-object small { font-size: 9px; letter-spacing: 0.08em; color: var(--text-3); }
.entry-object svg { color: var(--text-3); }
.entry-image { width: 110px; height: 76px; object-fit: cover; border: 1px solid var(--border-soft); border-radius: var(--r-sm); filter: var(--img-filter); }
@media (max-width: 900px) { .mem-head { align-items: flex-start; flex-direction: column; } .head-side { width: 100%; justify-content: space-between; } }
@media (max-width: 620px) {
  .memories-page { padding-top: 30px; }
  .entry { grid-template-columns: 46px 20px 1fr; }
  .entry-day { font-size: 27px; }
  .entry-body { padding-left: 12px; }
  .entry-text { font-size: 19px; }
  .entry-actions { opacity: 1; }
  .entry-image { width: 80px; height: 60px; }
}
</style>
