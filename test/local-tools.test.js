import test from 'node:test'
import assert from 'node:assert/strict'
import {localTool} from '../intro/local-tools.js'

test('CALC honors precedence, signs, powers, decimal precision and satoshi-sized counts',()=>{
  for (const [text,result] of [
    ['1+2*3',7], ['(1+2)*3',9], ['7%3',1], ['-2^2',-4], ['2^3^2',512],
    ['2^-2',.25], ['.1+.2',.3], ['21000000 * 1e8',2100000000000000]
  ]) assert.deepEqual(localTool('calc',text),['= '+result])
})

test('CALC rejects invalid syntax, division by zero and unsafe integers',()=>{
  for (const expr of ['1 2','1.2.3','1+','()','x','Object.keys(this)','2**3','2(3)']) {
    assert.deepEqual(localTool('calc',expr),['Syntax error'])
  }
  assert.deepEqual(localTool('calc','3/(3-3)'),['Divide by zero'])
  assert.deepEqual(localTool('calc','2^53'),['Integer too large'])
  assert.deepEqual(localTool('calc','-'.repeat(260)+'1'),['Max 256 characters'])
})

test('HEXDUMP keeps case and displays UTF-8, byte offsets and partial rows',()=>{
  assert.deepEqual(localTool('hexdump','D++ ♥'),[
    'UTF-8  7 bytes','000 442B2B20 D++ ','004 E299A5   ...'
  ])
  assert.deepEqual(localTool('hexdump','a'),['UTF-8  1 byte','000 61       a'])
  const rows=localTool('hexdump','x'.repeat(4096))
  assert.ok(rows.every(line=>line.length<=17))
  assert.equal(rows.at(-1),'FFC 78787878 xxxx')
  assert.deepEqual(localTool('hexdump','₿'.repeat(1500)),['Max 4096 bytes'])
})

test('TREE indexes the current project links by number, name, hash and DOS path',()=>{
  const entry={hash:'#sample-tool', querySelector:tag=>({
    textContent:tag==='strong'?'Sample Tool':'Explore a sample.'
  })}
  globalThis.document={querySelectorAll:selector=>{
    assert.equal(selector,'#projects a')
    return [entry]
  }}
  try {
    assert.equal(localTool('tree').at(-1),'01 Sample Tool')
    for (const path of ['1','01','SAMPLE TOOL','#sample-tool','C:\\PROJECTS\\sample-tool']) {
      assert.deepEqual(localTool('tree',path),['Sample Tool','Explore a sample.','#sample-tool'])
    }
    assert.equal(localTool('tree','0')[0],'Path not found')
  } finally {
    delete globalThis.document
  }
})
