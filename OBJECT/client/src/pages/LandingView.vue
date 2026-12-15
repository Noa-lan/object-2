<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ArrowUpRight, ArrowRight, ChevronDown, Sun, Moon, Sparkles, Archive, Layers, Images, Clock3, Plus } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import { useAuthStore } from '@/stores/auth'
import AuthPanel from '@/components/AuthPanel.vue'
import { createPixelScene } from '@/composables/usePixelRain'

const store = useArchiveStore()
const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const heroRef = ref(null)
const canvasRef = ref(null)
const umbrellaOpen = ref(false)
const caught = ref(0)
const pops = ref([])
const leaving = ref(false)
const leavingText = ref('正在打开你的档案…')
const authNudge = ref(false)
let scene = null
let popId = 0

const NAMES = ['《花样年华》', '一张黑胶', '京都的秋天', '威尼斯，冬天', '下午四点的光', '一本旧书', '第 12 号色块', '傍晚的海', '《不安之书》', '一场没计划好的旅行', '白墙与晨光', '深夜的唱片']
const LINE_1 = '喜欢的东西，'.split('')
const LINE_2 = '都收进来。'.split('')

const stats = computed(() => [
  { n: store.stats.objects, label: '件收藏', en: 'OBJECTS' },
  { n: store.stats.collections, label: '个清单', en: 'COLLECTIONS' },
  { n: store.stats.exhibitions, label: '场展览', en: 'EXHIBITIONS' },
  { n: store.stats.memories, label: '段记忆', en: 'MEMORIES' }
])

const features = [
  { no: '01', cn: '收进来', en: 'COLLECT', icon: Archive, text: '电影、书、唱片、游戏、一座城市、某个下午。想到就放进来，不用先想好放哪儿。', to: '/app/archive', cover: '/images/o01-cinema.jpg' },
  { no: '02', cn: '整理好', en: 'ORGANISE', icon: Layers, text: '按主题做成清单，拖动排序，让一堆零散的喜欢，慢慢长成有顺序的东西。', to: '/app/collections', cover: '/images/c01-editorial.jpg' },
  { no: '03', cn: '记下来', en: 'REMEMBER', icon: Clock3, text: '给每件东西写一句当时的心情。很久以后再翻到，还记得自己为什么留下它。', to: '/app/memories', cover: '/images/o20-lake.jpg' },
  { no: '04', cn: '展出去', en: 'EXHIBIT', icon: Images, text: '挑几件，排好顺序，配上标题和封面，就成了一间可以分享给别人的小展厅。', to: '/app/exhibitions', cover: '/images/e01-museum.jpg' }
]

const preview = computed(() => store.objects.slice(0, 8))

function scrollTo(id) {
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function onHeroMove(e) {
  if (!scene) return
  const r = heroRef.value?.getBoundingClientRect()
  if (!r) return
  scene.setWind((e.clientX - r.left - r.width / 2) / r.width * 3.4)
  const inner = heroRef.value.querySelector('.hero-inner')
  if (inner) {
    const dx = (e.clientX - r.left - r.width / 2) / r.width
    const dy = (e.clientY - r.top - r.height / 2) / r.height
    inner.style.setProperty('--px', `${dx * 9}px`)
    inner.style.setProperty('--py', `${dy * 6}px`)
  }
}

function onHeroClick(e) {
  const r = canvasRef.value?.getBoundingClientRect()
  if (!r || !scene) return
  scene.spawnRipple(e.clientX - r.left, e.clientY - r.top)
}

function magnetic(e) {
  const el = e.currentTarget
  const r = el.getBoundingClientRect()
  el.style.setProperty('--mx', `${(e.clientX - r.left - r.width / 2) * 0.14}px`)
  el.style.setProperty('--my', `${(e.clientY - r.top - r.height / 2) * 0.2}px`)
}
function unmagnetic(e) {
  e.currentTarget.style.setProperty('--mx', '0px')
  e.currentTarget.style.setProperty('--my', '0px')
}

function addPop() {
  const id = ++popId
  const text = NAMES[Math.floor(Math.random() * NAMES.length)]
  pops.value.push({ id, text, x: -60 + Math.random() * 120 })
  window.setTimeout(() => { pops.value = pops.value.filter(p => p.id !== id) }, 1900)
}

function onCatch() {
  caught.value++
  if (caught.value % 2 === 1) addPop()
}

function toggleUmbrella() {
  umbrellaOpen.value = !umbrellaOpen.value
  const r = canvasRef.value?.getBoundingClientRect()
  if (r && scene) {
    scene.spawnRipple(r.width / 2, r.height - 82 - 6)
    scene.setWind(umbrellaOpen.value ? 2.2 : -1.4)
  }
  if (umbrellaOpen.value) {
    for (let i = 0; i < 3; i++) window.setTimeout(addPop, i * 170)
  }
}

function enterApp(path) {
  if (leaving.value) return
  // 私人档案要由后端会话放行：没登录就把人带回首页的注册/登录框
  if (!auth.user) { nudgeAuth(); return }
  leaving.value = true
  leavingText.value = path.includes('exhibition') ? '正在布展…' : '正在打开你的档案…'
  window.setTimeout(() => router.push(path), 560)
  window.setTimeout(() => { leaving.value = false }, 1150)
}

/** 未登录时：滚回首屏、让注册框闪一下并聚焦邮箱输入 */
function nudgeAuth() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
  authNudge.value = false
  requestAnimationFrame(() => { authNudge.value = true })
  window.setTimeout(() => { authNudge.value = false }, 1200)
  window.setTimeout(() => document.querySelector('.hero-auth .ap-inp input')?.focus(), 420)
}

