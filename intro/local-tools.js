// Pure text tools for the 18-column CRT. Never run input as JavaScript.
function calculate(text) {
  if (!text) return ['CALC (2+3)*4', '+ - * / % ^', '% is remainder']
  if (text.length>256) return ['Max 256 characters']
  const tokens=text.match(/(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|\S/gi)
  let i=0
  function take(token) {
    if (tokens[i]!==token) return false
    i++
    return true
  }
  function check(n) {
    if (!Number.isFinite(n)) throw Error('Out of range')
    if (Number.isInteger(n) && !Number.isSafeInteger(n)) throw Error('Integer too large')
    return n
  }
  // Exponentiation is right-associative and binds more tightly than unary -.
  function power() {
    if (take('-')) return -power()
    if (take('+')) return power()
    let n
    if (take('(')) {
      n=sum()
      if (!take(')')) throw Error('Missing )')
    } else {
      if (!/^[.\d]/.test(tokens[i])) throw Error('Syntax error')
      n=Number(tokens[i++])
      if (Number.isNaN(n)) throw Error('Syntax error')
      check(n)
    }
    return take('^') ? check(n**power()) : n
  }
  function product() {
    let n=power()
    while (['*','/','%'].includes(tokens[i])) {
      const op=tokens[i++], b=power()
      if (op!=='*' && b===0) throw Error('Divide by zero')
      n=check(op==='*' ? n*b : op==='/' ? n/b : n%b)
    }
    return n
  }
  function sum() {
    let n=product()
    while (tokens[i]==='+' || tokens[i]==='-') {
      const op=tokens[i++], b=product()
      n=check(op==='+' ? n+b : n-b)
    }
    return n
  }
  try {
    const n=sum()
    if (i!==tokens.length) return ['Syntax error']
    // Drop ordinary binary rounding noise while preserving exact integers.
    return ['= '+(Number.isInteger(n) ? n : Number(n.toPrecision(15)))]
  } catch (error) {
    return [error.message]
  }
}

function hexDump(text) {
  if (!text) return ['HEXDUMP Hello','Show UTF-8 bytes']
  if (text.length>4096) return ['Max 4096 bytes']
  const bytes=new TextEncoder().encode(text)
  if (bytes.length>4096) return ['Max 4096 bytes']
  const hex=(n,width)=>n.toString(16).toUpperCase().padStart(width,'0')
  const lines=['UTF-8  '+bytes.length+(bytes.length===1?' byte':' bytes')]
  // Leave one column for the pager arrow, including on a full row.
  for (let i=0;i<bytes.length;i+=4) {
    const row=[...bytes.subarray(i,i+4)]
    const data=row.map(n=>hex(n,2)).join('').padEnd(8)
    const ascii=row.map(n=>n>=32 && n<127?String.fromCharCode(n):'.').join('')
    lines.push(hex(i,3)+' '+data+' '+ascii)
  }
  return lines
}

function tree(path) {
  const entries=Array.from(document.querySelectorAll('#projects a'),link=>({
    hash:link.hash, title:link.querySelector('strong').textContent,
    description:link.querySelector('span').textContent
  }))
  const query=path.toLowerCase().replaceAll('\\','/').replace(/^(?:c:)?\/*/,'')
    .replace(/^projects\//,'').replace(/^#/,'').replace(/\/$/,'')
  if (!query || ['projects','index','pow'].includes(query)) {
    return ['C:\\','|--WHOIS','|--ENTROPY','+--PROJECTS ('+entries.length+')','TREE 03 for info',
      ...entries.map(({title},i)=>String(i+1).padStart(2,'0')+' '+title)]
  }
  if (query==='whois') return ['#whois','Whois D++?']
  if (query==='entropy') return ['#entropy','Bitcoin school']
  const item=/^\d+$/.test(query) ? entries[Number(query)-1] :
    entries.find(e=>e.hash==='#'+query || e.title.toLowerCase()===query)
  return item ? [item.title,item.description,item.hash] : ['Path not found','Try TREE']
}

export function localTool(name,arg='') {
  switch (name) {
    case 'calc': return calculate(arg.trim())
    case 'hexdump': return hexDump(arg)
    case 'tree': return tree(arg.trim())
    case 'ver': return ['D++ DOS 1.0','320x240 CRT','18x6 TEXT MODE','640K of love ♥']
  }
}
