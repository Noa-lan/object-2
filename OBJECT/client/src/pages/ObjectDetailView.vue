<script setup>
import { computed } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { ArrowLeft, ArrowUpRight, Pencil, Trash2, ExternalLink, Plus, Star, Layers, Images, Quote } from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import ObjectCard from '@/components/ObjectCard.vue'

const store = useArchiveStore()
const route = useRoute()
const router = useRouter()
const object = computed(() => store.objectById(route.params.id))
const collections = computed(() => object.value ? store.collectionsForObject(object.value.id) : [])
const exhibitions = computed(() => object.value ? store.exhibitionsForObject(object.value.id) : [])
const memories = computed(() => object.value ? store.memories.filter(m => m.objectId === object.value.id) : [])
const related = computed(() => object.value ? store.objects.filter(o => o.id !== object.value.id && (o.type === object.value.type || o.tags.some(t => object.value.tags.includes(t)))).slice(0, 4) : [])
const stars = computed(() => '★'.repeat(Math.round(object.value?.rating || 0)) + '☆'.repeat(Math.max(0, 5 - Math.round(object.value?.rating || 0))))
const fmt = (d) => d ? new Date(d).toLocaleDateString('zh-CN', { day: '2-digit', month: 'long', year: 'numeric' }) : ''

function shredObject() {
  store.openModal('shredder', {
    id: object.value.id,
    modalTitle: '碎纸机',
    modalSubtitle: '删除物件 · 不可撤销',
    title: object.value.title,
    no: object.value.no,
    type: object.value.type,
    cover: object.value.cover,
    meta: `${object.value.creator || '个人记录'}${object.value.year ? ' · ' + object.value.year : ''}`,
    confirmLabel: '送入碎纸机',
    onConfirm: () => { store.deleteObject(object.value.id); router.push('/app/archive') }
  })
}
</script>

<template>
  <div v-if="object" class="detail">
    <div class="detail-nav reveal">
      <button class="back-link" @click="router.back()"><ArrowLeft :size="15" :stroke-width="1.6" /> 返回档案库</button>
      <div class="detail-actions">
        <button class="btn btn-sm" @click="store.openModal('add-to-collection', { objectId: object.id })"><Plus :size="14" :stroke-width="1.8" /><span>加入清单</span></button>
        <button class="btn btn-sm" @click="store.openModal('object', { id: object.id })"><Pencil :size="13" :stroke-width="1.7" /><span>编辑</span></button>
        <button class="icon-btn danger" title="送进碎纸机" @click="shredObject"><Trash2 :size="16" :stroke-width="1.6" /></button>
      </div>
    </div>

    <div class="detail-grid">
      <div class="detail-visual reveal" v-parallax="0.5">
        <div class="detail-img media" data-cursor="ZOOM">
          <img :src="object.cover" :alt="object.title" />
        </div>
        <div class="visual-caption">
          <span>OBJECT NO. {{ object.no }}</span>
          <span>{{ object.type.toUpperCase() }} <span class="divider-dot">·</span> {{ object.aspect.toUpperCase() }} PLATE</span>
        </div>
      </div>

      <div class="detail-info reveal" :data-reveal-delay="80">
        <span class="eyebrow">个人记录 <span class="divider-dot">/</span> {{ object.type.toUpperCase() }}</span>
        <h1 class="display">{{ object.title }}</h1>
        <p class="detail-byline display-italic">{{ object.creator }}<span v-if="object.year"> · {{ object.year }}</span></p>

        <div class="detail-meta">
          <div><span class="eyebrow">评分</span><p class="stars">{{ stars }} <small>{{ object.rating || '—' }} / 5</small></p></div>
          <div><span class="eyebrow">已收藏</span><p>{{ fmt(object.collectedAt) }}</p></div>
          <div><span class="eyebrow">加入于</span><p>{{ fmt(object.createdAt) }}</p></div>
        </div>

        <hr class="hairline" />
        <section class="info-block">
          <span class="eyebrow">描述</span>
          <p class="body-copy">{{ object.description || '还没有添加描述。' }}</p>
        </section>

        <section v-if="object.sourceUrl" class="info-block">
          <span class="eyebrow">来源</span>
          <a :href="object.sourceUrl" target="_blank" rel="noreferrer" class="source-link">
            <span>{{ object.sourceLabel || object.sourceUrl }}</span><ExternalLink :size="14" :stroke-width="1.6" />
          </a>
        </section>

        <section class="info-block">
          <span class="eyebrow">标签</span>
          <div class="tag-row">
            <span v-for="t in object.tags" :key="t" class="tag">#{{ t }}</span>
            <span v-if="!object.tags.length" class="meta">还没有标签</span>
          </div>
        </section>

        <blockquote v-if="object.note" class="memory-quote">
          <Quote :size="20" :stroke-width="1.3" />
          <div><span class="eyebrow">私人记忆笔记</span><p>{{ object.note }}</p></div>
        </blockquote>

        <section v-if="memories.length" class="info-block">
          <span class="eyebrow">附着的记忆</span>
          <RouterLink v-for="m in memories" :key="m.id" to="/app/memories" class="mem-line">
            <span>{{ m.date }}</span><span class="truncate">{{ m.content }}</span><ArrowUpRight :size="13" :stroke-width="1.6" />
          </RouterLink>
        </section>

        <section v-if="collections.length || exhibitions.length" class="info-block relations">
          <span class="eyebrow">出现在</span>
          <div class="rel-list">
            <RouterLink v-for="c in collections" :key="c.id" :to="`/app/collections/${c.id}`" class="rel-item"><Layers :size="15" :stroke-width="1.5" />{{ c.title }}<ArrowUpRight :size="13" /></RouterLink>
            <RouterLink v-for="e in exhibitions" :key="e.id" :to="`/app/exhibitions/${e.id}/edit`" class="rel-item"><Images :size="15" :stroke-width="1.5" />{{ e.title }}<ArrowUpRight :size="13" /></RouterLink>
          </div>
        </section>
      </div>
    </div>

    <section v-if="related.length" class="related reveal">
      <div class="section-head"><div><span class="eyebrow">也许你也喜欢</span><h2 class="display">相关物件</h2></div></div>
      <div class="related-grid"><ObjectCard v-for="(o, i) in related" :key="o.id" :object="o" :delay="i * 60" /></div>
    </section>
  </div>

  <div v-else class="detail-missing">
    <h1 class="display">没有找到这件物件</h1>
    <p class="body-copy">它可能已经从档案里移除了。</p>
    <RouterLink to="/app/archive" class="btn">返回档案库 <ArrowUpRight :size="14" /></RouterLink>
  </div>
