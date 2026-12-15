<script setup>
import { ref, computed } from 'vue'
import { Save, Sun, Moon, RotateCcw, Eye, EyeOff, Info, Sparkles, Upload } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import { useAiStore } from '@/stores/ai'
import { useCommunityStore } from '@/stores/community'
import { useAuthStore } from '@/stores/auth'

const store = useArchiveStore()
const ai = useAiStore()
const community = useCommunityStore()
const auth = useAuthStore()
const DEFAULT_AVATAR = '/images/avatar.jpg'
const form = ref({
  displayName: auth.displayName || store.user.displayName,
  username: store.user.username, bio: store.user.bio, location: store.user.location
})
const saving = ref(false)
const fileEl = ref(null)
const dragOver = ref(false)
const avatarBusy = ref(false)
const avatarError = ref('')
const isCustom = computed(() => store.user.avatar !== DEFAULT_AVATAR)

async function save() {
  saving.value = true
  try {
    const data = await auth.patchProfile({ displayName: form.value.displayName, bio: form.value.bio, location: form.value.location })
    Object.assign(store.user, form.value)
    store.refreshUser()
    store.toast('资料已同步到账号')
  } catch (e) {
    store.toast(`账号同步失败：${e.message}`, 'error')
  } finally { saving.value = false }
}

/* 头像：裁成正方形 + 压缩后存 data URL，随账号资料一起持久化 */
async function applyAvatar(src, message = '头像已更新') {
  store.user.avatar = src
  community.syncMyAvatar(src)
  try {
    await auth.patchProfile({ avatar: src })
    store.refreshUser()
    store.toast(message)
  } catch (e) {
    store.toast(`头像同步失败：${e.message}`, 'error')
  }
}
function handleFile(file) {
  avatarError.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) { avatarError.value = '只能上传图片文件（JPG / PNG / WebP）。'; return }
  if (file.size > 12 * 1024 * 1024) { avatarError.value = '图片太大了，请选 12MB 以内的。'; return }
  avatarBusy.value = true
  const url = URL.createObjectURL(file)
  const img = new Image()
  img.onload = () => {
    try {
      const size = 320
      const cv = document.createElement('canvas')
      cv.width = cv.height = size
      const c = cv.getContext('2d')
      const side = Math.min(img.width, img.height)
      c.fillStyle = '#ffffff'
      c.fillRect(0, 0, size, size)
      c.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size)
      applyAvatar(cv.toDataURL('image/jpeg', 0.82))
    } catch (e) { avatarError.value = '这张图片读不出来，换一张试试。' }
    finally { URL.revokeObjectURL(url); avatarBusy.value = false }
  }
  img.onerror = () => {
    avatarError.value = '这张图片读不出来，换一张试试。'
    URL.revokeObjectURL(url); avatarBusy.value = false
  }
  img.src = url
}
function onFileChange(e) { handleFile(e.target.files?.[0]); e.target.value = '' }
function onDrop(e) { dragOver.value = false; handleFile(e.dataTransfer?.files?.[0]) }
function restoreAvatar() { avatarError.value = ''; applyAvatar(DEFAULT_AVATAR, '已恢复默认头像') }
function reset() {
  store.openModal('confirm', {
    title: '清空我的档案？',
    message: '账号下的所有物件、清单、展览、记忆都会被清空，此操作不可撤销。',
    confirmLabel: '确认清空', onConfirm: () => store.resetDemoData()
  })
}
</script>