async function logout() { await auth.logout() }

/** 守卫把未登录的人打回首页时带着 ?redirect=，登录/验证成功后接着去原目的地 */
watch(() => auth.user, (u) => {
  const target = String(route.query.redirect || '')
  if (u && target.startsWith('/app')) enterApp(target)
})

let counterRan = false
function onScroll() {
  const el = document.getElementById('inside')
  if (!el || counterRan) return
  if (el.getBoundingClientRect().top < window.innerHeight * 0.8) {
    counterRan = true
    document.querySelectorAll('.count-num').forEach(node => {
      const target = Number(node.dataset.count || 0)
      const start = performance.now()
      const tick = (now) => {
        const p = Math.min(1, (now - start) / 900)
        node.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3)))).padStart(2, '0')
        if (p < 1) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
  }
}

onMounted(() => {
  scene = createPixelScene(canvasRef.value, { isOpen: () => umbrellaOpen.value, onCatch })
  window.addEventListener('scroll', onScroll, { passive: true })
  window.setTimeout(onScroll, 300)
})
onBeforeUnmount(() => {
  if (scene) scene.destroy()
  window.removeEventListener('scroll', onScroll)
})
</script>

<template>
  <div class="lp">
    <!-- ================= HERO ================= -->
    <section ref="heroRef" class="lp-hero" @pointermove="onHeroMove" @click="onHeroClick">
      <canvas ref="canvasRef" class="lp-canvas"></canvas>

      <header class="lp-nav" @click.stop>
        <div class="brand">
          <span class="brand-mark"><i></i><i></i><i></i><i></i></span>
          <span class="brand-name">OBJECT<span class="brand-dot">.</span></span>
          <span class="brand-sub">个人档案馆</span>
        </div>
        <nav class="nav-links">
          <button @click="scrollTo('about')">是什么</button>
          <button @click="scrollTo('play')">怎么玩</button>
          <button @click="scrollTo('inside')">里面有什么</button>
        </nav>
        <div class="nav-right">
          <button class="theme-mini" :title="store.theme === 'day' ? '切换夜间' : '切换日间'" @click="store.toggleTheme()">
            <Moon v-if="store.theme === 'day'" :size="15" :stroke-width="1.8" />
            <Sun v-else :size="15" :stroke-width="1.8" />
          </button>
          <button class="nav-enter" @click="enterApp('/app/dashboard')">{{ auth.user ? '进入档案' : '登录 / 注册' }} <ArrowUpRight :size="14" :stroke-width="2" /></button>
        </div>
      </header>

      <div class="hero-inner">
        <div class="hero-tag"><span class="blink-dot"></span> A PERSONAL ARCHIVE <span class="sep">/</span> 个人数字档案馆</div>

        <h1 class="hero-title">
          <span class="title-line">
            <span v-for="(c, i) in LINE_1" :key="'a' + i" class="char" :style="{ animationDelay: 180 + i * 55 + 'ms' }">{{ c }}</span>
          </span>
          <span class="title-line">
            <span v-for="(c, i) in LINE_2" :key="'b' + i" class="char accent-char" :style="{ animationDelay: 520 + i * 55 + 'ms' }">{{ c }}</span>
            <span class="title-en">YOUR WORLD,<br />ARCHIVED.</span>
          </span>
        </h1>

        <!-- 注册框：没有外框，只有邮箱 + 密码；身份只由后端会话决定 -->
        <div class="hero-auth" v-if="!auth.user" :class="{ nudge: authNudge }" @click.stop>
          <AuthPanel variant="plain" initial-mode="register" />
        </div>
        <div class="hero-welcome" v-else @click.stop>
          <span class="blink-dot"></span>
          <span>已登录 <b>{{ auth.displayName }}</b> <i>·</i> {{ auth.email }}</span>
          <button class="hero-go" @click="enterApp('/app/dashboard')">打开我的档案 <ArrowUpRight :size="13" :stroke-width="2" /></button>
          <button class="hero-out" @click="logout">退出</button>
        </div>

        <div class="hero-actions">
          <button class="btn-main magnetic" @mousemove="magnetic" @mouseleave="unmagnetic" @click.stop="enterApp('/app/dashboard')">
            <span>{{ auth.user ? '打开我的档案' : '注册并开始收藏' }}</span><ArrowRight :size="17" :stroke-width="2.2" />
          </button>
          <button class="btn-line magnetic" @mousemove="magnetic" @mouseleave="unmagnetic" @click.stop="scrollTo('play')">
            先看看怎么玩 <ChevronDown :size="15" :stroke-width="2" />
          </button>
        </div>

        <button class="catch-pill" :class="{ open: umbrellaOpen }" @click.stop="toggleUmbrella">
          <span class="pill-icon"></span>
          <span class="pill-text">{{ umbrellaOpen ? '伞已撑开' : '伞还没撑开' }} <span class="sep">·</span> 已接住 <b>{{ caught }}</b> 件掉落的喜欢</span>
          <span class="pill-cta">{{ umbrellaOpen ? 'CLICK TO CLOSE' : 'CLICK TO OPEN IT' }}</span>
        </button>
      </div>

      <div class="scroll-hint"><span>SCROLL</span><span class="hint-line"></span><ChevronDown :size="13" :stroke-width="2" /></div>

      <!-- pixel character holding an umbrella -->
      <div class="pixel-guy" :class="{ open: umbrellaOpen }" aria-hidden="true">
        <svg viewBox="0 0 26 30" width="52" height="60" shape-rendering="crispEdges">
          <g class="umb-open" fill="var(--lp-dot)">
            <rect x="11" y="1" width="4" height="3" fill="var(--lp-warm)" />
            <rect x="7" y="3" width="12" height="2" />
            <rect x="4" y="5" width="18" height="2" />
            <rect x="2" y="7" width="22" height="2" />
            <rect x="2" y="9" width="4" height="2" /><rect x="20" y="9" width="4" height="2" />
            <rect x="12" y="9" width="2" height="9" />
            <rect x="12" y="18" width="2" height="2" />
          </g>
          <g class="umb-closed" fill="var(--lp-dot)">
            <rect x="12" y="3" width="2" height="3" fill="var(--lp-warm)" />
            <rect x="12" y="6" width="2" height="13" />
            <rect x="11" y="19" width="4" height="2" />
          </g>
          <g fill="var(--lp-ink)">
            <rect x="10" y="16" width="5" height="5" />
            <rect x="9" y="21" width="7" height="6" />
            <rect x="9" y="27" width="2" height="3" /><rect x="14" y="27" width="2" height="3" />
            <rect x="7" y="22" width="2" height="4" />
          </g>
        </svg>
        <span v-for="p in pops" :key="p.id" class="pop-label" :style="{ '--pop-x': p.x + 'px' }">✦ {{ p.text }}</span>
      </div>
    </section>

    <!-- ================= MARQUEE ================= -->
    <div class="lp-marquee" aria-hidden="true">
      <div class="marquee-row">
        <div class="marquee-track">
          <span v-for="n in 4" :key="'m1' + n">收藏 <i>✳</i> 整理 <i>✳</i> 记住 <i>✳</i> 展出 <i>✳</i> COLLECT <i>✳</i> ORGANISE <i>✳</i> REMEMBER <i>✳</i> EXHIBIT <i>✳</i> </span>
        </div>
      </div>
      <div class="marquee-row reverse">
        <div class="marquee-track">
          <span v-for="n in 4" :key="'m2' + n">ONE PLACE FOR EVERYTHING YOU LOVE <i>·</i> 把喜欢的东西都收进来 <i>·</i> </span>
        </div>
      </div>
    </div>

    <!-- ================= 01 ABOUT ================= -->
    <section id="about" class="lp-section about">
      <div class="section-index reveal">01 <span>/</span> 这是什么</div>
      <div class="about-grid">
        <div class="about-copy reveal">
          <h2 class="section-title">一间只属于你的<br /><em>小小美术馆。</em></h2>
          <p>OBJECT. 是一个私人数字档案馆。它不催你打卡，也不替你打分——只是安安静静地，给那些你喜欢过的东西留一个位置。</p>
          <p>电影、书、唱片、照片、游戏、去过的地方，还有附着在它们上面的记忆。你可以整理、可以写点什么，也可以把它们布置成一场展览，请别人进来看看。</p>
          <button class="text-link" @click="enterApp('/app/dashboard')">看看我的档案 <ArrowUpRight :size="16" :stroke-width="1.8" /></button>
        </div>
        <div class="about-stack reveal" :data-reveal-delay="120">
          <button v-for="(o, i) in ['/images/o03-book.jpg', '/images/o17-paris.jpg', '/images/o06-vinyl.jpg']" :key="o"
                  class="stack-card" :style="{ '--i': i }" @click="enterApp('/app/archive')">
            <img :src="o" alt="档案预览" loading="lazy" />
            <span class="stack-no">NO. 0{{ i + 1 }}</span>
          </button>
          <span class="stack-note">点击任何一张，进去逛逛 ↗</span>
        </div>
      </div>
    </section>

    <!-- ================= 02 PLAY ================= -->
    <section id="play" class="lp-section play">
      <div class="section-index reveal">02 <span>/</span> 怎么玩</div>
      <div class="play-head reveal">
        <h2 class="section-title">四步，<em>把生活收进去。</em></h2>
        <p>不用一次做完。想到的时候回来放一件，也就够了。</p>
      </div>
      <div class="play-grid">
        <button v-for="(f, i) in features" :key="f.no" class="play-card reveal" :data-reveal-delay="i * 90" @click="enterApp(f.to)">
          <span class="play-no">{{ f.no }}</span>
          <span class="play-icon"><component :is="f.icon" :size="22" :stroke-width="1.5" /></span>
          <span class="play-image"><img :src="f.cover" alt="" loading="lazy" /></span>
          <span class="play-cn">{{ f.cn }}</span>
          <span class="play-en">{{ f.en }}</span>
          <span class="play-text">{{ f.text }}</span>
          <span class="play-go">去试试 <ArrowUpRight :size="13" :stroke-width="2" /></span>
        </button>
      </div>
    </section>

    <!-- ================= 03 INSIDE ================= -->
    <section id="inside" class="lp-section inside">
      <div class="section-index reveal">03 <span>/</span> 里面有什么</div>
      <div class="inside-head reveal">
        <h2 class="section-title">已经收好 <em>{{ store.stats.objects }}</em> 件了。</h2>
        <p>这不是假数据，是这份档案里真实躺着的东西。点一张，看看它的故事。</p>
      </div>
      <div class="preview-row reveal">
        <button v-for="(o, i) in preview" :key="o.id" class="preview-item" :data-reveal-delay="i * 55" @click="enterApp(`/app/objects/${o.id}`)">
          <span class="preview-media"><img :src="o.cover" :alt="o.title" loading="lazy" /></span>
          <span class="preview-name">{{ o.title }}</span>
          <span class="preview-type">{{ o.type }}</span>
        </button>
      </div>
      <div class="inside-stats reveal">
        <div v-for="s in stats" :key="s.en" class="inside-stat">
          <span class="count-num" :data-count="s.n">00</span>
          <span class="stat-cn">{{ s.label }}</span>
          <span class="stat-en">{{ s.en }}</span>
        </div>
      </div>
    </section>

    <!-- ================= CTA ================= -->
    <section class="lp-cta">
      <div class="cta-dots" aria-hidden="true"></div>
      <div class="cta-inner reveal">
        <span class="cta-eyebrow"><Sparkles :size="13" /> READY WHEN YOU ARE</span>
        <h2>现在，把第一件东西<br />放进来吧。</h2>
        <p>不用想好分类，也不用写得多好。喜欢，就是理由。</p>
        <button class="btn-main big magnetic" @mousemove="magnetic" @mouseleave="unmagnetic" @click="enterApp('/app/dashboard')">
          <Plus :size="18" :stroke-width="2.2" /><span>打开我的档案</span><ArrowRight :size="18" :stroke-width="2.2" />
        </button>
        <span class="cta-foot">或者先 <button @click="enterApp('/app/archive')">随便逛逛档案</button></span>
      </div>
    </section>

    <footer class="lp-footer">
      <span class="foot-brand">OBJECT<span>.</span></span>
      <span>把喜欢的东西，都收进来。 <i>·</i> YOUR WORLD, ARCHIVED.</span>
      <span class="foot-right">FRONTEND PROTOTYPE <i>·</i> 2026</span>
    </footer>

    <!-- pixel wipe transition -->
    <transition name="wipe">
      <div v-if="leaving" class="lp-wipe">
        <div class="wipe-inner"><span class="wipe-mark"></span><p>{{ leavingText }}</p></div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.lp { background: var(--lp-bg); color: var(--lp-ink); overflow: hidden; }

