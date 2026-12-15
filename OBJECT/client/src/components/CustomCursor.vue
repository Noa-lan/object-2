<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { canUsePointerEffects } from '@/composables/usePointer'

const visible = ref(false)
const label = ref('')
const mode = ref('')
const el = ref(null)
let raf = 0
let tx = -100, ty = -100, cx = -100, cy = -100

function onMove(e) {
  tx = e.clientX; ty = e.clientY
  visible.value = true
  if (!raf) raf = requestAnimationFrame(tick)
}
function tick() {
  cx += (tx - cx) * 0.22
  cy += (ty - cy) * 0.22
  if (el.value) el.value.style.transform = `translate3d(${cx - (mode.value === 'label' ? 34 : mode.value === 'hover' ? 13 : 6)}px, ${cy - (mode.value === 'label' ? 34 : mode.value === 'hover' ? 13 : 6)}px, 0)`
  if (Math.abs(tx - cx) > 0.3 || Math.abs(ty - cy) > 0.3) raf = requestAnimationFrame(tick)
  else raf = 0
}
function onOver(e) {
  const target = e.target instanceof Element ? e.target.closest('[data-cursor]') : null
  const value = target?.getAttribute('data-cursor') || ''
  if (value === 'hover') { mode.value = 'hover'; label.value = '' }
  else if (value) { mode.value = 'label'; label.value = value }
  else { mode.value = ''; label.value = '' }
}
function onLeave() { visible.value = false; mode.value = ''; label.value = '' }

onMounted(() => {
  if (!canUsePointerEffects()) return
  window.addEventListener('mousemove', onMove, { passive: true })
  document.addEventListener('mouseover', onOver, { passive: true })
  document.addEventListener('mouseleave', onLeave)
})
onBeforeUnmount(() => {
  window.removeEventListener('mousemove', onMove)
  document.removeEventListener('mouseover', onOver)
  document.removeEventListener('mouseleave', onLeave)
  if (raf) cancelAnimationFrame(raf)
})
</script>

<template>
  <div ref="el" class="custom-cursor" :class="{ visible, 'label-mode': mode === 'label', 'hover-mode': mode === 'hover' }">
    <span>{{ label }}</span>
  </div>
</template>
