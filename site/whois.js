// A 1000-unit square rotates around the heart. The rear canvas lives under the
// shell and the front one draws the reflected light in screen coordinates.
(() => {
  const page = document.querySelector('[data-page="whois"]')
  const btn = page.querySelector('.loupe-button')
  const rig = btn.querySelector('.scope-rig')
  const toy = btn.querySelector('.scope-toy')
  const flash = btn.querySelector('.scope-flash')
  const trigger = btn.querySelector('.scope-trigger')
  const rear = btn.querySelector('.scope-window canvas')
  const front = btn.querySelector('.scope-outside')
  const back = rear.getContext('2d')
  const top = front.getContext('2d')
  const images = [...btn.querySelectorAll('img')]
  const duration = 3.85
  const reduced=matchMedia('(prefers-reduced-motion:reduce)')
  const PI=Math.PI,D=PI/180
  const clamp=(x,l=0,u=1)=>Math.min(u,Math.max(l,x))
  const ramp=(t,a,b)=>clamp((t-a)/(b-a))
  const smooth=x=>x*x*(3-2*x),fade=(t,a,b)=>smooth(ramp(t,a,b))
  const pop=(t,a,b,c,d)=>fade(t,a,b)*(1-fade(t,c,d))
  const mix=(a,b,v)=>a+(b-a)*v
  const turn=(x,y,a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]
  const hues=['#ff61a8','#80fdd8','#ffc23d','#5a60ff','#ff8aca','#82fc63']
  const bounds=[467.5,310.7,-29,1]
  let X,Y,A,S
  // Smooth segments have zero velocity at extrema and preserve forward speed through waypoints.
  function track(t,keys){
   let i=1
   while(i<keys.length-1&&keys[i][0]<t)i++
   const a=keys[i-1],b=keys[i],dt=b[0]-a[0],u=ramp(t,a[0],b[0])
   const slope=(k,j)=>{
     if(k===0||k===keys.length-1)return 0
     const p=keys[k-1],q=keys[k],r=keys[k+1]
     const l=(q[j]-p[j])/(q[0]-p[0]),h=(r[j]-q[j])/(r[0]-q[0])
     return l*h>0?2*l*h/(l+h):0
   }
   const out=[]
   for(let j=1;j<a.length;j++)out.push(mix(a[j],b[j],smooth(u))+dt*u*(1-u)*((1-u)*slope(i-1,j)-u*slope(i,j)))
   return out
  }
  function resize(){
   const width=btn.clientWidth
   if(!width)return
   const size=Math.min(1540,Math.ceil(width*Math.max(1.8,devicePixelRatio)))
   if(rear.width===size && rear.height===size)return
   const ratio=size/1000
   rear.width=rear.height=size
   front.width=front.height=Math.ceil(size*1.4)
   back.setTransform(ratio,0,0,ratio,0,0)
   top.setTransform(ratio,0,0,ratio,200*ratio,200*ratio)
  }
  function pose(x,y,a,s){
   X=x;Y=y;A=a;S=s
   rig.style.transform='translate('+((x-499)/10)+'%,'+((y-260)/10)+'%) rotate('+a+'deg) scale('+s+')'
  }
  function logo(size=1,rot=0,y=0,x=0,shine=0){
   toy.style.transform='translate(-50%,-50%) translate('+x/10+'cqi,'+y/10+'cqi) rotate('+(rot)+'deg) scale('+Math.max(.0001,size)+')'
   flash.style.transform='translateX('+(-105+215*shine)+'%)'
  }
  function inRig(ctx){
   ctx.translate(X,Y);ctx.rotate(A*D);ctx.scale(S,S);ctx.translate(-499,-260)
  }
  function world(x,y){
   const [dx,dy]=turn((x-499)*S,(y-260)*S,A*D)
   return [X+dx,Y+dy]
  }
  const twinkle=new Path2D('M0 -1 C.095 -.19 .17 -.11 1 0 C.17 .11 .095 .19 0 1 C-.095 .19 -.17 .11 -1 0 C-.17 -.11 -.095 -.19 0 -1Z')
  function star(ctx,x,y,size,rotation=0,col='#fff'){
   if(size<.3)return
   ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.scale(size,size)
   ctx.fillStyle=col;ctx.fill(twinkle);ctx.restore()
  }
  function beam(t){
   if(t<=0||t>=1)return
   const v=Math.sin(t*PI),x=228+552*t
   back.save()
   back.translate(x,260);back.rotate(.52)
   const grad=back.createLinearGradient(-80,0,80,0)
   grad.addColorStop(0,'#fff0');grad.addColorStop(.29,'#fff3');grad.addColorStop(.48,'#ffffffb0');grad.addColorStop(.57,'#adfff99f');grad.addColorStop(.67,'#f1d2ff62');grad.addColorStop(.76,'#fff5');grad.addColorStop(1,'#fff0')
   back.globalAlpha=v*.8;back.fillStyle=grad;back.fillRect(-80,-355,160,710);back.restore()
  }
  function sparkPass(t,from){
   const p=ramp(t,from,from+.76)
   beam(p)
   const s=Math.sin(PI*p)
   if(s<=0)return
   top.save();inRig(top)
   star(top,263+445*p,117-61*Math.sin(p*PI)**2+54*Math.exp(-((p-.5)**2)/.009),43*s,p*PI/2)
   star(top,522+184*p,594-130*p,31*s,-p*PI/2)
   top.restore()
  }
  function press(t,delay=0){
   const u=t-delay
   const pulse=pop(u,0,.075,.13,.43)
   trigger.style.opacity=String(pulse)
   trigger.style.transform='scale('+(1-.15*pop(u,0,.036,.09,.2))+')'
   if(pulse>0){
    const [x,y]=world(499,694)
    top.save();top.globalAlpha=.85*pulse
    top.lineWidth=2.7;top.strokeStyle='#faffb7';top.beginPath();top.arc(x,y,(32+36*ramp(u,.05,.4))*S,0,2*PI);top.stroke();top.restore()
   }
  }

  // Solve the little charms at a fixed rate so the timing
  // is identical at 60/120 Hz. Gravity remains vertical as the heart twists.
  const jolt=[
   [0,...bounds],[.13,467,318,-29,.973],[.36,407,352,-36,.98],
   [.62,537,268,-19,.96],[.84,390,347,-40,.96],[1.07,540,267,-20,.96],
   [1.31,403,337,-37,.97],[1.58,496,294,-24,.99],[1.89,457,317,-30,1],[2.28,...bounds]]
  const tokens=[
   new Path2D('M0 -13 C-28 -45 -56 -5 0 31 C56 -5 28 -45 0 -13Z'),
   new Path2D('M0 -32L9 -11L31 -9L15 6L19 29L0 17L-20 29L-16 6L-31 -9L-9 -11Z'),
   new Path2D('M-9 -28H9V-9H28V9H9V28H-9V9H-28V-9H-9Z'),
   new Path2D('M27 0A27 27 0 1 1 -27 0A27 27 0 1 1 27 0')]
  const edge=[[499,134],[457,107],[417,96],[372,97],[329,113],[294,141],[272,178],[260,220],[260,264],[273,306],[294,342],[327,377],[380,420],[430,451],[499,486]]
  const wall=edge.concat(edge.slice(1,-1).reverse().map(([x,y])=>[998-x,y]))
  const segments=wall.map(([x,y],i)=>{
    const [x2,y2]=wall[(i+1)%wall.length]
    const dx=x2-x,dy=y2-y
    return {x,y,dx,dy,length2:dx*dx+dy*dy}
  })
  function charm(q){
   back.save()
   back.translate(q.x,q.y)
   const size=q.r/28
   back.scale(size,size)
   const a=q.spin;back.rotate(a)
   const path=tokens[q.type],col=hues[q.color]
   const rim=back.createLinearGradient(-17,-22,10,29)
   rim.addColorStop(0,'#fff');rim.addColorStop(.21,col);rim.addColorStop(.63,col);rim.addColorStop(1,'#8451b3')
   back.lineJoin='round'
   back.lineWidth=4;back.strokeStyle='#4c208346'
   back.translate(0,4);back.stroke(path);back.fillStyle='#60288990';back.fill(path);back.translate(0,-4)
   back.fillStyle=rim;back.fill(path);back.lineWidth=1.95;back.strokeStyle='#ffffffa4';back.stroke(path)
   back.clip();back.fillStyle='#fff';back.rotate(-a)
   back.beginPath();back.ellipse(-8,-13,7,3.8,-.54,0,PI*2);back.fill()
   back.restore()
  }
  const step=1/120
  let lastStep=0
  const pieces=Array.from({length:26},(_,i)=>{
      const a=i*2.4,b=i%4
      return {x:499+178*Math.cos(a),y:256+105*Math.sin(a),r:[24,18,15,9,20,17,10][i%7],
        vx:0,vy:0,spin:a,rate:0,type:b,color:[i%3===0?4:0,2,i%3===0?3:5,1][b]}
  })
  function collide(q,nx,ny,depth){
   q.x+=nx*depth;q.y+=ny*depth
   const vn=q.vx*nx+q.vy*ny
   if(vn<0){
     q.vx-=1.58*nx*vn;q.vy-=1.58*ny*vn
     q.rate=q.rate*.86+(q.vx*ny-q.vy*nx)*.006
   }
  }
  // Use the nearest edge and its signed distance. A fast piece can cross the
  // rim in a single step, especially near the narrow notch between the lobes.
  function keepInside(p){
    let closest=Infinity, nx, ny, inward
    for(const {x,y,dx,dy,length2} of segments){
      const u=p.x-x,v=p.y-y
      const s=clamp((u*dx+v*dy)/length2)
      const ax=u-s*dx,ay=v-s*dy,d2=ax*ax+ay*ay
      if(d2>=closest)continue
      closest=d2
      nx=ax
      ny=ay
      inward=dy*ax>=dx*ay
    }
    if(inward && closest>=p.r*p.r)return
    const d=(inward?1:-1)*Math.sqrt(closest)
    if(d)collide(p,nx/d,ny/d,p.r-d)
  }

  function solve(i){
   const t=i*step
   // Lift the resting pieces off the rim as the handle changes direction.
   if(i===45 || i===101) {
     for(const p of pieces){
       const kick = 350+Math.random()*220
       p.vx+=kick*.44+Math.random()*250-125
       p.vy-=kick*.88
       p.rate+=Math.random()*12-6
     }
   }
   const [x,y,a]=track(t,jolt)
   const [x0,y0]=track(t-step,jolt),[x1,y1]=track(t+step,jolt)
   const [ax,ay]=turn(-.78*(x1-2*x+x0)/(step*step),950-.78*(y1-2*y+y0)/(step*step),-a*D)
   for(const p of pieces){
     p.vx=clamp(p.vx*.995+ax*step,-1310,1310);p.vy=clamp(p.vy*.995+ay*step,-1310,1310)
     p.x+=p.vx*step;p.y+=p.vy*step;p.rate*=.997;p.spin+=step*p.rate
   }
   for(let pass=0;pass<2;pass++){
     for(let i=0;i<pieces.length;i++){
       const p=pieces[i]
       for(let j=0;j<i;j++){
         const q=pieces[j],dx=q.x-p.x,dy=q.y-p.y,dist=Math.hypot(dx,dy)||.001
         if(dist>=p.r+q.r)continue
         const nx=dx/dist,ny=dy/dist,v=(q.vx-p.vx)*nx+(q.vy-p.vy)*ny
         const d=(p.r+q.r-dist)*.5
         p.x-=d*nx;p.y-=d*ny;q.x+=d*nx;q.y+=d*ny
         if(v<0){
           const k=.8*v
           p.vx+=k*nx;p.vy+=k*ny;q.vx-=k*nx;q.vy-=k*ny
         }
       }
       // Rounded clearance around the raised logo, including the lower left of the D.
       const u=p.x-clamp(p.x,385,628),v=p.y-clamp(p.y,223,298)
       const d=Math.hypot(u,v)
       if(d && d<30+p.r)collide(p,u/d,v/d,30+p.r-d)
       keepInside(p)
     }
   }
  }
  function shake(t){
   pose(...track(t,jolt))
   const wobble=pop(t,.17,.46,1.31,2.27)
   logo(1-.115*wobble,Math.sin(14*t)*6*wobble,Math.sin(14*t)*10*wobble,-Math.sin(14*t)*10*wobble,ramp(t,2.96,3.58))
   for(const q of pieces)charm(q)
   for(let i=0;i<5;i++){
     const k=ramp(t,.41+.24*i,.88+.24*i)
     const side=i%2===0?-1:1
     const sz=Math.sin(k*PI)
     star(top,X+(324+65*k)*side,Y-44-77*k,sz*34,k*1.35)
     star(top,X+(391+36*k)*side,Y+15-50*k,sz*16,-k,'#fffcba')
   }
   sparkPass(t,3.02)
  }

  let frame=0, lastTime, elapsed=0, ready=false
  const visible=()=>document.body.dataset.view==='whois' && !document.hidden

  function draw(seconds){
    back.clearRect(0,0,1000,1000)
    top.clearRect(-200,-200,1400,1400)
    shake(seconds)
    press(seconds)
  }

  function pause(){
    cancelAnimationFrame(frame)
    frame=0
    lastTime=undefined
  }

  function stop(){
    pause()
    btn.removeAttribute('data-playing')
    if(!ready)return
    for(const p of pieces) p.vx=p.vy=p.rate=0
    draw(duration)
  }

  function tick(now){
    if(!visible())return pause()
    // A slow first paint or background tab shouldn't consume the shake.
    if(lastTime!==undefined)elapsed+=Math.min(.064,(now-lastTime)/1000)
    lastTime=now
    const t=elapsed
    const target=Math.floor(Math.min(t,duration)/step)
    while(lastStep<target)solve(++lastStep)
    if(t>=duration)return stop()
    draw(t)
    frame=requestAnimationFrame(tick)
  }

  function play(){
    if(!ready || !visible())return
    // Accept another tap even while the last reflections are settling.
    pause()
    lastStep=0
    elapsed=0
    btn.setAttribute('data-playing','')
    frame=requestAnimationFrame(tick)
  }

  let loading=false, pending=false
  async function enter(){
    stop()
    // The artwork can be cached even when this visit hasn't played yet.
    pending=document.body.dataset.view==='whois'
    if(!pending || document.hidden || loading)return
    if(!ready){
      for(const img of images){
        img.fetchPriority='high'
        img.loading='eager'
      }
      // A later successful retry must be able to finish this same visit.
      if(!images.every(img=>img.complete && img.naturalWidth))return
      loading=true
      try {
        await Promise.all(images.map(img=>img.decode?.().catch(()=>{})))
        // Use the recovered logo for the moving reflection mask, too.
        const mark=toy.querySelector('img')
        if(new URL(mark.src).searchParams.has('retry')){
          btn.querySelector('.scope-foil').style.maskImage='url("'+mark.src+'")'
        }
        if(!back || !top){
          // Keep the assembled artwork visible even without animation memory.
          btn.disabled=true
          btn.setAttribute('data-ready','')
          pending=false
          return
        }
        // Settle the first pile with the handle at its resting angle.
        for(let i=0;i<120;i++)solve(duration/step)
        ready=true
      } finally {
        loading=false
      }
    }
    if(!visible())return
    resize()
    stop()
    btn.toggleAttribute('data-ready',true)
    pending=false
    if(!reduced.matches)play()
  }

  new ResizeObserver(()=>{
    if(!ready || !visible())return
    resize()
    if(!frame)draw(duration)
  }).observe(btn)
  for(const img of images)img.addEventListener('load',()=>{
    if(pending && visible())enter()
  })
  btn.addEventListener('click',play)
  // A link to the current page scrolls up without firing hashchange.
  for(const link of document.querySelectorAll('a[href="#whois"]')){
    link.addEventListener('click',e=>{
      if(visible() && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey)enter()
    })
  }
  window.addEventListener('hashchange',enter)
  window.addEventListener('pageshow',e=>{if(e.persisted)enter()})
  reduced.addEventListener('change',()=>{if(reduced.matches)stop()})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)return pause()
    if(!visible())return
    if(pending)enter()
    else if(!frame && btn.hasAttribute('data-playing'))frame=requestAnimationFrame(tick)
  })
  enter()
})()
