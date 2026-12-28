import * as T from 'three'

// Each row records the two REAR corners of each cap's molded top, in the
// keepsake's 1254-unit artwork space. Row 4 includes the one-piece space bar.
// The projected profiles deliberately intersect slightly under adjacent caps.
export const rows=[
  [[201,916,250,920],[263,921,313,924],[326,925,376,929],[389,930,438,934],
   [452,935,501,939],[514,940,563,944],[577,944,625,949],[638,949,687,953],
   [700,954,749,958],[763,958,811,962],[825,964,874,968],[887,968,936,973]],
  [[168,955,218,959],[230,960,280,964],[293,965,342,969],[355,970,404,974],
   [418,975,468,979],[481,980,531,984],[543,984,593,989],[605,989,653,994],
   [666,993,716,998],[728,998,778,1003],[789,1003,836,1008]],
  [[131,996,181,1001],[194,1001,244,1005],[256,1006,306,1010],[319,1011,369,1015],
   [381,1016,432,1020],[445,1020,495,1025],[507,1026,557,1030],[569,1031,618,1035],
   [630,1036,679,1040],[692,1040,741,1046]],
  [[91,1040,141,1045],[153,1046,203,1050],[215,1050,265,1055],[277,1056,636,1085],
   [649,1085,700,1090],[713,1092,763,1097],[777,1097,828,1102]]
]
const greenReturn='M 846 1015 L 892 1019 Q 897 1019 899 1024 L 905 1039 Q 906 1044 901 1050 L 845 1115 Q 842 1119 835 1118 L 721 1109 L 721 1085 Q 721 1080 725 1076 L 746 1051 Q 749 1048 754 1049 L 809 1053 L 839 1018 Q 841 1015 846 1015 Z'

// Sides widen toward the base of each injection-molded key. The rear row has
// the shortest visible skirts. The front row clears the ledge of the case.
export function profile([l,y,r,q],row){
  const d=[29,31,33,33][row],h=d+[28,28,28,25][row]
  return [
    'M',l+3,y-1,'L',r-5,q-1,'Q',r+1,q-1,r+3,q+5,
    'L',r+8,q+20,'Q',r+9,q+23,r+6,q+27,
    'L',r-18,q+h-3,'Q',r-21,q+h,r-25,q+h,
    'L',l-26,y+h-1,'Q',l-33,y+h-1,l-32,y+h-7,
    'L',l-28,y+d+3,'Q',l-28,y+d,l-24,y+d-5,
    'L',l-3,y+2,'Q',l-1,y-1,l+3,y-1,'Z'
  ].join(' ')
}

export {greenReturn}
const unit=x=>Math.min(1,Math.max(0,x))
const smooth=x=>unit(x)**2*(3-2*unit(x))
export function keycaps(parent,mold){
  const keys=[],scratch=new T.Vector3()
  function make(name,path,u,v,at,row,col,green=false){
    const cell=mold.part(parent,name)
    const origin=mold.locate(u,v,'front',at)
    mold.panel(cell,path,{plane:'front',at,depth:7,finish:green?'lime':'cream',
      originY:v,slope:green?.56:.46,radius:0})
    const delay=green?.53:.29*unit((u-85)/830)+row*.055
    const tilt=green?-.08:.098*Math.sin((col+1)*2.8+row)
    // Keep the ripple below the LED and power key in the final camera view.
    // The back row is closest to the switch, so it needs the shortest drop.
    const nearSwitch=smooth((u-460)/210)
    const lift=green?34:46-nearSwitch*Math.max(0,32-14*row)
    keys.push({cell,path,origin,delay,tilt,green,lift})
    return cell
  }
  rows.forEach((row,i)=>row.forEach((corners,j)=>{
    const [l,y,r,q]=corners
    make(r-l>200?'Space':'Key '+(i+1)+'.'+(j+1),profile(corners,i),
      (l+r)/2-11,(y+q)/2+31,241+i*40,i,j)
  }))
  const enter=make('Enter',greenReturn,818,1066,309,1,11,true)

  // One clock for the whole ripple. Tiny alternating tilts unwind completely
  // before contact. Enter is the only key that depresses after locking in.
  function place(progress){
    for(const {cell,origin,delay,tilt,green,lift} of keys){
      const u=unit((progress-delay)/(green?.35:.34))
      cell.visible=u>0
      if(!cell.visible)continue
      const fall=1-smooth(u),turn=1-smooth(u/.87)
      cell.userData.flight.value=.34*fall
      const pop=smooth(u/.48)
      const travel=lift*fall
      const rebound=Math.sin(Math.PI*unit((u-.66)/.34))**2*.54
      const press=green?Math.sin(Math.PI*unit((progress-.88)/.12))**2*3.3:0
      cell.rotation.set(-.145*turn,.13*turn,tilt*turn)
      cell.scale.setScalar(pop)
      scratch.copy(origin).multiplyScalar(pop).applyQuaternion(cell.quaternion)
      cell.position.copy(origin).sub(scratch)
      cell.position.y+=travel+rebound-press
    }
  }
  place(0)
  return {place,enter,keys}
}
