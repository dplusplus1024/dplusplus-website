import * as T from 'three'
import {keyLegends,inkTop,inkHeight} from './legends.js'

// The homepage artwork is a material atlas, in the same coordinates as the
// live SVG face. Invert the camera on each physical plane to set the sizes.
// Surface points keep their own UVs as a part rotates, slides or hinges.
const rad=Math.PI/180,ca=Math.cos(17.5*rad),sa=Math.sin(17.5*rad)
const cb=Math.cos(13*rad),sb=Math.sin(13*rad)
export const span=1254/2.6
export function locate(x,y,plane,at){
  const u=(x-684)/2.6,d=(y-871)/2.6
  if(plane==='top'){
    const v=(d+at*cb)/sb
    return new T.Vector3(ca*u+sa*v,at,ca*v-sa*u)
  }
  const z=plane==='right'?(ca*at-u)/sa:at
  const X=(u+sa*z)/ca
  return new T.Vector3(X,((sa*X+ca*z)*sb-d)/cb,z)
}
function outline(points,shape=new T.Shape()){
  if(typeof points!=='string'){
    points.forEach(([x,y],i)=>shape[i?'lineTo':'moveTo'](x,-y))
  }else{
    const cmds=points.match(/[MLCQZ]|-?(?:\d*\.?\d+)/g)
    let i=0,op
    const x=()=>Number(cmds[i++]),y=()=>-Number(cmds[i++])
    while(i<cmds.length){
      if(/[MLCQZ]/.test(cmds[i]))op=cmds[i++]
      if(op==='M'){shape.moveTo(x(),y());op='L'}
      else if(op==='L')shape.lineTo(x(),y())
      else if(op==='Q')shape.quadraticCurveTo(x(),y(),x(),y())
      else if(op==='C')shape.bezierCurveTo(x(),y(),x(),y(),x(),y())
      else if(op==='Z')break
      else throw Error('Bad mold contour')
    }
  }
  shape.closePath()
  return shape
}
export function moldKit(k,image){
  const lettering=new T.CanvasTexture(keyLegends())
  // Filter color and coverage together so fine periwinkle strokes
  // keep their hue even on a moving, tilted cap.
  lettering.premultiplyAlpha=true
  const plate=new T.Texture(image)
  plate.colorSpace=T.SRGBColorSpace
  plate.anisotropy=4
  if(image.complete && image.naturalWidth)plate.needsUpdate=true
  else image.addEventListener('load',()=>plate.needsUpdate=true,{once:true})
  const inks={glass:0xcbbcff,cream:0xf4ddcf,lime:0xb4f907,blue:0x172bce,screen:0x11124a,smoke:0x615baf}
  const part=(parent,name)=>{
    const g=k.group(parent,0,0,0,true)
    g.name=name
    g.userData.flight={value:0}
    return g
  }
  const programs=new Map()
  const sweep={value:-400}
  const keyTravel={value:0}
  function material(parent,finish,plain,order,zone){
    const key=parent.id+'-'+[finish,plain,order,zone]
    if(programs.has(key))return programs.get(key)
    const p=new T.ShaderMaterial({
      defines:finish==='cream'||finish==='lime'?{KEYCAP:1}:{},
      uniforms:{surface:{value:plate},lettering:{value:lettering},enamel:{value:new T.Color(inks[finish])},
        acrylic:{value:finish==='glass'?1:0},coated:{value:plain?0:1},zone:{value:zone},
        travel:parent.userData.flight||{value:0},sweep,keyTravel,
        lensGlass:{value:finish==='screen'?1:0},keyTop:{value:finish==='cream'?1:0}},
      transparent:true,depthWrite:true,
      vertexShader:`
      attribute float face;
      varying float faceMix;
      varying vec2 xy;
      varying vec3 N;
      void main(){
        xy=uv;faceMix=face;
        N=normalize(normalMatrix*normal);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader:`
      varying float faceMix; varying vec2 xy; varying vec3 N;
      uniform sampler2D surface,lettering; uniform vec3 enamel;
      uniform float travel,acrylic,coated,sweep,zone,keyTravel,lensGlass,keyTop;
      void main(){
        vec3 n=normalize(N);
        vec3 ray=reflect(vec3(0.,0.,-1.),n);
        float rim=1.-abs(n.z);
        float foil=dot(xy,vec2(.0075,.0014))+.26*ray.x-.07*ray.y;
        vec3 rainbow=.50+.50*cos(6.28318*(vec3(.0,.61,.31)+foil));
        float beam=1.-smoothstep(.00,.12,abs(fract(foil*.42)-.5));
        float spec=pow(max(0.,dot(ray,normalize(vec3(-.5,.56,.74)))),26.);
        vec3 edge=enamel*(.42+.33*n.y+.22*n.z)+.13*rim+spec*.9;
        edge+=acrylic*(rainbow*(.10+.42*beam)+.13*rim);
        float painted=coated*faceMix;
        // Return surfaces hidden by the CRT, keycaps and fascia at rest are
        // polished resin, never pictures of the parts that will sit on them.
        if(zone==1.){
          float x=xy.x+.91*xy.y-841.;
          float z=xy.y-.073*xy.x-465.;
          float rail=min(min(z,259.-z),min(x,736.-x));
          float lip=abs(rail-17.);
          float shine=exp(-.019*lip*lip)+.55*exp(-.023*pow(abs(lip-8.),2.));
          edge*=.79-.022*cos(.09*x)+.04*sin(.049*z);
          edge+=.22*rainbow*beam+.26*shine+.005*cos(.41*x+.7*z);
          // The narrow left return stays visible beside the monitor.
          float rearEdge=xy.x<1044.?1745.:xy.x<1086.?1683.:1636.;
          if(xy.x>190. && (xy.x<940. || xy.y+xy.x<rearEdge))painted=0.;
        }
        if(zone==2. && xy.y>900.+.081*xy.x)painted=0.;
        if(zone==3. && xy.x<1021.)painted=0.;
        // One continuous polished slab until the keycaps have seated.
        // Then let the small contact shadows show through at the seams.
        if(zone==4. || zone==5.){
          float arrive=.56+.29*clamp((xy.x-85.)/830.,0.,1.);
          if(xy.x>710. && xy.y<1120.)arrive=.89;
          if(xy.y<1098.+.076*xy.x){
            float seated=smoothstep(arrive,arrive+.065,keyTravel);
            painted=seated*coated;
            float stripe=xy.x*.0053+xy.y*.0028;
            float gloss=pow(.5+.5*cos(6.28318*stripe),9.);
            edge+=(1.-seated)*(.18*gloss*vec3(.82,.94,1.)+.085*rainbow);
          }
          else if(keyTravel>=arrive)painted=coated;
          // The clear left rail belongs to the tray even before the
          // first key arrives. Follow the diagonal just outside Q/A/Z.
          if(zone==5. && xy.x < 39.+.865*(1100.-xy.y))painted=coated;
        }
        vec4 ink=texture2D(surface,vec2(xy.x,1254.-xy.y)/1254.);
        // The L return overlaps a few skirts. Reserve its lime finish for
        // that cap until it seats, even along the neighboring beveled edges.
        if(xy.x>700. && xy.y>1000. && xy.y<1125. && ink.g>ink.b*1.55 && ink.g>ink.r*1.04){
          if(keyTop>.5 && keyTravel<.875)ink.rgb=vec3(.39,.31,.34);
          if(zone>=4. && keyTravel<.89)painted=0.;
        }
        // Q through Backspace sit just below this sloping strip of clean case
        // colour. Continue it under the caps so the bare case shows no keys
        // and the back rail is already in place when the tray slides in.
        float railY=897.+.0765*xy.x;
        float below=xy.y-railY;
        if((zone==5. || (zone==2. && below>0.)) && below<24.){
          vec3 rail=ink.rgb;
          if(below>0.){
            vec3 strip=texture2D(surface,vec2(xy.x,1254.-railY)/1254.).rgb;
            if(zone==5.){
              // Match the two reflections exposed by a key press in press.js.
              float d=xy.y-(902.16+.0785*xy.x);
              float glint=1.-smoothstep(0.,2.,min(abs(d),abs(d-9.2)));
              strip+=vec3(.15,.11,.13)*glint;
            }
            rail=mix(rail,strip,smoothstep(0.,3.,below)*(1.-smoothstep(944.,948.,xy.x)));
          }
          if(zone==2.)ink.rgb=rail;
          else edge=mix(edge,rail,1.-smoothstep(14.,24.,below));
        }
        vec3 color=mix(edge,ink.rgb,painted*ink.a);
        if(zone==2. && distance(xy,vec2(722.21,872.08))<45.34){
          // Same unlit glass, silver seat and reflections as .computer::after.
          // Work in display colors here to match the gradients at handoff.
          vec2 uv=(xy-vec2(722.21,872.08))/122.52+.5;
          float d=2.*length(uv-.5);
          vec3 lens=mix(vec3(164.,201.,147.),vec3(133.,171.,126.),smoothstep(0.,.23,d));
          lens=mix(lens,vec3(98.,137.,100.),smoothstep(.23,.31,d));
          lens=mix(lens,vec3(60.,84.,78.),smoothstep(.31,.35,d));
          lens=mix(lens,vec3(98.,107.,135.),smoothstep(.35,.37,d));
          lens=mix(lens,vec3(231.,236.,255.),smoothstep(.37,.40,d));
          lens=mix(lens,vec3(165.,165.,207.),smoothstep(.40,.44,d));
          lens=mix(lens,vec3(238.,255.,239.),.62*max(0.,1.-length((uv-vec2(.49,.44))/vec2(.17,.13))));
          lens=mix(lens,vec3(237.,255.,189.),.74*max(0.,1.-length((uv-vec2(.53,.61))/vec2(.1,.05))));
          float spot=length((uv-vec2(.44,.42))/vec2(.044,.035));
          float pin=length(uv-vec2(.55,.40))/.018;
          lens=mix(lens,vec3(255.),1.-smoothstep(.28,1.,min(spot,pin)));
          float cover=1.-.325*smoothstep(.44,.52,d)-.675*smoothstep(.52,.74,d);
          color=pow(mix(pow(max(color,vec3(0.)),vec3(.4545)),lens/255.,cover),vec3(2.2));
        }
        float moving=clamp(travel,0.,1.);
        color+=moving*(spec*.35+rainbow*beam*.14+.125*rim);
        float f=xy.x+.22*xy.y-sweep;
        float gloss=exp(-.00013*f*f)*.21+exp(-.002*f*f)*.27;
        color+=acrylic*gloss*(.85+rainbow);
        float a=1.-acrylic*moving*(.34-.24*rim);
        // A transparent protective pane crossing the exposed tube. The
        // smoked glass picks up the dark phosphor as the gap closes.
        if(lensGlass>.5){
          a-=moving*.69*(1.-rim);
          color+=moving*(vec3(.035,.075,.16)+.18*rainbow*beam);
        }
        if(painted>.98 && ink.a<.28)discard;
        gl_FragColor=vec4(color,a);
        #include <colorspace_fragment>
        #ifdef KEYCAP
          vec4 label=texture2D(lettering,vec2(xy.x/1254.,1.-(xy.y-${inkTop}.)/${inkHeight}.),-.9);
          gl_FragColor.rgb=gl_FragColor.rgb*(1.-label.a)+label.rgb;
        #endif
      }`
    })
    programs.set(key,p)
    return p
  }
  function panel(parent,points,{plane='front',at,depth=5,finish='glass',radius=.42,holes=[],plain=false,slope=0,slopeX=0,originY,order=8,zone=0}={}){
    const poly=outline(points)
    for(const h of holes)poly.holes.push(outline(h,new T.Path()))
    const r=radius*2.6,d=depth*2.6
    const g=new T.ExtrudeGeometry(poly,{depth:d,bevelEnabled:r>0,bevelSize:r,bevelThickness:r,bevelSegments:2,curveSegments:8})
    const a=g.attributes.position,uv=g.attributes.uv,face=[]
    if(originY==null){g.computeBoundingBox();originY=-(g.boundingBox.min.y+g.boundingBox.max.y)*.5}
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),y=-a.getY(i),height=(a.getZ(i)-d-r)/2.6
      const p=locate(x,y,plane,at+slope*(y-originY)+slopeX*(x-500))
      p[plane==='front'?'z':plane==='right'?'x':'y']+=height
      a.setXYZ(i,p.x,p.y,p.z)
      const isLip=height<-.001 && !plain
      if(isLip)uv.setXY(i,684+2.6*(ca*p.x-sa*p.z),871+2.6*(sb*(sa*p.x+ca*p.z)-cb*p.y))
      else uv.setXY(i,x,y)
      face.push(height>-.001||isLip?1:0)
    }
    g.setAttribute('face',new T.Float32BufferAttribute(face,1))
    g.computeVertexNormals()
    g.computeBoundingSphere();g.computeBoundingBox()
    const obj=k.mesh(parent,material(parent,finish,plain,order,zone),g)
    obj.renderOrder=order
    return obj
  }
  return {panel,part,locate,sweep,keyTravel,dispose(){plate.dispose();lettering.dispose()}}
}
