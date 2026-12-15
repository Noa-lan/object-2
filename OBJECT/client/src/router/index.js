import { createRouter, createWebHashHistory } from 'vue-router'
import AppLayout from '@/layouts/AppLayout.vue'
import { useAuthStore } from '@/stores/auth'

const routes = [
  { path: '/', name: 'home', component: () => import('@/pages/LandingView.vue'), meta: { standalone: true, title: '把喜欢的东西，都收进来' } },
  { path: '/login', name: 'login', component: () => import('@/pages/LoginView.vue'), meta: { standalone: true, title: '登录' } },
  {
    path: '/app', component: AppLayout, meta: { requiresAuth: true },
    children: [
      { path: '', redirect: '/app/dashboard' },
      { path: 'dashboard', name: 'dashboard', component: () => import('@/pages/DashboardView.vue'), meta: { title: '总览' } },
      { path: 'archive', name: 'archive', component: () => import('@/pages/ArchiveView.vue'), meta: { title: 'tree.' } },
      { path: 'people', name: 'people', component: () => import('@/pages/PeopleView.vue'), meta: { title: '遇见' } },
      { path: 'people/:id', name: 'member', component: () => import('@/pages/MemberProfileView.vue'), meta: { title: '成员主页' } },
      { path: 'messages', name: 'messages', component: () => import('@/pages/MessagesView.vue'), meta: { title: '消息' } },
      { path: 'admin', name: 'admin', component: () => import('@/pages/AdminView.vue'), meta: { title: '管理', requiresAdmin: true } },
      { path: 'objects/:id', name: 'object-detail', component: () => import('@/pages/ObjectDetailView.vue'), meta: { title: '物件详情' } },
      { path: 'collections', name: 'collections', component: () => import('@/pages/CollectionsView.vue'), meta: { title: '清单' } },
      { path: 'collections/:id', name: 'collection-detail', component: () => import('@/pages/CollectionDetailView.vue'), meta: { title: '清单详情' } },
      { path: 'exhibitions', name: 'exhibitions', component: () => import('@/pages/ExhibitionsView.vue'), meta: { title: '展览' } },
      { path: 'exhibitions/:id/edit', name: 'exhibition-editor', component: () => import('@/pages/ExhibitionEditorView.vue'), meta: { title: '编辑展览' } },
      { path: 'memories', name: 'memories', component: () => import('@/pages/MemoriesView.vue'), meta: { title: '记忆' } },
      { path: 'profile', name: 'profile', component: () => import('@/pages/ProfileView.vue'), meta: { title: '我的' } },
      { path: 'settings', name: 'settings', component: () => import('@/pages/SettingsView.vue'), meta: { title: '设置' } }
    ]
  },
  {
    // 留白页可匿名进入
    path: '/quiet-room', component: AppLayout,
    children: [
      { path: '', name: 'quiet-room', component: () => import('@/pages/QuietRoomView.vue'), meta: { title: '留白' } }
    ]
  },
  { path: '/exhibition/:slug', name: 'public-exhibition', component: () => import('@/pages/PublicExhibitionView.vue'), meta: { standalone: true, title: '展览' } },
  { path: '/:pathMatch(.*)*', redirect: '/' }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior(to, from, saved) {
    if (saved) return saved
    return { top: 0, behavior: 'smooth' }
  }
})

/* 私人页面必须持有服务端会话：身份只从 /api/auth/me 拿，前端不自行决定。
   未登录一律打回首页（注册/登录框就在首屏落雨界面），并记住原目的地。 */
router.beforeEach(async (to) => {
  const auth = useAuthStore()
  await auth.load()
  if (to.meta.requiresAuth && !auth.user) {
    return { path: '/', query: to.fullPath !== '/' ? { redirect: to.fullPath } : {} }
  }
  // 管理员界面：角色只由服务端白名单决定，前端没有申请/切换入口
  if (to.meta.requiresAdmin && !auth.user?.isAdmin) return { path: '/app/dashboard' }
  // 已进入私人页面：确保档案来自当前登录用户（换账号会自动重拉）
  if (auth.user && to.meta.requiresAuth) {
    const { useArchiveStore } = await import('@/stores/archive')
    const archive = useArchiveStore()
    await archive.loadFromServer()
  }
})

router.afterEach((to) => {
  document.title = to.name === 'home'
    ? 'OBJECT. — 把喜欢的东西，都收进来'
    : `${to.meta.title || 'OBJECT.'} — OBJECT. 个人档案馆`
})

export default router
