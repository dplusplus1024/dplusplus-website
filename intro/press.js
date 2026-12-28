import {rows,profile,greenReturn} from './keycaps.js'
import {switchContour,mouseOutline} from './crystal.js'

// The same 1254-unit molds are used by the 3D build, the finished controls
// and their pointer tests. Only the touched parts need drawing once seated.
const unit=1254, top=790, height=430
// Each paddle has its own curved face and a hinge at the palm-rest seam.
const leftFace='M 1024 1016 Q 1043 969 1080 964 Q 1106 958 1130 963 L 1103 1003 Q 1049 999 1024 1016 Z'
const rightFace='M 1136 964 Q 1184 966 1200 989 Q 1212 1007 1194 1043 Q 1181 1016 1111 1005 Z'
// Top to bottom, in the same order as the keycap molds.
const letters=[
  [...'qwertyuiop+','Backspace'],
  [..."asdfghjkl;'"],
  [...'zxcvbnm,./'],
  ['Escape','₿','♥',' ','!','?','-']
]
function moldControls(){
  const profiles=rows.map((row,r)=>row.map((corners,c)=>({
    name:corners[2]-corners[0]>200?'space':'key-'+(r+1)+'-'+(c+1),
    value:letters[r][c],shape:new Path2D(profile(corners,r)),y:corners[1],r,c,
    bounds:[corners[0]-36,corners[1]-10,corners[2]+12,corners[3]+66]
  })))
  const enter={name:'enter',value:'Enter',shape:new Path2D(greenReturn),y:1015,bounds:[718,1005,910,1122]}
  profiles[2].push(enter)
  const keys=profiles.flat(), space=keys.find(k=>k.name==='space')
  const mouse={name:'mouse',shape:new Path2D(mouseOutline),face:new Path2D(leftFace)}
  const right={name:'mouse-right',face:new Path2D(rightFace)}
  const power={name:'power',shape:new Path2D(switchContour)}
  return {keys,space,enter,mouse,right,power}
}
const clamp=u=>Math.max(0,Math.min(1,u))
const pressMS=76, contactMS=122, liftMS=177

