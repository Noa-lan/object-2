<script setup>
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { ArrowUpRight, Plus, Layers, Images, Archive, ArrowRight, Clock3, Pencil } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import EmptyState from '@/components/EmptyState.vue'

const store = useArchiveStore()
const router = useRouter()
const stats = computed(() => [
  { label: '全部物件', value: store.stats.objects, to: '/app/archive' },
  { label: '清单', value: store.stats.collections, to: '/app/collections' },
  { label: '展览', value: store.stats.exhibitions, to: '/app/exhibitions' },
  { label: '记忆', value: store.stats.memories, to: '/app/memories' }
])
const recent = computed(() => store.recentlyAdded.slice(0, 6))
const featured = computed(() => store.collections[0])
const dateLabel = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })
const hour = new Date().getHours()
const greeting = hour < 11 ? '早上好' : hour < 18 ? '下午好' : '晚上好'

const quick = [
  { label: '添加物件', sub: '再留下一件东西', icon: Archive, action: () => store.openModal('object') },
  { label: '新建清单', sub: '按主题归个类', icon: Layers, action: () => store.openModal('collection') },
  { label: '新建展览', sub: '把一些东西公开', icon: Images, action: () => store.openModal('exhibition') }
]
const activityIcon = { object: Archive, collection: Layers, exhibition: Images, memory: Clock3 }
function openActivity(a) {
  if (a.objectId) router.push(`/app/objects/${a.objectId}`)
  else if (a.collectionId) router.push(`/app/collections/${a.collectionId}`)
  else if (a.exhibitionId) router.push(`/app/exhibitions/${a.exhibitionId}/edit`)
}

/* 展览入口：独立的沉浸式空间，入口只放在总览页 */
const portalPx = ref(0)
const portalPy = ref(0)
const portalStyle = computed(() => ({ '--px': portalPx.value, '--py': portalPy.value }))
function onPortalMove(e) {
  const r = e.currentTarget.getBoundingClientRect()
  portalPx.value = ((e.clientX - r.left) / r.width) * 2 - 1
  portalPy.value = ((e.clientY - r.top) / r.height) * 2 - 1
}
function onPortalLeave() { portalPx.value = 0; portalPy.value = 0 }
</script>

