<script setup>
import { computed } from 'vue'
const props = defineProps({ message: { type: Object, required: true }, streaming: { type: Boolean, default: false } })
const mine = computed(() => props.message.role === 'user')
const time = computed(() => {
  const t = new Date(props.message.createdAt).getTime()
  return t ? new Date(t).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : ''
})
</script>

<template>
  <div class="chat-msg" :class="{ mine, error: message.error }">
    <span v-if="!mine" class="msg-o">O</span>
    <div class="msg-bubble">
      <p>{{ message.content }}<span v-if="streaming && !mine && !message.content" class="typing"><i></i><i></i><i></i></span><span v-else-if="streaming && !mine" class="caret"></span></p>
      <small v-if="message.content && !mine">{{ time }}</small>
    </div>
  </div>
</template>

<style scoped>
.chat-msg { display: flex; align-items: flex-end; gap: 7px; }
.chat-msg.mine { justify-content: flex-end; }
.msg-o {
  width: 19px; height: 19px; flex-shrink: 0; display: grid; place-items: center;
  border-radius: 50%; background: var(--accent-soft); color: var(--accent);
  font-family: var(--font-display); font-size: 12px; font-weight: 600; line-height: 1;
}
/* O 的话：圆润的 3D 立体白气泡 */
.msg-bubble {
  position: relative; max-width: 84%; padding: 11px 15px; border: 0;
  border-radius: 22px 22px 22px 7px;
  background: radial-gradient(ellipse at 28% 16%, #ffffff 0%, #ffffff 42%, #f8f9fb 72%, #e8ebf0 100%);
  box-shadow:
    inset 4px 5px 10px rgba(255,255,255,1),
    inset -5px -7px 14px rgba(158,168,186,.22),
    0 8px 18px rgba(28,38,64,.14);
  color: #1b2030;
  font-size: 12px; line-height: 1.7;
  white-space: pre-wrap; word-break: break-word;
}
.msg-bubble::after {
  content: ''; position: absolute; left: -4px; bottom: -1px;
  width: 15px; height: 15px; border-radius: 0 0 0 100%;
  background: linear-gradient(150deg, #fcfcfd, #e6e9ef);
  box-shadow: -3px 5px 8px rgba(28,38,64,.09);
}
.mine .msg-bubble {
  background: var(--accent); color: var(--text-on-accent); border-radius: 22px 22px 7px 22px;
  box-shadow: 0 7px 16px rgba(47,79,232,.22);
}
.mine .msg-bubble::after {
  left: auto; right: -4px; border-radius: 0 0 100% 0;
  background: var(--accent); box-shadow: 3px 5px 8px rgba(47,79,232,.16);
}
.error .msg-bubble { box-shadow: 0 0 0 1px var(--accent), 0 8px 18px rgba(28,38,64,.14); }
.msg-bubble small { display: block; margin-top: 4px; font-size: 9px; letter-spacing: .06em; color: #8a93a6; }
.typing { display: inline-flex; gap: 3px; align-items: center; height: 12px; }
.typing i { width: 4px; height: 4px; border-radius: 1px; background: var(--accent); animation: dot 1s ease-in-out infinite; }
.typing i:nth-child(2) { animation-delay: .15s; }
.typing i:nth-child(3) { animation-delay: .3s; }
.caret { display: inline-block; width: 2px; height: 11px; margin-left: 2px; vertical-align: -1px; background: var(--accent); animation: blink .8s steps(2) infinite; }
@keyframes dot { 0%,100% { opacity: .3; transform: translateY(0); } 50% { opacity: 1; transform: translateY(-3px); } }
@keyframes blink { 50% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .typing i, .caret { animation: none; } }
</style>
