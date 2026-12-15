<script setup>
/* 主题感知的角色包装：把状态翻译成中文状态词，配色由全局主题变量驱动 */
import { computed } from 'vue'
import { useArchiveStore } from '@/stores/archive'
import MascotAnimation from './MascotAnimation.vue'

const props = defineProps({
  state: { type: String, default: 'idle' },
  blinking: { type: Boolean, default: false },
  reduced: { type: Boolean, default: false },
  tilt: { type: Number, default: 0 }
})
const archive = useArchiveStore()
const LABEL = {
  idle: '待机', hover: '在听', thinking: '想着',
  speaking: '说着', dragging: '跟我走', sleeping: '打盹'
}
const status = computed(() => LABEL[props.state] || '待机')
const themeLabel = computed(() => archive.theme === 'night' ? '夜间' : '日间')
</script>

<template>
  <span class="theme-aware-mascot" :data-theme-mode="themeLabel" :aria-label="`O，${status}`" role="img">
    <MascotAnimation :state="state" :blinking="blinking" :reduced="reduced" :tilt="tilt" />
    <span class="sr-only">{{ status }}</span>
  </span>
</template>

<style scoped>
.theme-aware-mascot { display: block; line-height: 0; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
