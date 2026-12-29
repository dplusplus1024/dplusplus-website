import {columns,height,drawType,rowAt} from './pixel-type.js'
import {runDemo} from './dos-demos.js'
import {linkedCommand} from './command-link.js'
import {elizaSession} from './eliza.js'
import {games,playGame} from './arcade.js'
import {parseUtility,utilitySession} from './utilities.js'

const programs=['dplusplus','heart','btc','eliza','doctor',...Object.keys(games)]
const help=['DIR/LS  list apps','CTRL+C  quit app','CLS     clear','EXIT    leave']
const prompt='C:\\>'

// Recall belongs to one open prompt. Store arguments only for ordinary
// lookups and expressions. Raw hex and other payloads stay out of it.
const histories=new WeakMap()
const recallArgs=new Set(['block','calc','convert','nslookup','ping','tx','type','whitepaper'])
function commandLine(rows){
  let first=rows.length-1
  while(first>0&&!rows[first].start)first--
  // Never run or recall a suffix after its prompt has scrolled away.
  if(!rows[first].start)return {}
  const input=rows.slice(first).map(r=>r.cells.slice(r.start).join('')).join('')
  return {first,input}
}

// A continuation row can backspace into its previous row, but a fresh
// command can't erase the prompt above it.
export function typeCell(rows,key){
  function append(prefix){
    if(rows.length===height)rows.shift()
    rows.push({cells:[...prefix],start:prefix.length})
  }
  if(!rows.length){
    append(prompt)
    if(key==='Enter')return
  }
  if(key==='ArrowUp'||key==='ArrowDown'){
    const history=histories.get(rows)
    if(!history)return
    const next=history.index+(key==='ArrowUp'?-1:1)
    if(next<0||next>history.entries.length)return
    const {first,input}=commandLine(rows)
    if(input===undefined)return
    if(history.index===history.entries.length)history.draft=input
    history.index=next
    rows.length=first
    append(prompt)
    for(const ch of history.entries[next]??history.draft)typeCell(rows,ch)
    return
  }
  const row=rows.at(-1)
  if(key==='Backspace'){
    if(!row.cells.length&&rows.length>1)rows.pop()
    const last=rows.at(-1)
    if(last.cells.length>last.start)last.cells.pop()
  }else if(key==='Enter'){
    const {input}=commandLine(rows)
    const command=input?.trim().toLowerCase()
    // Enter just after an automatic line wrap starts on that empty line.
    if(!row.cells.length)rows.pop()
    if(command==='exit'||command==='bye'){
      histories.delete(rows)
      rows.length=0
      return
    }
    const utility=command&&parseUtility(input)
    const entries=histories.get(rows)?.entries||[]
    if(command){
      const entry=recallArgs.has(utility?.name)?input:input.trim().split(/\s/,1)[0]
      if(entry!==entries.at(-1))entries.push(entry)
      if(entries.length>32)entries.shift()
    }
    histories.set(rows,{entries,index:entries.length,draft:''})
    if(utility){append(prompt);return utility}
    const program=command?.replace(/\.exe$/,'')
    const name=program==='d++'?'dplusplus':program==='bitcoin'?'btc':program==='pong'?'rally':program
    const recognized=programs.includes(name)
    if(command==='cls')rows.length=0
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
  let powerTimer,stopDemo,pad,chat,game,utility,scrubTimer

  // A tap advances once. Hold to skim the paper at a consistent speed,
  // independent of the keyboard's repeat rate. Never queue an extra exit.
  function stopScrub(){clearTimeout(scrubTimer)}
  function scrub(){
    if(!ready()||!utility?.canScrub())return
    utility.type('ArrowDown')
    if(utility.canScrub())scrubTimer=setTimeout(scrub,75)
  }
  window.addEventListener('keyup',e=>{if(e.key==='ArrowDown')stopScrub()},true)
  window.addEventListener('blur',stopScrub)
  window.addEventListener('hashchange',stopScrub)
  document.addEventListener('visibilitychange',stopScrub)

  function stop(){
    stopScrub()
    utility?.stop()
    utility=null
    game?.stop()
    game=null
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
    clearTimeout(powerTimer)
    histories.delete(rows)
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
  function print(lines,key,hideCursor=false){
    drawType(display,lines,key,hideCursor)
    machine.setAttribute('aria-description',lines.map(r=>r.cells.join('')).join('\n'))
  }
  function returnToPrompt(message){
    stop()
    const history=histories.get(rows)
    if(history){
      history.index=history.entries.length
      history.draft=''
    }
    rows.length=0
    if(message)rows.push({cells:[...message],start:message.length})
    rows.push({cells:[...prompt],start:prompt.length})
    print(rows)
  }
  function launch(name,key){
    returnToPrompt()
    if(key)return type(key)
    for(const ch of name)typeCell(rows,ch)
    type('Enter')
  }
  function type(key){
    if(utility){
      if(key==='Escape'||key==='Backspace'&&!utility.editing)return returnToPrompt()
      return utility.type(key)
    }
    if(game){
      if(key==='Escape')return returnToPrompt()
      game.key(key,true)
      game.key(key,false)
      return
    }
    if(chat)return chat.type(key)
    if(key==='Escape')return close()
    const resume=stopDemo&&key==='Enter'
    stop()
    const demo=resume?null:typeCell(rows,key)
    if(!rows.length)return close()
    if(!display.isConnected){
      picture.append(display)
      machine.setAttribute('data-typing','')
    }
    if(demo?.name){
      display.dataset.demo=demo.name
      utility=utilitySession(demo,{display,print,quit:returnToPrompt,launch})
      if(!utility.editing)pad?.blur()
    }else if(demo==='eliza'||demo==='doctor'){
      display.dataset.demo='eliza'
      chat=elizaSession(print,returnToPrompt,demo==='doctor'?'classic':'menu')
      if(chat.choosing)pad?.blur()
    }else if(demo&&Object.hasOwn(games,demo)){
      pad?.remove()
      pad=null
      game=playGame(display,demo,machine,ready,keyAt)
      const controls=demo==='hop'?'Tap or press Space to jump twice.':'Move with the arrow keys, W and S, or drag on the screen.'
      machine.setAttribute('aria-description',demo+'.exe. '+controls+' P pauses. Escape quits.')
    }else if(demo){
      stopDemo=runDemo(display,demo)
      machine.setAttribute('aria-description',demo+'.exe')
    }else print(rows,key)
  }

  // Pasting raw hex must not pass through the six-row prompt buffer.
  // Treat clipboard text as data, never as Enter, a command or confirmation.
  function paste(text){
    if(utility){utility.paste?.(text);return}
    if(chat||game||stopDemo||!rows.length)return
    const {input:prefix}=commandLine(rows)
    if(prefix===undefined)return
    if(/^\s*(?:broadcast|decode|hexdump)(?:\.exe)?\s+$/i.test(prefix)){
      type('Enter')
      utility?.paste?.(text)
      return
    }
    const line=text.replace(/[\r\n]+/g,' ')
    if(line.length+prefix.length+prompt.length>=columns*height)return returnToPrompt('Start tool first')
    for(const ch of line)type(ch)
  }
  document.addEventListener('paste',event=>{
    if(!rows.length||!ready()||event.defaultPrevented||!event.clipboardData)return
    if(event.target!==pad&&(event.target.isContentEditable||event.target.closest?.('input,textarea,select,[role=textbox]')))return
    if(chat){
      if(chat.choosing)return event.preventDefault()
      if(event.target===pad)return
      event.preventDefault()
      for(const ch of event.clipboardData.getData('text/plain').replace(/[\r\n]+/g,' ').slice(0,columns*height))chat.type(ch)
      return
    }
    event.preventDefault()
    paste(event.clipboardData.getData('text/plain'))
  })

  // Keep the phone keyboard's caret at the glass so the visual viewport
  // still includes the display when a visitor returns to a conversation.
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
      // WebKit can send a trailing input event to the detached keyboard
      // after a pasted command closes DOS or launches a game.
      if(e.isComposing||e.currentTarget!==pad)return
      const text=pad.value.replace(marker,'')
      pad.value=marker
      if(!ready()||chat?.choosing)return
      if(!chat&&(e.inputType==='insertFromPaste'||text.length>1))return paste(text)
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
    if(!event.repeat)stopScrub()
    if(event.defaultPrevented||event.isComposing||event.metaKey||event.altKey)return
    if(!key||!ready())return
    if(key==='Tab')return game?.pause()
    if(target!==pad&&(target.isContentEditable||target.closest?.('input,textarea,select,[role=textbox]')))return
    if(event.ctrlKey){
      // Reserve Ctrl+C for a running program. Leave ordinary copy alone.
      if(event.shiftKey||key.toLowerCase()!=='c'||(!chat&&!stopDemo&&!game&&!utility))return
      if(target!==pad&&target.closest?.('form'))return
      if(document.getSelection()?.isCollapsed===false||(target===pad&&pad.selectionStart!==pad.selectionEnd))return
      event.preventDefault()
      return returnToPrompt()
    }
    if(game){
      if(target!==machine&&target.closest?.('button,a,summary,form'))return
      if(!['Enter','Escape','ArrowUp','ArrowDown',' '].includes(key)&&key.length!==1)return
      event.preventDefault()
      if(event.repeat)return
      if(key==='Escape')return returnToPrompt()
      game.key(key,true)
      pressKey?.(event)
      return
    }
    if(utility && (['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Escape'].includes(key)||
        (target!==pad&&(key==='Enter'||key===' '||key==='Backspace')))){
      if(target!==machine&&target!==pad&&target.closest?.('button,a,summary,form'))return
      event.preventDefault()
      if(!event.repeat||key==='Backspace')type(key)
      if(!event.repeat&&key==='ArrowDown'&&utility?.canScrub())scrubTimer=setTimeout(scrub,340)
      return
    }
    if(target===pad&&key==='Escape')return type(key)
    if(chat?.choosing&&(key==='ArrowUp'||key==='ArrowDown')){
      if(target!==machine&&target!==pad&&target.closest?.('button,a,summary,form'))return
      event.preventDefault()
      return type(key)
    }
    if(key==='ArrowDown'&&chat?.paging){
      event.preventDefault()
      return type(key)
    }
    if(rows.length&&!chat&&!stopDemo&&(key==='ArrowUp'||key==='ArrowDown')){
      if(target!==machine&&target!==pad&&target.closest?.('button,a,summary,form'))return
      event.preventDefault()
      return type(key)
    }
    if(target===pad)return
    // Holding Enter through EXIT or BYE must not reopen DOS or click the CRT.
    if(!rows.length&&key==='Enter'&&event.repeat){
      if(target===machine)event.preventDefault()
      return
    }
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

  // Use the fixed glass, not the picture that scales up as the CRT wakes.
  function onGlass(event){
    const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(picture.parentElement.getScreenCTM().inverse())
    return machine.querySelector('#crt-glass path').isPointInFill(point)
  }
  machine.addEventListener('click',event=>{
    if(machine.dataset.power==='off')return close()
    if(!ready())return
    const key=event.detail&&keyAt?.(event)
    // Only idle clicks reach the screensaver. The mouse still depresses on
    // pointerdown, independently of what is running on the computer.
    if(!key&&!rows.length)return
    event.stopImmediatePropagation()
    const touch=event.pointerType==='touch'||matchMedia('(pointer: coarse)').matches
    if(game){
      // A drag can end over the case or keyboard. It's still a game input.
      if(event.detail&&game.fromGlass)return
      if(key)type(key)
      return
    }
    if(!key&&event.detail&&onGlass(event)){
      if(utility){
        utility.tap?.(event)
        if(touch&&(utility?.editing||chat&&!chat.choosing))touchKeyboard()
        return
      }
      if(chat?.choosing){
        const row=rowAt(display,event)
        if(row>=1&&row<=3){
          type(String(row))
          if(touch)touchKeyboard()
        }
        return
      }
      if(chat?.paging)return type('ArrowDown')
      if(touch&&!stopDemo)touchKeyboard()
      return
    }
    if(key==='Enter'&&touch){
      type(key)
      if(rows.length&&!game&&!chat?.choosing&&!chat?.paging&&(!utility||utility.editing))touchKeyboard()
    }else if(key){
      type(key)
      if(touch&&utility?.editing)touchKeyboard()
    }
  },true)
  // Keep the current image in the glass during the power-off collapse.
  power.addEventListener('click',()=>{
    if(!rows.length)return
    clearTimeout(powerTimer)
    if(machine.dataset.power==='off'){
      chat?.stop()
      utility?.stop()
      powerTimer=setTimeout(close,330)
    }
    else close()
  })
  // The CRT belongs to this document. Keep its RAM across focus changes,
  // site views and Back/Forward restores. No transcript goes into storage.
  window.addEventListener('pagehide',event=>{if(!event.persisted)close()})
  // Back must not interrupt a program or draft.
  function shortcut(){
    if(utility||game||chat||stopDemo||machine.dataset.power==='off')return
    if(rows.length&&rows.at(-1).cells.join('')!==prompt)return
    if(location.hash==='#dos')launch('dir')
    if(location.hash==='#eliza')launch('eliza')
    if(location.hash==='#doctor')launch('doctor')
  }
  window.addEventListener('hashchange',shortcut)
  // Only run a query on arrival. Navigating back to Home keeps the session.
  const initial=(!location.hash||location.hash==='#home')&&linkedCommand(new URLSearchParams(location.search))
  if(initial)launch(initial)
  else shortcut()
  return close
}
