import * as THREE from 'three'
import {enamel,heartPath,glintPath} from './heart.js'

// Dimensions in mm. One shared pin field drives the gold leads and their openings.
const pitch = 2.54
const leads = []
for (let row = -8; row <= 8; row++) {
  for (let col = -8; col <= 8; col++) {
    if (Math.max(Math.abs(col), Math.abs(row)) > 5) leads.push([col*pitch, row*pitch])
  }
}

function subassembly(parent, name, x, y, z) {
  const group = new THREE.Group()
  group.name = name
  group.userData.moves = true
  group.position.set(x, y, z)
  parent.add(group)
  return group
}

// Duplicate the small lathed leads into one indexed geometry. Shoulders
// broaden into the ceramic, while the tip of each lead is chamfered.
function pinField(parent, material) {
  const profile = [[0,-5.05],[.18,-5.05],[.28,-4.89],[.28,-2.40],
                   [.48,-2.26],[.59,-2.22],[.59,-1.99]]
  const pin = new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)), 8)
  const geometry = new THREE.BufferGeometry()
  const offsets = pin.attributes.position.count
  for (const key of ['position','normal','uv']) {
    const attr = pin.attributes[key]
    const data = new Float32Array(attr.array.length * leads.length)
    leads.forEach(([x,z],index) => {
      const base = index * attr.array.length
      data.set(attr.array, base)
      if (key === 'position') {
        for (let i = base; i < base+attr.array.length; i += 3) {
          data[i] += x
          data[i+2] += z
        }
      }
    })
    geometry.setAttribute(key,new THREE.BufferAttribute(data,attr.itemSize))
  }
  const indices = new Uint16Array(pin.index.count * leads.length)
  for (let i=0; i<indices.length; i++) {
    indices[i] = pin.index.array[i%pin.index.count] + offsets*Math.floor(i/pin.index.count)
  }
  geometry.setIndex(new THREE.BufferAttribute(indices,1))
  const pins = new THREE.Mesh(geometry,material)
  pins.name = 'PGA-168'
  // Keep the indexed grid separate so it can retire inside the socket.
  pins.userData.moves=true
  pins.castShadow=pins.receiveShadow=true
  parent.add(pins)
  pin.dispose()
  return pins
}

function silk(ctx,w,h) {
  ctx.save()
  ctx.scale(w/400,h/400)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#fff1ca'
  ctx.font = '900 121px Arial'
  ctx.fillText('486',30,208,203)
  ctx.fillStyle = '#aaffee'
  ctx.font = 'bold italic 53px Arial'
  ctx.fillText('DX2',241,205,123)
  ctx.fillRect(34,231,329,4)
  ctx.fillStyle = '#fff5e4'
  ctx.font = 'bold 41px Arial'
  ctx.fillText('66 MHz',36,287)
  ctx.font = 'bold 16px Consolas, monospace'
  ctx.fillStyle = '#dfcaff'
  ctx.fillText('A80486DX2-66',37,324)
  // Stripe the maker's mark like the wordmark on the screen.
  ctx.save()
  ctx.beginPath()
  for(let y=30;y<96;y+=8) ctx.rect(27,y,120,6.25)
  ctx.clip()
  ctx.font='900 italic 60px Arial'
  ctx.fillStyle='#96ff68'
  ctx.fillText('D++',32,82,107)
  ctx.restore()
  ctx.fillStyle='#ff98cb'
  ;['0110110','1111111','1111111','0111110','0011100','0001000'].forEach((row,r)=>{
    for(let i=0;i<row.length;i++) if(row[i]==='1')ctx.fillRect(308+8*i,267+8*r,8,8)
  })
  ctx.fillStyle = '#ffde7a'
  ctx.beginPath()
  ctx.moveTo(16,384)
  ctx.lineTo(16,356)
  ctx.lineTo(44,384)
  ctx.fill()
  ctx.restore()
}

