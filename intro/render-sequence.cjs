// Generate the CPU cover and its decal position, then the WebGL-free cut.
// All artwork is drawn directly by the same scene used on the homepage.
const {build}=require('esbuild')
const fs=require('node:fs')
process.chdir(__dirname)
const {chromium}=require('playwright')
const fps=60
const size={width:1344,height:1344,stage:448,ox:448,oy:448,overscan:true}
;(async()=>{
 // --range 240:360 replaces frames 240 through 359 (4s up to 6s).
 // Add --check to test the untouched neighbors without writing. The
 // last range may end at count, with only the preceding frame to check.
 const args=process.argv.slice(2)
 const range=args[0]==='--range'
 const check=args[2]==='--check'
 if(args.length && !(range && /^\d+:\d+$/.test(args[1]) && args.length===(check?3:2)) &&
    !(args.length===1 && ['--cover','--landing'].includes(args[0])))
   throw Error('Usage: node render-sequence.cjs [--cover | --landing | --range FIRST:END [--check]]')
 const {beats}=await import('./score.js')
 const count=Math.ceil(beats.landed*fps)
 // Use the overscan area for detail once the camera is locked. Store
 // this framing with the movie so playback never guesses its scale.
 const detail={from:Math.ceil(beats.framed*fps),size:{...size,stage:988,ox:119,oy:40}}
 const [start,end]=range?args[1].split(':').map(Number):[args[0]==='--landing'?Math.floor(beats.docked*fps):0,count]
 if(range && !(0<start && start<end && end<=count))throw Error('Choose a range with a preceding frame, or run a full render')
 const source=start?fs.readFileSync('frames.json','utf8'):null
 const previous=source && JSON.parse(source)
 const reusable=list=>Array.isArray(list) && (range?list.length===count:list.length>=start)
 if(start && (previous.fps!==fps || JSON.stringify(previous.size)!==JSON.stringify(size) ||
     !reusable(previous.frames) || !reusable(previous.offsets)))throw Error('Run a full render first')
 if(previous && JSON.stringify(previous.detail)!==JSON.stringify(detail) &&
    (start>Math.min(detail.from,previous.detail?.from??count)||end<count))
   throw Error('Re-render the whole detail section after changing its framing')
 const texture='data:image/webp;base64,'+fs.readFileSync('../site/images/computer.webp').toString('base64')
 const bundle=await build({absWorkingDir:__dirname,entryPoints:['motion.js'],bundle:true,write:false,format:'iife',globalName:'Render'})
 const browser=await chromium.launch({headless:true,channel:'chrome',args:['--disable-extensions','--disable-background-networking']})
 try{
  const page=await browser.newPage()
  await page.route('**/*',route=>route.abort())
  await page.setContent('<div class="computer"><img class="keepsake"></div><canvas></canvas>')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  await page.evaluate(async({texture,size})=>{
    const img=document.querySelector('img')
    img.src=texture
    await img.decode()
    window.stage=document.querySelector('canvas')
    window.scene=Render.production(stage)
    scene.resize(size)
  },{texture,size})
  const cover=await page.evaluate(()=>{
    const side=1024
    scene.resize({width:side,height:side,stage:side,ox:0,oy:0})
    const {heart,camera}=scene
    heart.visible=false
    scene.draw(0,'macro')
    // Map the 20-unit vector stamp through the actual orthographic camera.
    const project=(x,y)=>{
      const p=heart.localToWorld(heart.position.clone().set(.7*(x-10),.7*(10-y),0)).project(camera)
      return [(1+p.x)*side/2,(1-p.y)*side/2]
    }
    const [x,y]=project(0,0),[a,b]=project(1,0),[c,d]=project(0,1)
    const matrix=[a-x,b-y,c-x,d-y,x,y].map(n=>Number(n.toFixed(6)))
    const center=project(10,10).map(n=>Number((100*n/side).toFixed(6)))
    heart.visible=true
    return {pixels:stage.toDataURL('image/webp',.96).split(',')[1],pose:{side,center,matrix}}
  })
  if(!range){
    fs.writeFileSync('opening.webp',Buffer.from(cover.pixels,'base64'))
    fs.writeFileSync('opening-pose.json',JSON.stringify(cover.pose))
    console.log('Opening',cover.pose)
    if(args[0]==='--cover')return
  }
  await page.evaluate(({size,detail})=>{
    let layout
    // Trim empty overscan before encoding. Small late parts (especially
    // keys) decode much faster when they don't carry a full screen of air.
    const sheet=document.createElement('canvas')
    sheet.width=size.width
    sheet.height=size.height
    const ctx=sheet.getContext('2d',{willReadFrequently:true})
    const tile=document.createElement('canvas')
    const ink=tile.getContext('2d')
    window.capture=(t,i)=>{
      const close=i>=detail.from
      const target=close?detail.size:size
      if(layout!==target){
        layout=target
        scene.resize(layout)
      }
      scene.draw(t,'macro')
      const w=sheet.width,h=sheet.height
      ctx.clearRect(0,0,w,h)
      ctx.drawImage(stage,0,0)
      const pixels=ctx.getImageData(0,0,w,h).data
      let l=w,r=0,top=h,b=0
      for(let y=0;y<h;y++){
        const row=4*y*w+3
        let first=0,last=w-1
        while(first<w&&!pixels[row+first*4])first++
        if(first===w)continue
        while(last>first&&!pixels[row+last*4])last--
        l=Math.min(l,first);r=Math.max(r,last);top=Math.min(top,y);b=y
      }
      if(l===w)throw Error('Blank frame '+t)
      const x=Math.max(0,(l-4)&~15),y=Math.max(0,(top-4)&~15)
      tile.width=Math.min(w,(r+20)&~15)-x
      tile.height=Math.min(h,(b+20)&~15)-y
      ink.drawImage(sheet,-x,-y)
      return [x,y,tile.toDataURL('image/webp',close?.92:.79).split(',')[1]]
    }
  },{size,detail})
  const frames=previous?.frames.slice(0,count)||[],offsets=previous?.offsets.slice(0,count)||[]
  const capture=i=>page.evaluate(([t,i])=>window.capture(t,i),[i/fps,i])
  if(range){
    for(const i of [start-1,end]){
      if(i===count)continue
      const [x,y,bytes]=await capture(i)
      if(x!==offsets[i][0] || y!==offsets[i][1])
        throw Error('Untouched frame '+i+' moved from '+offsets[i]+' to '+[x,y]+'. Widen the range or run a full render.')
      // WebGL and WebP may round a few channels differently on another
      // driver. Compare decoded, visible pixels if the byte streams differ.
      if(bytes!==frames[i]){
        const diff=await page.evaluate(async images=>{
          const decode=async url=>{
            const img=new Image()
            img.src='data:image/webp;base64,'+url
            await img.decode()
            const canvas=document.createElement('canvas')
            canvas.width=img.width
            canvas.height=img.height
            const ctx=canvas.getContext('2d')
            ctx.drawImage(img,0,0)
            return ctx.getImageData(0,0,img.width,img.height)
          }
          const [a,b]=await Promise.all(images.map(decode))
          if(a.width!==b.width||a.height!==b.height)throw Error('Boundary frame changed dimensions')
          let pixels=0,error=0,large=0,alpha=0
          for(let j=0;j<a.data.length;j+=4){
            const aa=a.data[j+3],ab=b.data[j+3]
            if(!aa&&!ab)continue
            pixels++
            alpha+=Math.abs(aa-ab)
            let delta=0
            for(let k=j;k<j+3;k++)delta+=Math.abs(a.data[k]*aa-b.data[k]*ab)/(255*3)
            error+=delta
            if(delta>24)large++
          }
          return {mean:error/pixels,large:large/pixels,alpha:alpha/pixels}
        },[frames[i],bytes])
        console.log('Frame',i,diff)
        if(!(diff.mean<1.5 && diff.large<.01 && diff.alpha<.25))
          throw Error('Untouched frame '+i+' differs. Widen the range or run a full render.')
      }
      console.log('Matched untouched frame',i)
    }
    if(check)return
  }
  for(let i=start;i<end;i++){
    const [x,y,bytes]=await capture(i)
    if(bytes.length<500)throw Error('Empty capture at '+i)
    offsets[i]=[x,y]
    frames[i]=bytes
    if(i%fps===0)console.log('Rendered',i,'/',end)
  }
  if(source && fs.readFileSync('frames.json','utf8')!==source)throw Error('Frame archive changed while rendering')
  const temp='frames.'+process.pid+'.tmp'
  fs.writeFileSync(temp,JSON.stringify({size,detail,fps,offsets,frames}),{flag:'wx'})
  fs.renameSync(temp,'frames.json')
  console.log('Embedded sequence bytes',fs.statSync('frames.json').size)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
