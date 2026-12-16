<script setup>
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, MapPin, MessageCircle, UserPlus, Check, ArrowUpRight, X, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { useSocialStore } from '@/stores/social'
import ExhibitionAudioBar from '@/components/ExhibitionAudioBar.vue'

const route = useRoute()
const router = useRouter()
const social = useSocialStore()
const id = computed(() => String(route.params.id || ''))
const m = computed(() => social.member(id.value))
const loading = ref(false)
const openExh = ref(null)
const tilt = ref({ x: 0, y: 0 })

async function fetchMember() {
  if (!id.value) return
  loading.value = true
  try { await social.loadMember(id.value) } finally { loading.value = false }
  openExh.value = null
}
fetchMember()
watch(id, fetchMember)

const chat = () => { social.openThread(id.value); router.push({ name: 'messages', query: { with: id.value } }) }
/* 浮层只是预览：带上主人 id 进入公开页，才能看到展览里的物件 */
function enterExhibition() {
  if (!openExh.value?.slug) return
  router.push({ name: 'public-exhibition', params: { slug: openExh.value.slug }, query: { u: id.value } })
}
function onMove(e, card) {
  const r = e.currentTarget.getBoundingClientRect()
  tilt.value = { x: ((e.clientY - r.top) / r.height - .5) * -10, y: ((e.clientX - r.left) / r.width - .5) * 10 }
}
function resetTilt() { tilt.value = { x: 0, y: 0 } }
function step(dir) {
  const list = m.value?.exhibitions || []
  if (!list.length) return
  const i = list.findIndex(e => e.id === openExh.value.id)
  openExh.value = list[(i + dir + list.length) % list.length]
}
watch(id, () => { openExh.value = null })
</script>

