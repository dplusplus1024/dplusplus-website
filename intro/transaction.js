import {Transaction,address} from 'bitcoinjs-lib'

// This deliberately nonexistent outpoint is only for rehearsing the screens.
// A practice transaction never reaches the broadcast endpoint.
const example='02000000000101'+'ff'.repeat(32)+'0000000000fdffffff01'+
  '0852000000000000160014'+'42'.repeat(20)+'01010000000000'

export const maxHex=200000
export function inspectHex(text){
  const demo=text.trim().toLowerCase()==='demo'
  const hex=demo ? example : text.replace(/\s/g,'').toLowerCase()
  if(!/^[0-9a-f]+$/.test(hex)||hex.length%2||hex.length>maxHex)throw Error('Expected raw hex')
  const tx=Transaction.fromHex(hex)
  if(!tx.ins.length||!tx.outs.length||tx.toHex()!==hex)throw Error('Incomplete transaction')
  const id=tx.getId()
  const total=tx.outs.reduce((sum,out)=>sum+out.value,0n)
  if(total>2100000000000000n)throw Error('Invalid output total')
  const review=[
    [demo?'DEMO ONLY':'Mainnet review',tx.ins.length+' in / '+tx.outs.length+' out',
      tx.virtualSize()+' vB','Total outputs',total.toLocaleString('en-US')+' sats'],
    ['TXID',...id.match(/.{1,16}/g)]
  ]
  tx.outs.forEach(({script,value},i)=>{
    const output=['Output #'+(i+1),value.toLocaleString('en-US')+' sats']
    review.push(output)
    try{
      output.push(...address.fromOutputScript(script).match(/.{1,16}/g))
    }catch{
      const raw=Array.from(script,n=>n.toString(16).padStart(2,'0')).join('')
      output.push('Script (hex)',...(raw.match(/.{1,16}/g)||['empty']))
    }
  })
  // Script data alone cannot prove validity or the fee. Never request UTXOs
  // here: decoding a transaction must stay entirely on this device.
  const eligible=!tx.isCoinbase()&&tx.ins.every(input=>input.script.length||input.witness.length)
  return {demo,review,eligible,hex,id}
}

// Submit only once. A timeout, unexpected response or network error can come
// after relay, so never retry or report that the payment did not happen.
export async function broadcast(tx,signal){
  if(tx.demo)return ['Practice complete','No data sent ♥']
  if(!tx.eligible)throw Error('Cannot submit')
  const controller=new AbortController()
  const cancel=()=>controller.abort()
  if(signal.aborted)throw signal.reason
  signal.addEventListener('abort',cancel,{once:true})
  const timer=setTimeout(cancel,15000)
  try{
    const res=await fetch('https://mempool.space/api/tx',{
      method:'POST',body:tx.hex,headers:{'Content-Type':'text/plain'},
      redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal
    })
    if(res.ok&&(await res.text()).trim()===tx.id)return ['Relay accepted','Not confirmed','TXID',...tx.id.match(/.{1,16}/g)]
    if(res.status===400||res.status===429)return ['Relay refused','HTTP '+res.status,'Check your wallet','before retrying.']
  }catch{
    if(signal.aborted)throw signal.reason
  }finally{
    clearTimeout(timer)
    signal.removeEventListener('abort',cancel)
  }
  return ['Status unknown','May have sent!','Check your wallet','before retrying.','TXID',...tx.id.match(/.{1,16}/g)]
}