<template>
  <div class="settings-page">
    <header class="set-head reveal">
      <div>
        <span class="eyebrow">账号 <span class="divider-dot">/</span> 设置</span>
        <h1 class="display">设置<span class="accent-text">.</span></h1>
        <p class="head-sub">你的身份、你的主题，以及哪些东西愿意让别人看见。</p>
      </div>
    </header>

    <div class="set-grid">
      <section class="set-block reveal">
        <div class="set-block-head"><span class="eyebrow">01 / 个人资料</span><h2 class="display">个人资料</h2></div>

        <div class="avatar-field">
          <span class="field-label">头像</span>
          <div class="avatar-row">
            <div class="avatar-drop" :class="{ over: dragOver }"
              @dragover.prevent="dragOver = true" @dragleave.prevent="dragOver = false" @drop.prevent="onDrop">
              <img :src="store.user.avatar" alt="当前头像" />
              <span class="avatar-drop-hint">拖入图片</span>
            </div>
            <div class="avatar-controls">
              <div class="avatar-buttons">
                <button class="btn btn-sm" :disabled="avatarBusy" @click="fileEl?.click()"><Upload :size="13" :stroke-width="1.8" /> {{ avatarBusy ? '处理中…' : '上传图片' }}</button>
                <button v-if="isCustom" class="btn btn-sm btn-ghost" @click="restoreAvatar"><RotateCcw :size="13" :stroke-width="1.8" /> 恢复默认</button>
              </div>
              <p class="avatar-tip">支持 JPG / PNG / WebP，12MB 以内。自动裁成正方形并压缩。</p>
              <p v-if="avatarError" class="avatar-error">{{ avatarError }}</p>
            </div>
          </div>
          <input ref="fileEl" type="file" accept="image/*" class="avatar-input" @change="onFileChange" />
        </div>

        <div class="form-grid">
          <div class="field"><label>显示名称</label><input v-model="form.displayName" class="input" /></div>
          <div class="field"><label>用户名</label><input v-model="form.username" class="input" /></div>
          <div class="field span-2" v-if="auth.email">
            <label>登录邮箱 <span class="email-verified">服务端已验证</span></label>
            <input :value="auth.email" class="input" readonly disabled />
          </div>
          <div class="field span-2"><label>简介</label><textarea v-model="form.bio" class="textarea"></textarea></div>
          <div class="field span-2"><label>所在地</label><input v-model="form.location" class="input" /></div>
        </div>
        <button class="btn btn-primary btn-sm" :disabled="saving" @click="save"><Save :size="13" :stroke-width="1.8" /> {{ saving ? '同步中…' : '保存资料' }}</button>
      </section>

      <div class="set-side">
        <section class="set-block reveal">
          <div class="set-block-head"><span class="eyebrow">02 / 外观主题</span><h2 class="display">主题与外观</h2></div>
          <div class="theme-cards">
            <button class="theme-card" :class="{ on: store.theme === 'day' }" @click="store.setTheme('day')">
              <Sun :size="18" :stroke-width="1.5" /><span><strong>日间模式</strong><small>纯净白底，像白天的美术馆</small></span>
            </button>
            <button class="theme-card" :class="{ on: store.theme === 'night' }" @click="store.setTheme('night')">
              <Moon :size="18" :stroke-width="1.5" /><span><strong>夜间模式</strong><small>高对比度，入夜后的展厅</small></span>
            </button>
          </div>
        </section>

        <section class="set-block reveal">
          <div class="set-block-head"><span class="eyebrow">03 / 公开与隐私</span><h2 class="display">公开内容</h2></div>
          <p class="set-note">只有你主动公开的展览才可以在不登录的情况下打开。改回私密后，公开链接会立刻失效。</p>
          <div class="visibility-list">
            <div v-for="e in store.exhibitions" :key="e.id" class="vis-item">
              <span><strong>{{ e.title }}</strong><small>{{ e.objectIds.length }} objects</small></span>
              <button class="vis-toggle" :class="{ on: e.visibility === 'public' }" @click="store.setExhibitionVisibility(e.id, e.visibility === 'public' ? 'private' : 'public')">
                <EyeOff v-if="e.visibility === 'public'" :size="14" :stroke-width="1.7" /><Eye v-else :size="14" :stroke-width="1.7" />
                {{ e.visibility === 'public' ? '设为私密' : '公开发布' }}
              </button>
            </div>
          </div>
        </section>

        <section class="set-block reveal">
          <div class="set-block-head"><span class="eyebrow">04 / AI 伙伴</span><h2 class="display">AI 伙伴 O</h2></div>
          <p class="set-note">O 会知道你正在哪个页面，但不会带走你的私人笔记或账号信息。它偶尔会冒一句问候，你可以关掉。</p>
          <div class="ai-row">
            <span><strong>主动问候</strong><small>偶尔在角落冒出一句话</small></span>
            <button class="ai-toggle" :class="{ on: ai.settings.proactiveGreetingsEnabled }" @click="ai.setGreetings(!ai.settings.proactiveGreetingsEnabled)">
              <i></i>{{ ai.settings.proactiveGreetingsEnabled ? '已开启' : '已关闭' }}
            </button>
          </div>
          <div class="ai-row">
            <span><strong>对话模式</strong><small>API 密钥只留在服务端</small></span>
            <span class="ai-badge"><Sparkles :size="12" :stroke-width="1.7" />{{ ai.mode === 'server' ? 'DeepSeek 已连接' : '本地演示模式' }}</span>
          </div>
          <button class="btn btn-sm" @click="ai.clearConversation(); store.toast('对话已清空')"><RotateCcw :size="13" :stroke-width="1.8" /> 清空对话记录</button>
        </section>

        <section class="set-block reveal">
          <div class="set-block-head"><span class="eyebrow">05 / 数据管理</span><h2 class="display">档案数据</h2></div>
          <div class="proto-note"><Info :size="16" :stroke-width="1.5" /><p>清空当前账号的全部档案，操作不可撤销。</p></div>
          <button class="btn btn-sm" @click="reset"><RotateCcw :size="13" :stroke-width="1.8" /> 清空我的档案</button>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.settings-page { padding-top: 48px; }
