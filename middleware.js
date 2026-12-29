import { next } from '@vercel/functions'
import { eliza } from './server/eliza.js'
import { linkedCommand } from './intro/command-link.js'
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

export const config = { runtime: 'nodejs' }

const lifetime = 7 * 24 * 60 * 60
const cookie = '__Host-dplus-preview'
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
}

function sign(key, value) {
  return createHmac('sha256', key).update(value).digest('base64url')
}

function equal(left, right) {
  const a = Buffer.from(left), b = Buffer.from(right)
  return a.length === b.length && timingSafeEqual(a, b)
}

// Only the expiry and SHA-256 digest of the random link are stored on Vercel.
// Bind its cookie to both so rotating the link also invalidates shared sessions.
function activeShare(key, now) {
  const match = process.env.DPLUSPLUS_PREVIEW_SHARE?.trim().match(/^(\d{10})\.([a-f0-9]{64})$/)
  if (!match || Number(match[1]) <= now) return null
  const [, expires, digest] = match
  return {
    digest,
    maxAge: Number(expires) - now,
    session: expires + '.' + sign(key, 'share:' + expires + ':' + digest)
  }
}

function validSession(request, key, now, share) {
  const token = request.headers.get('cookie')?.split(';')
    .map(s => s.trim()).find(s => s.startsWith(cookie + '='))?.slice(cookie.length + 1)
  const match = token?.match(/^(\d{10})\.([a-zA-Z0-9_-]{43})$/)
  if (!match || Number(match[1]) <= now) return false
  return equal(match[2], sign(key, 'session:' + match[1])) || (share && equal(token, share.session))
}

function enter(url, token, maxAge) {
  // Drop credentials and unrelated parameters. The browser carries the fragment.
  const path = ['/skip', '/skip.html'].includes(url.pathname) ? '/skip' : '/'
  const command = linkedCommand(url.searchParams)
  const location = command ? path + '?cmd=' + encodeURIComponent(command) : path
  const response = new Response(null, { status: 303, headers: { ...headers, Location: location } })
  if (token) {
    response.headers.set('Set-Cookie', cookie + '=' + token + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + maxAge)
  }
  return response
}

function login(failed = false) {
  return new Response(`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#1b1be0"><title>D++ · Preview</title>
<style>
*{box-sizing:border-box}
body{margin:0;display:grid;min-height:100vh;min-height:100svh;place-items:center;background:#1b1be0;color:#10102c;font:16px 'Courier New',monospace;padding:1.2rem}
main{width:min(100%,25rem);background:#f4f4fb;border:2px solid;box-shadow:6px 6px #10102c}
header{display:flex;justify-content:space-between;align-items:center;font-weight:bold;padding:.65rem 1rem;border-bottom:2px solid;background:#d8dafe}
b{letter-spacing:-.09em;font:900 1.65rem Arial,sans-serif;color:#1b1be0}
svg{width:1.6rem;height:1.4rem}form{padding:clamp(1.25rem,5vw,2rem)}
h1{margin:0 0 1.65rem;font:700 clamp(2rem,8vw,2.6rem)/1 Arial,sans-serif;letter-spacing:-.06em}
label{font-weight:bold}
input,button{font:inherit;width:100%;padding:.85rem;border:2px solid #10102c;border-radius:0;color:inherit}
input{margin:.45rem 0 1rem;background:white}input:focus,button:focus-visible{outline:3px solid #1b1be0;outline-offset:2px}
button{background:#70ff51;font-weight:bold;cursor:pointer;box-shadow:3px 3px #10102c}
button:active{transform:translate(2px,2px);box-shadow:1px 1px #10102c}
p{color:#a30a3c;font-weight:bold;margin:0 0 1rem;font-size:.9rem}
</style></head><body><main>
<header><b>D++</b><svg viewBox="0 0 13 11" aria-hidden="true"><path fill="#ff81bc" stroke="#10102c" stroke-width=".7" d="M1 2h1V1h3v1h1v1h1V2h1V1h3v1h1v3h-1v1h-1v1H9v1H8v1H7v1H6V9H5V8H4V7H3V6H2V5H1Z"/></svg></header>
<form method="post"><h1>Website preview</h1>
<label for="password">Password</label>
<input id="password" type="password" name="password" required maxlength="128" autocomplete="current-password" autofocus>
${failed ? '<p role="alert">Incorrect password. Try again.</p>' : ''}
<button type="submit">Enter &rarr;</button>
</form></main></body></html>`, {
    status: 401, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' }
  })
}

// Protect every path, including static images and the fallback recording.
export default async function middleware(request) {
  const key = process.env.DPLUSPLUS_PREVIEW_PASSWORD?.trim()
  if (!key) return new Response('Preview unavailable', { status: 503, headers })
  const now = Math.floor(Date.now() / 1000)
  const url = new URL(request.url)
  const share = activeShare(key, now)
  const signedIn = validSession(request, key, now, share)
  if (url.pathname === '/api/eliza') return signedIn ? eliza(request) : login()
  if (request.method === 'POST') {
    if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')
        || Number(request.headers.get('content-length')) > 1024) return login(true)
    const password = new URLSearchParams(await request.text()).get('password') || ''
    if (!equal(sign(key, 'login:' + password), sign(key, 'login:' + key))) return login(true)

    const expires = now + lifetime
    const token = expires + '.' + sign(key, 'session:' + expires)
    return enter(url, token, lifetime)
  }

  if (request.method === 'GET' && ['/', '/skip', '/skip.html'].includes(url.pathname) && url.searchParams.has('share')) {
    if (signedIn) return enter(url)
    const links = url.searchParams.getAll('share')
    if (!share || links.length !== 1 || !/^[A-Za-z0-9_-]{43}$/.test(links[0])) return login()
    const digest = createHash('sha256').update(links[0]).digest('hex')
    if (!equal(digest, share.digest)) return login()
    return enter(url, share.session, share.maxAge)
  }
  return signedIn ? next() : login()
}
