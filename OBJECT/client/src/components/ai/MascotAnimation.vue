<script setup>
/* O 的角色造型与动画状态。只做视觉，不含交互逻辑。 */
defineProps({
  state: { type: String, default: 'idle' },
  blinking: { type: Boolean, default: false },
  reduced: { type: Boolean, default: false },
  tilt: { type: Number, default: 0 }
})
</script>

<template>
  <div class="mascot-figure" :class="['is-' + state, { blinking, reduced }]" :style="{ '--tilt': tilt + 'deg' }">
    <div class="m-shadow"></div>
    <svg class="m-body" viewBox="0 0 64 70" aria-hidden="true">
      <defs>
        <linearGradient id="oSkin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style="stop-color: var(--o-skin-1)" />
          <stop offset="0.55" style="stop-color: var(--o-skin-2)" />
          <stop offset="1" style="stop-color: var(--o-skin-3)" />
        </linearGradient>
        <radialGradient id="oEye" cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" style="stop-color: var(--o-eye-hi)" />
          <stop offset="0.42" style="stop-color: var(--o-eye)" />
          <stop offset="1" style="stop-color: var(--o-eye-edge)" />
        </radialGradient>
      </defs>
      <!-- 顶部小揪：让它像一件可以拿在手里的雕塑 -->
      <path class="m-nub" d="M32 4c-3.2 0-5.4 2.2-5.4 5.1 0 2.4 1.9 4.3 4.2 4.6v3.1h2.4v-3.1c2.3-.3 4.2-2.2 4.2-4.6C37.4 6.2 35.2 4 32 4z" fill="url(#oSkin)" />
      <!-- 身体 -->
      <path class="m-shell" d="M32 16c-13 0-22 9.4-22 23.1 0 14.3 8.6 24.9 22 24.9s22-10.6 22-24.9C54 25.4 45 16 32 16z" fill="url(#oSkin)" />
      <!-- 身体上的一道细高光，制造釉面感 -->
      <path class="m-gloss" d="M17.5 34c-1.5 4.7-1.2 9.9 1 14.4" fill="none" stroke="var(--o-gloss)" stroke-width="2.4" stroke-linecap="round" />
      <!-- 镜头眼 -->
      <g class="m-eye-group">
        <circle class="m-eye-ring" cx="32" cy="38" r="11.6" fill="var(--o-ring)" />
        <circle class="m-eye" cx="32" cy="38" r="9.4" fill="url(#oEye)" />
        <circle class="m-eye-glint" cx="28.6" cy="34.4" r="2.5" fill="var(--o-glint)" />
        <path class="m-eye-lid" d="M22.6 38h18.8" fill="none" stroke="var(--o-lid)" stroke-width="1.8" stroke-linecap="round" />
      </g>
      <!-- 一枚像素点，跟 OBJECT 的点阵语言呼应 -->
      <rect class="m-pixel" x="41" y="54" width="4" height="4" fill="var(--o-pixel)" />
      <rect class="m-pixel m-pixel-2" x="46" y="54" width="4" height="4" fill="var(--o-pixel)" opacity="0.45" />
    </svg>
    <!-- thinking 时头顶的三个小点 -->
    <div class="m-thoughts" aria-hidden="true"><i></i><i></i><i></i></div>
    <!-- speaking 时的声波小竖线 -->
    <div class="m-voice" aria-hidden="true"><i></i><i></i><i></i></div>
  </div>
</template>

<style scoped>
.mascot-figure {
  --o-skin-1: #ffffff; --o-skin-2: #f1f3f9; --o-skin-3: #dfe4f2;
  --o-ring: #e9edfa; --o-eye: #2f4fe8; --o-eye-hi: #7f95ff; --o-eye-edge: #16225c;
  --o-glint: rgba(255,255,255,.92); --o-lid: #2f4fe8; --o-gloss: rgba(255,255,255,.85);
  --o-pixel: #2f4fe8;
  position: relative; width: 62px; height: 70px;
  transform: rotate(var(--tilt));
  transition: transform 420ms var(--ease-out);
}
html[data-theme='night'] .mascot-figure {
  --o-skin-1: #3b3f4c; --o-skin-2: #2b2f3a; --o-skin-3: #1b1e26;
  --o-ring: #454a59; --o-eye: #c3a1ff; --o-eye-hi: #e4d4ff; --o-eye-edge: #3a2a63;
  --o-glint: rgba(255,255,255,.75); --o-lid: #c3a1ff; --o-gloss: rgba(255,255,255,.14);
  --o-pixel: #c3a1ff;
}
.m-shadow {
  position: absolute; left: 11px; bottom: 1px; width: 40px; height: 7px;
  border-radius: 50%; background: var(--o-shadow, rgba(20,26,60,.16));
  filter: blur(3px); animation: shadow-breathe 4.6s ease-in-out infinite;
}
html[data-theme='night'] .m-shadow { --o-shadow: rgba(0,0,0,.5); }
.m-body { width: 62px; height: 70px; position: relative; z-index: 1; overflow: visible; }
.m-shell, .m-nub { animation: o-breathe 4.6s ease-in-out infinite; transform-origin: 32px 50px; }
.m-nub { transform-origin: 32px 14px; animation: o-nub 5.2s ease-in-out infinite; }
.m-eye-group { transform-origin: 32px 38px; animation: o-eye-drift 7s ease-in-out infinite; }
.m-eye-lid { opacity: 0; }
.m-thoughts, .m-voice { position: absolute; z-index: 2; display: flex; gap: 3px; opacity: 0; }
.m-thoughts { top: -7px; left: 21px; }
.m-thoughts i { width: 4px; height: 4px; background: var(--o-pixel); border-radius: 1px; }
.m-voice { right: -9px; top: 30px; align-items: center; height: 14px; gap: 2px; }
.m-voice i { width: 2px; height: 5px; background: var(--o-pixel); border-radius: 1px; }

