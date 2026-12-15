<script setup>
/* ============================================================
   登录 / 注册框（首页内联 + 独立登录页共用）
   所有提交都交给服务端；前端不判定身份、不保存密码。
   ============================================================ */
import { ref, computed, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, Mail, LockKeyhole, ShieldCheck, KeyRound, Loader2 } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'

const props = defineProps({
  variant: { type: String, default: 'inline' }, // inline | page
  initialMode: { type: String, default: 'login' },
  resetToken: { type: String, default: '' }
})
const emit = defineEmits(['success'])
const auth = useAuthStore()
const router = useRouter()

const mode = ref(props.initialMode === 'reset' ? 'reset' : (props.initialMode || 'login'))
const email = ref('')
const password = ref('')
const displayName = ref('')
const code = ref('')
const confirm = ref('')
const token = ref(props.resetToken || '')
const busy = ref(false)
const error = ref('')
const notice = ref('')
const devCode = ref('')
const cooldown = ref(0)
let timer = null

const isInline = computed(() => props.variant !== 'page')
const titles = {
  login: '登录', register: '注册', verify: '验证邮箱',
  forgot: '找回密码', reset: '设置新密码'
}
const submitLabel = computed(() => ({
  login: '登录', register: '注册并验证', verify: '验证并登录',
  forgot: '发送重置链接', reset: '更新密码'
})[mode.value])

/** 登录 / 验证成功后：登录页自己进档案；内联框由父组件按 auth.user 响应式切换 */
function afterAuth() {
  emit('success', auth.user)
  if (props.variant === 'page') router.push('/app/dashboard')
}
function clearMsg() { error.value = ''; notice.value = '' }
function switchMode(m) {
  clearMsg(); devCode.value = ''
  if (isInline.value && ['forgot', 'reset'].includes(m)) {
    router.push(`/login?mode=${m}${m === 'reset' && token.value ? `&token=${encodeURIComponent(token.value)}` : ''}`)
    return
  }
  mode.value = m
}
function goFull(m) { router.push(`/login?mode=${m}`) }

function startCooldown(sec = 60) {
  cooldown.value = sec
  clearInterval(timer)
  timer = setInterval(() => {
    cooldown.value--
    if (cooldown.value <= 0) clearInterval(timer)
  }, 1000)
}
onBeforeUnmount(() => clearInterval(timer))

function handleErr(e) {
  error.value = e?.message || '操作失败，请稍后再试'
  if (e?.code === 'EMAIL_UNVERIFIED' && mode.value === 'login') {
    mode.value = 'verify'
    error.value = ''
    notice.value = realMailChannel(auth.config?.mailChannel)
      ? '这个邮箱还没验证，已为你重新发送验证码。'
      : '这个邮箱还没验证，验证码显示在下方（未配置邮件服务）。'
    resend()
  }
}

/** 真实发信通道：SMTP 或 HTTPS 邮件 API（Brevo）；都不是则只回传开发模式验证码 */
const realMailChannel = (c) => c === 'smtp' || c === 'http'
const failedMailChannel = (c) => c === 'smtp-failed' || c === 'http-failed'
/** 只有服务端真的把邮件发出去了才说「已发送到邮箱」 */
const viaSmtp = (d) => realMailChannel(d?.channel || auth.config?.mailChannel)

async function submit() {
  if (busy.value) return
  clearMsg(); busy.value = true
  try {
    if (mode.value === 'login') {
      const d = await auth.login(email.value.trim(), password.value)
      notice.value = d.message || '欢迎回来'
      afterAuth()
    } else if (mode.value === 'register') {
      const d = await auth.register({
        email: email.value.trim(), password: password.value,
        displayName: displayName.value.trim()
      })
      mode.value = 'verify'
      const mins = Math.round((d.expiresIn || 600) / 60)
      if (failedMailChannel(d.channel)) {
        error.value = d.message || '邮件发送失败，请检查邮件服务配置后重试'
      } else if (viaSmtp(d)) {
        notice.value = `${d.message || '验证码已发送'}，${mins} 分钟内有效。`
      } else {
        notice.value = `${d.message || '未配置邮件服务'}，请用下方显示的验证码（${mins} 分钟内有效）。`
      }
      devCode.value = d.devCode || ''
      startCooldown(60)
    } else if (mode.value === 'verify') {
      const d = await auth.verifyEmail(email.value.trim(), code.value.trim())
      notice.value = d.message || '邮箱验证成功'
      afterAuth()
    } else if (mode.value === 'forgot') {
      const d = await auth.forgot(email.value.trim())
      notice.value = d.message || '重置链接已发送'
      if (d.devToken) { token.value = d.devToken; notice.value += '（下方可直接重置）' }
    } else if (mode.value === 'reset') {
      if (password.value !== confirm.value) { error.value = '两次输入的密码不一致'; return }
      const d = await auth.reset(token.value.trim(), password.value)
      mode.value = 'login'
      password.value = ''; confirm.value = ''; token.value = ''
      notice.value = d.message || '密码已更新，请重新登录'
    }
  } catch (e) { handleErr(e) }
  finally { busy.value = false }
}

