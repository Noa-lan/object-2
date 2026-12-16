<script setup>
import { ref, onMounted } from 'vue'
import { useCommunity } from '@/composables/useCommunity'
import LetterRain from '@/components/community/LetterRain.vue'
import QuietRoomHeader from '@/components/community/QuietRoomHeader.vue'
import DailyQuestion from '@/components/community/DailyQuestion.vue'
import ThoughtComposer from '@/components/community/ThoughtComposer.vue'
import ThoughtFeed from '@/components/community/ThoughtFeed.vue'
import ReportDialog from '@/components/community/ReportDialog.vue'
import PeopleStrip from '@/components/community/PeopleStrip.vue'

const { store } = useCommunity()
const composer = ref(null)
onMounted(() => { store.load() })
</script>

<template>
  <div class="quiet-room">
    <LetterRain />
    <div class="qr-inner">
      <QuietRoomHeader />
      <PeopleStrip />
      <DailyQuestion :question="store.dailyQuestion" @use="composer?.setContent($event)" />
      <ThoughtComposer ref="composer" />
      <ThoughtFeed />
      <footer class="qr-footer">
        <span>THE QUIET ROOM <i>·</i> A place for unfinished thoughts.</span>
        <span>有些想法不一定需要答案。</span>
      </footer>
    </div>
    <ReportDialog />
  </div>
</template>

<style scoped>
.quiet-room {
  background: var(--qr-bg); color: var(--qr-ink);
  margin: 0 calc(-1 * var(--page-pad)); padding: 0 var(--page-pad) 60px;
  min-height: calc(100vh - var(--topbar-h));
  transition: background-color var(--t-page) var(--ease), color var(--t-page) var(--ease);
}
.qr-inner { position: relative; z-index: 2; max-width: 760px; margin: 0 auto; }

.qr-footer { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 14px; padding: 46px 0 10px; font-size: 10px; letter-spacing: .1em; color: var(--qr-ink-3); }
.qr-footer i { font-style: normal; margin: 0 6px; }
.qr-footer span:last-child { font-family: var(--font-hand); font-size: 13px; letter-spacing: .04em; }
@media (max-width: 640px) { .quiet-room { padding-bottom: 40px; } }
</style>
