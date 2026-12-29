import test from 'node:test'
import assert from 'node:assert/strict'
import {elizaSession,wrap} from '../intro/eliza.js'
import {columns} from '../intro/pixel-type.js'

function launch(mode){
  let screen,thinking,cursor,exit=false
  const session=elizaSession((rows,key,hideCursor)=>{
    assert.ok(rows.length<=6&&rows.every(r=>r.cells.length<=columns))
    cursor=!hideCursor
    thinking=!!rows.at(-1).thinking
    if(thinking||rows.at(-1).cells.at(-1)==='↓')assert.ok(!cursor)
    screen=rows.map(row=>row.cells.join(''))
  },()=>{exit=true},mode)
  function enter(line){
    for(const c of line)session.type(c)
    session.type('Enter')
  }
  return {type:session.type,stop:session.stop,enter,view:()=>screen.join('\n'),exited:()=>exit,
    get paging(){return session.paging},get choosing(){return session.choosing},
    get thinking(){return thinking},get cursor(){return cursor}}
}
const update=()=>new Promise(done=>setImmediate(done))
const doctorOpening='HOW DO YOU DO.\nPLEASE TELL ME\nYOUR PROBLEM\n> '
const basicOpening="HI! I'M ELIZA.\nWHAT'S YOUR\nPROBLEM?\n> "
const aiOpening="Hi! I'm Eliza.\nWhat's your\nproblem?\n> "

test('ELIZA menu opens on 2027 and only a submitted AI message calls the server',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async()=>Response.json({reply:'How so?'}))
  const app=launch('menu')
  assert.equal(app.view(),'Which Eliza?\n  1) 1966 ELIZA\n  2) 1977 ELIZA\n> 3) 2027 ELIZA++\n\n1-3 or Enter')
  assert.ok(app.choosing&&!app.paging&&!app.cursor)
  app.type('4')
  assert.ok(app.choosing)
  app.type('Enter')
  assert.ok(!app.choosing&&app.cursor)
  assert.equal(app.view(),aiOpening)
  const direct=launch('menu')
  direct.type('3')
  assert.equal(direct.view(),app.view())
  assert.equal(fetch.mock.callCount(),0)
  app.enter('hi')
  await update()
  assert.equal(fetch.mock.callCount(),1)
  assert.match(app.view(),/How so\?/)
})

test('both vintage choices stay local, with number keys, arrow wrap and Escape',t=>{
  const fetch=t.mock.method(globalThis,'fetch',()=>{throw Error('Unexpected request')})
  for(const [number,opening] of [['1',doctorOpening],['2',basicOpening]]){
    const app=launch('menu')
    app.type(number)
    assert.ok(!app.choosing&&app.cursor)
    assert.equal(app.view(),opening)
    const arrows=launch('menu')
    arrows.type(number==='1'?'ArrowDown':'ArrowUp')
    assert.ok(arrows.view().includes('> '+number+')'))
    arrows.type('Enter')
    assert.equal(arrows.view(),app.view())
    app.enter('hello')
  }
  const cancel=launch('menu')
  cancel.type('Escape')
  assert.ok(cancel.exited())
  assert.equal(fetch.mock.callCount(),0)
})

test('Eliza... appears only while a reply is pending',async t=>{
  t.mock.method(globalThis,'fetch',async()=>Response.json({reply:'How so?'}))
  const app=launch()
  app.enter('hello')
  assert.equal(app.view(),'> hello\nEliza...')
  assert.ok(app.thinking&&!app.cursor)
  app.type('x')
  assert.ok(!app.thinking&&app.cursor)
  app.type('Backspace')
  assert.ok(app.thinking&&!app.cursor)
  await update()
  assert.ok(!app.thinking&&app.cursor)
  assert.equal(app.view(),'> hello\nHow so?\n> ')
})

