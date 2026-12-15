/* Restrained pointer-driven motion, disabled on touch / reduced motion. */

export const canUsePointerEffects = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * v-parallax directive.
 * Writes --px / --py (range -1..1) to the element so CSS decides how far to move.
 */
export const parallax = {
  mounted(el, binding) {
    if (!canUsePointerEffects()) return
    const strength = Number(binding.value) || 1
    const onMove = (e) => {
      const r = el.getBoundingClientRect()
      const x = ((e.clientX - r.left) / r.width - 0.5) * 2
      const y = ((e.clientY - r.top) / r.height - 0.5) * 2
      el.style.setProperty('--px', (x * strength).toFixed(3))
      el.style.setProperty('--py', (y * strength).toFixed(3))
    }
    const onLeave = () => {
      el.style.setProperty('--px', '0')
      el.style.setProperty('--py', '0')
    }
    el.addEventListener('mousemove', onMove)
    el.addEventListener('mouseleave', onLeave)
    el._parallax = { onMove, onLeave }
  },
  unmounted(el) {
    if (!el._parallax) return
    el.removeEventListener('mousemove', el._parallax.onMove)
    el.removeEventListener('mouseleave', el._parallax.onLeave)
  }
}

/**
 * Magnetic button: subtle shift toward the cursor.
 */
export const magnetic = {
  mounted(el) {
    if (!canUsePointerEffects()) return
    const onMove = (e) => {
      const r = el.getBoundingClientRect()
      const x = (e.clientX - (r.left + r.width / 2)) / r.width
      const y = (e.clientY - (r.top + r.height / 2)) / r.height
      el.style.transform = `translate(${x * 6}px, ${y * 5}px)`
    }
    const onLeave = () => { el.style.transform = '' }
    el.addEventListener('mousemove', onMove)
    el.addEventListener('mouseleave', onLeave)
    el._magnetic = { onMove, onLeave }
  },
  unmounted(el) {
    if (!el._magnetic) return
    el.removeEventListener('mousemove', el._magnetic.onMove)
    el.removeEventListener('mouseleave', el._magnetic.onLeave)
  }
}
