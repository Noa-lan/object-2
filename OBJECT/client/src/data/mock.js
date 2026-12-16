/* ============================================================
   OBJECT. — 示例数据（中文为主，保留少量英文原名）
   原型内容，尚未接入后端 / 数据库。
   ============================================================ */

export const TYPES = ['电影', '书籍', '音乐', '艺术', '游戏', '地方', '摄影', '其他']

export const user = {
  name: 'Lan',
  displayName: 'Lan',
  username: '@lan.archive',
  bio: '收集安静的画面、很长的电影，和那些总会再回去的地方。正在搭一间只属于我的小美术馆。',
  avatar: '/images/avatar.jpg',
  joined: '2024 年 3 月',
  location: '上海'
}

const img = (n) => `/images/${n}.jpg`

export const objects = [
  {
    id: 'obj-001', no: '001', title: '花样年华', type: '电影',
    cover: img('o01-cinema'), aspect: 'portrait', year: '2000', creator: '王家卫',
    description: '一部用走廊、眼神和两个人之间始终没跨过去的距离来丈量思念的电影。故事结束很久以后，颜色还留着。',
    sourceUrl: 'https://www.criterion.com/films/28256-in-the-mood-for-love', sourceLabel: 'The Criterion Collection',
    rating: 5, collectedAt: '2024-03-12', createdAt: '2024-03-12',
    tags: ['电影', '香港', '慢'], note: '下雨的周日一个人看的。总想起那个结尾——有些话不说出来更好。'
  },
  {
    id: 'obj-002', no: '002', title: '不安之书', type: '书籍',
    cover: img('o03-book'), aspect: 'portrait', year: '1982', creator: '费尔南多·佩索阿',
    description: '一本没有写完、也没有页码的人生，由一个决定永不出版的人用碎片写成。随便翻开哪一页，读三分钟就好。',
    sourceUrl: 'https://en.wikipedia.org/wiki/The_Book_of_Disquiet', sourceLabel: 'Serpent’s Tail',
    rating: 4.5, collectedAt: '2024-04-02', createdAt: '2024-04-02',
    tags: ['随笔', '里斯本', '碎片'], note: '一本允许你觉得自己平平无奇、并且因此被安慰的书。'
  },
  {
    id: 'obj-003', no: '003', title: 'Kind of Blue', type: '音乐',
    cover: img('o06-vinyl'), aspect: 'square', year: '1959', creator: 'Miles Davis',
    description: '两次录音、六首曲子，几乎全是一次过。听起来像一屋子人非常认真地听着彼此。',
    sourceUrl: 'https://en.wikipedia.org/wiki/Kind_of_Blue', sourceLabel: 'Columbia Records',
    rating: 5, collectedAt: '2024-04-19', createdAt: '2024-04-19',
    tags: ['爵士', '黑胶', '夜'], note: '房间终于安静下来时，会放的一张唱片。'
  },
  {
    id: 'obj-004', no: '004', title: '光的习作 No. 4', type: '艺术',
    cover: img('o10-painting'), aspect: 'portrait', year: '2021', creator: 'Atelier Nord',
    description: '亚麻布上的油彩与冷蜡。画的是傍晚的光掠过空画室的白墙，凭记忆画的，不是对着实景写生。',
    sourceUrl: '', sourceLabel: '私人收藏',
    rating: 4.5, collectedAt: '2024-05-07', createdAt: '2024-05-07',
    tags: ['绘画', '光', '画室'], note: '在一个没有标签的小房间里看见它，站着看了二十分钟。'
  },
  {
    id: 'obj-005', no: '005', title: '京都，深秋', type: '地方',
    cover: img('o17-paris'), aspect: 'landscape', year: '2023', creator: '自己的旅行',
    description: '不带地图走了一个星期。雨后的石板路、黄昏的山门，还有一座很早就把自己关上的城市特有的安静。',
    sourceUrl: '', sourceLabel: '旅行记忆',
    rating: 5, collectedAt: '2024-05-21', createdAt: '2024-05-21',
    tags: ['旅行', '秋天', '散步'], note: '答应过自己，要换个季节再去一次。'
  },
  {
    id: 'obj-006', no: '006', title: 'Journey / 风之旅人', type: '游戏',
    cover: img('o15-game'), aspect: 'landscape', year: '2012', creator: 'thatgamecompany',
    description: '一场穿过沙与废墟、没有一句台词的朝圣。两个小时，没有任何说明，却是少数让我在结束后坐着不动的结尾。',
    sourceUrl: 'https://en.wikipedia.org/wiki/Journey_(2012_video_game)', sourceLabel: 'PlayStation',
    rating: 5, collectedAt: '2024-06-03', createdAt: '2024-06-03',
    tags: ['游戏', '安静', '朝圣'], note: '始终不知道同行那个人叫什么。'
  },
  {
    id: 'obj-007', no: '007', title: '一日之时刻', type: '摄影',
    cover: img('o25-camera'), aspect: 'square', year: '2019', creator: 'R. H. Studio',
    description: '同一扇窗，在七个不同时刻拍下的系列，最后印成一本小小的折页书。',
    sourceUrl: '', sourceLabel: '自出版',
    rating: 4, collectedAt: '2024-06-18', createdAt: '2024-06-18',
    tags: ['摄影', '时间', '书'], note: '证明了一件东西不变，照片也可以一直在变。'
  },
  {
    id: 'obj-008', no: '008', title: '白色混凝土，清晨', type: '艺术',
    cover: img('o28-arch-white'), aspect: 'portrait', year: '2018', creator: 'Archive of Form',
    description: '波尔图一处混凝土楼梯间的建筑摄影。一天里最早的光，落成一道又细又准的线。',
    sourceUrl: '', sourceLabel: '展览图录',
    rating: 4.5, collectedAt: '2024-07-01', createdAt: '2024-07-01',
    tags: ['建筑', '光', '极简'], note: ''
  },
  {
    id: 'obj-009', no: '009', title: 'Blue', type: '音乐',
    cover: img('o07-concert'), aspect: 'landscape', year: '1971', creator: 'Joni Mitchell',
    description: '在一间几乎空无一物的房间里、对着钢琴写下的歌。听起来像一封本来不该被你读到的信。',
    sourceUrl: 'https://en.wikipedia.org/wiki/Blue_(Joni_Mitchell_album)', sourceLabel: 'Reprise Records',
    rating: 5, collectedAt: '2024-07-14', createdAt: '2024-07-14',
    tags: ['民谣', '黑胶', '冬天'], note: '每年十二月都会回来听的一张。'
  },
  {
    id: 'obj-010', no: '010', title: '一间自己的房间', type: '书籍',
    cover: img('o05-library'), aspect: 'square', year: '1929', creator: '弗吉尼亚·伍尔夫',
    description: '一个用散步、阅读和想象完成的论证。至今仍是关于"一个人要创作，究竟需要什么"最清楚的说明。',
    sourceUrl: 'https://en.wikipedia.org/wiki/A_Room_of_One%27s_Own', sourceLabel: 'Hogarth Press',
    rating: 4.5, collectedAt: '2024-08-02', createdAt: '2024-08-02',
    tags: ['随笔', '写作'], note: '三年里，在不同的年份把同一句话划了三次线。'
  },
  {
    id: 'obj-011', no: '011', title: '夜泳', type: '摄影',
    cover: img('o23-ocean'), aspect: 'landscape', year: '2022', creator: 'M. Iversen',
    description: '天黑之后的海岸线长曝光。水变成一整片灰蓝色的、平的光。',
    sourceUrl: '', sourceLabel: '画廊微喷',
    rating: 4, collectedAt: '2024-08-16', createdAt: '2024-08-16',
    tags: ['摄影', '海', '夜'], note: ''
  },
  {
    id: 'obj-012', no: '012', title: '潜行者', type: '电影',
    cover: img('o02-theater'), aspect: 'portrait', year: '1979', creator: '塔可夫斯基',
    description: '三个人走进一间也许能实现最深处愿望的房间。几乎什么都没发生，却几乎什么都说了。',
    sourceUrl: 'https://www.criterion.com/films/28241-stalker', sourceLabel: 'The Criterion Collection',
    rating: 5, collectedAt: '2024-09-04', createdAt: '2024-09-04',
    tags: ['电影', '慢', '哲学'], note: '那个长镜头，是我开始做这份档案的理由。'
  },
  {
    id: 'obj-013', no: '013', title: '安静的森林', type: '地方',
    cover: img('o21-forest'), aspect: 'portrait', year: '2022', creator: '自己的旅行',
    description: '城北的一个早晨，雾还没散，树一棵一棵地出现。',
    sourceUrl: '', sourceLabel: '旅行记忆',
    rating: 4, collectedAt: '2024-09-19', createdAt: '2024-09-19',
    tags: ['旅行', '自然', '雾'], note: ''
  },
  {
    id: 'obj-014', no: '014', title: '色域 No. 12', type: '艺术',
    cover: img('o12-abstract'), aspect: 'square', year: '2020', creator: 'Studio Kessel',
    description: '一张大尺幅丙烯画布，用很薄的层次反复叠，直到表面不像被画过，而像从里面亮出来。',
    sourceUrl: '', sourceLabel: '画廊档案',
    rating: 4.5, collectedAt: '2024-10-08', createdAt: '2024-10-08',
    tags: ['绘画', '颜色', '抽象'], note: ''
  },
  {
    id: 'obj-015', no: '015', title: 'Selected Ambient Works', type: '音乐',
    cover: img('o08-dj'), aspect: 'square', year: '1992', creator: 'Aphex Twin',
    description: '像天气一样的音乐：一直在，很少成为主角，换个房间就完全不一样。',
    sourceUrl: 'https://en.wikipedia.org/wiki/Selected_Ambient_Works_85%E2%80%9392', sourceLabel: 'Apollo Records',
    rating: 4.5, collectedAt: '2024-10-25', createdAt: '2024-10-25',
    tags: ['电子', '氛围', '工作'], note: '整理这份档案时放的就是它，倒也合适。'
  },
  {
    id: 'obj-016', no: '016', title: '威尼斯，冬天', type: '地方',
    cover: img('o18-venice'), aspect: 'landscape', year: '2023', creator: '自己的旅行',
    description: '空掉的水道、关上的百叶窗，和湿石头上的脚步声。一座终于愿意在没有观众的时候被看见的城市。',
    sourceUrl: '', sourceLabel: '旅行记忆',
    rating: 5, collectedAt: '2024-11-11', createdAt: '2024-11-11',
    tags: ['旅行', '冬天', '水'], note: '故意迷路了两次。'
  },
  {
    id: 'obj-017', no: '017', title: '有梨的静物', type: '艺术',
    cover: img('o27-stilllife'), aspect: 'portrait', year: '2017', creator: 'H. March',
    description: '亚麻布上三只梨的小幅油画，画了两个下午，直到光线彻底变掉。',
    sourceUrl: '', sourceLabel: '私人收藏',
    rating: 4, collectedAt: '2024-11-29', createdAt: '2024-11-29',
    tags: ['绘画', '静物'], note: ''
  },
  {
    id: 'obj-018', no: '018', title: '黑暗的左手', type: '书籍',
    cover: img('o04-bookshelf'), aspect: 'square', year: '1969', creator: '厄休拉·勒古恩',
    description: '来自一个没有固定性别的世界的田野报告，讲成了一段穿过冰原的友谊。',
    sourceUrl: 'https://en.wikipedia.org/wiki/The_Left_Hand_of_Darkness', sourceLabel: 'Ace Books',
    rating: 5, collectedAt: '2024-12-14', createdAt: '2024-12-14',
    tags: ['小说', '冬天', '最爱'], note: ''
  },
  {
    id: 'obj-019', no: '019', title: '高山湖，06:40', type: '摄影',
    cover: img('o20-lake'), aspect: 'landscape', year: '2021', creator: 'L. Weber',
    description: '起风之前按下的一张：山出现了两次，水面把两个都留住了。',
    sourceUrl: '', sourceLabel: '画廊微喷',
    rating: 4.5, collectedAt: '2025-01-06', createdAt: '2025-01-06',
    tags: ['摄影', '自然', '清晨'], note: ''
  },
  {
    id: 'obj-020', no: '020', title: '纪念碑谷', type: '游戏',
    cover: img('o16-controller'), aspect: 'square', year: '2014', creator: 'ustwo games',
    description: '可以在手里转动的不可能的建筑。一堂关于"视角如何决定什么是真的"的、小而精确的课。',
    sourceUrl: 'https://en.wikipedia.org/wiki/Monument_Valley_(video_game)', sourceLabel: 'ustwo games',
    rating: 4.5, collectedAt: '2025-01-22', createdAt: '2025-01-22',
    tags: ['游戏', '设计', '安静'], note: ''
  },
  {
    id: 'obj-021', no: '021', title: '圣托里尼，淡季', type: '地方',
    cover: img('o19-santorini'), aspect: 'portrait', year: '2024', creator: '自己的旅行',
    description: '前面没有人的白墙，和一片平得像画上去的海。',
    sourceUrl: '', sourceLabel: '旅行记忆',
    rating: 4, collectedAt: '2025-02-09', createdAt: '2025-02-09',
    tags: ['旅行', '夏天', '建筑'], note: ''
  },
  {
    id: 'obj-022', no: '022', title: '重复的一次日落', type: '摄影',
    cover: img('o34-sunset'), aspect: 'landscape', year: '2020', creator: 'R. H. Studio',
    description: '同一条地平线的二十四次曝光，印成一条横向的长条。一天慢慢结束的肖像。',
    sourceUrl: '', sourceLabel: '自出版',
    rating: 4, collectedAt: '2025-02-26', createdAt: '2025-02-26',
    tags: ['摄影', '时间', '光'], note: ''
  },
  {
    id: 'obj-023', no: '023', title: '黄昏时的展厅', type: '艺术',
    cover: img('o13-artroom'), aspect: 'landscape', year: '2024', creator: 'Archive of Form',
    description: '闭馆后空展厅的现场照，只有应急灯和一扇没人遮的窗在亮着。',
    sourceUrl: '', sourceLabel: '展览图录',
    rating: 4.5, collectedAt: '2025-03-15', createdAt: '2025-03-15',
    tags: ['建筑', '展厅', '夜'], note: ''
  },
  {
    id: 'obj-024', no: '024', title: '沙漠，无风', type: '地方',
    cover: img('o24-desert'), aspect: 'square', year: '2024', creator: '自己的旅行',
    description: '三个小时，一点声音都没有。地平线拒绝给你任何尺度。',
    sourceUrl: '', sourceLabel: '旅行记忆',
    rating: 5, collectedAt: '2025-04-02', createdAt: '2025-04-02',
    tags: ['旅行', '寂静', '最爱'], note: '我待过的最有用的一片空白。'
  }
]

