<script setup>
import { Sun, Moon } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
const store = useArchiveStore()
</script>

<template>
  <button class="theme-toggle icon-btn" @click="store.toggleTheme()"
          :aria-label="store.theme === 'day' ? '切换到夜间' : '切换到日间'"
          :title="store.theme === 'day' ? '夜间' : '日间'">
    <span class="toggle-track" :class="store.theme">
      <Sun class="ico sun" :size="16" :stroke-width="1.7" />
      <Moon class="ico moon" :size="16" :stroke-width="1.7" />
    </span>
  </button>
</template>

<style scoped>
.theme-toggle { width: 36px; height: 36px; border: 1px solid var(--border-soft); border-radius: var(--r-sm); background: var(--surface); }
.theme-toggle:hover { border-color: var(--accent); }
.toggle-track { position: relative; width: 18px; height: 18px; display: block; }
.ico { position: absolute; inset: 0; transition: transform 480ms var(--ease-out), opacity 320ms var(--ease), color var(--t-page); }
.sun { color: var(--accent); }
.moon { color: var(--accent); }
.toggle-track.day .sun { transform: rotate(0deg) scale(1); opacity: 1; }
.toggle-track.day .moon { transform: rotate(-90deg) scale(0.4); opacity: 0; }
.toggle-track.night .moon { transform: rotate(0deg) scale(1); opacity: 1; }
.toggle-track.night .sun { transform: rotate(90deg) scale(0.4); opacity: 0; }
</style>
