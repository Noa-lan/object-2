<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowUpRight, MessageCircle, UserPlus, Check, MapPin } from 'lucide-vue-next'
import { useSocialStore } from '@/stores/social'

const social = useSocialStore()
const router = useRouter()
const filter = ref('all')
const tabs = [
  { key: 'all', label: '所有人' },
  { key: 'following', label: '我关注的' },
  { key: 'exh', label: '展览多的人' }
]
const list = computed(() => {
  if (filter.value === 'following') return social.members.filter(m => m.following)
  if (filter.value === 'exh') return [...social.members].sort((a, b) => b.exhibitionCount - a.exhibitionCount)
  return social.members
})
const open = (id) => router.push({ name: 'member', params: { id } })
const chat = (id) => { social.openThread(id); router.push({ name: 'messages', query: { with: id } }) }
const emptyText = computed(() => {
  if (filter.value === 'following') return '还没有关注的人。点开一位成员的主页看看 TA 的展览吧。'
  if (filter.value === 'exh') return '还没有可展示的成员。'
  return '还没有其他成员。等有人注册后，TA 们会出现在这里。'
})
onMounted(() => { social.loadMembers(true) })
</script>

<template>
  <div class="people-page">
    <header class="pp-head">
      <span class="eyebrow">OBJECT. <span class="divider-dot">/</span> 认识人</span>
      <h1 class="display">遇见<span class="accent-text">.</span></h1>
      <p class="pp-sub">点开头像，走进对方公开发布的展览；也可以关注、发一条私信。</p>
      <div class="pp-stats">
        <span><b>{{ social.members.length }}</b> 位成员</span>
        <span><b>{{ social.followingMembers.length }}</b> 位关注</span>
        <span><b>{{ social.unreadTotal }}</b> 条未读</span>
      </div>
    </header>

    <div class="pp-tabs">
      <button v-for="t in tabs" :key="t.key" :class="{ on: filter === t.key }" @click="filter = t.key">{{ t.label }}</button>
      <button class="pp-msg-link" @click="router.push('/app/messages')"><MessageCircle :size="13" /> 去消息 <ArrowUpRight :size="12" /></button>
    </div>

    <div v-if="list.length" class="pp-grid">
      <article v-for="(m, i) in list" :key="m.id" class="pp-card" :style="{ '--tone': m.color, '--delay': i * 45 + 'ms' }">
        <button class="pp-avatar-btn" @click="open(m.id)" :title="`进入 ${m.displayName} 的主页`">
          <img v-if="m.avatar" :src="m.avatar" :alt="m.displayName" />
          <span v-else class="pp-initial">{{ m.displayName.slice(0, 1) }}</span>
          <span class="pp-ring"></span>
        </button>
        <div class="pp-info">
          <button class="pp-name" @click="open(m.id)">{{ m.displayName }}</button>
          <span class="pp-handle">{{ m.username }}</span>
          <p class="pp-bio">{{ m.bio }}</p>
          <div class="pp-meta"><MapPin :size="11" /> {{ m.location }} <span class="divider-dot">·</span> {{ m.exhibitionCount }} 个展览 <span class="divider-dot">·</span> {{ m.followerCount }} 关注者</div>
          <div class="pp-tags" v-if="m.tags?.length"><span v-for="t in m.tags" :key="t">#{{ t }}</span></div>
        </div>
        <div class="pp-actions">
          <button class="pp-follow" :class="{ on: m.following }" @click="social.toggleFollow(m.id)">
            <Check v-if="m.following" :size="13" /><UserPlus v-else :size="13" />{{ m.following ? '已关注' : '关注' }}
          </button>
          <button class="pp-chat" @click="chat(m.id)"><MessageCircle :size="13" /> 私信</button>
        </div>
        <button v-if="m.exhibitions?.[0]" class="pp-cover" @click="open(m.id)" :style="{ backgroundImage: `url(${m.exhibitions[0].cover})` }">
          <span>{{ m.exhibitions[0].title }}</span><ArrowUpRight :size="14" />
        </button>
      </article>
    </div>
    <div v-else class="pp-empty">
      {{ social.membersError ? '成员列表暂时没有加载出来，请刷新重试。' : emptyText }}
    </div>
  </div>
</template>

