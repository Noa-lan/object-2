/* ============================================================
   内容安全：自动筛查 + 社区准则 + 输入校验
   - 命中规则的内容不直接公开，进入 pending 等管理员审核
   - 管理员可自定义追加敏感词（存环境变量 SENSITIVE_WORDS，逗号分隔）
   - 所有写内容的地方（帖子 / 评论 / 私信 / 展览标题）都要过 screen()
   ============================================================ */
export const GUIDELINES = [
  '这里不是讨论区，不需要给出答案，也不必回应每一条。',
  '写短一点就好，500 字以内。',
  '不要留下联系方式、地址或其他人的私人信息。',
  '不发布辱骂、色情、暴力、诈骗、广告或违法内容。',
  '遇到让你不舒服的内容，可以用「举报」，不必争论。'
]

/** 分组规则：便于管理员界面说明命中的是哪一类 */
export const RULE_GROUPS = [
  { key: 'contact', label: '联系方式 / 外链', rules: [
    /(?:https?:\/\/|www\.)/i,
    /(?:1[3-9]\d{9}|0\d{2,3}-?\d{7,8})/,
    /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
    /(微信号|加我微信|vx号|手机号|身份证|家庭住址|门牌号|私聊我|加群|扫码)/i,
    /(二维码|telegram|whatsapp|qq群|微信群)/i
  ] },
  { key: 'harm', label: '自伤 / 暴力 / 违法', rules: [
    /(自杀|自残|杀人|威胁你|弄死|去死|爆炸物|制作炸弹|炸药|刀具管制)/,
    /(毒品|冰毒|大麻|贩卖|走私|枪支|弹药)/,
    /(色情|裸照|成人影片|援交|嫖|性虐待)/,
    /(赌博|博彩|下注|私彩|赌场|老虎机)/,
    /(诈骗|刷单|兼职日结|返利|杀猪盘|贷款免审|套现)/,
    /(代写|代考|造假证|发票代开|刷量)/
  ] },
  { key: 'abuse', label: '辱骂 / 攻击', rules: [
    /(傻[逼比]|废物|滚蛋|贱|去你妈|你妈的|脑残|智障|死全家)/,
    /(歧视|地域黑|滚出|low逼|丑八怪)/
  ] },
  { key: 'spam', label: '广告 / 引流', rules: [
    /(免费领取|点击链接|限时福利|加V|加v|代理加盟|一键下载|关注领取)/,
    /(.{1,6})\1{3,}/ // 大量重复字符刷屏
  ] }
]

const extraWords = () => String(process.env.SENSITIVE_WORDS || '')
  .split(',').map(s => s.trim()).filter(Boolean)

/** 返回 { ok, status, reason, group, rule }；命中即 pending */
export function screen(text) {
  const t = String(text || '')
  for (const g of RULE_GROUPS) {
    const rule = g.rules.find(re => re.test(t))
    if (rule) return {
      ok: false, status: 'pending', group: g.key, label: g.label,
      reason: `内容可能涉及「${g.label}」，先进入待审核，不会公开显示。`
    }
  }
  for (const w of extraWords()) {
    if (w && t.includes(w)) return {
      ok: false, status: 'pending', group: 'custom', label: '自定义敏感词',
      reason: '命中管理员设置的敏感词，先进入待审核。'
    }
  }
  return { ok: true, status: 'published', reason: '', group: '', label: '' }
}

export function validContent(text, max = 500) {
  const t = String(text || '').trim()
  if (!t) return { ok: false, error: '内容不能为空' }
  if (t.length > max) return { ok: false, error: `不能超过 ${max} 字` }
  return { ok: true, text: t }
}

/** 情境对象白名单：只取必要字段，杜绝把私密数据塞进 system prompt */
export function cleanContext(raw = {}) {
  const out = {
    route: String(raw.route || '').slice(0, 120),
    pageName: String(raw.pageName || '').slice(0, 40),
    pagePurpose: String(raw.pagePurpose || '').slice(0, 120),
    action: String(raw.action || 'browsing').slice(0, 40),
    theme: ['day', 'night'].includes(raw.theme) ? raw.theme : 'day'
  }
  const one = (v, fields) => {
    if (!v || typeof v !== 'object') return null
    const o = {}
    for (const f of fields) if (typeof v[f] === 'string' || typeof v[f] === 'number') o[f] = String(v[f]).slice(0, 80)
    return o
  }
  out.object = one(raw.object, ['id', 'title', 'type'])
  out.collection = one(raw.collection, ['id', 'title', 'count'])
  out.exhibition = one(raw.exhibition, ['id', 'title', 'layout', 'visibility'])
  return out
}
