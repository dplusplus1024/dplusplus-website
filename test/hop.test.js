import test from 'node:test'
import assert from 'node:assert/strict'
import {hop,hopRun} from '../intro/hop.js'

function step(run,count=1){
  for(let i=0;i<count;i++)run.update(1/120)
}

test('HOP follows the opening coin arc and resets the double jump on landing',()=>{
  const game=hopRun(),s=game.state
  game.jump()
  step(game,87)
  assert.equal(s.coins,3)
  assert.equal(s.score,75+Math.floor(s.distance/6))
  game.jump()
  assert.equal(s.jumps,2)
  step(game,4)
  const velocity=s.vy
  game.jump()
  assert.equal(s.vy,velocity)
  step(game,105)
  assert.ok(s.grounded)
  assert.equal(s.jumps,0)
})

test('an unassisted fall ends a run, a heart catches one fall',()=>{
  const bare=hopRun(),shielded=hopRun()
  shielded.state.shield=true
  step(bare,355)
  step(shielded,355)
  assert.ok(bare.state.over)
  assert.ok(!shielded.state.over)
  assert.ok(!shielded.state.shield)
  assert.ok(shielded.state.vy<0)
  assert.ok(shielded.state.grace>0)
})

test('timed jumps clear the seeded course from first pickup through maximum speed',()=>{
  const game=hopRun(),s=game.state
  game.jump()
  let launchTime,cleared=0
  for(let i=0;i<120*70;i++){
    const x=s.distance+64
    const speed=Math.min(177,100+s.time*1.9)
    if(s.grounded){
      const p=s.platforms.find(p=>x>p.x-8&&x<p.x+p.width+7)
      const spike=s.spikes.find(a=>a.x>=x)
      if(spike&&spike.x-x<.415*speed){
        game.jump()
        cleared++
      }else if(p&&p.x+p.width-x<.16*speed){
        game.jump()
        launchTime=s.time
      }
    }else if(launchTime!=null&&s.time-launchTime>.4){
      game.jump()
      launchTime=null
    }
    step(game)
    assert.ok(!s.over)
  }
  assert.ok(s.coins>50&&cleared>5)
  assert.ok(s.platforms.length<=6)
})

test('ten coins grant a short magnetic field that pulls distant coins in',()=>{
  const game=hopRun(),s=game.state
  s.coins=9
  s.items=[{x:65,y:166},{x:105,y:115}]
  step(game)
  assert.equal(s.magnet,4)
  step(game,24)
  assert.equal(s.coins,11)
  assert.ok(s.trail.length>0)
  assert.ok(s.magnet<4)
})

test('HOP waits for a player, accepts tap and key starts and retries after a crash',()=>{
  const game=hop()
  step(game,300)
  assert.equal(game.state,undefined)
  game.pointer(140,130,'down')
  step(game,35)
  assert.equal(game.state.jumps,1)
  game.key(' ',true)
  assert.equal(game.state.jumps,2)
  step(game,420)
  assert.ok(game.state.over)
  game.key('Enter',true)
  assert.ok(!game.state.over)
  assert.equal(game.state.score,0)
})
