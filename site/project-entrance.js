import {greetingMotion} from '../intro/greeting.js'

// Each sandbox receives its own tiny, self-contained entrance at build time.
const panel=document.querySelector('main .panel')
const art=document.querySelector('main .artwork')
const image=art.querySelector('img')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')

// A freshly inserted frame can inherit the parent's motion preference
// after parsing. Follow that change just as the artwork's media query does.
function greet(){
  panel.setAttribute('data-greeted','')
  const tracks=[]
  greetingMotion(panel,track=>tracks.push(track)).cascade()
  reduced.addEventListener('change',()=>tracks.forEach(track=>track.cancel()),{once:true})
}
if(reduced.matches)reduced.addEventListener('change',greet,{once:true})
else greet()

// Keep any sparkles with the art. Returning from a tool result shouldn't replay it.
async function reveal(){
  await image.decode?.().catch(()=>{})
  art.setAttribute('data-art-ready','')
}
art.addEventListener('animationend',event=>{
  if(event.target===art&&event.animationName==='soft-pop')art.setAttribute('data-seated','')
})
if(image.complete)reveal()
else image.addEventListener('load',reveal,{once:true})
