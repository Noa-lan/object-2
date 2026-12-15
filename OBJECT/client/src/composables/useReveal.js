/* Scroll reveal: observe .reveal elements, add .in-view once they enter. */
let observer = null
let mutation = null

function ensureObserver() {
  if (observer || typeof IntersectionObserver === 'undefined') return observer
  observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        const el = entry.target
        const delay = Number(el.dataset.revealDelay || 0)
        window.setTimeout(() => el.classList.add('in-view'), delay)
        observer.unobserve(el)
      }
    }
  }, { rootMargin: '0px 0px -3% 0px', threshold: 0.01 })
  return observer
}

function show(el) {
  const delay = Number(el.dataset.revealDelay || 0)
  window.setTimeout(() => el.classList.add('in-view'), delay)
}

export function observeReveals(root = document) {
  const obs = ensureObserver()
  const nodes = root.querySelectorAll('.reveal:not(.in-view)')
  if (!obs) { nodes.forEach(el => el.classList.add('in-view')); return }
  nodes.forEach(el => {
    const r = el.getBoundingClientRect()
    // Anything already within (or just below) the viewport reveals immediately,
    // so the first screen never contains invisible content.
    if (r.top < window.innerHeight * 1.02 && r.bottom > 0) show(el)
    else obs.observe(el)
  })
}

export function initReveals(getRoot) {
  const scan = () => observeReveals(getRoot?.() || document)
  if (typeof MutationObserver !== 'undefined') {
    mutation = new MutationObserver(() => scan())
    mutation.observe(document.body, { childList: true, subtree: true })
  }
  window.setTimeout(scan, 60)
  window.setTimeout(scan, 500)
  return () => { if (mutation) mutation.disconnect(); if (observer) observer.disconnect(); observer = null; mutation = null }
}
