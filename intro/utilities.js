import {columns, height} from './pixel-type.js'
import {wrap} from './eliza.js'
import {localTool} from './local-tools.js'
import {networkTool} from './net-tools.js'
import {mempool} from './mempool.js'
import {drawQR} from './qr.js'
import {inspectHex, maxHex, broadcast} from './transaction.js'

export const directory=[
  ['PLAY','eliza','hop','rally','dplusplus'],
  ['BITCOIN','mempool','fees','block','convert'],
  ['WALLET','tx','decode','broadcast','qr'],
  ['NETWORK','ping','nslookup','tor','tree'],
  ['LOCAL','calc','hexdump','ver','whitepaper'],
  ['EXTRAS','heart','btc','help','exit']
]
const utilities=new Set(directory.slice(1,5).flatMap(page=>page.slice(1)).concat('dir','type'))
export function parseUtility(input){
  const [,command='',params='']=input.match(/^\s*(\S+)(?:\s+([\s\S]*))?$/)||[]
  const id=command.toLowerCase().replace(/\.exe$/,'')
  const name=id==='ls'?'dir':id==='whitepaper.txt'?'whitepaper':id
  if(utilities.has(name))return {name,arg:params}
}

const prompts={
  calc:['CALC.EXE','Try (21+3)*7'],
  hexdump:['HEXDUMP.EXE','Text to UTF-8 hex'],
  qr:['QR.EXE  / LOCAL','Text or URL?','Max 120 bytes'],
  nslookup:['Google DNS lookup','Public domain?','Try example.org'],
  convert:['CONVERT.EXE','Amount? Try $1','or ₿10000'],
  tx:['mempool.space','Public TX lookup','TXID?'],
  decode:['DECODE / LOCAL','Paste raw TX hex','No private keys','or type DEMO'],
  broadcast:['BROADCAST','Bitcoin mainnet','Signed TX hex only','No private keys','or type DEMO']
}

export function linesForPaper(text,chapter){
  const n=chapter.replace(/^whitepaper(?:\.txt)?\s*/i,'').trim()
  if(n && !/^(?:[1-9]|1[0-2])$/.test(n))return ['TYPE WHITEPAPER.TXT','or TYPE 1 to 12']
  const parts=text.replace(/\r/g,'').split(/(?=^(?:\d+\. [A-Z]|References$))/m)
  const start=n ? parts.findIndex(s=>s.startsWith(n+'. ')):0
  if(start<0)return ['Chapter not found']
  return parts.slice(start).join('').trim().split('\n')
}

// The pager reserves a separate line only for multi-screen results. Do not
// reflow short tabular output, such as the bytes and offsets of HEXDUMP.
export function pagesFor(lines){
  const rows=lines.flatMap(s=>[...s].length<=columns?[s]:wrap(s))
  if(rows.length<=height)return [rows]
  const pages=[]
  for(let i=0;i<rows.length;i+=height-1)pages.push(rows.slice(i,i+height-1))
  return pages
}

