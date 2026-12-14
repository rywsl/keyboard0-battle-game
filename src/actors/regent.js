import {chassis,paint,sides,seal,iron,black,steel} from './surfaces.js';

const violet=paint(0x714395,.51,.28),ember=paint(0xbf4124,.49,.3),
  velvet=paint(0x502e65,.18,.59),wine=paint(0x702c31,.25,.58),
  mint=paint(0x3ef5ad,.23,.17,1.1),sun=paint(0xff9d19,.26,.23,1.33),
  amethyst=paint(0xaf6ee1,.55,.18,.34),ruby=paint(0xff6431,.55,.2,.39);
const knight={plate:paint(0x453951,.54,.35),edge:paint(0xb9a087,.7,.33),cloth:velvet,inset:violet,light:mint,gem:amethyst};
const king={plate:paint(0x652f30,.6,.34),edge:paint(0xe4a15f,.67,.29),cloth:wine,inset:ember,light:sun,gem:ruby};

function crystal(p,m,x,y,z,w,h,dx){
  p.hull(m,[[y-h,x+dx,z,1,1,1.7],[y-h*.64,x+dx*.5,z,w,w*.9,1.18],[y-2,x,z,w*.82,w*.71,.51],[y+5,x,z,w*.61,w*.5,.34]],1,5);
}
function face(p,c,boss){
  const h=p.part('Helm',0,94,0);
  h.rod(iron,[0,68,0],[0,121,0],14,18);
  h.hull(c.plate,[[43,0,2,6,9],[61,0,0,27,25],[81,0,-1,26,28],[103,0,-9,6,14]],.77,8);
  h.plate(seal,[[-24,67,-21],[0,72,-31],[24,67,-21],[14,89,-28],[0,102,-34],[-14,89,-28]],6,5);
  h.bilateral(h=>{
    h.plate(c.light,[[0,83,-39],[19,72,-29],[12,82,-34],[0,89,-39]],4,1);
    h.plate(c.edge,[[0,68,-39],[17,56,-31],[36,54,-8],[22,72,-27],[0,81,-41]],9,4);
    h.plate(c.edge,[[5,69,-32],[17,46,-12],[boss?59:44,boss?9:30,24],[29,58,8]],10,3);
    h.plate(c.inset,[[13,64,-32],[25,44,-14],[boss?54:51,boss?19:15,24],[34,52,-3]],6);
    h.plate(iron,[[18,74,-23],[32,65,2],[20,94,12],[13,99,-17]],[-6,0,1]);
  });
  crystal(h,boss?c.light:c.edge,0,64,-21,8,boss?46:32,0);
  return h.node;
}
function mantle(shoulder,c){
  const cape=shoulder.part('Mantle',75,108,27);
  for(let i=0;i<5;i++){
    const x=59+i*11,base=112+i*3,len=[127,177,150,189,129][i];
    cape.plate(i%2?c.cloth:c.plate,[[x,base,24],[x+17,base,18],[x+35,170,41],
      [x+69,len+base,62],[x+49,len+base-31,56],[x+42,len+base-9,53],[x+16,195,32]],6,7);
    cape.plate(c.cloth,[[x-8,base-19,-22],[x+18,base-9,-22],[x+31,base+31,-41],[x-11,base+8,-35]],22,5);
  }
  return cape.node;
}
function upper(body,s,c,boss){
  const clav=body.part('Clavicle',40,124,0,s);
  clav.rod(iron,[35,125,0],[78,112,0],17,20,10);
  const a=clav.part('UpperArm',70,117,0);
  a.hinge(70,117,0,19,c.edge);
  a.rod(black,[70,119,0],[101,191,0],16,11,9);
  a.hull(c.plate,[[132,77,0,22,17],[156,90,0,19,16],[182,99,0,12,10]]);
  a.rod(c.edge,[69,134,-13],[92,191,-9],3);
  const shoulder=clav.part('Pauldron',72,106,0);
  for(let i=0;i<3;i++){
    const x=48+i*7,y=80+i*20,w=98-i*12;
    const outline=[[x,y+18,-25],[x+30,y,-34],[x+w-34,y+8,-33],[x+w,y+39,-21],[x+w+5,y+59,-13],[x+33,y+39,-24],[x+7,y+44,-20]];
    shoulder.plate(c.edge,outline,47,3);
    shoulder.plate(c.plate,outline.map(([u,v,z])=>[x+38+(u-x-38)*.89,y+34+(v-y-34)*.78,z-4]),19,5);
    for(const dx of [22,44])shoulder.rivet(x+dx,y+24,-40,2);
  }
  let cape;
  if(s<0){
    for(let i=0;i<8;i++){
      const x=64+i*9;
      crystal(shoulder,i===4?c.light:i%2?c.inset:c.gem,x,103+i%3*7,-i%3*12,12+i%3*2,i===4?87:38+i*17%35,8+i*3);
    }
  }else cape=mantle(shoulder,c);
  const e=a.part('Elbow',102,194,0);
  e.hinge(102,194,0,13,c.edge);
  e.rod(iron,[102,194,0],[127,261,-15],11);
  e.hull(c.plate,[[194,109,0,17,14],[218,114,-7,22,19],[235,120,-10,17,16],[257,126,-14,12,13]]);
  e.plate(c.edge,[[96,191,-12],[122,206,-23],[133,221,-16],[122,247,-24],[110,221,-28]],8,3);
  crystal(e,c.gem,121,237,-26,11,44,-7);
  const hand=e.part('Claw',128,258,-16);
  hand.rod(c.edge,[125,249,-15],[128,258,-16],18,19,10);
  hand.rod(black,[128,257,-16],[134,273,-17],12,14,9);
  for(let j=0;j<4;j++){
    const x=122+j*7;
    hand.rod(iron,[x,270,-20],[x+4,290,-24],4,4,6);
    hand.rod(c.edge,[x+4,290,-24],[x-3,305,-15],4,1,6);
  }
  hand.rod(steel,[118,263,-18],[109,284,-19],5,2);
  return {arm:a.node,shoulder:shoulder.node,elbow:e.node,wrist:hand.node,cape};
}
function greave(hip,s,c){
  const l=hip.part('Hip',26,216,0,s);
  l.rod(black,[26,208,0],[56,309,-7],18,14,10);
  l.hull(c.plate,[[222,30,0,18,19],[244,37,2,24,24],[275,49,1,19,22],[302,55,-6,12,12]]);
  l.plate(c.edge,[[34,212,-28],[53,219,-20],[74,274,-6],[49,250,-22]],12,3);
  l.plate(c.plate,[[21,219,-24],[42,202,-16],[71,244,-15],[49,236,-22],[36,260,-31]],15,5);
  l.rod(c.edge,[28,244,-17],[45,289,-16],2);
  const k=l.part('Knee',56,307,-7);
  k.hinge(56,307,-7,14,c.edge);
  k.hull(c.plate,[[303,57,-4,18,14],[325,62,-4,23,23],[350,69,2,21,19],[383,79,1,12,11],[397,80,0,16,13]]);
  k.plate(c.edge,[[37,303,-23],[55,276,-30],[79,313,-28],[65,340,-36],[43,325,-29]],12,4);
  k.plate(c.plate,[[42,304,-33],[56,285,-35],[75,313,-35],[63,330,-40]],10,3);
  k.plate(c.edge,[[77,319,-26],[88,336,-11],[84,385,-15],[74,363,-20]],8);
  k.rod(c.light,[65,337,-30],[79,376,-16],2.2,1.2);
  if(s>0)crystal(k,c.gem,61,321,-42,13,39,-6);
  const foot=k.part('Ankle',80,398,0);
  foot.hull(iron,[[381,76,0,12,14],[415,83,-5,19,21],[432,86,-10,24,37],[440,86,-10,26,39]],.47);
  foot.plate(c.edge,[[58,401,-22],[76,378,-24],[105,409,-21],[93,418,-28],[78,410,-31],[67,425,-30]],39,4);
  foot.hull(c.plate,[[413,83,-20,11,18],[432,88,-26,24,31],[439,89,-27,25,32]],.44);
  foot.rod(c.edge,[74,435,-56],[99,435,-55],2.6);
  return {leg:l.node,knee:k.node,ankle:foot.node};
}
function crown(body,c){
  const mount=body.part('Crown',0,138,39);
  const rays=[];
  for(const s of sides)for(let i=0;i<5;i++){
    const p=mount.part('Ray'+i,0,138,50,s);
    const [x,y]=[[146,0],[238,45],[272,121],[265,215],[248,306]][i];
    const f=(t,w,z)=>[x*t+(138-y)*w,138+(y-138)*t+x*w,z];
    p.plate(c.plate,[f(.1,-.04,49),f(.58,-.16,50),f(1,0,69),f(.63,.15,51),f(.12,.07,49)],14,4);
    p.plate(c.inset,[f(.38,-.01,42),f(.6,-.15,44),f(1,0,63),f(.66,.09,48)],12,5);
    p.plate(c.gem,[f(.51,-.008,37),f(.61,-.125,41),f(1,0,59)],8,3);
    p.plate(c.light,[f(.55,-.075,35),f(.61,-.137,40),f(1,0,56)],4,2);
    rays.push(p.node);
  }
  return rays;
}

