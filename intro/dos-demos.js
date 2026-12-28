// Little "executables" for the CRT. Everything stays inside the same
// 320 × 240 glass, and nothing runs until a visitor asks for a demo.
function part(parent,tag,attributes={}){
  const child=document.createElementNS(parent.namespaceURI,tag)
  for(const [name,value] of Object.entries(attributes))child.setAttribute(name,value)
  parent.append(child)
  return child
}

function starfield(screen){
  const layers=['#8184cc','#acccff','#fff5ff'].map(stroke=>
    part(screen,'path',{stroke,'stroke-linecap':'square','stroke-width':1.8}))
  const stars=Array.from({length:78},(_,i)=>{
    const angle=i*2.4,r=15+Math.random()*60
    return {x:r*Math.cos(angle),y:r*Math.sin(angle),phase:Math.random()}
  })
  return t=>{
    const paths=['','','']
    for(const {x,y,phase} of stars){
      const z=1.4-(phase+t*.09)%1*1.4
      const u=x/z,v=y/z
      if(Math.abs(u)>160||Math.abs(v)>120)continue
      const tail=.007
      paths[z>.96?0:z>.64?1:2]+='M'+(160+u).toFixed(1)+' '+(120+v).toFixed(1)+
        'l'+(-u*tail).toFixed(1)+' '+(-v*tail).toFixed(1)
    }
    layers.forEach((path,i)=>path.setAttribute('d',paths[i]))
  }
}

// Three phosphor afterimages follow the mark around the glass.
function bounce(screen){
  const colors=['#70ff51','#ff7cca','#83f8ff','#ffea7d']
  const trail=[.16,.33,.6,1].map(opacity=>{
    const mark=document.querySelector('#crt-glyphs g').cloneNode(true)
    mark.setAttribute('fill','currentColor')
    const stamp=part(screen,'g',{opacity})
    stamp.append(mark)
    return stamp
  })
  function reflect(t,range){
    return range-Math.abs(t%(range*2)-range)
  }
  return t=>trail.forEach((mark,i)=>{
    const time=t+.21-(3-i)*.068
    const x=83*time,y=57*time
    const edge=Math.floor(x/162)+Math.floor(y/157)
    mark.setAttribute('color',colors[edge%colors.length])
    mark.setAttribute('transform','translate('+(9+reflect(x,162))+' '+(13+reflect(y,157))+') scale(1.48)')
  })
}

function heart(face){
  // Extrude the site's actual stepped heart outline, one pixel per edge.
  part(face,'use',{href:'#pixel-heart',x:-160,y:-120})
  const path=document.querySelector('#pixel-heart path:first-child')
  const points=[]
  const count=Math.round(path.getTotalLength())
  for(let n=0;n<count;n++){
    const p=path.getPointAtLength(n)
    points.push([(p.x-6.5)*11,(p.y-5.5)*11])
  }
  return points
}

function coin(face){
  part(face,'circle',{r:80,fill:'#ffc53b',stroke:'#fff8b0','stroke-width':4})
  part(face,'circle',{r:74,fill:'none',stroke:'#cb6223','stroke-width':5,'stroke-dasharray':'2 4'})
  part(face,'circle',{r:67,fill:'#ff9622',stroke:'#fff294','stroke-width':2})
  const stamp=part(face,'g',{transform:'scale(.67) translate(-160 -120)',fill:'#fff8cb','fill-rule':'evenodd'})
  stamp.append(document.querySelector('#btc-shape path').cloneNode())
  part(face,'path',{d:'M-60 -22Q-47 -55 -18 -61',fill:'none',stroke:'#ffe68b','stroke-width':4})
  return Array.from({length:64},(_,i)=>[82*Math.cos(i*Math.PI/32),82*Math.sin(i*Math.PI/32)])
}

// Orthographic projection. The two faces have the same design, so the
// letters are still readable after a half turn. Light the exposed edges
// by their normals, including the teeth of the coin's reeded rim.
function spin(screen,bitcoin){
  const rim=part(screen,'g',{'stroke-width':.85,'stroke-linejoin':'round'})
  const face=part(screen,'g')
  const points=bitcoin?coin(face):heart(face)
  const colors=bitcoin?['#ac481e','#f78c21','#ffd458','#fff09a']:
    ['#9e367b','#ea4894','#ff73c5','#ffd1f2']
  const bands=colors.map(fill=>part(rim,'path',{fill,stroke:fill}))
  const depth=bitcoin?9:16
  const pair=(x,y)=>x.toFixed(1)+' '+y.toFixed(1)
  return t=>{
    const phase=t*(bitcoin?2.06:1.34)
    const yaw=phase-.55*Math.sin(2*phase)/2
    const pitch=.21+.12*Math.sin(t*2)
    const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch)
    const front=c<0?-1:1
    const scale=bitcoin?1:1.07+.09*Math.pow(Math.cos(t*3.4),12)
    const dx=depth*s,dy=depth*c*b
    const verts=points.map(([x,y])=>[x*c,y*a-x*s*b])
    const paths=['','','','']
    for(let i=0;i<points.length;i++){
      const j=(i+1)%points.length
      const ex=points[j][0]-points[i][0],ey=points[j][1]-points[i][1]
      if(ex*b-ey*s*a<=0)continue
      const [x0,y0]=verts[i],[x1,y1]=verts[j]
      const light=bitcoin?Math.floor(1.35-.015*y0+.55*(i%2)):ex>0?3:ex<0?0:ey>0?1:2
      paths[light]+='M'+pair(x0-dx,y0-dy)+'L'+pair(x1-dx,y1-dy)+' '+pair(x1+dx,y1+dy)+' '+pair(x0+dx,y0+dy)+'Z'
    }
    bands.forEach((path,i)=>path.setAttribute('d',paths[i]))
    const center='translate(160 '+(120+4*Math.sin(t*2.6))+') scale('+scale+')'
    rim.setAttribute('transform',center)
    face.setAttribute('transform',center+' matrix('+[c*front,-s*b*front,0,a,dx*front,dy*front].join(' ')+')')
  }
}

export function runDemo(display,name){
  display.replaceChildren()
  display.dataset.demo=name
  const stars=starfield(display)
  const object=name==='dplusplus'?bounce(display):spin(display,name==='btc')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const start=performance.now()
  let frame
  function render(now){
    const t=(now-start)/1000
    stars(t)
    object(t)
    if(!reduced)frame=requestAnimationFrame(render)
  }
  // Keep the demo mounted without drawing behind the other site views.
  function sync(){
    cancelAnimationFrame(frame)
    if(document.body.dataset.view==='home')render(performance.now())
  }
  window.addEventListener('hashchange',sync)
  render(start)
  return ()=>{
    window.removeEventListener('hashchange',sync)
    cancelAnimationFrame(frame)
    delete display.dataset.demo
  }
}
