<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  ShieldCheck, Check, EyeOff, Trash2, Flag, Users, MessageSquare,
  ScrollText, SlidersHorizontal, ArrowUpRight, ShieldAlert, Search, LockKeyhole
} from 'lucide-vue-next'
import { useSocialStore } from '@/stores/social'
import { useCommunityStore } from '@/stores/community'
import { useAuthStore } from '@/stores/auth'
import { screenContent, SENSITIVE_GROUPS } from '@/data/communitySeed'
import { fmtTime } from '@/composables/useCommunity'

const social = useSocialStore()
const community = useCommunityStore()
const auth = useAuthStore()
const router = useRouter()
const tab = ref('pending')
const testText = ref('')
const tabs = [
  { key: 'pending', label: '待审核', icon: ShieldAlert },
  { key: 'content', label: '全部内容', icon: ScrollText },
  { key: 'reports', label: '举报', icon: Flag },
  { key: 'members', label: '成员', icon: Users },
  { key: 'messages', label: '私信审核', icon: MessageSquare },
  { key: 'rules', label: '安全规则', icon: SlidersHorizontal },
  { key: 'log', label: '操作日志', icon: LockKeyhole }
]
const stats = computed(() => [
  { n: social.members.length + 1, label: '社区成员' },
  { n: community.stats.thoughts + community.stats.replies, label: '公开内容' },
  { n: social.pendingCount, label: '待处理', hot: true },
  { n: community.pendingReports.length, label: '举报' },
  { n: social.banned.length, label: '已停用' },
  { n: social.threads.reduce((n, t) => n + t.messages.length, 0), label: '私信' }
])
const testResult = computed(() => {
  if (!testText.value.trim()) return null
  return screenContent(testText.value)
})
const fmt = (iso) => fmtTime(iso) || '—'
onMounted(() => { if (social.isAdmin) community.loadAdmin() })
</script>

