<script setup>
import { RouterLink, useRoute } from 'vue-router'
import { LayoutDashboard, Archive, Layers, MessageSquare, Plus } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
const store = useArchiveStore()
const route = useRoute()
const items = [
  { to: '/app/dashboard', label: '首页', icon: LayoutDashboard },
  { to: '/app/archive', label: 'Archive', icon: Archive },
  { to: '/app/collections', label: '清单', icon: Layers },
  { to: '/app/messages', label: '消息', icon: MessageSquare }
]
const active = (to) => route.path === to || route.path.startsWith(to + '/')
</script>

<template>
  <nav class="mobile-tabs">
    <RouterLink v-for="i in items" :key="i.to" :to="i.to" class="mt-item" :class="{ active: active(i.to) }">
      <component :is="i.icon" :size="18" :stroke-width="1.6" /><span>{{ i.label }}</span>
    </RouterLink>
    <button class="mt-add" aria-label="添加物件" @click="store.openModal('object')"><Plus :size="19" :stroke-width="1.8" /></button>
  </nav>
</template>

<style scoped>
.mobile-tabs { display: none; }
@media (max-width: 640px) {
  .mobile-tabs {
    display: flex; align-items: center; justify-content: space-around;
    position: fixed; bottom: 0; left: 0; right: 0; z-index: 260;
    height: 62px; padding: 0 8px calc(env(safe-area-inset-bottom, 0px));
    background: color-mix(in srgb, var(--bg) 92%, transparent);
    backdrop-filter: blur(16px); border-top: 1px solid var(--border-soft);
  }
  .mt-item { display: flex; flex-direction: column; align-items: center; gap: 4px; flex: 1; font-size: 9px; letter-spacing: 0.06em; color: var(--text-3); }
  .mt-item.active { color: var(--accent); }
  .mt-add {
    width: 42px; height: 42px; display: flex; align-items: center; justify-content: center;
    border-radius: 50%; background: var(--accent); color: var(--text-on-accent);
    box-shadow: var(--shadow); margin: 0 6px; flex-shrink: 0;
  }
  .mt-add:active { transform: scale(0.94); }
}
</style>
