<script setup>
import { ref, computed, nextTick } from 'vue'
import { useCommunity } from '@/composables/useCommunity'
const { store, topics } = useCommunity()
const emit = defineEmits(['published'])

const text = ref('')
const topic = ref('')
const focused = ref(false)
const notice = ref('')
const el = ref(null)
const remain = computed(() => 500 - text.value.length)
const canSend = computed(() => text.value.trim().length > 0 && remain.value >= 0)

function resize() {
  const t = el.value
  if (!t) return
  t.style.height = 'auto'
  t.style.height = Math.min(t.scrollHeight, 260) + 'px'
}
async function publish() {
  if (!canSend.value) return
  const res = await store.createPost({ content: text.value, topic: topic.value })
  if (!res.ok) { notice.value = res.reason || '再检查一下。'; return }
  notice.value = res.screened ? res.reason : ''
  text.value = ''; topic.value = ''
  nextTick(resize)
  emit('published')
}
function setContent(v) {
  text.value = v ? `关于「${v}」：` : ''
  focused.value = true
  nextTick(() => { resize(); el.value?.focus() })
}
function onKey(e) {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); publish() }
}
defineExpose({ setContent })
</script>

<template>
  <section class="composer" :class="{ focused }">
    <textarea
      ref="el" v-model="text" class="cp-textarea" rows="1" maxlength="560"
      placeholder="Leave a thought here…"
      @focus="focused = true" @blur="focused = false" @input="resize" @keydown="onKey"
      aria-label="写下一句想法"
    ></textarea>
    <div class="cp-bottom">
      <div class="cp-topics">
        <span class="cp-topics-label">话题（可选）</span>
        <button
          v-for="t in topics" :key="t" class="cp-topic" :class="{ on: topic === t }"
          @click="topic = topic === t ? '' : t"
        >{{ t }}</button>
      </div>
      <div class="cp-send-row">
        <span class="cp-count" :class="{ over: remain < 0 }">{{ text.length }} / 500</span>
        <button class="cp-send" :disabled="!canSend" @click="publish">留下这句</button>
      </div>
    </div>
    <p v-if="notice" class="cp-notice">{{ notice }}</p>
    <p v-else class="cp-hint">不用写完整，一句就好。⌘ / Ctrl + Enter 也可以发布。</p>
  </section>
</template>

<style scoped>
.composer { padding: 26px 0 24px; border-bottom: 1px solid var(--qr-line); }
.cp-textarea {
  display: block; width: 100%; min-height: 46px; padding: 0; border: 0; outline: none;
  background: transparent; resize: none; overflow: hidden;
  font-family: var(--font-hand); font-size: clamp(19px, 2.4vw, 25px); line-height: 1.65;
  color: var(--qr-ink); transition: min-height 300ms var(--ease);
}
.composer.focused .cp-textarea { min-height: 92px; }
.cp-textarea::placeholder { color: var(--qr-ink-3); font-style: normal; }
.cp-bottom { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; margin-top: 16px; }
.cp-topics { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.cp-topics-label { font-size: 10px; letter-spacing: .08em; color: var(--qr-ink-3); margin-right: 4px; }
.cp-topic { font-size: 10.5px; padding: 4px 9px; border: 1px solid var(--qr-line); border-radius: 100px; color: var(--qr-ink-2); transition: all 180ms; }
.cp-topic:hover { border-color: var(--qr-accent); color: var(--qr-accent); }
.cp-topic.on { border-color: var(--qr-accent); color: var(--qr-accent); }
.cp-send-row { display: flex; align-items: center; gap: 14px; flex-shrink: 0; }
.cp-count { font-size: 10px; color: var(--qr-ink-3); font-variant-numeric: tabular-nums; }
.cp-count.over { color: #c0523f; }
.cp-send { font-size: 11px; letter-spacing: .1em; padding: 9px 18px; border: 1px solid var(--qr-ink); color: var(--qr-ink); border-radius: var(--r-sm); transition: all 220ms var(--ease); }
.cp-send:hover:not(:disabled) { background: var(--qr-ink); color: var(--qr-bg); }
.cp-send:disabled { opacity: .35; cursor: not-allowed; }
.cp-hint, .cp-notice { font-size: 10.5px; color: var(--qr-ink-3); margin-top: 12px; }
.cp-notice { color: var(--qr-accent); line-height: 1.7; }
@media (max-width: 640px) { .cp-bottom { flex-direction: column; align-items: stretch; gap: 14px; } .cp-send-row { justify-content: space-between; } }
</style>