<style scoped>
.people-page { padding-top: 48px; }
.pp-head { padding-bottom: 28px; }
.pp-head h1 { font-size: clamp(52px, 7vw, 96px); line-height: .96; margin: 14px 0 10px; }
.pp-sub { font-family: var(--font-hand); font-size: 16px; color: var(--text-2); }
.pp-stats { display: flex; gap: 26px; margin-top: 24px; font-size: 10px; letter-spacing: .1em; color: var(--text-3); }
.pp-stats b { font-family: var(--font-display); font-size: 18px; color: var(--accent); margin-right: 5px; }
.pp-tabs { display: flex; align-items: center; gap: 8px; padding: 16px 0 24px; }
.pp-tabs button { font-size: 11px; padding: 7px 14px; border-radius: 100px; color: var(--text-3); border: 1px solid var(--border-soft); transition: all 200ms; }
.pp-tabs button.on { color: var(--text-on-accent); background: var(--accent); border-color: var(--accent); }
.pp-msg-link { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; }
.pp-msg-link:hover { color: var(--accent); border-color: var(--accent); }
.pp-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 18px; }
.pp-card {
  position: relative; display: grid; grid-template-columns: 72px 1fr; gap: 16px;
  padding: 22px 20px 70px; border: 1px solid var(--border-soft); border-radius: 18px;
  background: var(--surface); overflow: hidden;
  animation: card-in 520ms var(--ease-out) both; animation-delay: var(--delay);
  transition: transform 300ms var(--ease-out), box-shadow 300ms, border-color 300ms;
}
@keyframes card-in { from { transform: translateY(16px); } to { transform: none; } }
.pp-card:hover { transform: translateY(-4px); box-shadow: 0 18px 44px rgba(20,20,40,.09); border-color: color-mix(in srgb, var(--tone) 55%, transparent); }
.pp-avatar-btn { position: relative; width: 72px; height: 72px; border-radius: 50%; padding: 3px; background: var(--surface); box-shadow: 0 0 0 1.5px color-mix(in srgb, var(--tone) 70%, transparent); }
.pp-avatar-btn img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; display: block; }
.pp-initial { width: 100%; height: 100%; border-radius: 50%; display: grid; place-items: center; background: color-mix(in srgb, var(--tone) 24%, var(--surface)); color: color-mix(in srgb, var(--tone) 80%, #111); font-family: var(--font-brush); font-size: 30px; }
.pp-ring { position: absolute; inset: -7px; border-radius: 50%; border: 1px dashed color-mix(in srgb, var(--tone) 45%, transparent); opacity: 0; transition: opacity 300ms, transform 500ms; }
.pp-card:hover .pp-ring { opacity: 1; transform: rotate(35deg) scale(1.04); }
.pp-info { min-width: 0; }
.pp-name { display: block; font-family: var(--font-brush); font-size: 22px; text-align: left; color: var(--text); }
.pp-name:hover { color: var(--accent); }
.pp-handle { font-size: 10px; letter-spacing: .08em; color: var(--text-3); }
.pp-bio { font-family: var(--font-hand); font-size: 13px; line-height: 1.8; color: var(--text-2); margin: 8px 0; }
.pp-meta { display: flex; align-items: center; gap: 5px; font-size: 9.5px; letter-spacing: .04em; color: var(--text-3); }
.pp-tags { display: flex; gap: 6px; margin-top: 9px; flex-wrap: wrap; }
.pp-tags span { font-size: 9px; padding: 3px 8px; border-radius: 100px; background: var(--accent-soft); color: var(--accent); }
.pp-actions { position: absolute; left: 20px; bottom: 18px; display: flex; gap: 8px; }
.pp-actions button { display: inline-flex; align-items: center; gap: 6px; font-size: 10.5px; padding: 7px 13px; border-radius: 100px; border: 1px solid var(--border-soft); color: var(--text-2); transition: all 200ms; }
.pp-follow.on { background: var(--accent); border-color: var(--accent); color: var(--text-on-accent); }
.pp-chat:hover { border-color: var(--accent); color: var(--accent); }
.pp-cover { position: absolute; right: 16px; bottom: 16px; width: 92px; height: 60px; border-radius: 10px; background-size: cover; background-position: center; display: flex; align-items: flex-end; justify-content: space-between; gap: 4px; padding: 7px; color: #fff; font-size: 9px; text-align: left; box-shadow: 0 6px 18px rgba(0,0,0,.2); overflow: hidden; }
.pp-cover::before { content: ''; position: absolute; inset: 0; background: linear-gradient(transparent, rgba(0,0,0,.6)); }
.pp-cover span, .pp-cover svg { position: relative; z-index: 1; }
.pp-cover:hover { transform: scale(1.06); }
.pp-empty { padding: 70px 0; text-align: center; font-family: var(--font-display); font-size: 18px; color: var(--text-3); }
@media (max-width: 640px) {
  .people-page { padding-top: 28px; }
  .pp-grid { grid-template-columns: 1fr; }
  .pp-stats { gap: 16px; }
}
</style>
