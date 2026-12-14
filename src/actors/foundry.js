import {chassis,paint,steel,iron,seal,black,sides} from './surfaces.js';

const thighExtra=21,shinExtra=18;
const brass=paint(0xb48550,.69,.37),copper=paint(0x99422c,.46,.4),ochre=paint(0xe7a12d,.42,.35),
  gold=paint(0xffc459,.53,.31),bronze=paint(0x73503e,.76,.39),hot=paint(0xff942f,.05,.35,2.6),
  lamp=paint(0xffdb88,.1,.33,2.7),rubber=paint(0x292328,.27,.65);

function lens(p,x,y,z,r,grid=true){
  for(const [m,size,d] of [[rubber,1.2,0],[bronze,1.13,.13],[brass,1.04,.26],[black,.92,.29],[hot,.86,.34],[lamp,.72,.39]])
    p.rod(m,[x,y,z+r*.32],[x,y,z-d*r],r*size,r*size,24);
  if(grid)for(const s of sides){
    const u=s*.35*r;
    p.pipe(bronze,[[x+u,y-r,z],[x+u,y-r*.68,z-r*.48],[x+u,y+r*.68,z-r*.48],[x+u,y+r,z]],r*.065);
    p.rod(brass,[x-r,y+u,z-r*.45],[x+r,y+u,z-r*.45],r*.055);
  }
  if(r>20)for(let i=0;i<10;i++){
    const a=(i+.5)*Math.PI/5;
    p.rivet(x+r*1.085*Math.sin(a),y+r*1.085*Math.cos(a),z-r*.21,2.2);
  }
}
function wheel(p,x,y,z,r){
  p.rod(bronze,[x-5,y,z],[x+3,y,z],r,r,24);
  p.rod(rubber,[x+3,y,z],[x+4,y,z],r*.8,r*.8,24);
  for(let j=0;j<10;j++){
    const a=j*Math.PI/5,b=Math.sin(a),d=Math.cos(a);
    p.rod(brass,[x+4,y+r*.25*b,z+r*.25*d],[x+4,y+r*.82*b,z+r*.82*d],r*.1,r*.115,6);
    p.rod(bronze,[x,y+r*.98*b,z+r*.98*d],[x+4,y+r*.98*b,z+r*.98*d],r*.15,r*.15,6);
  }
  p.rod(steel,[x+3,y,z],[x+7,y,z],r*.32,r*.29,8);
  p.rod(seal,[x+7,y,z],[x+8,y,z],r*.16,r*.16,6);
}
function boiler(p){
  p.hull(copper,[[84,0,2,43,34],[91,0,2,56,47],[110,0,0,67,51],[155,0,0,61,49],[177,0,0,44,31]],.68,20,true);
  for(const y of [94,151])p.hull(bronze,[[y,0,0,62,49],[y+6,0,0,64,51]],.69,20,true);
  lens(p,0,134,-53,35);
  p.bilateral((p,s)=>{
    p.plate(copper,[[30,93,-44],[54,95,-37],[65,112,-26],[61,146,-31],[44,166,-39],[31,152,-48]],6,2);
    p.rod(brass,[41,97,-46],[57,101,-37],2);
    p.rod(bronze,[61,113,-33],[57,149,-36],2.2);
    for(const x of [38,51])for(const y of [104,152])p.rivet(x,y,-46,2.8);
    for(let i=0;i<4;i++)p.rod(black,[43,114+i*7,-45],[58,114+i*7,-36],2);
    p.pipe(brass,[[32,160,-26],[43,179,-37],[20,200,-43],[20,223,-17]],5);
    p.rod(bronze,[36,166,-29],[41,173,-35],7);
    // Chimneys sit behind the helmet, clear of the clavicle axis.
    const top=s>0?27:7;
    p.rod(rubber,[53,110,31],[53,top,31],14,15,24);
    for(const y of [top,top+27,75]){
      p.rod(brass,[53,y+5,31],[53,y,31],17,17,24);
      for(const dx of [-9,0,9])p.rivet(53+dx,y+2,15,1.5);
    }
    for(let j=0;j<5;j++)p.rod(iron,[53+12*Math.cos(j*1.25),top+7,31+12*Math.sin(j*1.25)],
      [53+12*Math.cos(j*1.25),top+25,31+12*Math.sin(j*1.25)],2);
    p.rod(seal,[53,top,31],[53,top-1,31],12,12,24);
  });
  p.pipe(bronze,[[16,82,27],[40,40,19],[77,15,0],[109,21,-8],[109,32,-8]],4);
  const lantern=p.part('Lantern',109,29,-8);
  lantern.rod(brass,[109,30,-8],[109,40,-8],5);
  lantern.hull(lamp,[[40,109,-8,10,10],[50,109,-8,13,13],[69,109,-8,10,10]],1,14,true);
  for(const y of [38,67])lantern.rod(brass,[109,y,-8],[109,y+5,-8],15,16,16);
  for(let i=0;i<6;i++){
    const x=109+Math.cos(i*Math.PI/3)*13,z=-8+Math.sin(i*Math.PI/3)*13;
    lantern.rod(bronze,[x,40,z],[x,69,z],1.6);
  }
  return lantern.node;
}
function hopper(p){
  p.hull(rubber,[[77,0,0,51,40],[90,0,-5,62,49],[135,0,-6,79,54],[169,0,0,57,38]]);
  p.hull(ochre,[[87,0,0,49,56],[100,0,0,63,62],[138,0,0,71,62],[151,0,0,54,54]],.55,16);
  p.plate(bronze,[[-49,103,-58],[49,103,-58],[38,153,-60],[-38,153,-60]],12,4);
  p.plate(black,[[-38,113,-66],[38,113,-66],[29,145,-66],[-29,145,-66]],8);
  for(const x of [-22,-7,8,23])p.rod(lamp,[x,120,-69],[x-4,138,-69],3);
  p.hull(bronze,[[40,0,64,82,39],[59,0,64,78,38],[163,0,50,63,33]],.29);
  p.hull(ochre,[[36,0,64,81,43],[44,0,64,84,45],[52,0,64,81,44]],.38);
  for(let i=0;i<12;i++){
    const x=(i-5.5)*12,z=52+i%3*12,h=11+i*17%21;
    p.hull(i%3?iron:gold,[[h,x+3,z,5,6],[h+11,x,z,18,14],[47,x,z,16,12]],1,5);
  }
  p.bilateral(p=>{
    p.pipe(brass,[[0,103,-68],[49,103,-67],[60,119,-52],[73,145,-25]],4);
    p.rod(iron,[70,46,32],[61,139,18],6);
    p.rod(steel,[70,55,30],[93,129,12],4);
    for(const y of [104,144])p.rivet(46,y,-62,3);
    p.rod(black,[44,96,15],[44,30,15],9);
    p.rod(brass,[44,30,15],[44,24,15],11);
    for(let i=0;i<4;i++)p.rivet(11+17*i,44,20,2.5);
    p.plate(ochre,[[55,50,26],[69,50,26],[62,128,23],[53,131,23]],6,2);
    p.rod(iron,[67,58,25],[62,123,22],2.5);
    p.rod(ochre,[6,93,-60],[33,92,-60],4);
    p.rivet(29,92,-65,2.5);
  });
}

