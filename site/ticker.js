(() => {
  const endpoint='https://dpluspl.us/api/telecacheRead'
  const ticker=document.querySelector('.ticker')
  const track=ticker.querySelector('.ticker-track')
  const status=ticker.querySelector('.feed-status')
  const open=document.querySelector('#ticker-open')
  const dialog=document.querySelector('#network-panel')
  const stats=document.querySelector('#network-stats')
  const when=document.querySelector('#network-time')
  const row=ticker.closest('.second')
  const panelMotion=document.querySelector('#panel-motion')
  const clock=new Intl.DateTimeFormat('en-US',{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZoneName:'short'})
  const number=n=>n.toLocaleString('en-US')
  const blocks=n=>number(n)+(n===1?' block':' blocks')
  const fields=[
    ['btc','BTC/USD','Bitcoin price',d=>d.btcPrice && '$'+number(d.btcPrice)],
    ['block','Block Height','Block Height',d=>d.blockHeight && number(d.blockHeight)],
    ['hash','Network Hashrate','Network Hashrate',d=>d.networkHashrate && (d.networkHashrate/1e18).toFixed(2)+' EH/s'],
    ['diff','Network Difficulty','Network Difficulty',d=>d.difficulty && (d.difficulty/1e12).toFixed(2)+' T'],
    ['dollar','$1 gets you','$1 gets you',d=>d.btcPrice && '₿'+number(Math.round(1e8/d.btcPrice))],
    ['target','Next retarget','Until retarget',d=>d.blockHeight && blocks(2016-d.blockHeight%2016)],
    ['half','Next halving','Until halving',d=>d.blockHeight && blocks(210000-d.blockHeight%210000)]
  ]
  const icon=id=>'<svg viewBox="0 0 20 20" aria-hidden="true" class="network-icon"><use href="#signal-'+id+'"/></svg>'
  const tile='<span class="ticker-data">'+icon('clock')+'<time class="local-time"></time></span>'
  const run='<span class="ticker-run">'+fields.map(([id,label],i)=>
    '<span class="ticker-data" data-metric="'+id+'">'+icon(id)+'<span>'+label+'</span><b>—</b></span>'+(i===0?tile:'')).join('')+'</span>'
  track.innerHTML=run
  stats.innerHTML=fields.map(([id,,label])=>'<div data-metric="'+id+'"><dt>'+icon(id)+label+'</dt><dd>—</dd></div>').join('')+
    '<div><dt>'+icon('clock')+'Local time</dt><dd><time class="local-time"></time></dd></div>'
  function updateClock(){
    const now=new Date()
    const label=clock.format(now)
    for(const el of [...track.querySelectorAll('time'),stats.querySelector('time')]){
      if(el.textContent===label) continue
      if(el.firstChild) el.firstChild.nodeValue=label
      else el.textContent=label
      el.dateTime=now.toISOString()
    }
  }
  updateClock()
  setInterval(()=>{ if(!document.hidden && (dialog.open || visible && ticker.isConnected)) updateClock() },1000)
  const values=stats.querySelectorAll('dd')
  const storageKey='dplus-telecache-v1'
  let current=null
  let pending=false, timer=0, lastAttempt=0
  let paused=false, visible=true, motion=null, distance=0, viewport=0, runWidth=0, speed=0

  function syncMotion(){
    panelMotion.textContent=paused?'Play ticker':'Pause ticker'
    if (!motion) return
    const stop=paused || !visible || document.hidden || dialog.open || document.querySelector('#project-search[open]')
    if(stop && motion.playState!=='paused') motion.pause()
    if(!stop && motion.playState!=='running') motion.play()
  }
  function fit(restart=false){
    const unit=track.firstElementChild
    const measured=unit.getBoundingClientRect().width
    const box=open.getBoundingClientRect()
    const rate=innerWidth<680?17:22
    if (!measured || !box.width || (!restart && Math.abs(measured-runWidth)<.01 && viewport===box.width && speed===rate)) return
    // Align identical runs on whole pixels, keeping motion between them fractional.
    const width=Math.ceil(measured)
    track.style.columnGap=(width-measured)+'px'
    const copies=Math.ceil(box.width/width)+2
    while(track.children.length<copies) track.append(unit.cloneNode(true))
    while(track.children.length>copies) track.lastElementChild.remove()
    const travel=(motion?.effect.getComputedTiming().progress || 0)*distance
    runWidth=measured
    distance=width
    speed=rate
    viewport=box.width
    const first=unit.firstElementChild
    const priceWidth=first.getBoundingClientRect().width-parseFloat(getComputedStyle(first).paddingRight)
    const logoLeft=document.querySelector('header .logo').getBoundingClientRect().left
    const anchors={left:0,logo:Math.max(0,logoLeft-box.left),center:(box.width-priceWidth)/2,right:box.width-priceWidth}
    const offset=Math.round(anchors[row.dataset.start])%width-width
    const duration=width/speed*1000
    const frames=[offset,offset-width].map(x=>({transform:'translate3d('+x+'px,0,0)'}))
    if(!motion) motion=track.animate(frames,{duration,iterations:Infinity,easing:'linear'})
    else {
      // Keep the distance already scrolled when fresh data changes the run length.
      motion.effect.setKeyframes(frames)
      motion.effect.updateTiming({duration})
      motion.currentTime=restart?0:(travel%width)*1000/speed
    }
    syncMotion()
  }
  row.addEventListener('restart-ticker',()=>fit(true))
  function parse(obj) {
    const lastUpdated=Date.parse(obj?.lastUpdated)
    if(!Number.isFinite(lastUpdated)||lastUpdated>Date.now()+300000) return null
    const data={lastUpdated:new Date(lastUpdated).toISOString(),needsResync:obj.needsResync===true}
    for(const field of ['blockHeight','networkHashrate','difficulty','btcPrice']){
      if (Number.isFinite(obj[field]) && obj[field]>0 && (field!=='blockHeight'||Number.isSafeInteger(obj[field]))) data[field]=obj[field]
    }
    return fields.some(f=>f[3](data)) ? data : null
  }
  function render(data,online){
    current=data
    const saved=!online || data.needsResync || Date.now()-Date.parse(data.lastUpdated)>5*60000
    status.hidden=!saved
    const t=new Date(data.lastUpdated)
    when.textContent=(saved?'Saved ':'Updated ')+t.toLocaleString('en-US',{...(saved?{month:'short',day:'numeric',year:'numeric'}:{}),hour:'numeric',minute:'2-digit'})
    when.title=t.toString()
    fields.forEach((field,i)=>{
      const value=field[3](data)||'—'
      for(const el of [values[i],...track.querySelectorAll('[data-metric="'+field[0]+'"] b')]) if(el.textContent!==value) el.textContent=value
    })
    fit()
  }
  // Real, dated TeleDash sample for the private file's first offline launch.
  const snapshot={btcPrice:49277,blockHeight:981634,difficulty:134676186573113.92,networkHashrate:833725343261401200000,lastUpdated:'2026-12-26T03:53:00.205Z'}
  function saved(){
    if (current) return current
    try { return parse(JSON.parse(localStorage.getItem(storageKey))) || snapshot }
    catch { return snapshot }
  }
  function watching(){
    return !document.hidden && (dialog.open || (visible && ticker.isConnected && ticker.getClientRects().length))
  }
  async function refresh(){
    if(pending) return
    clearTimeout(timer)
    if(!watching()) return
    if(!navigator.onLine) return render(saved(),false)
    const wait=60000-(Date.now()-lastAttempt)
    if(wait>0) { timer=setTimeout(refresh,wait); return }
    lastAttempt=Date.now()
    pending=true
    const controller=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),10000)
    try {
      const res=await fetch(endpoint,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal})
      if(!res.ok) throw Error()
      const reply=await res.json()
      const data=reply.success && parse(reply.data)
      if(!data || (current && data.lastUpdated<current.lastUpdated)) throw Error()
      render(data,true)
      try { localStorage.setItem(storageKey,JSON.stringify(data)) } catch {}
    } catch { render(saved(),false) }
    finally {
      clearTimeout(timeout)
      pending=false
      if(watching()) timer=setTimeout(refresh,60000)
    }
  }
  panelMotion.onclick=()=>{ paused=!paused; syncMotion() }
  open.onclick=()=>{dialog.showModal(); syncMotion(); refresh()}
  document.querySelector('#network-close').onclick=()=>dialog.close()
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog) return
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) dialog.close()
  })
  dialog.addEventListener('close',syncMotion)
  new MutationObserver(syncMotion).observe(document.querySelector('#project-search'),{attributes:true,attributeFilter:['open']})
  const resize=new ResizeObserver(()=>fit())
  resize.observe(track.firstElementChild)
  resize.observe(open)
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    if(visible) updateClock()
    syncMotion()
    refresh()
  }).observe(ticker)
  document.addEventListener('visibilitychange',()=>{ updateClock();syncMotion();refresh() })
  window.addEventListener('hashchange',()=>{ if(dialog.open) dialog.close() })
  window.addEventListener('online',()=>{lastAttempt=0;refresh()})
  window.addEventListener('offline',()=>{render(saved(),false)})
  fit()
  refresh()
})()