<template>
  <div class="dash">
    <!-- A. Welcome / editorial hero -->
    <section class="dash-hero reveal">
      <div class="hero-aside">
        <span class="eyebrow">OBJECT. <span class="divider-dot">/</span> PERSONAL 档案库</span>
        <p class="hero-note">把喜欢的东西，都收进来。<br /><span>记录喜欢的事物，收藏属于自己的世界。</span></p>
        <span class="hero-date">{{ dateLabel }}</span>
        <span class="hero-rule"></span>
        <p class="hero-small">喜欢采集，像在这个世界捡漏。</p>
      </div>
      <div class="hero-main">
        <h1 class="display" v-parallax="0.35">A quiet place<br />for <em>everything</em><br />you love.</h1>
        <div class="hero-under">
          <p class="display-italic">{{ greeting }}, {{ store.user.displayName }}.</p>
          <button class="btn btn-primary" @click="store.openModal('object')"><Plus :size="15" :stroke-width="1.8" /><span>快速添加</span></button>
        </div>
      </div>
    </section>

    <!-- 展览入口：通往另一个空间 -->
    <section class="exh-portal" :style="portalStyle" @pointermove="onPortalMove" @pointerleave="onPortalLeave">
      <div class="portal-media"><img src="/images/e01-museum.jpg" alt="" /></div>
      <span class="portal-outline">EXHIBITION</span>
      <span class="portal-glow"></span>
      <div class="portal-copy">
        <span class="portal-eyebrow">展览 <span class="divider-dot">/</span> 另一个空间</span>
        <h2>走进一间<br /><em>自己的展厅</em><span class="pd">.</span></h2>
        <p>把私人收藏，变成别人也能走进来的一间房。</p>
        <button class="portal-btn" @click="router.push('/app/exhibitions')">推门进入 <ArrowRight :size="16" :stroke-width="1.7" /></button>
      </div>
      <span class="portal-count">{{ String(store.stats.exhibitions).padStart(2, '0') }} ROOMS</span>
    </section>

    <!-- B. Archive overview: typographic statistics -->
    <section class="stats reveal" :data-reveal-delay="80">
      <RouterLink v-for="(s, i) in stats" :key="s.label" :to="s.to" class="stat">
        <span class="stat-index">0{{ i + 1 }}</span>
        <span class="stat-value serif-num">{{ String(s.value).padStart(2, '0') }}</span>
        <span class="stat-label">{{ s.label }} <ArrowUpRight :size="12" :stroke-width="1.6" /></span>
      </RouterLink>
    </section>

    <!-- C. Recently added -->
    <section class="dash-section reveal">
      <div class="section-head">
        <div>
          <span class="eyebrow">最近收进 · RECENTLY ADDED</span>
          <h2 class="display">刚放进来的</h2>
        </div>
        <RouterLink to="/app/archive" class="link-more">查看全部物件 <ArrowUpRight :size="14" :stroke-width="1.6" /></RouterLink>
      </div>
      <div v-if="recent.length" class="recent-grid">
        <RouterLink v-for="(o, i) in recent" :key="o.id" :to="`/app/objects/${o.id}`" class="mini-card" :data-reveal-delay="i * 55" data-cursor="VIEW">
          <div class="mini-media media" v-parallax="0.5">
            <img :src="o.cover" :alt="o.title" loading="lazy" />
            <span class="mini-no">NO. {{ o.no }}</span>
            <span class="mini-view">VIEW <ArrowUpRight :size="11" :stroke-width="1.8" /></span>
          </div>
          <p class="mini-title">{{ o.title }}</p>
          <span class="mini-meta">{{ o.type }} · {{ (o.collectedAt || o.createdAt || '').slice(0, 4) }}</span>
        </RouterLink>
      </div>
      <EmptyState v-else title="还没有长出新叶子" text="收进第一件东西，枝头就会冒出第一片叶子。" action="添加物件" @action="store.openModal('object')" />
    </section>

    <!-- D. Featured collection -->
    <section v-if="featured" class="feature reveal">
      <RouterLink :to="`/app/collections/${featured.id}`" class="feature-media media" data-cursor="VIEW" v-parallax="0.4">
        <img :src="featured.cover" :alt="featured.title" loading="lazy" />
        <span class="feature-stamp">本期清单 <span class="divider-dot">/</span> 01</span>
      </RouterLink>
      <div class="feature-body">
        <span class="eyebrow">值得反复回来的一格</span>
        <h2 class="display">{{ featured.title }}</h2>
        <p class="feature-sub display-italic">{{ featured.subtitle }}</p>
        <hr class="hairline" />
        <p class="feature-desc">{{ featured.description }}</p>
        <div class="feature-meta">
          <span>{{ String(featured.objectIds.length).padStart(2, '0') }} 件物件</span>
          <span class="divider-dot">·</span>
          <span>UPDATED {{ featured.updatedAt.toUpperCase() }}</span>
        </div>
        <RouterLink :to="`/app/collections/${featured.id}`" class="btn feature-btn">查看清单 <ArrowRight :size="15" :stroke-width="1.6" /></RouterLink>
      </div>
    </section>

    <!-- E + F. Activity & quick actions -->
    <section class="dash-bottom">
      <div class="activity reveal">
        <div class="section-head">
          <div><span class="eyebrow">档案动态</span><h2 class="display">最近，在这里</h2></div>
        </div>
        <ul class="timeline">
          <li v-for="a in store.activity.slice(0, 5)" :key="a.id" class="tl-item" @click="openActivity(a)">
            <span class="tl-icon"><component :is="activityIcon[a.kind] || Pencil" :size="14" :stroke-width="1.5" /></span>
            <span class="tl-text"><strong>{{ a.text }}</strong><small>{{ a.detail }}</small></span>
            <ArrowUpRight :size="14" :stroke-width="1.5" class="tl-arrow" />
          </li>
        </ul>
      </div>
      <div class="quick reveal" :data-reveal-delay="100">
        <div class="section-head"><div><span class="eyebrow">随手做点什么</span><h2 class="display">开个头</h2></div></div>
        <div class="quick-list">
          <button v-for="q in quick" :key="q.label" class="quick-item" @click="q.action">
            <component :is="q.icon" :size="18" :stroke-width="1.4" />
            <span><strong>{{ q.label }}</strong><small>{{ q.sub }}</small></span>
            <ArrowUpRight :size="16" :stroke-width="1.5" class="quick-arrow" />
          </button>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.dash { padding-top: 42px; }
