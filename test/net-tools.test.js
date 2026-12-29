import test from 'node:test'
import assert from 'node:assert/strict'
import {networkTool} from '../intro/net-tools.js'

const api='https://mempool.space/api/'
const id='ab'.repeat(32)
function replies(t,...responses){
  const urls=[]
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(options.credentials,'omit')
    assert.equal(options.redirect,'error')
    assert.equal(options.referrerPolicy,'no-referrer')
    assert.equal(options.cache,'no-store')
    assert.ok(options.signal instanceof AbortSignal)
    urls.push(url)
    const data=responses.shift()
    return data instanceof Response ? data : Response.json(data)
  })
  return urls
}

test('only fixed ping targets, public hostnames and validated IDs reach the network',async t=>{
  const urls=replies(t)
  for (const [name,arg] of [['ping','localhost'],['ping','mempool.space/other'],['nslookup','http://example.org'],
    ['nslookup','my.onion.'],['nslookup','localhost'],['nslookup','example.org ANY'],['nslookup','q&o=1.com'],
    ['tx',id+'ab'],['tx','../'],['block','01junk'],['block','-3'],['convert','0.01 sats'],['convert','1e10'],
    ['convert','₿1 BTC'],['convert','₿1.5'],['convert','₿1,20'],['convert','₿3 USD']]){
    await networkTool(name,arg)
  }
  assert.deepEqual(urls,[])
})

test('convert sends only the price request and rounds to the nearest sat',async t=>{
  const urls=replies(t,{USD:50000},{USD:50000},{USD:50000})
  assert.ok((await networkTool('convert','$1')).includes('~₿2,000'))
  assert.ok((await networkTool('convert','0.00000001 BTC')).includes('<$0.01'))
  assert.ok((await networkTool('convert','10000')).includes('~$5.00'))
  assert.deepEqual(urls,Array(3).fill(api+'v1/prices'))
})

test('the ₿ prefix, grouped amounts and older inputs convert at the same scale',async t=>{
  const urls=replies(t,...Array(5).fill({USD:50000}))
  const one=await networkTool('convert','₿1')
  assert.ok(one.includes('₿1') && one.includes('0.00000001 BTC'))
  assert.deepEqual(await networkTool('convert','1 sat'),one)
  assert.deepEqual(await networkTool('convert','₿10,000'),await networkTool('convert','10000 sats'))
  assert.ok((await networkTool('convert','21000000 BTC')).includes('₿2100000000000000'))
  assert.deepEqual(urls,Array(5).fill(api+'v1/prices'))
})

test('genesis, tip and transaction results use validated hashes and virtual sizes',async t=>{
  const first={id,height:0,timestamp:1231006505,tx_count:1,size:285}
  const urls=replies(t,new Response(id),first,new Response(id),{...first,height:900000},
    {txid:id,status:{confirmed:false},weight:561,fee:282,vin:[{}],vout:[{}]})
  assert.ok((await networkTool('block','0')).includes('2009-01-03 18:15Z'))
  assert.ok((await networkTool('block')).includes('Block 900,000'))
  const tx=await networkTool('tx',id.toUpperCase())
  assert.ok(tx.includes('Unconfirmed') && tx.includes('141 vB') && tx.includes('Fee ₿282') && tx.includes('₿2/vb'))
  assert.deepEqual(urls,['block-height/0','block/'+id,'blocks/tip/hash','block/'+id,'tx/'+id].map(path=>api+path))
})

test('TX keeps fractional rates and never displays a positive fee rate as zero',async t=>{
  const tx={txid:id,status:{confirmed:false},vin:[{}],vout:[{}]}
  replies(t,{...tx,weight:800,fee:34},{...tx,weight:8000,fee:1})
  assert.deepEqual((await networkTool('tx',id)).slice(-2),['Fee ₿34','₿0.17/vb'])
  assert.deepEqual((await networkTool('tx',id)).slice(-2),['Fee ₿1','<₿0.001/vb'])
})

test('precise fees retain three decimal places on one CRT screen',async t=>{
  const urls=replies(t,{fastestFee:1,halfHourFee:0.5,hourFee:0.17,economyFee:0.001})
  const lines=await networkTool('fees')
  assert.deepEqual(lines.slice(1).map(s=>s.replace(/ +/g,' ')),[
    'Target ₿/vb','Next 1','30 min 0.5','60 min 0.17','Economy 0.001'
  ])
  assert.ok(lines.slice(1).every(s=>s.length===18))
  assert.deepEqual(urls,[api+'v1/fees/precise'])
})

test('fee recommendations and four HTTP round trips each fit the glass',async t=>{
  const urls=replies(t,{fastestFee:10,halfHourFee:5,hourFee:4,economyFee:3},1,1,1,1)
  for (const cmd of ['fees','ping']){
    const lines=await networkTool(cmd)
    assert.equal(lines.length,6)
    assert.ok(lines.every(line=>line.length<=18))
  }
  assert.deepEqual(urls,[api+'v1/fees/precise',...Array(4).fill(api+'blocks/tip/height')])
})

test('DNS suppresses client subnet and filters aliases from address answers',async t=>{
  const urls=replies(t,{Status:0,Answer:[{type:5,data:'alias.'},{type:1,data:'192.0.2.1'}]})
  const out=await networkTool('nslookup','Example.ORG. A')
  assert.deepEqual(out,['Google DNS / A','192.0.2.1'])
  assert.deepEqual(urls,['https://dns.google/resolve?name=example.org&type=A&edns_client_subnet=0.0.0.0/0'])
})

test('failed queries report short statuses and never print remote error text',async t=>{
  replies(t,new Response('raw server error',{status:404}),new Response(null,{status:429}),{})
  assert.ok((await networkTool('tx',id)).includes('TX not found'))
  assert.ok((await networkTool('fees')).includes('Rate limited'))
  assert.ok((await networkTool('fees')).includes('No data received'))
})

test('quit aborts outstanding work and no more pings run',async t=>{
  const request=t.mock.method(globalThis,'fetch',async(url,{signal})=>new Promise((_,reject)=>{
    signal.addEventListener('abort',()=>reject(signal.reason))
  }))
  const controller=new AbortController()
  const result=networkTool('ping','',controller.signal)
  controller.abort()
  await assert.rejects(result,{name:'AbortError'})
  await assert.rejects(networkTool('fees','',controller.signal),{name:'AbortError'})
  assert.equal(request.mock.callCount(),1)
})