export function utilitySession({name,arg}, {display,machine,print,ready,quit,launch}){
  if(name==='mempool'){
    const pool=mempool(display,machine,ready,quit)
    return {...pool,tap:()=>pool.type('Enter'),type:key=>key.toLowerCase()==='x'?quit():pool.type(key)}
  }
  const controller=new AbortController()
  const {signal}=controller
  let phase, draft='', pages, page=0, tx, destination
  const active=()=>!signal.aborted
  const show=(lines,cursor=false)=>{
    if(active())print(lines.map(s=>({cells:[...s]})),null,!cursor)
  }
  function menu(){
    const [label,...names]=directory[page]
    const entries=names.map((id,i)=>{
      const file=id==='whitepaper'?'WHITEPAPER.TXT':id.toUpperCase()+(['help','exit'].includes(id)?'':'.EXE')
      return (i+1)+' '+file
    })
    show(['♥ '+label.padEnd(11)+(page+1)+'/'+directory.length,...entries,'1-4 RUN   ENTER ↓'])
  }
  function render(){
    const rows=pages[page]
    if(pages.length===1)return show(rows)
    const hint=page+1<pages.length?'NEXT ↓':tx?'REVIEW ↓':'END'
    const count=(page+1)+'/'+pages.length
    show([...rows,count.padEnd(columns-hint.length)+hint])
  }
  function output(lines,groups=false){
    if(!active())return
    phase='reader'
    pages=groups ? lines.flatMap(pagesFor) : pagesFor(lines)
    page=0
    render()
  }
  function ask(){
    const title=phase==='confirm'
      ? tx.demo
        ? ['DEMO / Offline','Nothing will be','sent. Practice','the last step.','Type SEND or X']
        : ['MAINNET / PUBLIC','mempool.space sees','IP + transaction.','Irreversible!','Type SEND or X']
      : prompts[name]
    let input=['> '+draft]
    if(phase!=='confirm' && ['decode','broadcast'].includes(name) && draft.length>16){
      input=[draft.length+' hex chars','Enter to review']
    }else{
      const chars=[...input[0]]
      input=[]
      while(chars.length>=columns)input.push(chars.splice(0,columns).join(''))
      input.push(chars.join(''))
    }
    show([...title,...input].slice(-height),true)
  }
  async function send(){
    const item=tx
    tx=null
    phase='busy'
    show([item.demo?'Practice run':'Sending once...'])
    try{output(await broadcast(item,signal))}
    catch{output(['Status unknown','Check your wallet'])}
  }
  async function run(value){
    phase='busy'
    if(name==='dir'){phase='menu';return menu()}
    if(name==='tor'){
      phase='tor'
      return show(['TOR / Check only','Use Tor Browser','to route via Tor.','Open Tor Project','connection check?','Y yes    N cancel'])
    }
    if(name==='decode'||name==='broadcast'){
      try{
        const item=inspectHex(value)
        if(name==='broadcast'&&item.eligible)tx=item
        const last=['Fee unknown','Signatures not','verified.']
        if(tx)last.push('Next to confirm','X cancels')
        else if(name==='broadcast')last.push('Cannot broadcast','Check signatures')
        else last.push('Local decode only')
        output([...item.review,last],true)
      }catch{output(['Invalid raw TX','Use complete hex','up to 100 kB.','Nothing sent.'])}
      return
    }
    if(name==='qr'){
      try{
        drawQR(display,value)
        phase='qr'
        machine.setAttribute('aria-description','QR code. Enter or tap to close.')
      }catch{output(['QR data too long','Max 120 bytes'])}
      return
    }
    if(name==='whitepaper'||name==='type'){
      show(['Reading disk...'])
      try{
        const response=await fetch('/whitepaper.txt',{signal})
        if(!response.ok||!response.headers.get('content-type')?.startsWith('text/plain'))throw Error()
        output(linesForPaper(await response.text(),value))
      }catch{output(['Disk read failed','Try again later'])}
      return
    }
    const local=localTool(name,value)
    if(local){
      if(name==='tree'){
        const hash=local.find(line=>line.startsWith('#'))
        if(hash){destination=hash;local.push('Enter to open')}
      }
      return output(local)
    }
    show([name.toUpperCase()+'.EXE',name==='nslookup'||value==='dns.google'?'Google DNS':'mempool.space','Connecting...'])
    try{output(await networkTool(name,value,signal))}
    catch{output(['No connection'])}
  }
  function append(text){
    if(phase!=='input')return
    const raw=name==='decode'||name==='broadcast'
    const next=draft+(raw?text.replace(/\s/g,''):text)
    if(next.length>(raw?maxHex:4096)){
      draft=''
      return output(['Input too long','Nothing sent.'])
    }
    draft=next
    ask()
  }
  function type(key){
    if(!active()||phase==='busy')return
    const next=key==='Enter'||key==='ArrowDown'||key==='ArrowRight'||key===' '
    const back=key==='ArrowUp'||key==='ArrowLeft'
    if(phase==='input'){
      if(key==='Enter'){
        const value=draft
        draft=''
        if(!value.trim())return quit()
        return run(value)
      }
      if(key==='Backspace'){draft=[...draft].slice(0,-1).join('');return ask()}
      if([...key].length===1)append(key)
      return
    }
    if(phase==='confirm'){
      if(key.toLowerCase()==='x')return quit()
      if(key==='Enter')return draft==='SEND'?send():quit()
      if(key==='Backspace')draft=draft.slice(0,-1)
      if(/^[a-z]$/i.test(key)&&draft.length<5)draft+=key.toUpperCase()
      return ask()
    }
    if(phase==='menu'){
      if(/^[1-4]$/.test(key))return launch(directory[page][Number(key)])
      if(back||next){
        page=(page+(back?-1:1)+directory.length)%directory.length
        return menu()
      }
    }
    if(phase==='tor'){
      if(key.toLowerCase()==='y')window.open('https://check.torproject.org/','_blank','noopener,noreferrer')
      return quit()
    }
    if(phase==='reader'){
      // Single-screen results have no previous page. Recall the command
      // right away, just as typing a letter starts the next command.
      if(key==='ArrowUp'&&pages.length===1&&!tx&&!destination)return launch('',key)
      if(back){page=Math.max(0,page-1);return render()}
      if(next){
        if(page+1<pages.length){page++;return render()}
        if(tx){phase='confirm';return ask()}
        if(destination){
          quit()
          location.hash=destination
          return
        }
        return quit()
      }
      if(tx)return key.toLowerCase()==='x'?quit():undefined
    }
    // Results don't swallow the first letter of the next command.
    if([...key].length===1&&key!==' ')return launch('',key)
    quit()
  }
  function tap(event){
    if(phase==='menu'){
      const {y}=new DOMPoint(event.clientX,event.clientY).matrixTransform(display.getScreenCTM().inverse())
      const row=Math.floor((y-30)/30)
      if(row>=1&&row<=4)return type(String(row))
    }
    if(phase==='reader'||phase==='menu'||phase==='qr')type('Enter')
  }
  if(prompts[name]&&!arg.trim()){phase='input';ask()}
  else run(arg)
  return {
    type,tap,paste:append,
    get editing(){return ['input','confirm','tor'].includes(phase)},
    stop(){controller.abort();tx=null;draft='';pages=null}
  }
}