export const collections = [
  {
    id: 'col-001', title: '留下来没走的电影', subtitle: '七部电影，按遇见它们的顺序排',
    description: '不是我看过最好的电影，是走出影院之后还在慢慢变的那几部。一小格慢电影，和一些没说完的对话。',
    cover: img('c02-film'), objectIds: ['obj-001', 'obj-012', 'obj-002', 'obj-009', 'obj-010'], updatedAt: '2025-04-18', createdAt: '2024-06-01'
  },
  {
    id: 'col-002', title: '有光的房间', subtitle: '室内、习作，与安静的建筑',
    description: '照片和画，说的其实是同一件事：一个房间，和光成为里面最有趣的东西的那个钟点。',
    cover: img('c03-arch'), objectIds: ['obj-008', 'obj-004', 'obj-023', 'obj-017', 'obj-007'], updatedAt: '2025-03-20', createdAt: '2024-08-12'
  },
  {
    id: 'col-003', title: '深夜的唱片', subtitle: '午夜之后，房间的声音',
    description: '小音量最好听的几张。爵士、氛围、一点民谣，因为温度相同被放在一起。',
    cover: img('c01-editorial'), objectIds: ['obj-003', 'obj-009', 'obj-015'], updatedAt: '2025-02-11', createdAt: '2024-09-30'
  },
  {
    id: 'col-004', title: '还想再去的地方', subtitle: '一张用记忆、而不是距离画的地图',
    description: '从那些几乎什么都没做、却记得格外清楚的地方带回来的笔记。很乐意再去一次，继续什么都不做。',
    cover: img('c04-nature'), objectIds: ['obj-005', 'obj-016', 'obj-013', 'obj-021', 'obj-024'], updatedAt: '2025-04-08', createdAt: '2024-11-05'
  },
  {
    id: 'col-005', title: '颜色与表面', subtitle: '抽象作品，与绘画的边界',
    description: '不再是"关于某样东西"的画，而是光、层次与材料的安排。',
    cover: img('c05-art'), objectIds: ['obj-014', 'obj-004', 'obj-022', 'obj-011'], updatedAt: '2025-01-28', createdAt: '2025-01-10'
  }
]

