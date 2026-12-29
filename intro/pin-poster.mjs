import {sway,pinGrid} from './pin-pulse.js'
import {enamel,heartPath,glintPath,pulse} from './heart.js'

export const star=(x,y,w,start)=>'<span class="hb-star" style="left:'+x+'%;top:'+y+'%;width:'+w+'%;animation-delay:'+start+'s"><svg viewBox="0 0 80 80"><path d="M40 0C44 33 47 36 80 40C47 44 44 47 40 80C36 47 33 44 0 40C33 36 36 33 40 0" fill="white"/></svg></span>'
// Match the view-space projection of each CPU lead. Only three lightweight
// sheets change opacity, not 168 separate animated paths.
function ring(index){
 let points=''
 for(let x=-8;x<=8;x++)for(let y=-8;y<=8;y++){
   if(Math.max(Math.abs(x),Math.abs(y))!==index)continue
   points+='M'+x+' '+y+'h.001'
 }
 // Composite just the ring's bounds. Keep the same tip coordinates even
 // when the glow follows the 3D package across the handoff.
 const side=(2*index+1)*pinGrid[0],origin=(1024-side)/2
 const bounds='inset:'+origin/10.24+'%;width:'+side/10.24+'%;height:'+side/10.24+'%'
 return '<svg class="hb-pin hb-ring-'+index+'" style="'+bounds+'" viewBox="'+[origin,origin,side,side].join(' ')+'"><g transform="matrix('+pinGrid.join(' ')+')" fill="none" stroke-linecap="round"><path d="'+points+'" stroke="#ffee9d" opacity=".42" stroke-width=".66"/><path d="'+points+'" stroke="#fffffa" stroke-width=".36"/></g></svg>'
}
export const aura='<span class="hb-aura"></span>'
export const pinLights=aura+[6,7,8].map(ring).join('')+star(28.38,33.787,8,.31)+star(68.915,66.21,7,1.25)+star(71.617,36.489,7.7,2.20)

// In the opening frame the 94 mm square spans the shorter camera axis.
// Project a true three-dimensional pin-grid package with the same camera
// basis as the mesh. The browser can composite it during shader setup.
const mm=x=>(x*100/94).toFixed(6)+'cqw'
const center=(n)=>50-50*n/94
function plane(){
  // Screen basis for local X, -Z and -Y from the orthographic camera.
  const k=94/(1024*2.54),x=26.611318*k,y=6.969430*k
  const a=-7.283555*k,b=26.523739*k
  const i=4.172692*94/(1024*5.05),j=7.314663*94/(1024*5.05)
  const z=Math.sqrt(1-i*i-j*j)
  return [x,y,-(x*i+y*j)/z,0,a,b,-(a*i+b*j)/z,0,i,j,z,0,0,0,0,1]
}
const wall=(axis,dir)=>{
  const cut=axis==='X'?dir===1:dir===-1
  const start=cut?'translate'+(axis==='X'?'X':'Y')+'('+mm(1.02)+') ':''
  return '<span class="pin-edge pin-'+axis+(cut?' pin-cut':'')+'" style="transform:'+start+'rotate'+axis+'('+dir*90+'deg) translateZ('+mm(22.16)+')"></span>'
}
// A single vector tile per layer keeps all 17 columns on the same grid
// as the lights. Repeating CSS gradients round each pin on small screens.
function pinSheet(stops){
  const gradient=stops.map(([color,offset])=>'<stop offset="'+offset+'%" stop-color="#'+color+'"/>').join('')
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 17 17"><defs>'+
    '<radialGradient id="metal">'+gradient+'</radialGradient>'+
    '<pattern id="pin" patternUnits="userSpaceOnUse" width="1" height="1">'+
    '<circle cx=".5" cy=".5" r=".5" fill="url(#metal)"/></pattern></defs>'+
    '<path fill="url(#pin)" fill-rule="evenodd" d="M0 0H17V17H0Z M3 3H14V14H3Z"/></svg>'
  return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")'
}
// Four interior slices keep the pins continuous even at maximum tilt.
const leads=[2.22,2.79,3.35,3.92,4.48,5.05].map((z,i,depths)=>
  '<span class="pin-array '+(i===0?'pin-collars':i===depths.length-1?'pin-ends':'')+'" style="transform:translateZ('+mm(z)+')"></span>').join('')