async function resend() {
  if (cooldown.value > 0 || busy.value) return
  clearMsg(); busy.value = true
  try {
    const d = await auth.sendCode(email.value.trim(), 'verify')
    if (failedMailChannel(d.channel)) error.value = d.message || '邮件发送失败，请检查邮件服务配置后重试'
    else notice.value = viaSmtp(d) ? (d.message || '验证码已发送') : `${d.message || '未配置邮件服务'}，请用下方显示的验证码。`
    devCode.value = d.devCode || ''
    startCooldown(d.retryAfter || 60)
  } catch (e) { handleErr(e) }
  finally { busy.value = false }
}
</script>

<template>
  <div class="ap" :class="`ap-${variant}`">
    <div class="ap-head" v-if="variant !== 'plain'">
      <div class="ap-tabs">
        <button type="button" :class="{ on: mode === 'login' }" @click="switchMode('login')">登录</button>
        <button type="button" :class="{ on: mode === 'register' }" @click="switchMode('register')">注册</button>
      </div>
      <span class="ap-badge"><ShieldCheck :size="12" :stroke-width="1.8" /> 邮箱账号 · 服务端会话</span>
    </div>
    <div class="ap-head ap-head-single" v-else>
      <div class="ap-tabs"><button type="button" class="on">{{ mode === 'login' ? '登录' : '注册' }}</button></div>
    </div>

    <div class="ap-title" v-if="mode !== 'login' && mode !== 'register'">
      <strong>{{ titles[mode] }}</strong>
      <button type="button" @click="switchMode('login')">← 返回登录</button>
    </div>

    <form @submit.prevent="submit">
      <div class="ap-fields">
        <label class="ap-inp" v-if="['login', 'register', 'verify', 'forgot'].includes(mode)">
          <Mail :size="14" :stroke-width="1.7" />
          <input v-model="email" type="email" autocomplete="email" placeholder="邮箱地址" @input="clearMsg" />
        </label>
        <label class="ap-inp" v-if="mode === 'register' && variant === 'page'">
          <span class="ap-ini">A</span>
          <input v-model="displayName" type="text" autocomplete="nickname" placeholder="昵称（选填）" @input="clearMsg" />
        </label>
        <label class="ap-inp" v-if="['login', 'register'].includes(mode)">
          <LockKeyhole :size="14" :stroke-width="1.7" />
          <input v-model="password" type="password" autocomplete="current-password" placeholder="密码（至少 8 位）" @input="clearMsg" />
        </label>
        <label class="ap-inp" v-if="mode === 'verify'">
          <KeyRound :size="14" :stroke-width="1.7" />
          <input v-model="code" type="text" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="6 位验证码" @input="clearMsg" />
        </label>
        <label class="ap-inp" v-if="mode === 'reset'">
          <KeyRound :size="14" :stroke-width="1.7" />
          <input v-model="token" type="text" placeholder="重置令牌" @input="clearMsg" />
        </label>
        <label class="ap-inp" v-if="mode === 'reset'">
          <LockKeyhole :size="14" :stroke-width="1.7" />
          <input v-model="password" type="password" autocomplete="new-password" placeholder="新密码（至少 8 位）" @input="clearMsg" />
        </label>
        <label class="ap-inp" v-if="mode === 'reset'">
          <LockKeyhole :size="14" :stroke-width="1.7" />
          <input v-model="confirm" type="password" autocomplete="new-password" placeholder="再输一次新密码" @input="clearMsg" />
        </label>
      </div>
      <button class="ap-submit" type="submit" :disabled="busy">
        <Loader2 v-if="busy" :size="15" class="spin" />
        <span>{{ submitLabel }}</span>
        <ArrowRight v-if="!busy" :size="15" :stroke-width="2" />
      </button>
    </form>

    <div v-if="error" class="ap-msg err">{{ error }}</div>
    <div v-else-if="notice" class="ap-msg ok">{{ notice }}</div>
    <div v-if="devCode && auth.config?.devExposeCodes" class="ap-dev">
      {{ realMailChannel(auth.config?.mailChannel) ? '开发模式验证码' : '未配置邮件服务 · 验证码' }}：<b>{{ devCode }}</b>
      <button type="button" @click="code = devCode">填入</button>
    </div>

    <div class="ap-foot">
      <template v-if="variant === 'plain' && (mode === 'login' || mode === 'register')">
        <button type="button" class="ap-switch" @click="switchMode(mode === 'login' ? 'register' : 'login')">{{ mode === 'login' ? '还没有账号？注册' : '已有账号？登录' }}</button>
        <span class="ap-sep">·</span>
      </template>
      <template v-if="mode === 'login' || mode === 'register'">
        <button type="button" @click="isInline ? goFull('forgot') : switchMode('forgot')">忘记密码？</button>
        <span class="ap-sep">·</span>
        <button type="button" @click="isInline ? goFull('verify') : switchMode('verify')">邮箱未验证？</button>
      </template>
      <template v-else-if="mode === 'verify'">
        <button type="button" :disabled="cooldown > 0" @click="resend">{{ cooldown > 0 ? `重新发送 (${cooldown}s)` : '重新发送验证码' }}</button>
        <span class="ap-sep">·</span>
        <span>验证码 10 分钟有效，最多试 5 次</span>
      </template>
      <template v-else-if="mode === 'forgot'">
        <button v-if="token" type="button" @click="switchMode('reset')">用开发链接直接重置 →</button>
        <span v-else>重置链接 30 分钟内有效，仅一次</span>
      </template>
      <template v-else>
        <span>重置后所有旧会话会失效</span>
      </template>
    </div>

    <div class="ap-security" v-if="variant === 'page'">
      <ShieldCheck :size="13" :stroke-width="1.7" />
      <span>密码以 Argon2id 哈希存储 · 验证码与重置令牌由服务端生成并校验过期 · 会话由后端验证</span>
    </div>
  </div>
