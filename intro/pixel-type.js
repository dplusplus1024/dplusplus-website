// Tiny 5-column characters for the 320 × 240 tube. Each byte is a row,
// with the low five bits running left to right. An eighth row allows tails.
export const columns=18,height=6
export const glyphs={
  A:'0e11111f111111', B:'1e11111e11111e', C:'0f10101010100f', D:'1e11111111111e',
  E:'1f10101e10101f', F:'1f10101e101010', G:'0f10101711110f', H:'1111111f111111',
  I:'0e04040404040e', J:'0702020202120c', K:'11121418141211', L:'1010101010101f',
  M:'111b1515111111', N:'11191915131311', O:'0e11111111110e', P:'1e11111e101010',
  Q:'0e11111115120d', R:'1e11111e141211', S:'0f10100e01011e', T:'1f040404040404',
  U:'1111111111110e', V:'111111110a0a04', W:'1111111515150a', X:'11110a040a1111',
  Y:'11110a04040404', Z:'1f01020408101f',
  a:'00000e010f110f', b:'10101e1111111e', c:'00000f1010100f', d:'01010f1111110f',
  e:'00000e111f100e', f:'0608081e080808', g:'00000f11110f010e', h:'10101e11111111',
  i:'04000c0404040e', j:'020006020202120c', k:'101011121c1211', l:'0c04040404040e',
  m:'00001a15151515', n:'00001e11111111', o:'00000e1111110e', p:'00001e11111e1010',
  q:'00000f11110f0101', r:'00001619101010', s:'00000f100e011e', t:'08081e08080906',
  u:'0000111111110f', v:'00001111110a04', w:'0000111115150a', x:'0000110a040a11',
  y:'00001111110f010e', z:'00001f0204081f',
  0:'0e11131519110e', 1:'040c040404040e', 2:'0e11010204081f', 3:'1e01010e01011e',
  4:'02060a121f0202', 5:'1f10101e01011e', 6:'0e10101e11110e', 7:'1f010204080808',
  8:'0e11110e11110e', 9:'0e11110f01010e',
  ' ':'', '!':'04040404040004', '"':'0a0a0a', '#':'0a0a1f0a1f0a0a', '$':'040f140e051e04',
  '%':'19190204081313', '&':'0c12140815120d', "'":'040408', '(':'02040808080402',
  ')':'08040202020408', '*':'0004150e1504', '+':'0004041f0404', ',':'0000000000040408',
  '-':'0000001f', '.':'00000000000606', '/':'01010204081010', ':':'000606000606',
  ';':'00060600040408', '<':'01020408040201', '=':'00001f001f', '>':'10080402040810',
  '?':'0e110102040004', '@':'0e11171517100e', '[':'0e08080808080e', '\\':'10100804020101',
  ']':'0e02020202020e', '^':'040a11', '_':'0000000000001f', '\x60':'080402',
  '{':'02040408040402', '|':'04040404040404', '}':'08040402040408', '~':'0000091600',
  '₿':'0a1e091e091e0a', '↓':'04040404150e04'
}

const svg='http://www.w3.org/2000/svg'
// Each 6 x 10 cell occupies 15 x 30 units. Center the visible eight
// rows of pixels, leaving the two blank rows between lines.
const dx=15,dy=30,left=(320-columns*dx)/2,top=(240-height*dy)/2+3
export function rowAt(display,event){
  const {y}=new DOMPoint(event.clientX,event.clientY).matrixTransform(display.getScreenCTM().inverse())
  return Math.floor((y-(240-height*dy)/2)/dy)
}
export function drawType(display,rows,key,hideCursor=false){
  // Keep the screen and its glow in sync without redrawing text on each beat.
  const dots=rows.at(-1)?.thinking?[]:null
  const ink=document.createElementNS(svg,dots?'g':'path')
  ink.setAttribute('transform','translate('+left+' '+top+') scale(2.5 3)')
  display.replaceChildren(ink)
  let d='',fresh=''
  rows.forEach(({cells},line)=>{
    cells.forEach((char,column)=>{
      if(char==='♥'){
        const heart=document.createElementNS(svg,'use')
        heart.setAttribute('href','#pixel-heart')
        heart.setAttribute('transform','translate('+(left+6.5+column*dx)+' '+(top+11+line*dy)+') scale(.09375 .108) translate(-160 -120)')
        display.append(heart)
        return
      }
      const bits=glyphs[char]
      if(bits===undefined){
        // Keep characters outside the pixel alphabet as literal SVG text.
        const text=document.createElementNS(svg,'text')
        text.setAttribute('transform','translate('+(left+6.5+column*dx)+' '+(top+21+line*dy)+') scale(.9375)')
        text.textContent=char
        display.append(text)
        return
      }
      let shape=''
      for(let i=0;i<bits.length;i+=2){
        const row=parseInt(bits.slice(i,i+2),16)
        for(let j=0;j<5;j++){
          if(row & (16>>j))shape+='M'+(column*6+j)+' '+(line*10+i/2)+'h1v1h-1Z'
        }
      }
      if(dots&&line===rows.length-1&&column>=cells.length-3)dots.push(shape)
      else d+=shape
      if(line===rows.length-1&&column===cells.length-1&&char===key)fresh=shape
    })
  })
  // Only blur the halo. Keep the actual pixels sharp at small sizes.
  if(dots){
    ink.classList.add('dos-thinking')
    for(const shape of [d,...dots]){
      const path=document.createElementNS(svg,'path')
      path.setAttribute('d',shape)
      ink.append(path)
    }
  }else ink.setAttribute('d',d)
  ink.id='dos-letters'
  const halo=document.createElementNS(svg,'use')
  halo.setAttribute('href','#dos-letters')
  halo.classList.add('dos-halo')
  display.prepend(halo)
  if(fresh){
    const flash=document.createElementNS(svg,'path')
    flash.setAttribute('transform',ink.getAttribute('transform'))
    flash.setAttribute('d',fresh)
    flash.classList.add('dos-fresh')
    display.append(flash)
  }
  if(hideCursor)return
  const cursor=document.createElementNS(svg,'rect')
  cursor.classList.add('dos-cursor')
  cursor.setAttribute('x',left+dx*rows.at(-1).cells.length)
  cursor.setAttribute('y',top+18+dy*(rows.length-1))
  cursor.setAttribute('width',12.5)
  cursor.setAttribute('height',4.6875)
  display.append(cursor)
}
