import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import middleware from '../middleware.js'

const request = (path, options) => middleware(new Request('https://example.test'+path, options))
const login = password => request('/skip', {method:'POST', body:new URLSearchParams({password})})

test('gate protects all routes, including files, and fails closed', async t => {
  const key = randomBytes(20).toString('hex')
  const original = process.env.DPLUS_PREVIEW_PASSWORD
  t.after(() => {
    if (original === undefined) delete process.env.DPLUS_PREVIEW_PASSWORD
    else process.env.DPLUS_PREVIEW_PASSWORD = original
  })
  delete process.env.DPLUS_PREVIEW_PASSWORD
  assert.equal((await request('/')).status, 503)
  process.env.DPLUS_PREVIEW_PASSWORD = key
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
  process.env.DPLUS_PREVIEW_PASSWORD = randomBytes(20).toString('hex')
  assert.equal((await request('/',{headers})).status,401)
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

test('the greeting starts unmarked and the footer styles reach each sandbox', () => {
  const home = readFileSync('dist/index.html','utf8')
  const footer = readFileSync('site/footer.css','utf8').trim()
  assert.ok(home.includes('Hi, I’m D++.'))
  assert.doesNotMatch(home, /<html\b[^>]*\bdata-highlight\b/)
  assert.ok(home.includes(footer))
  for (const file of readdirSync('dist/projects')) {
    assert.ok(readFileSync('dist/projects/'+file,'utf8').includes(footer), file)
  }
})
