import * as T from 'three'
import {studio,group,batch} from './studio.js'
import {board,layout} from './board.js'
import {housing} from './housing.js'
import {crystal} from './crystal.js'
import {moldKit,span} from './mold.js'
import {beats,shots} from './score.js'
import {heartScale} from './heart.js'

export const clamp=x=>Math.max(0,Math.min(x,1))
export const blend=(a,b,u)=>a+(b-a)*u
export const ramp=(t,a,b)=>clamp((t-a)/(b-a))
export const cubic=u=>u*u*(3-2*u)
export const ease=(t,a,b)=>cubic(ramp(t,a,b))
const go=(t,[start,end])=>ease(t,start,end)

// Monotone cubic interpolation keeps the lens drifting through intermediate
// keyframes without overshooting, losing the subject, or stopping at each key.
function lens(t){
  let i=0
  while(i<shots.length-2 && shots[i+1][0]<t)i++
  const p=shots[i],q=shots[i+1],d=q[0]-p[0],a=shots[i-1],b=shots[i+2],s=ramp(t,p[0],q[0])
  return p.slice(1).map((v,k)=>{
    const j=k+1
    const slope=(u,w)=>(w[j]-u[j])/(w[0]-u[0])
    const tangent=(x,y)=>x*y>0?2*x*y/(x+y):0
    const m=slope(p,q),m1=a?tangent(slope(a,p),m):m*.64,m2=b?tangent(m,slope(q,b)):0
    return blend(v,q[j],cubic(s))+s*(1-s)*d*((1-s)*m1-s*m2)
  })
}
export function opticallyFit(t,mode,size){
  const {width:w,height:h,stage,ox,oy}=size
  const fov=span*h/stage
  const finalX=(ox+stage*684/1254)/w, finalY=(oy+stage*871/1254)/h
  const sceneX=(ox+.5*stage)/w,sceneY=(oy+.5*stage)/h
  const [x,y,z,vertical,horizontal,pitch,turn,roll]=lens(t)
  const pan=ease(t,3.35,4.58),join=ease(t,5.42,beats.framed)
  const focus=new T.Vector3(x,y,z)
  // Overscan the offline capture so a portrait viewport can see the full
  // depth of the board when its horizontal framing is tighter than desktop.
  if(size.overscan)return [focus,blend(vertical*h/stage,fov,join),pitch,turn,roll,
    blend(.5,finalX,join),blend(.5,finalY,join),size]
  if(mode==='stack'){
    const pull=ease(t,0,3.91),settle=ease(t,5.04,beats.framed)
    focus.set(blend(10,0,pull),blend(blend(84,52,pull),0,settle),blend(-32,0,pull))
    return [focus,blend(blend(366,480,pull)*h/stage,fov,settle),
      blend(blend(36,49,pull),13,settle),blend(blend(-22,26,pull),17.5,settle),0,
      blend(sceneX,finalX,settle),blend(sceneY-.09*stage/h,finalY,settle),size]
  }
  return [focus,blend(blend(Math.max(vertical,horizontal*h/w),vertical*h/stage,pan),fov,join),
    pitch,turn,roll,blend(blend(.50,sceneX,pan),finalX,join),blend(blend(.5,sceneY,pan),finalY,join),size]
}
function driveParts(t,mode,system,r){
  const {cpu,cooler,lock,sticks,screws}=system
  const wide=mode==='stack'
  const lift=1-go(t,beats.approach)
  const f=go(t,beats.flip)
  // At full extension the package can rotate above the top of the lever.
  // The entire insertion, including the last 3 mm, is strictly vertical.
  const level=ease(t,.69,1.3)
  const landing=wide?0:220*(1-ease(t,.84,1.66))
  system.root.position.y=layout.pcb.y-landing
  cpu.rotation.set(blend(-1.82,0,f),.49*(1-f),-.13*(1-level))
  cpu.position.y=9.7+112.3*lift+landing
  cpu.position.x=cpu.position.z=0
  system.pins.visible=t<beats.approach[1]
  lock(go(t,beats.lever))
  cooler.visible=t>=beats.sink[0]
  const s=go(t,beats.sink)
  cooler.position.y=11.7+149*(1-s)
  cooler.rotation.y=(1-s)*.6
  sticks.forEach(({pivot,carrier,clip},i)=>{
    const [start,contact,end]=i?beats.ramB:beats.ramA
    const pivotDown=ease(t,contact,end)
    const swing=go(t,[wide?.05+i*.18:start,contact])
    const up=wide?1-ease(t,start-.12,contact):1-swing
    const d=up*(wide?(i?122:78):132)
    const slide=up*(1-swing)
    carrier.visible=wide||t>=start
    carrier.position.set((i?12:-16)*slide,d*Math.cos(.42),d*Math.sin(.42)+slide*(i?8:0))
    carrier.rotation.y=slide*(i?.17:-.22)
    pivot.rotation.x=.42*(1-pivotDown)
    clip(ease(t,end-.068,end+.038))
  })
  screws.visible=t>=beats.screws[0]
  screws.position.y=94*(1-go(t,beats.screws))
  // Elevate the board above the base. Move every mounted part with it.
  const home=go(t,beats.tray)
  const ground=wide?65:128
  r.tray.position.y=-ground*(1-home)
  r.tray.visible=wide||t>=3.46
  for(const [name,range,y,z] of [
    ['psu',beats.supply,329,0],['hdd',beats.disk,332,0],
    ['drive',beats.floppy,0,349],['harness',beats.leads,78,0]]){
    const part=r[name],k=1-go(t,range)
    part.visible=t>=range[0]
    part.position.set(0,y*k,z*k)
    if(name==='drive' && mode==='stack'){
      part.position.z=190*k
      part.scale.setScalar(.001+.999*ease(t,range[0],range[0]+.095))
    }
    if(name==='harness')part.scale.setScalar(.05+.95*ease(t,range[0],range[0]+.095))
  }
}
function shineCanvas(){
  const c=document.createElement('canvas')
  c.width=c.height=128
  const ctx=c.getContext('2d')
  const grad=ctx.createRadialGradient(64,64,0,64,64,64)
  grad.addColorStop(0,'#ffffff');grad.addColorStop(.18,'#e5faff99')
  grad.addColorStop(.58,'#ff9dff28');grad.addColorStop(1,'#acb4ff00')
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
  ctx.translate(64,64);ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(0,-61)
  for(let i=0;i<4;i++){
    ctx.quadraticCurveTo(4,-4,61,0)
    ctx.rotate(Math.PI/2)
  }
  ctx.fill()
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  return tex
}
// Trade the tray's contact shadow for the continuous hardware shadow.
export const groundWeight=t=>ease(t,4.88,5.8)
// Keep the film at its native density in close-up. For live geometry,
// supersample small screens within the wide shot's pixel budget.
export function fitCanvas(canvas,size,sourceStage){
  const {width,height,ox,oy}=size
  let ratio=Math.min(devicePixelRatio,2,1920/width,1370/height)
  if(size.detail){
    const density=Math.max(2,devicePixelRatio)
    const scale=density*size.stage<1024?density*1.5:density
    ratio=sourceStage?sourceStage/size.stage:Math.min(scale,1720/width,1580/height)
  }
  Object.assign(canvas.style,{
    left:-ox+'px',top:-oy+'px',width:width+'px',height:height+'px'
  })
  return [Math.round(width*ratio),Math.round(height*ratio)]
}
export function production(canvas){
  // The study's scrubber and the offline renderer need a frame synchronously.
  const setup=prepare(canvas)
  let step
  do{step=setup.next()}while(!step.done)
  return step.value
}
// During a normal page load, yield between the expensive batches. The
// compositor keeps the little heart moving and Skip stays available.
export function* prepare(canvas,live=false){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance',premultipliedAlpha:true})
  if(!gl)throw Error('WebGL 2 is unavailable')
  // The primary preview reuses this canvas after disposing its renderer.
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})
  const {scene,camera,kit,frame,dispose}=studio(renderer)
  const model=group(scene)
  // The clear shell rises toward the rear. All parts bolted to the
  // carrier rotate together about the front drive opening as it seats.
  const carrier=group(model,0,0,0,true)
  let motherboard,caseParts,molds,desk,complete=false
  try{
    yield
    motherboard=board(carrier,kit)
    yield
    caseParts=housing(carrier,kit)
    molds=moldKit(kit,document.querySelector('.computer .keepsake'))
    yield
    desk=crystal(model,kit,molds,caseParts)
    yield
    // Queue shaders while we still have geometry work for the CPU. The
    // synchronous renderer (offline frames and scrubber) skips this path.
    const parallel=live&&renderer.extensions.has('KHR_parallel_shader_compile')
    if(parallel){
      renderer.compile(scene,camera)
      yield
    }
    yield* batch(model)
    yield
    if(parallel){
      // Check once per refresh. A lost context or unsupported readiness
      // check must never leave the player waiting indefinitely.
      const limit=performance.now()+1500
      while(performance.now()<limit && !gl.isContextLost() &&
            renderer.info.programs.some(p=>p.isReady?.()===false))yield 'compiling'
    }
    complete=true
  }finally{
    if(!complete){dispose();molds?.dispose()}
  }
  const sparkle=shineCanvas()
  const pulses=[
    [motherboard.cpu,-19,-4.5,18,.24,15],
    [motherboard.cpu,21,-4.5,-18,.46,10],
    [motherboard.cpu,21,2.3,-21,1.09,15],
    [model,-19,20,-7,2.09,21],
    [model,-31,39,-51,2.53,22],
    [model,109,28,-46,3.12,23],
    [model,1,28,-32,3.70,24],
    [model,142,18,76,4.33,45],
    [model,-111,60,160,4.84,46],
    [model,164,49,142,5.34,34],
    [model,-134,73,96,5.70,41],
    [model,130,85,64,6.17,31],
    [model,145,249,-120,6.48,35],
    [model,139,280,105,6.90,47],
    [desk.enter,151,10,300,beats.keys[1]-.136,51]
  ].map(([obj,x,y,z,at,size])=>{
    const star=new T.Sprite(new T.SpriteMaterial({map:sparkle,transparent:true,depthTest:false,depthWrite:false}))
    star.position.set(x,y,z);star.renderOrder=35;obj.add(star)
    return {star,at,size}
  })
  // A fixed footprint shadow connects the assembly to the pastel surface.
  const shadow=contactShadow(kit,model)
  let bounds
  function resize(size){
    bounds=size
    const [w,h]=fitCanvas(canvas,size)
    if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false)
  }
  // Compile and upload once, behind the opening heart. A tiny draw warms
  // the driver's actual pipelines, including late materials and keycaps.
  function warm(){
    const state=[]
    model.traverse(o=>{
      state.push([o,o.visible,o.frustumCulled])
      o.visible=true
      o.frustumCulled=false
      if(o.geometry&&!o.geometry.boundingSphere)o.geometry.computeBoundingSphere()
    })
    frame(...opticallyFit(0,'macro',bounds))
    const viewport=renderer.getViewport(new T.Vector4())
    try{
      renderer.setViewport(0,0,4,4)
      renderer.render(scene,camera)
    }finally{
      renderer.setViewport(viewport)
      for(const [o,v,c] of state){o.visible=v;o.frustumCulled=c}
    }
  }
  function draw(t,mode,initialHeart=1,pose=null){
    renderer.shadowMap.autoUpdate=t<beats.docked
    driveParts(t,mode,motherboard,caseParts)
    const pitch=.104*ease(t,4.87,5.30)
    const sin=Math.sin(pitch),lift=1-Math.cos(pitch)
    carrier.rotation.x=pitch
    carrier.position.set(0,43*lift+159*sin,159*lift-43*sin)
    // The decal stays in the plane of the gold lid throughout the flip.
    motherboard.heart.scale.setScalar(heartScale(t,initialHeart))
    desk.place(t,bounds.portrait??(bounds.width<bounds.height))
    // Keep the tray until the lid has actually enclosed it.
    motherboard.root.visible=t<beats.lid[1]
    for(const [name,part] of Object.entries(caseParts)){
      const closed=name==='drive'?beats.landed:beats.lid[1]
      part.visible=part.visible && t<closed
    }
    shadow.visible=t<beats.docked
    shadow.position.y=caseParts.tray.position.y-6
    shadow.material.opacity=(mode==='stack'?.25:.28*ease(t,3.79,4.32))*(1-groundWeight(t))
    for(const {star,at,size} of pulses){
      const life=ramp(t,at-.09,at+.21)
      star.visible=life>0&&life<1
      if(star.visible){
        star.material.rotation=(life-.4)*.85
        star.scale.setScalar(size*Math.sin(life*Math.PI)**1.9)
      }
    }
    frame(...opticallyFit(t,mode,bounds))
    if(pose){
      // Match the loader in camera space. Only the chip moves, so the
      // socket stays on its original path as the board comes into view.
      const q=camera.quaternion
      const rot=new T.Euler(0,pose.yaw*Math.PI/180,-pose.roll*Math.PI/180,'ZYX')
      const turn=new T.Quaternion().setFromEuler(rot).premultiply(q).multiply(q.clone().invert())
      motherboard.cpu.quaternion.premultiply(turn)
      motherboard.cpu.position.add(new T.Vector3(94*pose.x,-94*pose.y,0).applyQuaternion(q))
    }
    renderer.render(scene,camera)
  }
  return {draw,resize,warm,camera,cpu:motherboard.cpu,heart:motherboard.heart,dispose:()=>{dispose();molds.dispose();for(const p of pulses)p.star.material.dispose();sparkle.dispose()}}
}

function contactShadow(kit,parent,width=495,depth=495){
  const map=kit.painted(512,512,(c,w,h)=>{
    if('filter' in c){
      c.filter='blur(31px)';c.fillStyle='#411376'
      c.fillRect(86,92,344,328)
    }else{
      // Safari without Canvas 2D filters would leave a hard-edged rectangle.
      c.shadowColor='#411376';c.shadowBlur=62;c.shadowOffsetX=w
      c.fillRect(86-w,92,344,328)
    }
  })
  const s=kit.mesh(parent,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),new T.PlaneGeometry(width,depth),8,-6,-5)
  s.rotation.x=-Math.PI/2
  s.renderOrder=-5
  return s
}
