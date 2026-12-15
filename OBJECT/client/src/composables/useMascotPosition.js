/* ============================================================
   useMascotPosition — 拖动、视口约束、边缘吸附、位置持久化
   桌面 pointer / 移动端 touch 统一走 Pointer Events
   ============================================================ */
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useAiStore } from '@/stores/ai'

export const MASCOT_SIZE = 62

function isMobile() { return window.innerWidth <= 640 }
// 别贴着屏幕边缘：桌面往里 56px，移动端 26px
function edgePad() { return isMobile() ? 26 : 56 }
// 移动端给底部 tab bar 与发布按钮留出安全区，避免遮住关键操作
function bottomGuard() { return isMobile() ? 130 : 20 }
function topGuard() { return isMobile() ? 72 : 20 }

function clampPos(p) {
  const w = window.innerWidth, h = window.innerHeight, pad = edgePad()
  return {
    x: Math.min(Math.max(p.x, pad), Math.max(pad, w - MASCOT_SIZE - pad)),
    y: Math.min(Math.max(p.y, topGuard()), Math.max(topGuard(), h - MASCOT_SIZE - bottomGuard()))
  }
}

function defaultPos() {
  return clampPos({
    x: window.innerWidth - MASCOT_SIZE - edgePad(),
    // 抬高一点，避开右下角的 toast（toast-host: right 26 / bottom 26）
    y: window.innerHeight - MASCOT_SIZE - (isMobile() ? 140 : 96)
  })
}

export function useMascotPosition({ onDragState } = {}) {
  const ai = useAiStore()
  const pos = ref(clampPos(ai.settings.widgetPosition || defaultPos()))
  const dragging = ref(false)
  const style = computed(() => ({ left: `${pos.value.x}px`, top: `${pos.value.y}px` }))
  /** 面板应该出现在哪一侧 */
  const side = computed(() => pos.value.x > window.innerWidth / 2 ? 'left' : 'right')
  const vertical = computed(() => pos.value.y > window.innerHeight * 0.55 ? 'up' : 'down')

  let start = null
  let moved = false

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return
    start = { px: e.clientX, py: e.clientY, x: pos.value.x, y: pos.value.y }
    moved = false
    dragging.value = true
    onDragState && onDragState(true)
    window.addEventListener('pointermove', onPointerMove, { passive: false })
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
    // 不在 pointerdown 里 preventDefault，否则会吞掉 click；触屏拖动交给 CSS 的 touch-action: none
  }
  function onPointerMove(e) {
    if (!start) return
    const dx = e.clientX - start.px, dy = e.clientY - start.py
    if (!moved && Math.hypot(dx, dy) > 5) moved = true
    if (!moved) return
    pos.value = clampPos({ x: start.x + dx, y: start.y + dy })
    e.preventDefault()
  }
  function onPointerUp() {
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
    start = null
    dragging.value = false
    onDragState && onDragState(false)
    if (moved) {
      // 轻柔吸附到最近的横向边缘，纵向保持不越界
      const w = window.innerWidth
      const pad = edgePad()
      const x = pos.value.x + MASCOT_SIZE / 2 < w / 2 ? pad : w - MASCOT_SIZE - pad
      pos.value = clampPos({ x, y: pos.value.y })
      ai.savePosition({ ...pos.value })
    }
  }

  function onResize() {
    pos.value = clampPos(pos.value)
  }
  onMounted(() => window.addEventListener('resize', onResize))
  onBeforeUnmount(() => {
    window.removeEventListener('resize', onResize)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
  })

  return { pos, style, dragging, moved: () => moved, side, vertical, onPointerDown, isMobile }
}