<template>
  <div class="ad-page">
    <header class="ad-head">
      <div>
        <span class="ad-eyebrow"><ShieldCheck :size="13" /> ADMIN CONSOLE <i>·</i> 仅白名单账号可见</span>
        <h1>管理社区<span class="ad-dot">.</span></h1>
        <p>这个界面只对管理员开放。角色由服务端 ADMIN_EMAILS 指定，网站里没有申请或切换角色的入口。</p>
      </div>
      <div class="ad-me">
        <span class="ad-me-badge"><ShieldCheck :size="15" /> 管理员</span>
        <strong>{{ auth.displayName || '管理员' }}</strong>
        <small>{{ auth.email }}</small>
      </div>
    </header>

    <div class="ad-stats">
      <div v-for="s in stats" :key="s.label" class="ad-stat" :class="{ hot: s.hot && s.n > 0 }">
        <b>{{ String(s.n).padStart(2, '0') }}</b><span>{{ s.label }}</span>
      </div>
    </div>

    <div class="ad-tabs">
      <button v-for="t in tabs" :key="t.key" :class="{ on: tab === t.key }" @click="tab = t.key">
        <component :is="t.icon" :size="14" />{{ t.label }}
        <i v-if="t.key === 'pending' && social.pendingCount">{{ social.pendingCount }}</i>
      </button>
    </div>

    <!-- 待审核 -->
    <section v-if="tab === 'pending'" class="ad-panel">
      <div class="ad-panel-head"><h2>待审核内容</h2><span>自动筛查命中的内容不会出现在公开列表，管理员可以放行或移除。</span></div>
      <div v-if="community.pendingItems.length" class="ad-list">
        <article v-for="c in community.pendingItems" :key="c.id" class="ad-item">
          <span class="ad-kind" :class="c.targetType">{{ c.kindLabel }}</span>
          <div class="ad-item-main">
            <div class="ad-item-meta"><strong>{{ c.displayName }}</strong><span>{{ fmt(c.createdAt) }}</span><span class="ad-reason">{{ c.label || c.reason || '等待人工复核' }}</span></div>
            <p>{{ c.content }}</p>
          </div>
          <div class="ad-item-actions">
            <button class="ok" @click="social.approveContent(c.targetType, c.id)"><Check :size="13" /> 通过</button>
            <button @click="social.hideContent(c.targetType, c.id)"><EyeOff :size="13" /> 隐藏</button>
            <button class="no" @click="social.removeContent(c.targetType, c.id)"><Trash2 :size="13" /> 移除</button>
          </div>
        </article>
      </div>
      <div v-else-if="!social.flaggedMessages.filter(m => m.status === 'pending').length && !community.pendingReports.length" class="ad-empty">目前没有待审核内容，社区很干净。</div>
      <div v-if="social.flaggedMessages.filter(m => m.status === 'pending').length" class="ad-sub">
        <h3>待审核私信</h3>
        <article v-for="f in social.flaggedMessages.filter(m => m.status === 'pending')" :key="f.id" class="ad-item">
          <span class="ad-kind dm">私信</span>
          <div class="ad-item-main"><div class="ad-item-meta"><strong>{{ social.member(f.memberId)?.displayName || '成员' }}</strong><span>{{ fmt(f.at) }}</span><span class="ad-reason">{{ f.label }}</span></div><p>{{ f.text }}</p></div>
          <div class="ad-item-actions">
            <button class="ok" @click="social.approveMessage(f.id)"><Check :size="13" /> 放行</button>
            <button class="no" @click="social.discardMessage(f.id)"><Trash2 :size="13" /> 拦截</button>
          </div>
        </article>
      </div>
      <div v-if="community.pendingReports.length" class="ad-sub">
        <h3>待处理举报</h3>
        <article v-for="rep in community.pendingReports" :key="rep.id" class="ad-item">
          <span class="ad-kind report">举报</span>
          <div class="ad-item-main"><div class="ad-item-meta"><strong>{{ rep.targetType === 'post' ? '想法' : '回应' }}</strong><span>{{ fmt(rep.createdAt) }}</span></div><p>{{ rep.reason || '（未填写理由）' }}</p></div>
          <div class="ad-item-actions">
            <button class="ok" @click="social.resolveReport(rep.id, 'reviewed')"><Check :size="13" /> 已处理</button>
            <button @click="social.resolveReport(rep.id, 'dismissed')">忽略</button>
          </div>
        </article>
      </div>
    </section>

    <!-- 全部内容 -->
    <section v-else-if="tab === 'content'" class="ad-panel">
      <div class="ad-panel-head"><h2>全部内容</h2><span>共 {{ community.contentItems.length }} 条 · 可直接隐藏或移除不良信息</span></div>
      <div class="ad-list">
        <article v-for="c in community.contentItems" :key="c.id" class="ad-item">
          <span class="ad-kind" :class="[c.targetType, c.status]">{{ c.kindLabel }}</span>
          <div class="ad-item-main">
            <div class="ad-item-meta"><strong>{{ c.displayName }}</strong><span>{{ fmt(c.createdAt) }}</span><span class="ad-status" :data-s="c.status">{{ { published: '公开', pending: '待审核', hidden: '已隐藏', removed: '已移除' }[c.status] }}</span></div>
            <p>{{ c.content }}</p>
          </div>
          <div class="ad-item-actions">
            <button v-if="c.status !== 'published'" class="ok" @click="social.approveContent(c.targetType, c.id)"><Check :size="13" /> 公开</button>
            <button v-else @click="social.hideContent(c.targetType, c.id)"><EyeOff :size="13" /> 隐藏</button>
            <button class="no" @click="social.removeContent(c.targetType, c.id)"><Trash2 :size="13" /> 移除</button>
          </div>
        </article>
        <div v-if="!community.contentItems.length" class="ad-empty">还没有人发布内容。</div>
      </div>
    </section>

    <!-- 举报 -->
    <section v-else-if="tab === 'reports'" class="ad-panel">
      <div class="ad-panel-head"><h2>举报处理</h2><span>用户可对想法与回应发起举报，同一目标每人只记一次。</span></div>
      <div class="ad-list">
        <article v-for="rep in community.reports" :key="rep.id" class="ad-item">
          <span class="ad-kind report">举报</span>
          <div class="ad-item-main"><div class="ad-item-meta"><strong>{{ rep.targetType === 'post' ? '想法' : '回应' }} · {{ rep.targetId }}</strong><span>{{ fmt(rep.createdAt) }}</span><span class="ad-status" :data-s="rep.status">{{ rep.status === 'pending' ? '待处理' : rep.status === 'reviewed' ? '已处理' : '已忽略' }}</span></div><p>{{ rep.reason || '（未填写理由）' }}</p></div>
          <div class="ad-item-actions">
            <button v-if="rep.status === 'pending'" class="ok" @click="social.resolveReport(rep.id, 'reviewed')"><Check :size="13" /> 已处理</button>
            <button v-if="rep.status === 'pending'" @click="social.resolveReport(rep.id, 'dismissed')">忽略</button>
            <button v-else @click="social.resolveReport(rep.id, 'pending')">重新打开</button>
          </div>
        </article>
        <div v-if="!community.reports.length" class="ad-empty">还没有举报。</div>
      </div>
    </section>

    <!-- 成员 -->
    <section v-else-if="tab === 'members'" class="ad-panel">
      <div class="ad-panel-head"><h2>成员管理</h2><span>停用后该成员不能接收私信，禁言后不能发布内容。</span></div>
      <div class="ad-members">
        <article v-for="m in social.members" :key="m.id" class="ad-member">
          <img v-if="m.avatar" :src="m.avatar" :alt="m.displayName" />
          <span v-else class="ad-member-initial">{{ (m.displayName || '·').slice(0, 1) }}</span>
          <div class="ad-member-info"><strong>{{ m.displayName }}</strong><small>{{ m.username }} · {{ m.location }}</small><span>{{ m.exhibitionCount }} 个展览 · {{ m.followerCount }} 关注者</span></div>
          <span v-if="m.banned" class="ad-tag ban">已停用</span>
          <span v-else-if="m.muted" class="ad-tag mute">已禁言</span>
          <div class="ad-item-actions">
            <button @click="router.push({ name: 'member', params: { id: m.id } })"><ArrowUpRight :size="13" /> 主页</button>
            <button v-if="!m.banned" class="no" @click="social.setMemberFlag(m.id, 'banned', true, '管理员手动停用')">停用</button>
            <button v-else class="ok" @click="social.setMemberFlag(m.id, 'banned', false)"><Check :size="13" /> 恢复</button>
            <button v-if="!m.banned" @click="social.setMemberFlag(m.id, 'muted', !m.muted, m.muted ? '' : '管理员手动禁言')">{{ m.muted ? '解除禁言' : '禁言' }}</button>
          </div>
        </article>
      </div>
    </section>

    <!-- 私信审核 -->
    <section v-else-if="tab === 'messages'" class="ad-panel">
      <div class="ad-panel-head"><h2>私信审核</h2><span>命中安全规则的私信会先卡在这里，不会直接送达对方。</span></div>
      <div class="ad-list">
        <article v-for="f in social.flaggedMessages" :key="f.id" class="ad-item">
          <span class="ad-kind dm">私信</span>
          <div class="ad-item-main"><div class="ad-item-meta"><strong>{{ social.member(f.memberId)?.displayName }}</strong><span>{{ fmt(f.at) }}</span><span class="ad-reason">{{ f.label }}</span></div><p>{{ f.text }}</p></div>
          <div class="ad-item-actions">
            <template v-if="f.status === 'pending'">
              <button class="ok" @click="social.approveMessage(f.id)"><Check :size="13" /> 放行</button>
              <button class="no" @click="social.discardMessage(f.id)"><Trash2 :size="13" /> 拦截</button>
            </template>
            <span v-else class="ad-status" :data-s="f.status">{{ f.status === 'published' ? '已放行' : '已拦截' }}</span>
          </div>
        </article>
        <div v-if="!social.flaggedMessages.length" class="ad-empty">没有命中规则的私信。</div>
      </div>
    </section>

    <!-- 安全规则 -->
    <section v-else-if="tab === 'rules'" class="ad-panel">
      <div class="ad-panel-head"><h2>内容安全</h2><span>发帖、评论、私信、展览标题都会先过一遍自动筛查。</span></div>
      <div class="ad-rules">
        <div v-for="g in SENSITIVE_GROUPS" :key="g.key" class="ad-rule">
          <span class="ad-rule-num">{{ String(SENSITIVE_GROUPS.indexOf(g) + 1).padStart(2, '0') }}</span>
          <div><strong>{{ g.label }}</strong><small>{{ g.rules.length }} 条规则 · 命中后进入待审核</small></div>
          <ShieldCheck :size="16" />
        </div>
      </div>
      <div class="ad-tester">
        <label><Search :size="14" /> 试一下筛查</label>
        <input v-model="testText" placeholder="输入一段文字，看它会不会被拦下…" />
        <div v-if="testResult" class="ad-test-result" :class="testResult.ok ? 'pass' : 'block'">
          <template v-if="testResult.ok">✓ 通过：不会拦截，可以直接发布。</template>
          <template v-else>⚠ 拦截：命中「{{ testResult.label }}」，会进入待审核，不会公开。</template>
        </div>
      </div>
      <p class="ad-note">管理员白名单写在服务端 <code>ADMIN_EMAILS</code>，追加敏感词可用 <code>SENSITIVE_WORDS</code>；前端不保存、也不下发任何管理员凭据。</p>
    </section>

    <!-- 日志 -->
    <section v-else class="ad-panel">
      <div class="ad-panel-head"><h2>操作日志</h2><span>每一次审核与处置都会留痕，最多保留 120 条。</span></div>
      <div class="ad-list">
        <article v-for="l in social.moderationLog" :key="l.id" class="ad-item log">
          <span class="ad-kind log">记录</span>
          <div class="ad-item-main"><div class="ad-item-meta"><strong>{{ l.action }}</strong><span>{{ fmt(l.at) }}</span><span class="ad-reason">{{ l.by }}</span></div><p>{{ l.targetType }} / {{ l.targetId }}{{ l.reason ? ' · ' + l.reason : '' }}</p></div>
        </article>
        <div v-if="!social.moderationLog.length" class="ad-empty">还没有管理操作。</div>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* 白天：纯白背景；夜间：黑色背景。所有局部颜色都走变量，跟随 html[data-theme] 切换 */
