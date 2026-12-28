import * as T from 'three'
import {processor} from './processor.js'
import {memory} from './memory.js'

export const layout={
  pcb:{x:29, z:-28, width:238, depth:224, y:12},
  cpu:{x:-50,z:-30}, ram:{x:55,z:-39}
}
const holes=[[-84,-132],[0,-132],[141,-132],[-84,76],[141,76],[24,76],[141,-28]]
// The art is a solder-mask texture on a solid FR-4 slab. Positions below are
// board coordinates in mm, shared with the chip footprints and mounting holes.
function solderMask(ctx,width,height){
  const {pcb}=layout
  ctx.scale(width/pcb.width,height/pcb.depth)
  ctx.translate(pcb.width/2-pcb.x,pcb.depth/2-pcb.z)
  let seed=877
  const random=()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
  const mask=ctx.createLinearGradient(-90,80,98,-120)
  mask.addColorStop(0,'#272879');mask.addColorStop(.33,'#4644ad')
  mask.addColorStop(.61,'#5441ac');mask.addColorStop(.85,'#272986');mask.addColorStop(1,'#27488b')
  ctx.fillStyle=mask;ctx.fillRect(-90,-140,238,224)
  const dot=(x,z,r,c)=>{ctx.beginPath();ctx.arc(x,z,r,0,2*Math.PI);ctx.fillStyle=c;ctx.fill()}
  function via(x,z,r=.53){dot(x,z,r,'#e5b593');dot(x,z,r*.54,'#281e56')}
  function line(pts,c,w){
    ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath()
    for(let i=0;i<pts.length;i+=2)ctx.lineTo(pts[i],pts[i+1])
    ctx.stroke()
  }
  ctx.lineJoin='round'
  // Route the data buses as parallel 45 degree runs, with staggered fan-outs.
  for(let j=0;j<30;j++){
    let count=4+Math.floor(random()*15)
    let x=-85+random()*221,z=-136+random()*210
    let flip=random()>.5?-1:1,shift=4+Math.round(random()*18),a=5+random()*19,b=9+random()*41
    ctx.save()
    ctx.translate(x,z);ctx.rotate(Math.floor(random()*4)*Math.PI/2)
    for(let i=0;i<count;i++){
      const y=i*1.17, u=a+flip*i*.48
      const path=[-3,y,u,y,u+shift,y-shift*flip,b+u+shift,y-shift*flip]
      line(path,'#1d15564d',.93)
      line(path,['#728bec','#776edc','#748ddc','#ab80ce','#6d84d8'][j%5],.39)
      if(i%3===0)via(-3,y,.5)
      if(i%4===0)via(b+u+shift,y-shift*flip,.46)
    }
    ctx.restore()
  }
  for(const s of [-1,1]){
    for(let i=0;i<17;i++){
      const x=-50+(i-8)*2.54,z=-30+20.32*s
      const d=13+Math.abs(i-8)*.9
      line([x,z,x,z+s*d,x+(i-8),z+s*(d+Math.abs(i-8)),x+(i-8),z+s*(d+Math.abs(i-8)+3)],'#88abfd',.5)
      via(x+(i-8),z+s*(d+Math.abs(i-8)+3))
    }
    for(let j=0;j<72;j++){
      const x=55+(j-35.5)*1.27
      line([x,-39+6.5*s,x,-39+17*s,x+(j%9-4)*1.5,-39+23*s],'#81d5ed',.36)
      via(x,-39+6.5*s)
    }
  }
  for(let j=0;j<160;j++){
    const x=-85+random()*222,z=-133+random()*206
    via(x,z,.45)
    if(j%3===0)via(x+1.9,z,.45)
  }
  function dressing(x,z,w,h,ref){
    ctx.fillStyle='#1c124970';ctx.shadowColor='#21125e';ctx.shadowBlur=22
    ctx.fillRect(x,z,w,h);ctx.shadowBlur=0
    ctx.strokeStyle='#e6d6ff';ctx.lineWidth=.23;ctx.strokeRect(x-.6,z-.6,w+1.2,h+1.2)
    ctx.fillStyle='#f8ecff';ctx.font='bold 2.2px monospace';ctx.fillText(ref,x,z-1.8)
  }
  dressing(-77,-57,54,54,'U1  •  PGA168')
  dressing(-3,-51,116,10.8,'BANK 0')
  dressing(-3,-38,116,10.8,'BANK 1')
  dressing(-8,-99,27,27,'U4')
  dressing(56,-103,25,25,'U7 • VGA')
  dressing(-16,3,46,6,'J5  FDD')
  dressing(71,36,53,6,'J6  IDE')
  dressing(30,8,16,18,'U8')
  for(const [x,z] of holes){
    dot(x,z,4.6,'#fef5ff');dot(x,z,4.05,'#252369');dot(x,z,3.72,'#ffc56e')
  }
  ctx.strokeStyle='#c6d6ff';ctx.lineWidth=.37;ctx.strokeRect(-88,-138,234,220)
  ctx.fillStyle='#fff1ff';ctx.font='bold 2.25px monospace'
  ctx.fillText('5V    33 MHz    JP1   •   JP2   •   JP3',-75,13)
  ctx.fillText('72 PIN      FPM    •    5V',30,-21.6)
  ctx.fillText('1',-5,-31);ctx.fillText('72',114,-31)
  ctx.fillText('REV. 01',-49,-10)
  ctx.fillStyle='#ccff97';ctx.font='italic 900 11px Arial';ctx.fillText('D++',-60,-27)
  ctx.fillStyle='#f7ecff';ctx.font='bold 2.35px monospace';ctx.fillText('486  /  66',-57,-22)
  ctx.save()
  ctx.beginPath();for(let i=0;i<9;i++)ctx.rect(90,1+i*1.65,45,1.3)
  ctx.clip();ctx.font='italic 900 18px Arial';ctx.fillText('D++',91,15)
  ctx.restore()
  ctx.font='bold 2.6px monospace';ctx.fillText('SYSTEM BOARD   REV 1.0',92,20)
  for(const x of [-43,-2,48,99])for(const z of [65])for(let i=0;i<22;i++){
    ctx.fillStyle='#d5cbff';ctx.fillRect(x+i*1.35,z,random()>.65?.9:.33,3.1)
  }
}

