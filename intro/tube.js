import * as T from 'three'

// Each section is [z, half width, half height, corner radius]. The four
// broad faces of the envelope roll into a round neck behind the yoke.
function envelope(sections) {
  const xyz=[],uv=[],index=[],corners=9,ring=corners*4
  for (const [j,[z,w,h,r]] of sections.entries()) {
    for (let n=0;n<ring;n++) {
      const q=Math.floor(n/corners)
      const a=(q+n%corners/(corners-1))*Math.PI/2
      xyz.push((q===0||q===3?w-r:r-w)+r*Math.cos(a),
        (q<2?h-r:r-h)+r*Math.sin(a),z)
      uv.push(n/ring,j/(sections.length-1))
      if(j){
        const u=ring*(j-1)+n,v=ring*(j-1)+(n+1)%ring
        index.push(u,v,u+ring,v,v+ring,u+ring)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// Unboxed 4:3 CRT. Origin and axes match the desktop case in housing.js.
// All parts are rigidly attached. The front glass itself belongs to the lens.
export function tube(parent,k) {
  const {box,wire,cyl,mesh,mat,ic,chrome,silver,indigo,gold,pearl,ceramic}=k
  const glass=mat(0x454079,.64,.16),copper=mat(0xee8147,.78,.21)
  const board=mat(0x176678,.26,.31),berry=mat(0xc93478,.31,.19)
  const cyan=mat(0x26c9d5,.55,.19)
  const layer=(m,rings)=>mesh(parent,m,envelope(rings),0,190,0)
  function barrel(m,z,r,len,x=0,y=190) {
    const c=cyl(parent,m,x,y,z,r,len,r>12?32:12)
    c.rotation.x=Math.PI/2
    return c
  }

  // Glass shoulder, bonded rim, and stainless anti-implosion band.
  layer(glass,[
    [-67,14.2,14.2,14],[-53,15,15,14.9],[-44,18,18,17.9],
    [-30,26,25,24.9],[-6,42,36,35],[28,65,52,43],
    [62,91,69,41],[85,110,80,30],[97,119,85,21],
    [104,122.5,88.5,17],[113,124,90.5,15],[123,124.5,91,14],
    [128,123,90,14],[129.7,120,87,13]
  ])
  box(parent,ic,0,190,127,241,175,5,2)
  layer(ic,[[104,122,88,17],[105,124.4,90,16],[121,125.8,92,14],[122,124,90.5,14]])
  layer(silver,[[106,124,90,16],[107,125.5,91.4,16],[117,126.5,92.6,15],[118,125.7,91.8,15]])
  layer(chrome,[[112,126.1,92,16],[113,126.5,92.4,16],[114,126.4,92.3,16]])
  for(const s of [-1,1]){
    for(const y of [109,271]){
      box(parent,silver,s*127,y,111,27,16,4,1.3)
      barrel(ic,114,5,2,s*134,y)
      barrel(chrome,115.6,3.6,1.7,s*134,y)
      box(parent,ic,s*134,y,116.6,4,1,.4).rotation.z=.6*s
    }
  }

  // Flaring ferrite core with four winding packs. Each return turn runs
  // along the conical bobbin, loops over its lip and tucks back underneath.
  barrel(glass,-92,14,62)
  const ferrite=new T.CylinderGeometry(20,42,47,36)
  ferrite.rotateX(-Math.PI/2)
  mesh(parent,ic,ferrite,0,190,-39)
  barrel(ceramic,-15,46.5,4)
  barrel(indigo,-12.45,45,1.2)
  barrel(ceramic,-64,24.5,4)
  for (let pack=0;pack<4;pack++) {
    for(let j=0;j<9;j++){
      const a=(pack+.5)*Math.PI/2+(j-4)*.131
      const pos=(r,z)=>[r*Math.cos(a),190+r*Math.sin(a),z]
      wire(parent,copper,1.38,[
        pos(17,-61),pos(20,-61),pos(24,-58),pos(41,-23),
        pos(41,-18),pos(34,-18),pos(30,-26)
      ],11)
    }
  }
  // Purity/convergence rings and a clamp around the narrow tube neck.
  for(const [z,r,m] of [[-69,19,silver],[-74,18,indigo],[-79,18,ic],[-84,18,indigo],[-89,16.5,chrome]]){
    barrel(m,z,r,4)
    box(parent,m,16,194+(z+79)*.78,z,13,5,3,.8)
  }
  barrel(pearl,-108,17,16)
  barrel(ic,-117,21,6)
  box(parent,board,0,190,-121,84,65,2.8,1)
  for(const s of [-1,1]){
    box(parent,ic,s*31,190,-116,10,45,7,.65)
    for(let j=0;j<8;j++)box(parent,silver,s*31,171+j*5.3,-118,14,1.4,2)
  }
  for(let i=0;i<9;i++){
    const a=i*Math.PI*2/9
    barrel(gold,-124,1.55,3.8,14*Math.cos(a),190+14*Math.sin(a))
  }

  // Support rails, vertical ears and the analog board below the funnel.
  for(const s of [-1,1]){
    box(parent,silver,s*128,80,-3,15,4,239,1)
    box(parent,silver,s*134,95,108,9,28,5,1)
    for(const z of [-103,39,91]){
      cyl(parent,gold,s*128,84,z,4,6,6)
      cyl(parent,chrome,s*128,90,z,3,2,8)
    }
    box(parent,chrome,s*134,85,-33,2.4,9,205,1)
  }
  box(parent,board,0,88,-11,265,2.5,218,1)
  for(const s of [-1,1]){
    for(let i=0;i<9;i++)box(parent,gold,s*(85+i*4.8),89.43,18,.8,.43,67)
    box(parent,ic,73*s,93,-51,29,8,50,1)
    for(let i=0;i<10;i++)box(parent,silver,73*s,92,-72+i*4.6,34,2,1.4)
    // Heat sink and driver packages.
    box(parent,glass,62*s,106,-95,76,34,4,1)
    for(let j=0;j<13;j++)box(parent,silver,(27+j*5.7)*s,107,-99,2,36,8)
  }
  function can(x,z,r,h,m) {
    cyl(parent,ic,x,90,z,r+.45,2)
    cyl(parent,m,x,91+h*.5,z,r,h,20)
    cyl(parent,chrome,x,91+h,z,r-.8,1.5,20)
    for(const a of [.45,2.02])box(parent,ic,x,91.8+h,z,1,.25,1.32*r).rotation.y=a
    cyl(parent,silver,x,94,z,r+.12,1.6,20)
  }
  for(const s of [-1,1]) {
    can(117*s,72,9,30,indigo)
    can(116*s,46,11,38,cyan)
    can(116*s,18,11,44,indigo)
    can(92*s,26,7,20,berry)
    can(91*s,5,8,26,glass)
    can(117*s,-9,9,32,berry)
  }

  // Flyback, focus knobs, anode cap and the curved, insulated HV lead.
  box(parent,ic,113,115,-68,38,51,42,3)
  cyl(parent,berry,113,138,-68,15,33,24)
  cyl(parent,ic,113,155,-68,12,6)
  // Leave clearance at the foot of the rear shell as it seats.
  for (const z of [-55,-68]) {
    cyl(parent,indigo,134,118,z,6,8).rotation.z=Math.PI/2
    box(parent,pearl,138,118,z,.6,7,1).rotation.x=.8
  }
  const cup=k.group(parent,61,252,55)
  cup.rotation.x=-.53
  cup.rotation.z=-.35
  cyl(cup,ic,0,0,0,15,4,28)
  cyl(cup,berry,0,2,0,13,3,28)
  cyl(cup,ic,0,6,0,6,8,20)
  wire(parent,berry,3.25,[[64,259,51],[74,266,45],[105,249,19],
    [121,227,-31],[120,194,-62],[113,177,-68],[113,156,-68]],34)
  // Keep the lead bundles clear of the yoke and return to the main board.
  for(let i=0;i<3;i++){
    const x=i*3.6
    wire(parent,[cyan,gold,berry][i],1.35,[[38,169+x,-120],[55,160+x,-124],
      [60+x,140,-126],[42+x,120,-114],[22+x,90,-83]],16)
    wire(parent,[gold,berry,indigo][i],1.4,[[-34,173+x,-23],[-58,154+x,-30],
      [-74,136,-44+x],[-88,112,-34+x],[-88,90,-16+x]],16)
  }
}
