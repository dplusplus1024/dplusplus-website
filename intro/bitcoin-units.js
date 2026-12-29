// Amounts count the smallest on-chain unit. Rates can be fractional.
// Drop grouping for large values so even the maximum fits on the CRT.
export function bitcoin(n){
  const grouped=n.toLocaleString('en-US')
  return '₿'+(grouped.length<=17?grouped:String(n))
}

export function feeRate(n,prefix=''){
  if(n>0&&n<.001)return '<'+prefix+'0.001'
  return prefix+Number(n.toFixed(3))
}
