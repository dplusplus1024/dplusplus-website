(() => {
  const outer = document.querySelector('#outer')
  let frame = document.querySelector('#detail')
  const frameTemplate = frame.cloneNode(false)
  const projects = document.querySelector('#projects')
  const screens = [...outer.querySelectorAll('main[data-page]')]
  const views = new Map(screens.map(s => [s.dataset.page,s]))
  const titles = {home:'D++', whois:'Whois D++?', entropy:'Entropy · D++', index:'Proof of Work · D++'}
  const pathLabel = document.querySelector('#directory')
  const aliases = {lnurl:'invoice-retriever',decode:'lightning-invoice-decoder',offer:'bip-353-addresses',pow:'index'}
  const catalog = new Map([...projects.querySelectorAll('a')].map(a=>[a.hash.slice(1),a]))
  const modes = [...outer.querySelectorAll('[data-mode]')]
  const topLinks = [...outer.querySelectorAll('header a')]
  let active = null
  let lastIndex = null
  let shelfNumber = 0
  const positions = new Map()
  let previousPick = null
  if ('scrollRestoration' in history) history.scrollRestoration='manual'

  // Keep project art off the intro's critical path. Only the selected
  // catalog entry is requested. Keep its markup inside the sandbox.
  async function loadProject(target,id) {
    try {
      const response=await fetch('/projects/'+id+'.txt')
      if (!response.ok || !response.headers.get('content-type')?.startsWith('text/plain')) {
        throw new Error('Project unavailable')
      }
      const html=await response.text()
      if (target!==frame) return
      // Assign srcdoc before insertion so Back doesn't visit a blank frame.
      const ready=target.cloneNode(false)
      ready.srcdoc=html
      frame.replaceWith(ready)
      frame=ready
      frame.focus({preventScroll:true})
    } catch {
      if (target===frame) target.srcdoc=`<p>Could not load this project. <button onclick="parent.postMessage('index','*')">Return to projects</button></p>`
    }
  }

  function render(){
    const hash = location.hash.slice(1)
    const wanted = Object.hasOwn(aliases,hash) ? aliases[hash] : hash
    const id = views.has(wanted) || catalog.has(wanted) ? wanted : 'home'
    const page = catalog.has(id) ? 'detail' : id
    if (active === 'index') {
      positions.set(lastIndex, {y:window.scrollY, focus:catalog.has(id) ? id : null})
    }
    const next = frameTemplate.cloneNode(false)
    document.body.dataset.view=page
    if (page==='detail') {
      outer.hidden=true
      next.hidden=false
      const label=catalog.get(id).querySelector('strong').textContent
      document.title=label+' · D++'
      next.title=label
      loadProject(next,id)
      frame.replaceWith(next)
      frame=next
      frame.focus({preventScroll:true})
    } else {
      if (!frame.hidden) {
        frame.replaceWith(next)
        frame=next
      }
      screens.forEach(screen=>{screen.hidden=screen.dataset.page!==page})
      outer.hidden=false
      document.title=titles[page]
      pathLabel.textContent=page==='index' ? 'PROJECTS' : page.toUpperCase()
      for(const a of topLinks) {
        if (a.hash==='#'+page) a.setAttribute('aria-current','page')
        else a.removeAttribute('aria-current')
      }
      let position
      if (page==='index') {
        const saved=history.state?.shelf
        position=positions.get(saved) || (catalog.has(active) && positions.get(lastIndex))
        projects.toggleAttribute('data-restored',!!position)
        lastIndex=positions.has(saved) ? saved : ++shelfNumber
        history.replaceState({shelf:lastIndex},'')
      } else {
        lastIndex=null
      }
      window.scrollTo(0,position?.y || 0)
      if (active) (catalog.get(position?.focus) || views.get(page).querySelector('h1')).focus({preventScroll:true})
    }
    active=id
  }

  const computer = document.querySelector('.computer')
  const power = document.querySelector('.crt-power')
  function setPower(on) {
    computer.dataset.power = on ? 'on' : 'off'
    computer.setAttribute('aria-label', on ? 'Change the computer display' : 'Wake the computer')
    power.title = on ? 'Turn off CRT' : 'Turn on CRT'
    power.setAttribute('aria-label',power.title)
  }
  power.onclick = () => setPower(computer.dataset.power === 'off')
  // Use the displayed mark, even when autoplay has advanced since the last tap.
  const channels = [
    {id:'logo',mark:computer.querySelector('.wordmark'),at:0},
    {id:'bitcoin',mark:computer.querySelector('.bitcoin'),at:3440},
    {id:'heart',mark:computer.querySelector('.heart-screen'),at:6540}
  ]
  computer.onclick = function(){
    if (this.dataset.power === 'off') return setPower(true)
    const current = channels.findIndex(({mark})=>getComputedStyle(mark).opacity === '1')
    const next = channels[(current + 1) % channels.length]
    for (const animation of this.getAnimations({subtree:true})) {
      // Leave the independent raster sweep and scanlines in motion.
      if (animation.effect.getTiming().duration === 10000) animation.currentTime = next.at
    }
    this.dataset.screen = next.id
  }
  let tone = 0
  document.querySelector('.telephone').onclick = function(){
    const colors = [0,78,154,224,302]
    tone = (tone + 1) % colors.length
    this.style.setProperty('--hue',colors[tone]+'deg')
  }
  document.getElementById('shuffle').onclick = () => {
    const options = Array.from(catalog.keys()).filter(id=>id!==previousPick)
    previousPick=options[Math.floor(Math.random()*options.length)]
    location.hash=previousPick
  }
  modes.forEach(button=>button.onclick=()=>{
    projects.classList.toggle('list',button.dataset.mode==='list')
    modes.forEach(other=>other.setAttribute('aria-pressed',String(button===other)))
  })
  window.addEventListener('message',e=>{
    if(e.source!==frame.contentWindow || frame.hidden || typeof e.data!=='string') return
    if(e.data==='project-search') return window.openProjectSearch()
    if(views.has(e.data)||catalog.has(e.data)||Object.hasOwn(aliases,e.data)) location.hash=e.data
  })
  for(const a of topLinks) a.addEventListener('click',()=>{ if(location.hash===a.hash) window.scrollTo(0,0) })
  window.addEventListener('hashchange',render)
  render()
})()
