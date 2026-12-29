import {pinPose,projectPulse,sway} from './pin-pulse.js'
import {production,prepare,ease,ramp,groundWeight} from './motion.js'
import {baked} from './baked.js'
import {pressControls} from './press.js'
import {installPrompt} from './dos.js'
import {greetingMotion} from './greeting.js'
import {deskShadow} from './desk-shadow.js'
import {beats,mixes,gestures,stops,firstCut} from './score.js'

const $=s=>document.querySelector(s)
const doc=document.documentElement
const home=$('[data-page=home]'),shell=home.querySelector('.crt-set')
const machine=$('.computer'),stage=$('[data-build-stage]')
const enamel=stage.querySelector('.enamel svg')
const chip=stage.querySelector('.chip-cover')
let rockStart=null,coasting=false
function clearPulse(){
  if(!coasting)return
  coasting=false
  stage.removeAttribute('data-coast')
  for(const prop of ['opacity','transform','transform-origin'])chip.style.removeProperty(prop)
}
function resetPose(){
  clearPulse()
  rockStart=null
  canvas.style.removeProperty('transform')
}
function handOver(){
  const tilt=chip?.getAnimations().find(a=>a.animationName==='pin-sway')
  rockStart=tilt?Number(tilt.currentTime)*.001:null
  if(!chip)return
  // Only the light remains over the live package. Its plane is tied to
  // the actual 3D tips until that last glint has dissipated.
  stage.dataset.coast=useFilm?'film':'mesh'
  coasting=true
  for(const a of chip.querySelector('.pin-lights').getAnimations({subtree:true}))a.pause()
}
const powerButton=shell.querySelector('.crt-power')
const monitor=machine.querySelector('.monitor')
let canvas=machine.querySelector('.hardware canvas')
const deck=$('#motion-deck')
const skip=$('#motion-skip')
const opening=home.querySelector('.opening')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const caps=pressControls(shell,reduced)
const switchTravel=caps.switchTravel||(()=>{})
const closePrompt=installPrompt(machine,powerButton,caps)
const controls=deck?{seek:$('#shuttle'),speed:$('#speed'),play:$('#play'),phase:$('#component'),description:$('#caption'),seconds:$('#seconds')}:null
const onHome=()=>document.body.dataset.view==='home'
const replay=document.createElement('button')
replay.id='motion-replay'
replay.type='button'
const corner=new URLSearchParams(location.search).get('replay')
if(corner==='left'||corner==='right')replay.dataset.corner=corner
replay.innerHTML='<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 3v5h5M3.3 8a7 7 0 1 1 .4 5"/></svg><span class="word">Play<span class="suffix"> intro</span></span>'
replay.setAttribute('aria-label','Play intro')
if(!deck){
  const target=replay.dataset.corner?home:$('#outer > footer .rail')
  target.append(replay)
}
const glints=[[.09,.3,-.051,-.046],[.73,.066,.041,-.065],[.89,.66,.083,-.028],[.24,.78,-.064,.06],[.49,.125,.012,-.07],[.8,.25,.09,-.09]]
const glow=document.createElement('span')
glow.className='boot-glow'
glow.ariaHidden='true'
glow.innerHTML=glints.map(([x,y])=>'<i style="left:'+x*100+'%;top:'+y*100+'%"></i>').join('')
const cable=machine.querySelector('.mouse-cord')
const cordPath=cable.querySelector('#cord-path')
const length=cordPath.getTotalLength()
const paintDesk=deskShadow(shell,cordPath)
const hardware=machine.querySelector('.hardware')
const gems=[machine.querySelector('.g1'),machine.querySelector('.g2')]
const art=hardware.querySelector('.keepsake')
let decoding=false
const script=gestures.map(([selector,type,delay,length])=>({el:$(selector),type,delay,length}))
let scene,active=false,playing=false,failed=false,useFilm=false
let setup,initialHeart=1
let take=firstCut,time=0,frame=0,last=0,rate=1,lastPhase=-1
let size,graphicsTimer,lastCable=-1,lastGround=1
function measure(){
  const r=stage.getBoundingClientRect(),box=hardware.getBoundingClientRect()
  const next={width:r.width,height:r.height,stage:box.width,ox:box.x-r.x,oy:box.y-r.y}
  if(size&&size.bound===scene?.resize&&Object.keys(next).every(key=>size[key]===next[key]))return false
  size=next
  size.bound=scene?.resize
  frameCanvas(time>=beats.framed)
  return true
}
// Once the camera locks, spend the same pixel budget on just the
// computer, leaving room at the right for the incoming mouse. Keep the
// stage size and origin fixed relative to the finished artwork.
let closeFrame=false
function frameCanvas(detail){
  closeFrame=detail
  const s=size.stage
  const bounds=detail?{stage:s,width:Math.round(s*1.36),height:Math.round(s*1.29),
    ox:Math.round(s*.12),oy:Math.round(s*.04),
    portrait:size.width<size.height,detail}:size
  if(size.width>0&&size.height>0&&s>0)scene?.resize(bounds)
}
let previousPageTime
function animatePage(t){
  const local=t-mixes[take].reveal
  if(local<=0&&previousPageTime<=0||local>=1.12&&previousPageTime>=1.12)return
  previousPageTime=local
  opening.toggleAttribute('data-visible',local>=.52)
  for(const {el,type,delay,length} of script){
    if(!el)continue
    const u=ramp(local,delay,delay+length)
    const p=1-(1-u)**3
    const style=el.style
    if(u===1){style.removeProperty('opacity');style.removeProperty('transform');style.removeProperty('clip-path');continue}
    style.opacity=String(p)
    if(type==='scan'){
      style.clipPath='inset(-20% '+(100-115*(u*u*(3-2*u)))+'% -24% -8%)'
    }else if(type==='italic'){
      style.transform='translateX('+(1-p)*18+'px)'
    }else if(type==='key'){
      const lift=1-.22*(1-p)+.054*Math.sin(u*Math.PI*2.2)*Math.sin(Math.PI*u)
      style.transform='translateY('+(1-p)*13+'px) scale('+lift+')'
    }else{
      style.transform='translateY('+(1-p)*15+'px)'
    }
  }
}
function labelSwitch(on){
  const label=on?'Turn off computer':'Turn on computer'
  if(powerButton.title!==label){
    powerButton.title=label
    powerButton.setAttribute('aria-label',label)
  }
}
function groundShadow(t){
  if(paintDesk)return paintDesk(t,take,size)
  const weight=groundWeight(t)
  if(lastGround===weight)return
  hardware.style.filter=weight===0?'none':''
  lastGround=weight
  if(weight===1)hardware.style.removeProperty('--ground')
  else hardware.style.setProperty('--ground',weight)
}
function reveal(t){
  const on=t>=beats.power
  // Only the frame scrubber needs to position the LED by hand.
  if(deck&&on)machine.style.setProperty('--lens-off',String(1-ease(t,beats.power,beats.power+.12)))
  labelSwitch(on)
  const state=on?'lit':'building'
  if(doc.dataset.boot!==state)doc.dataset.boot=state
  // Once the camera settles, bring the live glyph up to full white before
  // covering the 3D one. Fading the blue face in at the same time dims both.
  const handoff=t-beats.framed
  const fit=handoff<0?'parts':t<beats.landed?'case':'ready'
  if(handoff>=0&&!decoding){
    decoding=true
    art.decode?.().catch(()=>{})
  }
  if(fit==='case'||shell.dataset.fit==='case'){
    powerButton.style.opacity=fit==='case'?String(ease(handoff,0,.09)):''
    art.style.opacity=fit==='case'?String(ease(handoff,.09,.18)):''
  }
  groundShadow(t)
  if(shell.dataset.fit!==fit)shell.dataset.fit=fit
  if(stage.hidden!==(fit==='ready'))stage.hidden=fit==='ready'
  shell.toggleAttribute('data-interactive',t>=beats.switch[1])
  // Prepare only the CRT during the hold. Leave the original switch face
  // untouched until the physical press begins.
  const warming=!deck&&fit==='ready'&&t<beats.switch[0]-.32
  if(warming!==shell.hasAttribute('data-warming')){
    shell.toggleAttribute('data-warming',warming)
    if(!warming)for(const a of monitor.getAnimations({subtree:true}))a.currentTime=0
  }
  const press=ramp(t,...beats.switch)
  switchTravel(press>0&&press<1?Math.sin(Math.PI*press)**2:0)
  if(fit==='parts'){if(!glow.hidden)glow.hidden=true;return}
  // The CRT lights first. The two case stars settle as the other sparks fly out.
  const sincePower=t-beats.power
  const glimmer=delay=>{
    const u=ramp(sincePower,delay,delay+.30)
    return 1-(1-u)**3+.36*Math.sin(Math.PI*u)**2
  }
  gems[0].style.setProperty('--gleam-a',glimmer(.18))
  gems[1].style.setProperty('--gleam-b',glimmer(.27))
  const laid=ease(t,...beats.cord)
  if(laid!==lastCable){
    cable.style.strokeDashoffset=String(length*(1-laid))
    lastCable=laid
  }
  const burst=sincePower-.12
  const flight=.46, stagger=.028
  if(burst<0||burst>=flight+(glints.length-1)*stagger){
    glow.hidden=true
    return
  }
  glow.hidden=false
  for(const [i,[,,dx,dy]] of glints.entries()){
    const life=ramp(burst-i*stagger,0,flight)
    const style=glow.children[i].style
    style.transform='translate('+(dx*life*100/.095-50)+'%,'+(dy*life*100/.095-50)+'%) rotate('+(life-.5)*38+'deg) scale('+Math.sin(Math.PI*life)**1.65+')'
  }
}
function hud(){
  if(!deck)return
  const {seek,seconds,play,phase,description}=controls
  const {seconds:duration,start=0}=mixes[take]
  const progress=ramp(time,start,beats.end)
  seek.max=duration;seek.value=progress*duration
  seek.style.setProperty('--played',(progress*100)+'%')
  seconds.value=(progress*duration).toFixed(2)+' s'
  const i=stops.findLastIndex(([at])=>at<=time+.15)
  if(i!==lastPhase){
    lastPhase=i
    phase.selectedIndex=Math.max(0,i)
    description.textContent=stops[Math.max(0,i)][2]
  }
  const label=playing?'Pause':time>=beats.end?'Replay':'Play'
  if(play.title!==label){
    play.title=label;play.setAttribute('aria-label',label)
    play.querySelector('path').setAttribute('d',playing?'M6 4h4v16H6zm8 0h4v16h-4z':'M6 3v18l15-9z')
  }
}
function paint(t){
  time=Math.min(beats.end,Math.max(t,0))
  const pose=pinPose(rockStart,time)
  if(time<beats.landed&&size?.width){
    const detail=time>=beats.framed
    if(closeFrame!==detail)frameCanvas(detail)
    scene?.draw(time,take,initialHeart,pose)
  }
  if(useFilm&&(pose||canvas.style.transform)){
    const side=Math.min(size.height,size.width*94/90)
    canvas.style.transform=pose?'translate('+pose.x*side+'px,'+pose.y*side+'px) rotate('+pose.roll+'deg) rotateY('+pose.yaw+'deg)':''
  }
  if(coasting){
    const until=useFilm?.068:sway.glint
    if(time>=until)clearPulse()
    else{
      if(useFilm){
        chip.style.transformOrigin='center'
        const {x=0,y=0,yaw=0,roll=0}=pose||{}
        chip.style.transform='translate('+x*100+'%,'+y*100+'%) rotate('+roll+'deg) rotateY('+yaw+'deg)'
      }
      else projectPulse(chip,scene)
      chip.style.opacity=1-ease(time,0,until)
    }
  }
  reveal(time);animatePage(time);hud()
}
function stop(){
  clearPulse()
  cancelAnimationFrame(frame);playing=false;last=0;hud()
  stage.removeAttribute('data-start')
  if(deck&&active&&time>=beats.power)syncScreen()
}
function syncScreen(){
  for(const a of monitor.getAnimations({subtree:true})){
    a.pause()
    a.currentTime=(time-beats.power)*1000
  }
}
function resumeScreen(){
  if(deck)for(const a of monitor.getAnimations({subtree:true})){
    if(a.playState==='paused')a.play()
  }
}
// Sync to the decoded computer, including early skips. Cascade continues
// after the computer settles. Never hide the greeting again for late artwork.
const greetingTracks=new Set()
function cancelGreeting(){
  for(const track of greetingTracks)track.cancel()
  greetingTracks.clear()
}
function startGreeting(entrance){
  if(reduced.matches||doc.hasAttribute('data-boot')||opening.hasAttribute('data-greeted'))return
  opening.setAttribute('data-greeted','')
  cancelGreeting()
  greetingMotion(opening,track=>{
    if(entrance?.startTime!=null)track.startTime=entrance.startTime
    greetingTracks.add(track)
    track.onfinish=()=>greetingTracks.delete(track)
  }).cascade()
}
shell.addEventListener('animationstart',event=>{
  if(event.target!==shell||event.pseudoElement||!['scan-in','soft-pop'].includes(event.animationName))return
  startGreeting(shell.getAnimations().find(a=>a.animationName===event.animationName))
})
opening.addEventListener('animationstart',event=>{
  if(event.target===opening&&event.animationName==='reveal-greeting')startGreeting()
})
reduced.addEventListener('change',cancelGreeting)