export function board(parent,k) {
  const {mat,group,box,cyl,mesh,print,ic,gold,silver,pearl,chrome}=k
  const {pcb}=layout
  const root=group(parent,0,pcb.y,0,true)
  const map=k.painted(2048,1920,solderMask)
  const resin=new T.MeshStandardMaterial({map,metalness:.13,roughness:.52})
  const main=mesh(root,resin,new T.PlaneGeometry(pcb.width,pcb.depth),pcb.x,0,pcb.z)
  main.rotation.x=-Math.PI/2;main.castShadow=false
  box(root,mat(0x49308d,.26,.38),pcb.x,-1,pcb.z,pcb.width,1.93,pcb.depth,.5)
  box(root,mat(0xe3a968,.64),pcb.x,-1.16,pcb.z,pcb.width+.05,.2,pcb.depth+.04)
  const socket=group(root,layout.cpu.x,0,layout.cpu.z)
  const compute=processor(socket,k)
  const sticks=memory(group(root,layout.ram.x,0,layout.ram.z),k)
  const screws=group(root,0,0,0,true)
  for (const [x,z] of holes){
    cyl(root,gold,x,.08,z,3.5,.16)
    cyl(root,ic,x,.19,z,1.95,.14)
    cyl(screws,chrome,x,.72,z,2.88,1.25,12)
    for(const a of [0,1.57])box(screws,ic,x,1.35,z,3,.05,.58).rotation.y=a+.3
  }
  function chip(x,z,w,d,text,legs=12){
    box(root,ic,x,2.12,z,w,3.25,d,.46)
    cyl(root,mat(0x6c6990),x-w*.37,3.75,z+d*.36,Math.min(w/13,.74),.09)
    if(text)print(root,x,3.79,z,w*.86,d*.72,(c,W,H)=>{
      c.fillStyle='#efe8ff';c.font='bold '+W*.185+'px Arial';c.textAlign='center'
      c.fillText(text,W/2,H*.47,W*.96)
      c.font='bold '+W*.104+'px monospace';c.fillStyle='#bdb7ed';c.fillText('9340  PL',W/2,H*.77)
    })
    for(const s of [-1,1])for(let i=0;i<legs;i++){
      const p=(i+.5)/legs-.5
      box(root,silver,x+(w/2+.39)*s,.64,z+p*(d-.9),1.42,1.22,.53)
      if(w>17)box(root,silver,x+p*(w-.9),.64,z+(d/2+.39)*s,.53,1.22,1.42)
    }
  }
  chip(5,-85,27,27,'82C496',23);chip(68,-90,24,24,'VGA',20);chip(38,17,15,18,'I/O')
  chip(40,-86,14,20,'RTC')
  for(let i=0;i<4;i++){
    chip(-72+i*13,-86,8.3,26,'',12)
    chip(93+i*12,-92,8.3,26,'',12)
  }
  for(let i=0;i<3;i++)chip(51+i*11,12,7,20,'',9)
  const blue=mat(0x3944b9,.48,.27), purple=mat(0x982079,.5,.32),ruby=mat(0xff5683,.2)
  for(const [x,z,r,h] of [[-83,-57,3.3,12],[-83,-48,3.3,12],[-83,-39,3.3,12],[-83,-30,3.3,12],[-83,-21,3.3,12],[-83,-12,3.3,12],[-12,-60,3.1,12],[-12,-51,3,12],[-12,-42,3,12],[-12,-33,3,12],[121,-44,4.8,15],[133,-44,4.8,15],[129,-63,3.8,13],[36,-6,4,11],[24,-6,4,11],[-28,-119,4,15],[51,-117,4,15],[-72,31,4.5,9]]){
    cyl(root,ic,x,.55,z,r+.24,1.1)
    cyl(root,x>110?purple:blue,x,h/2,z,r,h,20)
    cyl(root,chrome,x,h-.3,z,r*.98,1.3)
    for(let j=0;j<3;j++)box(root,ic,x,h+.37,z,.18,.03,r*1.48).rotation.y=j*Math.PI/3
  }
  const tan=mat(0xe0a572,.44)
  for(let row=0;row<9;row++)for(let i=0;i<7;i++){
    const [x,z]=[[-72,-65],[-40,-65],[-66,6],[-13,-22],[2,-60],[39,-60],[78,-60],[93,28],[-74,21]][row]
    const X=x+i*2.75
    box(root,silver,X,.49,z,1.45,.94,3.75)
    box(root,row%3===0?ic:tan,X,.73,z,1.52,1.2,2.2,.13)
  }
  // 34-conductor floppy, 40-conductor IDE, and the split AT supply connector.
  function header(x,z,pairs){
    box(root,ic,x,1.62,z,pairs*2.54+1,3.24,6,.39)
    for(let j=0;j<pairs;j++)for(const s of [-1,1]){
      box(root,gold,x+2.54*(j-(pairs-1)/2),4.7,z+s*1.27,.63,7.5,.63)
    }
  }
  header(7,6,17);header(98,39,20)
  for(const x of [-72,-48]){
    box(root,pearl,x,4,-115,23.5,8,8,.4)
    for(let j=0;j<6;j++)box(root,silver,x-10+j*4,9,-115,.85,6,1.2)
  }
  for(let j=0;j<4;j++)box(root,j%2?ruby:gold,-52+j*5,4,21,3.8,8,6,.52)
  // Quartz clock can, backup cell and spring.
  box(root,chrome,-61,4.3,44,22,8,11,1)
  cyl(root,ic,113,3,-11,11.6,6,32)
  cyl(root,silver,113,6,-11,10,2,32)
  cyl(root,chrome,113,7.05,-11,9.2,.32,32)
  for(const a of [0,Math.PI/2])box(root,ic,113,7.24,-11,5,.08,.5).rotation.y=a
  box(root,silver,104,7.6,-11,7,.55,2)
  // 15-pin D-sub and DINs facing out the back.
  for(const [x,w] of [[-64,15],[-44,15],[48,33],[100,46]]){
    box(root,chrome,x,8.3,-132,w,16,21,1.25)
    if(w<20){
      cyl(root,ic,x,8.3,-143,6.4,5,20).rotation.x=1.57
    }else{
      box(root,blue,x,8.3,-143,w-9,11.3,6,.6)
      for(const s of [-1,1])cyl(root,silver,x+s*(w/2-2.3),8.3,-143,2,7,6).rotation.x=1.57
    }
  }
  // Bake soft contact under the fixed footprints onto the same silk layer.
  const ctx=map.image.getContext('2d')
  ctx.save()
  ctx.fillStyle='#14083188'
  ctx.filter='blur(11px)'
  for(const [x,z,w,h] of [[-50,-30,56,56],[55,-39,118,25],[5,-85,28,28],[68,-90,26,26],[40,-86,15,21],[38,17,16,19],[7,6,45,7],[98,39,53,7],[113,-11,22,22]]){
    ctx.fillRect(x-w/2+1,z-h/2,w,h)
  }
  for(let i=0;i<4;i++){
    ctx.fillRect(-76+i*13,-99,10,27);ctx.fillRect(89+i*12,-105,10,27)
  }
  for(let i=0;i<6;i++)ctx.fillRect(-86,-60+i*9,8,8)
  ctx.restore()
  return {root,...compute,sticks,screws}
}
