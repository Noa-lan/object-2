<script setup>
import { computed, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useArchiveStore } from '@/stores/archive'
import { useSocialStore } from '@/stores/social'
import AppSidebar from '@/components/AppSidebar.vue'
import AppTopbar from '@/components/AppTopbar.vue'
import MobileTabBar from '@/components/MobileTabBar.vue'

const store = useArchiveStore()
const social = useSocialStore()
const route = useRoute()
const shellClass = computed(() => ({
  collapsed: store.sidebarCollapsed,
  'nav-open': store.mobileNavOpen,
  'admin-shell': route.name === 'admin'
}))
watch(() => route.fullPath, () => store.toggleMobileNav(false))
onMounted(() => { social.loadAll() })
</script>

<template>
  <div class="app-shell" :class="shellClass">
    <div v-if="store.mobileNavOpen" class="nav-scrim" @click="store.toggleMobileNav(false)"></div>
    <AppSidebar />
    <div class="app-main">
      <AppTopbar />
      <main class="app-content">
        <router-view v-slot="{ Component, route: r }">
          <transition name="page" mode="out-in">
            <component :is="Component" :key="r.path" />
          </transition>
        </router-view>
      </main>
      <footer class="app-footer">
        <span class="footer-right">
          <span>© 2026 Personal Archive</span>
        </span>
      </footer>
    </div>
    <MobileTabBar />
  </div>
</template>

<style scoped>
.app-shell { min-height: 100vh; }
.app-main {
  margin-left: var(--sidebar-w);
  min-height: 100vh;
  display: flex; flex-direction: column;
  transition: margin-left var(--t-page) var(--ease);
}
.app-shell.collapsed .app-main { margin-left: var(--sidebar-w-collapsed); }
.app-content {
  width: 100%; max-width: var(--content-max);
  margin: 0 auto; padding: 0 var(--page-pad) 96px;
  flex: 1;
}
.app-footer {
  display: flex; align-items: center; justify-content: space-between; gap: 16px;
  padding: 22px var(--page-pad) 30px;
  font-size: 10px; letter-spacing: 0.13em; text-transform: uppercase; color: var(--text-3);
}
.footer-right { display: flex; gap: 28px; align-items: center; margin-left: auto; }
.nav-scrim { display: none; }
/* 管理员界面：白天纯白、夜间黑色，顶栏与页脚跟随主题一致 */
.app-shell.admin-shell { --ad-bg: #ffffff; --ad-line: rgba(20, 22, 28, .09); --ad-ink3: var(--text-3); }
html[data-theme='night'] .app-shell.admin-shell { --ad-bg: #0b0d12; --ad-line: rgba(255, 255, 255, .09); --ad-ink3: #6f778d; }
.app-shell.admin-shell :deep(.app-topbar) { background: var(--ad-bg); border-bottom: 1px solid var(--ad-line); color: var(--text); transition: background 320ms var(--ease); }
.app-shell.admin-shell :deep(.crumb-root), .app-shell.admin-shell :deep(.crumb-current) { color: var(--text); }
.app-shell.admin-shell :deep(.topbar-date) { color: var(--ad-ink3); }
.admin-shell .app-footer { background: var(--ad-bg); color: var(--ad-ink3); border-top: 1px solid var(--ad-line); transition: background 320ms var(--ease); }

@media (max-width: 1024px) {
  .app-main, .app-shell.collapsed .app-main { margin-left: 0; }
  .nav-scrim {
    display: block; position: fixed; inset: 0; z-index: 250;
    background: rgba(10, 10, 10, 0.42); backdrop-filter: blur(2px);
  }
  .app-content { padding-bottom: 80px; }
}
@media (max-width: 640px) {
  .app-footer { flex-direction: column; align-items: flex-start; gap: 8px; }
  .footer-right { flex-direction: column; align-items: flex-start; gap: 6px; }
}
</style>
