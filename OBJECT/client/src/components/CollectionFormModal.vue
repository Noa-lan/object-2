<script setup>
import { ref, computed, onMounted } from 'vue'
import { useArchiveStore } from '@/stores/archive'
import BaseModal from './BaseModal.vue'
import CoverPicker from './CoverPicker.vue'

const store = useArchiveStore()
const payload = store.modal?.payload || {}
const existing = payload.id ? store.collectionById(payload.id) : null
const editing = computed(() => !!existing)
const form = ref({
  title: existing?.title || '', subtitle: existing?.subtitle || '',
  description: existing?.description || '', cover: existing?.cover || '/images/c01-editorial.jpg'
})
const error = ref('')
const titleRef = ref(null)
onMounted(() => titleRef.value?.focus())
function submit() {
  if (!form.value.title.trim()) { error.value = '请先写个标题。'; return }
  if (editing.value) store.updateCollection(payload.id, form.value)
  else store.addCollection(form.value)
  store.closeModal()
}
</script>

<template>
  <BaseModal :title="editing ? '编辑清单' : '新建清单'" subtitle="主题清单" @close="store.closeModal()">
    <form class="form-grid" @submit.prevent="submit">
      <div class="field span-2">
        <label>标题<span class="req">*</span></label>
        <input ref="titleRef" v-model="form.title" class="input" :class="{ invalid: error }" placeholder="例如：留下来没走的电影" @input="error = ''" />
        <span v-if="error" class="field-error">{{ error }}</span>
      </div>
      <div class="field span-2"><label>副标题</label><input v-model="form.subtitle" class="input" placeholder="一句话说说这个主题" /></div>
      <div class="field span-2"><label>描述</label><textarea v-model="form.description" class="textarea" placeholder="是什么把这些东西连在一起？"></textarea></div>
      <div class="field span-2"><label>封面图片</label><CoverPicker v-model="form.cover" /></div>
    </form>
    <template #footer>
      <button class="btn" @click="store.closeModal()">取消</button>
      <button class="btn btn-primary" @click="submit">{{ editing ? '保存修改' : '新建清单' }}</button>
    </template>
  </BaseModal>
</template>
