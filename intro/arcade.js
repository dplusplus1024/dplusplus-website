import {text} from './arcade-type.js'
import {rally} from './rally.js'
import {hop} from './hop.js'

const step=1/120
const clamp=(n,max)=>Math.max(0,Math.min(max,n))
const normalize=key=>key.length===1?key.toLowerCase():key
export const games={rally,hop}

// Draw below the same curved clip, moving scanlines and glass as DOS.
// Each cartridge owns its simulation. Only the active one gets a clock.
export function playGame(display,name,machine,ready,keyAt){
  const game=games[name]()
  const mount=document.createElementNS(display.namespaceURI,'foreignObject')
  mount.setAttribute('width',320)
  mount.setAttribute('height',240)
  const canvas=document.createElement('canvas')
  canvas.width=320
  canvas.height=240
  canvas.className='arcade'
  const ctx=canvas.getContext('2d')
  mount.append(canvas)
  display.replaceChildren(mount)
  display.dataset.demo=name
  const events=new AbortController()
  const listen=(target,event,fn)=>target.addEventListener(event,fn,{signal:events.signal})
  const held=new Set()
  let frame,last,paused=false,pointer,cap,fromGlass=false
  let elapsed=0
  function paint(){
    ctx.clearRect(0,0,320,240)
    ctx.save()
    game.draw(ctx)
    ctx.restore()
    if(paused){
      ctx.fillStyle='#09052cbb'
      ctx.fillRect(0,0,320,240)
      text(ctx,'PAUSED',160,84,5,'#7dff66','center')
      text(ctx,'TAP OR P',160,139,2,'#fff','center')
    }
  }
  function next(now){
    if(!ready()){pause();return}
    // Keep physics independent of the display rate, without playing
    // through a long frame or tab change on the player's behalf.
    elapsed+=Math.min(.08,(now-(last??now))/1000)
    last=now
    while(elapsed>=step){
      game.update(step)
      elapsed-=step
    }
    paint()
    frame=requestAnimationFrame(next)
  }
  function release(){
    if(pointer!=null)game.pointer(0,0,'cancel')
    pointer=null
    cap=null
    for(const k of held)game.key(k,false)
    held.clear()
  }
  function pause(){
    if(paused)return
    paused=true
    cancelAnimationFrame(frame)
    release()
    // Let the current picture collapse with the tube during power-off.
    if(machine.dataset.power==='on')paint()
  }
  function resume(){
    paused=false
    last=null
    frame=requestAnimationFrame(next)
  }
  function key(value,down){
    const k=normalize(value)
    if(!down){
      if(held.delete(k))game.key(k,false)
      return
    }
    if(paused){
      if(['p','Enter',' '].includes(k))resume()
      return
    }
    if(k==='p')return pause()
    if(!held.has(k)){
      held.add(k)
      game.key(k,true)
    }
  }
  // Convert the pointer back through the tilted screen, even if a
  // captured drag strays outside the bezel.
  function touch(e){
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(display.getScreenCTM().inverse())
    const phase={pointerdown:'down',pointermove:'move',pointerup:'up',pointercancel:'cancel'}[e.type]
    if(phase==='down'){
      if(!e.isPrimary||e.button!==0||!ready())return
      fromGlass=p.x>=0&&p.x<320&&p.y>=0&&p.y<240
      if(!fromGlass){
        // W and S also work when held on the computer's own keyboard.
        const k=keyAt?.(e)
        if(!paused&&name==='rally'&&(k==='w'||k==='s')){
          cap=k
          key(k,true)
        }
        return
      }
      if(paused)return resume()
      pointer=e.pointerId
      machine.setPointerCapture(e.pointerId)
    }
    if(phase==='up'||phase==='cancel'){
      if(cap!=null&&e.isPrimary){key(cap,false);cap=null}
      if(pointer!==e.pointerId)return
      pointer=null
    }else if(pointer!==e.pointerId)return
    game.pointer(clamp(p.x,319),clamp(p.y,239),phase)
  }
  listen(machine,'pointerdown',touch)
  listen(machine,'pointermove',e=>{if(pointer===e.pointerId)touch(e)})
  for(const event of ['pointerup','pointercancel'])listen(window,event,e=>{
    if(pointer===e.pointerId||cap!=null)touch(e)
  })
  listen(window,'keyup',e=>key(e.key,false))
  listen(window,'blur',pause)
  // A dismissed dialog can leave keys going to its trigger or hidden input.
  // Restore the game controls without resuming play on the visitor's behalf.
  for(const dialog of document.querySelectorAll('dialog'))listen(dialog,'close',()=>{
    if(paused&&ready())machine.focus({preventScroll:true})
  })
  for(const event of ['visibilitychange','focusin'])listen(document,event,()=>{if(!ready())pause()})
  listen(window,'hashchange',()=>{if(!ready())pause()})
  paint()
  resume()
  return {key,pause,get fromGlass(){return fromGlass},stop(){
    events.abort()
    cancelAnimationFrame(frame)
    release()
    mount.remove()
  }}
}
