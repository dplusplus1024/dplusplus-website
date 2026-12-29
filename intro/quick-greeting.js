import {greetingMotion} from './greeting.js'

// Run immediately after routing, before the artwork loader and the 3D player.
const root=document.documentElement
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const tracks=new Set()
let view

function remember(track){
  tracks.add(track)
  track.onfinish=()=>tracks.delete(track)
}

function showIndex(){
  const projects=document.querySelector('#projects')
  if(projects.hasAttribute('data-restored'))return
  const tools=document.querySelector('.tools')
  const {pop,lift}=greetingMotion(tools,remember)
  pop(tools.querySelector('h1'),75,400,.78)
  lift(tools.querySelector('[role=group]'),190,8)
  // An entrance for the visible rows only, with no animation on scroll.
  let delay=125
  for(const card of projects.children){
    if(card.getBoundingClientRect().top>=innerHeight)break
    pop(card,delay,360,.88)
    delay=Math.min(delay+35,335)
  }
}

function greet(){
  const next=document.body.dataset.view
  const blocked=root.hasAttribute('data-boot')||reduced.matches
  if(view!==next||blocked){
    for(const track of tracks)track.cancel()
    tracks.clear()
  }
  if(blocked){view=null;return}
  if(next===view&&next!=='home')return
  view=next
  if(view==='index')return showIndex()
  if(view==='detail')return // The project runs in its own sandbox.
  const panel=document.querySelector('main[data-page="'+view+'"] .panel')
  if(!panel||view==='home'&&panel.hasAttribute('data-greeted'))return
  if(view==='home')panel.setAttribute('data-greeted','')
  greetingMotion(panel,remember).cascade()
}

if(root.hasAttribute('data-entrance')){
  greet()
  window.addEventListener('hashchange',greet)
  // Skip can fire before the player finishes downloading.
  new MutationObserver(greet).observe(root,{attributeFilter:['data-boot']})
  reduced.addEventListener('change',greet)
}
