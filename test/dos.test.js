import test from 'node:test'
import assert from 'node:assert/strict'
import {typeCell} from '../intro/dos.js'
import {linkedCommand} from '../intro/command-link.js'
import {directory} from '../intro/utilities.js'

const prompt='C:\\>'
const lines=rows=>rows.map(row=>row.cells.join(''))
function type(rows,text){
  for(const char of text)typeCell(rows,char)
}
function enter(rows,command){
  type(rows,command)
  return typeCell(rows,'Enter')
}

test('command links run a single DOS line and handle spaces, plus signs and aliases',()=>{
  const cmd=query=>linkedCommand(new URLSearchParams(query))
  for(const [query,app] of [['ELIZA.EXE','eliza'],['pong','rally'],['hop','hop'],['d++','dplusplus'],['D%2B%2B','dplusplus']]){
    assert.equal(enter([],cmd('?cmd='+query)),app)
  }
  assert.deepEqual(enter([],cmd('cmd=whitepaper+3')),{name:'whitepaper',arg:'3'})
  assert.deepEqual(enter([],cmd('cmd=calc%201%2B2')),{name:'calc',arg:'1+2'})
  assert.equal(cmd('cmd=broadcast+demo'),'broadcast demo')
  assert.equal(cmd('cmd=decode.exe+deadbeef'),'decode.exe')
  assert.equal(cmd('cmd=BROADCAST+0011'),'BROADCAST')
  for(const query of ['','cmd=','cmd=ls&cmd=dir','cmd=hop%0Ahello','cmd=calc%201%0D2','cmd=eliza%00','cmd=dir;help','cmd='+'a'.repeat(105)]){
    assert.equal(cmd(query),'')
  }
})

test('the first character appears immediately and Backspace stops at the prompt',()=>{
  const rows=[]
  type(rows,'D++ ♥ ₿ <>/')
  assert.deepEqual(lines(rows),[prompt+'D++ ♥ ₿ <>/'])
  for(let i=0;i<25;i++)typeCell(rows,'Backspace')
  assert.deepEqual(lines(rows),[prompt])
  typeCell(rows,'Enter')
  typeCell(rows,'Backspace')
  assert.deepEqual(lines(rows),[prompt,prompt])
})

test('the cursor wraps, backs up and advances exactly once on a full line',()=>{
  const rows=[]
  const full='12345678901234'
  type(rows,full)
  assert.deepEqual(lines(rows),[prompt+full,''])
  typeCell(rows,'Backspace')
  assert.deepEqual(lines(rows),[prompt+full.slice(0,-1)])
  enter(rows,'4')
  assert.deepEqual(lines(rows),[prompt+full,'Bad command or','file name',prompt])
})

test('old text scrolls out of memory and only the current line can launch a demo',()=>{
  const rows=[]
  type(rows,'x'.repeat(500))
  assert.equal(rows.length,6)
  assert.ok(rows.every(row=>row.cells.length<=18))
  assert.equal(enter(rows,'heart'),undefined)
  type(rows,'x'+' '.repeat(120))
  assert.equal(enter(rows,'heart'),undefined)
  assert.equal(enter(rows,'hEaRt.ExE'),'heart')
  enter(rows,'cls')
  assert.deepEqual(lines(rows),[prompt])
})

test('exit and bye leave the prompt only as complete commands',()=>{
  for(const command of ['exit','EXIT','bye','  ByE ']){
    const rows=[]
    enter(rows,'ls')
    enter(rows,command)
    assert.deepEqual(rows,[])
    enter(rows,'goodbye')
    assert.equal(lines(rows).at(-1),prompt)
  }
})

test('the paged directory includes the original apps and accepts their short names',()=>{
  const rows=[]
  typeCell(rows,'Enter')
  assert.deepEqual(lines(rows),[prompt])
  assert.deepEqual(enter(rows,'DIR'),{name:'dir',arg:''})
  const programs=['DPLUSPLUS.EXE','HEART.EXE','BTC.EXE','ELIZA.EXE','RALLY.EXE','HOP.EXE']
  const names=directory.flatMap(page=>page.slice(1))
  for(const file of programs)assert.ok(names.includes(file.slice(0,-4).toLowerCase()))
  assert.equal(enter(rows,'pong'),'rally')
  assert.equal(enter(rows,'DOCTOR.EXE'),'doctor')
  for(const file of programs){
    const name=file.split('.')[0].toLowerCase()
    assert.equal(enter(rows,file),name)
    assert.equal(enter(rows,name),name)
  }
  assert.equal(enter(rows,'d++'),'dplusplus')
  assert.equal(enter(rows,'bitcoin'),'btc')
  assert.equal(enter(rows,'dPlUsPlUs.ExE'),'dplusplus')
  assert.equal(enter(rows,' dplusplus.exe'),'dplusplus')
  assert.equal(enter(rows,'  dplusplus.exe'),'dplusplus')
})

