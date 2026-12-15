/* ============================================================
   useMascotAnimation — 角色状态机
   idle / hover / thinking / speaking / dragging / sleeping
   只在需要时跑计时器，尊重 prefers-reduced-motion
   ============================================================ */
import { ref, onMounted, onBeforeUnmount } from 'vue'

export function useMascotAnimation() {
  const state = ref('idle')
  const blinking = ref(false)
  const reduced = ref(false)
  let blinkTimer = null, sleepTimer = null, restore = null
  const SLEEP_AFTER = 90 * 1000 // 长时间无交互后休眠

  function noteActivity() {
    if (state.value === 'sleeping') state.value = 'idle'
    clearTimeout(sleepTimer)
    if (!reduced.value) sleepTimer = setTimeout(() => { if (state.value === 'idle') state.value = 'sleeping' }, SLEEP_AFTER)
  }
  function scheduleBlink() {
    clearTimeout(blinkTimer)
    if (reduced.value) return
    blinkTimer = setTimeout(() => {
      blinking.value = true
      setTimeout(() => { blinking.value = false; scheduleBlink() }, 160)
    }, 3200 + Math.random() * 3200)
  }
  function set(next) {
    if (reduced.value && (next === 'thinking' || next === 'speaking')) return
    state.value = next
    noteActivity()
  }
  /** 临时状态，结束后回到 idle */
  function temporarily(next, ms) {
    clearTimeout(restore)
    set(next)
    restore = setTimeout(() => { if (state.value === next) state.value = 'idle' }, ms)
  }

  onMounted(() => {
    reduced.value = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    scheduleBlink(); noteActivity()
    window.addEventListener('pointerdown', noteActivity, { passive: true })
    window.addEventListener('keydown', noteActivity, { passive: true })
  })
  onBeforeUnmount(() => {
    clearTimeout(blinkTimer); clearTimeout(sleepTimer); clearTimeout(restore)
    window.removeEventListener('pointerdown', noteActivity)
    window.removeEventListener('keydown', noteActivity)
  })

  return { state, blinking, reduced, set, temporarily, noteActivity }
}
