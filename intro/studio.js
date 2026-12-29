import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Millimetres. +Y up, front faces +Z. Materials and geometries belong to one scene.
export function group(parent,x=0,y=0,z=0,moves=false) {
  const item=new T.Group()
  item.position.set(x,y,z)
  item.userData.moves=moves
  parent.add(item)
  return item
}

export function painted(w,h,draw){
  const sheet=document.createElement('canvas')
  sheet.width=w; sheet.height=h
  const ctx=sheet.getContext('2d')
  draw(ctx,w,h)
  const map=new T.CanvasTexture(sheet)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

// A pearl tabletop, strips of reflected foil and long photographic softboxes.
function lightTent(){
  const env=painted(1024,512,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h)
    ;['#363077','#8667cc','#fffaf4','#bb86be','#5955a4','#211651','#d1c5ff','#59d2f2','#ffacde','#fffde2','#fafaff'].forEach((s,i)=>g.addColorStop(i/10,s))
    c.fillStyle=g;c.fillRect(0,0,w,h)
    for(let i=0;i<8;i++){
      c.save()
      c.translate(i*128,240)
      c.rotate(.24*Math.sin(i*3.2))
      c.fillStyle='#fff';c.fillRect(-36,-156,28,304)
      c.fillStyle=i%2?'#41477e':'#7770b9';c.fillRect(-50,-110,8,230)
      c.fillStyle='#ffffff';c.fillRect(20,-180,8,335)
      c.restore()
    }
  })
  env.mapping=T.EquirectangularReflectionMapping
  return env
}

// Thin-film plastic. Compute broad spectral reflections in the same 3D space as
// the fittings, so the stripes travel over a surface as the camera moves.
function opal(tint,opacity,saturation=1){
  return new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(tint)},alpha:{value:opacity},strength:{value:saturation}},
    transparent:opacity<1,depthWrite:opacity>=1,
    vertexShader:`
      varying vec3 N; varying vec3 P;
      void main(){ N=normalize(normalMatrix*normal); P=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
    `,
    fragmentShader:`
      varying vec3 N; varying vec3 P; uniform vec3 tint; uniform float alpha; uniform float strength;
      float band(float x,float w){return 1.-smoothstep(.0,w,abs(x));}
      void main(){
        vec3 n=normalize(N);
        vec3 r=reflect(vec3(0.,0.,-1.),n);
        float rim=pow(1.-abs(n.z),2.);
        float s=.0079*P.x-.004*P.y+.0036*P.z+.44*r.x+.4*r.y;
        float u=fract(s);
        float ribbon=band(u-.50,.22)+.8*band(u-.83,.09);
        vec3 spec=.58+.42*cos(6.283*(vec3(.0,.65,.33)+s*2.9));
        float glint=band(fract(.95*r.y+r.x*.26+.002*P.x)-.5,.095)+band(u-.23,.020);
        vec3 col=mix(tint*(.48+.19*n.y+.06*n.z),spec,clamp(strength*(.06+.43*ribbon),0.,.82));
        col+=vec3(.69,.74,.98)*rim*.40+glint*vec3(.62,.56,.61);
        float a=min(1.,alpha+rim*.54+.3*glint+.16*ribbon);
        gl_FragColor=vec4(col,a);
        #include <colorspace_fragment>
      }
    `
  })
}

