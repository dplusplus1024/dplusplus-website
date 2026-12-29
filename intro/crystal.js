import * as T from 'three'
import {keycaps} from './keycaps.js'
import {tube} from './tube.js'
import {beats} from './score.js'
import {locate} from './mold.js'

const clamp=x=>Math.max(0,Math.min(x,1))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const phase=(t,[a,b])=>clamp((t-a)/(b-a))
const go=(t,range)=>smooth(phase(t,range))

// Glide into alignment, take up the clearance at the clip and spring back.
// No frozen frames between the two moves. All contacts have zero velocity.
function seat(u,clearance=.145){
  const glide=1-smooth(u/.635)
  const snap=1-smooth((u-.535)/.28)
  const settle=Math.sin(Math.PI*clamp((u-.815)/.185))
  return (1-clearance)*glide+clearance*snap+.006*settle*settle
}
const tmp=new T.Vector3()
function move(g,center,x,y,z,a=0,b=0,c=0,scale=1,flight=0){
  g.scale.setScalar(scale)
  g.rotation.set(a,b,c)
  g.position.copy(center).sub(tmp.copy(center).multiplyScalar(scale).applyQuaternion(g.quaternion))
  g.position.x+=x;g.position.y+=y;g.position.z+=z
  g.userData.flight.value=flight
}
const center=(x,y,z)=>new T.Vector3(x,y,z)
const face='M 321 218 Q 279 215 276 254 Q 267 445 276 631 Q 277 668 306 673 Q 582 696 854 706 Q 888 707 889 666 L 889 294 Q 889 256 854 252 Q 564 226 321 218 Z'
const aperture='M 325 222 Q 283 219 280 254 Q 271 445 280 631 Q 281 665 306 669 Q 582 692 854 702 Q 884 703 885 666 L 885 294 Q 885 260 854 256 Q 564 230 325 222 Z'
const switchContour='M 808 839 L 868 842 Q 883 843 882 858 L 882 918 Q 882 934 867 933 L 809 930 Q 795 929 796 915 L 796 852 Q 795 839 808 839 Z'
const mouseOutline='M 1114 958 Q 1167 956 1199 988 Q 1218 1004 1215 1068 L 1164 1154 Q 1136 1199 1034 1187 Q 972 1178 974 1132 Q 971 1092 985 1065 L 1037 985 Q 1053 959 1114 958 Z'

export {switchContour,mouseOutline,seat}

