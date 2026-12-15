<script setup>
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  LayoutDashboard, Archive, Layers, Clock3, UserRound, BookOpen,
  Sun, Moon, ChevronsLeft, ChevronsRight, Settings, Plus, X, LogOut,
  Users, MessageSquare, ShieldCheck
} from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import { useAuthStore } from '@/stores/auth'
import { useSocialStore } from '@/stores/social'

const store = useArchiveStore()
const auth = useAuthStore()
const social = useSocialStore()
const route = useRoute()
const router = useRouter()
async function logout() { await auth.logout(); router.push('/login') }

const primary = [
  { label: '总览', to: '/app/dashboard', icon: LayoutDashboard },
  { label: 'tree.', to: '/app/archive', icon: Archive },
  { label: '清单', to: '/app/collections', icon: Layers }
]
const secondary = [
  { label: '记忆', to: '/app/memories', icon: Clock3 },
  { label: '我的', to: '/app/profile', icon: UserRound }
]
const isActive = (to) => route.path === to || route.path.startsWith(to + '/')
const count = computed(() => store.stats.objects)

/* ---------- 液态玻璃里的高粒子动态层 ---------- */
const asideEl = ref(null)
const particleCanvas = ref(null)
let pctx = null, praf = 0, pro = null, pw = 0, ph = 0, pdpr = 1
let dots = [], pInk = '47,79,232', pReduce = false
const pPointer = { x: -9999, y: -9999, active: false }

function rgbOf(hex) {
  const h = (hex || '').trim().replace('#', '')
  if (h.length === 3) return [0, 1, 2].map(i => parseInt(h[i] + h[i], 16)).join(',')
  if (h.length >= 6) return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)).join(',')
  return '47,79,232'
}
function pResize() {
  if (!asideEl.value || !particleCanvas.value) return
  const r = asideEl.value.getBoundingClientRect()
  pdpr = Math.min(window.devicePixelRatio || 1, 2)
  pw = r.width; ph = r.height
  particleCanvas.value.width = Math.round(pw * pdpr)
  particleCanvas.value.height = Math.round(ph * pdpr)
  particleCanvas.value.style.width = pw + 'px'
  particleCanvas.value.style.height = ph + 'px'
  pctx = particleCanvas.value.getContext('2d')
  pctx.setTransform(pdpr, 0, 0, pdpr, 0, 0)
  const want = Math.max(64, Math.min(110, Math.round(ph / 9)))
  dots = Array.from({ length: want }, () => ({
    x: Math.random() * pw, y: Math.random() * ph,
    z: 0.4 + Math.random() * 0.85,
    r: 0.7 + Math.random() * 1.9,
    vx: (Math.random() - 0.5) * 0.24,
    vy: -(0.09 + Math.random() * 0.32),
    phase: Math.random() * Math.PI * 2,
    a: 0.18 + Math.random() * 0.52
  }))
}
function pFrame(t) {
  if (!pctx) return
  pctx.clearRect(0, 0, pw, ph)
  if (pPointer.active && !pReduce) {
    const g = pctx.createRadialGradient(pPointer.x, pPointer.y, 0, pPointer.x, pPointer.y, 150)
    g.addColorStop(0, `rgba(${pInk},0.10)`)
    g.addColorStop(1, `rgba(${pInk},0)`)
    pctx.fillStyle = g
    pctx.fillRect(pPointer.x - 150, pPointer.y - 150, 300, 300)
  }
  for (const d of dots) {
    if (!pReduce) {
      const dx = d.x - pPointer.x, dy = d.y - pPointer.y
      const d2 = dx * dx + dy * dy
      if (pPointer.active && d2 < 130 * 130 && d2 > 1) {
        const dist = Math.sqrt(d2), f = (1 - dist / 130) * 1.6 * d.z
        d.x += dx / dist * f; d.y += dy / dist * f
      }
      d.x += d.vx + Math.sin(t * 0.0007 + d.phase) * 0.16 * d.z
      d.y += d.vy * d.z
      if (d.y < -8) { d.y = ph + 6; d.x = Math.random() * pw }
      if (d.x < -8) d.x = pw + 6
      if (d.x > pw + 8) d.x = -6
    }
    pctx.beginPath()
    pctx.arc(d.x, d.y, d.r * d.z, 0, Math.PI * 2)
    pctx.fillStyle = `rgba(${pInk},${(d.a * d.z).toFixed(3)})`
    pctx.fill()
  }
  // 邻近粒子连线，形成流动的网状玻璃质感
  pctx.lineWidth = 0.6
  for (let i = 0; i < dots.length; i++) {
    for (let j = i + 1; j < dots.length; j++) {
      const a = dots[i], b = dots[j]
      const dx = a.x - b.x, dy = a.y - b.y
      const d2 = dx * dx + dy * dy
      if (d2 < 82 * 82) {
        pctx.beginPath(); pctx.moveTo(a.x, a.y); pctx.lineTo(b.x, b.y)
        pctx.strokeStyle = `rgba(${pInk},${(0.13 * (1 - Math.sqrt(d2) / 82)).toFixed(3)})`
        pctx.stroke()
      }
    }
  }
  praf = requestAnimationFrame(pFrame)
}
function onSideMove(e) {
  if (!asideEl.value) return
  const r = asideEl.value.getBoundingClientRect()
  pPointer.x = e.clientX - r.left; pPointer.y = e.clientY - r.top
  pPointer.active = true
}
function onSideLeave() { pPointer.active = false; pPointer.x = -9999; pPointer.y = -9999 }

