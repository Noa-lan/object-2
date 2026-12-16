<script setup>
import { ref } from 'vue'
import { Upload, Check } from 'lucide-vue-next'

const props = defineProps({ modelValue: { type: String, default: '' } })
const emit = defineEmits(['update:modelValue'])

const covers = [
  'o01-cinema', 'o03-book', 'o06-vinyl', 'o10-painting', 'o17-paris',
  'o12-abstract', 'o28-arch-white', 'o20-lake', 'c01-editorial', 'c02-film',
  'c03-arch', 'c04-nature', 'c05-art', 'e01-museum', 'o23-ocean', 'o21-forest'
].map(n => `/images/${n}.jpg`)

const fileInput = ref(null)
/* 上传的封面要随档案 PUT 到服务端才能跨设备可见：先压到长边 1400px 的 JPEG，
   一般 100~300KB，避开云函数请求体上限，也避免把 5MB 的 base64 塞进数据库。 */
function onFile(e) {
  const file = e.target.files?.[0]
  if (!file) return
  if (!file.type.startsWith('image/')) return
  if (file.size > 5 * 1024 * 1024) return
  const url = URL.createObjectURL(file)
  const img = new Image()
  img.onload = () => {
    URL.revokeObjectURL(url)
    const max = 1400
    const scale = Math.min(1, max / Math.max(img.width, img.height))
    const w = Math.max(1, Math.round(img.width * scale))
    const h = Math.max(1, Math.round(img.height * scale))
    const cv = document.createElement('canvas')
    cv.width = w; cv.height = h
    const ctx = cv.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    emit('update:modelValue', cv.toDataURL('image/jpeg', 0.82))
  }
  img.onerror = () => { URL.revokeObjectURL(url) }
  img.src = url
}
</script>

<template>
  <div class="cover-picker">
    <div class="cover-preview media">
      <img v-if="modelValue" :src="modelValue" alt="封面预览" />
      <span v-else class="cover-empty">还没有选封面</span>
    </div>
    <div class="cover-tools">
      <div class="cover-grid">
        <button v-for="c in covers" :key="c" type="button" class="cover-thumb" :class="{ selected: modelValue === c }" @click="emit('update:modelValue', c)" :title="c">
          <img :src="c" alt="" loading="lazy" />
          <Check v-if="modelValue === c" :size="13" :stroke-width="2.4" />
        </button>
      </div>
      <button type="button" class="cover-upload" @click="fileInput.click()">
        <Upload :size="14" :stroke-width="1.7" /> 上传自己的图片 <span>· JPG / PNG，最大 5 MB</span>
      </button>
      <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="onFile" />
    </div>
  </div>
</template>

<style scoped>
.cover-picker { display: grid; grid-template-columns: 132px 1fr; gap: 18px; }
.cover-preview { aspect-ratio: 3 / 4; border: 1px solid var(--border-soft); border-radius: var(--r-sm); display: flex; align-items: flex-end; }
.cover-preview img { width: 100%; height: 100%; object-fit: cover; }
.cover-empty { padding: 10px; font-size: 10px; color: var(--text-3); }
.cover-grid { display: grid; grid-template-columns: repeat(8, 1fr); gap: 6px; }
.cover-thumb { position: relative; aspect-ratio: 1; padding: 0; border: 1px solid var(--border-soft); border-radius: 2px; overflow: hidden; transition: border-color var(--t-micro), transform var(--t-micro); }
.cover-thumb img { width: 100%; height: 100%; object-fit: cover; filter: var(--img-filter); }
.cover-thumb:hover { transform: scale(1.06); border-color: var(--accent); z-index: 1; }
.cover-thumb.selected { border: 2px solid var(--accent); }
.cover-thumb svg { position: absolute; right: 3px; bottom: 3px; color: var(--accent); }
.cover-upload { display: flex; align-items: center; gap: 8px; margin-top: 12px; font-size: 11px; color: var(--text-2); transition: color var(--t-micro); }
.cover-upload:hover { color: var(--accent); }
.cover-upload span { color: var(--text-3); }
@media (max-width: 720px) { .cover-picker { grid-template-columns: 100px 1fr; gap: 12px; } .cover-grid { grid-template-columns: repeat(5, 1fr); } }
</style>
