/* ============================================================
   useCommunity — 静室页面共用的轻包装：时间格式、举报对话框状态
   ============================================================ */
import { ref } from 'vue'
import { useCommunityStore } from '@/stores/community'
import { TOPICS, GUIDELINES, DAILY_QUESTIONS } from '@/data/communitySeed'

const activeReport = ref(null) // { targetType, targetId }

export function fmtTime(iso) {
  const t = new Date(iso).getTime()
  if (!t) return ''
  const diff = Date.now() - t
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`
  if (diff < 172800000) return '昨天'
  const d = new Date(t)
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`
}

export function openReport(targetType, targetId) { activeReport.value = { targetType, targetId } }
export function closeReport() { activeReport.value = null }
export function useReportState() { return activeReport }

export function useCommunity() {
  const store = useCommunityStore()
  return { store, fmtTime, topics: TOPICS, guidelines: GUIDELINES, dailyQuestions: DAILY_QUESTIONS }
}
