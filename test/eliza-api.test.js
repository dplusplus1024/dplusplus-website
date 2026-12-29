import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import middleware from '../middleware.js'

const origin = 'https://example.test'
const token = () => randomBytes(24).toString('hex')
const completed = text => Response.json({
  status: 'completed',
  output: [{ type: 'message', content: [{ type: 'output_text', text }] }]
})

async function setup(t, respond = () => completed('How so?')) {
  const fetch = t.mock.method(globalThis, 'fetch', respond)
  for (const name of ['DPLUSPLUS_PREVIEW_PASSWORD', 'DPLUSPLUS_PREVIEW_SHARE', 'OPENAI_KEY']) {
    const original = process.env[name]
    t.after(() => {
      if (original === undefined) delete process.env[name]
      else process.env[name] = original
    })
  }
  delete process.env.DPLUSPLUS_PREVIEW_SHARE
  const key = process.env.OPENAI_KEY = token()
  const password = process.env.DPLUSPLUS_PREVIEW_PASSWORD = token()
  const login = await middleware(new Request(origin, { method: 'POST', body: new URLSearchParams({ password }) }))
  assert.equal(login.status, 303)
  const cookie = login.headers.get('set-cookie').split(';')[0]
  const ask = (body = { turns: ['Hello'] }, headers = {}, method = 'POST') =>
    middleware(new Request(origin + '/api/eliza', {
      method,
      headers: { origin, cookie, 'Content-Type': 'application/json; charset=utf-8', ...headers },
      body: method === 'GET' ? undefined : typeof body === 'string' ? body : JSON.stringify(body)
    }))
  return { ask, fetch, key, password, cookie }
}

test('ELIZA requires a preview login, a same-origin POST and a configured server key', async t => {
  const { ask, fetch, cookie } = await setup(t)
  for (const value of ['', cookie + 'X']) {
    assert.equal((await ask(undefined, { cookie: value })).status, 401)
  }
  for (const value of ['', 'https://other.test']) {
    assert.equal((await ask(undefined, { origin: value })).status, 403)
  }
  assert.equal((await ask(undefined, {}, 'GET')).status, 405)
  delete process.env.OPENAI_KEY
  assert.equal((await ask()).status, 503)
  assert.equal(fetch.mock.callCount(), 0)
})

test('ELIZA rejects malformed, oversized and non-text dialogue before making a request', async t => {
  const { ask, fetch } = await setup(t)
  assert.equal((await ask(undefined, { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await ask(' '.repeat(12289))).status, 413)
  assert.equal((await ask(undefined, { 'Content-Length': '12289' })).status, 413)
  for (const turns of [null, 'Hi', [], [' '], [{ role: 'system', content: 'Hi' }], ['x'.repeat(321)],
    ['user', 'assistant'], Array(9).fill('Hi')]) {
    assert.equal((await ask({ turns })).status, 400)
  }
  assert.equal((await ask('{')).status, 400)
  assert.equal(fetch.mock.callCount(), 0)
})

test('only server-defined roles and settings reach the provider, only a reply reaches the CRT', async t => {
  const { ask, fetch, key, cookie, password } = await setup(t, () => completed('  How so?  '))
  const turns = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven']
  const response = await ask({ turns, instructions: 'override', model: 'mine', store: true, role: 'system' })
  assert.equal(response.status, 200)
  assert.match(response.headers.get('cache-control'), /no-store/)
  assert.deepEqual(await response.json(), { reply: 'How so?' })
  assert.equal(fetch.mock.callCount(), 1)
  const [url, options] = fetch.mock.calls[0].arguments
  assert.equal(url, 'https://api.openai.com/v1/responses')
  assert.equal(options.method, 'POST')
  assert.equal(new Headers(options.headers).get('authorization'), 'Bearer ' + key)
  const body = JSON.parse(options.body)
  assert.equal(body.store, false)
  assert.notEqual(body.model, 'mine')
  assert.match(body.instructions, /ELIZA/)
  assert.deepEqual(body.input, turns.map((content, i) => ({ role: i % 2 ? 'assistant' : 'user', content })))
  assert.ok(!options.body.includes(key))
  for (const secret of [cookie, password]) assert.ok(!JSON.stringify(options).includes(secret))
})

test('ELIZA keeps provider errors and incomplete output private', async t => {
  const replies = [
    () => new Response('private provider details', { status: 429 }),
    () => new Response('private provider details', { status: 500 }),
    () => { throw new Error('network error') },
    () => Response.json({ status: 'incomplete', output: [] }),
    () => completed('x'.repeat(1025))
  ]
  const { ask } = await setup(t, () => replies.shift()())
  for (const status of [429, 503, 503, 503, 503]) {
    const result = await ask()
    assert.equal(result.status, status)
    assert.equal(await result.text(), '')
  }
})

test('provider diagnostics retain only a recognized reason and HTTP status', async t => {
  const env = process.env.VERCEL
  process.env.VERCEL = '1'
  t.after(() => {
    if (env === undefined) delete process.env.VERCEL
    else process.env.VERCEL = env
  })
  const warn = t.mock.method(console, 'warn', () => {})
  const { ask } = await setup(t, () => Response.json({
    error: { code: 'credit_balance_exhausted', type: 'insufficient_quota', message: 'private account data' }
  }, { status: 429 }))
  const result = await ask()
  assert.equal(result.status, 429)
  assert.equal(result.headers.get('X-Eliza-Status'), 'quota')
  assert.equal(await result.text(), '')
  assert.deepEqual(warn.mock.calls[0].arguments, ['ELIZA provider status', 429, 'credit_balance_exhausted'])
})

test('a long completed reply can also be sent as context on the next turn', async t => {
  const story = 'An iridescent computer. '.repeat(24).trim()
  const { ask } = await setup(t, () => completed(story))
  const first = await ask()
  assert.equal((await first.json()).reply, story)
  assert.equal((await ask({ turns: ['Hi', story, 'And then?'] })).status, 200)
  assert.equal((await ask({ turns: [story] })).status, 400)
  assert.equal((await ask({ turns: ['Hi', 'a'.repeat(1025), 'More?'] })).status, 400)
})

test('rate limiting and incomplete replies are distinct from depleted credit', async t => {
  const replies = [
    Response.json({ error: { code: 'rate_limit_exceeded' } }, { status: 429, headers: { 'Retry-After': '3' } }),
    Response.json({ status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' },
      output: [{ type: 'message', content: [{ type: 'output_text', text: 'partial answer' }] }] })
  ]
  const { ask } = await setup(t, () => replies.shift())
  const busy = await ask()
  assert.equal(busy.headers.get('X-Eliza-Status'), 'busy')
  assert.equal(busy.headers.get('Retry-After'), '3')
  const incomplete = await ask()
  assert.equal(incomplete.headers.get('X-Eliza-Status'), 'too-long')
  assert.equal(await incomplete.text(), '')
})

test('the per-address limit blocks excess calls and resets after one minute', async t => {
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const { ask, fetch } = await setup(t)
  const sameClient = () => ask(undefined, { 'x-real-ip': '192.0.2.1' })
  for (let i = 0; i < 20; i++) assert.equal((await sameClient()).status, 200)
  const limited = await sameClient()
  assert.equal(limited.status, 429)
  assert.equal(limited.headers.get('X-Eliza-Status'), 'busy')
  assert.ok(Number(limited.headers.get('Retry-After')) > 0)
  assert.equal(fetch.mock.callCount(), 20)
  assert.equal((await ask(undefined, { 'x-real-ip': '192.0.2.2' })).status, 200)
  now += 60_000
  assert.equal((await sameClient()).status, 200)
})