.ad-page {
  --ad-bg: #ffffff;
  --ad-card: #f7f8fc;
  --ad-line: rgba(20, 22, 28, .09);
  --ad-hover-line: rgba(20, 22, 28, .28);
  --ad-soft: rgba(20, 22, 28, .035);
  --ad-ink: #14161c; --ad-ink2: #5a6272; --ad-ink3: #929aa8;
  --ad-amber: #b26b00; --ad-amber-soft: rgba(196, 122, 0, .10);
  --ad-amber-line: rgba(196, 122, 0, .30); --ad-on-amber: #ffffff;
  --ad-blue: #2f4fe8; --ad-blue-soft: rgba(47, 79, 232, .09);
  --ad-green: #1c8552; --ad-green-soft: rgba(31, 138, 85, .10); --ad-green-line: rgba(31, 138, 85, .30);
  --ad-purple: #7a4bd0; --ad-purple-soft: rgba(125, 79, 214, .10);
  --ad-red: #c4433a; --ad-red-soft: rgba(200, 67, 58, .09); --ad-red-line: rgba(200, 67, 58, .28);
  --ad-shadow: 0 6px 22px rgba(24, 36, 90, .045);
  margin: 0 calc(-1 * var(--page-pad)); padding: 34px var(--page-pad) 70px;
  min-height: calc(100vh - var(--topbar-h)); background: var(--ad-bg); color: var(--ad-ink);
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', sans-serif;
  transition: background 320ms var(--ease), color 320ms var(--ease);
}
html[data-theme='night'] .ad-page {
  --ad-bg: #0b0d12;
  --ad-card: #151822;
  --ad-line: rgba(255, 255, 255, .09);
  --ad-hover-line: rgba(255, 255, 255, .3);
  --ad-soft: rgba(255, 255, 255, .035);
  --ad-ink: #f2f4fa; --ad-ink2: #a2a9bd; --ad-ink3: #6f778d;
  --ad-amber: #ffb340; --ad-amber-soft: rgba(255, 179, 64, .14);
  --ad-amber-line: rgba(255, 179, 64, .3); --ad-on-amber: #241a05;
  --ad-blue: #7aa9ff; --ad-blue-soft: rgba(52, 120, 246, .16);
  --ad-green: #8fd6ae; --ad-green-soft: rgba(126, 196, 160, .14); --ad-green-line: rgba(143, 214, 174, .35);
  --ad-purple: #cbaeff; --ad-purple-soft: rgba(195, 161, 255, .16);
  --ad-red: #e88a7d; --ad-red-soft: rgba(232, 138, 125, .16); --ad-red-line: rgba(232, 138, 125, .3);
  --ad-shadow: 0 14px 40px rgba(0, 0, 0, .32);
}
.ad-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; flex-wrap: wrap; padding-bottom: 26px; }
.ad-eyebrow { display: inline-flex; align-items: center; gap: 7px; font-size: 9.5px; letter-spacing: .2em; color: var(--ad-amber); }
.ad-eyebrow i { font-style: normal; opacity: .5; }
.ad-head h1 { font-size: clamp(38px, 5.4vw, 66px); font-weight: 700; letter-spacing: -.04em; margin: 10px 0 8px; }
.ad-dot { color: var(--ad-amber); }
.ad-head p { font-size: 12px; line-height: 1.8; color: var(--ad-ink2); max-width: 620px; }
.ad-me { display: flex; flex-direction: column; align-items: flex-end; gap: 3px; }
.ad-me-badge { display: inline-flex; align-items: center; gap: 6px; font-size: 10px; padding: 6px 12px; border-radius: 100px; background: var(--ad-amber-soft); color: var(--ad-amber); border: 1px solid var(--ad-amber-line); }
.ad-me strong { font-size: 14px; margin-top: 6px; }
.ad-me small { font-size: 10px; color: var(--ad-ink3); }
.ad-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px; margin-bottom: 24px; }
.ad-stat { padding: 16px 18px; border-radius: 14px; background: var(--ad-card); border: 1px solid var(--ad-line); display: flex; flex-direction: column; gap: 4px; }
.ad-stat b { font-size: 28px; font-weight: 650; font-variant-numeric: tabular-nums; letter-spacing: -.03em; }
.ad-stat span { font-size: 10px; letter-spacing: .08em; color: var(--ad-ink3); }
.ad-stat.hot b { color: var(--ad-amber); }
.ad-tabs { display: flex; gap: 6px; flex-wrap: wrap; padding-bottom: 20px; }
.ad-tabs button { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; padding: 9px 14px; border-radius: 100px; color: var(--ad-ink2); border: 1px solid var(--ad-line); background: transparent; transition: all 200ms; }
.ad-tabs button:hover { color: var(--ad-ink); border-color: var(--ad-hover-line); }
.ad-tabs button.on { background: var(--ad-amber); border-color: var(--ad-amber); color: var(--ad-on-amber); font-weight: 600; }
.ad-tabs button i { font-style: normal; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 100px; background: #e0523f; color: #fff; display: grid; place-items: center; font-size: 9px; }
.ad-panel { background: var(--ad-card); border: 1px solid var(--ad-line); border-radius: 18px; padding: 22px; min-height: 320px; box-shadow: var(--ad-shadow); }
.ad-panel-head { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; flex-wrap: wrap; padding-bottom: 18px; }
.ad-panel-head h2 { font-size: 18px; font-weight: 650; }
.ad-panel-head span { font-size: 10.5px; color: var(--ad-ink3); }
.ad-list { display: flex; flex-direction: column; }
.ad-item { display: flex; align-items: center; gap: 14px; padding: 14px 0; border-bottom: 1px solid var(--ad-line); }
.ad-item:last-child { border-bottom: 0; }
.ad-kind { flex-shrink: 0; width: 48px; text-align: center; font-size: 9.5px; padding: 5px 0; border-radius: 6px; background: var(--ad-soft); color: var(--ad-ink2); }
.ad-kind.post { background: var(--ad-blue-soft); color: var(--ad-blue); }
.ad-kind.comment { background: var(--ad-green-soft); color: var(--ad-green); }
.ad-kind.dm { background: var(--ad-purple-soft); color: var(--ad-purple); }
.ad-kind.report { background: var(--ad-amber-soft); color: var(--ad-amber); }
.ad-kind.log { background: var(--ad-soft); color: var(--ad-ink3); }
.ad-item-main { flex: 1; min-width: 0; }
.ad-item-meta { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.ad-item-meta strong { font-size: 12px; font-weight: 600; }
.ad-item-meta span { font-size: 10px; color: var(--ad-ink3); }
.ad-item-meta .ad-reason { color: var(--ad-amber); }
.ad-item-main p { font-size: 12px; line-height: 1.7; color: var(--ad-ink2); margin-top: 5px; word-break: break-word; }
.ad-status { padding: 3px 8px; border-radius: 100px; background: var(--ad-soft); }
.ad-status[data-s="published"], .ad-status[data-s="reviewed"] { color: var(--ad-green); }
.ad-status[data-s="pending"] { color: var(--ad-amber); }
.ad-status[data-s="hidden"], .ad-status[data-s="removed"], .ad-status[data-s="dismissed"] { color: var(--ad-red); }
.ad-item-actions { display: flex; gap: 6px; flex-shrink: 0; flex-wrap: wrap; justify-content: flex-end; }
.ad-item-actions button { display: inline-flex; align-items: center; gap: 4px; font-size: 10px; padding: 7px 10px; border-radius: 8px; border: 1px solid var(--ad-line); color: var(--ad-ink2); transition: all 180ms; white-space: nowrap; }
.ad-item-actions button:hover { border-color: var(--ad-hover-line); color: var(--ad-ink); }
.ad-item-actions button.ok { color: var(--ad-green); border-color: var(--ad-green-line); }
.ad-item-actions button.no { color: var(--ad-red); border-color: var(--ad-red-line); }
.ad-empty { padding: 46px 0; text-align: center; font-size: 12px; color: var(--ad-ink3); }
.ad-sub { margin-top: 26px; padding-top: 18px; border-top: 1px solid var(--ad-line); }
.ad-sub h3 { font-size: 13px; font-weight: 600; margin-bottom: 6px; }
.ad-members { display: flex; flex-direction: column; }
.ad-member { display: flex; align-items: center; gap: 14px; padding: 13px 0; border-bottom: 1px solid var(--ad-line); }
.ad-member img { width: 44px; height: 44px; border-radius: 50%; object-fit: cover; flex-shrink: 0; }
.ad-member-initial { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; background: var(--ad-blue-soft); color: var(--ad-blue); font-family: var(--font-brush); font-size: 20px; flex-shrink: 0; }
.ad-member-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ad-member-info strong { font-size: 13px; }
.ad-member-info small, .ad-member-info span { font-size: 10px; color: var(--ad-ink3); }
.ad-tag { font-size: 9.5px; padding: 4px 9px; border-radius: 100px; }
.ad-tag.ban { background: var(--ad-red-soft); color: var(--ad-red); }
.ad-tag.mute { background: var(--ad-amber-soft); color: var(--ad-amber); }
.ad-rules { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
.ad-rule { display: flex; align-items: center; gap: 12px; padding: 16px; border-radius: 12px; background: var(--ad-soft); border: 1px solid var(--ad-line); }
.ad-rule-num { font-size: 20px; font-weight: 700; color: var(--ad-amber); font-variant-numeric: tabular-nums; }
.ad-rule div { flex: 1; display: flex; flex-direction: column; gap: 3px; }
.ad-rule strong { font-size: 12px; }
.ad-rule small { font-size: 10px; color: var(--ad-ink3); }
.ad-rule svg { color: var(--ad-green); }
.ad-tester { margin-top: 22px; padding: 20px; border-radius: 14px; border: 1px solid var(--ad-line); background: var(--ad-soft); }
.ad-tester label { display: flex; align-items: center; gap: 7px; font-size: 11px; color: var(--ad-ink2); margin-bottom: 10px; }
.ad-tester input { width: 100%; padding: 12px 14px; border-radius: 10px; border: 1px solid var(--ad-line); background: var(--ad-bg); color: var(--ad-ink); font-size: 13px; outline: none; }
.ad-tester input:focus { border-color: var(--ad-amber); }
.ad-test-result { margin-top: 12px; font-size: 11.5px; }
.ad-test-result.pass { color: var(--ad-green); }
.ad-test-result.block { color: var(--ad-amber); }
.ad-note { margin-top: 18px; font-size: 10.5px; line-height: 1.9; color: var(--ad-ink3); }
.ad-note code { padding: 2px 6px; border-radius: 4px; background: var(--ad-soft); color: var(--ad-amber); }
@media (max-width: 760px) {
  .ad-panel { padding: 16px; }
  .ad-item { flex-wrap: wrap; }
  .ad-item-actions { width: 100%; justify-content: flex-start; }
  .ad-member { flex-wrap: wrap; }
}
</style>
