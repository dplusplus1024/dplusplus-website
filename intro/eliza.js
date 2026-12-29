import {classicEliza,greeting} from './classic-eliza.js'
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

export function elizaSession(print,leave){
  let paper=['AI via OpenAI   ♥','CLASSIC = local',...wrap("Hi! I'm Eliza. What's your problem?")]
  let more=[],history=[],draft=[],pending,local,paging=false
  function show(key){
    const input=pending&&!draft.length?['ELIZA ...']:[]
    if(!paging&&!input.length){
      const cells=['>',' ',...draft]
      while(cells.length>=width)input.push(cells.splice(0,width).join(''))
      input.push(cells.join(''))
    }
    const rows=[...paper,...input].slice(-height).map(line=>({cells:[...line]}))
    if(paging)rows.at(-1).cells.push(' ','↓')
    print(rows,key,paging)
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
      more.unshift(tail.slice(at).join('').trim())
    }
    paper=[...paper,...lines].slice(-height)
    show()
  }
  function reply(text){
    more=wrap(text)
    if(more.length)page()
    else show()
  }
  async function send(text){
    const request=new AbortController()
    pending=request
    show()
    const timer=setTimeout(()=>request.abort(),8000)
    try{
      const response=await fetch('/api/eliza',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({turns:[...history,text]}),signal:request.signal
      })
      if(!response.ok)throw Error('Offline')
      const {reply:answer}=await response.json()
      if(typeof answer!=='string'||!answer.trim())throw Error('Empty reply')
      if(pending!==request)return
      pending=null
      history=[...history,text,answer].slice(-6)
      reply(answer.replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,'-'))
    }catch{
      if(pending!==request)return
      pending=null
      history=[]
      paper=['ELIZA 1977  LOCAL']
      local=classicEliza()
      answerLocally(text)
    }finally{
      clearTimeout(timer)
    }
  }
  function answerLocally(text){
    const answer=local(text)
    if(answer==='SHUT UP...')leave(answer)
    else reply(answer)
  }
  function type(key){
    if(key==='Escape')return leave()
    if(paging){
      if(key==='Enter'||key==='ArrowDown'||key===' ')return page()
      paging=false
      more=[]
    }
    if(key==='Backspace')draft.pop()
    else if(key==='Enter'){
      const text=draft.join('').trim()
      if(/^(exit|quit|bye)$/i.test(text))return leave()
      if(!text||pending)return
      draft=[]
      if(/^classic$/i.test(text)){
        local=classicEliza()
        history=[]
        paper=['ELIZA 1977  LOCAL']
        reply(greeting)
        return
      }
      paper=wrap('> '+text).slice(-4)
      if(local)answerLocally(text)
      else send(text)
      return
    }else if(draft.length<160)draft.push(key)
    show(key)
  }
  show()
  return {type,get paging(){return paging},stop(){
    paging=false
    pending?.abort()
    pending=null
    history=[]
    draft=[]
    paper=[]
    more=[]
  }}
}
