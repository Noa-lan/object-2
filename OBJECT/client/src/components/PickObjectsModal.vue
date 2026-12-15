<script setup>
import { ref, computed } from 'vue'
import { Check, Search } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import BaseModal from './BaseModal.vue'

const store = useArchiveStore()
const payload = store.modal?.payload || {}
const target = payload.target === 'exhibition' ? store.exhibitionById(payload.id) : store.collectionById(payload.id)
const existingIds = computed(() => target?.objectIds || [])
const q = ref('')
const selected = ref([])
const available = computed(() => store.objects.filter(o =>
  !existingIds.value.includes(o.id) &&
  (!q.value || o.title.toLowerCase().includes(q.value.toLowerCase()) || o.type.toLowerCase().includes(q.value.toLowerCase()))
))
function toggle(id) {
  selected.value = selected.value.includes(id) ? selected.value.filter(x => x !== id) : [...selected.value, id]
}
function submit() {
  if (!selected.value.length) { store.toast('至少选一件物件', 'info'); return }
  if (payload.target === 'exhibition') {
    const e = store.exhibitionById(payload.id)
    e.objectIds = [...e.objectIds, ...selected.value]
    e.updatedAt = new Date().toISOString().slice(0, 10)
    store.snapshot()
    store.toast(`${selected.value.length} object(s) added to the exhibition`)
  } else {
    store.addToCollection(payload.id, selected.value)
  }
  store.closeModal()
}
</script>

<template>
  <BaseModal title="挑选物件" :subtitle="payload.target === 'exhibition' ? '展览内容' : '加入清单'" wide @close="store.closeModal()">
    <div class="pick-head">
      <p>{{ target?.title }}</p>
      <div class="search-field"><Search :size="15" :stroke-width="1.6" /><input v-model="q" class="input" placeholder="筛选你的档案…" /></div>
    </div>
    <div v-if="available.length" class="pick-grid">
      <button v-for="o in available" :key="o.id" class="pick-card" :class="{ on: selected.includes(o.id) }" @click="toggle(o.id)">
        <img :src="o.cover" alt="" loading="lazy" />
        <span class="pick-caption"><strong>{{ o.title }}</strong><small>NO. {{ o.no }} · {{ o.type }}</small></span>
        <span class="pick-mark"><Check v-if="selected.includes(o.id)" :size="14" :stroke-width="2.2" /></span>
      </button>
    </div>
    <div v-else class="pick-none">档案里的物件都在这儿了，或者没有符合筛选的。</div>
    <template #footer>
      <button class="btn" @click="store.closeModal()">取消</button>
      <button class="btn btn-primary" @click="submit">Add {{ selected.length || '' }} Object{{ selected.length === 1 ? '' : 's' }}</button>
    </template>
  </BaseModal>
</template>

<style scoped>
.pick-head { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-bottom: 20px; flex-wrap: wrap; }
.pick-head p { font-family: var(--font-display); font-size: 25px; }
.pick-head .search-field { width: 230px; }
.pick-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; max-height: 420px; overflow: auto; padding: 2px; }
.pick-card { position: relative; text-align: left; padding: 0; border: 1px solid var(--border-soft); border-radius: var(--r-sm); background: var(--surface); overflow: hidden; transition: border-color var(--t-micro), transform var(--t-micro); }
.pick-card:hover { border-color: var(--accent); transform: translateY(-2px); }
.pick-card.on { border: 2px solid var(--accent); }
.pick-card img { width: 100%; aspect-ratio: 1; object-fit: cover; filter: var(--img-filter); }
.pick-caption { display: flex; flex-direction: column; padding: 9px 10px 11px; }
.pick-caption strong { font-size: 12px; font-weight: 500; line-height: 1.3; }
.pick-caption small { font-size: 9px; letter-spacing: 0.08em; color: var(--text-3); margin-top: 3px; }
.pick-mark { position: absolute; top: 8px; right: 8px; width: 20px; height: 20px; display: flex; align-items: center; justify-content: center; border-radius: 2px; background: var(--surface); color: var(--text-on-accent); }
.pick-card.on .pick-mark { background: var(--accent); }
.pick-none { padding: 48px 20px; text-align: center; font-size: 12.5px; color: var(--text-2); }
@media (max-width: 720px) { .pick-grid { grid-template-columns: repeat(2, 1fr); } }
</style>
