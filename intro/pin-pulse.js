import {pulse} from './heart.js'

// Signed motion in screen coordinates, shared by the CSS processor,
// the WebGL package and the recording fallback. Lengths are fractions
// of the square at the opening camera, where 94 mm fills one side.
export const sway={degrees:10.5, turn:19, travel:.061, hop:.019,
  seconds:3*pulse.at(-1)[0], coast:.62, glint:.16}
const pitch=2.54*1024/94
export const pinGrid=[pitch,0,0,pitch,512,512]
export function pinPose(elapsed,t=0){
  if(elapsed==null||t>=sway.coast)return null
  const u=t/sway.coast,weight=1-u*u*u*(10+u*(-15+6*u))
  const v=-Math.sin(2*Math.PI*(elapsed+t)/sway.seconds)
  const r=sway.degrees*v*Math.PI/180,hop=sway.hop*v*v
  return {roll:sway.degrees*v*weight,yaw:sway.turn*v*weight,
          x:(sway.travel*v+Math.sin(r)*hop)*weight,y:-Math.cos(r)*hop*weight}
}

// The live projection of three neighboring pin tips determines the whole
// grid. Follow it briefly as the last pulse goes out during the flip.
export function projectPulse(layer,scene){
  const {cpu,camera}=scene
  const point=cpu.position.clone()
  const image=camera.projectionMatrix
  const aspect=image.elements[5]/image.elements[0]
  const unit=512*Math.max(1,90/94/aspect)
  const xScale=unit*aspect
  const tip=(col,row)=>{
    point.set(col*2.54,-5.05,-row*2.54).applyMatrix4(cpu.matrixWorld).project(camera)
    return [512+point.x*xScale,512-point.y*unit]
  }
  const [x,y]=tip(0,0),[a,b]=tip(1,0),[c,d]=tip(0,1)
  const m=new DOMMatrix([a-x,b-y,c-x,d-y,x,y]).multiply(new DOMMatrix(pinGrid).inverse())
  layer.style.transform='translate('+m.e/10.24+'%,'+m.f/10.24+'%) matrix('+[m.a,m.b,m.c,m.d,0,0]+')'
}
