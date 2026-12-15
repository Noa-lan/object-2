<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { Grid2X2, AlignLeft, Music2, VolumeX } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import { AMBIENT_PRESETS } from '@/composables/useExhibitionAudio'
import BaseModal from './BaseModal.vue'
import CoverPicker from './CoverPicker.vue'

const store = useArchiveStore()
const router = useRouter()
const form = ref({
  title: '', subtitle: '', description: '',
  layout: 'gallery', cover: '/images/e01-museum.jpg', audio: null
})
const error = ref('')
const titleRef = ref(null)
onMounted(() => titleRef.value?.focus())
function chooseAmbient(p) {
  form.value.audio = form.value.audio?.preset === p.id
    ? null
    : { kind: 'ambient', preset: p.id, name: p.name, volume: 0.7, loop: true, autoplay: true }
}
function submit() {
  if (!form.value.title.trim()) { error.value = '请先写个标题。'; return }
  const e = store.addExhibition(form.value)
  store.closeModal()
  // New drafts go straight to the editor so the flow is complete.
  if (e) router.push(`/app/exhibitions/${e.id}/edit`)
}
</script>

<template>
  <BaseModal title="新展览" subtitle="策划一场展览" @close="store.closeModal()">
    <form class="form-grid" @submit.prevent="submit">
      <div class="field span-2">
        <label>展览标题<span class="req">*</span></label>
        <input ref="titleRef" v-model="form.title" class="input" :class="{ invalid: error }" placeholder="例如：安静的时辰" @input="error = ''" />
        <span v-if="error" class="field-error">{{ error }}</span>
      </div>
      <div class="field span-2"><label>副标题</label><input v-model="form.subtitle" class="input" placeholder="一句定调的话" /></div>
      <div class="field span-2"><label>前言</label><textarea v-model="form.description" class="textarea" placeholder="这场展览想讲什么？"></textarea></div>
      <div class="field span-2">
        <label>版式</label>
        <div class="layout-options">
          <button type="button" class="layout-opt" :class="{ on: form.layout === 'gallery' }" @click="form.layout = 'gallery'">
            <Grid2X2 :size="19" :stroke-width="1.4" />
            <span><strong>画廊版式</strong><small>以图片为主，均衡的网格</small></span>
          </button>
          <button type="button" class="layout-opt" :class="{ on: form.layout === 'editorial' }" @click="form.layout = 'editorial'">
            <AlignLeft :size="19" :stroke-width="1.4" />
            <span><strong>杂志版式</strong><small>大图与留白充足的叙事段落</small></span>
          </button>
        </div>
      </div>
      <div class="field span-2"><label>封面图片</label><CoverPicker v-model="form.cover" /></div>
      <div class="field span-2">
        <label>展厅声音 <span class="optional">· 可选</span></label>
        <div class="sound-choices">
          <button type="button" class="sound-opt quiet" :class="{ on: !form.audio }" @click="form.audio = null">
            <VolumeX :size="15" :stroke-width="1.6" /><span>不配乐</span>
          </button>
          <button v-for="p in AMBIENT_PRESETS" :key="p.id" type="button" class="sound-opt"
            :class="{ on: form.audio?.preset === p.id }" :style="{ '--chip': p.color }" :title="p.hint" @click="chooseAmbient(p)">
            <span class="sound-dot"></span><span>{{ p.name }}</span>
          </button>
        </div>
        <span class="sound-hint"><Music2 :size="12" :stroke-width="1.6" /> 也可以不放音乐。创建后进编辑页，能上传自己的音频，每个展览各放一首。</span>
      </div>
    </form>
    <template #footer>
      <button class="btn" @click="store.closeModal()">取消</button>
      <button class="btn btn-primary" @click="submit">创建并编辑</button>
    </template>
  </BaseModal>
</template>

<style scoped>
.layout-options { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.layout-opt { display: flex; align-items: flex-start; gap: 13px; text-align: left; padding: 15px; border: 1px solid var(--border-soft); border-radius: var(--r-sm); color: var(--text-2); background: var(--surface); transition: all var(--t-micro); }
.layout-opt:hover { border-color: var(--border-strong); }
.layout-opt.on { border-color: var(--accent); background: var(--accent-soft); color: var(--text); }
.layout-opt svg { color: var(--accent); flex-shrink: 0; margin-top: 2px; }
.layout-opt span { display: flex; flex-direction: column; gap: 3px; }
.layout-opt strong { font-size: 12px; font-weight: 600; }
.layout-opt small { font-size: 10.5px; line-height: 1.5; color: var(--text-3); }
.optional { font-weight: 400; color: var(--text-3); letter-spacing: 0; }
.sound-choices { display: flex; flex-wrap: wrap; gap: 7px; }
.sound-opt { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 11px; border: 1px solid var(--border-soft); border-radius: 100px; font-size: 10.5px; color: var(--text-2); background: var(--surface); transition: all var(--t-micro); }
.sound-opt:hover { border-color: var(--chip, var(--border-strong)); }
.sound-opt.on { border-color: var(--chip, var(--accent)); background: var(--accent-soft); color: var(--text); }
.sound-opt.quiet.on { border-color: var(--accent); }
.sound-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--chip); }
.sound-hint { display: inline-flex; align-items: center; gap: 6px; margin-top: 10px; font-size: 10px; color: var(--text-3); }
.sound-hint svg { color: var(--accent); }
@media (max-width: 560px) { .layout-options { grid-template-columns: 1fr; } }
</style>