onMounted(() => {
  pReduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  pInk = rgbOf(getComputedStyle(document.documentElement).getPropertyValue('--accent'))
  pResize()
  if (typeof ResizeObserver !== 'undefined') { pro = new ResizeObserver(pResize); pro.observe(asideEl.value) }
  else window.addEventListener('resize', pResize)
  praf = requestAnimationFrame(pFrame)
})
watch(() => store.theme, () => {
  window.setTimeout(() => { pInk = rgbOf(getComputedStyle(document.documentElement).getPropertyValue('--accent')) }, 60)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(praf)
  if (pro) pro.disconnect()
  else window.removeEventListener('resize', pResize)
})
</script>

<template>
  <aside ref="asideEl" class="app-sidebar" @mousemove="onSideMove" @mouseleave="onSideLeave">
    <div class="glass-blobs" aria-hidden="true"><i></i><i></i><i></i></div>
    <canvas ref="particleCanvas" class="side-particles" aria-hidden="true"></canvas>
    <div class="side-top">
      <RouterLink to="/" class="wordmark" title="返回首页">
        <span class="wordmark-text">OBJECT<span class="wordmark-dot">.</span></span>
        <span class="wordmark-compact">O<span class="wordmark-dot">.</span></span>
      </RouterLink>
      <span class="wordmark-sub">个人档案馆 · PERSONAL ARCHIVE</span>
      <button class="side-close icon-btn" aria-label="关闭菜单" @click="store.toggleMobileNav(false)"><X :size="18" /></button>
    </div>

    <nav class="side-nav">
      <div class="nav-group">
        <span class="nav-label">工作区 / WORKSPACE</span>
        <RouterLink v-for="item in primary" :key="item.to" :to="item.to" class="nav-item" :class="{ active: isActive(item.to) }" :title="item.label">
          <component :is="item.icon" :size="17" :stroke-width="1.6" />
          <span class="nav-text">{{ item.label }}</span>
          <span v-if="item.label === 'tree.'" class="nav-count">{{ count }}</span>
        </RouterLink>
      </div>
      <div class="nav-group">
        <span class="nav-label">个人 / PERSONAL</span>
        <RouterLink v-for="item in secondary" :key="item.to" :to="item.to" class="nav-item" :class="{ active: isActive(item.to) }" :title="item.label">
          <component :is="item.icon" :size="17" :stroke-width="1.6" />
          <span class="nav-text">{{ item.label }}</span>
        </RouterLink>
      </div>
      <div class="nav-group">
        <span class="nav-label">社区 / COMMUNITY</span>
        <RouterLink to="/quiet-room" class="nav-item" :class="{ active: isActive('/quiet-room') }" title="留白 · THE QUIET ROOM">
          <BookOpen :size="17" :stroke-width="1.6" />
          <span class="nav-text">留白</span>
          <span class="nav-quiet">QUIET ROOM</span>
        </RouterLink>
        <RouterLink to="/app/people" class="nav-item" :class="{ active: isActive('/app/people') }" title="遇见 · 社区成员">
          <Users :size="17" :stroke-width="1.6" />
          <span class="nav-text">遇见</span>
        </RouterLink>
        <RouterLink to="/app/messages" class="nav-item" :class="{ active: isActive('/app/messages') }" title="消息 · 私信">
          <MessageSquare :size="17" :stroke-width="1.6" />
          <span class="nav-text">消息</span>
          <span v-if="social.unreadTotal" class="nav-badge">{{ social.unreadTotal }}</span>
        </RouterLink>
        <RouterLink v-if="social.isAdmin" to="/app/admin" class="nav-item admin-nav" :class="{ active: isActive('/app/admin') }" title="管理 · 仅管理员可见">
          <ShieldCheck :size="17" :stroke-width="1.6" />
          <span class="nav-text">管理</span>
          <span v-if="social.pendingCount" class="nav-badge admin">{{ social.pendingCount }}</span>
        </RouterLink>
      </div>
    </nav>

    <div class="side-bottom">
      <button class="side-add" @click="store.openModal('object')" title="添加物件">
        <Plus :size="16" :stroke-width="1.7" />
        <span>添加物件</span>
      </button>

      <div class="theme-switch" role="group" aria-label="主题">
        <button :class="{ on: store.theme === 'day' }" @click="store.setTheme('day')" title="日间模式">
          <Sun :size="15" :stroke-width="1.6" /><span>日间</span>
        </button>
        <button :class="{ on: store.theme === 'night' }" @click="store.setTheme('night')" title="夜间模式">
          <Moon :size="15" :stroke-width="1.6" /><span>夜间</span>
        </button>
      </div>

      <RouterLink to="/" class="side-home" title="返回首页"><span>←</span> 回到首页</RouterLink>

      <RouterLink to="/app/settings" class="side-user" title="账号设置">
        <img :src="store.user.avatar" alt="Avatar" class="side-avatar" />
        <span class="side-user-info">
          <strong>{{ auth.displayName || store.user.displayName }}</strong>
          <small>{{ auth.email || store.user.username }}</small>
        </span>
        <Settings :size="15" :stroke-width="1.5" class="side-user-cog" />
      </RouterLink>

      <button v-if="auth.user" class="side-logout" @click="logout"><LogOut :size="13" :stroke-width="1.6" /> 退出登录</button>

      <button class="side-collapse" @click="store.toggleSidebar()" :title="store.sidebarCollapsed ? '展开侧栏' : '收起侧栏'">
        <ChevronsRight v-if="store.sidebarCollapsed" :size="15" :stroke-width="1.6" />
        <ChevronsLeft v-else :size="15" :stroke-width="1.6" />
        <span>收起侧栏</span>
      </button>
    </div>
  </aside>
