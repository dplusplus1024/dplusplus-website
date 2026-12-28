import test from 'node:test'
import assert from 'node:assert/strict'
import {elizaSession,wrap} from '../intro/eliza.js'

function launch(){
  let screen,exit=false
  const session=elizaSession(rows=>{
    screen=rows.map(row=>row.cells.join(''))
  },()=>{exit=true})
  function enter(line){
    for(const c of line)session.type(c)
    session.type('Enter')
  }
  return {...session,enter,view:()=>screen.join('\n'),exited:()=>exit}
}
const update=()=>new Promise(done=>setImmediate(done))

test('ELIZA wraps on words and can page through a long answer without a second call',async t=>{
  const reply='This is an unusually long test. '+('B'.repeat(50))+' What do you think?'
  assert.ok(wrap(reply).every(line=>[...line].length<=17))
  const fetch=t.mock.method(globalThis,'fetch',async()=>Response.json({reply}))
  const app=launch()
  assert.match(app.view(),/AI via OpenAI/)
  app.enter('hello')
  await update()
  assert.match(app.view(),/Enter for more/)
  app.enter('')
  assert.match(app.view(),/think\?/)
  assert.equal(fetch.mock.callCount(),1)
  app.enter('bye')
  assert.ok(app.exited())
})

test('quota failure answers the same turn in BASIC and stays local',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:429}))
  const app=launch()
  app.enter('hello')
  await update()
  assert.match(app.view(),/1977.*LOCAL\nHOW DO YOU DO/)
  app.enter('hello')
  assert.match(app.view(),/REPEAT/)
  assert.equal(fetch.mock.callCount(),1)
  const other=launch()
  other.enter('classic')
  other.enter('hello')
  assert.match(other.view(),/HOW DO YOU DO/)
  assert.equal(fetch.mock.callCount(),1)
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
