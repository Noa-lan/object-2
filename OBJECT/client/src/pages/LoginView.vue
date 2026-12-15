<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, ArrowLeft, ShieldCheck } from 'lucide-vue-next'
import ThemeToggle from '@/components/ThemeToggle.vue'
import AuthPanel from '@/components/AuthPanel.vue'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const initialMode = computed(() => (route.query.mode === 'verify' || route.query.mode === 'forgot' || route.query.mode === 'reset') ? route.query.mode : 'login')
const resetToken = computed(() => String(route.query.token || ''))
function onSuccess() { router.push('/app/dashboard') }
async function logout() { await auth.logout() }
</script>

<template>
  <div class="login">
    <div class="login-visual">
      <img src="/images/e01-museum.jpg" alt="美术馆内景" />
      <div class="login-visual-top"><span class="login-wordmark">OBJECT<span>.</span></span><ThemeToggle /></div>
      <div class="login-visual-copy">
        <span class="eyebrow">一个私人数字档案馆</span>
        <h1 class="display">你的世界，<br /><em>都收进来。</em></h1>
        <p>收藏、整理、记住，再把你喜欢的东西展出去。</p>
      </div>
      <span class="login-visual-foot">记录喜欢的事物，收藏属于自己的世界。</span>
    </div>
    <div class="login-form-side">
      <div class="login-form">
        <span class="eyebrow">用户端 / ACCOUNT</span>
        <h2 class="display">{{ auth.user ? '已登录' : '欢迎' }}<span class="accent-text">.</span></h2>
        <p class="login-sub display-italic">给所有喜欢的东西，一个安静的位置。</p>

        <div v-if="auth.user" class="logged-card">
          <span class="logged-avatar">{{ auth.displayName.slice(0, 1).toUpperCase() }}</span>
          <div class="logged-info">
            <strong>{{ auth.displayName }}</strong>
            <small>{{ auth.email }}</small>
            <span class="logged-verified"><ShieldCheck :size="12" /> 邮箱已由服务端验证</span>
          </div>
          <button class="btn btn-primary" @click="onSuccess">进入档案 <ArrowRight :size="15" :stroke-width="1.7" /></button>
          <button class="logged-out" @click="logout">退出登录</button>
        </div>
        <AuthPanel v-else variant="page" :initial-mode="initialMode" :reset-token="resetToken" />

        <button class="login-back" @click="router.push('/')"><ArrowLeft :size="14" :stroke-width="1.6" /> 回到首页</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.login { display: grid; grid-template-columns: 1.1fr 0.9fr; min-height: 100vh; }
.login-visual { position: relative; overflow: hidden; background: var(--bg-2); }
.login-visual > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; filter: var(--img-filter) brightness(0.8); }
.login-visual::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(10,10,12,.35) 0%, rgba(10,10,12,.15) 45%, rgba(10,10,12,.72) 100%); }
.login-visual-top { position: absolute; z-index: 2; top: 28px; left: 36px; right: 36px; display: flex; align-items: center; justify-content: space-between; }
.login-wordmark { font-family: var(--font-display); font-size: 32px; font-weight: 600; letter-spacing: -0.04em; color: #f6f3ed; }
.login-wordmark span { color: #d5a68c; }
.login-visual-top :deep(.theme-toggle) { background: rgba(250,249,246,.14); border-color: rgba(246,243,237,.3); color: #f6f3ed; }
.login-visual-copy { position: absolute; z-index: 2; left: 56px; right: 56px; bottom: 96px; color: #f6f3ed; }
.login-visual-copy .eyebrow { color: rgba(246,243,237,.72); }
.login-visual-copy h1 { font-size: clamp(58px, 6.6vw, 104px); line-height: 0.96; margin: 20px 0 18px; }
.login-visual-copy h1 em { color: #d5a68c; }
.login-visual-copy p { font-size: 14px; color: rgba(246,243,237,.82); max-width: 420px; }
.login-visual-foot { position: absolute; z-index: 2; bottom: 40px; left: 56px; font-size: 11px; letter-spacing: 0.1em; color: rgba(246,243,237,.6); }
.login-form-side { display: flex; align-items: center; justify-content: center; padding: 60px 40px; }
.login-form { width: min(100%, 400px); }
.login-form h2 { font-size: 64px; margin: 12px 0 2px; }
.login-sub { font-size: 19px; color: var(--text-2); }
.login-back { display: inline-flex; align-items: center; gap: 8px; margin-top: 28px; font-size: 9.5px; font-weight: 600; letter-spacing: 0.16em; color: var(--text-3); transition: color var(--t-micro), gap var(--t-micro); }
.login-back:hover { color: var(--accent); gap: 12px; }

.logged-card {
  display: flex; align-items: center; gap: 14px; flex-wrap: wrap;
  margin-top: 34px; padding: 20px; border: 1px solid var(--border-soft); background: var(--surface);
}
.logged-avatar { width: 44px; height: 44px; display: grid; place-items: center; border-radius: 50%; background: var(--accent); color: var(--text-on-accent); font-size: 18px; font-weight: 700; flex-shrink: 0; }
.logged-info { display: flex; flex-direction: column; gap: 3px; flex: 1; min-width: 140px; }
.logged-info strong { font-size: 14px; }
.logged-info small { font-size: 11px; color: var(--text-2); }
.logged-verified { display: inline-flex; align-items: center; gap: 4px; font-size: 10px; color: var(--accent); margin-top: 3px; }
.logged-out { font-size: 10.5px; color: var(--text-3); border-bottom: 1px solid var(--border-strong); padding-bottom: 2px; }
.logged-out:hover { color: var(--accent); }
@media (max-width: 900px) { .login { grid-template-columns: 1fr; } .login-visual { min-height: 320px; } .login-visual-copy { left: 30px; right: 30px; bottom: 60px; } .login-visual-foot { left: 30px; bottom: 26px; } .login-form-side { padding: 50px 24px; } }
</style>
