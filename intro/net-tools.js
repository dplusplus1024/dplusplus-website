// Read-only CRT utilities. No relay, cookies or referrer; the selected
// service still sees the connection and the requested identifier.
import {bitcoin,feeRate} from './bitcoin-units.js'

const api = 'https://mempool.space/api/'
const dns = 'https://dns.google/resolve'
const source = 'mempool.space'
const id = /^[0-9a-f]{64}$/
const number = n => n.toLocaleString('en-US', {maximumFractionDigits:2})
const types = {a:1, aaaa:28, mx:15, txt:16, cname:5}

function check(ok) {
  if (!ok) throw new Error('Invalid response')
}
const uint = n => Number.isSafeInteger(n) && n >= 0

function lookup(domain, type) {
  // Suppress the EDNS client subnet sent on to authoritative servers.
  return dns + '?name=' + domain + '&type=' + type.toUpperCase() + '&edns_client_subnet=0.0.0.0/0'
}

async function resolveName(arg, get) {
  const [name, type='a', extra] = arg.split(/\s+/)
  const domain = name.replace(/\.$/, '')
  const labels = domain.split('.')
  if (extra || !Object.hasOwn(types,type) || domain.length>253 || labels.length<2 ||
      !/^[a-z]/.test(labels.at(-1)) || ['onion','local','localhost','internal'].includes(labels.at(-1)) ||
      !labels.every(l=>/^[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?$/.test(l))) {
    return ['NSLOOKUP host', 'Try example.org', 'A AAAA MX TXT', 'or CNAME']
  }
  const data = await get(lookup(domain,type))
  const lines = ['Google DNS / '+type.toUpperCase()]
  if (data.Status===3) return [...lines,'Name not found']
  check(data.Status===0)
  const records = (data.Answer||[]).filter(a=>a.type===types[type])
  if (!records.length) return [...lines,'No records']
  // TXT is arbitrary third-party text. Keep it out of the command parser
  // and limit the amount of data offered to the CRT pager.
  for (const record of records.slice(0,8)) {
    const value = record.data.replace(/[^\x20-\x7e]/g,'?')
    lines.push(value.length>144 ? value.slice(0,141)+'...' : value)
  }
  if (records.length>8) lines.push('+'+(records.length-8)+' more')
  return lines
}

async function convert(arg, get) {
  const usage = ['CONVERT amount', '₿10000', '0.01 BTC', '5 USD or $5']
  // Accept pasted display amounts as well as the old keyboard shorthand.
  if (/^₿\d{1,3}(,\d{3})+$/.test(arg)) arg = arg.replaceAll(',', '')
  const match = /^([$₿])?(\d{1,16}(?:\.\d{1,8})?|\.\d{1,8})\s*(sats?|btc|usd)?$/.exec(arg)
  if (!match || (match[1]==='₿' && match[3]) || (match[1]==='$' && match[3] && match[3]!=='usd')) return usage
  const amount = Number(match[2])
  const unit = match[3] || (match[1]==='$' ? 'usd' : 'sats')
  const places = match[2].split('.')[1]?.length || 0
  if (amount<=0 || places>(unit==='btc'?8:unit==='usd'?2:0) ||
      amount>(unit==='btc'?21000000:unit==='usd'?1e12:21e14)) return usage
  // Only request a price. Conversion amounts stay on the device.
  const {USD:price} = await get(api+'v1/prices')
  check(Number.isFinite(price) && price>0)
  const sats = Math.round(unit==='usd'?amount*1e8/price:unit==='btc'?amount*1e8:amount)
  if (sats>21e14) return ['Amount too large']
  const usd = unit==='usd' ? amount : sats/1e8*price
  const dollars = usd<.01 ? '<$0.01' : '$'+usd.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
  return [source, '$'+number(price)+'/BTC', (unit==='usd'?'~':'')+bitcoin(sats),
    (sats/1e8).toFixed(8)+' BTC', (unit==='usd'||usd<.01?'':'~')+dollars]
}

async function run(name, arg, get) {
  if (name==='ping') {
    const host = arg || source
    if (![source, 'dns.google'].includes(host)) return ['PING via HTTPS',source,'or dns.google']
    const url = host===source ? api+'blocks/tip/height' : lookup('example.org','a')
    const lines = [host]
    let total = 0
    for (let i=1; i<=4; i++) {
      const start=performance.now()
      await get(url,true)
      const ms = performance.now()-start
      total += ms
      lines.push('#'+i+'  '+number(Math.round(ms))+' ms')
    }
    return [...lines,'HTTPS avg '+Math.round(total/4)+' ms']
  }
  if (name==='nslookup') return resolveName(arg,get)
  if (name==='convert') return convert(arg,get)
  if (name==='fees') {
    const f = await get(api+'v1/fees/precise')
    const rates = [f.fastestFee,f.halfHourFee,f.hourFee,f.economyFee]
    check(rates.every(x=>Number.isFinite(x) && x>=0))
    const targets = ['Next','30 min','60 min','Economy']
    return [source,'Target        ₿/vb',...targets.map((label,i)=>label+' '+feeRate(rates[i]).padStart(17-label.length))]
  }
  if (name==='block') {
    const tip = !arg || arg==='latest' || arg==='tip'
    if (!tip && !/^\d{1,9}$/.test(arg)) return ['BLOCK height', 'or BLOCK latest']
    const hash = (await get(api+(tip?'blocks/tip/hash':'block-height/'+Number(arg)),true)).trim()
    check(id.test(hash))
    const b = await get(api+'block/'+hash)
    check(b.id===hash && uint(b.height) && (tip||b.height===Number(arg)) && uint(b.timestamp) && uint(b.tx_count) && uint(b.size))
    const time = new Date(b.timestamp*1000).toISOString().slice(0,16).replace('T',' ')
    return [source, 'Block '+number(b.height),time+'Z',number(b.tx_count)+' tx',number(b.size)+' bytes','Block hash',...hash.match(/.{16}/g)]
  }
  if (name==='tx') {
    if (!id.test(arg)) return ['TX <txid>', '64 hex characters']
    const t = await get(api+'tx/'+arg)
    check(t.txid===arg && uint(t.weight) && t.weight>0 && uint(t.fee) && Array.isArray(t.vin) && Array.isArray(t.vout) &&
          typeof t.status?.confirmed==='boolean' && (!t.status.confirmed || uint(t.status.block_height)))
    const size = Math.ceil(t.weight/4)
    const status = t.status.confirmed?'In block '+number(t.status.block_height):'Unconfirmed'
    const fees = t.vin[0]?.is_coinbase ? ['Coinbase'] :
      ['Fee '+bitcoin(t.fee),feeRate(t.fee/size,'₿')+'/vb']
    return [source,status,t.vin.length+' in / '+t.vout.length+' out',number(size)+' vB',...fees]
  }
  return ['Unknown utility']
}

export async function networkTool(name,arg='',signal) {
  const controller = new AbortController()
  const abort = () => controller.abort()
  if (signal?.aborted) throw signal.reason
  signal?.addEventListener('abort',abort,{once:true})
  const timer = setTimeout(abort,10000)
  let status
  async function get(url,text=false) {
    if (controller.signal.aborted) throw controller.signal.reason
    const res = await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',signal:controller.signal})
    status = res.status
    check(res.ok)
    return text ? res.text() : res.json()
  }
  try {
    return await run(name,arg.trim().toLowerCase(),get)
  } catch {
    if (signal?.aborted) throw signal.reason
    const host = name==='nslookup' || (name==='ping' && arg.trim().toLowerCase()==='dns.google') ? 'Google DNS' : source
    if (status===404 && ['block','tx'].includes(name)) return [host,name==='block'?'Block not found':'TX not found']
    if (status===429) return [host,'Rate limited','Try again later']
    return [host,controller.signal.aborted?'Timed out':'No data received','Try again later']
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort',abort)
  }
}
