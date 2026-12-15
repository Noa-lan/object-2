<script setup>
import { ref } from 'vue'
import { useCommunity } from '@/composables/useCommunity'
const { store, guidelines } = useCommunity()
const open = ref(false)
</script>

<template>
  <header class="qr-head">
    <span class="qr-eyebrow">OBJECT. <span class="sep">/</span> 留白 · 公共空间</span>
    <h1>THE QUIET ROOM<span class="dot">.</span></h1>
    <p class="qr-tagline">A place for unfinished thoughts.</p>
    <p class="qr-sub">有些想法不一定需要答案，只是想找个地方放下。</p>

    <div class="qr-stats">
      <span><b>{{ store.stats.thoughts }}</b> 个想法</span>
      <span><b>{{ store.stats.voices }}</b> 个人来过</span>
      <span><b>{{ store.stats.replies }}</b> 条回应</span>
      <button class="qr-rules-btn" @click="open = !open">{{ open ? '收起准则' : '社区准则' }}</button>
    </div>

    <transition name="rules">
      <div v-if="open" class="qr-rules">
        <p v-for="(g, i) in guidelines" :key="i"><span>{{ String(i + 1).padStart(2, '0') }}</span>{{ g }}</p>
      </div>
    </transition>
  </header>
</template>

<style scoped>
.qr-head { padding: 60px 0 34px; }
.qr-eyebrow { font-size: 10px; font-weight: 600; letter-spacing: .24em; color: var(--qr-ink-2); }
.qr-eyebrow .sep { margin: 0 7px; opacity: .5; }
.qr-head h1 {
  font-family: var(--font-display); font-weight: 400;
  font-size: clamp(44px, 7.2vw, 82px); line-height: 1; letter-spacing: -.03em;
  margin: 20px 0 12px; color: var(--qr-ink);
}
.qr-head h1 .dot { color: var(--qr-accent); }
.qr-tagline { font-family: var(--font-display); font-style: italic; font-size: 20px; color: var(--qr-ink-2); }
.qr-sub { font-family: var(--font-hand); font-size: 16px; color: var(--qr-ink); margin-top: 8px; }
.qr-stats { display: flex; flex-wrap: wrap; align-items: center; gap: 22px; margin-top: 30px; padding-top: 18px; border-top: 1px solid var(--qr-line); font-size: 11px; letter-spacing: .04em; color: var(--qr-ink-2); }
.qr-stats b { font-family: var(--font-display); font-size: 17px; font-weight: 500; color: var(--qr-ink); margin-right: 4px; }
.qr-rules-btn { margin-left: auto; font-size: 10.5px; letter-spacing: .1em; color: var(--qr-ink-2); border-bottom: 1px solid var(--qr-line); padding-bottom: 2px; transition: color 180ms, border-color 180ms; }
.qr-rules-btn:hover { color: var(--qr-accent); border-color: var(--qr-accent); }
.qr-rules { margin-top: 18px; padding: 18px 0 4px; border-top: 1px solid var(--qr-line); }
.qr-rules p { display: flex; gap: 14px; font-size: 12px; line-height: 2; color: var(--qr-ink-2); }
.qr-rules p span { font-family: var(--font-display); font-size: 13px; color: var(--qr-accent); }
.rules-enter-active, .rules-leave-active { transition: opacity 240ms var(--ease); }
.rules-enter-from, .rules-leave-to { opacity: 0; }
@media (max-width: 640px) { .qr-head { padding: 36px 0 26px; } .qr-stats { gap: 14px; } }
</style>
