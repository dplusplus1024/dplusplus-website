import {text} from './arcade-type.js'

const runner=64, floor=181, gravity=650, launch=273
const aqua='#86ffff',pink='#ff69bf',lime='#9cff65',white='#fffdef',ink='#11103e'
const gold='#ffd451',lilac='#beadff'
const end=p=>p.x+p.width
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))

// All distances live in the scrolling world. One jump lasts about .84 s.
// Pace the landings and the run-up to each obstacle in seconds so later
// courses still allow a full jump at their higher speed.
export function hopRun(){
  const s={distance:0,y:floor,vy:0,grounded:true,jumps:0,coins:0,score:0,
    shield:false,grace:0,squash:0,over:false,time:0,particles:[],magnet:0,trail:[],
    platforms:[{x:-30,y:floor,width:342}],spikes:[],items:[]}
  let ledgeTime=0,buffer=0,section=0,seed=486
  function random(){
    seed=seed*16807%2147483647
    return seed/2147483647
  }
  function burst(x,y,color,count){
    for(let i=0;i<count;i++){
      const a=i*2.4,speed=35+(i*31)%73
      s.particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-45,life:.23+i%5*.045,color:i%3?color:white})
    }
  }
  function item(x,y,heart=false){s.items.push({x,y,heart})}
  // The opening arc teaches timing on a safe stretch of track.
  for(const t of [.21,.42,.63])item(runner+100*t,floor-15-launch*t+gravity*t*t/2)
  function extend(speed){
    const prev=s.platforms.at(-1),edge=end(prev)
    const n=section++
    const high=n>2&&n%4===3
    const gap=speed*(high?.93:n<2?.52:.5+random()*.23)
    const x=edge+gap
    const y=n===0?floor-10:[181,163,188,174][Math.floor(random()*4)]
    const trap=n%3===1||n>=5&&n%3===2
    const width=(trap?2.35:1.12+random()*.44)*speed
    s.platforms.push({x,y,width})
    for(let j=1;j<=3;j++){
      const arc=Math.sin(j*Math.PI/4)
      const spacing=Math.max(21,gap/4)
      item(edge+gap*.5+(j-2)*spacing,(prev.y+y)/2-18-arc*(high?86:51))
    }
    if(trap){
      const middle=x+width*.5
      s.spikes.push({x:middle,y})
      for(let i=-1;i<=1;i++)item(middle+i*22,y-70+i*i*13)
    }else item(x+width*.5,y-21,n%5===0)
  }
  function leap(){
    const second=s.jumps===1
    burst(runner,s.y,second?pink:aqua,second?12:6)
    s.vy=second?-255:-launch
    s.jumps++
    s.grounded=false
    s.squash=buffer=ledgeTime=0
  }
  function jump(){
    if(s.over)return
    if(s.jumps<2)leap()
    else buffer=.11
  }
  function hit(fall){
    if(s.shield){
      s.shield=false
      s.grace=1
      burst(runner,s.y-16,pink,18)
      if(fall){
        s.y=196
        s.jumps=0
        leap()
      }
      return
    }
    s.over=true
    burst(runner,Math.min(s.y-12,210),pink,24)
  }
  function update(dt){
    for(const p of s.particles){
      p.life-=dt
      p.x+=p.vx*dt
      p.y+=p.vy*dt
      p.vy+=320*dt
    }
    s.particles=s.particles.filter(p=>p.life>0)
    if(s.over)return
    const speed=100+Math.min(77,s.time*1.9)
    s.time+=dt
    s.distance+=dt*speed
    const x=s.distance+runner
    while(end(s.platforms.at(-1))<s.distance+370)extend(speed)
    if(end(s.platforms[0])<s.distance-8)s.platforms.shift()
    s.squash=Math.max(0,s.squash-dt)
    s.grace=Math.max(0,s.grace-dt)
    buffer=Math.max(0,buffer-dt)
    const old=s.y
    s.vy+=gravity*dt
    s.y+=s.vy*dt
    // Cross the platform from above. A few pixels of shoe can catch
    // its lip, and a late takeoff still gets both jumps.
    const ground=s.platforms.find(p=>x+8>=p.x&&x-7<=end(p)&&old<=p.y&&s.y>=p.y)
    if(ground){
      if(!s.grounded)s.squash=.11
      s.y=ground.y
      s.vy=s.jumps=0
      s.grounded=true
      ledgeTime=.09
      if(buffer)leap()
    }else{
      s.grounded=false
      ledgeTime-=dt
      if(ledgeTime<0&&!s.jumps)s.jumps=1
    }
    // Each ten coins buys four seconds of magnetic boots. The ribbon
    // follows the jump arc and the last spark trails off as the field ends.
    s.magnet=Math.max(0,s.magnet-dt)
    if(s.magnet>0)s.trail.push({x,y:s.y-8})
    while(s.trail.length&&s.trail[0].x<x-56)s.trail.shift()
    s.items=s.items.filter(it=>{
      if(!it.heart&&s.magnet>0&&Math.hypot(it.x-x,it.y-s.y+16)<82){
        const pull=1-Math.exp(-dt*11)
        it.x+=(x-it.x)*pull
        it.y+=(s.y-16-it.y)*pull
      }
      if(Math.abs(it.x-x)<17&&Math.abs(it.y-(s.y-16))<21){
        if(it.heart)s.shield=true
        else if(++s.coins%10===0)s.magnet=4
        burst(it.x-s.distance,it.y,it.heart?pink:gold,9)
        return false
      }
      return it.x>s.distance-16
    })
    s.spikes=s.spikes.filter(a=>a.x>s.distance-20)
    s.score=Math.floor(s.distance/6)+25*s.coins
    if(s.y>230)hit(true)
    else if(!s.grace&&s.spikes.some(a=>Math.abs(a.x-x)<18&&s.y>a.y-16&&s.y<a.y+30))hit(false)
  }
  return {state:s,jump,update}
}

