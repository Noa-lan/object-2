<script setup>
import { computed } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { Menu, Search, Plus, ChevronRight } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import { useSocialStore } from '@/stores/social'
import { ShieldCheck } from 'lucide-vue-next'
import ThemeToggle from './ThemeToggle.vue'

const store = useArchiveStore()
const social = useSocialStore()
const route = useRoute()
const router = useRouter()
const crumb = computed(() => route.meta.title || 'Archive')
const dateLabel = computed(() => new Date().toLocaleDateString('zh-CN', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase())

function goSearch() { router.push({ name: 'archive', query: { focus: 'search' } }) }
</script>

<template>
  <header class="app-topbar">
    <div class="topbar-left">
      <button class="mobile-menu icon-btn" aria-label="打开菜单" @click="store.toggleMobileNav(true)"><Menu :size="19" /></button>
      <div class="breadcrumb">
        <span class="crumb-root">OBJECT.</span>
        <ChevronRight :size="13" :stroke-width="1.5" class="crumb-sep" />
        <span class="crumb-current">{{ crumb }}</span>
      </div>
    </div>
    <div class="topbar-right">
      <RouterLink v-if="social.isAdmin" to="/app/admin" class="admin-chip" title="管理员控制台"><ShieldCheck :size="12" /> 管理员</RouterLink>
      <span class="topbar-date">{{ dateLabel }}</span>
      <span class="topbar-rule"></span>
      <button class="icon-btn" aria-label="搜索档案" title="搜索档案" @click="goSearch"><Search :size="17" :stroke-width="1.6" /></button>
      <ThemeToggle />
      <button class="btn btn-primary btn-sm topbar-add" @click="store.openModal('object')">
        <Plus :size="14" :stroke-width="1.8" /><span>快速添加</span>
      </button>
    </div>
  </header>
</template>

<style scoped>
.app-topbar {
  position: sticky; top: 0; z-index: var(--z-topbar);
  height: var(--topbar-h); flex-shrink: 0;
  display: flex; align-items: center; justify-content: space-between; gap: 20px;
  padding: 0 var(--page-pad);
  background: color-mix(in srgb, var(--bg) 88%, transparent);
  backdrop-filter: blur(14px);
  transition: background-color var(--t-page) var(--ease);
}
.topbar-left, .topbar-right { display: flex; align-items: center; gap: 14px; }
.mobile-menu { display: none; }
.breadcrumb { display: flex; align-items: center; gap: 10px; font-size: 11px; letter-spacing: 0.13em; text-transform: uppercase; }
.crumb-root { font-family: var(--font-display); font-size: 17px; font-weight: 600; letter-spacing: -0.02em; text-transform: none; }
.crumb-sep { color: var(--text-3); }
.crumb-current { color: var(--text-2); }
.topbar-date { font-size: 10px; letter-spacing: 0.14em; color: var(--text-3); }
.topbar-rule { display: none; }
.admin-chip { --chip: #b26b00; display: inline-flex; align-items: center; gap: 5px; font-size: 10px; padding: 6px 11px; border-radius: 100px; background: rgba(196,122,0,.10); color: var(--chip); border: 1px solid rgba(196,122,0,.30); }
html[data-theme='night'] .admin-chip { --chip: #ffb340; background: rgba(255,179,64,.14); border-color: rgba(255,179,64,.32); }
.admin-chip:hover { background: var(--chip); color: #ffffff; }
html[data-theme='night'] .admin-chip:hover { color: #241a05; }
.topbar-add { height: 34px; }

@media (max-width: 1024px) { .mobile-menu { display: inline-flex; } }
@media (max-width: 720px) {
  .topbar-date, .topbar-rule, .crumb-root, .crumb-sep { display: none; }
  .topbar-add span { display: none; }
  .topbar-add { width: 34px; padding: 0; }
  .app-topbar { padding: 0 18px; }
}
</style>
