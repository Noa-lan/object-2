/* ============================================================
   useAiContext — 网站情境感知
   只把当前对话必需的信息发给后端：不含私人笔记、邮箱、账号凭据、
   也不含其他用户的私有数据。AI 不得假装知道未提供的信息。
   ============================================================ */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useArchiveStore } from '@/stores/archive'
import { PAGE_PURPOSE } from '@/data/aiPersona'

const safeObject = (o) => o ? { id: o.id, title: o.title, type: o.type } : null
const safeCollection = (c) => c ? { id: c.id, title: c.title, count: c.objectIds?.length || 0 } : null
const safeExhibition = (e) => e ? { id: e.id, title: e.title, layout: e.layout, visibility: e.visibility } : null

export function buildAiContext(route, archive) {
  const name = route.name || 'home'
  const id = route.params?.id
  let object = null, collection = null, exhibition = null
  if (name === 'object-detail') object = safeObject(archive.objectById(id))
  if (name === 'collection-detail') collection = safeCollection(archive.collectionById(id))
  if (name === 'exhibition-editor') exhibition = safeExhibition(archive.exhibitionById(id))
  if (name === 'public-exhibition') {
    const slug = route.params?.slug
    const e = archive.exhibitions.find(x => x.slug === slug && x.visibility === 'public')
    exhibition = safeExhibition(e)
  }

  let action = 'browsing'
  if (route.query?.focus === 'search') action = 'searching'
  if (name === 'exhibition-editor') action = 'editing'
  if (name === 'settings') action = 'configuring'
  if (archive.modal) action = archive.modal.type === 'object' ? 'adding-object' : 'in-dialog'

  return {
    route: route.path,
    pageName: name,
    pagePurpose: PAGE_PURPOSE[name] || '用户正在 OBJECT 里逛着',
    object, collection, exhibition,
    action,
    theme: archive.theme
  }
}

/** 在组件里使用：返回随路由与状态变化的响应式情境 */
export function useAiContext() {
  const route = useRoute()
  const archive = useArchiveStore()
  return {
    context: computed(() => buildAiContext(route, archive)),
    buildAiContext: () => buildAiContext(route, archive)
  }
}

/** 后端组装 system prompt 时可复用的情境摘要（前端仅用于展示调试，不发给模型） */
export function describeContext(ctx) {
  const bits = [ctx.pagePurpose]
  if (ctx.object) bits.push(`当前物件：${ctx.object.title}（${ctx.object.type}）`)
  if (ctx.collection) bits.push(`当前清单：${ctx.collection.title}`)
  if (ctx.exhibition) bits.push(`当前展览：${ctx.exhibition.title}`)
  if (ctx.action && ctx.action !== 'browsing') bits.push(`当前操作：${ctx.action}`)
  bits.push(`主题模式：${ctx.theme}`)
  return bits.join('；')
}
