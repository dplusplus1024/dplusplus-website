import test from 'node:test'
import assert from 'node:assert/strict'
import {typeCell} from '../intro/dos.js'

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
  const full='1234567890123'
  type(rows,full)
  assert.deepEqual(lines(rows),[prompt+full,''])
  typeCell(rows,'Backspace')
  assert.deepEqual(lines(rows),[prompt+full.slice(0,-1)])
  enter(rows,'3')
  assert.deepEqual(lines(rows),[prompt+full,prompt])
})

test('old text scrolls out of memory and only the current line can launch a demo',()=>{
  const rows=[]
  type(rows,'x'.repeat(500))
  assert.equal(rows.length,6)
  assert.ok(rows.every(row=>row.cells.length<=17))
  assert.equal(enter(rows,'heart'),undefined)
  assert.equal(enter(rows,'hEaRt.ExE'),'heart')
  enter(rows,'cls')
  assert.deepEqual(lines(rows),[prompt])
  enter(rows,'exit')
  assert.deepEqual(rows,[])
})

test('the directory lists only the built-in demos and accepts their short names',()=>{
  const rows=[]
  typeCell(rows,'Enter')
  assert.deepEqual(lines(rows),[prompt])
  enter(rows,'DIR')
  const programs=lines(rows).slice(1,-1)
  assert.deepEqual(programs,['DPLUS.EXE','HEART.EXE','BTC.EXE','STARS.EXE'])
  for(const file of programs){
    const name=file.split('.')[0].toLowerCase()
    assert.equal(enter(rows,file),name)
    assert.equal(enter(rows,name),name)
  }
  assert.equal(enter(rows,'d++'),'dplus')
  assert.equal(enter(rows,'bitcoin'),'btc')
  assert.equal(enter(rows,'other.exe'),undefined)
})
