// Study only. Move the live controls together so typing, filtering and focus
// still use search.js. The playback rail is outside every animated layer.
(() => {
  const dialog=document.querySelector('#project-search')
  const query=dialog.querySelector('#search-query')
  const results=dialog.querySelector('#search-results')
  const bar=dialog.querySelector('.search-bar')
  const lens=bar.querySelector('svg')
  const sheet=document.createElement('div')
  sheet.className='search-sheet'
  const style=getComputedStyle(dialog)
  sheet.style.background=style.backgroundImage
  sheet.style.border=style.border
  sheet.style.boxShadow=style.boxShadow
  dialog.style.boxShadow='none'
  dialog.style.background='none'
  dialog.style.border='0'
  sheet.append(...dialog.children)
  const beam=document.createElement('i')
  beam.className='scan-line'
  beam.setAttribute('aria-hidden','true')
  sheet.append(beam)
  const controls=document.createElement('div')
  controls.className='search-study'
  controls.innerHTML=`<div class="rail">
    <div class="options" role="group" aria-label="Search entrance"></div>
    <div class="playback">
      <button type="button" aria-pressed="false">Half speed</button>
      <input type="range" min="0" step="1" value="0" aria-label="Animation position">
      <button type="button"><svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M3 2v6h6M3 8a7.4 7.4 0 1 1 .4 5"/></svg>Replay</button>
    </div>
  </div>`
  dialog.append(sheet,controls)
  const options=controls.querySelector('.options')
  const [slow,seek,replay]=controls.querySelector('.playback').children
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const ease='cubic-bezier(.18,.78,.29,1)'
  const clear={opacity:1,transform:'none'}
  const open='inset(0% 0% 0% 0%)'
  let current='Pop', tracks=[], tick, half=false, end=0, reveal=0

  function animate(el,frames,duration,delay=0,easing=ease){
    const track=el.animate(frames,{duration,delay,easing,fill:'backwards'})
    track.pause()
    tracks.push(track)
    end=Math.max(end,duration+delay)
    if(frames[0].clipPath)reveal=duration+delay
  }
  function twinkle(delay){
    animate(lens,[{opacity:0,transform:'rotate(-32deg) scale(.32)'},clear],310,delay)
  }
  const effects={
    Pop(){
      sheet.style.transformOrigin='50% 15%'
      animate(sheet,[{opacity:0,transform:'scale(.72)'},{opacity:1,offset:.4},clear],420)
      twinkle(90)
    },
    Zoom(){
      // Let the search button unfold into the bar, then open the drawer.
      const source=document.querySelector('header .open-search').getBoundingClientRect()
      const {x,y,width,height}=sheet.getBoundingClientRect()
      const dx=source.width?source.x+source.width/2-x-width/2:width*.45
      const dy=source.width?source.y+source.height/2-y-bar.offsetHeight/2:-y
      sheet.style.transformOrigin='50% '+bar.offsetHeight/2+'px'
      animate(sheet,[{opacity:0,transform:'translate('+dx+'px,'+dy+'px) scale(.14)'},{opacity:1,offset:.45},clear],375)
      animate(sheet,[{clipPath:'inset(0% 0% '+100*(1-bar.offsetHeight/height)+'% 0%)'},{clipPath:open}],325,185)
      twinkle(130)
    },
    Scan(){
      const h=sheet.offsetHeight
      const y=Math.min(30,h/2)
      const cut='calc(100% - '+(y+2)+'px)'
      animate(sheet,[
        {clipPath:'inset('+y+'px 49% '+cut+' 49%)'},
        {clipPath:'inset('+y+'px 0% '+cut+' 0%)',offset:.2},
        {clipPath:open}
      ],540,0,'cubic-bezier(.32,0,.16,1)')
      animate(beam,[
        {opacity:1,transform:'translateY('+y+'px)'},
        {opacity:1,transform:'translateY('+y+'px)',offset:.2},
        {opacity:1,offset:.9},
        {opacity:0,transform:'translateY('+(h-4)+'px)'}
      ],540,0,'cubic-bezier(.32,0,.16,1)')
    },
    Cascade(){
      sheet.style.transformOrigin='50% 0%'
      animate(sheet,[{opacity:0,transform:'translateY(-2rem)'},clear],320)
      animate(sheet,[{clipPath:'inset(0% 0% 100% 0%)'},{clipPath:open}],470)
      twinkle(60)
      let delay=95
      for(const item of results.children){
        const visible=item.getBoundingClientRect().top<sheet.getBoundingClientRect().bottom
        if(!visible)break
        animate(item,[{opacity:0,transform:'translateY(-13px)'},clear],270,delay)
        const icon=item.querySelector('img')
        if(icon)animate(icon,[{opacity:0,transform:'scale(.36) rotate(-12deg)'},clear],290,delay+35)
        delay+=42
      }
    }
  }

  function clearTracks(){
    cancelAnimationFrame(tick)
    for(const track of tracks)track.cancel()
    tracks=[]
    end=reveal=0
    sheet.style.removeProperty('transform-origin')
  }
  function show(ms){
    seek.value=Math.round(ms)
    seek.setAttribute('aria-valuetext',seek.value+' milliseconds')
    seek.style.setProperty('--progress',100*seek.value/seek.max+'%')
  }
  function run(play=true){
    clearTracks()
    effects[current]()
    // Clipping hides the shadow too. Ease it in once the drawer is open.
    if(reveal)animate(sheet,[{boxShadow:'none'},{boxShadow:sheet.style.boxShadow}],145,reveal)
    seek.max=end
    show(play?0:end)
    for(const track of tracks){
      track.playbackRate=half ? .5 : 1
      track.currentTime=play?0:end
      if(play)track.play()
    }
    const clock=tracks.reduce((a,b)=>a.effect.getComputedTiming().endTime>b.effect.getComputedTiming().endTime?a:b)
    const follow=()=>{
      show(clock.currentTime)
      if(clock.currentTime<end && clock.playState!=='finished')tick=requestAnimationFrame(follow)
      else show(end)
    }
    if(play)tick=requestAnimationFrame(follow)
  }
  function settle(){
    clearTracks()
    show(Number(seek.max))
  }
  function choose(name){
    current=name
    for(const button of options.children)button.setAttribute('aria-pressed',button.textContent===name)
    if(dialog.open)run()
  }
  for(const name of Object.keys(effects)){
    const button=document.createElement('button')
    button.type='button'
    button.textContent=name
    button.onclick=()=>choose(name)
    options.append(button)
  }
  choose(current)
  slow.onclick=()=>{
    half=!half
    slow.setAttribute('aria-pressed',half)
    run()
  }
  replay.onclick=()=>run()
  seek.oninput=()=>{
    const ms=seek.valueAsNumber
    if(!tracks.length)run(false)
    cancelAnimationFrame(tick)
    for(const track of tracks){
      track.pause()
      track.currentTime=ms
    }
    show(ms)
  }
  // Return immediately to the live results when filtering or navigating.
  query.addEventListener('input',settle)
  query.addEventListener('keydown',e=>{if(e.key.startsWith('Arrow'))settle()})
  results.addEventListener('wheel',settle,{passive:true})
  results.addEventListener('touchstart',settle,{passive:true})
  reduced.addEventListener('change',settle)
  const resize=()=>dialog.style.setProperty('--study-height',(window.visualViewport?.height??innerHeight)+'px')
  window.visualViewport?.addEventListener('resize',resize)
  window.addEventListener('resize',resize)
  new MutationObserver(()=>{
    if(!dialog.open)return clearTracks()
    resize()
    run(!reduced.matches)
  }).observe(dialog,{attributes:true,attributeFilter:['open']})
  window.openProjectSearch()
})()
