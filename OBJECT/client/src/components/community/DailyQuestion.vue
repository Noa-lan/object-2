<script setup>
const props = defineProps({ question: { type: String, default: '' } })
const emit = defineEmits(['use'])
</script>

<template>
  <section class="daily-q">
    <span class="dq-label">TODAY'S QUESTION <i>·</i> 今日之问</span>
    <p class="dq-text">{{ question }}</p>
    <div class="dq-foot">
      <span>可以跳过，这只是一句提示。</span>
      <button @click="emit('use', props.question)">就这个写一句 ↗</button>
    </div>
  </section>
</template>

<style scoped>
.daily-q { padding: 22px 0 20px; border-top: 1px solid var(--qr-line); border-bottom: 1px solid var(--qr-line); }
.dq-label { font-size: 9.5px; font-weight: 600; letter-spacing: .2em; color: var(--qr-ink-2); }
.dq-label i { font-style: normal; margin: 0 6px; opacity: .6; }
.dq-text { font-family: var(--font-hand); font-size: clamp(21px, 2.6vw, 29px); line-height: 1.5; color: var(--qr-ink); margin: 12px 0 14px; }
.dq-foot { display: flex; align-items: center; justify-content: space-between; gap: 16px; font-size: 11px; color: var(--qr-ink-3); }
.dq-foot button { font-size: 11px; color: var(--qr-accent); border-bottom: 1px solid transparent; padding-bottom: 2px; transition: border-color 180ms; }
.dq-foot button:hover { border-color: var(--qr-accent); }
@media (max-width: 640px) { .dq-foot { flex-direction: column; align-items: flex-start; gap: 8px; } }
</style>
