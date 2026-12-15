<script setup>
import { computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import ToastHost from '@/components/ToastHost.vue'
import CustomCursor from '@/components/CustomCursor.vue'
import ModalHost from '@/components/ModalHost.vue'
import FloatingMascot from '@/components/ai/FloatingMascot.vue'
import { initReveals } from '@/composables/useReveal'

const route = useRoute()
// AI 伙伴是全局悬浮组件：应用页与静室可见，首页与公开展览页保持干净
const showCompanion = computed(() => route.path.startsWith('/app') || route.path.startsWith('/quiet-room'))

let dispose
onMounted(() => { dispose = initReveals() })
onBeforeUnmount(() => { if (dispose) dispose() })
</script>

<template>
  <router-view />
  <FloatingMascot v-if="showCompanion" />
  <ToastHost />
  <CustomCursor />
  <ModalHost />
</template>