test('ELIZA wraps on words and can page through a long answer without a second call',async t=>{
  const reply='This is an unusually long test. '+('B'.repeat(50))+' What do you think?'
  assert.ok(wrap(reply).every(line=>[...line].length<=columns))
  const fetch=t.mock.method(globalThis,'fetch',async()=>Response.json({reply}))
  const app=launch()
  assert.equal(app.view(),aiOpening)
  app.enter('hello')
  await update()
  assert.match(app.view(),/ ↓$/)
  assert.ok(app.paging)
  app.enter('')
  assert.match(app.view(),/think\?/)
  assert.equal(fetch.mock.callCount(),1)
  app.enter('bye')
  assert.ok(app.exited())
})

test('Down Arrow advances locally, keeping full-width words and removing the cue',async t=>{
  const word='a'.repeat(columns)
  const reply=[word,word,word,word,'every word matters','including this'].join(' ')
  const fetch=t.mock.method(globalThis,'fetch',async()=>Response.json({reply}))
  const app=launch()
  app.enter('hi')
  await update()
  assert.match(app.view(),/every word ↓$/)
  app.type('ArrowDown')
  assert.match(app.view(),/matters including\nthis\n> $/)
  assert.ok(!app.paging)
  assert.doesNotMatch(app.view(),/↓/)
  assert.equal(fetch.mock.callCount(),1)
})

test('a word displaced by the arrow reflows with the question on the next screen',async t=>{
  const reply=('x'.repeat(columns)+' ').repeat(5)+'back to them. What do you think makes a program seem smart?'
  t.mock.method(globalThis,'fetch',async()=>Response.json({reply}))
  const app=launch()
  app.enter('hi')
  await update()
  assert.match(app.view(),/back to them\. ↓$/)
  app.type('Enter')
  assert.match(app.view(),/back to them\.\nWhat do you think\nmakes a program\nseem smart\?\n> $/)
  assert.ok(app.cursor&&!app.paging)
})

test('long answers fill six lines and keep a final unbroken token beside the cue',async t=>{
  const word='z'.repeat(columns)
  const reply=[word,word,word,word,word,word,'last line'].join(' ')
  t.mock.method(globalThis,'fetch',async()=>Response.json({reply}))
  const app=launch()
  app.enter('hi')
  await update()
  assert.deepEqual(app.view().split('\n'),[word,word,word,word,word,word.slice(0,-2)+' ↓'])
  app.type('Enter')
  assert.match(app.view(),/zz\nlast line\n> $/)
  assert.ok(!app.paging)
})

test('a reply arriving over a wrapped draft can be read in full before resuming',async t=>{
  const reply=['a','b','c','d','e'].map(c=>c.repeat(columns)).join(' ')
  const fetch=t.mock.method(globalThis,'fetch',async()=>Response.json({reply}))
  const app=launch()
  app.enter('first')
  const draft='my follow-up question'
  for(const c of draft)app.type(c)
  await update()
  assert.ok(app.paging)
  assert.deepEqual(app.view().split('\n').slice(-5),[
    ...reply.split(' ').slice(0,4),'e'.repeat(columns-2)+' ↓'
  ])
  app.type('ArrowDown')
  assert.equal(app.paging,false)
  assert.match(app.view(),/ee\n> my follow-up que\nstion$/)
  assert.equal(fetch.mock.callCount(),1)
})

test('a full screen of typing never hides an incoming one-line reply',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async()=>Response.json({reply:'Tell me more.'}))
  const app=launch()
  app.enter('first')
  const draft='x'.repeat(90)
  for(const c of draft)app.type(c)
  await update()
  assert.match(app.view(),/Tell me more\. ↓$/)
  app.type('Enter')
  assert.equal(app.paging,false)
  assert.equal(app.view().replaceAll('\n',''),'> '+draft)
  assert.equal(fetch.mock.callCount(),1)
  app.type('Enter')
  assert.equal(fetch.mock.callCount(),2)
  assert.equal(JSON.parse(fetch.mock.calls[1].arguments[1].body).turns.at(-1),draft)
})

