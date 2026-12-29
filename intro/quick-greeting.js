import {greetingMotion} from './greeting.js'

// Run immediately after routing, before the artwork loader and the 3D player.
const root=document.documentElement
const opening=document.querySelector('[data-page=home] .opening')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const tracks=new Set()

function greet(){
  if(root.hasAttribute('data-boot')||reduced.matches){
    for(const track of tracks)track.cancel()
    tracks.clear()
    return
  }
  if(document.body.dataset.view!=='home'||opening.hasAttribute('data-greeted'))return
  opening.setAttribute('data-greeted','')
  greetingMotion(opening,track=>{
    tracks.add(track)
    track.onfinish=()=>tracks.delete(track)
  }).cascade()
}

if(root.hasAttribute('data-entrance')){
  greet()
  window.addEventListener('hashchange',greet)
  // Skip can fire before the player finishes downloading.
  new MutationObserver(greet).observe(root,{attributeFilter:['data-boot']})
  reduced.addEventListener('change',greet)
}
