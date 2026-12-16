/* ============================================================
   THE QUIET ROOM — 示例内容
   安静、短句、不热闹。仅为原型演示数据。
   ============================================================ */

export const TOPICS = ['随手记', '今日小发现', '想记住的', '关于收藏', '无题']

export const GUIDELINES = [
  '这里不是讨论区，不需要给出答案，也不必回应每一条。',
  '写短一点就好，500 字以内。',
  '不要留下联系方式、地址或其他人的私人信息。',
  '遇到让你不舒服的内容，可以用「举报」，不必争论。'
]

export const DAILY_QUESTIONS = [
  '今天有什么微小的事，让你好过一点？',
  '你最近发现了什么？',
  '有什么是你想记住的？',
  '你会给今天起个什么标题？',
  '最近一次停下来多看一眼的，是什么？',
  '有什么东西，你一直没舍得扔？',
  '如果给这个月配一段背景音，会是什么？'
]

const d = (daysAgo, hour = 10, min = 0) => {
  const t = new Date()
  t.setDate(t.getDate() - daysAgo)
  t.setHours(hour, min, 0, 0)
  return t.toISOString()
}

export const seedPosts = [
  { id: 'post-001', userId: 'u-lin', displayName: '林间', avatar: '', content: '今天把书架最上层重新排了一遍，什么都没扔，只是让两本常翻的书离手近了一点。房间好像也跟着松了口气。', topic: '随手记', status: 'published', createdAt: d(0, 9, 12), updatedAt: d(0, 9, 12), likedBy: ['u-mo', 'u-yu', 'u-an', 'u-qiao'] },
  { id: 'post-002', userId: 'u-mo', displayName: '默', avatar: '', content: '发现一首没有歌词的曲子，适合在下雨天整理旧照片。听了四遍，一张也没整理完。', topic: '今日小发现', status: 'published', createdAt: d(0, 8, 3), updatedAt: d(0, 8, 3), likedBy: ['u-lin', 'u-yu', 'me'] },
  { id: 'post-003', userId: 'u-yu', displayName: '雨生', avatar: '', content: '外婆家窗台上一直有个空罐头盒，里面什么都没有，几十年了谁也没动过。现在想起来，那大概也算一种收藏。', topic: '关于收藏', status: 'published', createdAt: d(1, 21, 40), updatedAt: d(1, 21, 40), likedBy: ['u-lin', 'u-mo', 'u-an', 'u-qiao', 'u-he', 'u-yu'] },
  { id: 'post-004', userId: 'u-an', displayName: '安', avatar: '', content: '有些想法不一定需要答案，只是想找个地方放下。', topic: '无题', status: 'published', createdAt: d(1, 16, 5), updatedAt: d(1, 16, 5), likedBy: ['u-mo', 'u-he'] },
  { id: 'post-005', userId: 'u-qiao', displayName: '桥', avatar: '', content: '给去年拍的一卷胶卷起了名字，叫「还没到夏天」。冲出来其实已经是秋天了，名字就不改了。', topic: '想记住的', status: 'published', createdAt: d(2, 11, 26), updatedAt: d(2, 11, 26), likedBy: ['u-lin', 'u-yu', 'u-mo', 'u-an'] },
  { id: 'post-006', userId: 'u-he', displayName: '禾', avatar: '', content: '整理唱片的时候意识到，我留下的从来不是最好听的那些，而是某个下午刚好在放的那张。', topic: '关于收藏', status: 'published', createdAt: d(3, 20, 14), updatedAt: d(3, 20, 14), likedBy: ['u-yu', 'u-qiao', 'u-mo'] },
  { id: 'post-007', userId: 'u-lin', displayName: '林间', avatar: '', content: '今天路过一家还开着灯的旧书店，没进去。只是记了一下门牌，想着哪天有空。', topic: '想记住的', status: 'published', createdAt: d(4, 18, 2), updatedAt: d(4, 18, 2), likedBy: ['u-an', 'u-he'] },
  { id: 'post-008', userId: 'u-mo', displayName: '默', avatar: '', content: '把一张 2019 年的车票夹进书里，位置刚好是读到一半那页。这样它每年都会被翻到一次。', topic: '随手记', status: 'published', createdAt: d(5, 13, 47), updatedAt: d(5, 13, 47), likedBy: ['u-lin', 'u-yu', 'u-qiao', 'u-an', 'u-he', 'u-mo'] },
  { id: 'post-009', userId: 'u-yu', displayName: '雨生', avatar: '', content: '不太会写长句子，但每天睡前会想一遍今天看见的颜色。今天是灰蓝。', topic: '无题', status: 'published', createdAt: d(6, 23, 8), updatedAt: d(6, 23, 8), likedBy: ['u-qiao'] }
]