</template>

<style scoped>
.detail { padding-top: 34px; }
.detail-nav { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-bottom: 26px; flex-wrap: wrap; }
.back-link { display: inline-flex; align-items: center; gap: 9px; font-size: 10px; font-weight: 600; letter-spacing: 0.16em; color: var(--text-2); transition: color var(--t-micro), gap var(--t-micro); }
.back-link:hover { color: var(--accent); gap: 13px; }
.detail-actions { display: flex; align-items: center; gap: 8px; }
.danger:hover { color: var(--accent); border-color: var(--accent); }
.detail-grid { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: clamp(36px, 5vw, 88px); }
.detail-visual { position: sticky; top: calc(var(--topbar-h) + 30px); align-self: flex-start; }
.detail-img { border: 1px solid var(--border-soft); border-radius: var(--r-sm); aspect-ratio: 4 / 5; }
.detail-img img { transform: scale(1.01) translate(calc(var(--px, 0) * -7px), calc(var(--py, 0) * -7px)); }
.detail-visual:hover .detail-img img { transform: scale(1.045) translate(calc(var(--px, 0) * -10px), calc(var(--py, 0) * -10px)); }
.visual-caption { display: flex; justify-content: space-between; gap: 12px; margin-top: 12px; font-size: 9px; letter-spacing: 0.16em; color: var(--text-3); }
.detail-info h1 { font-size: clamp(46px, 5.4vw, 82px); line-height: 0.99; margin: 16px 0 4px; }
.detail-byline { font-size: 21px; color: var(--text-2); }
.detail-meta { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin: 34px 0; }
.detail-meta p { font-size: 12px; margin-top: 7px; }
.detail-meta .stars { color: var(--accent); letter-spacing: 0.1em; font-size: 13px; }
.detail-meta .stars small { color: var(--text-3); font-size: 10px; letter-spacing: 0.04em; }
.info-block { margin: 26px 0; }
.info-block > .eyebrow { display: block; margin-bottom: 11px; }
.body-copy { max-width: 620px; }
.source-link { display: inline-flex; align-items: center; gap: 10px; font-size: 12.5px; color: var(--accent); border-bottom: 1px solid var(--accent-line); padding-bottom: 4px; transition: gap var(--t-micro); }
.source-link:hover { gap: 15px; }
.tag-row { display: flex; flex-wrap: wrap; gap: 7px; }
.memory-quote { display: flex; gap: 16px; margin: 30px 0; padding: 24px; background: var(--surface); border-left: 2px solid var(--accent); border-radius: 0 var(--r-sm) var(--r-sm) 0; }
.memory-quote > svg { color: var(--accent); flex-shrink: 0; }
.memory-quote p { font-family: var(--font-display); font-style: italic; font-size: 21px; line-height: 1.5; margin-top: 8px; }
.mem-line { display: flex; align-items: center; gap: 14px; padding: 10px 0; border-bottom: 1px solid var(--border-soft); font-size: 11.5px; color: var(--text-2); transition: color var(--t-micro); }
.mem-line span:first-child { font-size: 10px; letter-spacing: 0.08em; color: var(--text-3); flex-shrink: 0; }
.mem-line svg { margin-left: auto; flex-shrink: 0; }
.mem-line:hover { color: var(--accent); }
.rel-list { display: flex; flex-direction: column; gap: 8px; }
.rel-item { display: flex; align-items: center; gap: 10px; padding: 11px 13px; border: 1px solid var(--border-soft); border-radius: var(--r-sm); font-size: 12px; transition: all var(--t-micro); }
.rel-item svg:first-child { color: var(--accent); }
.rel-item svg:last-child { margin-left: auto; color: var(--text-3); }
.rel-item:hover { border-color: var(--accent); background: var(--accent-soft); }
.related { margin-top: 92px; padding-top: 38px; border-top: 1px solid var(--border-soft); }
.related-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px; }
.detail-missing { padding: 120px 0; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 18px; }
.detail-missing h1 { font-size: 54px; }

@media (max-width: 1000px) {
  .detail-grid { grid-template-columns: minmax(0, 1fr); gap: 40px; }
  .detail-visual { position: static; }
  .detail-img { aspect-ratio: 16 / 10; }
  .related-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 560px) {
  .detail-actions .btn span { display: none; }
  .detail-actions .btn { width: 32px; padding: 0; }
  .detail-meta { grid-template-columns: 1fr 1fr; row-gap: 22px; }
  .memory-quote { padding: 18px; }
  .memory-quote p { font-size: 18px; }
}
</style>
