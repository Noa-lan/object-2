<script setup>
import { ref, computed, onMounted } from 'vue'
import { Star, Plus, X } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import BaseModal from './BaseModal.vue'
import CoverPicker from './CoverPicker.vue'

const store = useArchiveStore()
const payload = store.modal?.payload || {}
const editing = computed(() => !!payload.id)
const existing = editing.value ? store.objectById(payload.id) : null

const form = ref({
  title: existing?.title || '', type: existing?.type || '电影',
  cover: existing?.cover || '/images/o27-stilllife.jpg', aspect: existing?.aspect || 'portrait',
  year: existing?.year || '', creator: existing?.creator || '',
  description: existing?.description || '', sourceUrl: existing?.sourceUrl || '',
  sourceLabel: existing?.sourceLabel || '', rating: existing?.rating || 0,
  collectedAt: existing?.collectedAt || new Date().toISOString().slice(0, 10),
  tags: existing ? [...existing.tags] : [], note: existing?.note || ''
})
const error = ref('')
const tagDraft = ref('')
const isNewType = computed(() => {
  const t = form.value.type.trim()
  return !!t && !store.types.includes(t)
})

function addTag() {
  const t = tagDraft.value.trim().toLowerCase()
  if (t && !form.value.tags.includes(t)) form.value.tags.push(t)
  tagDraft.value = ''
}
function toggleTag(t) {
  form.value.tags = form.value.tags.includes(t) ? form.value.tags.filter(x => x !== t) : [...form.value.tags, t]
}
function submit() {
  if (!form.value.title.trim()) { error.value = '请先写个标题。'; return }
  form.value.type = form.value.type.trim() || '其他'
  if (editing.value) store.updateObject(payload.id, form.value)
  else store.addObject(form.value)
  store.closeModal()
}
const titleRef = ref(null)
onMounted(() => titleRef.value?.focus())
</script>

<template>
  <BaseModal :title="editing ? '编辑物件' : '收进一件东西'" :subtitle="editing ? `OBJECT NO. ${existing?.no}` : '新的个人记录'" @close="store.closeModal()">
    <form class="form-grid" @submit.prevent="submit">
      <div class="field span-2">
        <label>标题<span class="req">*</span></label>
        <input ref="titleRef" v-model="form.title" class="input" :class="{ invalid: error }" placeholder="例如：花样年华" @input="error = ''" />
        <span v-if="error" class="field-error">{{ error }}</span>
      </div>

      <div class="field">
        <label>物件类型<span class="req">*</span></label>
        <input v-model="form.type" class="input" list="object-type-options" placeholder="选择或直接输入新类型" />
        <datalist id="object-type-options">
          <option v-for="t in store.types" :key="t" :value="t"></option>
        </datalist>
        <span v-if="isNewType" class="type-new">+ 自定义类型「{{ form.type.trim() }}」</span>
        <span v-else class="type-hint">可直接输入新类型，保存后自动加入筛选</span>
      </div>
      <div class="field">
        <label>图片比例</label>
        <select v-model="form.aspect" class="select">
          <option value="portrait">竖版 · 3:4</option>
          <option value="square">方形 · 1:1</option>
          <option value="landscape">横版 · 4:3</option>
        </select>
      </div>

      <div class="field"><label>年份</label><input v-model="form.year" class="input" placeholder="2000" /></div>
      <div class="field"><label>作者 / 创作者</label><input v-model="form.creator" class="input" placeholder="王家卫" /></div>

      <div class="field span-2">
        <label>封面图片</label>
        <CoverPicker v-model="form.cover" />
      </div>

      <div class="field span-2">
        <label>描述</label>
        <textarea v-model="form.description" class="textarea" placeholder="这是件什么东西？为什么把它留在这儿？"></textarea>
      </div>

      <div class="field span-2">
        <label>来源链接 <span class="optional">· 选填</span></label>
        <input v-model="form.sourceUrl" class="input" placeholder="https://" />
      </div>

      <div class="field">
        <label>私人评分</label>
        <div class="rating-input">
          <button v-for="n in 5" :key="n" type="button" class="rate-star" :class="{ on: n <= form.rating }" @click="form.rating = form.rating === n ? 0 : n" :title="`${n} / 5`">
            <Star :size="17" :stroke-width="1.5" :fill="n <= form.rating ? 'currentColor' : 'none'" />
          </button>
          <span class="rating-value">{{ form.rating || '—' }} / 5</span>
        </div>
      </div>
      <div class="field">
        <label>收藏日期</label>
        <input v-model="form.collectedAt" type="date" class="input" />
      </div>

      <div class="field span-2">
        <label>标签</label>
        <div class="tag-input">
          <button v-for="t in store.tags" :key="t" type="button" class="tag interactive" :class="{ active: form.tags.includes(t) }" @click="toggleTag(t)">{{ t }}</button>
          <div v-for="t in form.tags.filter(x => !store.tags.includes(x))" :key="t" class="tag active tag-removable">
            {{ t }} <X :size="11" @click="toggleTag(t)" />
          </div>
          <div class="tag-add">
            <input v-model="tagDraft" class="input" placeholder="+ 新标签" @keydown.enter.prevent="addTag" />
            <button type="button" class="icon-btn" title="添加标签" @click="addTag"><Plus :size="15" /></button>
          </div>
        </div>
      </div>

      <div class="field span-2">
        <label>私人记忆笔记</label>
        <textarea v-model="form.note" class="textarea" placeholder="在哪儿遇见它、它当时意味着什么、你还记得什么…"></textarea>
      </div>
    </form>

    <template #footer>
      <button class="btn" @click="store.closeModal()">取消</button>
      <button class="btn btn-primary" @click="submit">{{ editing ? '保存修改' : '收进档案' }}</button>
    </template>
  </BaseModal>
</template>

<style scoped>
.optional { color: var(--text-3); font-weight: 400; letter-spacing: 0.04em; text-transform: none; }
.type-hint, .type-new { display: block; margin-top: 7px; font-size: 10px; letter-spacing: .06em; }
.type-hint { color: var(--text-3); }
.type-new { color: var(--accent); font-weight: 600; }
.rating-input { display: flex; align-items: center; gap: 4px; height: 42px; }
.rate-star { color: var(--text-3); padding: 4px; transition: color var(--t-micro), transform var(--t-micro); }
.rate-star:hover { transform: scale(1.15); }
.rate-star.on { color: var(--accent); }
.rating-value { margin-left: 10px; font-size: 11px; color: var(--text-3); letter-spacing: 0.08em; }
.tag-input { display: flex; flex-wrap: wrap; gap: 7px; align-items: center; padding: 11px; border: 1px solid var(--border-soft); border-radius: var(--r-sm); background: var(--surface); }
.tag-removable { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; }
.tag-add { display: flex; align-items: center; gap: 2px; margin-left: 4px; }
.tag-add .input { width: 108px; height: 26px; padding: 0 8px; font-size: 11px; border-color: transparent; background: var(--bg-2); }
.tag-add .icon-btn { width: 26px; height: 26px; }
</style>
