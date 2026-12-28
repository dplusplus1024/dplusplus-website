import test from 'node:test'
import assert from 'node:assert/strict'
import {rally} from '../intro/rally.js'

function tick(game,n){
  for(let i=0;i<n;i++)game.update(1/120)
}

test('Rally waits for a serve, then supports keys and a bounded touch drag',()=>{
  const game=rally()
  tick(game,600)
  assert.equal(game.state.mode,'title')
  game.key(' ',true)
  assert.equal(game.state.mode,'play')
  const {p1}=game.state
  game.key('ArrowUp',true)
  tick(game,20)
  game.key('ArrowUp',false)
  assert.ok(game.state.p1<p1)
  const moved=game.state.p1
  tick(game,15)
  assert.equal(game.state.p1,moved)
  game.pointer(100,239,'down')
  tick(game,60)
  const lower=game.state.p1
  assert.ok(lower>p1&&lower<210)
  game.pointer(100,0,'move')
  tick(game,60)
  assert.ok(game.state.p1<p1&&game.state.p1>=65)
  game.pointer(100,0,'up')
  game.key('s',true)
  tick(game,65)
  assert.equal(game.state.p1,lower)
})

test('A stationary player can lose, an angled return can win, and a rematch starts clean',()=>{
  for(const drag of [false,true]){
    const game=rally()
    if(drag)game.pointer(120,132.5,'down')
    else game.key('Enter',true)
    let bank=false,contact=false
    for(let i=0;i<120*120&&game.state.mode!=='over';i++){
      const {vy,hits,y}=game.state
      if(drag)game.pointer(120,y-13,'move')
      tick(game,1)
      const next=game.state
      if(next.mode==='play'){
        assert.ok(next.y>=52&&next.y<=213)
        if(next.hits===hits&&next.vy===-vy)bank=true
        if(next.hits>hits)contact=true
      }
    }
    assert.ok(bank&&contact)
    assert.equal(game.state.mode,'over')
    assert.equal(drag?game.state.you:game.state.cpu,5)
    tick(game,90)
    game.key('Enter',true)
    assert.equal(game.state.mode,'play')
    assert.equal(game.state.you+game.state.cpu+game.state.hits,0)
  }
})
