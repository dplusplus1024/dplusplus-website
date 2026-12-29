// Keep requests on the actual image elements. The preview serves private,
// uncached assets, so a separate preload could download the same art twice.
(() => {
  const computerArt = '.hardware .keepsake'
  const selector = '#projects img, #search-results img, .loupe-button img, .telephone img, ' + computerArt
  const retries = new WeakMap()
  const delays = [200, 1000]
  let revision = 0
  const broken = img => img.complete && !img.naturalWidth
  function retry(img) {
    if (!img.isConnected || !broken(img)) return
    // WebKit can reuse an earlier failure without making a new request.
    const url = new URL(img.src)
    url.searchParams.set('retry', String(++revision))
    img.src = url.href
  }
  // Capture also covers the copies that Search creates as the query changes.
  document.addEventListener('error', event => {
    const img = event.target
    if (!img.matches?.(selector)) return
    const attempt = retries.get(img) || 0
    if (attempt >= delays.length) return
    retries.set(img, attempt + 1)
    const failed = img.src
    setTimeout(() => {
      if (img.src === failed) retry(img)
    }, delays[attempt])
  }, true)

  // Reveal each set of overlays only with its own decoded artwork.
  function revealWhenReady(image, container) {
    if (!image) return
    async function reveal() {
      const source = image.src
      await image.decode?.().catch(() => {})
      if (source === image.src && image.complete && image.naturalWidth) {
        image.closest(container).setAttribute('data-art-ready', '')
      }
    }
    if (image.complete && image.naturalWidth) reveal()
    else {
      image.addEventListener('load', reveal)
      // The preload may already have failed before the error listener ran.
      if (broken(image)) retry(image)
    }
  }

  revealWhenReady(document.querySelector(computerArt), '.crt-set')
  revealWhenReady(document.querySelector('.telephone img'), '.telephone')

  // A failed image stays complete with zero width across hash navigation.
  // Give it another chance on a fresh visit or after reconnecting.
  function recover() {
    for (const img of document.querySelectorAll(selector)) {
      if (broken(img) && img.getClientRects().length) {
        retries.delete(img)
        retry(img)
      }
    }
  }
  window.addEventListener('online', recover)
  window.addEventListener('hashchange', recover)
  window.addEventListener('pageshow', event => { if (event.persisted) recover() })

  // Wait for the intro to finish. Warm just the first screen of Projects
  // and the two layers of the glass, leaving the rest of the gallery lazy.
  function warm() {
    if (navigator.connection?.saveData || !['home','index'].includes(document.body.dataset.view)) return
    const count = matchMedia('(max-width:68rem)').matches ? 6 : 8
    const first = Array.from(document.querySelectorAll('#projects img')).slice(0, count)
    for (const img of [...first, ...document.querySelectorAll('.loupe-button img')]) {
      if (img.loading !== 'lazy' || img.complete) continue
      img.fetchPriority = 'low'
      img.loading = 'eager'
    }
  }
  function schedule() {
    if (document.documentElement.hasAttribute('data-boot')) return
    observer.disconnect()
    if (window.requestIdleCallback) requestIdleCallback(warm, {timeout:1500})
    else setTimeout(warm, 300)
  }
  const observer = new MutationObserver(schedule)
  observer.observe(document.documentElement, {attributes:true, attributeFilter:['data-boot']})
  schedule()
})()
