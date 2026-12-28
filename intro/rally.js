import {text} from './arcade-type.js'

// Dimensions in tube pixels. The ball's centre travels between these
// limits, inset by one radius from the rails and the paddle faces.
const left=40,right=280,top=52,bottom=213,mid=(top+bottom)/2
const lime='#82ff69',pink='#ff75d5',white='#fffaff',ice='#8bfaff'
const limit=(x,a,b)=>Math.max(a,Math.min(x,b))
const paddleY=y=>limit(y,top+18,bottom-18)
const chase=(goal,current,step)=>current+limit(goal-current,-step,step)

export function rally(){
  const keys=new Set(),trail=[],sparks=[]
  let mode='title',time=0,wait=0,touch=null
  let you=0,cpu=0,p1=mid,p2=mid,target=mid,think=0
  let x=160,y=mid,vx=0,vy=0,hits=0,last=0,point=0

  function serve(){
    mode='play'
    hits=last=think=0
    x=left
    y=p1
    vx=194
    const up=p1===mid?(you+cpu)%2===0:p1>mid
    vy=up?-80:80
    trail.length=0
  }
  function start(){
    if(mode==='title'||(mode==='over'&&wait<=0)){
      you=cpu=0
      p2=target=mid
      sparks.length=0
      serve()
    }
  }
  function key(k,down){
    if(!down){keys.delete(k);return}
    if(k==='Enter'||k===' ')start()
    else if(['w','s','ArrowUp','ArrowDown'].includes(k)){
      touch=null
      keys.add(k)
    }
  }
  function pointer(_,py,phase){
    if(phase==='down'||phase==='move'){
      touch=paddleY(py)
      if(phase==='down'){
        if(mode==='title'||mode==='over')p1=touch
        start()
      }
    }else touch=null
  }
  function burst(color,n){
    for(let i=0;i<n;i++){
      const angle=i*2.4,speed=45+(i*43)%115
      sparks.push({x,y,dx:speed*Math.cos(angle),dy:speed*Math.sin(angle),
        color:i%3?color:white,life:.13+.013*i})
    }
  }
  function hit(side,bat,velocity){
    // Aim with the tip of the paddle. A moving bat adds a little English.
    const cut=(y-bat)/27
    const angle=limit(.98*cut+.00145*velocity+.09*vy/240,-1,1)
    hits++
    const speed=Math.min(409,210+23*hits)
    vx=side*speed*Math.cos(angle)
    vy=speed*Math.sin(angle)
    think=0
    last=.13
    burst(side===1?lime:pink,10)
  }
  function update(dt){
    time+=dt
    wait-=dt
    last-=dt
    for(let i=sparks.length-1;i>=0;i--){
      const s=sparks[i]
      s.x+=s.dx*dt;s.y+=s.dy*dt;s.dy+=220*dt
      if((s.life-=dt)<=0)sparks.splice(i,1)
    }
    if(mode==='over')return
    const dir=Number(keys.has('s')||keys.has('ArrowDown'))-Number(keys.has('w')||keys.has('ArrowUp'))
    const prev=p1
    p1=paddleY(touch===null?p1+dir*246*dt:chase(touch,p1,364*dt))
    if(mode==='title')return
    if(mode==='point'){
      p2=chase(mid,p2,135*dt)
      if(wait<=0)serve()
      return
    }
    // A beat between sightings and a short look-ahead let the rival
    // read banks. Longer exchanges gradually make its aim less precise.
    const old=p2
    if((think-=dt)<=0){
      think=.155
      let aim=y+vy*Math.min(.12,(right-x)/Math.abs(vx))
      if(aim<top)aim=2*top-aim
      if(aim>bottom)aim=2*bottom-aim
      target=vx<0?mid:paddleY(aim+Math.min(36,13+2*hits)*Math.sin(time*3.2))
    }
    p2=chase(target,p2,dt*(115+7*(you-cpu)))
    trail.unshift([x,y])
    if(trail.length>11)trail.pop()
    const prior=x
    x+=vx*dt;y+=vy*dt
    if(y<top||y>bottom){
      y=2*(y<top?top:bottom)-y
      vy=-vy
      burst(ice,5)
    }
    if(prior>left&&x<=left&&Math.abs(y-p1)<=27){
      x=2*left-x
      hit(1,p1,(p1-prev)/dt)
    }else if(prior<right&&x>=right&&Math.abs(y-p2)<=27){
      x=2*right-x
      hit(-1,p2,(p2-old)/dt)
    }
    if(x<13||x>307){
      point=x>307?1:-1
      if(point===1)you++
      else cpu++
      mode=Math.max(you,cpu)===5?'over':'point'
      wait=mode==='over'?.26:.95
      burst(point===1?lime:pink,32)
    }
  }

  function draw(ctx){
    const title=mode==='title'
    const rect=(u,v,w,h,color)=>{
      ctx.fillStyle=color
      ctx.fillRect(Math.round(u),Math.round(v),w,h)
    }
    const label=(word,v,size,color)=>text(ctx,word,160,v,size,color,'center')
    const sky=ctx.createLinearGradient(0,0,0,240)
    sky.addColorStop(0,'#201461')
    sky.addColorStop(.5,'#100c38')
    sky.addColorStop(1,'#321062')
    rect(0,0,320,240,sky)
    for(let i=0;i<45;i++){
      const u=16+i*79%286,v=51+i*41%161
      rect(u,v,2,2,'#544a95')
      if(i%5===0&&Math.sin(time*3+i)>.48){
        rect(u-2,v,6,2,'#9892ef')
        rect(u,v-2,2,6,'#9892ef')
      }
    }
    for(const v of [44,218]){
      rect(14,v,292,3,'#7473f8')
      rect(14,v,80,2,lime)
      rect(226,v,80,2,pink)
      rect(14,v+3,292,2,'#392d95')
    }
    if(mode==='play'){
      for(let v=54;v<217;v+=14)rect(159,v,2,6,'#6153ae')
    }
    // Glossy little bats. Their eyes scrunch on contact.
    function bat(u,v,color,shade,hot){
      rect(u-6,v-21,14,46,shade)
      rect(u-8,v-20,16,40,color)
      rect(u-6,v-23,12,46,color)
      rect(u-5,v-22,9,3,white)
      rect(u-7,v-18,2,10,white)
      rect(u-5,v+18,10,3,shade)
      for(const j of [-5,2])rect(u+j,v-3,3,hot?2:6,'#171142')
      rect(u-2,v+3,4,2,'#171142')
    }
    // The title volley follows the same contact planes as a real shot.
    const sweep=t=>2*Math.abs((t+1.5)%2-1)-1
    const wave=10*Math.cos(time*3)
    bat(27,title?132+wave:p1,lime,'#21ac89',title?sweep(time)<-.86:last>0&&vx>0)
    bat(293,title?132-wave:p2,pink,'#ac39b6',title?sweep(time)>.86:last>0&&vx<0)
    function ball(cx,cy,tail){
      for(let i=tail.length-1;i>=0;i--){
        const size=i<3?8:i<7?6:4
        ctx.globalAlpha=.78-i*.061
        rect(tail[i][0]-size/2,tail[i][1]-size/2,size,size,(title?sweep(time)>sweep(time-.01):vx>0)?lime:pink)
      }
      ctx.globalAlpha=1
      rect(cx-4,cy-6,8,12,'#ffcc64')
      rect(cx-6,cy-4,12,8,'#ffcc64')
      rect(cx-4,cy-4,8,7,'#fff897')
      rect(cx-3,cy-4,4,4,white)
    }
    if(title){
      label('FIRST TO 5',18,2,ice)
      label('RALLY',67,7,'#653cff')
      label('RALLY',63,7,pink)
      label('RALLY',59,7,white)
      const demo=t=>[160+120*sweep(t),132+8*sweep(t)]
      ball(...demo(time),Array.from({length:11},(_,i)=>demo(time-(i+1)/80)))
      label('W/S OR DRAG',157,2,ice)
      label('ENTER / TAP',184,3,lime)
      return
    }
    text(ctx,'YOU',23,20,2,lime)
    text(ctx,String(you),71,12,4,white)
    text(ctx,'CPU',297,20,2,pink,'right')
    text(ctx,String(cpu),249,12,4,white,'right')
    // The heart serves as a rally counter once the first ball comes back.
    const pulse=hits&&last>0?2:0
    const heart=hits?140:160
    for(const j of [-8,2])rect(heart+j,19-pulse,6,3,pink)
    for(const [i,w] of [20,20,16,12,8,4].entries())rect(heart-w/2,22-pulse+i*3,w,3,pink)
    rect(heart-6,22-pulse,4,3,white)
    if(hits)text(ctx,'x'+hits,157,21,2,white)
    if(mode==='play')ball(x,y,trail)
    else{
      const won=point===1
      const word=mode==='over'?(won?'YOU WIN!':'CPU WINS'):(won?'YOUR POINT':'CPU POINT')
      const v=mode==='over'?92:118
      label(word,v+4,mode==='over'?4:3,'#572da8')
      label(word,v,mode==='over'?4:3,won?lime:pink)
      if(mode==='over')label('ENTER / TAP',149,3,white)
    }
    for(const s of sparks){
      if(s.x<11||s.x>306||s.y<48||s.y>214)continue
      const side=s.life>.09?4:2
      rect(s.x-1,s.y-1,side,side,s.color)
    }
  }
  return {update,draw,key,pointer,get state(){return {mode,you,cpu,p1,p2,x,y,vx,vy,hits}}}
}