</template>

<style scoped>
.ap {
  --ap-accent: var(--lp-dot);
  --ap-ink: var(--lp-ink);
  --ap-sub: var(--lp-ink-2);
  --ap-line: var(--lp-line);
  --ap-radius: 18px;          /* 微微圆润 */
  position: relative;
  isolation: isolate;
  overflow: hidden;
  color: var(--ap-ink);
  font-family: var(--font-cn);
  /* 液态玻璃：半透明渐变 + 背景模糊 + 折射高光 */
  background: var(--glass-bg);
  border: 1px solid var(--glass-border);
  border-radius: var(--ap-radius);
  box-shadow: var(--glass-shadow), var(--glass-inset), 0 0 0 1px var(--glass-edge);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(170%);
  backdrop-filter: blur(var(--glass-blur)) saturate(170%);
}
/* 流动的高光层：在面板背景之上、内容之下，慢慢游走 */
.ap::before {
  content: ''; position: absolute; inset: -60% -30%; z-index: -1; pointer-events: none;
  background:
    radial-gradient(40% 52% at 20% 16%, var(--glass-sheen), transparent 68%),
    radial-gradient(36% 48% at 84% 86%, var(--lp-dot-soft), transparent 70%);
  animation: apLiquid 13s var(--ease, ease) infinite alternate;
}
.ap::after { content: none; }
@keyframes apLiquid {
  0% { transform: translate3d(-4%, -3%, 0) scale(1); }
  50% { transform: translate3d(5%, 2%, 0) scale(1.06); }
  100% { transform: translate3d(-2%, 4%, 0) scale(1.02); }
}

