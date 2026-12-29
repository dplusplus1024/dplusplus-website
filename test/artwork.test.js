import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import test from 'node:test'
import assert from 'node:assert/strict'

const script = readFileSync(new URL('../site/artwork.js', import.meta.url), 'utf8')

function gallery(computer = null, telephone = null) {
  const images = [], events = {}, timers = []
  const addEventListener = (type, fn) => { events[type] = fn }
  runInNewContext(script, {
    URL, window: {addEventListener},
    document: {addEventListener, querySelector: selector => selector === '.telephone img' ? telephone : computer,
      querySelectorAll: () => images,
      documentElement: {hasAttribute: () => true}},
    MutationObserver: class { observe() {} },
    setTimeout: fn => timers.push(fn)
  })
  function image(name) {
    const img = {
      complete:true, naturalWidth:0, isConnected:true, src:'https://example.org/images/'+name+'.webp',
      matches: () => true, getClientRects: () => [{}]
    }
    images.push(img)
    return img
  }
  return {image, events, timers}
}

function layeredArt(complete, naturalWidth, container = '.crt-set') {
  const events = {}
  const shell = new Map()
  return {
    complete, naturalWidth, isConnected:true,
    src:'https://example.org/images/'+(container === '.telephone' ? 'telephone' : 'computer')+'.webp',
    events, shell, addEventListener(type, fn) { events[type] = fn },
    closest(selector) {
      assert.equal(selector, container)
      return {setAttribute: (name, value) => shell.set(name, value)}
    }
  }
}

test('the computer waits for the case to decode, even on a cache hit', async () => {
  for (const cached of [false, true]) {
    const art = layeredArt(cached, cached ? 1254 : 0)
    let finish
    const decoded = new Promise(resolve => { finish = resolve })
    art.decode = () => decoded
    gallery(art)
    assert.equal(art.shell.size, 0)
    if (!cached) {
      art.complete = true
      art.naturalWidth = 1254
      art.events.load()
    }
    assert.equal(art.shell.size, 0)
    finish()
    await new Promise(resolve => setImmediate(resolve))
    assert.ok(art.shell.has('data-art-ready'))
  }
})

test('the telephone can arrive while the computer is still loading', async () => {
  const computer = layeredArt(false, 0)
  const phone = layeredArt(false, 0, '.telephone')
  gallery(computer, phone)
  assert.equal(phone.shell.size, 0)
  phone.complete = true
  phone.naturalWidth = 1254
  await phone.events.load()
  assert.ok(phone.shell.has('data-art-ready'))
  assert.equal(computer.shell.size, 0)
})

test('an early failed case load can retry without revealing floating overlays', async () => {
  const art = layeredArt(true, 0)
  gallery(art)
  assert.match(art.src, /retry=/)
  assert.equal(art.shell.size, 0)
  art.naturalWidth = 1254
  await art.events.load()
  assert.ok(art.shell.has('data-art-ready'))
})

test('broken artwork gets two fresh requests, then waits for a reconnect or revisit', () => {
  const {image, events, timers} = gallery()
  const target = image('whois-glass')
  const urls = new Set([target.src])
  for(let i=0; i<2; i++) {
    events.error({target})
    timers.shift()()
    urls.add(target.src)
  }
  assert.equal(urls.size, 3)
  events.error({target})
  assert.equal(timers.length, 0)
  events.online()
  assert.ok(!urls.has(target.src))
  const restored = target.src
  target.naturalWidth = 640
  events.hashchange()
  assert.equal(target.src, restored)
})

test('a pending retry cannot overwrite newer art or revive a discarded search result', () => {
  const {image, events, timers} = gallery()
  const first = image('alias-thumb'), second = image('whois-logo')
  const original = first.src
  events.error({target:first})
  events.error({target:second})
  first.isConnected = false
  second.src = original
  for(const run of timers) run()
  assert.equal(first.src, original)
  assert.equal(second.src, original)
})