export function pressControls(shell,reduced){
  if(typeof Path2D==='undefined')return {}
  const {keys,space,enter,mouse,right,power}=moldControls()
  const button=shell.querySelector('.crt-power'),computer=shell.querySelector('.computer')
  const art=computer.querySelector('.keepsake')
  const layer=document.createElement('canvas')
  layer.className='press-surface'
  layer.setAttribute('aria-hidden','true')
  layer.width=unit;layer.height=height
  computer.append(layer)
  const ctx=layer.getContext('2d')
  if(!ctx)return {}
  const held=new Map(),travel=new Map()
  let frame=0,boot=0
  function find(e){
    if(button.contains(e.target))return power
    const r=art.getBoundingClientRect()
    if(!r.width||!r.height)return null
    const x=unit*(e.clientX-r.left)/r.width,y=unit*(e.clientY-r.top)/r.height
    if(y<826)return null
    if(ctx.isPointInPath(right.face,x,y))return right
    if(ctx.isPointInPath(mouse.shape,x,y))return mouse
    // Front rows obscure a narrow strip of the skirts behind them.
    for(let i=keys.length-1;i>=0;--i)if(ctx.isPointInPath(keys[i].shape,x,y))return keys[i]
    ctx.lineWidth=9
    for(let i=keys.length-1;i>=0;--i)if(ctx.isPointInStroke(keys[i].shape,x,y))return keys[i]
    if(ctx.isPointInStroke(mouse.shape,x,y))return mouse
    return null
  }
  function ramp(y,depth,colors){
    const g=ctx.createLinearGradient(0,y,0,y+depth)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    return g
  }
  function plate(shape,fill){
    ctx.fillStyle=fill
    ctx.fill(shape)
    ctx.clip(shape)
  }
  function surface(shape,shade,alpha){
    ctx.clip(shape)
    ctx.drawImage(art,0,0,unit,unit)
    ctx.fillStyle=shade
    ctx.globalAlpha=alpha
    ctx.fillRect(0,top,unit,height)
  }
  // The two edges of the clear back rail run *across* the entire keyboard,
  // including the gaps under the top row. Continue the case colour directly
  // above each cap and draw both stationary highlights in artwork space.
  const pitch=.0785,ledge=902.16
  function backRail(brush,l,w){
    brush.save()
    brush.transform(1,pitch,0,1,0,ledge)
    const g=brush.createLinearGradient(0,-4,0,19)
    for(const [y,tint] of [
      [-4,'#68468300'],[-2,'#66478d22'],[-1.1,'#ffe2ff21'],
      [0,'#ffe4ff59'],[1,'#f7e0ff34'],[2,'#5b418724'],
      [6,'#70569712'],[8,'#ffe2ff1c'],[9.2,'#fff1ff48'],
      [10.5,'#ffeaff12'],[11.5,'#53408022'],[19,'#9669c300']
    ])g.addColorStop((y+4)/23,tint)
    brush.globalCompositeOperation='source-atop'
    brush.fillStyle=g
    // The last few pixels on the left are the raised neighbour.
    brush.fillRect(l+24,-4,w-24,23)
    brush.restore()
  }
  // Cache the narrow exposed strip once, including the stepped Enter profile.
  function behindKey(key){
    const [l,t,r,b]=key.bounds,w=r-l,h=b-t
    const strip=document.createElement('canvas')
    strip.width=w;strip.height=h
    const brush=strip.getContext('2d')
    brush.translate(-l,-t)
    brush.fill(key.shape)
    const mask=brush.getImageData(0,0,w,h).data
    brush.clearRect(l,t,w,h)
    const scale=art.naturalWidth/unit
    for(let i=0;i<w;i++){
      let j=0,last=h-1
      while(j<h&&mask[(j*w+i)*4+3]<16)j++
      if(j===h)continue
      while(last>j&&mask[(last*w+i)*4+3]<16)last--
      const x=l+i,y=t+j
      // Stop at the skirt and never sample a raised cap's own highlight.
      const depth=Math.min(15,last-j-1)
      if(depth<1)continue
      const edge=y-ledge-pitch*x
      const reach=key.r===0?5:8
      brush.drawImage(art,x*scale,(y-reach)*scale,scale,(reach-3)*scale,x,y-reach+1,1,depth+reach-1)
      if(key.r!==0||edge>10)continue
      brush.globalAlpha=clamp((10-edge)/8)
      brush.drawImage(art,x*scale,(896+.0755*x)*scale,scale,4*scale,x,y-3,1,depth+3)
      brush.globalAlpha=1
    }
    const backing=document.createElement('canvas')
    backing.width=w;backing.height=h
    const bed=backing.getContext('2d')
    // Blend only the joins with the adjacent key skirts, then place the
    // acrylic edges at their original, unfiltered resolution.
    bed.filter='blur(1.15px)'
    bed.drawImage(strip,0,0)
    bed.filter='none'
    if(key.r===0){
      bed.save()
      bed.beginPath()
      bed.rect(24,0,w-31,28)
      bed.clip()
      bed.drawImage(strip,0,0)
      bed.restore()
    }
    bed.globalCompositeOperation='destination-over'
    bed.drawImage(strip,0,0)
    bed.translate(-l,-t)
    if(key.r===0)backRail(bed,l,w)
    return backing
  }
  function keycap(key,p){
    // 12 units of vertical key travel. The front skirt disappears behind
    // the stationary rim and the next row. The top retains its full size.
    const dy=12*p
    const shape=key.shape
    ctx.save()
    key.back??=behindKey(key)
    ctx.globalAlpha=Math.min(p*4,1)
    ctx.drawImage(key.back,key.bounds[0],key.bounds[1])
    ctx.globalAlpha=1
    ctx.clip(shape)
    ctx.translate(0,dy)
    // Only a diffuse contact shadow belongs under the travelling cap. A
    // hard fill here would draw a second antialiased edge over the key.
    ctx.save()
    ctx.filter='blur(3px)'
    ctx.fillStyle='rgba(54,24,76,'+(.52*p)+')'
    ctx.fill(shape)
    ctx.restore()
    surface(shape,ramp(key.y,60,['rgba(97,85,133,0)','#87618c','#493453']),p*.14)
    ctx.restore()
  }
  function hinge(part,p){
    // Tilt the nose around the sloping seam while the other paddle stays put.
    const {face}=part, isRight=part===right
    const x=isRight?1111:1102,y=isRight?1005:1003
    ctx.save()
    plate(face,ramp(960,22,['#859fff','#4855cd','#192089','#080f58']))
    ctx.strokeStyle='rgba(185,220,255,'+.9*p+')'
    ctx.lineWidth=3;ctx.stroke(face)
    ctx.translate(x,y)
    ctx.transform(1,isRight?.109*p:-.038*p,.086*p,1-.30*p,0,0)
    ctx.translate(-x,-y)
    surface(face,ramp(962,56,['#0c0f6f','#09076d','#878fff']),.36*p)
    ctx.globalAlpha=p
    ctx.strokeStyle='rgba(165,210,255,.8)'
    ctx.lineWidth=2;ctx.stroke(face)
    ctx.restore()
  }
  function switchKey(p){
    // The blue switch travels along the normal of the front case, away
    // from the viewer. Move the live power glyph by the very same vector.
    ctx.save()
    plate(power.shape,ramp(837,96,['#181667','#060539','#171c91','#434bdd']))
    ctx.translate(8*p,-6*p)
    surface(power.shape,ramp(840,92,['#000742','#041083','#14107b']),p*.46)
    ctx.lineWidth=3;ctx.strokeStyle='rgba(127,179,255,'+.75*p+')';ctx.stroke(power.shape)
    ctx.restore()
  }
  function draw(){
    const pressure=Math.max(boot,travel.get(power)?.p||0)
    button.style.setProperty('--switch-travel',String(pressure))
    // Ease in the edge of the socket as the key recedes. At first contact
    // the acrylic artwork underneath is still the entire button face.
    layer.style.opacity=boot>0&&boot<.2?String(boot/.2):''
    layer.hidden=!pressure&&!travel.size
    if(layer.hidden)return
    ctx.clearRect(0,0,unit,height)
    if(!art.complete||!art.naturalWidth)return
    ctx.save()
    ctx.translate(0,-top)
    if(pressure)switchKey(pressure)
    for(const paddle of [mouse,right])if(travel.has(paddle))hinge(paddle,travel.get(paddle).p)
    // Restore any foreground keys covering the edges of a moving cap.
    if(keys.some(key=>travel.has(key))){
      for(const key of keys){
        ctx.globalCompositeOperation='destination-out'
        ctx.fill(key.shape)
        ctx.globalCompositeOperation='source-over'
        const state=travel.get(key)
        if(state)keycap(key,state.p)
      }
    }
    ctx.restore()
  }
  function animate(now){
    cancelAnimationFrame(frame);frame=0
    let moving=false
    for(const [key,s] of travel){
      const down=clamp((now-s.start)/pressMS)
      const up=clamp((now-s.release)/liftMS)
      if(up===1||reduced.matches&&s.release<=now){
        travel.delete(key)
        continue
      }
      s.p=reduced.matches?1:up>0?(1-up)**3:1-(1-s.initial)*(1-down)**3
      if(down<1||s.release<Infinity)moving=true
    }
    if(travel.size)shell.dataset.pressed=Array.from(travel.keys(),k=>k.name).join(' ')
    else delete shell.dataset.pressed
    draw()
    if(moving)frame=requestAnimationFrame(animate)
  }
  function down(id,key){
    if(!key||held.has(id))return
    held.set(id,key)
    const now=performance.now()
    const initial=travel.get(key)?.p||0
    travel.set(key,{p:initial,initial,start:now-10,release:Infinity})
    animate(now)
  }
  function up(id,cancel=false){
    const key=held.get(id)
    if(!key)return
    held.delete(id)
    if(Array.from(held.values()).includes(key))return
    if(cancel)travel.delete(key)
    else{
      const s=travel.get(key)
      s.release=Math.max(performance.now(),s.start+contactMS)
    }
    animate(performance.now())
  }
  function clear(){
    cancelAnimationFrame(frame);frame=0
    held.clear();travel.clear()
    delete shell.dataset.pressed
    draw()
  }
  function pressKey(event){
    const value=event.key.length===1?event.key.toLowerCase():event.key
    const cap=keys.find(k=>k.value===value)
    // The toy has no number row. Use the key directly below each digit.
    const digit='1234567890'.indexOf(event.code?.startsWith('Digit')?event.code[5]:event.key)
    const id='physical-'+(event.code||event.key)
    down(id,cap||keys[digit])
    if(!event.code)up(id)
  }
  shell.addEventListener('pointerdown',e=>{
    if(e.button===0)down(e.pointerId,find(e))
  })
  window.addEventListener('pointerup',e=>up(e.pointerId),true)
  window.addEventListener('pointercancel',e=>up(e.pointerId,true),true)
  shell.addEventListener('lostpointercapture',e=>up(e.pointerId,true))
  shell.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.repeat||e.altKey||e.metaKey||e.ctrlKey)return
    if(e.key==='Enter'||e.key===' ')down(e.key,e.target===button?power:e.key==='Enter'?enter:space)
  })
  window.addEventListener('keyup',e=>{
    up('physical-'+(e.code||e.key))
    up(e.key)
  },true)
  button.addEventListener('click',e=>{
    if(!e.detail&&!travel.has(power)&&!document.documentElement.dataset.boot){
      down('switch',power);up('switch')
    }
  })
  window.addEventListener('blur',clear)
  window.addEventListener('hashchange',clear)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()})
  layer.hidden=true
  function switchTravel(amount,reset=false){
    if(!reset&&boot===amount)return
    boot=amount
    if(reset)clear()
    else draw()
  }
  return {switchTravel,pressKey,keyAt:e=>find(e)?.value}
}