export const seedComments = [
  { id: 'cm-001', postId: 'post-001', userId: 'u-yu', displayName: '雨生', avatar: '', parentId: null, content: '「离手近了一点」这个说法很好。', status: 'published', createdAt: d(0, 9, 40), likedBy: ['u-lin'] },
  { id: 'cm-002', postId: 'post-001', userId: 'u-lin', displayName: '林间', avatar: '', parentId: 'cm-001', content: '其实是懒得站起来拿凳子。', status: 'published', createdAt: d(0, 10, 2), likedBy: ['u-mo'] },
  { id: 'cm-003', postId: 'post-002', userId: 'u-qiao', displayName: '桥', avatar: '', parentId: null, content: '一张也没整理完，这很合理。', status: 'published', createdAt: d(0, 9, 1), likedBy: [] },
  { id: 'cm-004', postId: 'post-003', userId: 'u-he', displayName: '禾', avatar: '', parentId: null, content: '空的东西也可以是被珍藏的东西。', status: 'published', createdAt: d(1, 22, 15), likedBy: ['u-yu', 'u-an'] },
  { id: 'cm-005', postId: 'post-003', userId: 'u-an', displayName: '安', avatar: '', parentId: 'cm-004', content: '我家也有一个，装的是纽扣。', status: 'published', createdAt: d(1, 22, 31), likedBy: [] },
  { id: 'cm-006', postId: 'post-005', userId: 'u-mo', displayName: '默', avatar: '', parentId: null, content: '名字比照片更夏天。', status: 'published', createdAt: d(2, 12, 6), likedBy: ['u-qiao'] }
]

/** 自动内容筛查：按类别分组，命中则不直接发布 / 不直接送达，进入 pending 待审核。
    与服务端 moderation.js 的规则保持一致；管理员界面会显示命中类别。 */
const SENSITIVE_GROUPS = [
  { key: 'contact', label: '联系方式 / 外链', rules: [
    /(?:https?:\/\/|www\.)/i,
    /(?:1[3-9]\d{9}|0\d{2,3}-?\d{7,8})/,
    /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
    /(微信号|加我微信|vx号|手机号|身份证|家庭住址|门牌号|私聊我|加群|扫码)/i,
    /(二维码|telegram|whatsapp|qq群|微信群)/i
  ] },
  { key: 'harm', label: '自伤 / 暴力 / 违法', rules: [
    /(自杀|自残|杀人|威胁你|弄死|去死|爆炸物|制作炸弹|炸药)/,
    /(毒品|冰毒|大麻|贩卖|走私|枪支|弹药)/,
    /(色情|裸照|成人影片|援交|嫖|性虐待)/,
    /(赌博|博彩|下注|私彩|赌场|老虎机)/,
    /(诈骗|刷单|兼职日结|返利|杀猪盘|贷款免审|套现)/,
    /(代写|代考|造假证|发票代开|刷量)/
  ] },
  { key: 'abuse', label: '辱骂 / 攻击', rules: [
    /(傻[逼比]|废物|滚蛋|贱|去你妈|你妈的|脑残|智障|死全家)/,
    /(歧视|地域黑|low逼|丑八怪)/
  ] },
  { key: 'spam', label: '广告 / 引流', rules: [
    /(免费领取|点击链接|限时福利|加V|加v|代理加盟|一键下载|关注领取)/,
    /(.{1,6})\1{3,}/ // 大量重复字符刷屏
  ] }
]

export function screenContent(text) {
  const t = String(text || '')
  for (const g of SENSITIVE_GROUPS) {
    if (g.rules.some(re => re.test(t))) {
      return {
        ok: false, status: 'pending', group: g.key, label: g.label,
        reason: `内容可能涉及「${g.label}」，先放在待审核里，不会出现在公开列表中。`
      }
    }
  }
  return { ok: true, status: 'published', reason: '', group: '', label: '' }
}

export { SENSITIVE_GROUPS }