<template>
  <div v-if="m" class="mp-page" :style="{ '--tone': m.color }">
    <button class="mp-back" @click="router.push('/app/people')"><ArrowLeft :size="14" /> 回到遇见</button>

    <header class="mp-hero">
      <div class="mp-avatar-wrap">
        <span class="mp-ghost">{{ (m.displayName || '·').slice(0, 1) }}</span>
        <img v-if="m.avatar" :src="m.avatar" :alt="m.displayName" class="mp-avatar" />
        <span v-else class="mp-avatar mp-avatar-initial">{{ (m.displayName || '·').slice(0, 1) }}</span>
        <span class="mp-stamp">NO. {{ String(social.members.indexOf(m) + 1).padStart(2, '0') }}</span>
      </div>
      <div class="mp-hero-text">
        <span class="eyebrow">MEMBER <span class="divider-dot">/</span> {{ m.username }}</span>
        <h1 class="display">{{ m.displayName }}<span class="mp-dot">.</span></h1>
        <p class="mp-bio" v-if="m.bio">{{ m.bio }}</p>
        <p class="mp-bio mp-bio-empty" v-else>这位成员还没有写简介。</p>
        <div class="mp-meta">
          <span v-if="m.location"><MapPin :size="12" /> {{ m.location }}</span>
          <span v-if="m.joined">加入于 {{ m.joined }}</span>
        </div>
        <div class="mp-stats">
          <span><b>{{ m.exhibitionCount }}</b> 个展览</span>
          <span><b>{{ m.followerCount }}</b> 关注者</span>
          <span v-if="m.tags?.length"><b>{{ m.tags.length }}</b> 个标签</span>
        </div>
        <div class="mp-actions">
          <button class="mp-follow" :class="{ on: m.following }" @click="social.toggleFollow(m.id)">
            <Check v-if="m.following" :size="15" /><UserPlus v-else :size="15" />{{ m.following ? '已关注' : '关注 TA' }}
          </button>
          <button class="mp-chat" @click="chat"><MessageCircle :size="15" /> 发私信</button>
        </div>
        <div class="mp-tags" v-if="m.tags?.length"><span v-for="t in m.tags" :key="t">#{{ t }}</span></div>
      </div>
    </header>

    <section class="mp-exh">
      <div class="mp-exh-head">
        <div>
          <span class="eyebrow">PUBLIC EXHIBITIONS <span class="divider-dot">/</span> 公开发布的</span>
          <h2>TA 的展览<span class="accent-text">.</span></h2>
        </div>
        <span class="mp-exh-count">{{ String(m.exhibitions.length).padStart(2, '0') }} ROOMS</span>
      </div>
      <div class="mp-grid" v-if="m.exhibitions.length">
        <button
          v-for="(e, i) in m.exhibitions" :key="e.id" class="mp-card"
          :style="{ '--d': i * 60 + 'ms', transform: `perspective(1200px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }"
          @mousemove="onMove($event, e)" @mouseleave="resetTilt" @click="openExh = e"
        >
          <span class="mp-cover" :style="e.cover ? { backgroundImage: `url(${e.cover})` } : {}"></span>
          <span class="mp-shade"></span>
          <span class="mp-card-top"><i>{{ String(i + 1).padStart(2, '0') }}</i><small>{{ e.date }}</small></span>
          <span class="mp-card-body">
            <small>{{ e.subtitle }}</small>
            <strong>{{ e.title }}</strong>
            <em>{{ e.objectCount }} 件藏品 <span class="divider-dot">·</span> {{ e.tone }}</em>
          </span>
          <span class="mp-card-go"><ArrowUpRight :size="16" /></span>
          <span v-if="e.audio" class="mp-sound">♪ {{ e.audio.name || '配乐' }}</span>
        </button>
      </div>
      <div v-else class="mp-noexh">TA 还没有公开发布的展览。</div>
    </section>

    <!-- 展览详情：轻量沉浸式浮层 -->
    <Teleport to="body">
      <div v-if="openExh" class="mp-modal" @click.self="openExh = null">
        <div class="mp-modal-inner">
          <button class="mp-close" @click="openExh = null"><X :size="18" /></button>
          <div class="mp-modal-cover" :style="openExh.cover ? { backgroundImage: `url(${openExh.cover})` } : {}"></div>
          <div class="mp-modal-text">
            <span class="eyebrow">{{ m.displayName }} <span class="divider-dot">/</span> {{ openExh.date }}</span>
            <h3>{{ openExh.title }}</h3>
            <p class="mp-modal-sub">{{ openExh.subtitle }}</p>
            <p class="mp-modal-desc">{{ openExh.description }}</p>
            <div class="mp-modal-foot">
              <span>{{ openExh.objectCount }} 件藏品 <span class="divider-dot">·</span> 主色调 {{ openExh.tone }}</span>
              <button @click="chat"><MessageCircle :size="14" /> 和 TA 聊聊这个展</button>
            </div>
            <div class="mp-modal-sound"><ExhibitionAudioBar :exhibition="openExh" theme="light" :editable="false" /></div>
            <button v-if="openExh.slug" class="mp-enter" @click="enterExhibition">
              <ArrowUpRight :size="15" /> 进入展览 · 看 {{ openExh.objectCount }} 件藏品
            </button>
            <div class="mp-modal-nav">
              <button @click="step(-1)"><ChevronLeft :size="16" /> 上一个</button>
              <button @click="step(1)">下一个 <ChevronRight :size="16" /></button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
  <div v-else-if="loading" class="mp-missing">正在加载成员主页…</div>
  <div v-else class="mp-missing">没有找到这位成员。<button @click="router.push('/app/people')">回到遇见</button></div>
</template>