test('quota failure answers the same turn with 1966 DOCTOR and retains it locally',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:429,headers:{'X-Eliza-Status':'quota'}}))
  const app=launch()
  app.enter('my robot dances')
  await update()
  assert.match(app.view(),/1966.*LOCAL\nYOUR ROBOT DANCES/)
  app.enter('ok')
  app.enter('hmm')
  assert.match(app.view().replaceAll('\n',' '),/EARLIER YOU SAID YOUR ROBOT DANCES/)
  assert.equal(fetch.mock.callCount(),1)
})

test('direct DOCTOR, CLASSIC and BASIC stay local, and switching clears memory',t=>{
  const fetch=t.mock.method(globalThis,'fetch',()=>{throw Error('Unexpected request')})
  const app=launch()
  app.enter('classic')
  assert.equal(app.view(),launch('classic').view())
  assert.equal(app.view(),doctorOpening)
  app.enter('my robot dances')
  app.enter('basic')
  assert.equal(app.view(),basicOpening)
  app.enter('hello')
  app.enter('hello')
  assert.match(app.view(),/REPEAT/)
  app.enter('CLASSIC')
  for(let i=0;i<3;i++)app.enter('ok')
  assert.doesNotMatch(app.view(),/ROBOT/)
  app.enter('bye')
  assert.ok(app.exited())
  assert.equal(fetch.mock.callCount(),0)
})

test('temporary failures preserve context and only RETRY repeats a question',async t=>{
  const answers=[
    ()=>Response.json({reply:'How so?'}),
    ()=>new Response(null,{status:503,headers:{'X-Eliza-Status':'timeout'}}),
    ()=>Response.json({reply:'Aha!'}),
    ()=>{throw Error('offline')},
    ()=>Response.json({reply:' '}),
    ()=>new Response('Not JSON'),
    ()=>Response.json({reply:'Back again.'})
  ]
  const sent=[]
  t.mock.method(globalThis,'fetch',async(_,options)=>{
    sent.push(JSON.parse(options.body).turns)
    return answers.shift()()
  })
  const app=launch()
  app.enter('one')
  await update()
  app.enter('two')
  await update()
  assert.match(app.view(),/AI timed out\nRETRY to resend/)
  assert.equal(sent.length,2)
  app.enter('retry')
  await update()
  assert.deepEqual(sent[2],['one','How so?','two'])
  assert.match(app.view(),/Aha!/)
  for(const prompt of ['three','four','five']){
    app.enter(prompt)
    await update()
    assert.match(app.view(),/RETRY to resend/)
  }
  app.enter('six')
  await update()
  assert.deepEqual(sent.at(-1),['one','How so?','two','Aha!','six'])
  assert.match(app.view(),/Back again/)
})

test('rate limits keep the draft and never switch modes automatically',async t=>{
  let now=Date.now()
  t.mock.method(Date,'now',()=>now)
  const fetch=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:429,headers:{'Retry-After':'8'}}))
  const app=launch()
  app.enter('hello')
  await update()
  assert.match(app.view(),/AI busy. 8s/)
  app.enter('next')
  assert.match(app.view(),/> next$/)
  assert.equal(fetch.mock.callCount(),1)
  now+=8000
  app.enter('')
  await update()
  assert.deepEqual(JSON.parse(fetch.mock.calls[1].arguments[1].body).turns,['next'])
  app.enter('CLASSIC')
  app.enter('hello')
  assert.match(app.view(),/HOW DO YOU DO/)
  assert.equal(fetch.mock.callCount(),2)
})

test('nothing leaves the CRT until Enter and stopping discards late replies',async t=>{
  let resolve, signal
  const fetch=t.mock.method(globalThis,'fetch',(_,options)=>{
    signal=options.signal
    return new Promise(done=>{resolve=done})
  })
  const app=launch()
  app.type('h')
  assert.equal(fetch.mock.callCount(),0)
  app.enter('i')
  app.stop()
  assert.ok(signal.aborted)
  const before=app.view()
  resolve(Response.json({reply:'Hello again'}))
  await update()
  assert.equal(app.view(),before)
})