export function studio(renderer){
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-1,1,1,-1,1,3500)
  const env=lightTent()
  scene.environment=env
  scene.environmentIntensity=.77
  renderer.setClearColor(0,0)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const key=new T.DirectionalLight(0xfff4f8,2.36)
  key.castShadow=true
  const shadow=key.shadow
  shadow.mapSize.set(1024,1024)
  shadow.camera.near=450;shadow.camera.far=1500
  shadow.normalBias=.09;shadow.bias=-.00015;shadow.radius=2.5
  scene.add(key,key.target,new T.HemisphereLight(0xfff5ff,0xc5bcff,.32))
  const rim=new T.DirectionalLight(0xb697ff,1.18)
  rim.position.set(-85,18,-140); scene.add(rim)
  const softbox=new T.PointLight(0xffaade,17500,210,2)
  softbox.position.set(60,78,-112);scene.add(softbox)
  const materials=new Map(), shapes=new Map()
  function mat(hex,m=.2,r=.32){
    const id=hex+'-'+m+'-'+r
    if(!materials.has(id)) {
      const finish=new T.MeshStandardMaterial({color:hex,metalness:m,roughness:r})
      // Narrow, view-dependent streaks on ceramic & metal, never on the ink.
      finish.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          float uFilm = dot(vViewPosition,vec3(.007,.002,.004)) + dot(normal,vec3(.48,.21,.35));
          float edgeFilm=1.0-smoothstep(.01,.175,abs(fract(uFilm)-.52));
          vec3 rainbow=.56+.44*cos(6.283*(vec3(.0,.64,.28)+uFilm*3.1));
          float lightFilm=.032+.15*metalness+.08*pow(1.-abs(normal.z),2.);
          outgoingLight += (rainbow * edgeFilm + .12 * rainbow) * lightFilm;
          #include <opaque_fragment>
        `)
      }
      materials.set(id,finish)
    }
    return materials.get(id)
  }
  function geometry(key,make){
    if(!shapes.has(key)) shapes.set(key,make())
    return shapes.get(key)
  }
  function mesh(parent,material,shape,x=0,y=0,z=0){
    const obj=new T.Mesh(shape,material)
    obj.position.set(x,y,z)
    obj.castShadow=!material.transparent && !material.isMeshBasicMaterial
    obj.receiveShadow=!material.transparent
    parent.add(obj)
    return obj
  }
  function box(parent,material,x,y,z,w,h,d,r=0){
    const shape=geometry('b'+[w,h,d,r],()=>r>0?new RoundedBoxGeometry(w,h,d,r>3?3:1,r):new T.BoxGeometry(w,h,d))
    return mesh(parent,material,shape,x,y,z)
  }
  function cyl(parent,material,x,y,z,r,h,s=16){
    const shape=geometry('c'+[r,h,s],()=>new T.CylinderGeometry(r,r,h,s))
    return mesh(parent,material,shape,x,y,z)
  }
  function wire(parent,material,r,coords,segs=26){
    const path=new T.CatmullRomCurve3(coords.map(a=>new T.Vector3(...a)))
    return mesh(parent,material,new T.TubeGeometry(path,segs,r,8,false))
  }
  function print(parent,x,y,z,w,h,draw,face='top'){
    const width=Math.min(1024,Math.max(256,Math.round(w*16)))
    const height=Math.max(48,Math.min(1024,Math.round(h/w*width)))
    const map=painted(width,height,draw)
    const ink=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
    const decal=mesh(parent,ink,new T.PlaneGeometry(w,h),x,y,z)
    if(face==='top')decal.rotation.x=-Math.PI/2
    if(face==='bottom')decal.rotation.x=Math.PI/2
    if(face==='back')decal.rotation.y=Math.PI
    return decal
  }
  const kit={
    box,cyl,mesh,wire,mat,print,group,opal,painted,
    gold:mat(0xffbd44,.86,.22), silver:mat(0xc0c5e3,.86,.24),
    ic:mat(0x211c4c,.32,.42), ceramic:mat(0xe1ceff,.25,.24),
    pearl:mat(0xfff9ef,.22,.26),indigo:mat(0x2421c8,.48,.19),
    pink:mat(0xff5d9c,.26,.22),
    acrylic:opal(0xcdacff,.55),frost:opal(0xc1bdfe,.84),foil:opal(0xa9acff,1,.82),
    chrome:mat(0xe0defd,.94,.14)
  }
  function frame(focus,span,tilt,azimuth,roll,centerX,centerY,size){
    const {width:w,height:h}=size
    const S=span/2, cx=(.5-centerX)*span*w/h, cy=(centerY-.5)*span
    camera.left=cx-S*w/h;camera.right=cx+S*w/h
    camera.top=cy+S;camera.bottom=cy-S
    const a=tilt*Math.PI/180,b=azimuth*Math.PI/180
    camera.position.set(Math.cos(a)*Math.sin(b),Math.sin(a),Math.cos(a)*Math.cos(b)).multiplyScalar(1250).add(focus)
    camera.up.set(0,1,0);camera.lookAt(focus);camera.rotateZ(roll*Math.PI/180)
    camera.updateProjectionMatrix()
    key.position.copy(focus).add(new T.Vector3(-508,801,343))
    key.target.position.copy(focus)
    const r=T.MathUtils.clamp(span*.82,80,320)
    shadow.camera.left=-r;shadow.camera.right=r
    shadow.camera.top=r;shadow.camera.bottom=-r
    shadow.camera.updateProjectionMatrix()
  }
  function dispose(){
    const all=new Set([env])
    scene.traverse(o=>{
      if(!o.isMesh)return
      all.add(o.geometry)
      for(const m of [o.material].flat()){all.add(m); if(m.map)all.add(m.map)}
    })
    for (const x of all)x.dispose()
    shadow.dispose();renderer.dispose()
  }
  return {scene,camera,kit,frame,dispose}
}

// Bake each rigid part into a small number of draw calls. Keep every hinge,
// sheet, lever and latch that needs to move in its own coordinate system.
export function* batch(root){
  // Only static meshes move into buckets. The hinges and their descendants
  // keep their world matrices, so a single traversal is enough.
  root.updateWorldMatrix(true,true)
  function* visit(base){
    const inv=base.matrixWorld.clone().invert(),buckets=new Map(),moving=[]
    function collect(node) {
      if(node!==base && node.userData.moves){moving.push(node);return}
      if(node.isMesh && !Array.isArray(node.material) && !node.material.transparent && node.geometry.attributes.uv && !node.geometry.attributes.color){
        const items=buckets.get(node.material)||[]
        items.push(node);buckets.set(node.material,items)
      }
      for(const child of node.children)collect(child)
    }
    collect(base)
    for(const [m,set] of buckets){
      if(set.length<2)continue
      const indexed=set.every(o=>o.geometry.index)
      const solids=[]
      for(const o of set){
        const g=!indexed&&o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
        g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
        o.removeFromParent()
        solids.push(g)
        if(solids.length%48===0)yield
      }
      const shape=mergeGeometries(solids,false)
      shape.computeBoundingSphere()
      const merged=new T.Mesh(shape,m)
      merged.castShadow=!m.isMeshBasicMaterial;merged.receiveShadow=true
      base.add(merged)
      for(const g of solids)g.dispose()
      yield
    }
    for(const item of moving)if(!item.isMesh)yield* visit(item)
  }
  yield* visit(root)
}
