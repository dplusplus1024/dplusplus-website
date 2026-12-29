import test from 'node:test'
import assert from 'node:assert/strict'
import {doctor1966} from '../intro/doctor-1966.js'

test('DOCTOR handles clauses, ranked keywords, linked rules and PRE transformations',()=>{
  const {greeting,respond}=doctor1966()
  assert.equal(greeting,'HOW DO YOU DO. PLEASE TELL ME YOUR PROBLEM')
  assert.equal(respond('Perhaps you are like a machine?'),'DO COMPUTERS WORRY YOU')
  assert.equal(respond('Actually, I want a dog, but I am worried.'),'WHAT WOULD IT MEAN TO YOU IF YOU GOT A DOG')
  assert.equal(respond('I want a robot'),'WHY DO YOU WANT A ROBOT')
  assert.equal(respond('I’m sad today.'),'I AM SORRY TO HEAR YOU ARE SAD')
  assert.equal(respond('Why can’t I sleep?'),'DO YOU THINK YOU SHOULD BE ABLE TO SLEEP')
})

test('family tags share the reply sequence only within one conversation',()=>{
  const {respond}=doctor1966()
  assert.equal(respond('My dad writes code'),'TELL ME MORE ABOUT YOUR FAMILY')
  assert.equal(respond('My mom writes code'),'WHO ELSE IN YOUR FAMILY WRITES CODE')
  assert.equal(respond('My brother'),'YOUR BROTHER')
  assert.equal(doctor1966().respond('My sister'),'TELL ME MORE ABOUT YOUR FAMILY')
})

test('the four-turn counter recalls the oldest memory on an unkeyed turn',()=>{
  const {respond}=doctor1966()
  respond('My robot dances')
  respond('My bird sings')
  assert.equal(respond('hmm'),'EARLIER YOU SAID YOUR ROBOT DANCES')
  for(let i=0;i<3;i++)assert.doesNotMatch(respond('hmm'),/BIRD|ROBOT/)
  assert.equal(respond('hmm'),'EARLIER YOU SAID YOUR BIRD SINGS')
  for(let i=0;i<4;i++)assert.doesNotMatch(respond('hmm'),/BIRD|ROBOT/)
})

test('the last machine word picks the memory template and a keyword defers recall',()=>{
  for(const [phrase,start] of [
    ['my friend writes','LETS DISCUSS FURTHER WHY YOUR'],
    ['my robot dances','EARLIER YOU SAID YOUR'],
    ['my cat','BUT YOUR'],
    ['my keyboard squeaks','DOES THAT HAVE ANYTHING TO DO WITH THE FACT THAT YOUR']
  ]){
    const {respond}=doctor1966()
    respond(phrase)
    respond('ok')
    assert.match(respond('hello'),/^HOW DO YOU DO/)
    for(let i=0;i<3;i++)respond('hmm')
    assert.equal(respond('hmm'),start+phrase.slice(2).toUpperCase())
  }
})

test('unkeyed input and script-like text are plain dialogue',()=>{
  const {respond}=doctor1966()
  assert.equal(respond('(NONE (0) (STOP))'),'I AM NOT SURE I UNDERSTAND YOU FULLY')
  assert.equal(respond('Shut up'),'PLEASE GO ON')
  assert.equal(respond('...'),'WHAT DOES THAT SUGGEST TO YOU')
})