/* ---------------- HERO ---------------- */
.lp-hero {
  position: relative;
  min-height: 100vh;
  display: flex; align-items: center; justify-content: center;
  background: var(--lp-bg);
  overflow: hidden;
  isolation: isolate;
}
.lp-canvas { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 0; pointer-events: none; }
.lp-nav {
  position: absolute; top: 0; left: 0; right: 0; z-index: 30;
  height: 74px; padding: 0 clamp(22px, 4vw, 62px);
  display: flex; align-items: center; justify-content: space-between; gap: 24px;
  background: var(--lp-dot); color: #fff;
}
.brand { display: flex; align-items: center; gap: 10px; }
.brand-mark { width: 17px; height: 17px; display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; gap: 2px; }
.brand-mark i { background: #fff; display: block; }
.brand-mark i:nth-child(2) { opacity: .45; }
.brand-mark i:nth-child(3) { opacity: .65; }
.brand-name { font-family: var(--font-cn); font-size: 17px; font-weight: 800; letter-spacing: -0.04em; }
.brand-dot { color: rgba(255,255,255,.6); }
.brand-sub { font-size: 10px; letter-spacing: .16em; color: rgba(255,255,255,.72); border-left: 1px solid rgba(255,255,255,.35); padding-left: 12px; margin-left: 4px; }
.nav-links { display: flex; align-items: center; gap: 34px; margin-left: auto; margin-right: 18px; }
.nav-links button { font-size: 12.5px; font-weight: 500; color: rgba(255,255,255,.82); position: relative; padding: 6px 0; transition: color 220ms var(--ease); }
.nav-links button::after { content: ''; position: absolute; left: 0; bottom: 2px; height: 2px; width: 100%; background: #fff; transform: scaleX(0); transform-origin: left; transition: transform 260ms var(--ease-out); }
.nav-links button:hover { color: #fff; }
.nav-links button:hover::after { transform: scaleX(1); }
.nav-right { display: flex; align-items: center; gap: 12px; }
.theme-mini { width: 34px; height: 34px; display: grid; place-items: center; border: 1px solid rgba(255,255,255,.5); border-radius: 50%; color: #fff; transition: all 220ms var(--ease); }
.theme-mini:hover { border-color: #fff; transform: rotate(-18deg); }
.nav-enter {
  display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 16px;
  background: #fff; color: var(--lp-dot); border-radius: 100px;
  font-size: 12px; font-weight: 700; letter-spacing: .02em;
  transition: transform 260ms var(--ease-out), box-shadow 260ms var(--ease);
}
.nav-enter:hover { transform: translateY(-2px); box-shadow: 0 8px 22px rgba(0,0,0,.18); }
.nav-enter svg { transition: transform 260ms var(--ease-out); }
.nav-enter:hover svg { transform: translate(2px, -2px); }

.hero-inner {
  position: relative; z-index: 10; text-align: center;
  padding: 90px 20px 132px;
  transform: translate3d(var(--px, 0), var(--py, 0), 0);
  transition: transform 420ms var(--ease-out);
}
.hero-tag {
  display: inline-flex; align-items: center; gap: 9px;
  font-size: 10px; font-weight: 600; letter-spacing: .2em; color: var(--lp-ink-2);
  margin-bottom: 34px;
  opacity: 0; animation: fadeUp 700ms var(--ease-out) 80ms forwards;
}
.blink-dot { width: 7px; height: 7px; background: var(--lp-dot); animation: blink 1.5s steps(2) infinite; }
.sep { color: var(--lp-dot); margin: 0 3px; }
.hero-title {
  font-family: var(--font-cn);
  font-size: clamp(48px, 7.4vw, 104px);
  font-weight: 800; letter-spacing: -0.055em; line-height: 1.12;
  margin: 0 0 30px;
}
.title-line { display: block; white-space: nowrap; }
.title-line:nth-child(2) { position: relative; }
.char { display: inline-block; opacity: 0; animation: charIn 720ms var(--ease-out) forwards; }
.accent-char { color: var(--lp-dot); }
.title-en {
  display: inline-block; vertical-align: middle; margin-left: 26px;
  font-family: var(--font-outline); font-size: clamp(15px, 1.5vw, 20px); font-weight: 400;
  letter-spacing: .06em; line-height: 1.4; color: var(--lp-dot);
  text-align: left; opacity: 0; animation: fadeUp 700ms var(--ease-out) 1100ms forwards;
}
.hero-auth {
  width: min(100%, 320px); margin: 0 auto;
  opacity: 0; animation: fadeUp 700ms var(--ease-out) 880ms forwards;
  transition: transform 320ms var(--ease-out);
}
.hero-auth.nudge { animation: authNudge 620ms var(--ease-out); }
@keyframes authNudge {
  0% { transform: translateY(0); }
  30% { transform: translateY(-7px) scale(1.012); }
  60% { transform: translateY(2px); }
  100% { transform: none; }
}
.hero-welcome {
  display: inline-flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: center;
  padding: 11px 16px; border: 1px solid var(--lp-line); background: var(--lp-bg);
  font-size: 12px; color: var(--lp-ink-2);
  opacity: 0; animation: fadeUp 700ms var(--ease-out) 880ms forwards;
}
.hero-welcome b { color: var(--lp-ink); font-weight: 700; }
.hero-welcome i { color: var(--lp-dot); font-style: normal; margin: 0 2px; }
.hero-go { display: inline-flex; align-items: center; gap: 5px; color: var(--lp-dot); font-weight: 700; white-space: nowrap; flex-shrink: 0; }
.hero-out { color: var(--lp-ink-2); border-left: 1px solid var(--lp-line); padding-left: 12px; white-space: nowrap; flex-shrink: 0; }
.hero-out:hover { color: var(--lp-dot); }
.hero-actions { display: flex; align-items: center; justify-content: center; gap: 12px; margin-top: 28px; opacity: 0; animation: fadeUp 700ms var(--ease-out) 1020ms forwards; }
.btn-main {
  --mx: 0px; --my: 0px;
  display: inline-flex; align-items: center; gap: 12px; height: 48px; padding: 0 26px;
  background: var(--lp-ink); color: var(--lp-bg); border-radius: 100px;
  font-size: 14px; font-weight: 700;
  transform: translate3d(var(--mx), var(--my), 0);
  transition: transform 280ms var(--ease-out), box-shadow 280ms var(--ease), background 280ms;
}
.btn-main:hover { box-shadow: 0 12px 30px var(--lp-dot-soft); background: var(--lp-dot); }
.btn-main:active { transform: translate3d(var(--mx), var(--my), 0) scale(.97); }
.btn-main svg { transition: transform 280ms var(--ease-out); }
.btn-main:hover svg { transform: translateX(4px); }
.btn-line {
  --mx: 0px; --my: 0px;
  display: inline-flex; align-items: center; gap: 9px; height: 48px; padding: 0 22px;
  border: 1px solid var(--lp-line); border-radius: 100px;
  font-size: 13.5px; font-weight: 600; color: var(--lp-ink);
  transform: translate3d(var(--mx), var(--my), 0);
  transition: transform 280ms var(--ease-out), border-color 280ms, background 280ms;
}
.btn-line:hover { border-color: var(--lp-dot); background: var(--lp-dot-soft); }
.catch-pill {
  display: inline-flex; align-items: center; gap: 10px;
  height: 36px; padding: 0 14px; margin-top: 30px;
  border: 1px solid var(--lp-line); border-radius: 100px; background: var(--lp-bg);
  font-size: 11.5px; color: var(--lp-ink-2);
  box-shadow: 0 4px 18px rgba(20, 30, 80, .05);
  opacity: 0; animation: fadeUp 700ms var(--ease-out) 1200ms forwards;
  transition: border-color 260ms, box-shadow 260ms, transform 260ms var(--ease-out);
}
.catch-pill:hover { border-color: var(--lp-dot); box-shadow: 0 8px 26px var(--lp-dot-soft); transform: translateY(-2px); }
.catch-pill.open { border-color: var(--lp-dot); }
.pill-icon { width: 9px; height: 9px; background: var(--lp-dot); flex-shrink: 0; animation: blink 1.4s steps(2) infinite; }
.pill-text b { color: var(--lp-dot); font-variant-numeric: tabular-nums; font-size: 13px; }
.pill-cta { font-size: 9px; font-weight: 700; letter-spacing: .12em; color: var(--lp-dot); border-left: 1px solid var(--lp-line); padding-left: 11px; }
.scroll-hint {
  position: absolute; left: clamp(22px, 4vw, 62px); bottom: 128px; z-index: 12;
  display: flex; align-items: center; gap: 10px;
  font-size: 9px; font-weight: 600; letter-spacing: .2em; color: var(--lp-ink-2);
  opacity: 0; animation: fadeUp 700ms var(--ease-out) 1500ms forwards;
}
.hint-line { width: 34px; height: 1px; background: var(--lp-line); }
.scroll-hint svg { animation: bob 1.8s var(--ease) infinite; }

.pixel-guy { position: absolute; z-index: 12; left: 50%; bottom: 62px; transform: translateX(-50%); }
.pixel-guy svg { overflow: visible; }
.umb-open { opacity: 0; transform: scaleY(.2) translateY(8px); transform-origin: 50% 100%; transition: opacity 260ms, transform 340ms var(--ease-out); }
.umb-closed { opacity: 1; transition: opacity 220ms; }
.pixel-guy.open .umb-open { opacity: 1; transform: none; }
.pixel-guy.open .umb-closed { opacity: 0; }
.pixel-guy.open svg { animation: happy 520ms var(--ease-out); }
.pop-label {
  position: absolute; left: 50%; bottom: 72px;
  transform: translateX(calc(-50% + var(--pop-x)));
  white-space: nowrap; padding: 6px 11px; border-radius: 100px;
  background: var(--lp-bg); border: 1px solid var(--lp-dot);
  color: var(--lp-dot); font-size: 11px; font-weight: 600;
  box-shadow: 0 6px 18px var(--lp-dot-soft);
  animation: popUp 1.9s var(--ease-out) forwards;
}

/* ---------------- MARQUEE ---------------- */
.lp-marquee { border-top: 1px solid var(--lp-line); border-bottom: 1px solid var(--lp-line); overflow: hidden; background: var(--lp-bg); }
.marquee-row { overflow: hidden; padding: 12px 0; }
.marquee-row.reverse { border-top: 1px solid var(--lp-line); background: var(--lp-dot); color: #fff; }
.marquee-track { display: flex; width: max-content; animation: slide 34s linear infinite; }
.marquee-row.reverse .marquee-track { animation: slideBack 42s linear infinite; }
.marquee-track span { white-space: nowrap; font-size: 13px; font-weight: 700; letter-spacing: .12em; padding-right: 14px; }
.marquee-track i { color: var(--lp-dot); font-style: normal; margin: 0 16px; }
.marquee-row.reverse .marquee-track span { font-size: 11px; letter-spacing: .22em; }
.marquee-row.reverse .marquee-track i { color: rgba(255,255,255,.65); }

/* ---------------- SECTIONS ---------------- */
.lp-section { padding: clamp(76px, 9vw, 132px) clamp(22px, 6vw, 100px); max-width: 1440px; margin: 0 auto; }
.section-index { font-size: 10px; font-weight: 700; letter-spacing: .22em; color: var(--lp-dot); margin-bottom: 42px; }
.section-index span { color: var(--lp-ink-2); margin: 0 8px; }
.section-title {
  font-family: var(--font-cn); font-size: clamp(32px, 4.6vw, 62px);
  font-weight: 800; letter-spacing: -0.045em; line-height: 1.25; margin: 0 0 26px;
}
.section-title em { font-style: normal; color: var(--lp-dot); }
.about-grid { display: grid; grid-template-columns: 1fr 1fr; gap: clamp(40px, 7vw, 110px); align-items: center; }
.about-copy p { font-size: 14px; line-height: 2.05; color: var(--lp-ink-2); max-width: 520px; margin-bottom: 18px; }
.text-link {
  display: inline-flex; align-items: center; gap: 10px; margin-top: 18px;
  font-size: 13px; font-weight: 700; color: var(--lp-ink);
  border-bottom: 2px solid var(--lp-dot); padding-bottom: 5px;
  transition: gap 260ms var(--ease-out), color 260ms;
}
.text-link:hover { gap: 16px; color: var(--lp-dot); }
.about-stack { position: relative; height: 400px; }
.stack-card {
  position: absolute; width: 210px; height: 278px; overflow: hidden;
  border: 6px solid var(--lp-bg); box-shadow: 0 16px 42px rgba(20, 30, 80, .14);
  top: calc(24px + var(--i) * 26px); left: calc(18px + var(--i) * 118px);
  transform: rotate(calc((var(--i) - 1) * 5deg));
  transition: transform 420ms var(--ease-out), box-shadow 420ms var(--ease), z-index 0s;
  z-index: calc(var(--i) + 1);
}
.stack-card img { width: 100%; height: 100%; object-fit: cover; transition: transform 600ms var(--ease-out); }
.stack-card:hover { transform: rotate(0deg) translateY(-14px) scale(1.04); z-index: 10; box-shadow: 0 26px 60px rgba(20, 30, 80, .24); }
.stack-card:hover img { transform: scale(1.07); }
.stack-no { position: absolute; left: 10px; bottom: 8px; font-size: 9px; font-weight: 700; letter-spacing: .16em; color: #fff; text-shadow: 0 1px 6px rgba(0,0,0,.6); }
.stack-note { position: absolute; right: 6px; bottom: 0; font-size: 11px; color: var(--lp-ink-2); }

.play-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 30px; flex-wrap: wrap; margin-bottom: 46px; }
.play-head .section-title { margin: 0; }
.play-head p { font-size: 13px; color: var(--lp-ink-2); max-width: 290px; line-height: 1.9; }
.play-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.play-card {
  position: relative; text-align: left; padding: 22px 22px 24px; min-height: 310px;
  border: 1px solid var(--lp-line); background: var(--lp-bg);
  display: flex; flex-direction: column;
  transition: transform 380ms var(--ease-out), box-shadow 380ms var(--ease), border-color 380ms;
}
.play-card:hover { transform: translateY(-10px); border-color: var(--lp-dot); box-shadow: 0 22px 50px rgba(20, 30, 80, .12); }
.play-no { font-size: 11px; font-weight: 700; letter-spacing: .18em; color: var(--lp-dot); }
.play-icon { margin: 18px 0 14px; color: var(--lp-ink); }
.play-image { height: 92px; overflow: hidden; margin-bottom: 18px; background: var(--lp-line); }
.play-image img { width: 100%; height: 100%; object-fit: cover; filter: grayscale(.55); transition: transform 600ms var(--ease-out), filter 400ms; }
.play-card:hover .play-image img { transform: scale(1.12); filter: grayscale(0); }
.play-cn { font-family: var(--font-cn); font-size: 22px; font-weight: 800; letter-spacing: -.03em; }
.play-en { font-size: 9px; font-weight: 700; letter-spacing: .2em; color: var(--lp-dot); margin: 3px 0 12px; }
.play-text { font-size: 12px; line-height: 1.85; color: var(--lp-ink-2); }
.play-go { display: inline-flex; align-items: center; gap: 6px; margin-top: auto; padding-top: 18px; font-size: 11px; font-weight: 700; color: var(--lp-dot); opacity: 0; transform: translateY(6px); transition: opacity 300ms, transform 300ms var(--ease-out); }
.play-card:hover .play-go { opacity: 1; transform: none; }

.inside-head { margin-bottom: 46px; }
.inside-head p { font-size: 13px; color: var(--lp-ink-2); line-height: 1.9; }
.preview-row { display: grid; grid-template-columns: repeat(8, 1fr); gap: 12px; }
.preview-item { text-align: left; display: flex; flex-direction: column; gap: 7px; }
.preview-media { display: block; aspect-ratio: 3 / 4; overflow: hidden; background: var(--lp-line); }
.preview-media img { width: 100%; height: 100%; object-fit: cover; filter: grayscale(.5); transition: transform 550ms var(--ease-out), filter 400ms; }
.preview-item:hover .preview-media img { transform: scale(1.1); filter: grayscale(0); }
.preview-name { font-size: 11.5px; font-weight: 600; line-height: 1.4; }
.preview-type { font-size: 9px; letter-spacing: .12em; color: var(--lp-dot); }
.inside-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-top: 74px; border-top: 1px solid var(--lp-line); padding-top: 36px; }
.inside-stat { display: flex; flex-direction: column; gap: 2px; }
.count-num { font-family: var(--font-cn); font-size: clamp(38px, 5vw, 68px); font-weight: 800; letter-spacing: -.06em; line-height: 1; color: var(--lp-dot); font-variant-numeric: tabular-nums; }
.stat-cn { font-size: 12px; font-weight: 600; }
.stat-en { font-size: 9px; letter-spacing: .18em; color: var(--lp-ink-2); }

/* ---------------- CTA / FOOTER ---------------- */
.lp-cta { position: relative; border-top: 1px solid var(--lp-line); padding: clamp(90px, 11vw, 160px) 22px; text-align: center; overflow: hidden; }
.cta-dots {
  position: absolute; inset: 0; opacity: .5;
  background-image: radial-gradient(var(--lp-dot) 1.2px, transparent 1.2px);
  background-size: 14px 14px;
  mask-image: radial-gradient(ellipse 58% 70% at 50% 50%, transparent 42%, #000 100%);
}
.cta-inner { position: relative; }
.cta-eyebrow { display: inline-flex; align-items: center; gap: 8px; font-size: 10px; font-weight: 700; letter-spacing: .22em; color: var(--lp-dot); }
.lp-cta h2 { font-family: var(--font-brush); font-size: clamp(32px, 5vw, 66px); font-weight: 400; letter-spacing: .01em; line-height: 1.35; margin: 22px 0 18px; }
.lp-cta p { font-size: 13.5px; color: var(--lp-ink-2); margin-bottom: 34px; }
.btn-main.big { height: 56px; padding: 0 30px; font-size: 15px; }
.cta-foot { display: block; margin-top: 24px; font-size: 11px; color: var(--lp-ink-2); }
.cta-foot button { color: var(--lp-dot); font-weight: 700; border-bottom: 1px solid var(--lp-dot); padding-bottom: 1px; }
.lp-footer {
  display: flex; align-items: center; justify-content: space-between; gap: 20px; flex-wrap: wrap;
  padding: 26px clamp(22px, 6vw, 100px); border-top: 1px solid var(--lp-line);
  font-size: 10.5px; color: var(--lp-ink-2); letter-spacing: .04em;
}
.foot-brand { font-family: var(--font-cn); font-size: 16px; font-weight: 800; letter-spacing: -.04em; color: var(--lp-ink); }
.foot-brand span { color: var(--lp-dot); }
.lp-footer i { color: var(--lp-dot); font-style: normal; margin: 0 6px; }

/* ---------------- WIPE ---------------- */
.lp-wipe {
  position: fixed; inset: 0; z-index: 9000; background: var(--lp-dot);
  background-image: radial-gradient(rgba(255,255,255,.32) 1.4px, transparent 1.4px);
  background-size: 12px 12px;
  display: grid; place-items: center; color: #fff;
}
.wipe-inner { text-align: center; }
.wipe-mark { display: block; width: 22px; height: 22px; margin: 0 auto 20px; border: 5px solid #fff; animation: spin 900ms linear infinite; }
.wipe-inner p { font-size: 13px; font-weight: 700; letter-spacing: .14em; }
.wipe-enter-active { transition: transform 540ms cubic-bezier(.76,0,.24,1); }
.wipe-leave-active { transition: opacity 500ms var(--ease); }
.wipe-enter-from { transform: translateY(100%); }
.wipe-leave-to { opacity: 0; }

/* ---------------- KEYFRAMES ---------------- */
@keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
@keyframes charIn { from { opacity: 0; transform: translateY(70%) rotate(5deg); } to { opacity: 1; transform: none; } }
@keyframes blink { 50% { opacity: .25; } }
@keyframes bob { 50% { transform: translateY(4px); } }
@keyframes slide { to { transform: translateX(-50%); } }
@keyframes slideBack { from { transform: translateX(-50%); } to { transform: translateX(0); } }
@keyframes popUp { 0% { opacity: 0; transform: translate(calc(-50% + var(--pop-x)), 12px) scale(.85); } 22% { opacity: 1; transform: translate(calc(-50% + var(--pop-x)), 0) scale(1); } 75% { opacity: 1; } 100% { opacity: 0; transform: translate(calc(-50% + var(--pop-x)), -58px) scale(.95); } }
@keyframes happy { 40% { transform: translateY(-8px); } 70% { transform: translateY(2px); } }
@keyframes spin { to { transform: rotate(180deg); } }

/* ---------------- RESPONSIVE ---------------- */
@media (max-width: 1024px) {
  .nav-links { display: none; }
  .preview-row { grid-template-columns: repeat(4, 1fr); }
  .play-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 720px) {
  .brand-sub { display: none; }
  .lp-nav { height: 64px; }
  .hero-inner { padding: 84px 16px 150px; }
  .hero-title { font-size: clamp(40px, 11vw, 62px); }
  .title-en { display: none; }
  .hero-actions { flex-direction: column; }
  .hero-actions > * { width: 100%; justify-content: center; }
  .hero-auth { width: min(100%, 320px); }
  .catch-pill { font-size: 10.5px; }
  .pill-cta { display: none; }
  .scroll-hint { display: none; }
  .about-grid { grid-template-columns: 1fr; }
  .about-stack { height: 330px; transform: scale(.82); transform-origin: left top; }
  .play-grid { grid-template-columns: 1fr; }
  .play-card { min-height: 0; }
  .preview-row { grid-template-columns: repeat(2, 1fr); }
  .inside-stats { grid-template-columns: repeat(2, 1fr); row-gap: 30px; }
  .lp-footer { flex-direction: column; align-items: flex-start; }
}
@media (prefers-reduced-motion: reduce) {
  .char, .hero-tag, .hero-auth, .hero-welcome, .hero-actions, .catch-pill, .scroll-hint, .title-en { animation: none !important; opacity: 1 !important; }
  .marquee-track, .blink-dot, .pill-icon, .scroll-hint svg, .wipe-mark { animation: none !important; }
}
</style>
