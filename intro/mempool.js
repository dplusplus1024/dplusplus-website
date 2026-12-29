import {feeRate} from './bitcoin-units.js'
import {text} from './arcade-type.js'

const white='#fff9fe',lime='#89ff6b',aqua='#88ffff',pink='#ff87ca',ink='#191144'
const candy=[lime,'#c6fc68','#ffe974','#ffba7b',pink,'#ff8ffc','#cda4ff','#8cc1ff',aqua]
const sample=[12,9,8,6,4,3,2,1,.5]
const endpoint='https://mempool.space/api/'

export async function snapshot(signal){
  async function read(path){
    const res=await fetch(endpoint+path,{
      signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error'
    })
    if(!res.ok)throw new Error('Unavailable')
    return res.json()
  }
  const [height,transactions]=await Promise.all([read('blocks/tip/height'),read('mempool/recent')])
  if(!Number.isSafeInteger(height)||height<0||!Array.isArray(transactions))throw new Error('Missing data')
  // Keep the nine newest in the feed. Each of the nine chips represents
  // one transaction, ordered by fee rate, not by total fee or value.
  const rates=transactions.slice(0,9).map(({fee,vsize})=>{
    if(!Number.isSafeInteger(fee)||fee<0||!Number.isFinite(vsize)||vsize<1)throw new Error('Invalid transaction')
    return fee/Math.ceil(vsize)
  }).sort((a,b)=>b-a)
  return {height,rates}
}

function rate(n){
  if(n<10)return feeRate(n)
  return n>=10000?'9999+':String(+n.toFixed(n<100?1:0))
}

function chip(ctx,x,y,index,time,packed){
  const box=(dx,dy,w,h,color)=>{
    ctx.fillStyle=color
    ctx.fillRect(x+dx,y+dy,w,h)
  }
  const color=candy[index]
  box(-9,-11,18,23,color)
  box(-12,-8,24,17,color)
  box(-9,8,18,4,'#28086f66')
  box(-9,-8,6,3,white)
  box(-9,-5,3,2,white)
  const blink=time>0&&(time+index*.53)%3.9<.16
  for(const eye of [-5,3])box(eye,blink?1:-2,3,blink?1:5,ink)
  if(packed){
    box(-3,5,6,2,ink)
    box(-5,3,2,2,ink)
    box(3,3,2,2,ink)
  }
}

const clamp=v=>Math.max(0,Math.min(v,1))
function smooth(v){
  const t=clamp(v)
  return t*t*(3-2*t)
}
function draw(ctx,feed,time,pack,progress){
  const {height,rates}=feed
  ctx.clearRect(0,0,320,240)
  const label=(s,x,y,size,color=white,align='center')=>text(ctx,s,x,y,size,color,align)
  label('MEMPOOL',23,22,3,lime,'left')
  label(height==null?'DEMO':'#'+height,297,22,height>=1000000?2:3,height==null?pink:aqua,'right')
  label(pack?(pack==='live'?'NEW BLOCK!':'PACKING DEMO'):height==null?'OFFLINE SAMPLE':rates.length+' recent tx by ₿/vb',160,56,2)
  if(!rates.length){
    label('Waiting for tx...',160,116,2,aqua)
    return
  }
  // This shows how a block packs together; membership cannot be inferred
  // from a tip change or from the recent-transaction endpoint.
  if(pack&&progress>=.9&&progress<2.62){
    ctx.fillStyle=aqua
    ctx.fillRect(112,80,96,96)
    ctx.fillStyle=ink
    ctx.fillRect(115,83,90,90)
    for(let j=0;j<4;j++){
      const x=[68,234,84,246][j],y=[104,140,156,93][j]
      const s=Math.round(7+3*Math.cos(time*5+j*2))
      ctx.fillStyle=j%2?pink:lime
      ctx.fillRect(x-s,y-2,2*s+1,4)
      ctx.fillRect(x-2,y-s,4,2*s+1)
      ctx.fillStyle=white
      ctx.fillRect(x-3,y-3,6,6)
    }
  }
  rates.forEach((n,i)=>{
    const rank=rates.length===1 ? .5 : i/(rates.length-1)
    const spread=rates[0]-rates.at(-1)
    const level=spread?(rates[0]-n)/spread:.5
    const x=40+240*rank, y=106+47*level+(time?Math.sin(time*2+i)*4:0)
    const p=pack?smooth((progress-i*.048)/.48)*(1-smooth((progress-2.62-i*.045)/.52)):0
    const tx=130+i%3*30,ty=98+Math.floor(i/3)*30
    chip(ctx,Math.round(x+(tx-x)*p),Math.round(y+(ty-y)*p),i,time,p>.95)
  })
  if(!pack){
    label(rate(rates[0]),25,76,2,lime,'left')
    if(rates.length>1)label(rate(rates.at(-1)),295,173,2,candy[rates.length-1],'right')
  }
  label(pack?'Illustration only':'ENTER: PACK DEMO',160,198,2,pack?white:pink)
}

