import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import middleware from '../middleware.js'

const request = (path, options) => middleware(new Request('https://example.test'+path, options))
const login = password => request('/skip', {method:'POST', body:new URLSearchParams({password})})

test('gate protects all routes, including files, and fails closed', async t => {
  const key = randomBytes(20).toString('hex')
  const original = process.env.DPLUSPLUS_PREVIEW_PASSWORD
  t.after(() => {
    if (original === undefined) delete process.env.DPLUSPLUS_PREVIEW_PASSWORD
    else process.env.DPLUSPLUS_PREVIEW_PASSWORD = original
  })
  delete process.env.DPLUSPLUS_PREVIEW_PASSWORD
  assert.equal((await request('/')).status, 503)
  process.env.DPLUSPLUS_PREVIEW_PASSWORD = key
  for (const url of ['/','/skip','/index.html','/dplus-frames.html','/images/computer.webp','/projects/alias.txt']) {
    const result = await request(url)
    assert.equal(result.status,401)
    assert.ok(!(await result.text()).includes(key))
  }
  assert.equal((await login('wrong')).status,401)
  const success = await login(key)
  assert.equal(success.status,303)
  assert.equal(success.headers.get('location'),'/skip')
  const signed = success.headers.get('set-cookie')
  assert.ok(!signed.includes(key))
  assert.match(signed,/HttpOnly; Secure; SameSite=Lax/)
  const cookie = signed.split(';')[0]
  const headers = {cookie}
  assert.equal((await request('/images/computer.webp',{headers})).headers.get('x-middleware-next'),'1')
  assert.equal((await request('/',{headers:{cookie:cookie+'X'}})).status,401)
  process.env.DPLUSPLUS_PREVIEW_PASSWORD = randomBytes(20).toString('hex')
  assert.equal((await request('/',{headers})).status,401)
})

test('a share link opens a clean URL and grants access only while that link is valid', async t => {
  const key = randomBytes(32).toString('base64url')
  const link = randomBytes(32).toString('base64url')
  const digest = createHash('sha256').update(link).digest('hex')
  const now = Math.floor(Date.now() / 1000)
  const url = '/?share=' + link
  for (const name of ['DPLUSPLUS_PREVIEW_PASSWORD', 'DPLUSPLUS_PREVIEW_SHARE']) {
    const original = process.env[name]
    t.after(() => {
      if (original === undefined) delete process.env[name]
      else process.env[name] = original
    })
  }
  process.env.DPLUSPLUS_PREVIEW_PASSWORD = key
  delete process.env.DPLUSPLUS_PREVIEW_SHARE
  assert.equal((await request(url)).status, 401)
  process.env.DPLUSPLUS_PREVIEW_SHARE = (now + 600) + '.' + digest
  for (const path of ['/', '/?password=' + key, '/?share=' + key, '/?share=', url + '&share=other', '/images/computer.webp?share=' + link]) {
    assert.equal((await request(path)).status, 401)
  }
  const command = await request(url + '&cmd=eliza.exe&other=discard')
  assert.equal(command.status, 303)
  assert.equal(command.headers.get('location'), '/?cmd=eliza.exe')
  const form = await request('/skip?cmd=calc+1%2B2&other=discard', {
    method:'POST', body:new URLSearchParams({ password:key })
  })
  assert.equal(form.headers.get('location'), '/skip?cmd=calc%201%2B2')
  assert.equal((await request(url + '&cmd=hello&cmd=dir')).headers.get('location'), '/')
  assert.equal((await request('/?cmd=eliza')).status, 401)
  const shared = await request(url + '#whois')
  assert.equal(shared.status, 303)
  assert.equal(shared.headers.get('location'), '/')
  assert.equal(shared.headers.get('referrer-policy'), 'no-referrer')
  assert.match(shared.headers.get('cache-control'), /no-store/)
  const signed = shared.headers.get('set-cookie')
  assert.match(signed, /HttpOnly; Secure; SameSite=Lax/)
  assert.ok(Number(signed.match(/Max-Age=(\d+)/)[1]) <= 600)
  assert.ok(!signed.includes(link) && !signed.includes(key))
  const headers = {cookie: signed.split(';')[0]}
  const asset = '/projects/alias.txt'
  assert.equal((await request(asset, {headers})).headers.get('x-middleware-next'), '1')
  assert.equal((await request('/skip' + url.slice(1))).headers.get('location'), '/skip')
  const owner = {cookie: (await login(key)).headers.get('set-cookie').split(';')[0]}
  const game = await request(url + '&cmd=hop', {headers:owner})
  assert.equal(game.headers.get('location'), '/?cmd=hop')
  assert.ok(!game.headers.has('set-cookie'))
  const revisit = await request(url, {headers:owner})
  assert.equal(revisit.status, 303)
  assert.ok(!revisit.headers.has('set-cookie'))
  for (const setting of ['invalid', (now - 1) + '.' + digest, (now + 600) + '.' + randomBytes(32).toString('hex')]) {
    process.env.DPLUSPLUS_PREVIEW_SHARE = setting
    assert.equal((await request(url)).status, 401)
    assert.equal((await request(asset, {headers})).status, 401)
    assert.equal((await request(asset, {headers:owner})).headers.get('x-middleware-next'), '1')
  }
  delete process.env.DPLUSPLUS_PREVIEW_PASSWORD
  assert.equal((await request(url)).status, 503)
})

test('the homepage loads projects and the non-WebGL recording separately', () => {
  const html = readFileSync('dist/index.html','utf8')
  assert.ok(html.includes('data-build-stage') && html.includes('id="motion-skip"'))
  assert.ok(!html.includes('id="baked-intro"') && Buffer.byteLength(html) < 1000000)
  const projects = readdirSync('dist/projects')
  assert.equal(projects.length,27)
  for (const file of projects) {
    const slug = file.slice(0,-4)
    assert.ok(html.includes('href="#'+slug+'"'))
    assert.ok(readFileSync('dist/projects/'+file,'utf8').includes('src="data:image/webp;base64,'))
  }
  assert.ok(readFileSync('dist/dplus-frames.html','utf8').includes('id="baked-intro"'))
})

test('the greeting starts unmarked and shared styles and entrances reach each sandbox', () => {
  const home = readFileSync('dist/index.html','utf8')
  const footer = readFileSync('site/footer.css','utf8').trim()
  assert.ok(home.includes('Hi, I’m D++.'))
  assert.doesNotMatch(home, /<html\b[^>]*\bdata-highlight\b/)
  const entrance = readFileSync('site/entrance.css','utf8').trim()
  assert.ok(home.includes(footer) && home.includes(entrance))
  for (const file of readdirSync('dist/projects')) {
    const project = readFileSync('dist/projects/'+file,'utf8')
    assert.ok(project.includes(footer) && project.includes(entrance), file)
    assert.match(project, /<\/main><script>[^<]*data-greeted[^<]*data-art-ready/, file)
  }
})
