<script setup>
import { ref, nextTick, watch } from 'vue'
import { ArrowUp } from 'lucide-vue-next'
const props = defineProps({ disabled: { type: Boolean, default: false } })
const emit = defineEmits(['send'])
const text = ref('')
const el = ref(null)

function resize() {
  const t = el.value
  if (!t) return
  t.style.height = 'auto'
  t.style.height = Math.min(t.scrollHeight, 108) + 'px'
}
function submit() {
  const v = text.value.trim()
  if (!v || props.disabled) return
  emit('send', v)
  text.value = ''
  nextTick(resize)
}
function onKey(e) {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit() }
}
watch(text, () => nextTick(resize))
defineExpose({ focus: () => el.value?.focus() })
</script>

<template>
  <div class="chat-input" :class="{ busy: disabled }">
    <textarea
      ref="el" v-model="text" rows="1" class="ci-textarea"
      placeholder="问一句什么…" :disabled="disabled"
      @input="resize" @keydown="onKey"
      aria-label="给 O 发消息"
    ></textarea>
    <button class="ci-send" :disabled="disabled || !text.trim()" aria-label="发送" @click="submit">
      <ArrowUp :size="15" :stroke-width="2" />
    </button>
  </div>
</template>

<style scoped>
.chat-input {
  display: flex; align-items: flex-end; gap: 8px;
  padding: 10px 10px 10px 12px; border-top: 1px solid var(--border-soft);
  background: var(--surface);
}
.ci-textarea {
  flex: 1; min-height: 34px; max-height: 108px; padding: 8px 2px;
  border: 0; outline: none; resize: none; background: transparent;
  font-size: 12px; line-height: 1.6; color: var(--text);
}
.ci-textarea::placeholder { color: var(--text-3); }
.ci-textarea:disabled { opacity: .6; }
.ci-send {
  width: 30px; height: 30px; flex-shrink: 0; display: grid; place-items: center;
  border-radius: 50%; background: var(--accent); color: var(--text-on-accent);
  transition: transform 180ms var(--ease-out), opacity 180ms;
}
.ci-send:hover:not(:disabled) { transform: translateY(-2px); }
.ci-send:disabled { opacity: .35; cursor: not-allowed; }
</style>
