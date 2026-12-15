/* ============================================================
   Pixel rain — the little game living on the landing page.
   A canvas of falling "objects", dotted wave borders and ripples.
   ============================================================ */

const SEED = 20261211
function rand(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

export function createPixelScene(canvas, opts = {}) {
  const ctx = canvas.getContext('2d')
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let w = 0, h = 0, dpr = 1
  let bands = document.createElement('canvas')
  let drops = []
  let ripples = []
  let sparks = []
  let wind = 0
  let raf = 0
  let last = 0
  let catchAt = 0
  let dot = '#2f4fe8'
  let alive = true
  const STEP = 10
  const TOP = 96
  const BOTTOM = 82

  const accent = () => {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--lp-dot').trim()
    return v || '#2f4fe8'
  }

  function buildBands() {
    bands.width = Math.max(1, Math.round(w * dpr))
    bands.height = Math.max(1, Math.round(h * dpr))
    const b = bands.getContext('2d')
    b.setTransform(dpr, 0, 0, dpr, 0, 0)
    b.clearRect(0, 0, w, h)
    b.fillStyle = dot
    const r = rand(SEED)
    const cols = Math.ceil(w / STEP)

    // top band: solid dotted grid dissolving into a soft wave
    for (let gx = 0; gx < cols; gx++) {
      const x = gx * STEP
      const wave = TOP + Math.sin(x / 118 + 0.6) * 17 + Math.sin(x / 43) * 8 + Math.sin(x / 19) * 3
      for (let gy = 0; gy < Math.ceil((wave + 70) / STEP); gy++) {
        const y = gy * STEP
        let on = y < wave
        if (!on && y < wave + 62) on = r() < Math.max(0, 1 - (y - wave) / 64) * 0.72
        if (on) {
          const s = y < wave ? 3.4 : 2.6
          b.globalAlpha = y < wave ? 0.92 : 0.55
          b.fillRect(x + 3, y + 3, s, s)
        }
      }
    }

    // bottom band, mirrored
    const bottomBase = BOTTOM
    for (let gx = 0; gx < cols; gx++) {
      const x = gx * STEP
      const wave = h - bottomBase - Math.sin(x / 132 + 1.8) * 15 - Math.sin(x / 51) * 7
      for (let gy = Math.floor((wave - 70) / STEP); gy < Math.ceil(h / STEP); gy++) {
        const y = gy * STEP
        let on = y > wave
        if (!on && y > wave - 62) on = r() < Math.max(0, 1 - (wave - y) / 64) * 0.72
        if (on) {
          const s = y > wave ? 3.4 : 2.6
          b.globalAlpha = y > wave ? 0.92 : 0.55
          b.fillRect(x + 3, y + 3, s, s)
        }
      }
    }
    b.globalAlpha = 1
  }

  function makeDrop(fromTop = false) {
    const r = Math.random
    return {
      x: 12 + r() * Math.max(1, w - 24),
      y: fromTop ? -20 - r() * 200 : r() * h,
      len: 5 + r() * 10,
      speed: 1.15 + r() * 2.5,
      alpha: 0.28 + r() * 0.55,
      square: r() < 0.14,
      sway: r() * Math.PI * 2
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect()
    w = Math.max(1, Math.round(rect.width))
    h = Math.max(1, Math.round(rect.height))
    dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    dot = accent()
    buildBands()
    const target = Math.min(170, Math.max(48, Math.round((w * h) / 9800)))
    drops = Array.from({ length: target }, () => makeDrop())
    if (reduced) draw(0)
  }

  function spawnRipple(x, y) {
    ripples.push({ x, y, t: 0 })
    if (ripples.length > 14) ripples.shift()
    if (reduced) draw(0)
  }

  function burst(x, y) {
    for (let i = 0; i < 9; i++) {
      const a = (Math.PI * 2 * i) / 9 + Math.random() * 0.3
      sparks.push({ x, y, vx: Math.cos(a) * (0.7 + Math.random() * 1.5), vy: Math.sin(a) * (0.7 + Math.random() * 1.5) - 0.6, t: 0 })
    }
    if (sparks.length > 60) sparks.splice(0, sparks.length - 60)
  }

  function draw(dt) {
    ctx.clearRect(0, 0, w, h)
    if (bands.width) ctx.drawImage(bands, 0, 0, w, h)

    const t = performance.now()

    // a few twinkling dots on the wave edges
    ctx.fillStyle = dot
    for (let i = 0; i < 16; i++) {
      const x = ((i * 137.5 + t * 0.006) % (w + 40)) - 20
      const y = TOP + Math.sin(x / 118 + 0.6) * 17 + 24 + Math.sin(t * 0.002 + i) * 8
      ctx.globalAlpha = 0.18 + (Math.sin(t * 0.003 + i * 2) + 1) * 0.2
      ctx.fillRect(x, y, 3, 3)
    }
    ctx.globalAlpha = 1

    // falling objects
    const open = opts.isOpen ? opts.isOpen() : false
    const catchX = w / 2
    const catchY = h - BOTTOM + 24
    for (const d of drops) {
      d.sway += 0.02
      d.y += d.speed * (reduced ? 0 : 1) * (dt ? dt / 16.7 : 1)
      d.x += (wind * 0.32 + Math.sin(d.sway) * 0.18) * (reduced ? 0 : 1)
      if (d.x < 4) d.x = w - 4
      if (d.x > w - 4) d.x = 4

      if (d.y > catchY) {
        if (open && Math.abs(d.x - catchX) < 74 && t - catchAt > 190) {
          catchAt = t
          burst(catchX, catchY - 26)
          if (opts.onCatch) opts.onCatch()
        }
        Object.assign(d, makeDrop(true))
        continue
      }
      ctx.globalAlpha = d.alpha
      ctx.fillStyle = dot
      if (d.square) ctx.fillRect(d.x, d.y, 3.4, 3.4)
      else ctx.fillRect(d.x, d.y, 2, d.len)
    }
    ctx.globalAlpha = 1

    // click ripples: expanding ring of square pixels
    ripples = ripples.filter(r => r.t < 1)
    for (const r of ripples) {
      r.t += 0.035 * (dt ? dt / 16.7 : 1)
      const radius = 8 + r.t * 62
      ctx.globalAlpha = (1 - r.t) * 0.85
      ctx.fillStyle = dot
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 * i) / 12
        ctx.fillRect(r.x + Math.cos(a) * radius, r.y + Math.sin(a) * radius, 3.4, 3.4)
      }
      ctx.globalAlpha = (1 - r.t) * 0.55
      ctx.fillRect(r.x - 2, r.y - 2, 4, 4)
    }
    ctx.globalAlpha = 1

    // catch sparks
    sparks = sparks.filter(s => s.t < 1)
    for (const s of sparks) {
      s.t += 0.028 * (dt ? dt / 16.7 : 1)
      s.x += s.vx; s.y += s.vy; s.vy += 0.045
      ctx.globalAlpha = 1 - s.t
      ctx.fillStyle = dot
      ctx.fillRect(s.x, s.y, 3, 3)
    }
    ctx.globalAlpha = 1
  }

  function loop(now) {
    if (!alive) return
    const dt = Math.min(48, now - last || 16.7)
    last = now
    draw(dt)
    raf = requestAnimationFrame(loop)
  }

  resize()
  if (!reduced) raf = requestAnimationFrame(loop)
  const onResize = () => resize()
  window.addEventListener('resize', onResize)
  const themeObserver = new MutationObserver(() => { dot = accent(); buildBands() })
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

  return {
    spawnRipple,
    setWind(v) { wind = v },
    refresh() { resize() },
    destroy() {
      alive = false
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      themeObserver.disconnect()
    }
  }
}
