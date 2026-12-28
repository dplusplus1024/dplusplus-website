// The loader and the small decal on the 486 use one piece of artwork.
// Times in seconds. Two taps, the second smaller, then a quiet interval.
export const enamel='#ffcced'
export const heartPath='M4 2H8V3H9V5H11V3H12V2H16V3H18V5H19V10H17V12H15V14H13.5V15.5H12.5V16.5H11.5V17.5H10.5V19H9.5V17.5H8.5V16.5H7.5V15.5H6.5V14H5V12H3V10H1V5H2V3H4Z'
export const glintPath='M4 4H7V6H5V8H3V5H4Z'
export const pulse=[[0,1],[.10,1.19],[.205,1],[.29,1.11],[.435,1],[.96,1]]
export function heartScale(t,initial=1){
  for(let i=1;i<pulse.length;i++){
    const [b,to]=pulse[i]
    if(t>b)continue
    const [a,from]=pulse[i-1]
    const u=Math.max(0,(t-a)/(b-a))
    const start=i===1?initial:from
    return start+(to-start)*u*u*(3-2*u)
  }
  return 1
}