.dash-hero { display: grid; grid-template-columns: minmax(230px, 0.85fr) 2.15fr; gap: clamp(28px, 5vw, 90px); padding-bottom: 46px; border-bottom: 1px solid var(--border-soft); }
.hero-aside { display: flex; flex-direction: column; align-items: flex-start; }
.hero-note { font-family: var(--font-display); font-size: 21px; line-height: 1.35; margin: 26px 0 18px; }
.hero-note span { font-family: var(--font-body); font-size: 11.5px; color: var(--text-3); letter-spacing: 0.04em; }
.hero-date { font-size: 9.5px; letter-spacing: 0.18em; color: var(--text-3); }
.hero-rule { width: 42px; height: 1px; background: var(--accent); margin: 26px 0 18px; }
.hero-small { font-size: 12px; line-height: 1.85; color: var(--text-2); max-width: 250px; }
.hero-main h1 { font-family: var(--font-poster); font-weight: 400; font-size: clamp(38px, 4.9vw, 74px); line-height: 1.06; letter-spacing: -0.025em; }
.hero-main h1 em { font-family: var(--font-display); font-style: italic; font-weight: 500; color: var(--accent); }
.hero-under { display: flex; align-items: center; justify-content: space-between; gap: 24px; margin-top: 28px; flex-wrap: wrap; }
.hero-under p { font-size: 22px; color: var(--text-2); }

