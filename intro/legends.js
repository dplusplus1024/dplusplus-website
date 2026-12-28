import {rows} from './keycaps.js'

// Top to bottom, in the same order as the keycap molds.
export const letters=[
  [...'qwertyuiop+','Backspace'],
  [..."asdfghjkl;'"],
  [...'zxcvbnm,./'],
  ['Escape','₿','♥',' ','!','?','-']
]

// A small single-stroke alphabet, centered at 0,0 in key-local coordinates.
const glyph={
 Q:'M0 -10Q-8 -10 -8 0T0 10T8 0T0 -10ZM3 5L10 12',
 W:'M-11 -10L-6 10L0 -7L6 10L11 -10',E:'M7 -10H-7V10H7M-7 0H5',
 R:'M-7 10V-10H1Q8 -10 8 -4Q8 2 1 2H-7M1 2L8 10',
 T:'M-8 -10H8M0 -10V10',Y:'M-8 -10L0 1L8 -10M0 1V10',
 U:'M-7.5 -10V3Q-7.5 10 0 10Q7.5 10 7.5 3V-10',
 I:'M-5 -10H5M0 -10V10M-5 10H5',
 O:'M0 -10Q-8 -10 -8 0T0 10T8 0T0 -10Z',P:'M-7 10V-10H1Q8 -10 8 -3Q8 3 1 3H-7',
 '+':'M-8 0H8M0 -8V8',Backspace:'M11 0H-11M-4 -7L-11 0L-4 7',
 A:'M-8 10L0 -10L8 10M-5 4H5',
 S:'M7 -7C4 -12 -7 -11 -7 -5C-7 2 7 -2 7 5C7 11 -4 12 -8 7',
 D:'M-7 -10H-2Q8 -10 8 0T-2 10H-7Z',F:'M7 -10H-7V10M-7 0H5',
 G:'M7 -7Q5 -10 0 -10Q-8 -10 -8 0T0 10Q5 10 7 7V1H1',
 H:'M-7.5 -10V10M7.5 -10V10M-7.5 0H7.5',J:'M6 -10V3Q6 10 0 10Q-6 10 -7 4',
 K:'M-7 -10V10M7 -10L-7 3M-1 -2L8 10',L:'M-6 -10V10H7',
 ';':'M0 -5V-4M1 4L-1 10',"'":'M1 -9L-1 -2',
 Z:'M-7 -10H7L-7 10H7',X:'M-8 -10L8 10M8 -10L-8 10',
 C:'M7 -6Q5 -10 0 -10Q-8 -10 -8 0T0 10Q5 10 7 6',
 V:'M-8 -10L0 10L8 -10',B:'M-7 -10H1Q7 -10 7 -5T1 0H-7M1 0Q8 0 8 5T1 10H-7V-10',
 N:'M-7.5 10V-10L7.5 10V-10',M:'M-9 10V-10L0 4L9 -10V10',
 ',':'M1 3L-1 10','.':'M0 7V8','/':'M-6 10L6 -10',
 Escape:'M-7 -5H-14V5H-7M-14 0H-8M3 -4Q-3 -7 -3 -3Q-3 -1 0 0Q4 1 3 4Q2 6 -3 4M14 -4Q7 -7 7 0T14 4',
 '₿':'M-8 -8H2Q7 -8 7 -4T2 0H-5M2 0Q9 0 9 4T2 8H-8M-5 -8V8M-2 -12V-8M3 -12V-8M-2 8V12M3 8V12',
 '♥':'M-9 -4V-6H-7V-8H-3V-6H-1V-4H1V-6H3V-8H7V-6H9V0H7V2H5V4H3V6H1V8H-1V6H-3V4H-5V2H-7V0H-9Z',
 '!':'M0 -10V2M0 8V9','?':'M-6 -6Q-5 -10 0 -10Q6 -10 6 -5Q6 -2 1 0Q0 1 0 3M0 9V10',
 '-':'M-7 0H7',Enter:'M19 -42V0H-22M-13 -9L-22 0L-13 9'
}

const stops=['#6267cd','#7a82e2','#828bde','#7079d1','#6469c4','#787dd8','#686cce']
const widths={Escape:2.75,'₿':3.25,'♥':.78,Enter:4.6}

// Print one narrow strip at double resolution. Both the moving WebGL
// caps and the interactive keyboard sample this same transparent artwork.
export const inkTop=900,inkHeight=260
let layer
export function keyLegends(){
  if(layer)return layer
  layer=document.createElement('canvas')
  layer.width=1254*2
  layer.height=inkHeight*2
  layer.className='key-legends'
  layer.setAttribute('aria-hidden','true')
  layer.style.top=100*inkTop/1254+'%'
  const ctx=layer.getContext('2d')
  ctx.scale(2,2)
  ctx.translate(0,-inkTop)
  ctx.lineJoin=ctx.lineCap='round'
  function mark(value,x,y,k){
    if(value===' ')return
    const id=value.length===1?value.toUpperCase():value
    const path=new Path2D(glyph[id])
    ctx.lineWidth=widths[id]||4.05
    function stamp(offset,alpha,color){
      ctx.save()
      ctx.transform(k,.076*k,-.419*k,.537*k,x,y+offset)
      ctx.globalAlpha=alpha
      if(!color){
        color=ctx.createLinearGradient(-7,-13,6,13)
        stops.forEach((tint,i)=>color.addColorStop([0,.21,.34,.44,.60,.84,1][i],tint))
      }
      ctx.strokeStyle=color
      if(id==='♥'){
        ctx.fillStyle=offset?color:stops[3]
        ctx.fill(path)
      }
      ctx.stroke(path)
      ctx.restore()
    }
    stamp(.84,.86,'#fff')
    stamp(-.52,.44,'#8276b1')
    stamp(0,1)
  }
  rows.forEach((row,r)=>row.forEach(([l,y,u,v],c)=>{
    const x=(l+u)/2-[10.7,11.5,11.9,12.5][r]
    const center=(y+v)/2+[14,14.5,15.6,15.5][r]
    const value=letters[r][c]
    mark(value,x,center,value==='Escape'?.99:.91)
  }))
  mark('Enter',805,1068,1)
  ctx.globalCompositeOperation='destination-in'
  ctx.fillStyle='rgba(0,0,0,.76)'
  ctx.fillRect(0,inkTop,1254,inkHeight)
  return layer
}
