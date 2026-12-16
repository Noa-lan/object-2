<script setup>
import { ref, computed } from 'vue'
import { Upload, Music2, Volume2, Play, Pause, Trash2, Check, AudioLines } from 'lucide-vue-next'
import { AMBIENT_PRESETS, useExhibitionAudio } from '@/composables/useExhibitionAudio'
import { saveAudio, removeAudio } from '@/utils/audioStore'

const props = defineProps({ exhibition: { type: Object, required: true } })
const emit = defineEmits(['change', 'toast'])
const { state, bind, stop } = useExhibitionAudio()
const fileInput = ref(null)
const dragging = ref(false)
const busy = ref(false)
const err = ref('')
const audio = computed(() => props.exhibition.audio || null)
const vol = computed(() => typeof audio.value?.volume === 'number' ? audio.value.volume : 0.7)

function patch(data) {
  if (!audio.value) return
  emit('change', { ...audio.value, ...data })
}
function chooseNone() {
  if (audio.value?.kind === 'file') removeAudio(audio.value.key)
  stop()
  emit('change', null)
  emit('toast', '这个展厅现在很安静')
}
function chooseAmbient(p) {
  if (audio.value?.kind === 'file') removeAudio(audio.value.key)
  emit('change', {
    kind: 'ambient', preset: p.id, name: p.name, volume: vol.value,
    loop: true, autoplay: audio.value?.autoplay !== false
  })
  emit('toast', `氛围音已换成「${p.name}」`)
}
function preview(p) {
  if (state.playing && state.label === p.name) { stop(); return }
  bind({ id: 'picker-preview-' + p.id, audio: { kind: 'ambient', preset: p.id, name: p.name, volume: vol.value, autoplay: true } })
}
async function onFile(file) {
  err.value = ''
  if (!file) return
  if (!(file.type || '').startsWith('audio/') && !/\.(mp3|wav|m4a|aac|ogg|flac|opus)$/i.test(file.name)) {
    err.value = '请选择音频文件（MP3 / WAV / M4A / OGG 等）'; return
  }
  if (file.size > 40 * 1024 * 1024) { err.value = '文件太大了，换一个 40 MB 以内的吧'; return }
  busy.value = true
  try {
    const old = audio.value
    if (old?.kind === 'file' && old.key !== props.exhibition.id) removeAudio(old.key)
    const meta = await saveAudio(props.exhibition.id, file)
    emit('change', {
      ...meta,
      volume: vol.value,
      loop: old?.loop !== false,
      autoplay: old?.autoplay !== false
    })
    emit('toast', meta.warning || (meta.mode === 'cloud'
      ? `已放上「${meta.name}」· 换设备也能听见`
      : `已放上「${meta.name}」`))
  } catch (e) {
    err.value = '音频没能保存，换一个文件试试'
  } finally {
    busy.value = false
    if (fileInput.value) fileInput.value.value = ''
  }
}
function onSelect(e) { onFile(e.target.files?.[0]) }
function onDrop(e) { dragging.value = false; onFile(e.dataTransfer?.files?.[0]) }
function removeFile() {
  removeAudio(audio.value?.key)
  stop()
  emit('change', null)
  emit('toast', '已移除这段音频')
}
const fmtSize = (n) => n ? (n / 1048576).toFixed(1) + ' MB' : ''
</script>