export const exhibitions = [
  {
    id: 'exh-001', title: '安静的时辰', slug: 'the-quiet-hours',
    subtitle: '关于等待、光，和人走光之后的房间',
    description: '两年里收下的九件东西，排成一次从傍晚走进夜里的散步。一个小小的展，讲一天里通常不会被记录下来的那几段。',
    cover: img('e01-museum'), visibility: 'public', layout: 'editorial',
    objectIds: ['obj-004', 'obj-008', 'obj-023', 'obj-007', 'obj-011', 'obj-003', 'obj-022', 'obj-017'],
    updatedAt: '2025-04-22', createdAt: '2025-03-02'
  },
  {
    id: 'exh-002', title: '在别处，慢慢地', slug: 'elsewhere-slowly',
    subtitle: '来自没有行程表的地方的笔记',
    description: '一组没有按 itinerary 收好的旅行记忆：水、雾、冬天的石头，和一条空着的地平线。',
    cover: img('c04-nature'), visibility: 'public', layout: 'gallery',
    objectIds: ['obj-005', 'obj-016', 'obj-013', 'obj-019', 'obj-024', 'obj-021'],
    updatedAt: '2025-03-30', createdAt: '2025-02-14'
  },
  {
    id: 'exh-003', title: '初稿：一格书架', slug: 'first-draft-a-shelf',
    subtitle: '一个关于书的展览的工作笔记',
    description: '还没做完。在公开之前，先试试字体和封面摆在一起是什么样子。',
    cover: img('c01-editorial'), visibility: 'private', layout: 'gallery',
    objectIds: ['obj-002', 'obj-010', 'obj-018', 'obj-007'],
    updatedAt: '2025-04-26', createdAt: '2025-04-19'
  }
]

