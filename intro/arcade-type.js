import {glyphs} from './pixel-type.js'

// The games share DOS's phosphor alphabet. Decode runs of lit pixels once
// and stamp whole horizontal spans, even for the large title lettering.
const shapes=new Map()
function strokes(char){
  if(shapes.has(char))return shapes.get(char)
  const rows=glyphs[char]??glyphs['?'],runs=[]
  for(let y=0;y<rows.length/2;y++){
    const bits=parseInt(rows.slice(2*y,2*y+2),16)
    let start=0
    for(let i=0;i<=5;i++){
      if(bits&(16>>i))continue
      if(i>start)runs.push([start,y,i-start])
      start=i+1
    }
  }
  shapes.set(char,runs)
  return runs
}

export function text(ctx,string,x,y,size,color,align='left'){
  const chars=[...String(string)],width=(chars.length*6-1)*size
  x=Math.round(x-(align==='left'?0:align==='center'?width/2:width))
  y=Math.round(y)
  ctx.fillStyle=color
  for(const char of chars){
    for(const [u,v,n] of strokes(char))ctx.fillRect(x+u*size,y+v*size,n*size,size)
    x+=6*size
  }
}
