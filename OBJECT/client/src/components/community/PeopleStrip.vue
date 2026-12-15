<script setup>
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowUpRight, MessageCircle, Users } from 'lucide-vue-next'
import { useSocialStore } from '@/stores/social'

const social = useSocialStore()
const router = useRouter()
const people = computed(() => social.members.slice(0, 6))
const go = (id) => router.push({ name: 'member', params: { id } })
onMounted(() => { social.loadMembers() })
</script>

<template>
  <section v-if="people.length" class="people-strip">
    <div class="ps-head">
      <div class="ps-title">
        <Users :size="14" :stroke-width="1.6" />
        <span>在这里认识人</span>
        <small>PEOPLE IN THE ROOM</small>
      </div>
      <div class="ps-actions">
        <button class="ps-msg" @click="router.push('/app/messages')">
          <MessageCircle :size="13" :stroke-width="1.7" /> 消息
          <i v-if="social.unreadTotal">{{ social.unreadTotal }}</i>
        </button>
        <button class="ps-all" @click="router.push('/app/people')">全部成员 <ArrowUpRight :size="13" :stroke-width="1.7" /></button>
      </div>
    </div>
    <div class="ps-row">
      <button v-for="m in people" :key="m.id" class="ps-person" :title="m.displayName" @click="go(m.id)">
        <span class="ps-avatar" :style="{ '--tone': m.color }">
          <img v-if="m.avatar" :src="m.avatar" :alt="m.displayName" />
          <span v-else class="ps-initial">{{ m.displayName.slice(0, 1) }}</span>
          <i v-if="m.following" class="ps-follow-dot"></i>
        </span>
        <span class="ps-name">{{ m.displayName }}</span>
        <span class="ps-count">{{ m.exhibitionCount }} 个展览</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.people-strip { padding: 30px 0 26px; border-bottom: 1px solid var(--qr-line); }
.ps-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.ps-title { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; color: var(--qr-ink); }
.ps-title small { font-size: 9px; letter-spacing: .18em; color: var(--qr-ink-3); font-weight: 400; margin-left: 4px; }
.ps-actions { display: flex; align-items: center; gap: 16px; }
.ps-msg, .ps-all { display: inline-flex; align-items: center; gap: 6px; font-size: 10.5px; letter-spacing: .06em; color: var(--qr-ink-2); transition: color 180ms; }
.ps-msg:hover, .ps-all:hover { color: var(--qr-accent); }
.ps-msg i { font-style: normal; min-width: 16px; height: 16px; padding: 0 4px; display: grid; place-items: center; border-radius: 100px; background: #3478f6; color: #fff; font-size: 9px; }
.ps-row { display: flex; gap: 22px; margin-top: 22px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: thin; }
.ps-person { flex: 0 0 auto; width: 76px; display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; }
.ps-avatar { position: relative; width: 56px; height: 56px; border-radius: 50%; padding: 3px; background: var(--qr-bg); box-shadow: 0 0 0 1.5px color-mix(in srgb, var(--tone) 70%, transparent); transition: transform 260ms var(--ease-out), box-shadow 260ms; display: grid; place-items: center; overflow: visible; }
.ps-avatar img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block; }
.ps-initial { width: 100%; height: 100%; border-radius: 50%; display: grid; place-items: center; background: color-mix(in srgb, var(--tone) 26%, var(--qr-bg)); color: color-mix(in srgb, var(--tone) 82%, #111); font-family: var(--font-brush); font-size: 22px; }
.ps-person:hover .ps-avatar { transform: translateY(-4px) scale(1.05); box-shadow: 0 0 0 2.5px var(--tone), 0 8px 18px rgba(0,0,0,.12); }
.ps-follow-dot { position: absolute; right: -1px; bottom: 2px; width: 13px; height: 13px; border-radius: 50%; background: #34c759; border: 2px solid var(--qr-bg); }
.ps-name { font-size: 11.5px; font-weight: 600; color: var(--qr-ink); }
.ps-count { font-size: 9px; color: var(--qr-ink-3); }
@media (max-width: 640px) { .ps-row { gap: 14px; } .ps-person { width: 66px; } }
</style>
