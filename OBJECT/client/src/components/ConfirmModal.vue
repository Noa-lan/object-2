<script setup>
import { computed } from 'vue'
import { AlertTriangle } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import BaseModal from './BaseModal.vue'

const store = useArchiveStore()
const payload = computed(() => store.modal?.payload || {})
function confirm() {
  if (typeof payload.value.onConfirm === 'function') payload.value.onConfirm()
  store.closeModal()
}
</script>

<template>
  <BaseModal :title="payload.title || '确定要继续吗？'" subtitle="确认操作" @close="store.closeModal()">
    <div class="confirm-body">
      <AlertTriangle :size="22" :stroke-width="1.4" />
      <p>{{ payload.message }}</p>
    </div>
    <template #footer>
      <button class="btn" @click="store.closeModal()">取消</button>
      <button class="btn btn-primary" @click="confirm">{{ payload.confirmLabel || '确认' }}</button>
    </template>
  </BaseModal>
</template>

<style scoped>
.confirm-body { display: flex; gap: 16px; align-items: flex-start; }
.confirm-body svg { color: var(--accent); flex-shrink: 0; margin-top: 2px; }
.confirm-body p { font-size: 13.5px; line-height: 1.8; color: var(--text-2); }
</style>