export function regent(parent,boss){
  const r=chassis(parent,boss?'Cinder regent':'Crystal knight',boss?.0102:.0077,440,true);
  const c=boss?king:knight;
  const hip=r.part('Pelvis',0,215,0);
  hip.hull(black,[[179,0,0,23,14],[204,0,0,45,21],[229,0,0,32,20]]);
  hip.plate(c.edge,[[-22,202,-26],[0,210,-30],[22,202,-26],[11,260,-34],[0,278,-29],[-14,262,-33]],11,4);
  hip.plate(c.plate,[[-11,207,-34],[12,207,-34],[7,251,-39],[0,263,-37],[-8,251,-39]],8);
  const spine=hip.part('Waist',0,185,0);
  for(let j=0;j<4;j++)spine.hull(j%2?iron:black,[[142+j*13,0,0,33,23],[155+j*13,0,0,28,21],[160+j*13,0,0,20,17]]);
  const body=spine.part('Breastplate',0,156,0);
  body.hull(c.plate,[[94,0,0,21,21],[111,0,0,63,29],[133,0,0,58,33],[164,0,0,24,27]]);
  body.bilateral(p=>{
    p.plate(c.edge,[[0,123,-46],[42,102,-32],[64,108,-22],[28,132,-36],[0,165,-42]],8,3);
    p.plate(c.plate,[[19,137,-36],[61,116,-23],[52,143,-27],[23,153,-34]],14,4);
    p.rod(c.edge,[11,191,-20],[36,151,-21],3,1);
  });
  body.plate(c.light,[[-19,129,-46],[0,117,-51],[20,128,-47],[0,158,-50]],8,6);
  body.plate(c.gem,[[-14,112,-42],[0,119,-48],[14,112,-42],[0,126,-50]],6,3);
  Object.assign(r,{body:body.node,waist:spine.node,pelvis:hip.node,head:face(body,c,boss),headHeight:boss?4.8:3.58});
  r.limbs=sides.map(s=>({...upper(body,s,c,boss),...greave(hip,s,c)}));
  if(boss)r.rays=crown(body,c);
  return r;
}
