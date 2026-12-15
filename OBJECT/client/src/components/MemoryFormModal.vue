<script setup>
import { ref, computed, onMounted } from 'vue'
import { useArchiveStore } from '@/stores/archive'
import BaseModal from './BaseModal.vue'

const store = useArchiveStore()
const payload = store.modal?.payload || {}
const existing = payload.id ? store.memories.find(m => m.id === payload.id) : null
const editing = computed(() => !!existing)
const form = ref({
  objectId: existing?.objectId || payload.objectId || store.objects[0]?.id || '',
  date: existing?.date || new Date().toISOString().slice(0, 10),
  category: existing?.category || '随手记',
  content: existing?.content || '',
  image: existing?.image || ''
})
const error = ref('')
const refEl = ref(null)
onMounted(() => refEl.value?.focus())
function submit() {
  if (!form.value.content.trim()) { error.value = '写点什么，把它留下来。'; return }
  if (editing.value) store.updateMemory(payload.id, form.value)
  else store.addMemory(form.value)
  store.closeModal()
}
</script>

<template>
  <BaseModal :title="editing ? '编辑记忆' : '写一段记忆'" subtitle="个人记录" @close="store.closeModal()">
    <form class="form-grid" @submit.prevent="submit">
      <div class="field span-2">
        <label>关联物件<span class="req">*</span></label>
        <select v-model="form.objectId" class="select">
          <option v-for="o in store.objects" :key="o.id" :value="o.id">{{ o.title }} · {{ o.type }}</option>
        </select>
      </div>
      <div class="field"><label>日期</label><input v-model="form.date" type="date" class="input" /></div>
      <div class="field">
        <label>分类</label>
        <select v-model="form.category" class="select">
          <option v-for="c in ['随手记', '初遇', '小小的仪式', '旅行', '在一个房间里', '深夜', '寂静']" :key="c" :value="c">{{ c }}</option>
        </select>
      </div>
      <div class="field span-2">
        <label>记忆<span class="req">*</span></label>
        <textarea ref="refEl" v-model="form.content" class="textarea" :class="{ invalid: error }" style="min-height:150px" placeholder="发生了什么？它为什么留了下来？" @input="error = ''"></textarea>
        <span v-if="error" class="field-error">{{ error }}</span>
      </div>
    </form>
    <template #footer>
      <button class="btn" @click="store.closeModal()">取消</button>
      <button class="btn btn-primary" @click="submit">{{ editing ? '保存修改' : 'Save 记忆' }}</button>
    </template>
  </BaseModal>
</template>
