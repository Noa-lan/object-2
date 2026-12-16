/* ============================================================
   小 o 的自言自语 & 情境台词库
   由 useAiAssistant 统一调用 say() 显示在 3D 气泡里，
   不写入对话历史——这就是「自言自语」，不是回答。
   ============================================================ */

/* 动作触发：用户指定的三句固定保留，其余给出多句随机变体 */
export const ACTION_LINES = {
  addObject: ['又发现了什么宝藏！！'],
  deleteObject: ['纳尼?你想好了吗'],
  deleteCollection: ['纳尼?你想好了吗'],
  deleteExhibition: ['纳尼?你想好了吗'],
  deleteMemory: ['纳尼?你想好了吗'],
  removeFromCollection: ['纳尼?你想好了吗'],
  clearLocal: ['纳尼?你想好了吗'],

  addCollection: ['新的一格，放什么好呢', '又多了一个抽屉～', '归类这件事，有点上瘾'],
  addToCollection: ['放进去啦，刚刚好', '这一格更满了'],
  updateCollection: ['换个说法也好听'],
  reorderCollection: ['顺序一变，故事就不一样了'],

  addExhibition: ['新房间开张啦，去布置一下？', '又多了一间可以发呆的地方', '布展开始，我在这儿看着'],
  updateExhibition: ['嗯，这个语气更对了'],
  setExhibitionVisibility: ['这下别人也能走进来了', '门打开了呀'],
  reorderExhibition: ['慢一点排，顺序也是一种语气'],
  addMemory: ['写下来了就不会忘啦', '这一段，我替你记着', '日子就是这样攒起来的'],
  updateMemory: ['改一改也没关系'],

  updateObject: ['又看了一遍呀', '细节改了，故事也跟着变了'],
  setTheme: ['换个光线看看', '夜里也挺好看的嘛', '灯调暗一点吧'],
  toggleSidebar: ['收起来也清爽']
}

/* 路由触发 */
export const ROUTE_LINES = {
  exhibitions: ['欢迎进入自己的小世界，嘻嘻'],
  'exhibition-editor': ['慢慢排，顺序也是一种语气', '这一页交给你了'],
  'public-exhibition': ['欢迎进入自己的小世界，嘻嘻'],
  archive: ['又来翻档案啦', '树上是不是又多了一片叶子'],
  'object-detail': ['这一件，看了好久吧'],
  collections: ['一格一格，慢慢归'],
  'collection-detail': ['这一格里都是宝贝'],
  memories: ['翻旧本子的时候，别急着往下划', '要不要拆个盲盒看看'],
  'quiet-room': ['留白里今天很安静', '想留一句就留一句'],
  dashboard: ['回来了，嘻嘻'],
  profile: ['这是你的样子呀'],
  settings: ['整理一下也不错']
}

/* 时不时冒出来的闲话 */
export const IDLE_LINES = [
  '在呢，没走开。',
  '刚刚那件东西，我还在想。',
  '今天适合整理点什么。',
  '嘻嘻，这里安静得刚刚好。',
  '你喜欢的东西，都挺有意思的。',
  '要不要给树添一片叶子？',
  '我数了数，收藏又多了一点。',
  '发会儿呆也不错。',
  '有些东西不贵重，但留下来就很好。',
  '展览那本书，还可以再翻一页。',
  '你慢慢来，我不催。',
  '嗯…我在。',
  '忽然想起一句没头没尾的话。',
  '把喜欢的东西收好，就不算丢。',
  '今天的光，适合看旧照片。',
  '我在这儿守着这些小东西。'
]

export function pickLine(arr) {
  if (!Array.isArray(arr) || !arr.length) return ''
  return arr[Math.floor(Math.random() * arr.length)]
}