.set-head { padding-bottom: 34px; border-bottom: 1px solid var(--border-soft); }
.set-head h1 { font-size: clamp(54px, 7.6vw, 106px); line-height: 0.94; margin: 14px 0 8px; }
.head-sub { font-family: var(--font-display); font-style: italic; font-size: 20px; color: var(--text-2); }
.set-grid { display: grid; grid-template-columns: 1fr 1fr; gap: clamp(30px, 5vw, 80px); padding-top: 40px; }
.set-block { padding-bottom: 36px; margin-bottom: 36px; border-bottom: 1px solid var(--border-soft); }
.set-block-head { margin-bottom: 24px; }
.set-block-head h2 { font-size: 34px; margin-top: 6px; }
.set-block > .btn { margin-top: 22px; }
.avatar-field { margin-bottom: 26px; }
.avatar-field > .field-label { display: block; font-size: 10px; font-weight: 600; letter-spacing: .16em; text-transform: uppercase; color: var(--text-2); margin-bottom: 12px; }
.avatar-row { display: flex; align-items: center; gap: 18px; }
.avatar-drop { position: relative; width: 84px; height: 84px; flex-shrink: 0; border: 1px dashed var(--border-strong); border-radius: var(--r-sm); overflow: hidden; transition: border-color var(--t-micro), box-shadow var(--t-micro); }
.avatar-drop.over { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.avatar-drop img { width: 100%; height: 100%; object-fit: cover; filter: var(--img-filter); }
.avatar-drop-hint { position: absolute; left: 0; right: 0; bottom: 0; padding: 4px 0; text-align: center; font-size: 8.5px; letter-spacing: .08em; color: var(--text-on-accent); background: var(--accent); opacity: 0; transform: translateY(100%); transition: opacity var(--t-micro), transform var(--t-micro); }
.avatar-drop:hover .avatar-drop-hint, .avatar-drop.over .avatar-drop-hint { opacity: 1; transform: none; }
.avatar-controls { min-width: 0; }
.avatar-buttons { display: flex; gap: 8px; flex-wrap: wrap; }
.avatar-tip { font-size: 10.5px; line-height: 1.7; color: var(--text-3); margin-top: 10px; max-width: 320px; }
.avatar-error { font-size: 10.5px; color: var(--accent); margin-top: 8px; }
.email-verified { font-size: 9px; font-weight: 600; letter-spacing: .1em; color: var(--accent); margin-left: 8px; text-transform: none; }
.input:disabled { opacity: .6; cursor: default; }
.avatar-input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.theme-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.theme-card { display: flex; align-items: flex-start; gap: 12px; padding: 16px; text-align: left; border: 1px solid var(--border-soft); border-radius: var(--r-sm); background: var(--surface); color: var(--text-2); transition: all var(--t-micro); }
.theme-card:hover { border-color: var(--border-strong); }
.theme-card.on { border-color: var(--accent); background: var(--accent-soft); color: var(--text); }
.theme-card svg { color: var(--accent); flex-shrink: 0; }
.theme-card span { display: flex; flex-direction: column; gap: 4px; }
.theme-card strong { font-size: 12.5px; font-weight: 600; }
.theme-card small { font-size: 10.5px; line-height: 1.5; color: var(--text-3); }
.set-note { font-size: 12.5px; line-height: 1.8; color: var(--text-2); margin-bottom: 20px; }
.visibility-list { border-top: 1px solid var(--border-soft); }
.vis-item { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 2px; border-bottom: 1px solid var(--border-soft); }
.vis-item > span { display: flex; flex-direction: column; }
.vis-item strong { font-size: 12.5px; font-weight: 500; }
.vis-item small { font-size: 10px; color: var(--text-3); }
.vis-toggle { display: inline-flex; align-items: center; gap: 7px; font-size: 9.5px; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; padding: 7px 11px; border: 1px solid var(--border-soft); border-radius: var(--r-sm); color: var(--text-2); transition: all var(--t-micro); }
.vis-toggle:hover { border-color: var(--accent); color: var(--accent); }
.vis-toggle.on { background: var(--accent); border-color: var(--accent); color: var(--text-on-accent); }
.proto-note { display: flex; gap: 12px; padding: 16px; background: var(--surface); border: 1px solid var(--border-soft); border-left: 2px solid var(--accent); border-radius: 0 var(--r-sm) var(--r-sm) 0; margin-bottom: 20px; }
.proto-note svg { color: var(--accent); flex-shrink: 0; }
.proto-note p { font-size: 12px; line-height: 1.8; color: var(--text-2); }
.ai-row { position: relative; z-index: 6600; display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 2px; border-bottom: 1px solid var(--border-soft); }
.ai-row > span:first-child { display: flex; flex-direction: column; gap: 3px; }
.ai-row strong { font-size: 12.5px; font-weight: 500; }
.ai-row small { font-size: 10px; color: var(--text-3); }
.ai-toggle { display: inline-flex; align-items: center; gap: 8px; font-size: 10px; letter-spacing: .08em; color: var(--text-2); }
.ai-toggle i { width: 30px; height: 17px; border-radius: 100px; background: var(--border-strong); position: relative; transition: background 200ms; }
.ai-toggle i::after { content: ''; position: absolute; top: 2px; left: 2px; width: 13px; height: 13px; border-radius: 50%; background: #fff; transition: transform 200ms var(--ease); }
.ai-toggle.on i { background: var(--accent); }
.ai-toggle.on i::after { transform: translateX(13px); }
.ai-badge { display: inline-flex; align-items: center; gap: 6px; font-size: 10.5px; color: var(--accent); }
@media (max-width: 900px) { .set-grid { grid-template-columns: 1fr; } }
@media (max-width: 620px) { .settings-page { padding-top: 30px; } .theme-cards { grid-template-columns: 1fr; } }
</style>