<template>
  <div class="ap">
    <!-- 不配乐 -->
    <button class="ap-none" :class="{ on: !audio }" @click="chooseNone">
      <span class="ap-none-icon"><Volume2 :size="17" :stroke-width="1.6" /></span>
      <span class="ap-none-copy"><strong>安静的展厅</strong><small>不配乐 · 让物件自己说话</small></span>
      <Check v-if="!audio" :size="16" :stroke-width="2" class="ap-check" />
    </button>

    <!-- 内置氛围音 -->
    <div class="ap-block">
      <div class="ap-head"><AudioLines :size="14" :stroke-width="1.6" /><span>内置氛围音</span><small>不用上传，点一下就有声音</small></div>
      <div class="ap-grid">
        <button v-for="p in AMBIENT_PRESETS" :key="p.id" class="ap-chip"
          :class="{ on: audio?.kind === 'ambient' && audio.preset === p.id }"
          :style="{ '--chip': p.color }" @click="chooseAmbient(p)">
          <span class="ap-dot"></span>
          <span class="ap-chip-copy"><strong>{{ p.name }}</strong><small>{{ p.hint }}</small></span>
          <span class="ap-preview" title="试听" @click.stop="preview(p)">
            <Pause v-if="state.playing && state.label === p.name" :size="12" :stroke-width="2" />
            <Play v-else :size="12" :stroke-width="2" />
          </span>
          <Check v-if="audio?.kind === 'ambient' && audio.preset === p.id" :size="13" :stroke-width="2.2" class="ap-chip-check" />
        </button>
      </div>
    </div>

    <!-- 上传自己的音频 -->
    <div class="ap-block">
      <div class="ap-head"><Music2 :size="14" :stroke-width="1.6" /><span>放一首自己的歌</span><small>每个展览可以是不同的曲子</small></div>
      <div class="ap-drop" :class="{ dragging, has: audio?.kind === 'file' }"
        @dragover.prevent="dragging = true" @dragleave="dragging = false" @drop.prevent="onDrop">
        <template v-if="audio?.kind === 'file'">
          <span class="ap-file-icon"><Music2 :size="18" :stroke-width="1.6" /></span>
          <span class="ap-file-copy">
            <strong>{{ audio.name }}</strong>
            <small>{{ fmtSize(audio.size) }} <span class="divider-dot">·</span> {{ audio.mode === 'cloud' ? '已存到云端 · 所有设备可用' : (audio.mode === 'memory' ? '本次浏览有效' : '已保存在这台设备') }}</small>
          </span>
          <button class="ap-file-remove" title="移除" @click="removeFile"><Trash2 :size="15" :stroke-width="1.6" /></button>
        </template>
        <template v-else>
          <Upload :size="19" :stroke-width="1.5" />
          <span><strong>{{ busy ? '正在上传到云端…' : '拖进来，或点这里选一首' }}</strong><small>MP3 / WAV / M4A / OGG · 3 MB 以内可跨设备同步</small></span>
        </template>
        <input ref="fileInput" type="file" accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac" hidden @change="onSelect" />
        <button v-if="audio?.kind !== 'file' && !busy" class="ap-drop-hit" @click="fileInput.click()"></button>
      </div>
      <span v-if="err" class="ap-err">{{ err }}</span>
      <span v-if="audio?.warning" class="ap-warn">{{ audio.warning }}</span>
      <button v-if="audio?.kind === 'file'" class="ap-change" @click="fileInput.click()">换一首</button>
    </div>

    <!-- 播放选项 -->
    <div v-if="audio" class="ap-options">
      <label class="ap-vol">
        <Volume2 :size="15" :stroke-width="1.6" />
        <span>音量</span>
        <input type="range" min="0" max="1" step="0.01" :value="vol" @input="patch({ volume: Number($event.target.value) })" />
        <em>{{ Math.round(vol * 100) }}%</em>
      </label>
      <label class="ap-toggle"><input type="checkbox" :checked="audio.autoplay !== false" @change="patch({ autoplay: $event.target.checked })" /><span>走进展厅时自动响起</span></label>
      <label v-if="audio.kind === 'file'" class="ap-toggle"><input type="checkbox" :checked="audio.loop !== false" @change="patch({ loop: $event.target.checked })" /><span>循环播放</span></label>
    </div>
  </div>
</template>

