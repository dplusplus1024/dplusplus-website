import {beats} from './score.js'
import {mouseOutline,seat} from './crystal.js'
import {ease,groundWeight,opticallyFit,ramp} from './motion.js'

// Paint independent shadows on WebKit. Neither the moving WebGL surface
// nor the interactive image supplies their alpha at the handoff.
const unit=1254, pad=160, side=unit+2*pad
const screen='M184 721 L190 159 L278 55 Q285 45 301 47 L1028 101 L1045 122 L1153 130 Q1171 131 1171 151 L1171 455 L1045 595 L1045 689 L953 792 L204 744Z'
const keyboard='M21 1116 Q21 1106 29 1099 L202 913 L959 971 Q973 973 973 991 L973 1021 L813 1214 Q808 1222 790 1220 L44 1170 Q20 1169 20 1148Z'

// The tray rotates while the panels arrive. Project its seven outer
// corners through the same orthographic shot as the actual case.
const corners=[[-159,5,159],[-159,72,159],[-159,100,-150],[159,100,-157],
  [166,93,-159],[166,42,-159],[167,4,159]]
function trayPath(t,mode,size){
  const [focus,span,pitch,yaw,,cx,cy]=opticallyFit(t,mode,size)
  const px=unit/size.stage, zoom=size.height/span*px
  const a=yaw*Math.PI/180,b=pitch*Math.PI/180
  const dx=(cx*size.width-size.ox)*px,dy=(cy*size.height-size.oy)*px
  const path=new Path2D()
  for(const [x,y,z] of corners){
    const u=x*Math.cos(a)-z*Math.sin(a)
    const v=(x*Math.sin(a)+z*Math.cos(a))*Math.sin(b)-(y-focus.y)*Math.cos(b)
    path.lineTo(dx+u*zoom,dy+v*zoom)
  }
  path.closePath()
  return path
}

function stamp(parent,outline,x,y,stroke=false){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=Math.ceil(side/3)
  const c=canvas.getContext('2d')
  if(!c)return null
  const scale=canvas.width/side
  // Keep the solid shape outside the bitmap. Only its two shadows land
  // inside, with the colors and blur radii used by .hardware.
  function draw(path){
    c.resetTransform()
    c.clearRect(0,0,canvas.width,canvas.height)
    c.setTransform(scale,0,0,scale,pad*scale-canvas.width,pad*scale)
    c.lineWidth=16
    for(const [dx,dy,blur,color] of [[0,.0335,.029,'#62279140'],[.0045,.009,.005,'#411b8627']]){
      c.shadowOffsetX=canvas.width+dx*unit*scale
      c.shadowOffsetY=dy*unit*scale
      c.shadowBlur=2*blur*unit*scale
      c.shadowColor=color
      if(stroke)c.stroke(path)
      else c.fill(path)
    }
  }
  if(outline)draw(new Path2D(outline))
  canvas.style.width=side*100/unit+'%'
  canvas.style.left=canvas.style.top=-pad*100/unit+'%'
  canvas.style.transformOrigin=(x+pad)*100/side+'% '+(y+pad)*100/side+'%'
  parent.append(canvas)
  function pose(opacity,dx=0,dy=0,scale=1){
    canvas.style.opacity=opacity
    canvas.style.transform='translate('+dx*100/side+'%,'+dy*100/side+'%) scale('+scale+')'
  }
  return {draw,pose}
}

export function deskShadow(shell,cord){
  const webkit=CSS.supports('-webkit-touch-callout','none') || navigator.vendor?.startsWith('Apple')
  if(!webkit && !/iPhone|iPod|iPad/.test(navigator.userAgent))return
  if(typeof Path2D==='undefined')return
  const layer=document.createElement('span')
  layer.className='desk-shadow'
  layer.setAttribute('aria-hidden','true')
  const tray=stamp(layer,null,684,871)
  const crt=stamp(layer,screen,684,871)
  const deck=stamp(layer,keyboard,505,1050)
  const mouse=stamp(layer,mouseOutline,1100,1068)
  const wire=stamp(layer,cord.getAttribute('d'),0,0,true)
  if(!tray||!crt||!deck||!mouse||!wire)return
  shell.prepend(layer)

  // In the final pose the silhouette is invariant in artwork coordinates,
  // including on a direct visit without a measured animation stage.
  const rest={width:unit,height:unit,stage:unit,ox:0,oy:0}
  let framed=false,settled=false
  return (t,mode,size)=>{
    // Keep the very same pixels through the final key, power-on and idle.
    if(settled && t>=beats.mouse[1])return
    settled=t>=beats.mouse[1]
    if(t<beats.left[0]){layer.hidden=true;framed=false;return}
    layer.hidden=false
    if(!framed || t<beats.framed){
      framed=t>=beats.framed
      tray.draw(trayPath(t,mode,framed||!size?.stage?rest:size))
      tray.pose(groundWeight(t))
      const seatCRT=ease(t,beats.wall[0],beats.framed)
      crt.pose(seatCRT,0,0,.75+.25*seatCRT)
    }
    const k=ramp(t,...beats.keyboard),m=ramp(t,...beats.mouse)
    const slide=seat(k),glide=seat(m)
    // Screen travel in the final camera, centered on the same pivots as crystal.js.
    deck.pose(1,-115*slide,(size?.width<size?.height?108:258)*slide,ease(k,0,.38))
    mouse.pose(1,222*glide,-160*glide,ease(m,0,.39))
    wire.pose(ease(t,...beats.cord))
  }
}