.exh-portal {
  position: relative; display: flex; align-items: center; min-height: 258px;
  margin: 34px 0 8px; padding: 32px clamp(28px, 4vw, 56px);
  border-radius: var(--r-md); overflow: hidden; isolation: isolate;
  background: radial-gradient(ellipse at 80% 46%, #1c2650 0%, #0b1024 58%, #060914 100%);
  color: #f2f4ff; animation: portal-in 620ms var(--ease-out) both;
}
@keyframes portal-in { from { transform: translateY(14px); } to { transform: translateY(0); } }
.portal-media { position: absolute; right: 0; top: 0; width: 48%; height: 100%; z-index: 0; overflow: hidden; }
.portal-media img {
  width: 100%; height: 100%; object-fit: cover; opacity: .7;
  transform: scale(1.05) translate(calc(var(--px) * -12px), calc(var(--py) * -9px));
  transition: transform 620ms var(--ease-out);
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 48%);
  mask-image: linear-gradient(90deg, transparent, #000 48%);
}
.portal-glow {
  position: absolute; z-index: 1; width: 420px; height: 420px; border-radius: 50%;
  left: calc(58% + var(--px) * 26px); top: calc(50% + var(--py) * 20px); transform: translate(-50%, -50%);
  background: radial-gradient(circle, rgba(140,170,255,.22), transparent 65%); pointer-events: none;
  transition: left 420ms var(--ease-out), top 420ms var(--ease-out);
}
.portal-outline {
  position: absolute; right: -2%; top: 50%; transform: translateY(-50%) translate(calc(var(--px) * 16px), calc(var(--py) * 12px));
  z-index: 1; font-family: var(--font-outline); font-size: clamp(90px, 13vw, 190px);
  color: rgba(160,185,255,.1); white-space: nowrap; line-height: 1; pointer-events: none;
  transition: transform 620ms var(--ease-out);
}
.portal-copy { position: relative; z-index: 2; }
.portal-eyebrow { font-family: var(--font-poster); font-size: 10px; letter-spacing: .22em; color: rgba(200,214,255,.66); }
.portal-copy h2 { font-family: var(--font-brush); font-weight: 400; font-size: clamp(34px, 4.4vw, 60px); line-height: 1.2; margin: 14px 0 10px; }
.portal-copy h2 em { font-family: var(--font-hand); font-style: normal; color: #9db4ff; }
.portal-copy h2 .pd { font-family: var(--font-poster); color: #6c8bff; }
.portal-copy p { font-size: 12px; letter-spacing: .04em; color: rgba(226,232,255,.7); margin-bottom: 24px; }
.portal-btn {
  display: inline-flex; align-items: center; gap: 12px; height: 42px; padding: 0 20px;
  background: #eef2ff; color: #101a3a; border: 1px solid rgba(255,255,255,.5); border-radius: 100px;
  font-size: 12px; font-weight: 600; letter-spacing: .08em; cursor: pointer;
  box-shadow: 0 8px 30px rgba(110,140,255,.3); transition: all var(--t-hover) var(--ease);
}
.portal-btn:hover { transform: translateY(-3px); box-shadow: 0 14px 40px rgba(130,160,255,.5); gap: 18px; }
.portal-count { position: absolute; right: 24px; bottom: 18px; z-index: 2; font-family: var(--font-poster); font-size: 10px; letter-spacing: .18em; color: rgba(200,214,255,.55); }

.stats { display: grid; grid-template-columns: repeat(4, 1fr); border-bottom: 1px solid var(--border-soft); }
.stat { position: relative; display: flex; flex-direction: column; padding: 30px 26px 32px 0; transition: padding var(--t-hover) var(--ease); }
.stat + .stat { padding-left: 26px; border-left: 1px solid var(--border-soft); }
.stat:hover { background: var(--accent-soft); }
.stat-index { font-size: 9px; letter-spacing: 0.2em; color: var(--text-3); margin-bottom: 12px; }
.stat-value { font-size: clamp(42px, 4.6vw, 68px); color: var(--text); }
.stat-label { display: flex; align-items: center; gap: 7px; margin-top: 10px; font-size: 10px; font-weight: 600; letter-spacing: 0.15em; text-transform: uppercase; color: var(--text-2); transition: color var(--t-micro); }
.stat:hover .stat-label { color: var(--accent); }

.dash-section { margin: 72px 0; }
.section-head h2 { margin-top: 7px; }
.recent-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 16px; }
.mini-card { display: block; }
.mini-media { aspect-ratio: 3 / 4; border-radius: var(--r-sm); border: 1px solid var(--border-soft); }
.mini-media img { transform: scale(1.001) translate(calc(var(--px, 0) * -5px), calc(var(--py, 0) * -5px)); }
.mini-card:hover .mini-media img { transform: scale(1.07) translate(calc(var(--px, 0) * -7px), calc(var(--py, 0) * -7px)); }
.mini-no { position: absolute; top: 10px; left: 10px; z-index: 2; font-size: 8.5px; letter-spacing: 0.14em; color: #f6f3ed; text-shadow: 0 1px 6px rgba(0,0,0,.5); }
.mini-view { position: absolute; right: 10px; bottom: 10px; z-index: 2; display: inline-flex; align-items: center; gap: 4px; font-size: 9px; font-weight: 600; letter-spacing: 0.14em; color: #f6f3ed; opacity: 0; transform: translateY(6px); transition: all var(--t-hover) var(--ease); }
.mini-card:hover .mini-view { opacity: 1; transform: none; }
.mini-title { font-family: var(--font-display); font-size: 18px; line-height: 1.2; margin-top: 11px; transition: color var(--t-micro); }
.mini-card:hover .mini-title { color: var(--accent); }
.mini-meta { font-size: 9.5px; letter-spacing: 0.06em; color: var(--text-3); }

.feature { display: grid; grid-template-columns: 1.45fr 1fr; background: var(--surface); border: 1px solid var(--border-soft); border-radius: var(--r-sm); overflow: hidden; }
.feature-media { min-height: 480px; }
.feature-media img { transform: scale(1.001) translate(calc(var(--px, 0) * -6px), calc(var(--py, 0) * -6px)); }
.feature:hover .feature-media img { transform: scale(1.045) translate(calc(var(--px, 0) * -8px), calc(var(--py, 0) * -8px)); }
.feature-stamp { position: absolute; top: 22px; left: 24px; z-index: 2; font-size: 9px; font-weight: 600; letter-spacing: 0.2em; color: #f6f3ed; text-shadow: 0 1px 10px rgba(0,0,0,.5); }
.feature-body { padding: clamp(30px, 3.6vw, 58px); display: flex; flex-direction: column; align-items: flex-start; }
.feature-body h2 { font-size: clamp(36px, 3.8vw, 58px); line-height: 1.02; margin: 20px 0 6px; }
.feature-sub { font-size: 19px; color: var(--text-2); }
.feature-body .hairline { width: 100%; margin: 26px 0; }
.feature-desc { font-size: 13px; line-height: 1.9; color: var(--text-2); }
.feature-meta { display: flex; align-items: center; gap: 8px; margin-top: auto; padding-top: 30px; font-size: 9.5px; letter-spacing: 0.12em; color: var(--text-3); }
.feature-btn { margin-top: 22px; }

.dash-bottom { display: grid; grid-template-columns: 1.45fr 1fr; gap: clamp(30px, 5vw, 80px); margin: 78px 0 10px; }
.timeline { border-top: 1px solid var(--border-soft); }
.tl-item { display: flex; align-items: center; gap: 16px; padding: 16px 4px; border-bottom: 1px solid var(--border-soft); cursor: pointer; transition: padding var(--t-hover) var(--ease), background var(--t-hover); }
.tl-item:hover { padding-left: 12px; background: var(--accent-soft); }
.tl-icon { width: 30px; height: 30px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border: 1px solid var(--border-soft); border-radius: 50%; color: var(--accent); }
.tl-text { display: flex; flex-direction: column; }
.tl-text strong { font-size: 12.5px; font-weight: 500; }
.tl-text small { font-size: 10px; color: var(--text-3); margin-top: 2px; }
.tl-arrow { margin-left: auto; color: var(--text-3); transition: transform var(--t-hover), color var(--t-hover); }
.tl-item:hover .tl-arrow { color: var(--accent); transform: translate(3px, -3px); }
.quick-list { border-top: 1px solid var(--border-soft); }
.quick-item { display: flex; align-items: center; gap: 16px; width: 100%; padding: 17px 4px; border-bottom: 1px solid var(--border-soft); text-align: left; color: var(--accent); transition: padding var(--t-hover) var(--ease), background var(--t-hover); }
.quick-item:hover { padding-left: 12px; background: var(--accent-soft); }
.quick-item > span { display: flex; flex-direction: column; color: var(--text); }
.quick-item strong { font-size: 13px; font-weight: 500; }
.quick-item small { font-size: 10.5px; color: var(--text-3); margin-top: 2px; }
.quick-arrow { margin-left: auto; color: var(--text-3); transition: transform var(--t-hover), color var(--t-hover); }
.quick-item:hover .quick-arrow { color: var(--accent); transform: translate(3px, -3px); }

@media (max-width: 1180px) {
  .recent-grid { grid-template-columns: repeat(3, 1fr); }
  .feature { grid-template-columns: 1.2fr 1fr; }
}
@media (max-width: 900px) {
  .dash-hero, .feature, .dash-bottom { grid-template-columns: 1fr; }
  .hero-main h1 { font-size: clamp(32px, 8.2vw, 54px); }
  .feature-media { min-height: 340px; }
  .feature-meta { padding-top: 20px; }
  .stats { grid-template-columns: repeat(2, 1fr); }
  .stat:nth-child(3) { border-left: 0; padding-left: 0; }
  .stat:nth-child(3), .stat:nth-child(4) { border-top: 1px solid var(--border-soft); }
}
@media (max-width: 900px) {
  .exh-portal { min-height: 220px; padding: 26px; }
  .portal-media { width: 62%; opacity: .7; }
  .portal-outline { font-size: 110px; }
}
@media (max-width: 560px) {
  .exh-portal { min-height: 208px; }
  .portal-copy h2 { font-size: 34px; }
  .portal-count { display: none; }
  .dash { padding-top: 28px; }
  .recent-grid { grid-template-columns: repeat(2, 1fr); gap: 12px; }
  .dash-section, .dash-bottom { margin: 52px 0; }
  .feature-body { padding: 26px; }
  .stat { padding: 22px 14px 22px 0; }
  .stat + .stat { padding-left: 14px; }
  .stat-value { font-size: 42px; }
}
</style>