export const pinBody='<span class="pin-scene"><span class="pin-rig">'+
  wall('X',-1)+wall('X',1)+wall('Y',-1)+wall('Y',1)+
  '<span class="pin-edge pin-notch"></span><span class="pin-package"></span>'+leads+'<span class="pin-seal"></span>'+
  '<span class="pin-lights hb-fx">'+pinLights+'</span>'+
  '<span class="enamel"><svg viewBox="0 0 20 20"><g><path fill="'+enamel+'" d="'+heartPath+'"/><path fill="#fff" d="'+glintPath+'"/></g></svg></span>'+
  '</span></span>'

// The horizontal arc, the roll, and the turn share velocity. The chip
// lifts a touch at each turnaround before it swings back across center.
function curve(n,draw){
  const step=2*Math.PI/n
  return Array.from({length:n+1},(_,i)=>{
    const t=i*step,delta=Math.sin(t+step)-Math.sin(t)
    const a=step*Math.cos(t)/(3*delta),b=1-step*Math.cos(t+step)/(3*delta)
    return (i*100/n)+'%{transform:'+draw(-Math.sin(t))+';animation-timing-function:cubic-bezier(.333333,'+a.toFixed(6)+',.666667,'+b.toFixed(6)+')}'
  }).join('')
}
const swings=curve(8,v=>'translateX('+(100*sway.travel*v).toFixed(5)+'%) rotate('+(sway.degrees*v).toFixed(5)+'deg)')
const turns=curve(8,v=>'rotateY('+(sway.turn*v).toFixed(5)+'deg) matrix3d('+plane()+')')
export const pinCSS=`
.chip-cover{--pulse:${pulse.at(-1)[0]}s;--phrase:${sway.seconds}s;z-index:1}
.chip-cover .pin-lights,.chip-cover .hb-pin{position:absolute;inset:0;display:block;width:100%;height:100%}
.chip-cover .hb-star svg{display:block;width:100%;height:100%}
.hb-cpu.hb-pins{background:none}
.pin-scene,.pin-rig,.pin-rig>span{position:absolute;display:block;inset:0}
.pin-scene{container-type:inline-size}
.pin-rig{transform-style:preserve-3d;transform:matrix3d(${plane()})}
.pin-rig .pin-package,.pin-rig .pin-edge,.pin-rig .pin-array,.pin-rig .pin-seal{margin:auto}
.pin-rig .pin-package{width:${mm(44.45)};height:${mm(44.45)};transform:translateZ(${mm(2)});
  background:linear-gradient(122deg,#574092,#513680 68%,#4f3484);
  border-radius:${mm(.36)};clip-path:polygon(4.7% 0,100% 0,100% 100%,0 100%,0 4.7%);
  box-shadow:inset .12cqw .15cqw .33cqw #dec5ff69,inset -.13cqw -.1cqw .32cqw #2d226e75}
.pin-rig .pin-edge{border-radius:.29cqw;background:linear-gradient(90deg,#9783b9,#584479 85%,#604a8c)}
.pin-rig .pin-X{width:${mm(44.12)};height:${mm(4)};background:linear-gradient(180deg,#7867ad,#574993)}
.pin-rig .pin-Y{width:${mm(4)};height:${mm(44.12)}}
.pin-rig .pin-X.pin-cut{width:${mm(42.33)}}
.pin-rig .pin-Y.pin-cut{height:${mm(42.33)}}
.pin-rig .pin-notch{width:${mm(3.12)};height:${mm(4)};transform:translate(${mm(-21.15)},${mm(-21.15)}) rotate(-45deg) rotateX(90deg);background:#6751aa}
.pin-Y.pin-cut:after{content:"";position:absolute;inset:0;border-radius:inherit;background:#ebbaff;animation:pin-rim ${sway.seconds}s linear infinite}
@keyframes pin-rim{0%,50%,100%{opacity:0}58%{opacity:.2}62.5%{opacity:.48}67%,83%{opacity:.94}87.5%{opacity:.48}92%{opacity:.2}}
.pin-rig .pin-array{width:${mm(43.18)};height:${mm(43.18)};
  background:no-repeat center/100% 100% ${pinSheet([['ffe6ac',1],['bc7444',17],['8a4c28',20],['8a4c2800',24]])}}
.pin-rig .pin-collars{background-image:${pinSheet([['99522e',16],['ffc88a',34],['cb8448',41],['8a442f',47],['8a442f00',51]])}}
.pin-rig .pin-ends{background-image:${pinSheet([['ffedaf',3],['ebb870',14],['c87f44',21],['c87f4400',24]])}}
.pin-rig .pin-seal{width:${mm(26.6)};height:${mm(26.6)};transform:translateZ(${mm(2.76)});
  background:linear-gradient(145deg,#a36b4b,#805031);
  box-shadow:inset 0 0 0 .31cqw #392558,inset 0 0 0 .48cqw #f7bb78,inset 0 0 0 1.12cqw #9a5b36,inset 0 0 0 1.39cqw #d18c53;border-radius:.24cqw}
.pin-seal:before{content:"";position:absolute;inset:9.4%;background:linear-gradient(120deg,#a87978,#96734e 48%,#906846);box-shadow:inset .09cqw .11cqw .25cqw #ffcca095,0 0 .42cqw #58291157}
.pin-seal:after{content:"";position:absolute;inset:9.4%;background:linear-gradient(115deg,#c69f63,#c69b60);animation:pin-gold ${sway.seconds}s linear infinite}
@keyframes pin-gold{0%,50%,100%{opacity:.12}8%,42%,67%,83%{opacity:0}12.5%,37.5%{opacity:.31}17%,33%{opacity:.87}25%{opacity:1}55%,95%{opacity:.49}59%,91%{opacity:.43}75%{opacity:0}}
.pin-rig>.enamel{transform:translateZ(${mm(2.95)});animation:none;will-change:auto}
.pin-rig>.enamel svg{position:absolute;width:${mm(14)};height:${mm(14)};inset:0;margin:auto;transform-origin:center;animation:dplus-pulse var(--pulse) cubic-bezier(.33,0,.67,1) infinite}
.pin-rig>.pin-lights{transform:translateZ(${mm(5.06)})}
.chip-cover,.hb-pins{animation:pin-sway ${sway.seconds}s linear infinite}
.pin-rig{animation:pin-turn ${sway.seconds}s linear infinite}
.pin-scene{animation:pin-lift ${sway.seconds/2}s cubic-bezier(.364,0,.636,1) infinite}
@keyframes pin-sway{${swings}}
@keyframes pin-turn{${turns}}
@keyframes pin-lift{0%,100%{transform:translateY(0)}50%{transform:translateY(-${sway.hop*100}%)}}
.hb-star {position:absolute;aspect-ratio:1;display:block;opacity:0}
.hb-star{transform-origin:center;animation:hb-star var(--phrase) ease-in-out infinite}
@keyframes hb-star{0%,24%,100%{opacity:0;transform:translate(-50%,-50%) scale(.02) rotate(-28deg)}10%{opacity:1;transform:translate(-50%,-50%) scale(1.05) rotate(7deg)}}
.hb-aura {position:absolute;inset:31%;background:radial-gradient(closest-side,#ff9acc0a 15%,#ff6cad35 51%,transparent);animation:hb-aura var(--pulse) ease-out infinite}
@keyframes hb-aura {0%,78%,100%{opacity:.08;transform:scale(.8)}18%{opacity:.97;transform:scale(1.19)}35%{opacity:.45;transform:scale(.99)}42%{opacity:.76;transform:scale(1.06)}}
.hb-pin {opacity:0;animation:hb-pins var(--pulse) ease-in-out infinite}
.hb-ring-6 {animation-delay:.03s}
.hb-ring-7 {animation-delay:.126s}
.hb-ring-8 {animation-delay:.222s}
@keyframes hb-pins {0%,57%,100%{opacity:0}15%{opacity:1}29%{opacity:.25}38%{opacity:.52}}
[data-boot] [data-coast] .chip-cover{display:block;animation:none;transform-origin:0 0}
[data-coast] .pin-scene,[data-coast] .pin-rig,[data-coast] .pin-lights{animation:none;transform:none}
[data-coast=film] .pin-lights{transform:translate(.40749%,.71432%) matrix(${plane().filter((_,i)=>[0,1,4,5].includes(i)).join(',')},0,0)}
[data-coast] .pin-rig>span:not(.pin-lights){display:none}
[data-suspended] .chip-cover,[data-suspended] .chip-cover *{animation-play-state:paused}
@media(prefers-reduced-motion:reduce){.chip-cover,.hb-pins,.pin-rig,.pin-scene{animation:none}.pin-seal:after,.pin-Y.pin-cut:after{animation:none;opacity:0}}
`
