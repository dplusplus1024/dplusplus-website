import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {utilitySession,parseUtility,directory,linesForPaper,pagesFor} from '../intro/utilities.js'
import {inspectHex} from '../intro/transaction.js'

function start(command){
  const session={screen:[],launched:[],done:false}
  const app=utilitySession(parseUtility(command),{
    print(rows){
      assert.ok(rows.length>0 && rows.length<=6)
      assert.ok(rows.every(r=>r.cells.length<=18))
      session.screen=rows.map(r=>r.cells.join(''))
    },
    launch(...args){session.launched.push(args)},
    quit(){session.done=true}
  })
  return Object.assign(session,app,{text(s){for(const c of s)app.type(c)}})
}

test('every menu page fits, wraps and dispatches a shortcut',()=>{
  const dir=start('ls')
  const names=new Set()
  for(const [i,[title,...apps]] of directory.entries()){
    assert.ok(dir.screen[0].includes(title))
    assert.equal(dir.screen.length,6)
    assert.equal(dir.screen.at(-1),'1-'+apps.length+' RUN   ENTER ↓')
    for(let key=apps.length+1;key<=4;key++){
      assert.equal(dir.screen[key],'')
      dir.type(String(key))
      assert.deepEqual(dir.launched,[])
    }
    for(const [n,app] of apps.entries()){
      assert.ok(dir.screen[n+1].includes(app.toUpperCase()))
      if(app==='whitepaper'){
        assert.equal(title,'BITCOIN')
        assert.equal(dir.screen[n+1],(n+1)+' WHITEPAPER.TXT')
      }
      assert.ok(!names.has(app))
      names.add(app)
    }
    dir.type('ArrowDown')
  }
  dir.type('ArrowUp')
  dir.type('1')
  assert.deepEqual(dir.launched,[[directory.at(-1)[1]]])
  assert.deepEqual(parseUtility('HeXdUmP.ExE Hi D++'),{name:'hexdump',arg:'Hi D++'})
  for(const name of ['mempool','tree','qr','tor']){
    assert.ok(!names.has(name))
    assert.equal(parseUtility(name),undefined)
    assert.equal(parseUtility(name.toUpperCase()+'.EXE demo'),undefined)
  }
  dir.stop()
})

test('Up recalls from a single result and still navigates multipage results',()=>{
  const short=start('calc 2+2')
  short.type('ArrowUp')
  assert.deepEqual(short.launched,[['','ArrowUp']])
  const long=start('decode demo')
  const first=long.screen
  long.type('ArrowDown')
  assert.notDeepEqual(long.screen,first)
  long.type('ArrowUp')
  assert.deepEqual(long.screen,first)
  assert.deepEqual(long.launched,[])
})

test('the plain text reader reaches all 12 sections and respects CRT width',()=>{
  const paper=readFileSync('dist/whitepaper.txt','utf8')
  for(let n=1;n<=12;n++)assert.ok(linesForPaper(paper,'WHITEPAPER.TXT '+n)[0].startsWith(n+'. '))
  const pages=pagesFor(linesForPaper(paper,''))
  assert.ok(pages.length>1)
  for(const page of pages)assert.ok(page.length<=5 && page.every(s=>s.length<=18))
})

const sample=inspectHex('demo')
const tick=()=>new Promise(resolve=>setTimeout(resolve,0))

test('scrubbing is limited to the open whitepaper and stops before exiting it',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response(
    Array.from({length:13},(_,i)=>'Line '+i).join('\n'),
    {headers:{'Content-Type':'text/plain'}}
  ))
  for(const command of ['whitepaper','type whitepaper.txt']){
    const app=start(command)
    assert.equal(app.canScrub(),false)
    await tick()
    assert.equal(app.canScrub(),true)
    app.type('ArrowDown')
    assert.match(app.screen.at(-1),/^2\/3/)
    assert.equal(app.canScrub(),true)
    app.type('ArrowDown')
    assert.equal(app.canScrub(),false)
    assert.match(app.screen.at(-1),/^3\/3.*END$/)
    assert.equal(app.done,false)
    app.type('ArrowUp')
    assert.equal(app.canScrub(),true)
    app.stop()
    assert.equal(app.canScrub(),false)
  }
  for(const command of ['dir','decode demo','broadcast demo','hexdump '+'x'.repeat(60)]){
    const app=start(command)
    assert.equal(app.canScrub(),false)
    app.stop()
  }
})

function review(app){
  for(let n=0;n<10&&!app.screen.includes('Type SEND or X');n++)app.type('Enter')
  assert.ok(app.screen.includes('Type SEND or X'))
}

test('malformed input, local decode and the complete rehearsal never call fetch',async t=>{
  const request=t.mock.method(globalThis,'fetch',async()=>{throw Error('Should stay local')})
  for(const arg of ['abc','not raw hex',sample.hex+'00','00'.repeat(100001)])assert.throws(()=>inspectHex(arg))
  assert.equal(sample.review[0].at(-1),'₿21,000')
  assert.equal(sample.review[2][1],'₿21,000')
  assert.equal(sample.review[2].slice(2).join(''),'bc1qgfpyysjzgfpyysjzgfpyysjzgfpyysjz5t4fq5')
  const local=start('decode')
  local.paste(sample.hex)
  for(let i=0;i<5;i++)local.type('Enter')
  assert.ok(local.done)
  const demo=start('broadcast demo')
  review(demo)
  demo.text('send')
  demo.type('Enter')
  await tick()
  assert.ok(demo.screen.includes('No data sent ♥'))
  assert.equal(request.mock.callCount(),0)
})

test('broadcast requires manual confirmation after review and never auto-retries',async t=>{
  const request=t.mock.method(globalThis,'fetch',async()=>new Response(sample.id))
  const canceled=start('broadcast')
  canceled.paste(sample.hex)
  canceled.type('Enter')
  review(canceled)
  canceled.paste('SEND\n')
  canceled.type('Enter')
  assert.ok(canceled.done)
  assert.equal(request.mock.callCount(),0)

  const app=start('broadcast '+sample.hex)
  review(app)
  app.text('send')
  assert.equal(request.mock.callCount(),0)
  app.type('Enter')
  app.type('Enter')
  await tick()
  assert.equal(request.mock.callCount(),1)
  const [url,opts]=request.mock.calls[0].arguments
  assert.equal(url,'https://mempool.space/api/tx')
  assert.equal(opts.body,sample.hex)
  assert.equal(opts.credentials,'omit')
  assert.equal(opts.referrerPolicy,'no-referrer')
  assert.equal(opts.method,'POST')
  assert.ok(app.screen.includes('Relay accepted'))
  request.mock.mockImplementation(async()=>{throw Error('Interrupted')})
  const uncertain=start('broadcast '+sample.hex)
  review(uncertain)
  uncertain.text('SEND')
  uncertain.type('Enter')
  await tick()
  assert.ok(uncertain.screen.includes('Status unknown'))
  assert.equal(request.mock.callCount(),2)
})
