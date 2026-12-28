import {classicEliza,greeting} from './classic-eliza.js'

const width=17
const height=6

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
  let paper=['ELIZA.EXE       ♥','AI via OpenAI','CLASSIC = local','BYE = DOS','How do you do?']
  let more=[],history=[],draft=[],pending,local
  function show(key){
    const input=more.length?['Enter for more']:pending&&!draft.length?['ELIZA ...']:[]
    if(!input.length){
      const cells=['>',' ',...draft]
      while(cells.length>=width)input.push(cells.splice(0,width).join(''))
      input.push(cells.join(''))
    }
    print([...paper,...input].slice(-height).map(line=>({cells:[...line]})),key)
  }
  function page(){
    paper=[...paper,...more.splice(0,height-1)].slice(1-height)
    show()
  }
  function reply(text){
    more=wrap(text)
    page()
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
    if(more.length){
      if(key==='Enter'||key===' ')return page()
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
  return {type,stop(){
    pending?.abort()
    pending=null
    history=[]
    draft=[]
    paper=[]
    more=[]
  }}
}