function packageBody(cpu, kit) {
  // Clipped index corner at X− Z+, outer dimension 44.45 including bevel.
  const q = 22.225-.28
  const outline = new THREE.Shape()
  outline.moveTo(-q+1.95,-q)
  outline.lineTo(q,-q)
  outline.lineTo(q,q)
  outline.lineTo(-q,q)
  outline.lineTo(-q,-q+1.95)
  outline.closePath()
  const ceramic = new THREE.ExtrudeGeometry(outline,{
    depth:3.44,bevelThickness:.28,bevelSize:.28,bevelSegments:2
  })
  ceramic.rotateX(-Math.PI/2)
  ceramic.translate(0,-1.72,0)
  const die = new THREE.Mesh(ceramic,kit.mat('#533a95',.16,.295))
  cpu.add(die)
  kit.print(cpu,0,2.035,0,43.4,43.4,silk)

  // Gold cavity lid and stepped seal are on the pin side of a DX2.
  kit.box(cpu,kit.mat('#291852',.38,.33),0,-2.09,0,26.6,.21,26.6,.10)
  kit.box(cpu,kit.gold,0,-2.26,0,25.8,.32,25.8,.15)
  kit.box(cpu,kit.mat('#b76a26',.75,.27),0,-2.42,0,24.6,.12,24.6,.059)
  kit.box(cpu,kit.gold,0,-2.63,0,23.9,.44,23.9,.21)
  kit.box(cpu,kit.mat('#ffd07a',.79,.27),0,-2.88,0,21.6,.10,21.6,.045)
  // A single pink enamel stamp on the gold cavity cover with a white glint.
  const heart=kit.print(cpu,0,-2.95,0,14,14,(c,w,h)=>{
    c.scale(w/20,h/20)
    c.fillStyle=enamel
    c.fill(new Path2D(heartPath))
    c.fillStyle='white';c.fill(new Path2D(glintPath))
  },'bottom')
  return {heart,pins:pinField(cpu,kit.gold)}
}

function receptacles(ctx,w,h) {
  ctx.save()
  ctx.scale(w/49,h/49)
  ctx.translate(24.5,24.5)
  for(const [x,z] of leads) {
    // A bevel, a recessed shadow, and a spring contact. No holes under the lid.
    for(const [y,r,c] of [[.10,.98,'#fffce7'],[-.06,.92,'#b7a8d1'],[0,.72,'#362358'],[.23,.38,'#edac49']]){
      ctx.beginPath()
      ctx.arc(x,z+y,r,0,2*Math.PI)
      ctx.fillStyle=c
      ctx.fill()
    }
  }
  ctx.restore()
}