// Broad bands on the horizon, small pixels up close. All these layers
// move at different fractions of the foreground speed.
function rect(c,color,x,y,w,h){
  c.fillStyle=color
  c.fillRect(Math.round(x),Math.round(y),w,h)
}
function sparkle(c,x,y,r,color){
  rect(c,color,x-r,y,r*2+1,1)
  rect(c,color,x,y-r,1,r*2+1)
}
function sky(c,d,t){
  const bg=c.createLinearGradient(0,0,0,183)
  bg.addColorStop(0,'#100d42')
  bg.addColorStop(.42,'#43288c')
  bg.addColorStop(.76,'#b24fbe')
  bg.addColorStop(1,'#ff9199')
  rect(c,bg,0,0,320,240)
  for(let i=0;i<44;i++){
    const x=(340+(i*197%341)-(d*.063)%340)%340-10,y=7+(i*i*41+37*i)%120
    if(i%7)rect(c,i%3?lilac:aqua,x,y,1,1)
    else sparkle(c,x,y,2+Math.round(Math.sin(i+t*2.5)),i%2?pink:white)
  }
  const sun=c.createLinearGradient(0,66,0,146)
  sun.addColorStop(0,'#fff8ad')
  sun.addColorStop(.48,'#ffa08c')
  sun.addColorStop(1,'#ff4cbb')
  for(let i=-42;i<42;i+=2){
    if(i>15&&i%10<4||i>0&&i%10===0)continue
    const w=2*Math.round(Math.sqrt(42*42-i*i)/2)
    rect(c,sun,229-w,107+i,w*2,2)
  }
  for(let j=0;j<2;j++){
    const pace=d*(j?.32:.14)
    const step=j?23:15,base=j?178:166
    const paint=j?'#271a63':'#65399a'
    for(let i=Math.floor(pace/step)-1;i*step<pace+325;i++){
      const x=i*step-pace
      const y=base-14-Math.floor(37*(.5+.5*Math.sin(i*31.87+11*j)))
      rect(c,paint,x,y,step-1,base-y)
      if(i%3===0){
        rect(c,paint,x+4,y-5,step-9,6)
        rect(c,paint,x+7,y-15,2,12)
        rect(c,pink,x+7,y-16,2,2)
      }
      if(!j)continue
      for(let v=y+5;v<base-3;v+=7)for(let k=3;k<step-3;k+=6){
        if((i*7+v+k)%5>=2)continue
        rect(c,i%2?'#ae67d2':'#6c70dc',x+k,v,3,3)
      }
    }
  }
  rect(c,'#201759',0,177,320,63)
  for(let i=0;i<35;i++)rect(c,i%2?'#433e9d':'#6637a0',((i*59+340-(d*.44)%340)%340)-14,178+i*29%59,4+i%13,2)
}
function platform(c,left,width,y){
  const x=Math.round(left)
  width=Math.round(width)
  rect(c,ink,x,y+4,width,63)
  rect(c,'#4933aa',x+2,y+5,width-4,10)
  rect(c,'#37227a',x+2,y+13,width-4,3)
  rect(c,'#8381ff',x,y+3,width,4)
  rect(c,aqua,x+2,y+1,width-4,3)
  rect(c,white,x+4,y,width-8,2)
  rect(c,'#bfc9ff',x+2,y+4,3,6)
  rect(c,'#9366fa',x+width-5,y+4,3,6)
  for(let i=11;i<width-7;i+=14){
    rect(c,'#212666',x+i,y+16,4,46)
    rect(c,i%3?'#8672ee':pink,x+i-1,y+9,7,2)
  }
}
function spike(c,x,y){
  for(let n=0;n<2;n++){
    const cx=x-7+14*n
    for(let i=0;i<8;i++){
      rect(c,'#571961',cx-i-2,y-18+2*i,4+2*i,4)
      rect(c,'#ff388c',cx-i,y-18+2*i,2*i+1,2)
      rect(c,i<2?white:'#ffa8ca',cx-i,y-18+2*i,2,2)
    }
    rect(c,white,cx-1,y-19,3,3)
  }
}
function heart(c,x,y){
  for(const j of [-5,1])rect(c,pink,x+j,y-5,4,2)
  rect(c,pink,x-6,y-4,5,2)
  rect(c,pink,x+1,y-4,5,2)
  for(const [i,w] of [6,6,6,5,4,3,2,1,0].entries())rect(c,pink,x-w,y-3+i,2*w+1,1)
  rect(c,white,x-4,y-3,2,2)
}
function item(c,x,y,t,isHeart){
  if(isHeart){
    c.save();c.translate(Math.round(x),Math.round(y+Math.sin(t*4)*3));c.scale(1.6,1.6)
    heart(c,0,0)
    c.restore()
    return
  }
  const w=2+Math.round(6*Math.abs(Math.cos(t*3.2+x*.004)))
  rect(c,'#ac4a56',x-w,y-6,2*w+2,13)
  rect(c,'#ff942c',x-w,y-6,2*w,12)
  rect(c,gold,x-w+1,y-7,2*w-2,14)
  if(w>4){
    rect(c,gold,x-w+3,y-9,2*w-6,18)
    rect(c,white,x-w+2,y-7,4,2)
  }
  if(w>5)text(c,'₿',x,y-3,1,'#ae4763','center')
  else rect(c,white,x-1,y-5,2,10)
}
// Pocket CRT with a translucent lilac shell, plus-sign eyes and little boots.
function buddy(c,x,y,t,air,land,shield){
  c.save()
  c.translate(Math.round(x),Math.round(y))
  if(shield){
    c.beginPath();c.arc(0,-17,24,0,Math.PI*2)
    c.fillStyle='#ff9af530';c.fill()
    c.strokeStyle='#ffbaf9';c.lineWidth=2;c.stroke()
    sparkle(c,16,-35,4,white)
  }
  const stride=air?4:Math.round(4*Math.sin(18*t))
  for(const i of [-1,1]){
    const at=i*(8+stride)-4
    const lift=air&&i<0?-4:0
    rect(c,ink,at-2,lift-8,12,8)
    rect(c,pink,at,lift-7,8,4)
    rect(c,white,at,lift-4,9,2)
  }
  if(land>0)c.scale(1+land*.65,1-land)
  rect(c,ink,-18,-30,36,24)
  rect(c,ink,-15,-33,30,29)
  rect(c,'#9270e6',-16,-29,32,22)
  rect(c,lilac,-14,-31,28,23)
  rect(c,white,-13,-31,26,2)
  rect(c,aqua,-16,-28,3,18)
  rect(c,'#3b347c',-11,-27,26,17)
  rect(c,ink,-10,-26,24,15)
  for(const u of [-4,8]){
    rect(c,lime,u-3,-21,6,2)
    if(t%3.57>.13)rect(c,lime,u-1,-23,2,6)
  }
  rect(c,lime,-1,-16,6,2)
  rect(c,lime,-3,-17,2,2)
  rect(c,lime,5,-17,2,2)
  rect(c,'#524497',-9,-9,10,2)
  rect(c,lime,9,-9,3,2)
  sparkle(c,-13,-28,3,white)
  c.restore()
}

