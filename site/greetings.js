// Keep the real homepage, including the keyboard, ticker and navigation.
const root=document.documentElement
const home=document.querySelector('[data-page=home]')
const shell=home.querySelector('.crt-set')
const panel=home.querySelector('.opening')
const title=panel.querySelector('h1')
const copy=panel.querySelector('.intro')
const actions=panel.querySelector('.actions')
const original=title.innerHTML
title.setAttribute('aria-label',title.textContent)
const reduced=matchMedia('(prefers-reduced-motion:reduce)')
const takes=document.createElement('nav')
takes.className='takes'
takes.setAttribute('aria-label','Greeting animation')
document.querySelector('header .line').append(takes)
const playback=document.createElement('div')
playback.className='rail playback'
playback.innerHTML=`
  <button type="button" aria-pressed="false">Half speed</button>
  <input type="range" min="0" step="1" value="0" aria-label="Animation position">
  <button type="button">
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 2v6h6M3 8a7.4 7.4 0 1 1 .3 5"/></svg>
    Replay
  </button>`
document.querySelector('#outer > footer').append(playback)
const [slow,seek,replay]=playback.children
const ease='cubic-bezier(.18,.78,.29,1)'
let current='Cascade', tracks=[], frame, ready=false, splitTitle
const settled={opacity:1,transform:'none'}

function animate(target,frames,delay,duration,easing=ease,fill='backwards'){
  const track=target.animate(frames,{delay,duration,easing,fill})
  track.pause()
  tracks.push(track)
}
function pop(element,delay,duration,scale){
  animate(element,[
    {opacity:0,transform:'scale('+scale+')'},
    {opacity:1,offset:.4},settled
  ],delay,duration)
}
function lift(element,delay,distance){
  animate(element,[{opacity:0,transform:'translateY('+distance+'px)'},settled],delay,320)
}
function follow(delay){
  lift(copy,delay,12)
  pop(actions.querySelector('.primary'),delay+85,320,.86)
  lift(actions.querySelector('#shuffle'),delay+155,8)
}

// Preserve the heading's original inline boxes, typography and word break.
function letters(){
  const walker=document.createTreeWalker(title,NodeFilter.SHOW_TEXT)
  const nodes=[],glyphs=[]
  while(walker.nextNode())nodes.push(walker.currentNode)
  for(const node of nodes){
    const pieces=[...node.textContent].map(char=>{
      if(char===' ')return char
      const span=document.createElement('span')
      span.className='glyph'
      span.textContent=char
      glyphs.push(span)
      return span
    })
    node.replaceWith(...pieces)
  }
  splitTitle=[...title.childNodes]
  return glyphs
}

const versions={
  Sync(){
    pop(panel,0,420,.78)
  },
  Cascade(){
    pop(title,75,400,.78)
    follow(190)
  },
  Wave(){
    letters().forEach((glyph,i)=>{
      animate(glyph,[{opacity:0,top:'.29em'},{opacity:1,top:'0em'}],
        50+i*32,285,'cubic-bezier(.2,.72,.26,1)')
    })
    follow(405)
  },
  Type(){
    const glyphs=letters()
    let t=75
    glyphs.forEach((glyph,i)=>{
      const hold=i===glyphs.length-1?140:glyphs[i+1].parentNode!==glyph.parentNode?145:55
      animate(glyph,[{opacity:0},{opacity:0}],0,t,'linear','none')
      const caret=document.createElement('i')
      caret.className='caret'
      caret.setAttribute('aria-hidden','true')
      glyph.append(caret)
      animate(caret,[{opacity:1},{opacity:1}],t,hold,'linear','none')
      t+=hold
    })
    lift(copy,t-180,9)
    pop(actions,t-90,300,.91)
  }
}

function progress(time){
  seek.value=time
  // Chrome can round the spacing of separate glyphs differently. Always
  // finish with the untouched heading and keep the spans for reverse seeks.
  if(splitTitle){
    const split=title.firstChild===splitTitle[0]
    if(split && seek.value===seek.max)title.innerHTML=original
    if(!split && seek.value!==seek.max)title.replaceChildren(...splitTitle)
  }
  seek.style.setProperty('--progress',100*seek.value/seek.max+'%')
  seek.setAttribute('aria-valuetext',seek.value+' milliseconds')
}
function clear(){
  cancelAnimationFrame(frame)
  for(const track of tracks)track.cancel()
  tracks=[]
  shell.classList.remove('demo')
  if(splitTitle)title.innerHTML=original
  splitTitle=null
}
function run(play=true){
  if(!ready)return
  clear()
  // Run the production Soft pop and the chosen text on the same clock.
  void shell.offsetWidth
  shell.classList.add('demo')
  const computer=shell.getAnimations().find(a=>a.animationName==='soft-pop')
  if(computer)tracks.push(computer)
  versions[current]()
  const clock=tracks.reduce((a,b)=>end(a)>end(b)?a:b)
  function end(track){return track.effect.getComputedTiming().endTime}
  seek.max=Math.round(end(clock))
  for(const track of tracks){
    track.playbackRate=slow.getAttribute('aria-pressed')==='true' ? .5 : 1
    track.currentTime=play?0:end(clock)
    if(play)track.play()
  }
  function tick(){
    progress(clock.currentTime)
    if(clock.playState==='running')frame=requestAnimationFrame(tick)
  }
  tick()
}
function choose(name){
  current=name
  for(const button of takes.children)button.setAttribute('aria-pressed',button.textContent===name)
  run()
}
for(const name of Object.keys(versions)){
  const button=document.createElement('button')
  button.textContent=name
  button.onclick=()=>choose(name)
  takes.append(button)
}
choose(current)
// The logo returns to the regular homepage without launching a second
// animation while a take is paused.
document.querySelector('header .logo').addEventListener('click',event=>{
  if(document.body.dataset.view!=='home')return
  event.stopImmediatePropagation()
  event.preventDefault()
  location.assign('/skip')
},{capture:true})
seek.oninput=()=>{
  cancelAnimationFrame(frame)
  for(const track of tracks){
    track.pause()
    track.currentTime=seek.valueAsNumber
  }
  progress(seek.valueAsNumber)
}
slow.onclick=()=>{
  slow.setAttribute('aria-pressed',slow.getAttribute('aria-pressed')!=='true')
  run()
}
replay.onclick=()=>run()
window.addEventListener('hashchange',()=>{
  if(document.body.dataset.view!=='home')clear()
  else run(!reduced.matches)
})

// Wait for the same decoded case as the live page. A failed request must
// never strand the text or links behind the loading state.
function start(){
  observer.disconnect()
  clearTimeout(fallback)
  ready=true
  try{
    if(document.body.dataset.view==='home')run(!reduced.matches)
  }finally{
    root.setAttribute('data-typeset','')
  }
}
const observer=new MutationObserver(start)
const fallback=setTimeout(start,2400)
if(shell.hasAttribute('data-art-ready'))start()
else observer.observe(shell,{attributes:true,attributeFilter:['data-art-ready']})