<style scoped>
.ap { display: flex; flex-direction: column; gap: 22px; }
.ap-none { display: flex; align-items: center; gap: 13px; width: 100%; padding: 13px 16px; text-align: left; border: 1px solid var(--border-soft); border-radius: var(--r-sm); background: var(--surface); color: var(--text-2); transition: all var(--t-micro); }
.ap-none:hover { border-color: var(--border-strong); }
.ap-none.on { border-color: var(--accent); background: var(--accent-soft); color: var(--text); }
.ap-none-icon { width: 34px; height: 34px; display: grid; place-items: center; border-radius: 50%; background: var(--bg-2); flex-shrink: 0; }
.ap-none.on .ap-none-icon { background: var(--accent); color: #fff; }
.ap-none-copy { display: flex; flex-direction: column; gap: 3px; }
.ap-none-copy strong { font-size: 12.5px; font-weight: 600; }
.ap-none-copy small { font-size: 10.5px; color: var(--text-3); }
.ap-check { margin-left: auto; color: var(--accent); }
.ap-block { display: flex; flex-direction: column; gap: 12px; }
.ap-head { display: flex; align-items: center; gap: 8px; font-size: 11px; font-weight: 600; color: var(--text-2); }
.ap-head svg { color: var(--accent); }
.ap-head small { margin-left: auto; font-size: 10px; font-weight: 400; color: var(--text-3); }
.ap-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 9px; }
.ap-chip { position: relative; display: flex; align-items: center; gap: 9px; padding: 11px 12px; text-align: left; border: 1px solid var(--border-soft); border-radius: var(--r-sm); background: var(--surface); color: var(--text-2); transition: all var(--t-micro); }
.ap-chip:hover { border-color: var(--chip); transform: translateY(-2px); }
.ap-chip.on { border-color: var(--chip); background: color-mix(in srgb, var(--chip) 12%, var(--surface)); color: var(--text); }
.ap-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--chip); flex-shrink: 0; box-shadow: 0 0 0 3px color-mix(in srgb, var(--chip) 20%, transparent); }
.ap-chip.on .ap-dot { animation: ap-pulse 1.4s ease-in-out infinite alternate; }
@keyframes ap-pulse { to { box-shadow: 0 0 0 7px color-mix(in srgb, var(--chip) 22%, transparent); } }
.ap-chip-copy { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.ap-chip-copy strong { font-size: 11.5px; font-weight: 600; }
.ap-chip-copy small { font-size: 9.5px; color: var(--text-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ap-preview { margin-left: auto; width: 22px; height: 22px; display: grid; place-items: center; border-radius: 50%; background: var(--bg-2); opacity: .65; flex-shrink: 0; }
.ap-preview:hover { opacity: 1; color: var(--accent); }
.ap-chip-check { position: absolute; right: 8px; top: 7px; color: var(--chip); }
.ap-drop { position: relative; display: flex; align-items: center; gap: 13px; padding: 18px; border: 1px dashed var(--border-strong); border-radius: var(--r-sm); color: var(--text-3); transition: all var(--t-micro); }
.ap-drop.dragging { border-color: var(--accent); background: var(--accent-soft); }
.ap-drop.has { border-style: solid; border-color: var(--accent-line); background: var(--accent-soft); color: var(--text); }
.ap-drop > span:not(.ap-file-icon) { display: flex; flex-direction: column; gap: 4px; }
.ap-drop strong { font-size: 12px; font-weight: 600; }
.ap-drop small { font-size: 10px; color: var(--text-3); }
.ap-drop-hit { position: absolute; inset: 0; cursor: pointer; }
.ap-file-icon { width: 36px; height: 36px; display: grid; place-items: center; border-radius: 50%; background: var(--accent); color: #fff; flex-shrink: 0; }
.ap-file-copy { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.ap-file-copy strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ap-file-remove { margin-left: auto; color: var(--text-3); flex-shrink: 0; }
.ap-file-remove:hover { color: #d05a5a; }
.ap-change { align-self: flex-start; font-size: 11px; color: var(--accent); }
.ap-err, .ap-warn { font-size: 10.5px; line-height: 1.6; }
.ap-err { color: #d05a5a; }
.ap-warn { color: var(--text-3); }
.ap-options { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 24px; padding: 14px 16px; border-radius: var(--r-sm); background: var(--bg-2); }
.ap-vol { display: inline-flex; align-items: center; gap: 9px; font-size: 11px; color: var(--text-2); }
.ap-vol svg { color: var(--accent); }
.ap-vol input { width: 110px; accent-color: var(--accent); }
.ap-vol em { font-style: normal; font-size: 10px; color: var(--text-3); width: 32px; }
.ap-toggle { display: inline-flex; align-items: center; gap: 7px; font-size: 11px; color: var(--text-2); cursor: pointer; }
.ap-toggle input { accent-color: var(--accent); }
@media (max-width: 720px) { .ap-grid { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 480px) { .ap-grid { grid-template-columns: 1fr; } }
</style>