test('clear and CLS both leave a single fresh prompt and keep command history',()=>{
  for(const command of ['cls','CLS','clear','CLEAR','cLeAr']){
    const rows=[]
    enter(rows,'hello')
    enter(rows,command)
    assert.deepEqual(lines(rows),[prompt])
    typeCell(rows,'ArrowUp')
    assert.deepEqual(lines(rows),[prompt+command])
    typeCell(rows,'ArrowUp')
    assert.deepEqual(lines(rows),[prompt+'hello'])
  }
})

test('ls lists the same apps as DIR regardless of case',()=>{
  const directory=[]
  const listing=enter(directory,'DIR')
  for(const command of ['ls','LS','Ls','lS']){
    const rows=[]
    assert.deepEqual(enter(rows,command),listing)
    assert.equal(lines(rows).at(-1),prompt)
  }
})

test('unknown commands wrap the DOS error at a word boundary and leave a fresh prompt',()=>{
  for(const command of ['oops','dplus.exe','stars.exe','mempool.exe','tree','Qr.ExE hello','tor.exe','unrecognized-command','dplusplus.exe!']){
    const rows=[]
    assert.equal(enter(rows,command),undefined)
    assert.deepEqual(lines(rows).slice(-3),['Bad command or','file name',prompt])
    assert.ok(rows.every(row=>row.cells.length<=18))
    assert.equal(enter(rows,'heart'),'heart')
  }
})

test('blank input and built-in commands never report an error',()=>{
  for(const command of ['','   ','help','hello','whois','cls']){
    const rows=[]
    enter(rows,command)
    assert.ok(!lines(rows).includes('Bad command or'))
    if(command==='help')assert.deepEqual(lines(rows).slice(1,-1),['DIR   list apps','CLS   clear screen'])
    assert.equal(lines(rows).at(-1),prompt)
  }
})

test('Up recalls the most recent commands without executing, Down restores the draft',()=>{
  const rows=[]
  enter(rows,'HeLLo')
  enter(rows,'Whois')
  enter(rows,'Whois')
  enter(rows,'  ')
  type(rows,'CaLc 2*')
  const before=lines(rows)
  typeCell(rows,'ArrowDown')
  assert.deepEqual(lines(rows),before)
  typeCell(rows,'ArrowUp')
  assert.deepEqual(lines(rows),[...before.slice(0,-1),prompt+'Whois'])
  typeCell(rows,'ArrowUp')
  typeCell(rows,'ArrowUp')
  assert.equal(lines(rows).at(-1),prompt+'HeLLo')
  typeCell(rows,'ArrowDown')
  assert.equal(lines(rows).at(-1),prompt+'Whois')
  typeCell(rows,'ArrowDown')
  assert.deepEqual(lines(rows),before)
  assert.deepEqual(enter(rows,'3'),{name:'calc',arg:'2*3'})
})

test('a wrapped recall can be edited and run without changing the original entry',()=>{
  const rows=[]
  const command='NsLookup example.org AAAA'
  enter(rows,command)
  typeCell(rows,'ArrowUp')
  assert.equal(lines(rows).slice(-2).join(''),prompt+command)
  for(let i=0;i<3;i++)typeCell(rows,'Backspace')
  assert.deepEqual(typeCell(rows,'Enter'),{name:'nslookup',arg:'example.org A'})
  typeCell(rows,'ArrowUp')
  typeCell(rows,'ArrowUp')
  assert.equal(lines(rows).slice(-2).join(''),prompt+command)
  assert.deepEqual(typeCell(rows,'Enter'),{name:'nslookup',arg:'example.org AAAA'})
  const full='calc '+'1'.repeat(9)
  enter(rows,full)
  typeCell(rows,'ArrowUp')
  assert.deepEqual(lines(rows).slice(-2),[prompt+full,''])
  typeCell(rows,'ArrowDown')
  assert.equal(lines(rows).at(-1),prompt)
})

test('history is bounded, local to one prompt and discarded on exit',()=>{
  const rows=[],other=[]
  for(let n=0;n<35;n++)enter(rows,'block '+n)
  enter(other,'')
  typeCell(other,'ArrowUp')
  assert.equal(lines(other).at(-1),prompt)
  for(let n=0;n<40;n++)typeCell(rows,'ArrowUp')
  assert.equal(lines(rows).at(-1),prompt+'block 3')
  for(let n=0;n<40;n++)typeCell(rows,'ArrowDown')
  enter(rows,'bye')
  typeCell(rows,'Enter')
  typeCell(rows,'ArrowUp')
  assert.deepEqual(lines(rows),[prompt])
})

test('raw transaction and hex arguments are excluded from recall',()=>{
  const rows=[]
  for(const name of ['BRoadcast','deCode.exe','hexdump']){
    enter(rows,name+' private payload')
    typeCell(rows,'ArrowUp')
    assert.equal(lines(rows).at(-1),prompt+name)
    assert.equal(typeCell(rows,'Enter').arg,'')
  }
})
