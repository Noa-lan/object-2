<script setup>
import { ref, watch } from 'vue'
import { X } from 'lucide-vue-next'
import { useCommunity, useReportState, closeReport } from '@/composables/useCommunity'
const { store } = useCommunity()
const active = useReportState()
const REASONS = ['骚扰或人身攻击', '泄露私人信息', '威胁或危险内容', '垃圾信息与广告', '其他不合适的内容']
const reason = ref(REASONS[0])
const note = ref('')
const err = ref('')
watch(active, () => { reason.value = REASONS[0]; note.value = ''; err.value = '' })

async function submit() {
  const res = await store.report({
    targetType: active.value.targetType,
    targetId: active.value.targetId,
    reason: reason.value + (note.value.trim() ? ` · ${note.value.trim()}` : '')
  })
  if (!res.ok) { err.value = res.reason; return }
  closeReport()
}
</script>

<template>
  <transition name="fade">
    <div v-if="active" class="rd-backdrop" @click.self="closeReport()">
      <div class="rd-panel" role="dialog" aria-label="举报内容">
        <div class="rd-head"><strong>举报</strong><button aria-label="关闭" @click="closeReport()"><X :size="16" :stroke-width="1.6" /></button></div>
        <p class="rd-desc">我们会看到这条记录，不会把你在这里的身份公开。</p>
        <div class="rd-reasons">
          <label v-for="r in REASONS" :key="r" :class="{ on: reason === r }">
            <input type="radio" :value="r" v-model="reason" /> <span>{{ r }}</span>
          </label>
        </div>
        <textarea v-model="note" class="rd-note" rows="2" maxlength="200" placeholder="补充说明（可选）"></textarea>
        <p v-if="err" class="rd-err">{{ err }}</p>
        <div class="rd-foot"><button @click="closeReport()">取消</button><button class="primary" @click="submit">提交举报</button></div>
      </div>
    </div>
  </transition>
</template>

<style scoped>
.rd-backdrop { position: fixed; inset: 0; z-index: 7000; background: rgba(16,15,13,.45); backdrop-filter: blur(3px); display: grid; place-items: center; padding: 20px; }
html[data-theme='night'] .rd-backdrop { background: rgba(4,5,8,.72); }
.rd-panel { width: min(100%, 400px); padding: 26px; background: var(--surface); border: 1px solid var(--border-soft); border-radius: var(--r-md); box-shadow: var(--shadow-hover); }
.rd-head { display: flex; align-items: center; justify-content: space-between; }
.rd-head strong { font-family: var(--font-display); font-size: 26px; font-weight: 400; }
.rd-head button { color: var(--text-3); }
.rd-head button:hover { color: var(--accent); }
.rd-desc { font-size: 12px; line-height: 1.8; color: var(--text-2); margin: 8px 0 18px; }
.rd-reasons { display: flex; flex-direction: column; gap: 2px; }
.rd-reasons label { display: flex; align-items: center; gap: 10px; padding: 8px 2px; font-size: 12.5px; color: var(--text-2); cursor: pointer; }
.rd-reasons label.on { color: var(--accent); }
.rd-reasons input { accent-color: var(--accent); }
.rd-note { width: 100%; margin-top: 14px; padding: 10px 12px; border: 1px solid var(--border-soft); border-radius: var(--r-sm); background: var(--surface); color: var(--text); font-size: 12px; outline: none; resize: vertical; }
.rd-note:focus { border-color: var(--accent); }
.rd-err { font-size: 11px; color: #c0523f; margin-top: 8px; }
.rd-foot { display: flex; justify-content: flex-end; gap: 18px; margin-top: 20px; }
.rd-foot button { font-size: 11px; letter-spacing: .08em; color: var(--text-2); }
.rd-foot button.primary { color: var(--accent); font-weight: 600; }
</style>