.ap-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.ap-tabs { display: flex; gap: 2px; }
.ap-tabs button {
  font-size: 12px; font-weight: 700; letter-spacing: .04em;
  padding: 0 14px; height: 30px; color: var(--ap-sub);
  border-bottom: 2px solid transparent; transition: color 200ms, border-color 200ms;
}
.ap-tabs button:hover { color: var(--ap-ink); }
.ap-tabs button.on { color: var(--ap-accent); border-color: var(--ap-accent); }
.ap-badge { display: inline-flex; align-items: center; gap: 5px; font-size: 9.5px; letter-spacing: .06em; color: var(--ap-sub); }
.ap-badge svg { color: var(--ap-accent); }

.ap-title { display: flex; align-items: baseline; justify-content: space-between; margin: 14px 0 2px; }
.ap-title strong { font-size: 15px; font-weight: 800; }
.ap-title button { font-size: 11px; color: var(--ap-accent); }

form { display: flex; gap: 8px; margin-top: 14px; }
.ap-fields { display: flex; flex-direction: column; gap: 8px; flex: 1; min-width: 0; }
.ap-inp {
  display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 13px;
  border: 1px solid var(--glass-input-border); border-radius: 12px;
  background: var(--glass-input);
  -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
  transition: border-color 220ms, box-shadow 220ms, background 220ms;
}
.ap-inp:focus-within { border-color: var(--ap-accent); box-shadow: 0 0 0 3px var(--lp-dot-soft); background: var(--glass-input); }
.ap-inp svg, .ap-ini { color: var(--ap-sub); flex-shrink: 0; }
.ap-ini { font-size: 11px; font-weight: 800; width: 14px; text-align: center; }
.ap-inp input {
  flex: 1; min-width: 0; border: 0; outline: 0; background: transparent;
  font-family: var(--font-cn); font-size: 12.5px; color: var(--ap-ink);
}
.ap-inp input::placeholder { color: var(--ap-sub); opacity: .75; }
.ap-submit {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  height: 40px; padding: 0 18px; flex-shrink: 0;
  background: var(--ap-accent); color: #fff; border-radius: 12px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .38), 0 6px 18px var(--lp-dot-soft);
  font-size: 12px; font-weight: 700; white-space: nowrap;
  transition: transform 220ms var(--ease-out, ease), box-shadow 220ms, opacity 200ms;
}
.ap-submit:hover:not(:disabled) { transform: translateY(-2px); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .38), 0 10px 26px var(--lp-dot-soft); }
.ap-submit:disabled { opacity: .6; cursor: wait; }
.spin { animation: rot 900ms linear infinite; }
@keyframes rot { to { transform: rotate(360deg); } }

