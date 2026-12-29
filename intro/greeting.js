// The quick entrance and the scrubbable study use the same four tracks.
const ease='cubic-bezier(.18,.78,.29,1)'
const settled={opacity:1,transform:'none'}

export function greetingMotion(panel,onTrack){
  const copy=panel.querySelector('.intro')
  const actions=panel.querySelector('.actions')
  function animate(target,frames,delay,duration,easing=ease,fill='backwards'){
    onTrack(target.animate(frames,{delay,duration,easing,fill}))
  }
  function pop(element,delay,duration,scale){
    animate(element,[
      {opacity:0,transform:'scale('+scale+')'},
      {opacity:1,offset:.4},settled
    ],delay,duration)
  }
  function lift(element,delay,distance){
    animate(element,[{opacity:0,transform:'translateY('+distance+'px)'},settled],delay,320)
  }
  function follow(delay){
    lift(copy,delay,12)
    pop(actions.querySelector('.primary'),delay+85,320,.86)
    lift(actions.querySelector('#shuffle'),delay+155,8)
  }
  function cascade(){
    pop(panel.querySelector('h1'),75,400,.78)
    follow(190)
  }
  return {animate,pop,lift,follow,cascade}
}
