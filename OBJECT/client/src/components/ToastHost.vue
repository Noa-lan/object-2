<script setup>
import { Check, Info } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
const store = useArchiveStore()
</script>

<template>
  <TransitionGroup name="toast" tag="div" class="toast-host">
    <div v-for="t in store.toasts" :key="t.id" class="toast" @click="store.dismissToast(t.id)">
      <Info v-if="t.kind === 'info'" :size="15" :stroke-width="1.8" />
      <Check v-else :size="15" :stroke-width="1.8" />
      <span>{{ t.message }}</span>
    </div>
  </TransitionGroup>
</template>
