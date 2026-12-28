(() => {
  const dialog = document.getElementById('project-search')
  const query = document.getElementById('search-query')
  const results = document.getElementById('search-results')
  const empty = document.getElementById('search-empty')
  const trigger = document.querySelector('header .open-search')
  const shortNames = {lnurl:'invoice-retriever', decode:'lightning-invoice-decoder', offer:'bip-353-addresses', pow:'index'}
  const tags = {
    'invoice-retriever':'lnurl invoice lightning address',
    'lightning-invoice-decoder':'decode bolt11 bolt 11 ln invoice',
    'bip-353-addresses':'offer bolt12 bolt 12 dns',
    'lightning-pos':'point of sale',
    'sats-dash':'satsdash',
    'the-art-of-mining-bitcoin':'mine hashing hash generator mining simulator'
  }
  const pages = [
    {id:'home', title:'D++', detail:'Home'},
    {id:'index', title:'Proof of Work', detail:'Project index', keywords:'pow portfolio projects'},
    {id:'whois', title:'Whois D++?', detail:'About D++', keywords:'about contact social github nostr'},
    {id:'entropy', title:'Entropy', detail:'Bitcoin school'}
  ]
  const projects = Array.from(document.querySelectorAll('#projects a'), link => {
    const id = link.hash.slice(1)
    return {
      id, title:link.querySelector('strong').textContent, detail:link.querySelector('span').textContent,
      image:link.querySelector('img'), keywords:tags[id]
    }
  })
  const normalize = value => value.toLowerCase().replace(/\bbtc\b/g,'bitcoin')
    .replace(/[^a-z0-9+]+/g,' ').trim()
  const index = [...projects,...pages].map(item => ({
    ...item,
    name:normalize(item.title),
    text:normalize([item.title,item.id,item.detail,item.keywords].join(' '))
  }))
  let active
  function select(row, reveal = false) {
    if (active) active.setAttribute('aria-selected','false')
    active = row
    if (!row) return query.removeAttribute('aria-activedescendant')
    row.setAttribute('aria-selected','true')
    query.setAttribute('aria-activedescendant',row.id)
    if (reveal) row.scrollIntoView({block:'nearest'})
  }
  function result(item) {
    const row = document.createElement('li')
    row.setAttribute('role','option')
    row.setAttribute('aria-selected','false')
    row.id = 'found-'+item.id
    row.dataset.id = item.id
    if (item.image) {
      const icon = item.image.cloneNode(false)
      icon.alt = ''
      row.append(icon)
    }
    const copy = document.createElement('div')
    const title = document.createElement('strong')
    const detail = document.createElement('small')
    title.textContent = item.title
    detail.textContent = item.detail
    copy.append(title, detail)
    row.append(copy)
    return row
  }
  function filter() {
    const value = normalize(query.value)
    const words = value.split(' ')
    const score = item => {
      if (item.name === value || item.id === shortNames[value]) return 0
      if (item.name.startsWith(value)) return 1
      if (item.name.includes(value)) return 2
      return item.keywords?.split(' ').includes(value) ? 3 : 4
    }
    const matches = value ? index.filter(item => words.every(word =>
      item.text.includes(word) || item.text.replaceAll(' ','').includes(word)
    )).sort((a,b)=>score(a)-score(b)) : projects
    results.replaceChildren(...matches.map(result))
    empty.hidden = matches.length !== 0
    results.scrollTop = 0
    select(results.firstElementChild)
  }
  function choose(row) {
    if (!row) return
    const current = location.hash.slice(1) || 'home'
    const id = row.dataset.id
    dialog.close()
    // Selecting the current tool should keep all its form state intact.
    if (id !== current && shortNames[current] !== id) location.hash = id
  }
  function fitKeyboard() {
    const viewport = window.visualViewport
    if (!dialog.open || !viewport) return
    dialog.style.setProperty('--search-top',viewport.offsetTop+'px')
    dialog.style.setProperty('--search-height',Math.max(112, viewport.height-Math.min(96,innerHeight*.1)-32)+'px')
  }
  window.openProjectSearch = () => {
    if (!dialog.open) {
      query.value = ''
      filter()
      dialog.showModal()
      fitKeyboard()
    }
    query.focus({preventScroll:true})
  }
  trigger.addEventListener('click',window.openProjectSearch)
  document.getElementById('search-close').addEventListener('click',()=>dialog.close())
  window.visualViewport?.addEventListener('resize',fitKeyboard)
  window.visualViewport?.addEventListener('scroll',fitKeyboard)
  window.addEventListener('hashchange',()=>{ if (dialog.open) dialog.close() })
  document.addEventListener('keydown',event=>{
    if (event.isComposing || event.altKey || event.defaultPrevented || document.querySelector('#network-panel[open]')) return
    const typing = event.target.matches('input,textarea,select') || event.target.isContentEditable
    const shortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase()==='k'
    if (shortcut || (!typing && !event.ctrlKey && !event.metaKey && event.key==='/')) {
      event.preventDefault()
      window.openProjectSearch()
    }
  })
  dialog.addEventListener('click',event=>{
    if (event.target !== dialog) return
    const box = dialog.getBoundingClientRect()
    if (event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom) dialog.close()
  })
  query.addEventListener('input',filter)
  query.addEventListener('keydown',event=>{
    if (event.isComposing) return
    if (event.key==='Enter') {
      event.preventDefault()
      choose(active)
    }
    if (active && (event.key==='ArrowDown' || event.key==='ArrowUp')) {
      event.preventDefault()
      select(event.key==='ArrowDown' ? active.nextElementSibling || results.firstElementChild
        : active.previousElementSibling || results.lastElementChild, true)
    }
  })
  results.addEventListener('pointermove',event=>{
    if (event.pointerType!=='mouse') return
    const row = event.target.closest('[role="option"]')
    if (row && row!==active) select(row)
  })
  results.addEventListener('mousedown',event=>event.preventDefault())
  results.addEventListener('click',event=>choose(event.target.closest('[role="option"]')))
})()
