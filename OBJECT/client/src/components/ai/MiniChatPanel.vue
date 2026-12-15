<script setup>
import { computed, ref, watch, nextTick, onMounted } from 'vue'
import { X, Trash2 } from 'lucide-vue-next'
import { useAiAssistant } from '@/composables/useAiAssistant'
import { MASCOT_SIZE } from '@/composables/useMascotPosition'
import ChatMessage from './ChatMessage.vue'
import ChatInput from './ChatInput.vue'

const props = defineProps({ pos: { type: Object, required: true } })
const emit = defineEmits(['close', 'send', 'suggest'])
const { ai, anim, context, sending, clearHistory } = useAiAssistant()
const listEl = ref(null)
const inputEl = ref(null)
const PAGE_LABEL = {
  dashboard: '总览', archive: 'tree.', 'object-detail': '物件详情',
  collections: '清单', 'collection-detail': '清单详情', exhibitions: '展览',
  'exhibition-editor': '编辑展览', memories: '记忆', profile: '我的',
  settings: '设置', 'quiet-room': '留白', home: '首页',
  'public-exhibition': '公开展览', login: '登录'
}
const statusText = computed(() => ({
  idle: '在这儿', hover: '在听', thinking: '想着',
  speaking: '说着', dragging: '跟着你', sleeping: '打盹'
}[anim.state.value] || '在这儿'))
const pageLabel = computed(() => PAGE_LABEL[context.value.pageName] || 'OBJECT.')

/* 面板自动重定位：始终留在视口内，移动端贴底避开底部导航 */
const panelStyle = computed(() => {
  if (window.innerWidth <= 640) return {}
  const W = 328, H = Math.min(440, window.innerHeight * 0.66)
  const vw = window.innerWidth, vh = window.innerHeight
  // 桌面端避开固定侧栏，不遮挡关键导航
  const leftMin = vw > 1024 ? 256 : 12
  let left = props.pos.x + MASCOT_SIZE / 2 - W / 2
  left = Math.min(Math.max(left, leftMin), Math.max(leftMin, vw - W - 12))
  let top = props.pos.y - H - 14
  if (top < 76) top = props.pos.y + MASCOT_SIZE + 14
  top = Math.min(Math.max(top, 76), Math.max(76, vh - H - 12))
  return { left: `${left}px`, top: `${top}px`, width: `${W}px`, height: `${H}px` }
})

function scrollBottom() {
  nextTick(() => { if (listEl.value) listEl.value.scrollTop = listEl.value.scrollHeight })
}
watch(() => ai.activeMessages.length, scrollBottom)
watch(() => ai.activeMessages.map(m => m.content).join('|'), scrollBottom)
onMounted(() => { scrollBottom(); inputEl.value?.focus() })

function onClear() {
  clearHistory()
  anim.temporarily('thinking', 500)
}
</script>

<template>
  <section class="mini-chat" :style="panelStyle" role="dialog" aria-label="与 O 的对话">
    <header class="mc-head">
      <div class="mc-id">
        <span class="mc-avatar">O</span>
        <span class="mc-names">
          <strong>O</strong>
          <small><i class="live-dot"></i>{{ statusText }}<span class="dot-sep">·</span>{{ pageLabel }}<span class="dot-sep">·</span>{{ ai.mode === 'server' ? 'DeepSeek 在线' : '本地演示' }}</small>
        </span>
      </div>
      <div class="mc-actions">
        <button class="mc-act" :title="'清空对话'" aria-label="清空对话" @click="onClear"><Trash2 :size="14" :stroke-width="1.6" /></button>
        <button class="mc-act" title="关闭" aria-label="关闭对话" @click="emit('close')"><X :size="15" :stroke-width="1.7" /></button>
      </div>
    </header>

    <div ref="listEl" class="mc-list">
      <div v-if="!ai.activeMessages.length" class="mc-welcome">
        <div class="mc-suggest">
          <button v-for="s in ['这页能做什么？', '帮我想个展览标题', '留白是什么？']" :key="s" @click="$emit('suggest', s)">{{ s }}</button>
        </div>
      </div>
      <ChatMessage
        v-for="m in ai.activeMessages" :key="m.id" :message="m"
        :streaming="sending && m === ai.activeMessages[ai.activeMessages.length - 1]"
      />
    </div>

    <footer class="mc-foot">
      <ChatInput ref="inputEl" :disabled="sending" @send="$emit('send', $event)" />
      <span class="mc-hint">Enter 发送 · Shift + Enter 换行</span>
    </footer>
  </section>
</template>

<style scoped>
.mini-chat {
  position: fixed; z-index: 6500; display: flex; flex-direction: column;
  background: var(--surface); border: 1px solid var(--border-soft); border-radius: var(--r-md);
  box-shadow: var(--shadow-hover); overflow: hidden;
}
.mc-head {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 12px 12px 12px 14px; border-bottom: 1px solid var(--border-soft); background: var(--surface);
}
.mc-id { display: flex; align-items: center; gap: 10px; min-width: 0; }
.mc-avatar {
  width: 30px; height: 30px; flex-shrink: 0; display: grid; place-items: center;
  border-radius: 50%; background: var(--accent-soft); color: var(--accent);
  font-family: var(--font-display); font-size: 18px; font-weight: 600;
}
.mc-names { display: flex; flex-direction: column; min-width: 0; }
.mc-names strong { font-size: 12.5px; font-weight: 600; letter-spacing: .01em; }
.mc-names em { font-style: normal; font-weight: 400; color: var(--text-2); font-size: 11px; }
.mc-names small { display: flex; align-items: center; gap: 5px; font-size: 9.5px; color: var(--text-3); white-space: nowrap; }
.live-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--accent); }
.dot-sep { opacity: .6; }
.mc-actions { display: flex; gap: 2px; flex-shrink: 0; }
.mc-act { width: 27px; height: 27px; display: grid; place-items: center; border-radius: var(--r-sm); color: var(--text-3); transition: all 160ms; }
.mc-act:hover { color: var(--accent); background: var(--accent-soft); }

.mc-list { flex: 1; overflow-y: auto; padding: 16px 14px; display: flex; flex-direction: column; gap: 12px; }
.mc-welcome { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; padding: 4px 2px 8px; }
.mc-suggest { display: flex; flex-wrap: wrap; gap: 6px; }
.mc-suggest button { font-size: 10.5px; padding: 6px 10px; border: 1px solid var(--border-soft); border-radius: 100px; color: var(--text-2); transition: all 180ms; }
.mc-suggest button:hover { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }

.mc-foot { background: var(--surface); }
.mc-hint { display: block; padding: 0 12px 8px; font-size: 9px; letter-spacing: .04em; color: var(--text-3); }

@media (max-width: 640px) {
  .mini-chat {
    left: 12px !important; right: 12px !important; top: auto !important;
    bottom: 74px; width: auto !important; height: min(62vh, 440px) !important;
  }
}
</style>
