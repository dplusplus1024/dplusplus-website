// Times are in seconds on the shared score. A range is [start, finish].
// Hardware, camera, UI and durations can be changed independently here.
export const firstCut='macro' // 'stack' starts wide and reveals the greeting sooner
const landed=8.01
const settle=1.12 // Let the completed machine sit still before pressing Power.
const press=landed+settle
export const beats={
  flip:[.13,1.04], approach:[1.12,1.75], lever:[1.78,2.09],
  sink:[2.09,2.55],
  ramA:[2.27,2.92,3.12], ramB:[2.94,3.50,3.70],
  tray:[3.45,4.16], screws:[4.06,4.34], supply:[4.13,4.58],
  disk:[4.23,4.66], floppy:[4.34,4.81], leads:[4.76,4.99],
  left:[4.86,5.27],right:[4.97,5.39],front:[5.08,5.58],lid:[5.29,5.78],
  tube:[5.54,6.25],orient:[5.86,6.17],bucket:[6.01,6.56],wall:[6.18,6.69],
  glass:[6.23,6.80],crown:[6.39,6.97],bezel:[6.61,7.25],
  sheen:[6.84,7.31],docked:7.32,
  keyboard:[6.98,7.39],keys:[7.34,8.00],mouse:[7.23,7.81],cord:[7.35,7.72],
  landed,switch:[press,press+.18],power:press+.10,end:press+.84
}
export const mixes={
  macro:{name:'Close-up',seconds:beats.end,reveal:4.36},
  stack:{name:'Exploded view',seconds:5.85,reveal:.15},
  case:{name:'Case only',start:4.79,seconds:5.45,reveal:0}
}
export const gestures=[
  ['.opening h1','scan',0,.49],
  ['.opening h1 em','italic',.21,.57],
  ['.opening .intro','copy',.41,.44],
  ['.opening .primary','key',.55,.49],
  ['.opening #shuffle','link',.68,.44],
  ['#outer > footer .rail','footer',.62,.45]
]
// Optical keyframes. [seconds, focus X,Y,Z, vertical space in mm,
// minimum horizontal space on phones, elevation, azimuth, camera roll].
export const shots=[
  [0,   -50,134,-30,  94, 90,26,-10, -10],
  [.48, -50,134,-30,  80, 79,35,-14, -4],
  [1.12,-50,134,-30,  74, 77,58,  9, -3],
  [1.8, -49, 26,-30,  93, 91,47, 21,  0],
  [2.06,-47, 26,-30,  96, 95,43, 24,  0],
  [2.52,-31, 31,-34, 112,121,37, 14,  0],
  [2.96, 47, 31,-40,  97,141,29,-13,  0],
  [3.31, 55, 30,-39,  93,139,27,-19,  0],
  [3.85, 34, 26,-34, 200,244,38, -7,  0],
  [4.34,  0, 25,  0, 403,433,44, 17,  0],
  [4.78,  0, 28,  0, 418,455,33, 24,  0],
  [5.13,  0, 50,  0, 406,478,28, 27,  0],
  [5.74,  0,113,  0, 470,482,20, 34,  0],
  [6.10,  0,142,  0, 472,482,16, 28,  0],
  [6.92,  0,  0,  0, 482,482,13,17.5, 0],
  [beats.end,0,0,  0, 482,482,13,17.5, 0]
]
export const stops=[
  [.17,'Pin grid','168 gold pins on a 2.54 mm grid'],
  [1.1,'486DX2','66 MHz ceramic processor'],
  [2.03,'ZIF socket','The lever closes after the pins seat.'],
  [2.48,'Cooling','A finned heatsink meets the thermal pad.'],
  [2.84,'First SIMM','The first module enters at an angle.'],
  [3.51,'Second SIMM','Two 16 MB modules pivot into their clips.'],
  [4.16,'Chassis','The board settles onto brass standoffs.'],
  [4.58,'Drives','The floppy drive slides in from the front.'],
  [4.79,'Cables','Ribbon and power leads meet their sockets.'],
  [5.19,'Side panels','The rails snap onto the tray.'],
  [5.54,'Case lid','The locating posts meet the lid.'],
  [5.91,'Picture tube','Copper windings wrap the neck of the tube.'],
  [6.36,'Rear housing','The vented housing slides over the yoke.'],
  [6.57,'CRT glass','The curved screen meets its mounting band.'],
  [6.80,'Top panel','The clear cap seats on its posts.'],
  [7.02,'Bezel','The frame clips over the glass.'],
  [7.33,'Keyboard','A clear acrylic keyboard slides into place.'],
  [7.67,'Keycaps','The green Enter key lands last.'],
  [landed,'Assembled','The last key settles into place.'],
  [beats.power+.19,'Power on','The scanlines wake up.']
]