<style scoped>
.mp-page { padding-top: 36px; }
.mp-back { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; color: var(--text-3); }
.mp-back:hover { color: var(--accent); }
.mp-hero { display: grid; grid-template-columns: 220px 1fr; gap: 40px; align-items: center; padding: 36px 0 44px; }
.mp-avatar-wrap { position: relative; width: 210px; height: 210px; display: grid; place-items: center; }
.mp-ghost { position: absolute; font-family: var(--font-outline); font-size: 240px; line-height: 1; color: color-mix(in srgb, var(--tone) 30%, transparent); transform: translate(-30px, -12px); pointer-events: none; }
.mp-avatar { position: relative; width: 168px; height: 168px; border-radius: 50%; object-fit: cover; box-shadow: 0 0 0 5px var(--surface), 0 0 0 6.5px color-mix(in srgb, var(--tone) 70%, transparent), 0 22px 50px rgba(20,20,40,.16); z-index: 1; }
.mp-avatar-initial { display: grid; place-items: center; background: color-mix(in srgb, var(--tone) 22%, var(--surface)); color: color-mix(in srgb, var(--tone) 78%, #111); font-family: var(--font-brush); font-size: 72px; }
.mp-noexh { padding: 34px 0 20px; font-family: var(--font-display); font-size: 17px; color: var(--text-3); }
.mp-bio-empty { color: var(--text-3); }
.mp-stamp { position: absolute; right: 4px; bottom: 20px; z-index: 2; font-family: var(--font-poster); font-size: 10px; letter-spacing: .1em; padding: 7px 10px; border-radius: 100px; background: var(--tone); color: #fff; transform: rotate(-9deg); box-shadow: 0 6px 14px rgba(0,0,0,.14); }
.mp-hero-text h1 { font-family: var(--font-brush); font-size: clamp(52px, 7vw, 92px); line-height: 1; margin: 10px 0 14px; }
.mp-dot { color: var(--accent); }
.mp-bio { font-family: var(--font-hand); font-size: 18px; color: var(--text-2); line-height: 1.8; max-width: 560px; }
.mp-meta { display: flex; gap: 20px; margin-top: 12px; font-size: 10px; letter-spacing: .08em; color: var(--text-3); }
.mp-meta span { display: inline-flex; align-items: center; gap: 5px; }
.mp-stats { display: flex; gap: 28px; margin: 22px 0; font-size: 10px; letter-spacing: .08em; color: var(--text-3); }
.mp-stats b { font-family: var(--font-poster); font-size: 20px; color: var(--accent); margin-right: 5px; }
.mp-actions { display: flex; gap: 10px; }
.mp-actions button { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; padding: 11px 22px; border-radius: 100px; border: 1px solid var(--border-soft); color: var(--text-2); transition: all 220ms var(--ease); }
.mp-follow { background: var(--accent); border-color: var(--accent) !important; color: var(--text-on-accent) !important; }
.mp-follow.on { background: transparent; color: var(--accent) !important; border-color: var(--accent) !important; }
.mp-chat:hover { border-color: var(--accent); color: var(--accent); }
.mp-tags { display: flex; gap: 7px; margin-top: 16px; }
.mp-tags span { font-size: 9.5px; padding: 4px 10px; border-radius: 100px; background: var(--accent-soft); color: var(--accent); }
.mp-exh { padding-top: 20px; }
.mp-exh-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; padding-bottom: 22px; }
.mp-exh-head h2 { font-size: clamp(30px, 4vw, 46px); font-family: var(--font-display); font-weight: 400; margin-top: 8px; }
.mp-exh-count { font-family: var(--font-poster); font-size: 12px; letter-spacing: .12em; color: var(--text-3); }
.mp-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 20px; }
.mp-card { position: relative; height: 340px; border-radius: 16px; overflow: hidden; text-align: left; color: #fff; transition: transform 420ms var(--ease-out), box-shadow 420ms; box-shadow: 0 12px 32px rgba(20,20,40,.12); animation: card-up 560ms var(--ease-out) var(--d); }
@keyframes card-up { from { transform: translateY(20px); } to { transform: none; } }
.mp-card:hover { box-shadow: 0 26px 60px rgba(20,20,40,.24); }
.mp-cover { position: absolute; inset: 0; background-size: cover; background-position: center; transition: transform 800ms var(--ease-out); }
.mp-card:hover .mp-cover { transform: scale(1.08); }
.mp-shade { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(10,10,20,.32), rgba(10,10,20,.06) 40%, rgba(10,10,20,.82)); }
.mp-card-top { position: absolute; top: 16px; left: 18px; right: 18px; display: flex; align-items: center; justify-content: space-between; font-size: 10px; letter-spacing: .14em; }
.mp-card-top i { font-family: var(--font-poster); font-style: normal; font-size: 15px; }
.mp-card-body { position: absolute; left: 20px; right: 20px; bottom: 22px; display: flex; flex-direction: column; gap: 6px; }
.mp-card-body small { font-size: 9.5px; letter-spacing: .16em; text-transform: uppercase; opacity: .72; }
.mp-card-body strong { font-family: var(--font-brush); font-size: 28px; font-weight: 400; }
.mp-card-body em { font-style: normal; font-size: 10px; letter-spacing: .08em; opacity: .78; }
.mp-card-go { position: absolute; right: 18px; bottom: 22px; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.18); backdrop-filter: blur(6px); }
.mp-sound { position: absolute; top: 16px; left: 18px; margin-top: 22px; font-size: 9px; letter-spacing: .1em; padding: 4px 9px; border-radius: 100px; background: rgba(255,255,255,.16); backdrop-filter: blur(6px); opacity: .9; }
.mp-missing { padding: 100px 0; text-align: center; color: var(--text-3); font-family: var(--font-display); font-size: 20px; }
.mp-missing button { display: block; margin: 16px auto 0; font-size: 12px; color: var(--accent); }
@media (max-width: 760px) {
  .mp-hero { grid-template-columns: 1fr; gap: 24px; }
  .mp-avatar-wrap { width: 160px; height: 160px; }
  .mp-avatar { width: 124px; height: 124px; }
  .mp-ghost { font-size: 170px; }
}
</style>