</template>

<style scoped>
.app-sidebar {
  position: fixed; top: 0; left: 0; bottom: 0; z-index: var(--z-sidebar);
  width: var(--sidebar-w);
  display: flex; flex-direction: column;
  background: var(--glass-bg);
  backdrop-filter: blur(var(--glass-blur)) saturate(1.7);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.7);
  border-right: 1px solid var(--glass-border);
  box-shadow: var(--glass-shadow), var(--glass-inset);
  transition: width var(--t-page) var(--ease), transform var(--t-page) var(--ease),
              background-color var(--t-page) var(--ease);
  overflow: hidden;
  isolation: isolate;
}
.app-sidebar::before {
  content: ''; position: absolute; inset: 0; z-index: 3; pointer-events: none;
  background: linear-gradient(160deg, var(--glass-sheen), transparent 26%, transparent 74%, rgba(255,255,255,.18));
  opacity: .18;
}
.glass-blobs { position: absolute; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; }
.glass-blobs i {
  position: absolute; display: block; border-radius: 50%; filter: blur(42px); opacity: .5;
  background: radial-gradient(circle, var(--accent), transparent 70%);
}
.glass-blobs i:nth-child(1) { width: 260px; height: 260px; left: -110px; top: 4%; animation: blob-a 17s ease-in-out infinite alternate; }
.glass-blobs i:nth-child(2) { width: 220px; height: 220px; right: -120px; top: 42%; background: radial-gradient(circle, var(--accent-2), transparent 70%); animation: blob-b 21s ease-in-out infinite alternate; }
.glass-blobs i:nth-child(3) { width: 300px; height: 300px; left: -80px; bottom: -90px; opacity: .35; animation: blob-c 25s ease-in-out infinite alternate; }
@keyframes blob-a { from { transform: translate(0,0) scale(1); } to { transform: translate(70px,90px) scale(1.25); } }
@keyframes blob-b { from { transform: translate(0,0) scale(1.1); } to { transform: translate(-80px,-60px) scale(.85); } }
@keyframes blob-c { from { transform: translate(0,0) scale(.9); } to { transform: translate(90px,-80px) scale(1.2); } }
.side-particles { position: absolute; inset: 0; z-index: 1; pointer-events: none; }
.side-top, .side-nav, .side-bottom { position: relative; z-index: 2; }
.app-shell.collapsed .app-sidebar { width: var(--sidebar-w-collapsed); }

