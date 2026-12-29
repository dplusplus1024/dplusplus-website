import {keyLegends} from '../intro/legends.js'

const takes=[...document.querySelectorAll('.take')]
const scene=document.querySelector('#scene')
const choices=document.querySelector('.choices')
const narrow=matchMedia('(max-width:46rem)')
const play=document.querySelector('#play')
const slow=document.querySelector('#slow')
const ink=keyLegends()
let selected='all'

for(const take of takes){
  const name=take.querySelector('h2').textContent
  // Keep SVG fragments local to each monitor and mouse cord.
  const frame=document.createElement('template')
  frame.innerHTML=scene.innerHTML.replace(/(id="|href="#|url\(#)([\w-]+)/g,'$1'+take.id+'-$2')
  take.prepend(frame.content)
  const legends=ink.cloneNode()
  legends.getContext('2d').drawImage(ink,0,0)
  take.querySelector('.computer').append(legends)
  const replay=take.querySelector('.replay-one')
  replay.setAttribute('aria-label','Replay '+name)
  replay.onclick=()=>run([take])

  const solo=document.createElement('button')
  solo.className='solo'
  solo.textContent='View solo →'
  solo.setAttribute('aria-label','View '+name+' solo')
  solo.onclick=()=>{ show(take.id); replay.focus({preventScroll:true}) }
  take.append(solo)
  const choice=document.createElement('button')
  choice.textContent=name
  choice.dataset.show=take.id
  choices.append(choice)
}

function run(group=takes){
  if(!document.body.classList.contains('ready'))return
  for(const take of group)take.classList.remove('play')
  // Commit the reset once so simultaneous replays start on the same frame.
  void document.body.offsetWidth
  for(const take of group)if(!take.hidden)take.classList.add('play')
}

function show(id,animate=true){
  selected=narrow.matches && id==='all'?'pop':id
  const all=selected==='all'
  document.body.classList.toggle('single',!all)
  document.querySelector('footer').hidden=all
  play.querySelector('span').textContent=all?'Replay all':'Replay'
  for(const take of takes)take.hidden=!all && take.id!==selected
  for(const button of choices.children)button.setAttribute('aria-pressed',button.dataset.show===selected)
  if(animate)run()
}

choices.onclick=event=>{
  const id=event.target.dataset.show
  if(!id)return
  show(id)
  if(id==='all')play.focus({preventScroll:true})
}
play.onclick=()=>run()
slow.onclick=()=>{
  const half=slow.getAttribute('aria-pressed')!=='true'
  slow.setAttribute('aria-pressed',half)
  document.body.style.setProperty('--rate',half?2:1)
  run()
}
narrow.addEventListener('change',()=>show(selected,false))
show('all',false)

async function ready(){
  const images=[...document.querySelectorAll('.keepsake')]
  await Promise.all(images.map(image=>image.decode()))
  for(const shell of document.querySelectorAll('.crt-set')){
    shell.setAttribute('data-seated','')
    shell.setAttribute('data-art-ready','')
  }
  document.body.classList.add('ready')
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches)run()
}
ready().catch(()=>{
  document.querySelector('.takes').innerHTML='<a class="text-link" href="">Reload the computer ↻</a>'
})