<style>
/* Teleport 浮层不能用 scoped */
.mp-modal { position: fixed; inset: 0; z-index: 6600; display: grid; place-items: center; padding: 24px; background: rgba(10,10,18,.66); backdrop-filter: blur(10px); animation: mp-fade 240ms ease both; }
@keyframes mp-fade { from { opacity: .001; } to { opacity: 1; } }
.mp-modal-inner { position: relative; width: min(860px, 100%); max-height: 86vh; overflow: auto; display: grid; grid-template-columns: 1.05fr 1fr; background: var(--surface); color: var(--text); border-radius: 20px; box-shadow: 0 40px 100px rgba(0,0,0,.4); }
.mp-close { position: absolute; top: 14px; right: 14px; z-index: 3; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.8); color: #222; }
.mp-modal-cover { min-height: 420px; background-size: cover; background-position: center; }
.mp-modal-text { padding: 44px 38px 30px; display: flex; flex-direction: column; }
.mp-modal-text h3 { font-family: var(--font-brush); font-size: 38px; font-weight: 400; margin: 12px 0 4px; }
.mp-modal-sub { font-family: var(--font-display); font-style: italic; font-size: 17px; color: var(--text-3); }
.mp-modal-desc { font-family: var(--font-hand); font-size: 16px; line-height: 2; color: var(--text-2); margin: 26px 0; flex: 1; }
.mp-modal-foot { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; font-size: 10px; letter-spacing: .06em; color: var(--text-3); }
.mp-modal-foot button { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; padding: 9px 15px; border-radius: 100px; border: 1px solid var(--border-soft); color: var(--accent); }
.mp-modal-sound { margin-top: 22px; }
.mp-enter { align-self: flex-start; display: inline-flex; align-items: center; gap: 8px; margin-top: 16px; font-size: 12px; padding: 11px 20px; border-radius: 100px; background: var(--accent); color: var(--text-on-accent); transition: transform 220ms var(--ease); }
.mp-enter:hover { transform: translateY(-2px); }
.mp-modal-nav { display: flex; gap: 10px; margin-top: 18px; }
.mp-modal-nav button { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; color: var(--text-3); border-bottom: 1px solid var(--border-soft); padding-bottom: 3px; }
@media (max-width: 720px) { .mp-modal-inner { grid-template-columns: 1fr; } .mp-modal-cover { min-height: 200px; } .mp-modal-text { padding: 26px; } }
</style>