export const memories = [
  { id: 'mem-001', objectId: 'obj-001', date: '2024-03-12', category: '初遇', content: '下雨的周日看的，声音开得很低，雨就变成了电影的一部分。从那以后，走过窄走廊总会想起它。', image: img('o01-cinema') },
  { id: 'mem-002', objectId: 'obj-003', date: '2024-04-19', category: '小小的仪式', content: '在一家只下午开门的店买的。老板没问就放上了唱片，我一直待到那一面结束。' },
  { id: 'mem-003', objectId: 'obj-005', date: '2024-05-21', category: '旅行', content: '从寺庙回来的路上迷了路，撞见一条完全没有店铺的街。那是这趟旅行最好的部分。', image: img('o17-paris') },
  { id: 'mem-004', objectId: 'obj-004', date: '2024-05-07', category: '在一个房间里', content: '画旁边没有标签。离开之前我替它起了三个名字，到现在还是最喜欢第一个。' },
  { id: 'mem-005', objectId: 'obj-006', date: '2024-06-03', category: '深夜', content: '凌晨一点玩完，之后没有再开始别的。有些东西值得后面留一个空着的小时。' },
  { id: 'mem-006', objectId: 'obj-016', date: '2024-11-11', category: '旅行', content: '选冬天是对的。城市不再表演了，我第一次听见自己的脚步声。', image: img('o18-venice') },
  { id: 'mem-007', objectId: 'obj-024', date: '2025-04-02', category: '寂静', content: '三个小时，一点声音都没有。本来以为会无聊，结果像是被还回来了一块空间。' }
]

export const initialTags = [
  '电影', '慢', '黑胶', '爵士', '夜', '摄影', '旅行', '建筑',
  '光', '绘画', '游戏', '安静', '冬天', '最爱', '时间', '自然'
]

export const activity = [
  { id: 'act-01', kind: 'object', text: '收进了「沙漠，无风」', detail: '地方 · 2025-04-02', objectId: 'obj-024' },
  { id: 'act-02', kind: 'exhibition', text: '更新了「安静的时辰」', detail: '展览 · 2025-04-22', exhibitionId: 'exh-001' },
  { id: 'act-03', kind: 'collection', text: '重排了「留下来没走的电影」', detail: '清单 · 2025-04-18', collectionId: 'col-001' },
  { id: 'act-04', kind: 'memory', text: '为「京都，深秋」写了一段记忆', detail: '记忆 · 2024-05-21', objectId: 'obj-005' },
  { id: 'act-05', kind: 'object', text: '收进了「黄昏时的展厅」', detail: '艺术 · 2025-03-15', objectId: 'obj-023' }
]
