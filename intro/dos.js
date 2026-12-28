import {drawType} from './pixel-type.js'
import {runDemo} from './dos-demos.js'
import {elizaSession} from './eliza.js'

const programs=['dplusplus','heart','btc','eliza']
const help=['DIR   list apps','CLS   clear','EXIT  leave']
const prompt='C:\\>'
const columns=17,height=6

// Only the visible cells are kept. A continuation row can backspace into
// its previous row, but a fresh command can't erase the prompt above it.
export function typeCell(rows,key){
  function append(prefix){
    if(rows.length===height)rows.shift()
    rows.push({cells:[...prefix],start:prefix.length})
  }
  if(!rows.length){
    append(prompt)
    if(key==='Enter')return
  }
  const row=rows.at(-1)
  if(key==='Backspace'){
    if(!row.cells.length&&rows.length>1)rows.pop()
    const last=rows.at(-1)
    if(last.cells.length>last.start)last.cells.pop()
  }else if(key==='Enter'){
    // DPLUSPLUS.EXE fills the first row exactly, leaving the cursor on
    // an empty continuation. Read back to the prompt before dispatch.
    let first=rows.length-1
    while(first>0&&!rows[first].start)first--
    const input=rows.slice(first).map(r=>r.cells.slice(r.start).join('')).join('')
    // If the prompt has scrolled away, never run a command from a suffix.
    const command=rows[first].start?input.trim().toLowerCase():null
    // Enter just after an automatic line wrap starts on that empty line.
    if(!row.cells.length)rows.pop()
    if(command==='exit'){
      rows.length=0
      return
    }
    const program=command?.replace(/\.exe$/,'')
    const name=program==='d++'?'dplusplus':program==='bitcoin'?'btc':program
    const recognized=programs.includes(name)
    if(command==='cls')rows.length=0
    else if(command==='dir')programs.forEach(id=>append(id.toUpperCase()+'.EXE'))
    else if(command==='help')help.forEach(append)
    else if(command==='hello')append('Hello world! ♥')
    else if(command==='whois')append("Hi! I'm D++.")
    else if(command!==''&&!recognized){
      append('Bad command or')
      append('file name')
    }
    append(prompt)
    if(recognized)return name
  }else{
    row.cells.push(key)
    if(row.cells.length===columns)append('')
  }
}

export function installPrompt(machine,power,{keyAt,pressKey}){
  const picture=machine.querySelector('.picture')
  const display=document.createElementNS(picture.namespaceURI,'g')
  display.classList.add('dos')
  const rows=[]
  let timer,stopDemo,pad,chat
  function stop(){
    stopDemo?.()
    stopDemo=null
    chat?.stop()
    chat=null
    delete display.dataset.demo
  }
  function close(){
    stop()
    pad?.remove()
    pad=null
    clearTimeout(timer)
    rows.length=0
    display.replaceChildren()
    display.remove()
    machine.removeAttribute('data-typing')
    machine.removeAttribute('aria-description')
  }
  function ready(){
    return document.body.dataset.view==='home' && machine.dataset.power==='on' &&
      !document.documentElement.matches('[data-boot]:not([data-boot=lit])') && !document.hidden &&
      !document.querySelector('dialog[open]')
  }
  function print(lines,key){
    drawType(display,lines,key)
    machine.setAttribute('aria-description',lines.map(r=>r.cells.join('')).join('\n'))
  }
  function leaveChat(message){
    stop()
    rows.length=0
    if(message)rows.push({cells:[...message],start:message.length})
    rows.push({cells:[...prompt],start:prompt.length})
    print(rows)
  }
  function idle(){
    clearTimeout(timer)
    timer=setTimeout(close,chat?300000:30000)
  }
  function type(key){
    if(chat){
      chat.type(key)
      idle()
      return
    }
    if(key==='Escape')return close()
    const resume=stopDemo&&key==='Enter'
    stop()
    const demo=resume?null:typeCell(rows,key)
    if(!rows.length)return close()
    if(!display.isConnected){
      picture.append(display)
      machine.setAttribute('data-typing','')
    }
    if(demo==='eliza'){
      display.dataset.demo=demo
      chat=elizaSession(print,leaveChat)
    }else if(demo){
      stopDemo=runDemo(display,demo)
      machine.setAttribute('aria-description',demo+'.exe')
    }else print(rows,key)
    idle()
  }

  // Only a deliberate tap on Return brings up the phone keyboard. Keep
  // the caret at the glass so the visual viewport includes the display.
  function touchKeyboard(){
    if(pad?.isConnected){pad.focus({preventScroll:true});return}
    pad=document.createElement('textarea')
    pad.className='dos-input'
    pad.setAttribute('aria-label','Type on the computer')
    pad.tabIndex=-1
    pad.autocomplete='off'
    pad.autocapitalize='off'
    pad.setAttribute('autocorrect','off')
    pad.spellcheck=false
    // Give mobile Backspace something to delete even between keystrokes.
    const marker='\u200b'
    pad.value=marker
    pad.addEventListener('input',e=>{
      if(e.isComposing)return
      const text=pad.value.replace(marker,'')
      pad.value=marker
      if(!ready())return
      const keys=e.inputType==='deleteContentBackward'?['Backspace']:[...text.slice(-columns*height)]
      for(const ch of keys){
        const key=ch==='\n'?'Enter':ch
        type(key)
        pressKey?.({key})
        if(!pad)break
      }
    })
    machine.after(pad)
    pad.focus({preventScroll:true})
    pad.setSelectionRange(1,1)
  }

  // Let / launch site search until a line is in progress. Inside the
  // prompt it's an ordinary slash. Ctrl/Cmd+K still opens search.
  document.addEventListener('keydown',event=>{
    const {key,target}=event
    if(event.defaultPrevented||event.isComposing||event.metaKey||event.ctrlKey||event.altKey)return
    if(!key||!ready())return
    if(key==='Tab')return close()
    if(target===pad&&key==='Escape')return type(key)
    if(target.isContentEditable||target.closest?.('input,textarea,select,[role=textbox]'))return
    if(!rows.length&&['/',' ','Escape','Backspace'].includes(key))return
    if(!['Enter','Backspace','Escape'].includes(key)&&[...key].length!==1)return
    if((target!==machine||!rows.length)&&target.closest?.('button,a,summary')){
      if(key==='Enter'||key===' ')return
      machine.focus({preventScroll:true})
    }
    event.preventDefault()
    type(key)
    if(!event.repeat)pressKey?.(event)
  },true)

  // A keycap is part of the same button as the glass. Only intercept
  // real taps on a cap, or a tap to leave the prompt.
  machine.addEventListener('click',event=>{
    if(machine.dataset.power==='off')return close()
    if(!ready())return
    const key=event.detail&&keyAt?.(event)
    if(!key&&!rows.length)return
    event.stopImmediatePropagation()
    if(key==='Enter'&&(event.pointerType==='touch'||matchMedia('(pointer: coarse)').matches)){
      type(key)
      if(rows.length)touchKeyboard()
    }else if(key)type(key)
    else close()
  },true)
  // Keep the current image in the glass during the power-off collapse.
  power.addEventListener('click',()=>{
    if(!rows.length)return
    clearTimeout(timer)
    if(machine.dataset.power==='off'){
      chat?.stop()
      timer=setTimeout(close,330)
    }
    else close()
  })
  window.addEventListener('hashchange',close)
  window.addEventListener('pagehide',close)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)close()})
  return close
}
