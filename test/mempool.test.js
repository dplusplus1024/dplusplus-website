import test from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate} from 'node:timers/promises'
import {mempool,snapshot} from '../intro/mempool.js'

const base='https://mempool.space/api/'
const txs=[{fee:100,vsize:200},{fee:45,vsize:10},{fee:120,vsize:40}]
const answer=data=>({ok:true,json:async()=>data})

test('the nine most recent transactions sort by ₿/vb without credentials', async t=>{
  const calls=[]
  const signal=new AbortController().signal
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    calls.push(url)
    assert.equal(options.signal,signal)
    assert.equal(options.credentials,'omit')
    assert.equal(options.referrerPolicy,'no-referrer')
    return answer(url.endsWith('height')?980001:[...txs,...txs,...txs,{fee:10000,vsize:1}])
  })
  assert.deepEqual(await snapshot(signal),{height:980001,rates:[4.5,4.5,4.5,3,3,3,.5,.5,.5]})
  assert.deepEqual(calls,[base+'blocks/tip/height',base+'mempool/recent'])
})

test('invalid quotes and network errors never become live data', async t=>{
  const read=t.mock.method(globalThis,'fetch',async url=>
    answer(url.endsWith('height')?1000000:[{fee:120,vsize:0}]))
  await assert.rejects(snapshot(),/Invalid transaction/)
  read.mock.mockImplementation(async()=>({ok:false}))
  await assert.rejects(snapshot(),/Unavailable/)
})

test('reduced motion, preview, block detection, suspended fetches and exit',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date']})
  const win=new EventTarget(),doc=new EventTarget(),motion=new EventTarget()
  const ctx={clearRect(){},fillRect(){}}
  motion.matches=true
  doc.createElementNS=()=>({setAttribute(){},append(){}})
  doc.createElement=()=>({style:{},getContext:()=>ctx})
  doc.querySelectorAll=()=>[]
  const globals={
    document:doc,window:win,matchMedia:()=>motion,
    MutationObserver:class {observe(){} disconnect(){}},
    cancelAnimationFrame(){},requestAnimationFrame(){assert.fail('Unexpected animation')}
  }
  Object.assign(globalThis,globals)
  t.after(()=>{for(const k of Object.keys(globals))delete globalThis[k]})
  let live=true,height=900000,description,offline=false
  const calls=[]
  t.mock.method(globalThis,'fetch',async (url,{signal})=>{
    calls.push(signal)
    if(offline)throw new Error('offline')
    if(!height)return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason)))
    return answer(url.endsWith('height')?height:txs)
  })
  const screen={replaceChildren(){},dataset:{}}
  const machine={setAttribute:(name,value)=>{description=value}}
  const app=mempool(screen,machine,()=>live)
  const wait=async ms=>{t.mock.timers.tick(ms);await setImmediate()}
  await wait(0)
  assert.match(description,/900000.*₿\/vb/)
  app.type('Enter')
  assert.match(description,/Illustrative/)
  await wait(4000)
  assert.doesNotMatch(description,/Illustrative/)
  height++
  await wait(26000)
  assert.match(description,/900001.*Illustrative/)
  height=0
  await wait(30000)
  live=false
  win.dispatchEvent(new Event('hashchange'))
  assert.equal(calls.at(-1).aborted,true)
  await wait(60000)
  assert.equal(calls.length,6)
  live=true
  offline=true
  win.dispatchEvent(new Event('hashchange'))
  await wait(0)
  assert.match(description,/Offline sample/)
  app.stop()
  win.dispatchEvent(new Event('pageshow'))
  await wait(100000)
  assert.equal(calls.length,8)
})