function socket(parent,kit) {
  const {box,cyl,silver}=kit
  const ivory=kit.mat('#fff0da',.07,.39)
  const moulding=kit.mat('#beb8e3',.18,.38)
  const shadow=kit.mat('#615193',.35,.45)
  const brass=kit.mat('#d68c4c',.73,.26)
  // Four-sided mouldings leave an open centre beneath the ceramic package.
  function ring(p,m,y,h,outer,inner,r) {
    const a=(outer+inner)/4,b=(outer-inner)/2
    for(const s of [-1,1]) {
      box(p,m,0,y,s*a,outer,h,b,r)
      box(p,m,s*a,y,0,b,h,inner+.01,r)
    }
  }
  ring(parent,moulding,1.68,3.36,52,26,.4)
  ring(parent,shadow,3.69,.68,50.4,26,.10)
  const cam=subassembly(parent,'Sliding contact carriage',0,4.52,0)
  ring(cam,ivory,0,1.02,51.4,26.4,.15)
  for(const side of [-1,1]) {
    for(let i=-2;i<=2;i++) box(cam,brass,side*25.72,0,i*7,.15,.7,3.5,.06)
    box(cam,shadow,side*15,0,25.74,10,.6,.18,.04)
  }
  ring(parent,ivory,6.35,2.5,50,26.7,.3)
  kit.print(parent,0,7.64,0,49,49,receptacles)
  for (const side of [-1,1]) {
    box(parent,moulding,side*25.38,5.29,-1.3,1.45,3.4,12,.38)
    box(parent,ivory,side*26.2,5.12,-1.3,1.32,1.59,8,.28)
    box(parent,ivory,side*22.84,2,25.94,4.8,3.4,1.6,.3)
    for(const z of [-20,20])box(parent,ivory,side*22.10,7.58,z,.7,.24,4,.1)
  }
  kit.print(parent,-21.7,7.67,23.49,3,1.9,(ctx,w,h)=>{
    ctx.fillStyle='#674c9f'
    ctx.beginPath()
    ctx.moveTo(0,h)
    ctx.lineTo(w, h)
    ctx.lineTo(w/2,0)
    ctx.fill()
  })
  // Steel lever, with a bearing and eccentric that moves the contact carriage.
  const hinge=subassembly(parent,'ZIF lever',29.4,5.5,-22)
  box(parent,moulding,0,4,-25.8,52,7.9,4,.62)
  for(const x of [-20,-8,8,20]) box(parent,ivory,x,6.3,-25.8,7,3.9,4.1,.44)
  box(parent,ivory,25.45,4.16,-22,4.3,8.3,9,.6)
  const axle=cyl(hinge,silver,-2.5,0,0,1.42,7.65)
  axle.rotation.z=Math.PI/2
  const hub=cyl(hinge,brass,.08,0,0,2.13,3.22)
  hub.rotation.z=Math.PI/2
  const rod=cyl(hinge,silver,0,0,19.6,1.03,39.2)
  rod.rotation.x=Math.PI/2
  box(hinge,silver,.64,0,40.22,3.42,2.05,4.5,.88)
  const grip=kit.mat('#fa75aa',.42,.23)
  box(hinge,grip,1.25,0,44.5,3.5,3.4,9.4,1)
  for(let j=0;j<4;j++)box(hinge,kit.pink,1.25,0,42.5+j*1.44,3.64,3.6,.53,.24)
  box(parent,ivory,26.5,3.8,13,2.9,7.2,4.8,.55)
  box(parent,ivory,27.08,7.78,13,2.96,1.25,4.8,.53)
  return t=>{
    const a=Math.max(0,Math.min(t,1))
    hinge.rotation.x=(a-1)*Math.PI/2
    // Small outward flex to clear the retaining lip as the lever closes.
    hinge.position.x=29.4+.46*THREE.MathUtils.smoothstep(a,.86,.926)
                         *(1-THREE.MathUtils.smoothstep(a,.978,1))
    cam.position.z=-.55+.55*Math.sin(a*Math.PI/2)
  }
}

function heatsink(cooler,kit) {
  const aluminum=kit.mat('#9496ee',.67,.265)
  const bevel=kit.mat('#d3eeff',.73,.195)
  const channels=kit.mat('#6659b2',.59,.46)
  // Bonded thermal pad. Air channels run along the case's Z axis.
  kit.box(cooler,kit.mat('#b6a9ca',.16,.55),0,.20,0,38,.4,38,.14)
  kit.box(cooler,aluminum,0,1.55,0,42,2.3,42,.55)
  kit.box(cooler,channels,0,2.7,0,40.75,.05,40.75,0)
  for(let i=-6;i<=6;i++) {
    const x=i*3.25
    kit.box(cooler,aluminum,x,8.6,0,1.32,12.15,41.3,.29)
    kit.box(cooler,bevel,x,14.67,0,.99,.1,40.88,.04)
  }
}

export function processor(parent,kit) {
  const cpu=subassembly(parent,'486DX2 · 66 MHz',0,9.7,0)
  const cooler=subassembly(parent,'Bonded finned heat sink',0,11.7,0)
  const {heart,pins}=packageBody(cpu,kit)
  const lock=socket(parent,kit)
  heatsink(cooler,kit)
  lock(0)
  return {cpu,cooler,lock,heart,pins}
}
