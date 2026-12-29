import {classicEliza as basic1977,greeting as basicGreeting} from './classic-eliza.js'
import {doctor1966} from './doctor-1966.js'
import {columns as width,height} from './pixel-type.js'

// Wrap printed answers at spaces. The visitor's editable line wraps by
// character like DOS, so Backspace always removes just one character.
export function wrap(text){
  const lines=[]
  let line=''
  for(const word of text.trim().split(/\s+/)){
    if(line && [...line+' '+word].length>width){
      lines.push(line)
      line=''
    }
    if(line)line+=' '
    line+=word
    const cells=[...line]
    while(cells.length>width)lines.push(cells.splice(0,width).join(''))
    line=cells.join('')
  }
  if(line)lines.push(line)
  return lines
}

export function elizaSession(print,leave,mode='ai'){
  let paper=wrap("Hi! I'm Eliza. What's your problem?")
  let more=[],history=[],draft=[],pending,local,paging=false
  let failed='',retryAt=0
  let choice=mode==='menu'?3:0
  function menu(){
    const editions=['1966 ELIZA','1977 ELIZA','2027 ELIZA++']
    const options=editions.map((name,i)=>(choice===i+1?'> ':'  ')+(i+1)+') '+name)
    const lines=['Which Eliza?',...options,'','1-3 or Enter']
    print(lines.map(line=>({cells:[...line]})),null,true)
  }
  function choose(key){
    if(key==='Backspace')return leave()
    if(key==='ArrowUp'||key==='ArrowDown'){
      choice=(choice+(key==='ArrowUp'?1:0))%3+1
      return menu()
    }
    if(key!=='Enter'&&!/^[1-3]$/.test(key))return
    const edition=key==='Enter'?choice:Number(key)
    choice=0
    if(edition===3)return show()
    startLocal(edition===1?'classic':'basic')
  }
  function show(key){
    const thinking=!!pending&&!draft.length
    const input=thinking?['Eliza...']:[]
    if(!paging&&!input.length){
      const cells=['>',' ',...draft]
      while(cells.length>=width)input.push(cells.splice(0,width).join(''))
      input.push(cells.join(''))
    }
    const rows=[...paper,...input].slice(-height).map(line=>({cells:[...line]}))
    if(paging)rows.at(-1).cells.push(' ','↓')
    if(thinking)rows.at(-1).thinking=true
    print(rows,key,paging||thinking)
  }
  function page(){
    // A draft typed during the request can take several rows. If it would
    // cover any of this reply, let the next page return to the intact draft.
    if(!more.length){paging=false;return show()}
    const lines=more.splice(0,more.length>height?height:height-1)
    const inputRows=1+Math.floor((2+draft.length)/width)
    paging=more.length>0||lines.length+inputRows>height
    // Keep the arrow beside the text, even on a completely full row.
    const tail=[...lines.at(-1)]
    if(paging&&tail.length>width-2){
      const space=tail.lastIndexOf(' ')
      const at=space>0?space:width-2
      lines[lines.length-1]=tail.slice(0,at).join('')
      const carry=tail.slice(at).join('').trim()
      // Reflow a displaced word with the rest of the answer. A split token
      // must stay separate so we don't insert spaces inside it.
      if(space>0)more=wrap([carry,...more].join(' '))
      else more.unshift(carry)
    }
    paper=[...paper,...lines].slice(-height)
    show()
  }
  function reply(text){
    more=wrap(text)
    if(more.length)page()
    else show()
  }
  function busy(){
    return 'AI busy. '+Math.max(1,Math.ceil((retryAt-Date.now())/1000))+'s'
  }
  function startLocal(version,text){
    const basic=version==='basic'
    const {respond,greeting}=basic?{respond:basic1977(),greeting:basicGreeting}:doctor1966()
    local=respond
    history=[]
    failed=''
    retryAt=0
    paper=[]
    more=wrap(text?respond(text):greeting)
    // Only announce an automatic fallback during an existing conversation.
    if(text)more.unshift(basic?'ELIZA 1977  LOCAL':'ELIZA 1966  LOCAL')
    page()
  }
  function recover(text,response,timedOut){
    const reason=response?.headers.get('X-Eliza-Status')
    if(reason==='quota'||reason==='unconfigured'||[404,405].includes(response?.status)){
      return startLocal('classic',text)
    }
    // A failed exchange is never added to history or resent without consent.
    failed=text
    let status='AI unavailable'
    if(response?.status===429){
      const seconds=Number(response.headers.get('Retry-After'))
      retryAt=Date.now()+1000*(seconds>0&&seconds<=3600?seconds:10)
      status=busy()
    }else if(response?.status===401)status='Sign in again'
    else if(timedOut||reason==='timeout')status='AI timed out'
    else if(reason==='too-long')status='Reply too long'
    more=[status,'RETRY to resend','CLASSIC = local']
    page()
  }
  async function send(text){
    const request=new AbortController()
    pending=request
    show()
    const timer=setTimeout(()=>request.abort(),15000)
    let response,answer
    try{
      response=await fetch('/api/eliza',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({turns:[...history,text]}),signal:request.signal
      })
      if(!response.ok)throw Error('Offline')
      answer=(await response.json()).reply
      if(typeof answer!=='string'||!answer.trim())throw Error('Empty reply')
    }catch{
      if(pending!==request)return
      pending=null
      return recover(text,response,request.signal.aborted)
    }finally{
      clearTimeout(timer)
    }
    if(pending!==request)return
    pending=null
    history=[...history,text,answer].slice(-6)
    reply(answer.replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,'-'))
  }
  function answerLocally(text){
    const answer=local(text)
    if(answer==='SHUT UP...')leave(answer)
    else reply(answer)
  }
  function type(key){
    if(key==='Escape')return leave()
    if(choice)return choose(key)
    if(paging){
      if(key==='Enter'||key==='ArrowDown'||key===' ')return page()
      paging=false
      more=[]
    }
    if(key==='Backspace')draft.pop()
    else if(key==='Enter'){
      let text=draft.join('').trim()
      if(/^(exit|quit|bye)$/i.test(text))return leave()
      if(!text||pending)return
      if(/^(classic|basic)$/i.test(text)){
        draft=[]
        return startLocal(text.toLowerCase())
      }
      if(!local&&Date.now()<retryAt){
        more=[busy()]
        return page()
      }
      draft=[]
      if(failed&&/^retry$/i.test(text))text=failed
      failed=''
      paper=wrap('> '+text).slice(-4)
      if(local)answerLocally(text)
      else send(text)
      return
    }else if(draft.length<160)draft.push(key)
    show(key)
  }
  if(choice)menu()
  else if(mode==='classic')startLocal(mode)
  else show()
  return {type,get choosing(){return choice!==0},get paging(){return paging},stop(){
    paging=false
    pending?.abort()
    pending=null
    local=null
    failed=''
    history=[]
    draft=[]
    paper=[]
    more=[]
  }}
}
