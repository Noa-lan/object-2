<script setup>
import { ref, computed } from 'vue'
import { Heart, MessageCircle, Flag, Pencil, Trash2 } from 'lucide-vue-next'
import { useCommunity, fmtTime, openReport } from '@/composables/useCommunity'
import { useArchiveStore } from '@/stores/archive'
import { useRouter } from 'vue-router'
import CommentPanel from './CommentPanel.vue'

const props = defineProps({ post: { type: Object, required: true } })
const { store } = useCommunity()
const archive = useArchiveStore()
const router = useRouter()
const goAuthor = () => router.push(props.post.userId === 'me' ? '/app/profile' : { name: 'member', params: { id: props.post.userId } })
const editing = ref(false)
const editText = ref('')
const commentsOpen = ref(false)
const mine = computed(() => props.post.userId === 'me' || props.post.isOwner === true)
const liked = computed(() => !!props.post.liked || (props.post.likedBy || []).includes('me'))
const likes = computed(() => Number(props.post.likeCount) || (props.post.likedBy || []).length)

function startEdit() { editText.value = props.post.content; editing.value = true }
async function saveEdit() {
  const res = await store.updatePost(props.post.id, editText.value)
  if (res.ok) editing.value = false
}
function askDelete() {
  archive.openModal('confirm', {
    title: '收回这句？',
    message: '连同它下面的回应一起消失，不能撤销。',
    confirmLabel: '确认收回',
    onConfirm: () => store.deletePost(props.post.id)
  })
}
</script>

<template>
  <article class="thought">
    <div class="th-top">
      <button class="th-avatar" title="进入主页" @click="goAuthor"><img v-if="post.avatar" :src="post.avatar" alt="" /><template v-else>{{ (post.displayName || '?').slice(0, 1) }}</template></button>
      <button class="th-name" title="进入主页" @click="goAuthor">{{ post.displayName }}</button>
      <span class="th-time">{{ fmtTime(post.createdAt) }}</span>
      <span v-if="post.topic" class="th-topic">{{ post.topic }}</span>
    </div>

    <div v-if="editing" class="th-edit">
      <textarea v-model="editText" class="th-edit-input" maxlength="560" rows="3"></textarea>
      <div class="th-edit-actions">
        <span>{{ editText.length }} / 500</span>
        <button @click="editing = false">取消</button>
        <button class="primary" @click="saveEdit">保存</button>
      </div>
    </div>
    <p v-else class="th-content">{{ post.content }}</p>

    <div class="th-actions">
      <button :class="{ on: liked }" @click="store.toggleLike('post', post.id)">
        <Heart :size="13" :stroke-width="1.6" :fill="liked ? 'currentColor' : 'none'" />{{ likes || '' }} 喜欢
      </button>
      <button :class="{ on: commentsOpen }" @click="commentsOpen = !commentsOpen">
        <MessageCircle :size="13" :stroke-width="1.6" />{{ store.commentCount(post.id) || '' }} 回应
      </button>
      <button @click="openReport('post', post.id)"><Flag :size="13" :stroke-width="1.6" /> 举报</button>
      <template v-if="mine">
        <button @click="startEdit"><Pencil :size="13" :stroke-width="1.6" /> 编辑</button>
        <button class="danger" @click="askDelete"><Trash2 :size="13" :stroke-width="1.6" /> 删除</button>
      </template>
    </div>

    <transition name="cm-expand">
      <CommentPanel v-if="commentsOpen" :post-id="post.id" />
    </transition>
  </article>
</template>

<style scoped>
.thought { padding: 26px 0 22px; border-bottom: 1px solid var(--qr-line); }
.th-top { display: flex; align-items: center; gap: 10px; }
.th-avatar { width: 24px; height: 24px; flex-shrink: 0; display: grid; place-items: center; border-radius: 50%; background: var(--qr-line); color: var(--qr-ink-2); font-size: 11px; overflow: hidden; }
.th-avatar img { width: 100%; height: 100%; object-fit: cover; }
.th-name { font-size: 12px; font-weight: 600; color: var(--qr-ink); }
.th-avatar:hover, .th-name:hover { color: var(--qr-accent); box-shadow: 0 0 0 2px color-mix(in srgb, var(--qr-accent) 45%, transparent); }
.th-time { font-size: 10.5px; color: var(--qr-ink-3); }
.th-topic { margin-left: auto; font-size: 10px; letter-spacing: .06em; color: var(--qr-accent); }
.th-content { font-size: 14.5px; line-height: 1.95; color: var(--qr-ink); margin: 14px 0 16px; white-space: pre-wrap; word-break: break-word; }
.th-actions { display: flex; flex-wrap: wrap; gap: 20px; }
.th-actions button { display: inline-flex; align-items: center; gap: 5px; font-size: 10.5px; color: var(--qr-ink-3); transition: color 180ms; }
.th-actions button:hover { color: var(--qr-accent); }
.th-actions button.on { color: var(--qr-accent); }
.th-actions button.danger:hover { color: #c0523f; }
.th-edit { margin: 14px 0 16px; }
.th-edit-input { width: 100%; padding: 12px; border: 1px solid var(--qr-line); border-radius: var(--r-sm); background: var(--qr-bg); color: var(--qr-ink); font-size: 13px; line-height: 1.8; outline: none; resize: vertical; }
.th-edit-input:focus { border-color: var(--qr-accent); }
.th-edit-actions { display: flex; align-items: center; justify-content: flex-end; gap: 16px; margin-top: 8px; font-size: 10.5px; color: var(--qr-ink-3); }
.th-edit-actions span { margin-right: auto; }
.th-edit-actions button { color: var(--qr-ink-2); font-size: 11px; }
.th-edit-actions button.primary { color: var(--qr-accent); }
.cm-expand-enter-active, .cm-expand-leave-active { transition: opacity 260ms var(--ease), transform 260ms var(--ease-out); }
.cm-expand-enter-from, .cm-expand-leave-to { opacity: 0; transform: translateY(-6px); }
@media (max-width: 640px) { .th-content { font-size: 14px; } .th-actions { gap: 15px; } }
</style>
