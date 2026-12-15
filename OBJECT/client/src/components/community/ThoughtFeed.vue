<script setup>
import { computed } from 'vue'
import { useCommunity } from '@/composables/useCommunity'
import ThoughtItem from './ThoughtItem.vue'
const { store } = useCommunity()
const minePending = computed(() => store.posts.filter(p => p.userId === 'me' && p.status === 'pending').length)
</script>

<template>
  <section class="feed">
    <div class="feed-bar">
      <div class="feed-sort">
        <button :class="{ on: store.sort === 'latest' }" @click="store.setSort('latest')">最新</button>
        <span class="slash">/</span>
        <button :class="{ on: store.sort === 'popular' }" @click="store.setSort('popular')">热门</button>
      </div>
      <span class="feed-count">共 {{ store.sortedPosts.length }} 句</span>
    </div>

    <p v-if="minePending" class="feed-pending">你有 {{ minePending }} 句正在待审核，没有出现在公开列表里。</p>

    <div v-if="store.pagedPosts.length" class="feed-list">
      <ThoughtItem v-for="p in store.pagedPosts" :key="p.id" :post="p" />
    </div>
    <div v-else class="feed-empty">这里还很安静。第一句可以留给你。</div>

    <div v-if="store.hasMore" class="feed-more">
      <button @click="store.loadMore()">再往下看一些 <span>↓</span></button>
      <small>第 {{ store.page }} / {{ Math.ceil(store.sortedPosts.length / store.pageSize) }} 页</small>
    </div>
    <p v-else-if="store.pagedPosts.length" class="feed-end">— 到底了，安静地停在这里 —</p>
  </section>
</template>

<style scoped>
.feed { padding-top: 26px; }
.feed-bar { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; margin-bottom: 6px; }
.feed-sort { display: flex; align-items: baseline; gap: 10px; }
.feed-sort button { font-size: 12px; letter-spacing: .06em; color: var(--qr-ink-3); transition: color 180ms; }
.feed-sort button.on { color: var(--qr-ink); font-weight: 600; }
.feed-sort button:hover { color: var(--qr-accent); }
.feed-sort .slash { color: var(--qr-line); }
.feed-count { font-size: 10.5px; color: var(--qr-ink-3); }
.feed-pending { font-size: 11px; color: var(--qr-accent); padding: 12px 0; border-bottom: 1px solid var(--qr-line); }
.feed-empty { padding: 70px 0; text-align: center; font-family: var(--font-display); font-size: 20px; color: var(--qr-ink-3); }
.feed-more { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 34px 0 10px; }
.feed-more button { font-size: 12px; letter-spacing: .08em; color: var(--qr-ink-2); border-bottom: 1px solid var(--qr-line); padding-bottom: 6px; transition: color 180ms, border-color 180ms; }
.feed-more button:hover { color: var(--qr-accent); border-color: var(--qr-accent); }
.feed-more button span { display: inline-block; margin-left: 6px; }
.feed-more small { font-size: 10px; color: var(--qr-ink-3); }
.feed-end { text-align: center; padding: 36px 0 0; font-size: 10.5px; letter-spacing: .1em; color: var(--qr-ink-3); }
</style>
