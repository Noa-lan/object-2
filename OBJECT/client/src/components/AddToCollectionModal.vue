<script setup>
import { ref, computed } from 'vue'
import { Check, ArrowRight } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import BaseModal from './BaseModal.vue'

const store = useArchiveStore()
const payload = store.modal?.payload || {}
const object = computed(() => store.objectById(payload.objectId))
const selected = ref([])
function toggle(id) {
  selected.value = selected.value.includes(id) ? selected.value.filter(x => x !== id) : [...selected.value, id]
}
function submit() {
  if (!selected.value.length) { store.toast('至少选一个清单', 'info'); return }
  let total = 0
  for (const id of selected.value) total += store.addToCollection(id, [payload.objectId])
  store.closeModal()
  if (!total) store.toast('已经在选中的清单里了', 'info')
}
</script>

<template>
  <BaseModal title="加入清单" subtitle="ORGANISE" @close="store.closeModal()">
    <div v-if="object" class="pick-object">
      <img :src="object.cover" alt="" />
      <div><span class="eyebrow">OBJECT NO. {{ object.no }}</span><p class="display">{{ object.title }}</p></div>
      <ArrowRight :size="16" :stroke-width="1.5" class="pick-arrow" />
    </div>
    <p class="pick-hint">选一个或多个清单。加入清单不会把物件从档案里移走。</p>
    <div class="pick-list">
      <button v-for="c in store.collections" :key="c.id" class="pick-item" :class="{ on: selected.includes(c.id) }" @click="toggle(c.id)">
        <img :src="c.cover" alt="" />
        <span class="pick-info"><strong>{{ c.title }}</strong><small>{{ c.objectIds.length }} objects</small></span>
        <span v-if="c.objectIds.includes(payload.objectId)" class="already">已加入</span>
        <span class="pick-check"><Check v-if="selected.includes(c.id)" :size="15" :stroke-width="2" /></span>
      </button>
    </div>
    <template #footer>
      <button class="btn" @click="store.closeModal()">取消</button>
      <button class="btn btn-primary" @click="submit">Add to {{ selected.length || '' }} Collection{{ selected.length === 1 ? '' : 's' }}</button>
    </template>
  </BaseModal>
</template>

<style scoped>
.pick-object { display: flex; align-items: center; gap: 16px; padding-bottom: 20px; border-bottom: 1px solid var(--border-soft); }
.pick-object img { width: 56px; height: 68px; object-fit: cover; border-radius: 2px; filter: var(--img-filter); }
.pick-object p { font-size: 25px; margin-top: 2px; }
.pick-arrow { margin-left: auto; color: var(--text-3); }
.pick-hint { font-size: 12px; color: var(--text-2); padding: 18px 0; }
.pick-list { display: flex; flex-direction: column; gap: 8px; max-height: 320px; overflow: auto; }
.pick-item { display: flex; align-items: center; gap: 14px; padding: 9px 12px; border: 1px solid var(--border-soft); border-radius: var(--r-sm); text-align: left; background: var(--surface); transition: border-color var(--t-micro), background var(--t-micro); }
.pick-item:hover { border-color: var(--border-strong); }
.pick-item.on { border-color: var(--accent); background: var(--accent-soft); }
.pick-item img { width: 42px; height: 42px; object-fit: cover; border-radius: 2px; }
.pick-info { display: flex; flex-direction: column; }
.pick-info strong { font-size: 13px; font-weight: 500; }
.pick-info small { font-size: 10px; color: var(--text-3); }
.already { margin-left: auto; font-size: 9px; letter-spacing: 0.12em; color: var(--text-3); }
.pick-check { margin-left: auto; width: 20px; height: 20px; display: flex; align-items: center; justify-content: center; border: 1px solid var(--border-strong); border-radius: 2px; color: var(--text-on-accent); }
.pick-item.on .pick-check { background: var(--accent); border-color: var(--accent); }
.already + .pick-check { margin-left: 12px; }
</style>
