import * as THREE from 'three'

// 5 V fast-page SIMMs, 4M × 32 bits apiece. Dimensions in mm, taken from
// Micron MT8D432G, drawing p. 22. The carrier moves along the insertion path,
// then the PCB rotates about the contact edge, independent of the latch.
const width = 108, height = 25.4, gauge = 1.27
const hole = 50.82, holeY = 10.16, seat = 3
const chips = [-40.7,-29.6,-18.5,-7.4,7.4,18.5,29.6,40.7]
const sides = [-1,1]
const contacts = sides.flatMap(s => Array.from({length:36}, (_,i) => s*(3.175+i*1.27)))
const group = (parent,x,y,z,moves=false) => {
  const g = new THREE.Group()
  g.position.set(x,y,z)
  g.userData.moves = moves
  parent.add(g)
  return g
}

function laminate() {
  // Keyway between contacts 36 and 37. Shortened corner by pin 1.
  const e=width/2, s=new THREE.Shape()
  s.moveTo(-e,6.35)
  s.lineTo(-e+2.03,6.35)
  s.lineTo(-e+2.03,.4)
  s.lineTo(-e+2.43,0)
  s.lineTo(-1.65,0)
  s.lineTo(-1.65,4.1)
  s.absarc(0,4.1,1.65,Math.PI,0,true)
  s.lineTo(1.65,0)
  s.lineTo(e-.4,0)
  s.lineTo(e,.4)
  s.lineTo(e,height-.6)
  s.lineTo(e-.6,height)
  s.lineTo(-e+.6,height)
  s.lineTo(-e,height-.6)
  s.closePath()
  for (const sign of sides) {
    const cut=new THREE.Path()
    cut.absarc(sign*hole,holeY,1.69,0,Math.PI*2,true)
    s.holes.push(cut)
  }
  return new THREE.ExtrudeGeometry(s,{
    depth:gauge-.12, bevelSize:.06, bevelThickness:.06, bevelSegments:1, curveSegments:7
  }).translate(0,0,-(gauge-.12)/2)
}

// Stamp the little rectangular parts in batches. One draw for all contacts,
// no per-pin animation objects, and standard position/normal/uv attributes.
function stamp(root, material, boxes) {
  const cube = new THREE.BoxGeometry().toNonIndexed()
  const g = new THREE.BufferGeometry()
  const {position,normal,uv}=cube.attributes
  const data = new Float32Array(position.array.length*boxes.length)
  const normals = new Float32Array(data.length)
  const uvs = new Float32Array(uv.array.length*boxes.length)
  boxes.forEach(([x,y,z,w,h,d],i)=>{
    const base=i*position.array.length
    for(let j=0;j<position.array.length;j+=3) {
      data[base+j]=x+w*position.array[j]
      data[base+j+1]=y+h*position.array[j+1]
      data[base+j+2]=z+d*position.array[j+2]
    }
    normals.set(normal.array,base)
    uvs.set(uv.array,i*uv.array.length)
  })
  g.setAttribute('position',new THREE.BufferAttribute(data,3))
  g.setAttribute('normal',new THREE.BufferAttribute(normals,3))
  g.setAttribute('uv',new THREE.BufferAttribute(uvs,2))
  const mesh=new THREE.Mesh(g,material)
  mesh.castShadow=mesh.receiveShadow=true
  root.add(mesh)
  cube.dispose()
}

// Coordinates on the silkscreen are in mm, from the bottom of the module.
function routing(back) {
  return (ctx,W,H)=>{
    ctx.save()
    ctx.scale(W/width,H/height)
    ctx.translate(width/2,height)
    ctx.scale(1,-1)
    const trace=(points,color,weight)=>{
      ctx.beginPath()
      points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
      ctx.lineWidth=weight
      ctx.strokeStyle=color
      ctx.stroke()
    }
    const ring=(x,y,r,w,c)=>{
      ctx.beginPath()
      ctx.arc(x,y,r,0,2*Math.PI)
      ctx.lineWidth=w
      ctx.strokeStyle=c
      ctx.stroke()
    }
    // Fan out each bank from its edge connector. Leave the keyway clear.
    for (const s of sides) {
      for(let i=0;i<36;i++){
        const x=s*(3.175+1.27*i), dx=-s*(i%9-4)*.17, y=4.56+.16*(i%5)
        const end=back ? 8.4+(i%9)*1.38 : 6.35+(i%3)*.4
        trace([[x,4.15],[x,y],[x+dx,y+Math.abs(dx)],[x+dx,end]],
          i%3===0?'#9bfbe6':'#09978d',.19)
        if(back || i%3===0)ring(x+dx,end,.19,.16,'#fcd788')
      }
      ring(s*hole,holeY,1.99,.27,'#fff4be')
      trace([[s*48,23.3],[s*50,23.3],[s*52,21.3],[s*52,15],[s*50,13]],'#61f0dd',.26)
      for(let i=0;i<3;i++)ring(s*(47.9+i*1.15),19.1,.3,.19,'#d1fff5')
    }
    if(back){
      for(let i=0;i<6;i++)trace([[-47.6,20.7+i*.51],[-43,20.7+i*.51],[-40,17.7+i*.51],
        [40,17.7+i*.51],[43,20.7+i*.51],[47.6,20.7+i*.51]],'#94f8d4',.22)
    }
    const text=(label,x,y,size)=>{
      ctx.font='bold '+size+'px monospace'
      ctx.fillStyle='#f5fff8'
      ctx.textAlign='center'
      ctx.textBaseline='middle'
      ctx.save()
      ctx.translate(x,y)
      ctx.scale(1,-1)
      ctx.fillText(label,0,0)
      ctx.restore()
    }
    text('16 MB',-49.1,24,1.5)
    text('FPM',49.7,24,1.5)
    if(!back) {
      text('D++',0,23.65,2.7)
      text('1',-49.5,3,1.9)
      text('72',50.2,3,1.9)
      chips.forEach((x,i)=>text('U'+(i+1),x-3,24,1.16))
      trace([[-1.72,7.5],[-1.72,17.6],[0,19.32],[1.72,17.6],[1.72,7.5]],'#adeee5',.2)
      for(const y of [9,11.3,13.6,15.9])ring(0,y,.41,.22,'#ffe39b')
    } else {
      text('D++    4M × 32    60 ns',0,22.5,1.45)
    }
    ctx.restore()
  }
}