// Most of the apparent color lives on the material at rest. Polished edges,
// molded posts and interference highlights become visible as the parts move.
export function crystal(model,k,m,base){
  const {panel,part}=m
  const {box,cyl,acrylic,chrome,pearl}=k
  const tower=part(model,'Computer')
  const left=part(tower,'Left rail'),right=part(tower,'Right rail')
  const top=part(tower,'Case lid'),front=part(tower,'Socketed faceplate')
  const core=part(tower,'Tube and yoke')
  const rear=part(tower,'Vented bucket'),cheek=part(tower,'Side glazing')
  const crown=part(tower,'Clear monitor lid'),bezel=part(tower,'Bezel')
  const glass=part(tower,'Screen glass')
  const deck=part(model,'Keybed'),mouse=part(model,'Mouse')
  const stud=k.opal(0xe0dbff,.78,.64)
  function peg(g,x,y,z,r=3,h=9){
    cyl(g,stud,x,y,z,r,h,16)
    cyl(g,chrome,x,y+h*.45,z,r*.83,.52,16)
    cyl(g,pearl,x,y+h*.49,z,r*.4,.33,13)
  }
  function lock(g,x,y,z){
    box(g,acrylic,x,y,z,9,18,5,1.8)
    box(g,chrome,x,y-7,z,9,3.6,6,1)
  }
  // Lower chassis. Stop each wall independently on the tray.
  // Tuck the inner wall behind the faceplate's rounded left edge.
  box(left,acrylic,-155,37,0,6,66,299,2)
  for(const g of [left,right]){
    const sign=g===left?-1:1
    for(const z of [-135,132]){
      peg(g,151*sign,z<0?69:38,z,5,z<0?51:59)
      lock(g,154*sign,z<0?48:15,z)
    }
  }
  panel(right,'M 972 806 L 1204 562 Q 1221 565 1220 588 L 1221 702 Q 1221 719 1212 731 L 976 985 L 962 977 Z',
    {plane:'right',at:166,depth:6,order:4})
  // The visible right ledge is the exposed end of a thick, clear deck.
  panel(top,'M 178 745 Q 184 727 187 711 L 393 508 Q 401 499 420 499 L 1196 553 Q 1215 555 1211 571 L 973 804 Z',
    {plane:'top',at:70,originY:770,slope:-.13,slopeX:.0104,depth:5,zone:1,order:6})
  for(const [u,v] of [[250,709],[441,535],[883,754],[1055,572]]){
    const y=70-.13*(v-770)+.0104*(u-500)
    const pin=locate(u,v,'top',y)
    peg(top,pin.x,pin.y,pin.z,5.1,9)
  }
  panel(front,'M 172.5 770 Q 173 762 180 745 Q 184 739 194 740 L 954 787 Q 981 788 980 818 L 979 965 Q 979 987 956 978 L 199 916 L 178 916 Q 172.5 916 172.5 909 Z',
    {at:159,depth:9,order:9,zone:2,holes:[
      'M 297 810 Q 297 800 310 802 L 618 823 Q 628 824 628 839 L 627 882 Q 626 892 614 891 L 305 870 Q 295 869 295 855 Z',
      switchContour]})
  // The bezel clips to the case. It travels with the drive, then stays
  // flush with the front panel while the internal tray seats on its rails.
  const slot=part(model,'Drive bezel')
  panel(slot,'M 294 811 Q 294 797 310 798 L 619 820 Q 632 821 631 838 L 630 883 Q 629 896 613 895 L 304 873 Q 292 872 292 856 Z',
    {at:161,depth:10,finish:'blue',order:10})
  // Empty blue key with its mechanical switch below. Its live HTML twin is
  // the same key used by the finished homepage for manual CRT power control.
  panel(front,switchContour,{at:161,depth:8,finish:'blue',order:10})
  const white=new T.MeshBasicMaterial({color:0xffffff})
  const p=locate(832.7,883.3,'front',162)
  const ring=new T.TorusGeometry(6.27,.84,8,36,Math.PI*1.68)
  k.mesh(front,white,ring,p.x,p.y-.63,162).rotation.z=Math.PI*.66
  box(front,white,p.x,p.y+4,162.1,1.68,7.5,1.68,.75)

  // Tube, bell, winding, neck and supporting electronics sit inside a five
  // piece shell. The open front frame has a real hole, including its inner wall.
  tube(core,k)
  panel(glass,face,{at:136,depth:9,finish:'screen',radius:1.7,order:6})
  box(rear,k.opal(0x867fc3,.52,.56),0,204,-133,294,126,7,3.3)
  box(rear,acrylic,-144,188,-60,5,160,148,2)
  // The foot below the vents travels with the rear shell. Its lower
  // edge shares the lid's cutout in mold.js (atlas x + y = 1683).
  panel(rear,'M 1033 239 L 1168 139 L 1173 455 Q 1172 467 1163 476 L 1086 551 L 1086 597 L 1033 650 Z',
    {plane:'right',at:151,depth:6,order:5})
  panel(rear,'M 1027 120 L 1149 129 Q 1170 130 1170 145 L 1042 276 L 1027 263 Z',
    {plane:'top',at:270,depth:6,zone:3,order:6})
  box(rear,k.opal(0xbfbbfa,.5,.62),-4,264,-65,291,6,143,2)
  for(const x of [-128,129])for(const y of [132,259]){
    box(rear,pearl,x,y,9,8,7,26,2)
    box(rear,chrome,x,y,24,6,6,9,1.5)
  }
  panel(cheek,'M 939 202 L 1033 106 Q 1045 106 1046 123 L 1045 686 Q 1045 703 1035 714 L 951 794 L 939 778 Z',
    {plane:'right',at:156,depth:6,order:7})
  box(cheek,acrylic,-154,190,71,5,220,124,2)
  for(const x of [-145,146]){
    for(const z of [34,116])peg(cheek,x,103,z,5,48)
    for(const y of [103,269])box(cheek,chrome,x,y,126,5,6,33,1.7)
  }
  panel(crown,'M 190 155 Q 191 144 203 128 L 272 53 Q 280 45 297 47 L 1020 100 Q 1039 101 1042 113 L 959 209 Z',
    {plane:'top',at:308,depth:8,order:8})
  for(const x of [-137,0,137])for(const z of [34,114])peg(crown,x,298,z,4.7,14)
  panel(bezel,'M 190 162 Q 190 139 212 140 L 939 188 Q 963 190 963 212 L 963 766 Q 964 793 940 791 L 204 744 Q 183 743 184 720 Z',
    {at:145,depth:15,holes:[aperture],radius:.86,order:10})
  for(const x of [-140,140])for(const y of [97,283]){
    cyl(bezel,stud,x,y,119,4,28).rotation.x=Math.PI/2
    cyl(bezel,chrome,x,y,106,3,3).rotation.x=Math.PI/2
  }

  // Smooth, sealed acrylic plate. The beveled front and side lips are
  // separate to preserve the low viewing angle as the board slides in.
  const caps=keycaps(deck,m)
  const deckShape='M 24 1106 Q 24 1100 29 1095 L 173 928 L 173 916 L 969 975 L 803 1173 Z'
  panel(deck,deckShape,{at:265,depth:13,finish:'glass',zone:5,slope:.86,slopeX:-.069,originY:1040,order:4})
  panel(deck,'M 24 1107 L 62 1095 L 799 1153 L 819 1167 L 815 1206 Q 813 1221 795 1220 L 44 1170 Q 20 1169 20 1148 Z',
    {at:344,depth:10,order:6,zone:4})
  panel(deck,'M 787 1166 L 948 972 L 973 980 L 973 1021 L 813 1214 Q 808 1220 796 1219 Z',
    {at:252,depth:9,slope:.88,originY:1060,order:5,zone:6})
  panel(mouse,mouseOutline,{at:272,depth:6,slope:.74,originY:1072,finish:'blue',order:12})
  const mPos=locate(1100,1068,'front',272)
  const dPos=locate(505,1050,'front',276)
  const snaps=[
    [left,beats.left,center(-157,35,0),-100,52,0,.04,0,.38],
    [right,beats.right,center(165,35,0),72,62,0,-.04,-.1,-.32],
    [front,beats.front,center(0,36,155),-32,32,168,.17,.22,0],
    [top,beats.lid,center(0,73,0),0,171,0,.12,0,-.06],
    [core,beats.tube,center(0,182,32),-22,400,0,-.06,-.68,-.04],
    [rear,beats.bucket,center(0,180,-71),-10,48,-219,-.08,.16,0],
    [cheek,beats.wall,center(155,185,74),76,28,6,-.18,-.22,-.042],
    [glass,beats.glass,center(0,187,136),-13,29,156,.095,.18,0],
    [crown,beats.crown,center(0,304,58),22,150,0,.12,0,.056],
    [bezel,beats.bezel,center(0,190,140),-40,40,205,.08,.13,-.032]
  ]
  function place(t,portrait){
    slot.visible=base.drive.visible && t<beats.landed
    slot.position.copy(base.drive.position)
    slot.scale.copy(base.drive.scale)
    // Keep one WebGL surface through the entire ripple. The browser can
    // paint the interactive screen once the last cap is at rest.
    tower.visible=t<beats.landed
    for(const [g,times,p,x,y,z,a,b,c] of snaps){
      const u=phase(t,times),v=seat(u,g===core?.078:.156),tilt=1-smooth(u/.8)
      g.visible=u>0
      if(!g.visible)continue
      const rigid=g===core || g===bezel || g===crown || g===glass || g===top || g===front
      const growth=rigid?1:smooth(u/.41)
      const approach=1-smooth(u/.625)
      const fromSide=g===bezel||g===front||g===glass
      const above=g===crown || g===top
      const yaw=g===core?1-smooth(phase(t,beats.orient)):tilt
      move(g,p,x*v-(fromSide?360:0)*approach,y*v+(above?358:0)*approach,z*v,a*tilt,b*yaw,c*tilt,growth,1-smooth((u-.52)/.35))
    }
    // The full-depth carrier is enclosed once the crown is seated.
    if(t>=6.90)core.visible=false
    const u=phase(t,beats.keyboard),v=seat(u),mouseU=phase(t,beats.mouse)
    deck.visible=u>0 && t<beats.landed
    mouse.visible=mouseU>0 && t<beats.landed
    move(deck,dPos,-36*v,-(portrait?38:97)*v,33*v,.22*v,-.17*v,.05*v,smooth(u/.38),v)
    const glide=seat(mouseU)
    move(mouse,mPos,72*glide,56*glide,-55*glide,-.14*glide,.47*glide,-.12*glide,smooth(mouseU/.39),glide)
    caps.place(phase(t,beats.keys))
    m.keyTravel.value=phase(t,beats.keys)
    m.sweep.value=-410+2140*go(t,beats.sheen)
  }
  return {place,deck,mouse,tower,enter:caps.enter}
}
