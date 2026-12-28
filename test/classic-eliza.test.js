import test from 'node:test'
import assert from 'node:assert/strict'
import {classicEliza,greeting} from '../intro/classic-eliza.js'

test('1977 ELIZA uses the printed salutation, repetition check and stop signal',()=>{
  const next=classicEliza()
  assert.equal(greeting,"HI!  I'M ELIZA.  WHAT'S YOUR PROBLEM?")
  assert.equal(next('hello'),'HOW DO YOU DO ... PLEASE STATE YOUR PROBLEM.')
  assert.equal(next("I'm tired"),'DID YOU COME TO ME BECAUSE YOU ARE TIRED')
  assert.equal(next('IM TIRED'),"PLEASE DON'T REPEAT YOURSELF!")
  assert.equal(next('I’m surprised'),'HOW LONG HAVE YOU BEEN SURPRISED')
  assert.equal(next('shut up'),'SHUT UP...')
})

test('keyword priority beats word order, and the last occurrence supplies the tail',()=>{
  const next=classicEliza()
  assert.equal(next('I want to know why you are here'),'WHAT MAKES YOU THINK I AM HERE')
  assert.equal(next('I want tea I want coffee'),'WHAT WOULD IT MEAN TO YOU IF YOU GOT COFFEE')
  assert.equal(next('I want a computer'),'WHY DO YOU WANT A COMPUTER')
})

test('BASIC conjugations reflect both sides and preserve the period phrasing',()=>{
  const next=classicEliza()
  assert.equal(next('can you bring my mum and your dad'),"DON'T YOU BELIEVE THAT I CAN BRING YOUR MUM AND MY DAD")
  assert.equal(next('i feel nervous'),'TELL ME MORE ABOUT SUCH FEELINGS.')
  assert.equal(next('I feel I am ready'),'DO YOU OFTEN FEEL YOU ARE READY')
  assert.equal(next('I feel I was right'),'DO YOU ENJOY FEELING YOU WERE RIGHT')
  assert.equal(next('I feel happy'),'TELL ME MORE ABOUT SUCH FEELINGS.')
})

test('shared reply groups retain independent positions and no state crosses sessions',()=>{
  const next=classicEliza()
  assert.equal(next('what happened'),'WHY DO YOU ASK?')
  assert.equal(next('why now'),'WHY DO YOU ASK?')
  assert.equal(next('what next'),'DOES THAT QUESTION INTEREST YOU?')
  assert.equal(classicEliza()('what next'),'WHY DO YOU ASK?')
})

test('the last DATA row cycles six no-match replies starting at reply 106',()=>{
  const next=classicEliza()
  const first=next('zebra')
  assert.equal(first,'SAY, DO YOU HAVE ANY PSYCHOLOGICAL PROBLEMS?')
  for(const animal of ['cat','snake','panda','owl'])next(animal)
  assert.equal(next('tiger'),'CAN YOU ELABORATE ON THAT?')
  assert.equal(next('zebra'),first)
})