.side-top { padding: 22px 24px 18px; position: relative; }
.wordmark { display: block; }
.wordmark-text, .wordmark-compact {
  font-family: var(--font-display); font-size: 34px; font-weight: 600;
  letter-spacing: -0.04em; line-height: 1; color: var(--text);
}
.wordmark-compact { display: none; font-size: 30px; }
.wordmark-dot { color: var(--accent); }
.wordmark-sub { display: block; margin-top: 10px; font-size: 9px; letter-spacing: 0.24em; color: var(--text-3); }
.side-close { display: none; position: absolute; right: 16px; top: 24px; }

.side-nav { flex: 1; padding: 16px 14px; overflow-y: auto; overflow-x: hidden; }
.nav-group + .nav-group { margin-top: 20px; }
.nav-label { display: block; padding: 0 12px 9px; font-size: 9px; font-weight: 600; letter-spacing: 0.22em; color: var(--text-3); white-space: nowrap; }
.nav-item {
  position: relative; display: flex; align-items: center; gap: 13px;
  height: 36px; padding: 0 12px; margin: 2px 0;
  font-size: 12.5px; letter-spacing: 0.01em; color: var(--text-2);
  border-radius: var(--r-sm); white-space: nowrap;
  transition: color var(--t-micro), background var(--t-micro), padding var(--t-page) var(--ease);
}
.nav-item svg { flex-shrink: 0; }
.nav-item::before {
  content: ''; position: absolute; left: 0; top: 9px; bottom: 9px; width: 2px;
  background: var(--accent); transform: scaleY(0); transition: transform var(--t-hover) var(--ease);
}
.nav-item:hover { color: var(--text); background: rgba(255,255,255,.32); backdrop-filter: blur(8px); }
.nav-item.active {
  color: var(--text); font-weight: 500;
  background: linear-gradient(120deg, rgba(255,255,255,.55), var(--nav-active-bg));
  box-shadow: inset 0 1px 0 rgba(255,255,255,.7), var(--shadow-sm);
  backdrop-filter: blur(10px);
}
.nav-item.active svg { color: var(--accent); }
.nav-item.active::before { transform: scaleY(1); }
.nav-count { margin-left: auto; font-size: 10px; color: var(--text-3); font-variant-numeric: tabular-nums; }
.nav-quiet { margin-left: auto; font-size: 8px; letter-spacing: .12em; color: var(--text-3); }
.nav-badge { margin-left: auto; min-width: 18px; height: 18px; padding: 0 5px; display: grid; place-items: center; border-radius: 100px; background: #3478f6; color: #fff; font-size: 9.5px; font-variant-numeric: tabular-nums; }
.nav-badge.admin { background: #ff9f0a; color: #241a05; }
.admin-nav { margin-top: 4px; color: var(--text-2); }
.admin-nav svg { color: #ff9f0a; }

.side-bottom { padding: 14px 14px 16px; }
.side-add {
  display: flex; align-items: center; justify-content: center; gap: 9px;
  width: 100%; height: 39px; margin-bottom: 16px;
  background: var(--accent); color: var(--text-on-accent);
  font-size: 10px; font-weight: 600; letter-spacing: 0.15em; border-radius: var(--r-sm);
  transition: filter var(--t-micro), transform var(--t-micro), box-shadow var(--t-hover);
}
.side-add:hover { filter: brightness(1.09); box-shadow: var(--glow); }
.side-add:active { transform: scale(0.985); }

.theme-switch { display: flex; padding: 3px; border: 1px solid var(--glass-edge); border-radius: var(--r-sm); background: rgba(255,255,255,.22); margin-bottom: 10px; backdrop-filter: blur(8px); }
.theme-switch button {
  flex: 1; display: flex; align-items: center; justify-content: center; gap: 7px;
  height: 30px; font-size: 9px; font-weight: 600; letter-spacing: 0.14em; color: var(--text-3);
  border-radius: 2px; transition: all var(--t-micro) var(--ease);
}
.theme-switch button:hover { color: var(--text); }
.theme-switch button.on { background: var(--surface); color: var(--accent); box-shadow: var(--shadow-sm); }

.side-home { display: flex; align-items: center; gap: 8px; padding: 8px 10px; margin-bottom: 6px; font-size: 11px; color: var(--text-2); border-radius: var(--r-sm); transition: all var(--t-micro) var(--ease); }
.side-home:hover { color: var(--accent); background: var(--accent-soft); }
.side-home span { font-size: 14px; }
.side-logout { display: flex; align-items: center; gap: 7px; padding: 6px 8px; font-size: 10px; color: var(--text-3); transition: color var(--t-micro); }
.side-logout:hover { color: var(--accent); }
.side-user { display: flex; align-items: center; gap: 11px; padding: 10px 8px; border-radius: var(--r-sm); transition: background var(--t-micro); }
.side-user:hover { background: var(--nav-active-bg); }
.side-avatar { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; filter: var(--img-filter); flex-shrink: 0; border: 1px solid var(--border-soft); }
.side-user-info { display: flex; flex-direction: column; min-width: 0; }
.side-user-info strong { font-size: 12px; font-weight: 600; line-height: 1.3; }
.side-user-info small { font-size: 10px; color: var(--text-3); }
.side-user-cog { margin-left: auto; color: var(--text-3); flex-shrink: 0; }

.side-collapse { display: flex; align-items: center; gap: 10px; width: 100%; padding: 12px 10px 2px; font-size: 9px; letter-spacing: 0.16em; color: var(--text-3); transition: color var(--t-micro); }
.side-collapse:hover { color: var(--accent); }

html[data-theme='night'] .app-sidebar::before { opacity: .07; }
html[data-theme='night'] .glass-blobs i { opacity: .30; }
html[data-theme='night'] .nav-item:hover { background: rgba(255,255,255,.07); }
html[data-theme='night'] .nav-item.active {
  background: linear-gradient(120deg, rgba(255,255,255,.10), var(--nav-active-bg));
  box-shadow: inset 0 1px 0 rgba(255,255,255,.10), var(--shadow-sm);
}
html[data-theme='night'] .theme-switch { background: rgba(255,255,255,.05); }
html[data-theme='night'] .theme-switch button.on { background: rgba(255,255,255,.12); }

/* Compact / collapsed */
.app-shell.collapsed .side-top { padding: 30px 0 26px; text-align: center; }
.app-shell.collapsed .wordmark-text { display: none; }
.app-shell.collapsed .wordmark-compact { display: block; }
.app-shell.collapsed .wordmark-sub { display: none; }
.app-shell.collapsed .side-nav { padding: 26px 10px; }
.app-shell.collapsed .nav-label { opacity: 0; height: 14px; padding: 0; }
.app-shell.collapsed .nav-item { justify-content: center; padding: 0; }
.app-shell.collapsed .nav-text, .app-shell.collapsed .nav-count, .app-shell.collapsed .nav-quiet, .app-shell.collapsed .nav-badge { display: none; }
.app-shell.collapsed .side-add { padding: 0; }
.app-shell.collapsed .side-add span { display: none; }
.app-shell.collapsed .theme-switch { flex-direction: column; }
.app-shell.collapsed .theme-switch button span { display: none; }
.app-shell.collapsed .side-home { justify-content: center; font-size: 0; padding: 9px 0; }
.app-shell.collapsed .side-home span { font-size: 15px; }
.app-shell.collapsed .side-user { justify-content: center; padding: 10px 0; }
.app-shell.collapsed .side-logout { justify-content: center; font-size: 0; padding: 4px 0; }
.app-shell.collapsed .side-user-info, .app-shell.collapsed .side-user-cog { display: none; }
.app-shell.collapsed .side-collapse { justify-content: center; padding: 12px 0 2px; }
.app-shell.collapsed .side-collapse span { display: none; }

@media (max-width: 1024px) {
  .app-sidebar, .app-shell.collapsed .app-sidebar {
    width: var(--sidebar-w); transform: translateX(-100%);
    box-shadow: var(--shadow-hover);
  }
  .app-shell.nav-open .app-sidebar { transform: translateX(0); }
  .side-close { display: inline-flex; }
  /* restore full labels inside the drawer */
  .app-shell.collapsed .side-top { padding: 22px 24px 18px; text-align: left; }
  .app-shell.collapsed .wordmark-text { display: block; }
  .app-shell.collapsed .wordmark-compact { display: none; }
  .app-shell.collapsed .wordmark-sub { display: block; }
  .app-shell.collapsed .side-nav { padding: 26px 14px; }
  .app-shell.collapsed .nav-label { opacity: 1; height: auto; padding: 0 12px 12px; }
  .app-shell.collapsed .nav-item { justify-content: flex-start; padding: 0 12px; }
  .app-shell.collapsed .nav-text, .app-shell.collapsed .nav-count, .app-shell.collapsed .nav-badge { display: inline; }
  .app-shell.collapsed .nav-quiet { display: inline; }
  .app-shell.collapsed .side-add span { display: inline; }
  .app-shell.collapsed .theme-switch { flex-direction: row; }
  .app-shell.collapsed .theme-switch button span { display: inline; }
  .app-shell.collapsed .side-home { justify-content: flex-start; font-size: 11px; padding: 9px 10px; }
  .app-shell.collapsed .side-user { justify-content: flex-start; padding: 10px 8px; }
  .app-shell.collapsed .side-user-info { display: flex; }
  .app-shell.collapsed .side-user-cog { display: block; }
  .app-shell.collapsed .side-collapse { display: none; }
}
</style>
