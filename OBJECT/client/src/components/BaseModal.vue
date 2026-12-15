<script setup>
import { onMounted, onBeforeUnmount } from 'vue'
import { X } from 'lucide-vue-next'
const props = defineProps({
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' },
  wide: { type: Boolean, default: false }
})
const emit = defineEmits(['close'])
const onKey = (e) => { if (e.key === 'Escape') emit('close') }
onMounted(() => {
  document.addEventListener('keydown', onKey)
  document.body.style.overflow = 'hidden'
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <Transition name="fade" appear>
      <div class="modal-backdrop" @click.self="emit('close')">
        <Transition name="pop" appear>
          <div class="modal-panel surface" :class="{ wide }" role="dialog" aria-modal="true">
            <div class="modal-head">
              <div>
                <span v-if="subtitle" class="eyebrow">{{ subtitle }}</span>
                <h3 class="display">{{ title }}</h3>
              </div>
              <button class="icon-btn" aria-label="关闭" @click="emit('close')"><X :size="19" :stroke-width="1.6" /></button>
            </div>
            <div class="modal-body"><slot /></div>
            <div v-if="$slots.footer" class="modal-foot"><slot name="footer" /></div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
