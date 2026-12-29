import qr from 'qrcode-generator'

// Only the local encoder sees the content. Leave a four-module quiet zone.
qr.stringToBytes=s=>Array.from(new TextEncoder().encode(s))
export function drawQR(display,text){
  if(new TextEncoder().encode(text).length>120)throw Error('Max 120 bytes')
  const code=qr(0,'M')
  code.addData(text,'Byte')
  code.make()
  const n=code.getModuleCount()
  const svg=document.createElementNS(display.namespaceURI,'svg')
  svg.setAttribute('viewBox',[-4,-4,n+8,n+8].join(' '))
  svg.setAttribute('x','52')
  svg.setAttribute('y','12')
  svg.setAttribute('width','216')
  svg.setAttribute('height','216')
  function add(fill,d){
    const path=document.createElementNS(display.namespaceURI,'path')
    path.setAttribute('fill',fill)
    path.setAttribute('d',d)
    svg.append(path)
  }
  add('#fff','M-4 -4H'+(n+4)+'V'+(n+4)+'H-4Z')
  let d=''
  for(let row=0;row<n;row++)for(let x=0;x<n;x++){
    if(!code.isDark(row,x))continue
    const start=x
    while(x+1<n&&code.isDark(row,x+1))x++
    d+='M'+start+' '+row+'H'+(x+1)+'v1H'+start+'Z'
  }
  add('#060820',d)
  display.replaceChildren(svg)
}
