<script setup>
import { ref, computed, nextTick, onMounted } from 'vue'
import { X } from 'lucide-vue-next'
import { useCommunity } from '@/composables/useCommunity'
import CommentItem from './CommentItem.vue'
const props = defineProps({ postId: { type: String, required: true } })
const { store } = useCommunity()

const text = ref('')
const replyTo = ref(null)
const notice = ref('')
const el = ref(null)
const list = computed(() => store.commentsFor(props.postId))
const top = computed(() => list.value.filter(c => !c.parentId))
const repliesOf = (id) => list.value.filter(c => c.parentId === id)
onMounted(() => { store.loadComments(props.postId) })

function onReply(c) {
  replyTo.value = c
  nextTick(() => el.value?.focus())
}
async function submit() {
  const res = await store.addComment({
    postId: props.postId,
    parentId: replyTo.value?.id || null,
    content: text.value
  })
  if (!res.ok) { notice.value = res.reason; return }
  notice.value = res.screened ? res.reason : ''
  text.value = ''; replyTo.value = null
}
</script>

<template>
  <div class="cm-panel">
    <div v-if="top.length" class="cm-list">
      <div v-for="c in top" :key="c.id" class="cm-thread">
        <CommentItem :comment="c" @reply="onReply" />
        <CommentItem v-for="r in repliesOf(c.id)" :key="r.id" :comment="r" is-reply @reply="onReply" />
      </div>
    </div>
    <p v-else class="cm-empty">还没有人回应。留一句也可以。</p>

    <div class="cm-compose">
      <span v-if="replyTo" class="cm-reply-to">回复 {{ replyTo.displayName }} <button @click="replyTo = null"><X :size="11" /></button></span>
      <div class="cm-input-row">
        <input
          ref="el" v-model="text" class="cm-input" maxlength="300"
          :placeholder="replyTo ? '写一句回复…' : '写一句回应…'"
          @keydown.enter="submit"
        />
        <button class="cm-send" :disabled="!text.trim()" @click="submit">发出</button>
      </div>
      <p v-if="notice" class="cm-notice">{{ notice }}</p>
    </div>
  </div>
</template>

<style scoped>
.cm-panel { padding: 4px 0 18px 0; border-top: 1px solid var(--qr-line); }
.cm-list { margin-top: 2px; }
.cm-thread:last-child .cm-item:last-child { border-bottom: 0; }
.cm-empty { font-size: 11.5px; color: var(--qr-ink-3); padding: 18px 0 4px; }
.cm-compose { margin-top: 12px; padding-left: 0; }
.cm-reply-to { display: inline-flex; align-items: center; gap: 6px; font-size: 10.5px; color: var(--qr-accent); margin-bottom: 6px; }
.cm-reply-to button { display: inline-flex; color: var(--qr-ink-3); }
.cm-input-row { display: flex; align-items: center; gap: 10px; border-bottom: 1px solid var(--qr-line); }
.cm-input { flex: 1; padding: 9px 0; border: 0; outline: none; background: transparent; font-size: 12.5px; color: var(--qr-ink); }
.cm-input::placeholder { color: var(--qr-ink-3); }
.cm-send { font-size: 11px; color: var(--qr-accent); flex-shrink: 0; }
.cm-send:disabled { opacity: .35; cursor: not-allowed; }
.cm-notice { font-size: 10.5px; color: var(--qr-accent); margin-top: 8px; line-height: 1.7; }
</style>
