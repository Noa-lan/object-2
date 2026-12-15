<script setup>
import { Archive } from 'lucide-vue-next'
defineProps({
  title: { type: String, default: '这里还空着' },
  text: { type: String, default: '' },
  action: { type: String, default: '' }
})
const emit = defineEmits(['action'])
</script>

<template>
  <div class="empty">
    <Archive :size="30" :stroke-width="1.2" />
    <h3 class="display">{{ title }}</h3>
    <p v-if="text">{{ text }}</p>
    <button v-if="action" class="btn btn-sm" @click="emit('action')">{{ action }}</button>
  </div>
</template>
