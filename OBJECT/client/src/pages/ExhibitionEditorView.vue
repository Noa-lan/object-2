<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import {
  ArrowLeft, ArrowUpRight, Plus, Eye, Copy, GripVertical, ArrowUp, ArrowDown, X,
  Grid2X2, AlignLeft, Save, EyeOff, Check, ExternalLink, Music2
} from 'lucide-vue-next'
import { useArchiveStore } from '@/stores/archive'
import CoverPicker from '@/components/CoverPicker.vue'
import AudioPicker from '@/components/AudioPicker.vue'
import EmptyState from '@/components/EmptyState.vue'

const store = useArchiveStore()
const route = useRoute()
const router = useRouter()
const exhibition = computed(() => store.exhibitionById(route.params.id))
const draft = ref({ title: '', subtitle: '', description: '', cover: '' })
watch(exhibition, (e) => { if (e) draft.value = { title: e.title, subtitle: e.subtitle, description: e.description, cover: e.cover } }, { immediate: true })
const items = computed(() => exhibition.value ? exhibition.value.objectIds.map(id => store.objectById(id)).filter(Boolean) : [])
const dragFrom = ref(-1), dragOver = ref(-1)

function saveMeta() {
  if (!draft.value.title.trim()) { store.toast('展览得先有个标题', 'info'); return }
  store.updateExhibition(route.params.id, draft.value)
}
function setLayout(l) { store.updateExhibition(route.params.id, { layout: l }); store.toast(`${l === 'editorial' ? '杂志版式' : '画廊版式'} layout applied`) }
function onDrop(e, index) {
  e.preventDefault()
  if (dragFrom.value >= 0 && dragFrom.value !== index) store.reorderExhibition(route.params.id, dragFrom.value, index)
  dragFrom.value = -1; dragOver.value = -1
}
function move(from, to) { if (to >= 0 && to < items.value.length) store.reorderExhibition(route.params.id, from, to) }
function remove(oid) {
  const e = store.exhibitionById(route.params.id)
  e.objectIds = e.objectIds.filter(x => x !== oid)
  e.updatedAt = new Date().toISOString().slice(0, 10)
  store.snapshot(); store.toast('已从展览移除')
}
function togglePublish() {
  const e = exhibition.value
  if (e.visibility === 'private' && !items.value.length) { store.toast('至少放一件展品再公开', 'info'); return }
  store.setExhibitionVisibility(e.id, e.visibility === 'public' ? 'private' : 'public')
}
function preview() {
  window.location.hash = `#/exhibition/${exhibition.value.slug}?preview=1`
}
function copyLink() {
  const url = `${window.location.origin}${window.location.pathname}#/exhibition/${exhibition.value.slug}`
  navigator.clipboard?.writeText(url).then(
    () => store.toast('公开链接已复制'), () => store.toast('复制失败', 'info')
  )
}
function setAudio(audio) { store.setExhibitionAudio(route.params.id, audio) }
function toSound() { document.getElementById('sound-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }
</script>

<template>
  <div v-if="exhibition" class="editor">
    <div class="editor-top reveal">
      <div class="et-left">
        <button class="back-link" @click="router.back()"><ArrowLeft :size="15" :stroke-width="1.6" /> 展览</button>
        <span class="status" :class="{ public: exhibition.visibility === 'public' }"><span class="dot"></span>{{ exhibition.visibility === 'public' ? '已公开' : '私密草稿' }}</span>
      </div>
      <div class="et-actions">
        <button class="btn btn-sm" @click="toSound" title="给这间展厅配一首歌"><Music2 :size="14" :stroke-width="1.7" /><span>展厅声音</span></button>
        <button class="btn btn-sm" @click="preview"><Eye :size="14" :stroke-width="1.7" /><span>预览</span></button>
        <button v-if="exhibition.visibility === 'public'" class="btn btn-sm" @click="copyLink"><Copy :size="13" :stroke-width="1.7" /><span>复制链接</span></button>
        <button class="btn btn-sm" @click="togglePublish">
          <EyeOff v-if="exhibition.visibility === 'public'" :size="14" :stroke-width="1.7" /><ArrowUpRight v-else :size="14" :stroke-width="1.7" />
          <span>{{ exhibition.visibility === 'public' ? '设为私密' : '公开发布' }}</span>
        </button>
      </div>
    </div>

    <div class="editor-grid">
      <div class="editor-panel">
        <section class="panel-block reveal">
          <div class="panel-head"><span class="eyebrow">01 / 展览信息</span><h2 class="display">怎么介绍它</h2></div>
          <div class="form-grid">
            <div class="field span-2"><label>标题</label><input v-model="draft.title" class="input" placeholder="展览标题" /></div>
            <div class="field span-2"><label>副标题</label><input v-model="draft.subtitle" class="input" placeholder="一句定调的话" /></div>
            <div class="field span-2"><label>前言</label><textarea v-model="draft.description" class="textarea" placeholder="在开始之前，想让看展的人知道什么？"></textarea></div>
            <div class="field span-2"><label>封面图片</label><CoverPicker v-model="draft.cover" /></div>
          </div>
          <button class="btn btn-primary btn-sm save-btn" @click="saveMeta"><Save :size="13" :stroke-width="1.8" /> 保存修改</button>
        </section>

        <section class="panel-block reveal">
          <div class="panel-head"><span class="eyebrow">02 / 呈现方式</span><h2 class="display">版式</h2></div>
          <div class="layout-options">
            <button class="layout-opt" :class="{ on: exhibition.layout === 'gallery' }" @click="setLayout('gallery')">
              <Grid2X2 :size="20" :stroke-width="1.4" />
              <span><strong>画廊版式</strong><small>以图片为主，均衡网格</small></span>
              <Check v-if="exhibition.layout === 'gallery'" :size="15" class="lo-check" />
            </button>
            <button class="layout-opt" :class="{ on: exhibition.layout === 'editorial' }" @click="setLayout('editorial')">
              <AlignLeft :size="20" :stroke-width="1.4" />
              <span><strong>杂志版式</strong><small>大图与叙事段落</small></span>
              <Check v-if="exhibition.layout === 'editorial'" :size="15" class="lo-check" />
            </button>
          </div>
        </section>

        <section class="panel-block reveal">
          <div class="panel-head row" style="justify-content:space-between; align-items:flex-end">
            <div><span class="eyebrow">03 / 展品与顺序</span><h2 class="display">展品</h2></div>
            <button class="btn btn-sm" @click="store.openModal('pick-objects', { target: 'exhibition', id: exhibition.id })"><Plus :size="14" :stroke-width="1.8" /> 添加物件</button>
          </div>
          <div v-if="items.length" class="order-list">
            <div v-for="(o, i) in items" :key="o.id" class="order-item"
                 :class="{ dragging: dragFrom === i, 'drag-over': dragOver === i }"
                 draggable="true"
                 @dragstart="dragFrom = i" @dragend="dragFrom = -1; dragOver = -1"
                 @dragover.prevent="dragOver = i" @dragleave="dragOver = -1" @drop="onDrop($event, i)">
              <span class="order-no">{{ String(i + 1).padStart(2, '0') }}</span>
              <GripVertical :size="15" :stroke-width="1.5" class="grip" />
              <img :src="o.cover" alt="" class="order-thumb" loading="lazy" />
              <span class="order-text"><strong>{{ o.title }}</strong><small>{{ o.type }} · NO. {{ o.no }}</small></span>
              <span class="order-actions">
                <button class="icon-btn" :disabled="i === 0" title="上移" @click="move(i, i - 1)"><ArrowUp :size="13" /></button>
                <button class="icon-btn" :disabled="i === items.length - 1" title="下移" @click="move(i, i + 1)"><ArrowDown :size="13" /></button>
                <button class="icon-btn" title="移除" @click="remove(o.id)"><X :size="14" /></button>
              </span>
            </div>
          </div>
          <EmptyState v-else title="还没有物件" text="从档案里挑几件东西，把展览搭起来。" action="添加物件" @action="store.openModal('pick-objects', { target: 'exhibition', id: exhibition.id })" />
        </section>

        <section id="sound-section" class="panel-block reveal">
          <div class="panel-head"><span class="eyebrow">04 / 展厅声音</span><h2 class="display">这间房里放什么</h2></div>
          <p class="ap-intro">每个展览可以有自己的一首歌，也可以什么都不放。走进去的时候，声音会跟着这一页慢慢起来。</p>
          <AudioPicker :exhibition="exhibition" @change="setAudio" @toast="store.toast($event)" />
        </section>
      </div>

      <div class="preview-pane reveal" :data-reveal-delay="100">
        <div class="preview-bar">
          <span>实时预览</span>
          <span>{{ exhibition.layout === 'editorial' ? '杂志版式' : '画廊版式' }}</span>
          <ExternalLink :size="13" :stroke-width="1.6" class="pb-icon" @click="preview" />
        </div>
        <div class="preview-canvas">
          <div class="pv-cover media"><img :src="draft.cover || exhibition.cover" alt="" /></div>
          <div class="pv-head">
            <span class="eyebrow">展览</span>
            <h3 class="display">{{ draft.title || '未命名的展览' }}</h3>
            <p class="display-italic">{{ draft.subtitle }}</p>
            <p class="pv-intro">{{ draft.description }}</p>
          </div>
          <div v-if="exhibition.layout === 'gallery'" class="pv-gallery">
            <div v-for="o in items" :key="o.id" class="pv-item"><img :src="o.cover" alt="" loading="lazy" /><span>{{ o.title }}</span></div>
          </div>
          <div v-else class="pv-editorial">
            <div v-for="(o, i) in items" :key="o.id" class="pv-chapter">
              <span class="pv-chapter-no">CHAPTER {{ String(i + 1).padStart(2, '0') }}</span>
              <img :src="o.cover" alt="" loading="lazy" />
              <h4 class="display">{{ o.title }}</h4>
              <p>{{ o.description }}</p>
            </div>
          </div>
          <div v-if="!items.length" class="pv-empty">添加物件 to see the {{ exhibition.layout }} layout here.</div>
          <div class="pv-foot">OBJECT. <span>·</span> CURATED BY {{ store.user.displayName.toUpperCase() }}</div>
        </div>
      </div>
    </div>
  </div>
  <div v-else class="detail-missing"><h1 class="display">没有找到这场展览</h1><RouterLink to="/app/exhibitions" class="btn">返回展览</RouterLink></div>
</template>

<style scoped>
.editor { padding-top: 34px; }
.editor-top { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding-bottom: 24px; border-bottom: 1px solid var(--border-soft); flex-wrap: wrap; }
.et-left, .et-actions { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.back-link { display: inline-flex; align-items: center; gap: 9px; font-size: 10px; font-weight: 600; letter-spacing: 0.16em; color: var(--text-2); transition: color var(--t-micro), gap var(--t-micro); }
.back-link:hover { color: var(--accent); gap: 13px; }
.et-left .status { padding-left: 16px; border-left: 1px solid var(--border-soft); }
.editor-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 0.92fr); gap: clamp(28px, 4vw, 64px); padding-top: 34px; align-items: start; }
.panel-block { padding-bottom: 40px; margin-bottom: 40px; border-bottom: 1px solid var(--border-soft); }
.panel-head { margin-bottom: 24px; }
.panel-head h2 { font-size: 34px; margin-top: 6px; }
.ap-intro { font-size: 11.5px; line-height: 1.85; color: var(--text-3); margin: -8px 0 22px; }
.save-btn { margin-top: 22px; }
.layout-options { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.layout-opt { position: relative; display: flex; align-items: flex-start; gap: 12px; padding: 16px; text-align: left; border: 1px solid var(--border-soft); border-radius: var(--r-sm); background: var(--surface); color: var(--text-2); transition: all var(--t-micro); }
.layout-opt:hover { border-color: var(--border-strong); }
.layout-opt.on { border-color: var(--accent); background: var(--accent-soft); color: var(--text); }
.layout-opt > svg:first-child { color: var(--accent); margin-top: 2px; flex-shrink: 0; }
.layout-opt span { display: flex; flex-direction: column; gap: 4px; }
.layout-opt strong { font-size: 12.5px; font-weight: 600; }
.layout-opt small { font-size: 10.5px; color: var(--text-3); line-height: 1.5; }
.lo-check { position: absolute; right: 12px; top: 12px; color: var(--accent); }
.order-list { border-top: 1px solid var(--border-soft); }
.order-item { display: flex; align-items: center; gap: 12px; padding: 10px 6px; border-bottom: 1px solid var(--border-soft); cursor: grab; transition: background var(--t-micro), opacity var(--t-micro), box-shadow var(--t-micro); }
.order-item:hover { background: var(--accent-soft); }
.order-item.dragging { opacity: 0.4; }
.order-item.drag-over { box-shadow: inset 0 2px 0 var(--accent); }
.order-no { font-family: var(--font-display); font-size: 20px; color: var(--text-3); width: 28px; flex-shrink: 0; }
.grip { color: var(--text-3); flex-shrink: 0; }
.order-thumb { width: 48px; height: 48px; object-fit: cover; border-radius: 2px; flex-shrink: 0; filter: var(--img-filter); }
.order-text { display: flex; flex-direction: column; min-width: 0; flex: 1; }
.order-text strong { font-size: 12.5px; font-weight: 500; }
.order-text small { font-size: 9.5px; color: var(--text-3); }
.order-actions { display: flex; gap: 1px; flex-shrink: 0; }
.order-actions .icon-btn:disabled { opacity: 0.25; }

.preview-pane { position: sticky; top: calc(var(--topbar-h) + 24px); border: 1px solid var(--border-soft); border-radius: var(--r-sm); background: var(--surface); overflow: hidden; box-shadow: var(--shadow); }
.preview-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 11px 16px; background: var(--bg-2); border-bottom: 1px solid var(--border-soft); font-size: 9px; font-weight: 600; letter-spacing: 0.16em; color: var(--text-3); }
.pb-icon { cursor: pointer; color: var(--accent); }
.preview-canvas { max-height: min(76vh, 900px); overflow: auto; background: var(--bg); padding: 0 0 26px; }
.pv-cover { aspect-ratio: 16 / 9; }
.pv-cover img { transform: none; }
.pv-head { padding: 26px 26px 22px; text-align: center; }
.pv-head h3 { font-size: 38px; line-height: 1.05; margin: 10px 0 4px; }
.pv-head .display-italic { font-size: 16px; color: var(--text-2); }
.pv-intro { font-size: 11.5px; line-height: 1.8; color: var(--text-3); margin: 16px auto 0; max-width: 420px; }
.pv-gallery { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; padding: 0 20px; }
.pv-item { display: flex; flex-direction: column; gap: 5px; }
.pv-item img { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; filter: var(--img-filter); }
.pv-item span { font-family: var(--font-display); font-size: 12px; line-height: 1.2; }
.pv-editorial { padding: 0 26px; }
.pv-chapter { padding: 26px 0; border-top: 1px solid var(--border-soft); }
.pv-chapter-no { font-size: 8.5px; letter-spacing: 0.2em; color: var(--accent); }
.pv-chapter img { width: 100%; aspect-ratio: 3 / 2; object-fit: cover; margin: 12px 0; filter: var(--img-filter); }
.pv-chapter h4 { font-size: 27px; }
.pv-chapter p { font-size: 11px; line-height: 1.7; color: var(--text-3); margin-top: 8px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.pv-empty { padding: 30px; text-align: center; font-size: 11px; color: var(--text-3); }
.pv-foot { text-align: center; margin-top: 30px; font-size: 9px; letter-spacing: 0.2em; color: var(--text-3); }
.pv-foot span { color: var(--accent); }
.detail-missing { padding: 120px 0; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 18px; }
.detail-missing h1 { font-size: 54px; }

@media (max-width: 1080px) {
  .editor-grid { grid-template-columns: 1fr; }
  .preview-pane { position: static; }
}
@media (max-width: 620px) {
  .et-actions .btn span { display: none; }
  .et-actions .btn { width: 32px; padding: 0; }
  .layout-options { grid-template-columns: 1fr; }
  .order-no, .grip { display: none; }
  .panel-head h2 { font-size: 28px; }
}
</style>
