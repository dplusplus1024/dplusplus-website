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
const withFooter=html=>html.replace('</style>',()=>footerCSS+'</style>')
const base=withFooter(read('site/home.html'))
  .replace('</style>',()=>read('site/whois.css')+'</style>')
  .replace(/\/\* (ROUTER|ARTWORK|WHOIS|SEARCH|TICKER) \*\//g, (_,key) => read('site/'+key.toLowerCase()+'.js'))
const bundle=await build({entryPoints:['intro/player.js'],bundle:true,minify:true,write:false,metafile:true,format:'iife',target:'es2020',legalComments:'inline'})
const js=bundle.outputFiles[0].text
// Retain the notices for the QR encoder and the transaction parser's dependencies.
const packages=new Set(Object.keys(Object.values(bundle.metafile.outputs)[0].inputs)
  .map(path=>path.match(/^node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0]).filter(Boolean))
const license=[read('intro/THREE-LICENSE.txt'),...Array.from(packages,dir=>{
  if(dir==='node_modules/three')return ''
  const file=readdirSync(dir).find(name=>/^license(\.md|\.txt)?$/i.test(name))
  if(file)return dir.slice(13)+'\n'+read(dir+'/'+file)
  if(dir==='node_modules/qrcode-generator'){
    const mit=read('node_modules/bitcoinjs-lib/LICENSE')
    const grant=mit.slice(mit.indexOf('Permission is hereby granted'))
    return 'QR Code Generator for JavaScript\nCopyright (c) 2009 Kazuhiko Arase\n'+grant
  }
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
document.documentElement.toggleAttribute('data-highlight',new URLSearchParams(location.search).get('highlight')==='1')
if (!/[/]skip([.]html)?[/]?$/i.test(location.pathname) &&
    !new URLSearchParams(location.search).has('skip') &&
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
copyFileSync('site/whitepaper.txt','dist/whitepaper.txt')
writeFileSync('dist/dplus-frames.html','<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'"><title>D++</title></head><body>'+film+'</body></html>')
for (const name of readdirSync('site/images')) {
  if (/^(computer|telephone|whois-glass|whois-logo|.+-thumb)\.webp$/.test(name)) copyFileSync('site/images/'+name,'dist/images/'+name)
}
// Fetch each document as inert text. Inline its artwork for the sandboxed
// srcdoc, preserving the original document's data-only image policy.
for(const name of readdirSync('site/projects')) {
  if(!name.endsWith('.html'))continue
  const id=name.slice(0,-5)
  const doc=withFooter(read('site/projects/'+name)).replace('../images/'+id+'.webp', () =>
    'data:image/webp;base64,'+readFileSync('site/images/'+id+'.webp').toString('base64'))
  writeFileSync('dist/projects/'+id+'.txt',doc)
}
console.log('Homepage',Buffer.byteLength(site),'bytes')