/* ---- idle / blink ---- */
.is-idle .m-shell, .is-hover .m-shell { animation: o-breathe 4.6s ease-in-out infinite; }
.blinking .m-eye { transform: scaleY(.08); transform-origin: 32px 38px; transition: transform 120ms ease; }
.blinking .m-eye-glint { opacity: 0; }
.blinking .m-eye-lid { opacity: 1; }
.m-eye { transition: transform 120ms ease; }

/* ---- hover ---- */
.is-hover { transform: rotate(calc(var(--tilt) + 5deg)) scale(1.055); }
.is-hover .m-eye-group { animation: none; transform: translateX(2px); }

/* ---- thinking ---- */
.is-thinking .m-thoughts { opacity: 1; }
.is-thinking .m-thoughts i { animation: o-think 1.1s ease-in-out infinite; }
.is-thinking .m-thoughts i:nth-child(2) { animation-delay: .18s; }
.is-thinking .m-thoughts i:nth-child(3) { animation-delay: .36s; }
.is-thinking .m-eye { transform: scale(.88); transform-origin: 32px 38px; }

/* ---- speaking ---- */
.is-speaking .m-shell { animation: o-speak .62s ease-in-out infinite; }
.is-speaking .m-voice { opacity: 1; }
.is-speaking .m-voice i { animation: o-voice .62s ease-in-out infinite; }
.is-speaking .m-voice i:nth-child(2) { animation-delay: .12s; }
.is-speaking .m-voice i:nth-child(3) { animation-delay: .24s; }

/* ---- dragging：减弱装饰动画 ---- */
.is-dragging { transform: scale(1.08) rotate(0deg); transition: transform 160ms var(--ease-out); }
.is-dragging .m-shell, .is-dragging .m-nub, .is-dragging .m-eye-group, .is-dragging .m-shadow { animation: none; }
.is-dragging .m-shadow { transform: scale(.8); filter: blur(5px); }

/* ---- sleeping ---- */
.is-sleeping .m-eye { transform: scaleY(.08); transform-origin: 32px 38px; }
.is-sleeping .m-eye-glint { opacity: 0; }
.is-sleeping .m-eye-lid { opacity: 1; }
.is-sleeping .m-shell, .is-sleeping .m-nub, .is-sleeping .m-eye-group, .is-sleeping .m-shadow { animation: none; }
.is-sleeping { filter: saturate(.72); }

@keyframes o-breathe { 0%,100% { transform: scale(1) translateY(0); } 50% { transform: scale(1.025) translateY(-1.2px); } }
@keyframes o-nub { 0%,100% { transform: rotate(0deg); } 50% { transform: rotate(6deg); } }
@keyframes shadow-breathe { 0%,100% { transform: scale(1); opacity: .85; } 50% { transform: scale(.88); opacity: .6; } }
@keyframes o-eye-drift { 0%,100% { transform: translateX(0); } 35% { transform: translateX(1.4px); } 70% { transform: translateX(-1.2px); } }
@keyframes o-think { 0%,100% { transform: translateY(0); opacity: .45; } 50% { transform: translateY(-4px); opacity: 1; } }
@keyframes o-speak { 0%,100% { transform: scale(1) translateY(0); } 50% { transform: scale(1.014) translateY(-1.6px); } }
@keyframes o-voice { 0%,100% { height: 4px; } 50% { height: 12px; } }

@media (prefers-reduced-motion: reduce) {
  .mascot-figure *, .mascot-figure { animation: none !important; transition: none !important; }
}
</style>
