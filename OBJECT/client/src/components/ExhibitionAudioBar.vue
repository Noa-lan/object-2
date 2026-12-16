<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { Music2, Play, Pause, Volume2, VolumeX, Plus } from 'lucide-vue-next'
import { useExhibitionAudio } from '@/composables/useExhibitionAudio'

const props = defineProps({
  exhibition: { type: Object, default: null },
  theme: { type: String, default: 'dark' },   // dark = 深蓝展厅空间；light = 公开页/浮层
  editable: { type: Boolean, default: true }
})
const router = useRouter()
const { state, bind, toggle, setVolume, stop } = useExhibitionAudio()
const volOpen = ref(false)

/* 公开页的配乐 url 可能是几 MB 的 dataURL，签名里只留标记，不做大字符串序列化 */
const audioSig = (a) => a ? JSON.stringify({ ...a, url: a.url ? 'inline' : undefined }) : ''
onMounted(() => bind(props.exhibition))
// 切展览、或同一展览改了配乐（含异步取回公开配乐），都重新绑定并淡入
watch(() => props.exhibition
  ? `${props.exhibition.id}|${audioSig(props.exhibition.audio)}`
  : '', () => bind(props.exhibition))
onBeforeUnmount(() => stop())

function toEditor() {
  if (!props.exhibition?.id) return
  router.push(`/app/exhibitions/${props.exhibition.id}/edit`)
}
</script>

<template>
  <div class="sound-bar" :class="[theme, { playing: state.playing, silent: state.kind === 'none' }]">
    <button class="sb-main" :title="state.needGesture ? '点一下开启声音' : (state.playing ? '暂停' : '播放')" @click="state.kind === 'none' && editable ? toEditor() : toggle()">
      <span class="sb-icon">
        <Music2 v-if="state.kind === 'none'" :size="16" :stroke-width="1.7" />
        <Pause v-else-if="state.playing" :size="15" :stroke-width="1.8" />
        <Play v-else :size="15" :stroke-width="1.8" />
      </span>
      <span class="sb-wave" aria-hidden="true"><i v-for="n in 9" :key="n" :style="{ '--i': n }"></i></span>
      <span class="sb-copy">
        <strong>{{ state.needGesture ? '点一下开启声音' : state.label }}</strong>
        <small>{{ state.error || (state.needGesture ? '浏览器需要你点一下才会出声' : state.sub) }}</small>
      </span>
      <Plus v-if="state.kind === 'none' && editable" :size="14" :stroke-width="1.7" class="sb-plus" />
    </button>

    <div v-if="state.kind !== 'none'" class="sb-tools">
      <button class="sb-vol-btn" title="音量" @click="volOpen = !volOpen">
        <VolumeX v-if="state.volume === 0" :size="15" :stroke-width="1.6" />
        <Volume2 v-else :size="15" :stroke-width="1.6" />
      </button>
      <input v-if="volOpen" class="sb-vol" type="range" min="0" max="1" step="0.01"
        :value="state.volume" title="音量" @input="setVolume($event.target.value)" />
    </div>
    <span v-if="state.warning" class="sb-warning">{{ state.warning }}</span>
  </div>
</template>

<style scoped>
.sound-bar {
  position: relative; display: inline-flex; align-items: center; gap: 8px;
  padding: 7px 10px; border-radius: 100px; backdrop-filter: blur(16px);
  font-family: var(--font-sans, inherit); transition: all var(--t-micro);
}
.sound-bar.dark {
  color: rgba(236,240,255,.9); background: rgba(150,175,255,.09);
  border: 1px solid rgba(160,185,255,.22); box-shadow: 0 8px 30px rgba(0,0,0,.22);
}
.sound-bar.light {
  color: var(--text); background: color-mix(in srgb, var(--surface) 88%, transparent);
  border: 1px solid var(--border-soft); box-shadow: var(--shadow);
}
.sb-main { display: inline-flex; align-items: center; gap: 10px; padding: 0; color: inherit; min-width: 0; }
.sb-icon { width: 30px; height: 30px; flex-shrink: 0; display: grid; place-items: center; border-radius: 50%; }
.dark .sb-icon { background: rgba(157,180,255,.18); color: #cdd8ff; }
.light .sb-icon { background: var(--accent-soft); color: var(--accent); }
.sound-bar.playing .sb-icon { box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 14%, transparent); }
.sb-wave { display: flex; align-items: center; gap: 2px; height: 18px; width: 34px; flex-shrink: 0; opacity: .5; }
.sb-wave i { width: 2px; height: 3px; border-radius: 2px; background: currentColor; transform-origin: center; }
.sound-bar.playing .sb-wave { opacity: .95; }
.sound-bar.playing .sb-wave i { animation: sb-beat 900ms ease-in-out infinite alternate; animation-delay: calc(var(--i) * 90ms); }
@keyframes sb-beat { from { height: 3px; } to { height: calc(4px + var(--i) * 1.4px); } }
.sb-copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; text-align: left; }
.sb-copy strong { font-size: 11px; font-weight: 600; letter-spacing: .03em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 168px; }
.sb-copy small { font-size: 9px; letter-spacing: .04em; opacity: .6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 168px; }
.sb-plus { opacity: .6; flex-shrink: 0; }
.sb-tools { display: flex; align-items: center; gap: 6px; }
.sb-vol-btn { width: 26px; height: 26px; display: grid; place-items: center; border-radius: 50%; opacity: .7; transition: opacity var(--t-micro); }
.sb-vol-btn:hover { opacity: 1; }
.sb-vol { width: 68px; height: 3px; accent-color: var(--accent); cursor: pointer; }
.sb-warning { position: absolute; right: 0; bottom: -32px; width: 240px; font-size: 9.5px; line-height: 1.6; opacity: .68; text-align: right; }
.sound-bar.silent .sb-main { cursor: pointer; }
@media (prefers-reduced-motion: reduce) { .sound-bar.playing .sb-wave i { animation: none; height: 9px; } }
@media (max-width: 620px) { .sb-copy small, .sb-wave { display: none; } .sb-copy strong { max-width: 120px; } }
</style>