function helmet(body,heavy,m){
  const p=body.part('Visor',0,86,-16);
  p.hull(seal,[[47,0,-18,20,19],[55,0,-18,30,28],[85,0,-18,31,30],[96,0,-13,21,19]],.64,18,true);
  p.hull(m,[[27,0,-12,11,13],[29,0,-12,19,20],[38,0,-12,31,31],[51,0,-12,37,38],[60,0,-12,38,39]],.94,24,true);
  p.hull(heavy?gold:brass,[[54,0,-14,37,38],[59,0,-16,43,43],[62,0,-16,43,43]],.85,24,true);
  p.bilateral(p=>{
    p.pipe(bronze,[[14,31,-22],[21,37,-34],[25,53,-42]],2.2);
    p.rivet(26,48,-39,2.5);
    if(heavy)p.rod(lamp,[12,69,-49],[12,82,-49],3.5);
    else lens(p,14,73,-48,9,false);
  });
  if(heavy)lens(p,0,21,-18,16);
  else for(let i=-3;i<=3;i++)p.rod(brass,[i*5,87,-44],[i*5,94,-41],1.4);
  return p.node;
}

function arm(body,s,heavy,m,edge){
  const x=heavy?92:83;
  const clav=body.part('Clavicle',55,108,0,s);
  clav.rod(iron,[48,114,0],[x,114,0],27);
  const cover=clav.part('Mantle',x,108,0);
  cover.hull(m,[[74,x+9,1,16,21],[81,x+11,0,29,31],[96,x+15,0,36,39],[126,x+19,0,39,43],[137,x+20,0,39,42]],.71,20,true);
  cover.hull(edge,[[127,x+19,0,40,45],[136,x+20,0,41,45],[141,x+20,0,39,44]],.72,20,true);
  cover.plate(m,[[x-14,100,-34],[x+6,84,-35],[x+40,94,-32],[x+53,124,-33],[x-9,125,-43]],10,2);
  for(const i of [0,1,2,3])cover.rivet(x-3+i*14,132,-45,2.5);
  for(const i of [0,1,2])cover.rod(black,[x+5,104+6*i,-47],[x+27,103+6*i,-45],1.7);
  for(const z of [-18,0,18])cover.rod(bronze,[x+46,91,z],[x+58,124,z],1.6);
  cover.pipe(edge,[[x-10,125,-36],[x-19,96,-21],[x-15,81,0],[x-10,94,30],[x-5,125,39]],3.2,10);
  for(const offset of [0,23]){
    cover.pipe(bronze,[[x+offset-4,82,-19],[x+offset,95,-37],[x+offset+6,127,-44]],1.2);
    cover.rivet(x+offset,98,-40,2.2);
  }
  cover.rod(edge,[x+53,102,-8],[x+58,126,-12],3);
  const a=clav.part('UpperArm',x,112,0);
  a.hinge(x,112,0,23,edge);
  a.rod(rubber,[x,112,0],[114,198,-6],19,16);
  for(const z of [-17,0,17]){
    a.rod(bronze,[x+6,119,z],[116,164,z-4],7);
    a.rod(steel,[x+12,142,z],[121,194,z-4],5.5);
  }
  a.pipe(brass,[[x+10,120,6],[x+34,150,5],[131,192,5]],3);
  const e=a.part('Elbow',116,190,-5);
  a.extend(e.node,132,177,15);
  e.hinge(116,190,-5,18,edge);
  const w=e.part('ToolMount',124,221,-13);
  e.rod(iron,[116,186,-5],[124,235,-13],17);
  const drill=heavy&&s<0;
  if(drill){
    w.hull(m,[[193,121,-9,29,28],[206,124,-12,35,35],[242,128,-18,42,42]],1,24,true);
    w.rod(bronze,[128,242,-18],[128,249,-18],43);
    for(let j=0;j<16;j++){
      const x=128+40*Math.cos(j*Math.PI/8),z=-18+40*Math.sin(j*Math.PI/8);
      w.rod(iron,[x,242,z],[x,255,z],4,4,6);
    }
    w.rod(bronze,[128,249,-18],[128,262,-18],38,34,24);
    w.rod(steel,[128,261,-18],[128,265,-18],34,32,24);
    w.pipe(edge,[[96,212,-28],[116,204,-48],[141,205,-43],[155,215,-29]],3);
    for(let j=0;j<5;j++)w.rivet(99+j*14,237,-54+Math.abs(j-2)*6,3);
    const tool=w.part('Auger',128,247,-18);
    tool.rod(iron,[128,245,-18],[128,336,-18],35,1,24);
    const helix=Array.from({length:32},(_,j)=>{
      const r=34-j*1.03,t=j*.84;
      return [128+Math.sin(t)*r,249+j*2.6,-18+Math.cos(t)*r];
    });
    tool.pipe(brass,helix,4.2);
    return {arm:a.node,elbow:e.node,wrist:w.node,shoulder:cover.node,tool:tool.node};
  }
  w.hull(m,[[189,116,-5,21,20],[199,119,-9,28,28],[233,126,-15,32,33],[250,128,-16,29,30]],.75,18,true);
  for(const y of [199,245])w.rod(edge,[y===199?119:128,y,y===199?-9:-16],[y===199?120:128,y+7,y===199?-10:-17],y===199?30:33);
  for(const x of [107,140])for(const y of [208,238])w.rivet(x,y,-41,2.6);
  if(!heavy){
    w.plate(copper,[[102,210,-36],[126,205,-43],[149,213,-37],[146,236,-47],[109,241,-48]],9,2);
    for(const y of [218,224,230])w.rod(rubber,[115,y,-47],[133,y,-47],1.3);
  }
  if(heavy)for(const x of [101,118,135])w.plate(black,[[x,211,-45],[x+8,211,-46],[x+19,239,-50],[x+10,239,-51]],4);
  const hand=w.part('Grip',129,259,-18);
  hand.rod(rubber,[128,247,-16],[129,275,-20],19);
  hand.plate(bronze,[[110,255,-34],[143,255,-34],[151,271,-32],[143,281,-40],[110,274,-39]],13,3);
  for(const dx of [-14,0,14]){
    hand.rod(iron,[129+dx,269,-25],[131+dx,292,-32],8,7,7);
    hand.rod(bronze,[131+dx,292,-32],[131+dx,301,-19],7,6,7);
    hand.rod(iron,[131+dx,301,-19],[130+dx,294,-7],6,5,7);
    hand.rod(steel,[122+dx,291,-32],[138+dx,291,-32],4.5);
    hand.rivet(129+dx,271,-43,2.4);
  }
  hand.rod(brass,[114,263,-25],[103,284,-30],8);
  return {arm:a.node,elbow:e.node,wrist:w.node,shoulder:cover.node,grip:hand.node};
}

