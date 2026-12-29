// Interpreter for the published January 1966 DOCTOR script. The matcher,
// keyword stack and SLIP memory selection follow Anthony & Max Hay's CC0
// reconstruction, https://github.com/anthay/ELIZA (see doctor-script.js).
import script from './doctor-script.js'

// The script is data. Only its fixed list forms are parsed, never user input.
function readDoctor(){
  const forms=[],stack=[forms]
  for(const token of script.replace(/;.*/g,'').match(/[()=*/]|[^\s()=*/]+/g)){
    if(token==='('){
      const list=[]
      stack.at(-1).push(list)
      stack.push(list)
    }else if(token===')')stack.pop()
    else stack.at(-1).push(token)
  }
  const rules=new Map(),tags=new Map()
  let memory,none
  for(const [key,...parts] of forms.slice(2)){ // skip greeting and START
    if(!key)break
    if(key==='MEMORY'){
      const [trigger,...choices]=parts
      memory={trigger,choices:choices.map(line=>{
        const split=line.indexOf('=')
        return {pattern:line.slice(0,split),reply:line.slice(split+1)}
      })}
      continue
    }
    const rule={rank:0,patterns:[]}
    for(let i=0;i<parts.length;i++){
      const item=parts[i]
      if(item==='=')rule.substitute=parts[++i]
      else if(item==='DLIST')tags.set(key,parts[++i].slice(1))
      else if(typeof item==='string')rule.rank=Number(item)
      else if(item[0]==='=')rule.link=item[1]
      else rule.patterns.push(item)
    }
    if(key==='NONE')none=rule
    else rules.set(key,rule)
  }
  return {greeting:forms[0].join(' '),rules,tags,memory,none}
}

function matches(term,word,tags){
  if(!Array.isArray(term))return term===word
  const [kind,...list]=term
  if(kind==='/')return list.some(tag=>tags.get(word)?.includes(tag))
  // SLIP's YMATCH compared six-character machine words for (* ...) lists.
  return list.some(item=>item.match(/.{1,6}/g).includes(word.slice(0,6)))
}

// Each 0 captures the shortest span that permits the rest to match.
// Literal and tagged words also count toward the script's 1-based indexes.
function decompose(pattern,words,tags){
  function scan(i,start){
    if(i===pattern.length)return start===words.length?[]:null
    const part=pattern[i]
    if(part==='0'){
      if(i===pattern.length-1)return [words.slice(start)]
      for(let end=start;end<=words.length;end++){
        const tail=scan(i+1,end)
        if(tail)return [words.slice(start,end),...tail]
      }
    }else if(start<words.length&&matches(part,words[start],tags)){
      const tail=scan(i+1,start+1)
      if(tail)return [[words[start]],...tail]
    }
    return null
  }
  return scan(0,0)
}

function assemble(template,captures){
  return template.flatMap(word=>/^\d+$/.test(word)?captures[Number(word)-1]:word)
}

// The four MEMORY replies were chosen by the IBM 7094's mid-square
// operation on the last six-byte chunk, space-padded in Hollerith code.
const hollerith="0123456789\0='\0\0\0" + "+ABCDEFGHI\0.)\0\0\0" +
  "-JKLMNOPQR\0$*\0\0\0" + " /STUVWXYZ\0,(\0\0\0"
function memoryIndex(word){
  const bytes=new TextEncoder().encode(word)
  const start=Math.floor((bytes.length-1)/6)*6
  let value=0n
  for(let i=start;i<start+6;i++){
    const byte=bytes[i]??32
    const code=byte?hollerith.indexOf(String.fromCharCode(byte)):-1
    value=(value<<6n)|BigInt(code<0?byte&63:code)
  }
  value&=0x7ffffffffn
  return Number((value*value>>34n)&3n)
}

function clause(input,rules){
  const tokens=input.toUpperCase().replace(/’/g,"'").replace(/[‘\x60"«»‚‛“”„‟‹›¡¿]/g,' ')
    .replace(/[!?]/g,'.').replace(/[:;–—]/g,',').match(/[.,]|[^\s.,]+/g)||[]
  const words=[],keys=[]
  let highest=0
  for(const word of tokens){
    if(word==='.'||word===','||word==='BUT'){
      if(keys.length)break
      words.length=0
      continue
    }
    const rule=rules.get(word)
    if(rule&&(rule.patterns.length||rule.link)){
      if(rule.rank>highest){
        highest=rule.rank
        keys.unshift(word)
      }else keys.push(word)
    }
    words.push(rule?.substitute||word)
  }
  return {words,keys}
}

let doctor
export function doctor1966(){
  doctor??=readDoctor()
  const {greeting,rules,tags,memory,none}=doctor
  // Only the immutable grammar is shared. Each conversation has its own
  // reply positions, four-turn counter and queue of remembered phrases.
  const cursors=new Map(),memories=[]
  let limit=1
  function respond(input){
    let {words,keys}=clause(input,rules)
    limit=limit%4+1
    if(!keys.length&&limit===4&&memories.length)return memories.shift()
    for(let step=0;step<500;step++){
      const key=keys.shift()
      const rule=key?rules.get(key):none
      if(key===memory.trigger){
        const {pattern,reply}=memory.choices[memoryIndex(words.at(-1))]
        const capture=decompose(pattern,words,tags)
        if(capture)memories.push(assemble(reply,capture).join(' '))
      }
      let link=rule.link,matched=false
      for(const [pattern,...replies] of rule.patterns){
        const capture=decompose(pattern,words,tags)
        if(!capture)continue
        matched=true
        const index=cursors.get(pattern)||0
        const reply=replies[index]
        cursors.set(pattern,(index+1)%replies.length)
        if(reply[0]==='NEWKEY')link=null
        else if(reply[0]==='=')link=reply[1]
        else if(reply[0]==='PRE'){
          words=assemble(reply[1],capture)
          link=reply[2][1]
        }else return assemble(reply,capture).join(' ')
        break
      }
      if(link)keys.unshift(link)
      else if(!matched)break
    }
    return ['PLEASE CONTINUE','HMMM','GO ON , PLEASE','I SEE'][limit-1]
  }
  return {greeting,respond}
}