export function mempool(display,machine,ready,quit){
  const mount=document.createElementNS(display.namespaceURI,'foreignObject')
  mount.setAttribute('width',320)
  mount.setAttribute('height',240)
  const canvas=document.createElement('canvas')
  canvas.width=320
  canvas.height=240
  canvas.className='arcade'
  canvas.style.touchAction='manipulation'
  const ctx=canvas.getContext('2d')
  if(!ctx){
    queueMicrotask(()=>quit?.('Canvas unavailable'))
    return {type(){},stop(){}}
  }
  mount.append(canvas)
  display.replaceChildren(mount)
  display.dataset.demo='mempool'
  const events=new AbortController(),motion=matchMedia('(prefers-reduced-motion:reduce)')
  let active=false,feed,frame,next,request,timeout,packTimer,pack,started,tip
  let due=0,lastPaint=0

  function paint(now=performance.now()){
    if(!feed){
      text(ctx,'MEMPOOL',160,84,4,lime,'center')
      text(ctx,'mempool.space',160,138,2,white,'center')
      return
    }
    draw(ctx,feed,motion.matches?0:now/1000,pack,motion.matches?1.5:(now-started)/1000)
  }
  function describe(){
    const summary=!feed?'Loading from mempool.space.':feed.height==null?'Offline sample.':
      'Block '+feed.height+'. Recent fee rates in ₿/vb: '+feed.rates.map(rate).join(', ')+'.'
    machine.setAttribute('aria-description','Mempool. '+summary+
      (pack?' Illustrative block.':' Enter or tap to preview packing.')+' Escape quits.')
  }
  function tick(now){
    if(now-lastPaint>=32){
      paint(now)
      lastPaint=now
    }
    frame=requestAnimationFrame(tick)
  }
  function animate(){
    cancelAnimationFrame(frame)
    if(!active)return
    paint()
    if(!motion.matches&&feed?.rates.length)frame=requestAnimationFrame(tick)
  }
  function bundle(mode){
    clearTimeout(packTimer)
    started=performance.now()
    pack=mode
    packTimer=setTimeout(()=>{
      pack=null
      describe()
      paint()
    },3550)
    describe()
    paint()
  }
  async function refresh(){
    const current=request=new AbortController()
    timeout=setTimeout(()=>current.abort(),7000)
    try{
      const data=await snapshot(current.signal)
      if(request!==current)return
      feed=data
      if(data.rates.length&&tip!=null&&data.height>tip)bundle('live')
      tip=data.height
      due=Date.now()+30000
    }catch{
      if(request!==current)return
      current.abort()
      feed={height:null,rates:sample}
      due=Date.now()+90000
    }
    clearTimeout(timeout)
    request=null
    describe()
    animate()
    schedule()
  }
  function schedule(){
    next=setTimeout(refresh,Math.max(0,due-Date.now()))
  }
  function suspend(){
    active=false
    request?.abort()
    request=null
    clearTimeout(timeout)
    clearTimeout(next)
    clearTimeout(packTimer)
    cancelAnimationFrame(frame)
    pack=null
  }
  function sync(){
    const enabled=!events.signal.aborted&&ready()
    if(enabled===active)return
    if(!enabled)return suspend()
    active=true
    describe()
    animate()
    schedule()
  }
  const listen=(target,event,fn)=>target.addEventListener(event,fn,{signal:events.signal})
  listen(window,'hashchange',sync)
  listen(window,'pagehide',suspend)
  listen(window,'pageshow',sync)
  listen(document,'visibilitychange',sync)
  listen(motion,'change',animate)
  const observer=new MutationObserver(sync)
  observer.observe(machine,{attributes:true,attributeFilter:['data-power']})
  for(const dialog of document.querySelectorAll('dialog')){
    observer.observe(dialog,{attributes:true,attributeFilter:['open']})
  }
  sync()
  return {
    type(key){
      if(['Enter',' '].includes(key)&&active&&feed?.rates.length&&!pack)bundle('demo')
    },
    stop(){
      suspend()
      observer.disconnect()
      events.abort()
    }
  }
}