// Don't replay the entrance on a trip back from Projects or after assembly.
shell.addEventListener('animationend',event=>{
  if(event.target!==shell||event.pseudoElement)return
  if(event.animationName==='scan-in'||event.animationName==='soft-pop'){
    shell.setAttribute('data-seated','')
    opening.removeAttribute('data-greeted')
  }
})
function finish(){
  stop()
  if(shell.dataset.fit==='ready')shell.setAttribute('data-seated','')
  resetPose()
  previousPageTime=undefined
  machine.style.removeProperty('--lens-off')
  setup?.return()
  setup=null
  labelSwitch(machine.dataset.power!=='off')
  active=false;time=beats.end
  delete doc.dataset.boot
  delete doc.dataset.arrival
  delete doc.dataset.suspended
  opening.removeAttribute('data-visible')
  glow.remove()
  art.style.opacity=powerButton.style.opacity=''
  groundShadow(beats.end)
  delete shell.dataset.fit
  shell.removeAttribute('data-warming')
  switchTravel(0)
  shell.removeAttribute('data-interactive')
  gems[0].style.removeProperty('--gleam-a')
  gems[1].style.removeProperty('--gleam-b')
  decoding=false
  resumeScreen()
  cable.style.removeProperty('stroke-dasharray')
  cable.style.removeProperty('stroke-dashoffset')
  for(const {el} of script)if(el) for(const prop of ['opacity','transform','clip-path'])el.style.removeProperty(prop)
  stage.hidden=false
  hud()
  if(scene&&!deck){
    clearTimeout(graphicsTimer)
    if(useFilm){
      scene.dispose();scene=null;size=null;canvas.width=canvas.height=1
      return
    }
    graphicsTimer=setTimeout(()=>{
      if(!active){scene?.dispose();scene=null;size=null;canvas.width=canvas.height=1}
    },600)
  }
}
function useRecording(){
  setup?.return()
  setup=null
  useFilm=true
  const next=canvas.cloneNode(false)
  canvas.replaceWith(next)
  canvas=next
  scene?.dispose()
  scene=active?baked(canvas,stage,fallback):null
  // The recording follows the close-up camera. Keep the transport usable.
  if(deck){
    for(const button of deck.querySelectorAll('[data-take]')){
      button.disabled=button.dataset.take!=='macro'
      button.setAttribute('aria-pressed',String(!button.disabled))
    }
  }
  take='macro'
}
function fallback(e){
  if(active&&!useFilm){
    try{
      useRecording()
      measure()
      paint(time)
      if(playing)play()
      return
    }catch(err){e=err}
  }
  console.warn('D++ · motion unavailable',e)
  failed=true;finish()
  replay.remove()
  if(deck)deck.remove()
}
// Filter single late refreshes over several frames. Preserve normal 30,
// 60 and 120 Hz cadence and discard long stalls instead of skipping a press.
let cadence=0,carry=0
function step(now){
  if(!last){
    last=now
    cadence=carry=0
    return 0
  }
  const dt=Math.min(.05,Math.max(0,(now-last)*.001))
  last=now
  if(!cadence)cadence=Math.min(dt,1/60)
  cadence+=.18*(dt-cadence)
  carry=Math.min(.045,carry+dt-cadence)
  const repay=.14*carry
  carry-=repay
  return cadence+repay
}
function loop(now){
  if(!playing||!active)return
  if(!onHome())return finish()
  if(document.hidden){last=0;return}
  if(setup){
    try{
      // Use the rest of a small preparation budget on cheap phases.
      // Hand off on the very frame the last phase finishes.
      const deadline=performance.now()+4
      do{
        const part=setup.next()
        if(part.done){
          scene=part.value
          setup=null
          measure()
          if(size.width&&size.height&&size.stage)scene.warm()
        }
      }while(setup&&performance.now()<deadline)
    }catch(e){fallback(e);return}
    if(setup){frame=requestAnimationFrame(loop);return}
  }
  // Once the keys land, the live computer takes over and the hidden stage
  // measures 0 x 0 on resize or tab restore. Power-on needs no more frames.
  if(time<beats.landed&&(!size?.width||!size.height||!size.stage)){
    last=0;frame=requestAnimationFrame(loop);return
  }
  if(time<beats.landed&&scene.waiting){
    // Preserve the clock over a missed decode, so the next good frame
    // can use its normal time budget. Initial buffering has no playhead.
    frame=requestAnimationFrame(loop);return
  }
  if(stage.hasAttribute('data-start')){
    // The same image textures the case and keys during assembly. Keep the
    // chip pulsing while it downloads so the build never outruns its art.
    if(!art.complete){frame=requestAnimationFrame(loop);return}
    // Pick up the live size rather than snapping back to the small stamp.
    if(enamel&&!useFilm){
      const transform=getComputedStyle(enamel).transform
      if(transform!=='none')initialHeart=new DOMMatrixReadOnly(transform).a
    }
    if(time===0&&take==='macro')handOver()
    stage.removeAttribute('data-start')
  }
  const speed=rate*(beats.end-(mixes[take].start||0))/mixes[take].seconds
  const wall=last?Math.max(0,now-last)*.001:0
  let next=time+step(now)*speed
  // First paint of the static homepage can consume a few refreshes. Count
  // that time as part of the rest but leave time to rewind before contact.
  if(time>=beats.landed&&time<beats.switch[0]-.16&&wall>.05){
    next=Math.min(beats.switch[0]-.16,time+wall*speed)
    cadence=carry=0
  }
  if(next>=beats.end)return finish()
  try{paint(next)}catch(e){fallback(e);return}
  frame=requestAnimationFrame(loop)
}
function play(){
  if(!active||failed)return
  cancelAnimationFrame(frame)
  if(time>=beats.power)resumeScreen()
  last=0;playing=true;hud()
  doc.toggleAttribute('data-suspended',document.hidden)
  if(!document.hidden)frame=requestAnimationFrame(loop)
}
function enter(){
  if(!onHome()||failed)return false
  closePrompt()
  switchTravel(0,true)
  clearTimeout(graphicsTimer)
  active=true
  stage.toggleAttribute('data-start',take==='macro'&&!scene)
  doc.dataset.boot='building'
  cancelGreeting()
  opening.removeAttribute('data-greeted')
  shell.removeAttribute('data-seated')
  cable.style.strokeDasharray=length+' '+length
  lastCable=-1
  glow.hidden=true
  shell.appendChild(glow)
  if(machine.dataset.power==='off'){
    active=false
    $('.crt-power').click()
    active=true
  }
  try{
    if(!scene){
      if(useFilm)scene=baked(canvas,stage,fallback)
      else if(!deck)setup=prepare(canvas)
      else try{scene=production(canvas)}catch{useRecording()}
    }
    const changed=measure()
    if(deck&&changed&&scene?.warm&&size.width&&size.height&&size.stage)scene.warm()
    replay.querySelector('.word').firstChild.data='Replay'
    replay.setAttribute('aria-label','Replay intro')
    return true
  }catch(e){fallback(e);return false}
}
function start(mode=take){
  if(failed||!onHome())return
  stop()
  resetPose()
  initialHeart=1
  take=useFilm?'macro':mode;time=mixes[take].start||0
  if(deck)for(const opt of controls.phase.options)opt.disabled=Number(opt.value)<time
  if(deck)for(const button of deck.querySelectorAll('[data-take]'))button.setAttribute('aria-pressed',String(button.dataset.take===take))
  if(!enter())return
  try{
    paint(time)
    play()
  }catch(e){fallback(e)}
}
function seek(at,waited=null){
  stop()
  resetPose()
  if(!reduced.matches&&take==='macro')rockStart=waited
  initialHeart=1
  if(!active && !enter())return
  stage.removeAttribute('data-start')
  try{
    paint(at)
    // The review playhead can also position the actual CRT switch-on frame.
    if(time>=beats.power)syncScreen()
  }catch(e){fallback(e)}
}
if(deck){
  for(const [t,label] of stops)controls.phase.add(new Option(label,t))
  controls.phase.onchange=()=>seek(Number(controls.phase.value))
  for(const b of deck.querySelectorAll('[data-take]'))b.onclick=()=>start(b.dataset.take)
  controls.seek.oninput=e=>{
    const {start=0,seconds}=mixes[take]
    seek(start+Number(e.target.value)/seconds*(beats.end-start))
  }
  controls.speed.onchange=e=>{rate=Number(e.target.value)}
  controls.play.onclick=()=>{if(playing)stop();else if(!active||time>=beats.end)start();else play()}
  $('#replay').onclick=()=>start()
  // Keep a deterministic inspection interface in the study only.
  window.buildStudy={seek,start,finish,stop,play,beats,get time(){return time},get playing(){return playing},get active(){return active},get take(){return take},get failed(){return failed}}
}
function leave(){if(active||doc.dataset.boot)finish()}
window.addEventListener('hashchange',leave)
// Do not consume the intro when the browser opens this in a background
// tab. Preserve explicit study pauses and reset the clock on every return.
function visibility(){
  if(!active)return
  cancelAnimationFrame(frame)
  last=0
  doc.toggleAttribute('data-suspended',document.hidden)
  if(document.hidden)return
  try{
    measure()
    paint(time)
    if(playing)play()
  }catch(e){fallback(e)}
}
window.addEventListener('pagehide',e=>{if(!e.persisted)leave()})
window.addEventListener('pageshow',e=>{if(e.persisted)visibility()})
document.addEventListener('visibilitychange',visibility)
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  if(active&&!useFilm)fallback('graphics context lost')
  else if(!useFilm)useRecording()
})
const observer=new ResizeObserver(()=>{if(active&&onHome()&&!document.hidden&&measure())paint(time)})
observer.observe(home)
if(deck)new ResizeObserver(()=>{
  skip.style.setProperty('--tray',deck.offsetHeight+'px')
}).observe(deck)
skip.addEventListener('click',e=>{
  finish()
  if(!e.detail)opening.querySelector('h1').focus({preventScroll:true})
})
document.addEventListener('keydown',e=>{
  if(!active)return
  if(e.key==='Escape'){e.preventDefault();finish();return}
  if(e.key==='Tab'&&e.target!==document.body&&e.target!==skip&&!deck?.contains(e.target))finish()
})
document.addEventListener('focusin',e=>{
  if(e.target===skip)return
  if(!deck&&e.target.closest('header .logo'))return
  if(active&&!deck?.contains(e.target))finish()
})
document.addEventListener('click',e=>{
  if(!active||deck?.contains(e.target)||skip.contains(e.target))return
  if(!deck && e.target.closest('header .logo'))return
  if(!e.target.closest('a,button,summary,input,select,textarea,[role="button"]'))return
  finish()
},true)
if(!deck){
  replay.addEventListener('click',()=>{
    window.scrollTo({top:0,behavior:'instant'})
    start(firstCut)
    if(active)skip.focus({preventScroll:true})
  })
  $('header .logo').addEventListener('click',e=>{
    if(!onHome()||failed)return
    e.preventDefault()
    window.scrollTo(0,0)
    if(active)finish()
    else start(firstCut)
  })
}
if(onHome()&&doc.dataset.boot==='loading'){
  start(deck&&new URLSearchParams(location.search).get('view')==='case'?'case':firstCut)
}else finish()
