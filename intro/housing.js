import {layout} from './board.js'

// Functional assemblies. The outer panels are defined in crystal.js.
export function housing(parent,k){
  const {group,mat,box,cyl,wire,mesh,acrylic,frost,foil,chrome,ic,indigo,silver,gold}=k
  const moving=()=>group(parent,0,0,0,true)
  const tray=moving(),psu=moving(),drive=moving(),hdd=moving(),harness=moving()
  const lid=mat(0xa3acdc,.72,.24)
  box(tray,foil,0,3,0,318,6,298,3)
  box(tray,silver,0,6,0,300,1,291,.45)
  for(const x of [-148,148])for(const z of [-134,134]){
    cyl(tray,ic,x,-1,z,7,2)
    cyl(tray,chrome,x,6,z,4,8)
  }
  for(const [x,z] of [[-84,-132],[0,-132],[141,-132],[-84,76],[141,76],[24,76],[141,-28]]){
    cyl(tray,gold,x,8.2,z,3,3.6,6)
  }
  // Power supply with a rear exhaust fan and a grille of bored cooling slots.
  box(psu,lid,-122,35,-72,60,56,146,2.5)
  box(psu,silver,-122,63,-72,57,2,142,1)
  for(let j=0;j<12;j++)box(psu,ic,-122,64.1,-128+j*4.5,42,.4,1.9)
  for(const x of [-145,-99])for(const z of [-137,-6])cyl(psu,chrome,x,64.4,z,1.85,1,8)
  cyl(psu,ic,-122,35,-145,24,2,32).rotation.x=Math.PI/2
  for(let j=-4;j<=4;j++)box(psu,chrome,-122,35+j*5,-146,45,1,1)
  k.print(psu,-122,64.14,-38,44,38,(c,w,h)=>{
    c.fillStyle='#eeeaff';c.fillRect(0,0,w,h);c.fillStyle='#211965'
    c.font='bold '+w*.16+'px Arial';c.fillText('D++',w*.08,h*.25)
    c.fillRect(w*.08,h*.31,w*.84,h*.02);c.font='bold '+w*.092+'px monospace'
    c.fillText('AT    145W',w*.08,h*.52);c.fillText('+5V   +12V',w*.08,h*.66)
    for(let j=0;j<24;j++)c.fillRect(w*(.08+j*.028),h*.74,(j%3+1)*3,h*.15)
  })
  // A 3½-inch unit with a 5¼-inch bay adapter. The front slot, LED and
  // switch align to the three corresponding features in the final artwork.
  for(const x of [-112,21])box(tray,chrome,x,19.5,116,3,26,56,.5)
  box(drive,silver,-45,35,82,140,5,138,1)
  box(drive,lid,-45,49,82,102,27,137,1)
  box(drive,chrome,-45,62,82,99,1,132,.4)
  box(drive,silver,-45,62.8,68,89,1.4,97,.6)
  for(const x of [-86,-4])for(const z of [27,112])cyl(drive,ic,x,63.6,z,1.32,.36,12)
  for(let j=0;j<5;j++)box(drive,ic,-45,63.59,32+j*3,58,.1,1.2)
  // A shielded hard disk. Never expose bare moving platters.
  box(hdd,ic,88,40,79,101,21,132,1)
  box(hdd,lid,88,51,79,101,3,132,.8)
  cyl(hdd,silver,88,53,62,44,2.4,44)
  cyl(hdd,chrome,88,54.4,62,11,.6,32)
  for(const x of [43,133]){
    for(const z of [21,79,135])cyl(hdd,ic,x,53,z,1.6,2,8)
    for(const z of [92,135])cyl(tray,chrome,x,18,z,2.7,23)
  }
  k.print(hdd,88,54.87,80,62,53,(c,w,h)=>{
    c.fillStyle='#fffcff';c.fillRect(0,0,w,h)
    c.fillStyle='#323195';c.font='italic bold '+w*.175+'px Arial';c.fillText('D++',w*.08,h*.27)
    c.font='bold '+w*.087+'px monospace';c.fillText('IDE  •  540 MB',w*.08,h*.49)
    for(let i=0;i<43;i++) c.fillRect(w*(.08+i*.019),h*.62,(1+i%4)*3,h*.25)
  })
  // Traced paths connect the supply and drive headers after the bays slide home.
  for(const x of [-72,-48]){
    box(harness,k.pearl,x,10+layout.pcb.y,-115,23,12,8,.7)
    for(let j=0;j<6;j++){
      const u=x+(j-2.5)*3.6
      wire(harness,[ic,ic,k.pink,k.gold,k.pink,indigo][j],1.33,
        [[u,27,-115],[u,39,-114],[u-6,47,-111],[-89,45,-86+(x+50)*.6+j*3],[-93,39,-78+(x+50)*.6+j*3]],16)
    }
  }
  // Low-profile keyed IDC headers and a pink pin-one tracer on each ribbon.
  function ribbon(x,z,endX,pairs,pts){
    box(harness,ic,x,20,z,pairs*2.54,7,5)
    box(harness,ic,endX,44,12,pairs*2.54,6,6)
    const count=pairs*2
    for(let i=0;i<count;i++){
      const dx=(i-(count-1)/2)*1.27
      wire(harness,i===0?k.pink:k.ceramic,.66,
        [[x,22,z],...pts,[endX,44,10]].map(([a,b,c])=>[a+dx,b,c]),18)
    }
  }
  ribbon(7,6,-45,17,[[7,27,2],[-6,32,-6],[-42,43,-7],[-45,44,2]])
  ribbon(98,39,88,20,[[98,25,36],[98,26,17],[98,31,3],[88,43,4]])
  // Separate four-wire power looms for the two drives, tucked in the clear
  // space across the front edge of the cooler and behind the drive bay.
  function powerLead(endX,y,pitch,waypoints){
    box(harness,k.pearl,endX,y,9,4*pitch+2,7.5,9,.8)
    for(let i=0;i<4;i++){
      const dx=i-1.5
      const route=waypoints.map(([x,h,z])=>[x,h,z+dx*2])
      wire(harness,[k.gold,ic,ic,k.pink][i],.89,[...route,[endX+dx*pitch,y,1],[endX+dx*pitch,y,8]],22)
    }
  }
  powerLead(-83,49,2.54,[[-107,42,-2],[-104,46,6],[-94,50,2],[-87,49,-3]])
  powerLead(49,42,5.08,[[-116,32,-2],[-114,36,8],[-93,44,10],[-66,52,1],[-3,56,1],[33,50,-8]])
  return {tray,psu,drive,hdd,harness}
}
