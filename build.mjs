import {pinCSS,pinBody} from './intro/pin-poster.mjs'
import {build} from 'esbuild'
import {firstCut} from './intro/score.js'
import {pulse} from './intro/heart.js'
import {readFileSync,writeFileSync,mkdirSync,copyFileSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {dirname,resolve} from 'node:path'
process.chdir(dirname(fileURLToPath(import.meta.url)))
const read=f=>readFileSync(f,'utf8')
// Each sandboxed project needs its own copy of the shared footer styles.
const footerCSS=read('site/footer.css')
const entranceCSS=read('site/entrance.css')
const withStyles=html=>html.replace('</style>',()=>footerCSS+entranceCSS+'</style>')
const quickGreeting=await build({entryPoints:['intro/quick-greeting.js'],bundle:true,minify:true,write:false,format:'iife',target:'es2020'})
const base=withStyles(read('site/home.html'))
  .replace('/* QUICK GREETING */',()=>quickGreeting.outputFiles[0].text)
  .replace('</style>',()=>read('site/whois.css')+'</style>')
  .replace(/\/\* (ROUTER|ARTWORK|WHOIS|SEARCH|TICKER) \*\//g, (_,key) => read('site/'+key.toLowerCase()+'.js'))
const bundle=await build({entryPoints:['intro/player.js'],bundle:true,minify:true,write:false,metafile:true,format:'iife',target:'es2020',legalComments:'inline'})
const js=bundle.outputFiles[0].text
// Retain the notices for the transaction parser's dependencies.
const packages=new Set(Object.keys(Object.values(bundle.metafile.outputs)[0].inputs)
  .map(path=>path.match(/^node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0]).filter(Boolean))
const license=[read('intro/THREE-LICENSE.txt'),...Array.from(packages,dir=>{
  if(dir==='node_modules/three')return ''
  const file=readdirSync(dir).find(name=>/^license(\.md|\.txt)?$/i.test(name))
  if(file)return dir.slice(13)+'\n'+read(dir+'/'+file)
  throw Error('Missing license for '+dir)
})].join('\n').replaceAll('*/','* /')
// Keep the first paint independent of the 3D engine and the offline archive.
function poster(){
 return firstCut==='macro'?'<div class="chip-cover">'+pinBody+'</div>':''
}
const period=pulse.at(-1)[0]
const heartCSS='@keyframes dplus-pulse{'+pulse.map(([t,k])=>t/period*100+'%{transform:scale('+k+')}').join('')+'}.enamel{animation-duration:'+period+'s}'
const text=read('intro/intro.css')+heartCSS+pinCSS
const skip=`<button id="motion-skip" type="button" aria-label="Skip intro"><span>Skip<svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="m2 3 5 5-5 5m6-10 5 5-5 5"/></svg></span></button>`
const early=`<script>
// Resolve the quick entrance before even a cached computer can appear.
{
  const root=document.documentElement
  const previews=new Map([['#soft-pop','pop'],['#scan-in','scan']])
  const studies=new Map([['#entrances','/entrances.html'],['#greetings','/greetings.html'],['#search-study','/search-study.html']])
  function entrance(){
    if(studies.has(location.hash)){
      root.hidden=true
      location.replace(studies.get(location.hash))
      return
    }
    const preview=previews.get(location.hash)
    if(preview)root.dataset.entrance=preview
    // Both the site logo and the sandboxed project logos navigate to #home.
    // Reset before routing reveals Home, keeping the current entrance choice.
    if(preview||location.hash==='#home'){
      document.querySelector('.crt-set')?.removeAttribute('data-seated')
      document.querySelector('.opening')?.removeAttribute('data-greeted')
    }
  }
  root.dataset.entrance='pop'
  try{if(localStorage.getItem('dplusplus.entrance')==='scan')root.dataset.entrance='scan'}catch{}
  entrance()
  window.addEventListener('hashchange',entrance)
}
document.documentElement.toggleAttribute('data-highlight',new URLSearchParams(location.search).get('highlight')==='1')
if (!/[/]skip([.]html)?[/]?$/i.test(location.pathname) &&
    !new URLSearchParams(location.search).has('skip') &&
    !new URLSearchParams(location.search).get('cmd')?.trim() &&
    (!location.hash||location.hash==='#home')) {
  document.documentElement.dataset.boot='loading'
  document.documentElement.dataset.arrival=''
  // The Skip button can be painted while the player downloads.
  const skipEarly=e=>{
    const root=document.documentElement
    if(root.dataset.boot!=='loading')return
    if(e.type==='keydown'?e.key!=='Escape':!e.target.closest('#motion-skip'))return
    delete root.dataset.boot
    delete root.dataset.arrival
  }
  document.addEventListener('click',skipEarly)
  document.addEventListener('keydown',skipEarly)
  // Give the player the entire parse, even on a slow connection. If the
  // bundle failed to run, return the page to its normal interactive state.
  document.addEventListener('DOMContentLoaded',()=>{
    document.removeEventListener('click',skipEarly)
    document.removeEventListener('keydown',skipEarly)
    const root=document.documentElement
    if(root.dataset.boot==='loading'){delete root.dataset.boot;delete root.dataset.arrival}
  },{once:true})
}
</script>`
const film='<script type="application/json" id="baked-intro">'+read('intro/frames.json')+'</script>'
mkdirSync('dist/images',{recursive:true})
mkdirSync('dist/projects',{recursive:true})
const site=base
  .replaceAll('Turn on CRT','Turn on computer')
  .replaceAll('Turn off CRT','Turn off computer')
  .replace('</head>',()=>'<style>'+text+'</style>'+early+'</head>')
  .replace(/<body\b[^>]*>/,body=>body+skip)
  .replace('<main data-page="home">',()=>'<main data-page="home"><div data-build-stage aria-hidden="true">'+poster()+'</div>')
  .replace('</body>',()=> '<script>/*! '+license+' */\n'+js.replace(/<\/script/gi,'<\\/script')+'</script></body>')

writeFileSync('dist/index.html',site)

// Give the greeting study the real layout and controls, without loading
// any study code on ordinary visits or changing the saved entrance.
const greetingStudy=await build({entryPoints:['site/greetings.js'],bundle:true,minify:true,write:false,format:'esm',target:'es2020'})
const greetings=site
  .replace(early,()=>'<style>'+read('site/greetings.css')+'</style>')
  .replace('<div class="object-holder">','<div class="object-holder" data-entrance="pop">')
  .replace('<div class="crt-set">','<div class="crt-set" data-seated>')
  .replace('</body>',()=>'<script type="module">'+greetingStudy.outputFiles[0].text+'</script></body>')
writeFileSync('dist/greetings.html',greetings)

// Keep the motion auditions and playback controls off the regular site.
const searchStudy=site
  .replace('<title>D++</title>','<title>Search entrances · D++</title>')
  .replace(early,()=>'<style>'+read('site/search-study.css')+'</style><script>document.documentElement.dataset.entrance="pop";document.documentElement.dataset.searchStudy=""</script>')
  .replace('</body>',()=>'<script>'+read('site/search-study.js')+'</script></body>')
writeFileSync('dist/search-study.html',searchStudy)

// Keep the motion study separate from the homepage and the 3D player.
const study=await build({entryPoints:['site/entrances.js'],bundle:true,minify:true,write:false,format:'iife',target:'es2020'})
const studyHead=base.split('</head>')[0].replace('<title>D++</title>','<title>Computer entrances · D++</title>')
  .replace('.monitor #phosphor ','.monitor [id$="-phosphor"] ')
const [logo]=base.match(/<a class="logo"[\s\S]*?<\/a>/)
const [computer]=base.match(/<div class="crt-set">[\s\S]*?<\/div>/)
const studyBody=read('site/entrances.html')
  .replace('<!-- LOGO -->',()=>logo.replace('#home','/skip'))
  .replace('<!-- COMPUTER -->',()=>computer)
  .replace('/* STUDY */',()=>study.outputFiles[0].text)
writeFileSync('dist/entrances.html',studyHead+'<style>'+read('intro/intro.css')+'</style>'+studyBody)

copyFileSync('site/whitepaper.txt','dist/whitepaper.txt')
writeFileSync('dist/dplus-frames.html','<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'"><title>D++</title></head><body>'+film+'</body></html>')
for (const name of readdirSync('site/images')) {
  if (/^(computer|telephone|whois-glass|whois-logo|.+-thumb)\.webp$/.test(name)) copyFileSync('site/images/'+name,'dist/images/'+name)
}
// Fetch each document as inert text. Inline its artwork for the sandboxed
// srcdoc, preserving the original document's data-only image policy.
const projectEntrance=await build({entryPoints:['site/project-entrance.js'],bundle:true,minify:true,write:false,format:'iife',target:'es2020'})
for(const name of readdirSync('site/projects')) {
  if(!name.endsWith('.html'))continue
  const id=name.slice(0,-5)
  const doc=withStyles(read('site/projects/'+name))
    .replace('</main>',()=>'</main><script>'+projectEntrance.outputFiles[0].text+'</script>')
    .replace('../images/'+id+'.webp', () =>
      'data:image/webp;base64,'+readFileSync('site/images/'+id+'.webp').toString('base64'))
  writeFileSync('dist/projects/'+id+'.txt',doc)
}
console.log('Homepage',Buffer.byteLength(site),'bytes')