.ap-msg { font-size: 11px; line-height: 1.6; margin-top: 10px; }
.ap-msg.err { color: #e0453b; }
.ap-msg.ok { color: var(--ap-accent); }
.ap-dev { margin-top: 8px; font-size: 10.5px; color: var(--ap-sub); display: flex; align-items: center; gap: 8px; }
.ap-dev b { color: var(--ap-accent); font-size: 13px; letter-spacing: .18em; font-variant-numeric: tabular-nums; }
.ap-dev button { font-size: 10px; color: var(--ap-accent); border-bottom: 1px solid var(--ap-accent); }

.ap-foot { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 12px; font-size: 10.5px; color: var(--ap-sub); }
.ap-foot button { color: var(--ap-accent); font-weight: 600; }
.ap-foot button:disabled { color: var(--ap-sub); opacity: .6; cursor: not-allowed; }
.ap-sep { color: var(--ap-accent); opacity: .5; }
.ap-security {
  display: flex; align-items: flex-start; gap: 8px; margin-top: 26px; padding-top: 16px;
  border-top: 1px dashed var(--ap-line); font-size: 10.5px; line-height: 1.7; color: var(--ap-sub);
}
.ap-security svg { color: var(--ap-accent); flex-shrink: 0; margin-top: 2px; }

/* ---------- 落雨界面：同一套液态玻璃，强调色跟随留白页 ---------- */
.ap-rain {
  --ap-accent: var(--qr-accent); --ap-ink: var(--qr-ink);
  --ap-sub: var(--qr-ink-2); --ap-line: var(--qr-line);
  width: min(100%, 660px); margin: 0 auto; padding: 16px 20px 18px; text-align: left;
}
.ap-rain form { align-items: stretch; margin-top: 14px; }
.ap-rain .ap-fields { flex-direction: row; }
.ap-rain .ap-inp { flex: 1; min-width: 0; }
.ap-rain .ap-inp:focus-within { box-shadow: 0 0 0 3px var(--accent-soft); }
.ap-rain .ap-security { margin-top: 16px; padding-top: 12px; border-top: 1px dashed var(--qr-line); font-size: 10px; }

/* ---------- 首页内联：替换掉原来的副标题段落，保持横向紧凑 ---------- */
.ap-inline { width: min(100%, 660px); margin: 0 auto; padding: 15px 18px 16px; text-align: left; }
.ap-inline form { align-items: stretch; margin-top: 12px; }
.ap-inline .ap-fields { flex-direction: row; }
.ap-inline .ap-inp { flex: 1; min-width: 0; }
.ap-inline .ap-foot { margin-top: 10px; }
.ap-inline .ap-msg { margin-top: 8px; }

/* ---------- 首页：只有一个液态玻璃透明框，字段竖排（邮箱在上、密码在下） ---------- */
.ap-glass {
  --ap-radius: 20px;
  width: 100%; padding: 18px 20px 16px; text-align: left;
}
.ap-glass .ap-badge { display: none; }
.ap-glass form { flex-direction: column; align-items: stretch; gap: 12px; margin-top: 16px; }
.ap-glass .ap-fields { flex-direction: column; gap: 10px; }
.ap-glass .ap-inp { height: 44px; padding: 0 14px; }
.ap-glass .ap-inp input { font-size: 13px; }
.ap-glass .ap-submit { width: 100%; height: 44px; font-size: 13px; }
.ap-glass .ap-foot { margin-top: 12px; }
.ap-glass .ap-msg { margin-top: 10px; }

/* ---------- 首页：不要外壳，只留一个窄窄的注册表单 ---------- */
.ap-plain {
  width: 100%; padding: 0; text-align: left;
  border: 0; border-radius: 0; background: transparent; box-shadow: none; overflow: visible;
  -webkit-backdrop-filter: none; backdrop-filter: none;
}
.ap-plain::before { display: none; }
.ap-plain .ap-tabs button { cursor: default; padding: 0; height: 26px; }
.ap-plain form { flex-direction: column; align-items: stretch; gap: 10px; margin-top: 14px; }
.ap-plain .ap-fields { flex-direction: column; gap: 8px; }
.ap-plain .ap-inp { height: 42px; padding: 0 13px; border-radius: 10px; background: var(--lp-bg); }
.ap-plain .ap-inp input { font-size: 13px; }
.ap-plain .ap-submit { width: 100%; height: 42px; border-radius: 10px; font-size: 13px; }
.ap-plain .ap-foot { margin-top: 12px; }
.ap-plain .ap-switch { font-weight: 700; }
.ap-plain .ap-msg { margin-top: 10px; }

/* ---------- 独立登录页：不要玻璃外壳，只保留输入框的玻璃质感 ---------- */
.ap-page {
  width: min(100%, 400px); padding: 4px 0 0;
  border: 0; border-radius: 0; background: transparent; box-shadow: none; overflow: visible;
  -webkit-backdrop-filter: none; backdrop-filter: none;
}
.ap-page::before { display: none; }
.ap-page form { flex-direction: column; margin-top: 30px; }
.ap-page .ap-inp { height: 46px; padding: 0 14px; }
.ap-page .ap-inp input { font-size: 14px; }
.ap-page .ap-submit { height: 46px; font-size: 13px; }
.ap-page .ap-tabs button { height: 38px; font-size: 15px; padding: 0 18px; }
.ap-page .ap-badge { font-size: 9px; }

@media (max-width: 720px) {
  .ap-inline { width: min(100%, 420px); padding: 12px; }
  .ap-inline form, .ap-rain form { flex-direction: column; }
  .ap-inline .ap-fields, .ap-rain .ap-fields { flex-direction: column; }
  .ap-rain { padding: 12px; }
  .ap-glass { padding: 16px 16px 14px; }
  .ap-plain .ap-inp, .ap-plain .ap-submit { height: 44px; }
  .ap-badge { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .ap-submit, .ap-tabs button, .ap-inp { transition: none; }
  .spin, .ap::before { animation: none; }
}
</style>
