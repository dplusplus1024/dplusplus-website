import test from 'node:test'
import assert from 'node:assert/strict'
import {typeCell} from '../intro/dos.js'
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
  for(const command of ['oops','dplus.exe','stars.exe','unrecognized-command','dplusplus.exe!']){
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
    if(command==='help')assert.deepEqual(lines(rows).slice(1,-1),['DIR/LS  list apps','CTRL+C  quit app','CLS     clear','EXIT    leave'])
    assert.equal(lines(rows).at(-1),prompt)
  }
})