function leg(hip,s,m,edge){
  const l=hip.part('Hip',40,218,0,s);
  l.hinge(40,218,0,17,brass);
  l.rod(bronze,[65,215,0],[76,215,0],20,20,18);
  l.rod(brass,[76,215,0],[79,215,0],16,16,18);
  l.rod(black,[79,215,0],[80,215,0],9,9,8);
  if(m===copper)wheel(l,79,215,0,17);
  else{
    l.plate(bronze,[[44,195,-22],[61,195,-25],[69,216,-25],[66,237,-24],[45,236,-24]],10);
    l.plate(ochre,[[46,201,-28],[60,201,-28],[62,229,-28],[46,229,-28]],4);
    l.rod(iron,[41,208,-31],[65,208,-31],3.2);
  }
  l.hull(m,[[193,46,0,20,20],[206,47,0,27,26],[233,49,0,24,23]],.68);
  for(const z of [-14,16]){
    l.rod(bronze,[42,221,z],[53,258,z-4],12);
    l.rod(steel,[47,236,z],[58,274,z-6],8);
  }
  l.pipe(brass,[[39,217,-16],[27,234,-24],[35,265,-22],[49,271,-18]],4);
  const k=l.part('Knee',56,267,-6);
  l.extend(k.node,235,259,thighExtra);
  k.hinge(56,267,-6,19,edge);
  k.rod(bronze,[77,267,-7],[87,309,1],6);
  k.rod(edge,[79,309,1],[91,309,1],12,11,16);
  k.rod(iron,[90,309,1],[93,309,1],7,7,12);
  k.rod(steel,[92,309,1],[95,309,1],4,4,6);
  k.rod(black,[56,267,-6],[65,323,0],17);
  k.hull(m,[[263,56,-4,18,18],[275,58,-4,28,30],[311,64,0,26,26],[318,65,0,21,24]],.52);
  k.plate(edge,[[31,278,-29],[79,270,-28],[85,282,-34],[35,290,-35]],8);
  for(const x of [44,78])k.rivet(x,298,-28,3);
  k.rod(edge,[43,311,-26],[82,311,-24],2);
  for(const i of [0,1,2])k.rod(rubber,[50+i*8,294,-33],[50+i*8,305,-30],1.3);
  const foot=k.part('Ankle',65,320,0);
  k.extend(foot.node,286,308,shinExtra);
  foot.hull(iron,[[311,65,0,20,22],[323,68,-7,31,34],[348,68,-10,35,43]],.46);
  foot.hull(m,[[317,68,-16,20,17],[330,69,-23,29,25],[343,69,-23,31,27]],.5);
  foot.hull(rubber,[[341,69,-10,36,45],[350,69,-10,37,46]],.42);
  for(const x of [44,61,78,95]){
    foot.plate(iron,[[x-6,329,-46],[x+6,329,-46],[x+8,349,-56],[x-8,349,-56]],8);
    foot.rivet(x,337,-54,1.8);
  }
  return {leg:l.node,knee:k.node,ankle:foot.node};
}
export function foundry(parent,heavy){
  const r=chassis(parent,heavy?'Ore carrier':'Steam guard',heavy?.00985:.0095,350+thighExtra+shinExtra,true);
  const m=heavy?ochre:copper,edge=heavy?gold:brass;
  const hip=r.part('Pelvis',0,213,0);
  hip.hull(rubber,[[141,0,0,36,33],[166,0,0,49,39],[208,0,0,43,35],[223,0,0,32,28]],.87,18,true);
  for(const y of [159,176,194])hip.rod(iron,[0,y,0],[0,y+6,0],42);
  if(heavy){
    hip.rod(ochre,[-41,179,-32],[41,179,-32],21,21,20);
    for(let i=0;i<8;i++)hip.rod(iron,[-26+i*7,179,-32],[-22+i*7,179,-32],22,22,20);
  }else lens(hip,0,199,-35,12,false);
  const body=hip.part('Boiler',0,157,0);
  body.node.position.y+=10*r.scale;
  if(heavy)hopper(body);else r.lantern=boiler(body);
  r.head=helmet(body,heavy,m);
  r.limbs=sides.map(s=>({...leg(hip,s,m,edge),...arm(body,s,heavy,m,edge)}));
  Object.assign(r,{pelvis:hip.node,body:body.node});
  return r;
}
