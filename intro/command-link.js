// One DOS line, shared by the preview redirect and the computer. Leave room
// for C:\> and the cursor on the 18 x 6 screen. Never dispatch keystrokes.
export function linkedCommand(params){
  const commands=params.getAll('cmd')
  if(commands.length!==1)return ''
  const [value]=commands
  if(value.length>104||/[\p{Cc}\p{Zl}\p{Zp}]/u.test(value))return ''
  // URLSearchParams reads literal plus signs as spaces in ?cmd=d++.
  if(/^d  (?:\.exe)?$/i.test(value))return 'd++'
  const line=value.trim()
  const match=/^([a-z0-9+_-]+(?:\.(?:exe|txt))?)(?: +(.+))?$/i.exec(line)
  if(!match)return ''
  const [,name,arg]=match
  // Open these tools at their prompt. Only the built-in demo can be shared.
  if(/^(?:broadcast|decode)(?:\.exe)?$/i.test(name)&&!/^demo$/i.test(arg||''))return name
  return line
}
