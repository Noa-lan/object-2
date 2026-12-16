<script setup>
import { computed } from 'vue'
import { Heart, Flag, Trash2 } from 'lucide-vue-next'
import { useCommunity, fmtTime, openReport } from '@/composables/useCommunity'
import { useRouter } from 'vue-router'
const { store } = useCommunity()
const router = useRouter()
const goAuthor = () => router.push(props.comment.userId === 'me' ? '/app/profile' : { name: 'member', params: { id: props.comment.userId } })
const props = defineProps({ comment: { type: Object, required: true }, isReply: { type: Boolean, default: false } })
const emit = defineEmits(['reply'])
const mine = computed(() => props.comment.userId === 'me' || props.comment.isOwner === true)
const liked = computed(() => !!props.comment.liked || (props.comment.likedBy || []).includes('me'))
const likes = computed(() => Number(props.comment.likeCount) || (props.comment.likedBy || []).length)
</script>

<template>
  <div class="cm-item" :class="{ reply: isReply }">
    <button class="cm-avatar" title="进入主页" @click="goAuthor"><img v-if="comment.avatar" :src="comment.avatar" alt="" /><template v-else>{{ (comment.displayName || '?').slice(0, 1) }}</template></button>
    <div class="cm-main">
      <div class="cm-meta">
        <strong>{{ comment.displayName }}</strong>
        <span>{{ fmtTime(comment.createdAt) }}</span>
        <span v-if="comment.status !== 'published'" class="cm-status">{{ comment.status === 'pending' ? '待审核' : comment.status }}</span>
      </div>
      <p class="cm-text">{{ comment.content }}</p>
      <div class="cm-actions">
        <button :class="{ on: liked }" @click="store.toggleLike('comment', comment.id)"><Heart :size="12" :stroke-width="1.7" :fill="liked ? 'currentColor' : 'none'" /> {{ likes || '' }} 喜欢</button>
        <button v-if="!isReply" @click="emit('reply', comment)">回复</button>
        <button @click="openReport('comment', comment.id)"><Flag :size="12" :stroke-width="1.6" /> 举报</button>
        <button v-if="mine" class="danger" @click="store.deleteComment(comment.id)"><Trash2 :size="12" :stroke-width="1.6" /> 删除</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cm-item { display: flex; gap: 10px; padding: 14px 0; border-bottom: 1px solid var(--qr-line); }
.cm-item.reply { padding-left: 26px; border-bottom: 0; border-left: 1px solid var(--qr-line); margin-left: 12px; }
.cm-avatar { width: 22px; height: 22px; flex-shrink: 0; display: grid; place-items: center; border-radius: 50%; background: var(--qr-line); color: var(--qr-ink-2); font-size: 10px; overflow: hidden; }
.cm-avatar img { width: 100%; height: 100%; object-fit: cover; }
.cm-avatar:hover { box-shadow: 0 0 0 2px color-mix(in srgb, var(--qr-accent) 45%, transparent); }
.cm-main { flex: 1; min-width: 0; }
.cm-meta { display: flex; align-items: baseline; gap: 10px; font-size: 11px; }
.cm-meta strong { font-weight: 600; color: var(--qr-ink); }
.cm-meta span { color: var(--qr-ink-3); font-size: 10px; }
.cm-status { color: var(--qr-accent) !important; }
.cm-text { font-size: 12.5px; line-height: 1.85; color: var(--qr-ink); margin: 5px 0 7px; white-space: pre-wrap; word-break: break-word; }
.cm-actions { display: flex; flex-wrap: wrap; gap: 16px; }
.cm-actions button { display: inline-flex; align-items: center; gap: 4px; font-size: 10px; color: var(--qr-ink-3); transition: color 180ms; }
.cm-actions button:hover { color: var(--qr-accent); }
.cm-actions button.on { color: var(--qr-accent); }
.cm-actions button.danger:hover { color: #c0523f; }
</style>
