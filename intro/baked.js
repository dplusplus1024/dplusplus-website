import {opticallyFit,fitCanvas} from './motion.js'

// The offline edition embeds this payload. The hosted edition loads it only
// on demand. A scriptless document keeps the homepage's original CSP intact.
let recording
function readRecording(doc){
  const data=JSON.parse(doc.getElementById('baked-intro').textContent)
  if(!data.size||!data.frames?.length||!data.fps)throw Error('Incomplete intro recording')
  recording=data
}
function loadRecording(ready,fail){
  // The player starts before the bundled sequence is parsed on file://.
  if(document.readyState==='loading'){
    let cancel
    function parsed(){
      if(!document.getElementById('baked-intro')){cancel=loadRecording(ready,fail);return}
      try{readRecording(document);ready()}catch(err){fail(err)}
    }
    document.addEventListener('DOMContentLoaded',parsed,{once:true})
    return ()=>{document.removeEventListener('DOMContentLoaded',parsed);cancel?.()}
  }
  const file=document.createElement('iframe')
  file.hidden=true
  file.title='Intro frames'
  file.setAttribute('sandbox','allow-same-origin')
  file.src='/dplus-frames.html'
  const timer=setTimeout(()=>reject(Error('Intro frames unavailable')),20000)
  function release(){
    clearTimeout(timer)
    file.onload=file.onerror=null
    file.remove()
  }
  function reject(e){release();fail(e)}
  file.onerror=reject
  file.onload=()=>{
    try{readRecording(file.contentDocument)}catch(e){reject(e);return}
    release()
    ready()
  }
  document.body.appendChild(file)
  return release
}

// The same transparent assembly, rendered once in Chrome. Only the hardware
// is recorded. The text, Skip control, final CRT and buttons remain live.
export function baked(canvas,stage,onError){
  const ctx=canvas.getContext('2d')
  if(!ctx)throw Error('Canvas is unavailable')
  // A streaming parser can expose a partial <script> text node for many
  // frames. Never parse the offline payload until its closing tag is in.
  if(!recording&&document.readyState!=='loading'&&document.getElementById('baked-intro'))readRecording(document)
  const cache=new Map()
  let layout,target=-1,shown=-1,disposed=false,requested=0
  const release=recording?null:loadRecording(()=>{if(layout&&!disposed)draw(requested)},onError)
  let fitted
  function resize(size){
    layout=size
    shown=-1
  }
  function fit(size){
    fitted=size
    const [w,h]=fitCanvas(canvas,size,recording.detail?.size.stage)
    if(canvas.width!==w)canvas.width=w
    if(canvas.height!==h)canvas.height=h
    ctx.setTransform(canvas.width/size.width,0,0,canvas.height/size.height,0,0)
    ctx.imageSmoothingEnabled=!(size.detail&&recording.detail)
  }
  function show(i){
    if(disposed||target!==i||shown===i)return
    const entry=cache.get(i)
    if(!entry?.ready)return
    // Resizing clears the buffer. Wait until the new frame can replace it.
    if(fitted!==layout)fit(layout)
    const image=entry.image
    const {size,detail,fps}=recording
    const source=detail&&i>=detail.from?detail.size:size
    const at=i/fps
    const [,span,,,,x,y]=opticallyFit(at,'macro',source)
    const [,view,,,,cx,cy]=opticallyFit(at,'macro',layout)
    const h=layout.height*span/view,w=h*source.width/source.height
    ctx.clearRect(0,0,layout.width,layout.height)
    const [left,top]=recording.offsets?.[i]||[0,0]
    const scale=w/source.width
    ctx.drawImage(image,layout.width*cx-w*x+left*scale,layout.height*cy-h*y+top*scale,
      image.width*scale,image.height*scale)
    shown=i
    stage.removeAttribute('data-wait')
  }
  function forget(n){
    cache.get(n)?.image?.close?.()
    cache.delete(n)
  }
  function decode(n,bytes){
    const entry={ready:false}
    cache.set(n,entry)
    const loaded=image=>{
      if(disposed||cache.get(n)!==entry){image.close?.();return}
      entry.image=image
      entry.ready=true
      show(n)
    }
    const legacy=()=>{
      if(disposed||cache.get(n)!==entry)return
      const image=new Image()
      image.onload=()=>loaded(image)
      image.onerror=()=>{if(!disposed&&cache.get(n)===entry)onError(Error('Could not decode frame '+n))}
      image.src='data:image/webp;base64,'+bytes
    }
    if(!window.createImageBitmap){legacy();return}
    // Explicitly own a small set of decoded frames. A browser image cache
    // under memory pressure can discard a decoded <img> before its turn.
    try{
      let pixels
      if(Uint8Array.fromBase64)pixels=Uint8Array.fromBase64(bytes)
      else{
        const raw=atob(bytes)
        pixels=new Uint8Array(raw.length)
        for(let i=0;i<raw.length;i++)pixels[i]=raw.charCodeAt(i)
      }
      createImageBitmap(new Blob([pixels],{type:'image/webp'})).then(loaded,legacy)
    }catch{legacy()}
  }
  function draw(t){
    requested=t
    if(!recording){stage.setAttribute('data-wait','');return}
    const {fps,frames}=recording
    const i=Math.min(Math.round(t*fps),frames.length-1)
    target=i
    const ahead=8
    for(const n of cache.keys())if(n<i-1||n>i+ahead)forget(n)
    for(let n=i;n<=i+ahead&&n<frames.length;n++){
      if(cache.has(n))continue
      decode(n,frames[n])
    }
    show(i)
  }
  return {draw,resize,get waiting(){return !recording||target!==shown},dispose(){
    disposed=true
    release?.()
    stage.removeAttribute('data-wait')
    for(const n of cache.keys())forget(n)
  }}
}