const recordKey='dplusplus.hop.best'
let best=0
export function hop(){
  try{best=Math.max(best,Number(localStorage.getItem(recordKey))||0)}catch{}
  let run,clock=0,ended=0,record=false
  function action(){
    if(run&&!run.state.over)return run.jump()
    if(run&&clock-ended<.38)return
    run=hopRun()
    run.jump()
  }
  function update(dt){
    clock+=dt
    if(!run)return
    const {state:s}=run
    const lost=s.over
    run.update(dt)
    if(s.over&&!lost){
      ended=clock
      record=s.score>best
      if(record){
        best=s.score
        try{localStorage.setItem(recordKey,String(best))}catch{}
      }
    }
  }
  function draw(c){
    const s=run?.state
    sky(c,s?s.distance:clock*38,clock)
    if(!s){
      platform(c,-10,340,floor)
      const title=c.createLinearGradient(0,28,0,96)
      title.addColorStop(0,white);title.addColorStop(.43,aqua);title.addColorStop(1,'#72abff')
      text(c,'HOP',160,36,9,ink,'center')
      text(c,'HOP',160,33,9,pink,'center')
      text(c,'HOP',160,29,9,title,'center')
      sparkle(c,83,30,7,white);sparkle(c,239,89,4,white)
      const u=clock%2.4
      const dy=u<.84?launch*u-gravity*u*u/2:0
      buddy(c,runner,floor-dy,clock,dy>1,0,false)
      for(let i=0;i<3;i++)item(c,134+i*32,149-(i===1?16:0),clock+i*.31,false)
      if(best){
        const label='BEST '+best
        text(c,label,160,108,2,ink,'center')
        text(c,label,160,106,2,white,'center')
      }
      rect(c,ink,32,197,256,28)
      text(c,'SPACE OR TAP TO JUMP',160,204,2,white,'center')
      return
    }
    const offset=s.distance
    for(const p of s.platforms)platform(c,p.x-offset,p.width,p.y)
    for(const a of s.spikes)spike(c,a.x-offset,a.y)
    for(const it of s.items)item(c,it.x-offset,it.y,clock+it.x*.009,it.heart)
    for(const p of s.particles){
      const size=p.life>.18?3:2
      rect(c,p.color,p.x,p.y,size,size)
    }
    if(!s.over){
      const ground=s.platforms.find(p=>p.x<offset+runner&&end(p)>offset+runner)
      if(ground)rect(c,'#13124c99',runner-13,ground.y-1,26,3)
      for(const point of s.trail){
        const x=point.x-offset-6
        if(x<7||x>runner-9)continue
        c.globalAlpha=(x-6)/54
        rect(c,pink,x,point.y-5,3,3)
        rect(c,gold,x,point.y-2,3,3)
        rect(c,aqua,x,point.y+1,3,3)
      }
      c.globalAlpha=1
      if(!s.grace||Math.floor(clock*12)%3)buddy(c,runner,s.y,s.time,!s.grounded,s.squash,s.shield)
      if(s.magnet>0)rect(c,gold,303-Math.ceil(s.magnet*12),34,Math.ceil(s.magnet*12),2)
      text(c,String(s.score).padStart(5,'0'),17,16,2,white)
      if(s.shield)heart(c,93,23)
      text(c,'₿ '+s.coins,303,16,2,gold,'right')
      if(s.distance>105&&s.distance<218&&s.coins<=3){
        text(c,'JUMP TWICE!',160,53,2,ink,'center')
        text(c,'JUMP TWICE!',160,51,2,white,'center')
      }
    }else if(clock-ended>.24){
      rect(c,'#110e3caf',0,0,320,240)
      text(c,'GAME OVER',160,46,5,ink,'center')
      text(c,'GAME OVER',160,42,5,pink,'center')
      text(c,String(s.score).padStart(5,'0'),160,98,4,white,'center')
      text(c,record?'NEW BEST!':'BEST '+best,160,142,2,gold,'center')
      text(c,'SPACE OR TAP TO RETRY',160,194,2,aqua,'center')
    }
  }
  return {update,draw,get state(){return run?.state},
    key(k,down){if(down&&[' ','Enter','ArrowUp','w'].includes(k))action()},
    pointer(x,y,phase){if(phase==='down')action()}}
}