function packages(ctx,W,H) {
  ctx.save()
  ctx.scale(W/width,H/height)
  for (const x of chips) {
    ctx.save()
    ctx.translate(width/2+x,height-14.8)
    ctx.fillStyle='#a1a5d3'
    ctx.beginPath()
    ctx.arc(-2.91,-6.68,.49,0,Math.PI*2)
    ctx.fill()
    ctx.rotate(-Math.PI/2)
    ctx.textAlign='center'
    ctx.font='bold 1.75px monospace'
    ctx.fillStyle='#dedafc'
    ctx.fillText('4M × 4',0,-.4)
    ctx.font='1.25px monospace'
    ctx.fillStyle='#a5bcdf'
    ctx.fillText('5V   -60',0,1.5)
    ctx.restore()
  }
  ctx.restore()
}

function moduleCard(root, kit, m, board) {
  const {box,print,gold,silver}=kit
  kit.mesh(root,m.pcb,board)
  stamp(root,gold,contacts.flatMap(x=>sides.map(s=>[x,2.39,s*.68,1.02,4.36,.095])))
  print(root,0,height/2,.657,width,height,routing(false),'front')
  const rear=group(root,0,0,0)
  rear.rotation.y=Math.PI
  print(rear,0,height/2,.657,width,height,routing(true),'front')
  const leads=[]
  for (const x of chips) {
    // 300-mil SOJs. Each J lead folds back under the moulded package.
    box(root,m.dram,x,14.8,2.17,8.07,16.25,2.48,.35)
    for(const s of sides)for(let i=-6;i<=6;i++) {
      if(!i)continue
      const y=14.8+i*1.27
      leads.push([x+s*4.39,y,1.58,.51,.43,1.65],
        [x+s*4.14,y,2.31,.77,.43,.3],[x+s*4.11,y,.8,.8,.49,.33])
    }
    // A bypass capacitor at each package.
    box(root,m.cap,x,24,.99,2.04,.92,.64)
    for(const s of sides)leads.push([x+.94*s,24,1,.45,.96,.7])
  }
  stamp(root,silver,leads)
  print(root,0,height/2,3.43,width,height,packages,'front')
}

function socket(root,kit,m) {
  const {box,silver,indigo,pearl,gold,pink}=kit
  box(root,m.shell,0,1.47,0,112,2.94,7.8,.31)
  box(root,indigo,0,2.96,.72,108.4,.08,3.56)
  box(root,m.shell,0,4.78,-2.36,111,4,3.04,.22)
  box(root,m.shell,0,4.63,3.48,111,3.7,1.9,.2)
  box(root,pearl,0,4.73,0,2.37,3.8,3.72,.17)
  box(root,pearl,-52.97,4.73,0,1.68,3.8,3.85,.17)
  // Spring contacts fan against the angled leading edge; 72 staggered
  // solder tails come out below, one tail per electrically common pair.
  stamp(root,gold,contacts.flatMap(x=>[[x,5.06,-1.4,.59,3.66,1.34],
    [x,5.08,2.72,.59,2.79,.67]]))
  stamp(root,silver,contacts.map((x,i)=>[x,.28,i%2?4:-4,.62,.55,1.56]))
  const latches=[]
  for(const sign of sides) {
    box(root,m.shell,sign*51.11,8.89,-2.61,6.1,13.28,3.39,.47)
    box(root,pearl,sign*54.74,2.7,0,3.91,5.4,9,.4)
    // Round locator studs enter the two 3.38 mm holes as the board swings upright.
    const stud=group(root,sign*hole,seat+holeY,0)
    stud.rotation.x=Math.PI/2
    kit.cyl(stud,pearl,0,.07,0,1.2,2.73,12)
    kit.cyl(stud,gold,0,1.47,0,.69,.1,12)
    const arm=group(root,54.5*sign,3.3,0,true)
    box(arm,silver,.13*sign,5.91,0,.52,12.6,3,.13)
    box(arm,silver,-.6*sign,10.76,1.21,2.13,2.11,.76,.15)
    box(arm,pink,.2*sign,12.46,0,1.56,1.68,3.46,.29)
    box(arm,pearl,.2*sign,13.3,0,.52,.12,2.56)
    latches.push({sign,arm})
  }
  return (closed=1)=>{
    for(const {sign,arm} of latches)arm.rotation.z=-sign*.125*(1-closed)
  }
}

export function memory(parent,kit) {
  const m={
    pcb:kit.mat(0x13b6a4,.25,.28),
    dram:kit.mat(0x252347,.19,.33),
    cap:kit.mat(0xffb790,.19,.38),
    shell:kit.mat(0xc2bafa,.13,.29)
  }
  const board=laminate()
  return [-6.5,6.5].map(z=>{
    const clip=socket(group(parent,0,0,z),kit,m)
    const carrier=group(parent,0,0,0,true)
    const pivot=group(carrier,0,seat,z,true)
    moduleCard(pivot,kit,m,board)
    return {carrier,pivot,clip}
  })
}
