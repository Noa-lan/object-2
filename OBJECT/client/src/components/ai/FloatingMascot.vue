<script setup>
/* 全局悬浮角色：拖拽、动画状态、问候、迷你面板的宿主 */
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { useAiAssistant } from '@/composables/useAiAssistant'
import { useMascotPosition } from '@/composables/useMascotPosition'
import ThemeAwareMascot from './ThemeAwareMascot.vue'
import MiniChatPanel from './MiniChatPanel.vue'

const assistant = useAiAssistant()
const { ai, anim } = assistant
// 顶层 ref 绑定，模板才会自动解包
const animState = anim.state
const animBlinking = anim.blinking
const animReduced = anim.reduced
const greetingVisible = assistant.greetingVisible
const greetingText = assistant.greeting
const tilt = ref(0)
const hovering = ref(false)
const { pos, style, side, onPointerDown, moved } = useMascotPosition({
  onDragState: (v) => anim.set(v ? 'dragging' : 'idle')
})

const greetingSide = computed(() => side.value === 'left' ? 'right' : 'left')

function onEnter(e) {
  hovering.value = true
  if (anim.state.value !== 'dragging') anim.set('hover')
  const r = e.currentTarget.getBoundingClientRect()
  tilt.value = ((e.clientX - r.left) / r.width - 0.5) * 12
}
function onMove(e) {
  if (!hovering.value) return
  const r = e.currentTarget.getBoundingClientRect()
  tilt.value = ((e.clientX - r.left) / r.width - 0.5) * 12
}
function onLeave() {
  hovering.value = false
  tilt.value = 0
  if (anim.state.value === 'hover') anim.set('idle')
}
function onClick() {
  if (moved()) return
  anim.noteActivity()
  assistant.togglePanel()
}
function onSend(text) { assistant.send(text) }
function onSuggest(text) { assistant.send(text) }

let greetTimer = null
onMounted(() => {
  assistant.probe()
  greetTimer = setTimeout(() => assistant.maybeGreet(), 2600)
})
onBeforeUnmount(() => clearTimeout(greetTimer))
</script>

<template>
  <div class="mascot-host">
    <div
      class="mascot-drag" :class="{ dragging: animState === 'dragging', open: ai.panelOpen }"
      :style="style" @pointerdown="onPointerDown" @pointerenter="onEnter"
      @pointermove="onMove" @pointerleave="onLeave" @click="onClick"
      role="button" tabindex="0" aria-label="与 O 对话（可拖动）"
      @keydown.enter="onClick"
    >
      <ThemeAwareMascot :state="animState" :blinking="animBlinking" :reduced="animReduced" :tilt="tilt" />

      <transition name="bubble-pop">
        <button
          v-if="greetingVisible && !ai.panelOpen"
          class="greet-bubble" :class="greetingSide"
          @click.stop="assistant.togglePanel(true); assistant.dismissGreeting()"
        >{{ greetingText }}<span class="greet-tip">点我聊聊 ↗</span></button>
      </transition>
    </div>

    <transition name="chat-pop">
      <MiniChatPanel
        v-if="ai.panelOpen" :pos="pos"
        @close="assistant.togglePanel(false)" @send="onSend" @suggest="onSuggest"
      />
    </transition>
  </div>
</template>

<style scoped>
.mascot-host { position: relative; z-index: 6500; }
.mascot-drag {
  position: fixed; width: 62px; height: 70px; z-index: 6501;
  cursor: grab; touch-action: none; user-select: none;
  border-radius: 50%; outline: none;
  transition: filter 220ms var(--ease);
}
.mascot-drag:hover { filter: drop-shadow(0 6px 14px rgba(47,79,232,.16)); }
.mascot-drag.dragging { cursor: grabbing; }
.mascot-drag:focus-visible { box-shadow: 0 0 0 2px var(--accent); }
.mascot-drag.open { filter: drop-shadow(0 10px 22px rgba(47,79,232,.2)); }

/* 纯白 3D 立体气泡：饱满椭圆 + 左上高光 + 底部柔和阴影 + 小尾巴 */
.greet-bubble {
  position: absolute; bottom: 82px; width: 206px; min-height: 150px;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 8px; padding: 24px 22px; text-align: center;
  border: 0; border-radius: 50% / 48%;
  background: radial-gradient(ellipse at 32% 20%, #ffffff 0%, #ffffff 40%, #fafbfc 68%, #e7eaef 100%);
  box-shadow:
    inset 10px 14px 26px rgba(255,255,255,1),
    inset -12px -16px 30px rgba(158,168,186,.24),
    0 18px 34px rgba(28,38,64,.18),
    0 4px 10px rgba(28,38,64,.09);
  color: #1b2030; font-size: 14px; font-weight: 600; line-height: 1.6;
  letter-spacing: .01em; text-wrap: balance;
  animation: bubble-in 440ms var(--ease-out) both, bubble-float 4s ease-in-out 440ms infinite alternate;
  cursor: pointer;
}
.greet-bubble::before {
  content: ''; position: absolute; top: 18px; left: 30px; width: 78px; height: 32px;
  border-radius: 50%; transform: rotate(-16deg); pointer-events: none;
  background: radial-gradient(ellipse at center, rgba(255,255,255,.98) 0%, rgba(255,255,255,0) 72%);
}
.greet-bubble.right { right: -22px; }
.greet-bubble.left { left: -22px; }
.greet-bubble::after {
  content: ''; position: absolute; left: 32px; bottom: -17px; z-index: -1;
  width: 38px; height: 40px;
  background: linear-gradient(152deg, #fcfcfd 8%, #e6e9ef 100%);
  border-radius: 0 0 0 100%; transform: rotate(14deg);
  box-shadow: inset 4px -4px 10px rgba(255,255,255,.85), -4px 10px 14px rgba(28,38,64,.12);
}
.greet-bubble.right::after { left: auto; right: 32px; transform: scaleX(-1) rotate(10deg); }
.greet-tip { display: block; font-size: 9.5px; font-weight: 400; letter-spacing: .1em; color: #8a93a6; }
@keyframes bubble-in { from { transform: translateY(10px) scale(.88); } to { transform: translateY(0) scale(1); } }
@keyframes bubble-float { from { transform: translateY(0); } to { transform: translateY(-7px); } }

/* 气泡进入不设 opacity 起始态，避免动画被挂起时整颗气泡半透明 */
.bubble-pop-leave-active { transition: opacity 220ms var(--ease), transform 220ms var(--ease); }
.bubble-pop-leave-to { opacity: 0; transform: translateY(6px) scale(.94); }

.chat-pop-enter-active { transition: opacity 280ms var(--ease), transform 320ms var(--ease-out); }
.chat-pop-leave-active { transition: opacity 200ms var(--ease), transform 200ms var(--ease); }
.chat-pop-enter-from { opacity: 0; transform: translateY(10px) scale(.97); }
.chat-pop-leave-to { opacity: 0; transform: translateY(6px) scale(.98); }

@media (max-width: 640px) {
  .greet-bubble { max-width: 190px; }
}
@media (prefers-reduced-motion: reduce) {
  .greet-bubble { animation: none; }
  .chat-pop-enter-active, .chat-pop-leave-active { transition: none; }
}
</style>
