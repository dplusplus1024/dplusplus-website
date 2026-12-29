// Shared by Home, the greeting study, the other views and the project frames.
const ease='cubic-bezier(.18,.78,.29,1)'
const settled={opacity:1,transform:'none'}

export function greetingMotion(panel,onTrack){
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
    // Keep a form or a row of social links together. Exclude hidden steps
    // and error messages so interaction never replays the entrance.
    const parts=panel.querySelectorAll([
      ':scope > p:not([role=alert])', ':scope > form:not([hidden])',
      ':scope > .social', ':scope > .actions:not(.social) > *'
    ].join(','))
    parts.forEach((part,index)=>{
      if(part.matches('.primary'))pop(part,delay,320,.86)
      else lift(part,delay,index===0?12:8)
      delay+=index===0?85:70
    })
  }
  function cascade(){
    pop(panel.querySelector('h1'),75,400,.78)
    follow(190)
  }
  return {animate,pop,lift,follow,cascade}
}
