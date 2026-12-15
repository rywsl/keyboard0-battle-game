import {chassis,paint,sides,seal,iron,black,steel} from './surfaces.js';

const thighExtra=13,shinExtra=14;
const violet=paint(0x714395,.51,.28),ember=paint(0xbf4124,.49,.3),
  velvet=paint(0x502e65,.18,.59),wine=paint(0x702c31,.25,.58),
  mint=paint(0x3ef5ad,.23,.17,1.1),sun=paint(0xff9d19,.26,.23,1.33),
  amethyst=paint(0xaf6ee1,.55,.18,.34),ruby=paint(0xff6431,.55,.2,.39);
const knight={plate:paint(0x453951,.54,.35),edge:paint(0xb9a087,.7,.33),cloth:velvet,inset:violet,light:mint,gem:amethyst};
const king={plate:paint(0x652f30,.6,.34),edge:paint(0xe4a15f,.67,.29),cloth:wine,inset:ember,light:sun,gem:ruby};

function crystal(p,m,x,y,z,w,h,dx){
  p.hull(m,[[y-h,x+dx,z,1,1,1.7],[y-h*.64,x+dx*.5,z,w,w*.9,1.18],[y-2,x,z,w*.82,w*.71,.51],[y+5,x,z,w*.61,w*.5,.34]],1,5);
  p.plate(m,[[x+dx,y-h,z-1],[x+dx*.5-w*.73,y-h*.64,z-w*.62],[x-w*.3,y-4,z-w*.71],
    [x+dx*.5+w*.21,y-h*.51,z-w]],2,.5);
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
    h.plate(c.plate,[[3,89,-38],[15,83,-33],[12,94,-29],[1,105,-32]],7,2);
    h.rod(c.edge,[13,87,-34],[5,101,-35],1.1,.4,6);
    h.hinge(24,76,3,7,c.edge);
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
  a.rod(steel,[85,147,-17],[102,185,-12],3.3,2.4);
  for(const i of [0,1,2])a.rod(iron,[79+i*4,153+i*9,-17],[94+i*4,149+i*9,-15],2.8);
  const shoulder=clav.part('Pauldron',72,106,0);
  for(let i=0;i<3;i++){
    const x=48+i*7,y=80+i*20,w=98-i*12;
    const outline=[[x,y+18,-25],[x+30,y,-34],[x+w-34,y+8,-33],[x+w,y+39,-21],[x+w+5,y+59,-13],[x+33,y+39,-24],[x+7,y+44,-20]];
    shoulder.plate(c.edge,outline,47,3);
    shoulder.plate(c.plate,outline.map(([u,v,z])=>[x+38+(u-x-38)*.89,y+34+(v-y-34)*.78,z-4]),19,5);
    for(const dx of [22,44])shoulder.rivet(x+dx,y+24,-40,2);
    shoulder.rod(iron,[x+11,y+35,-32],[x+34,y+30,-37],1.1);
    shoulder.rod(iron,[x+34,y+30,-37],[x+w-8,y+46,-25],1.1);
    shoulder.rod(c.edge,[x+11,y+40,-29],[x+33,y+35,-32],1.3);
  }
  let cape;
  if(s<0){
    for(let i=0;i<8;i++){
      const x=64+i*9;
      crystal(shoulder,i===4?c.light:i%2?c.inset:c.gem,x,103+i%3*7,-i%3*12,12+i%3*2,i===4?87:38+i*17%35,8+i*3);
    }
    shoulder.plate(c.edge,[[49,99,-26],[55,68,-18],[77,52,-1],[69,82,-27],[84,105,-41],[130,114,-37],
      [157,143,-23],[146,144,-26],[121,123,-36],[74,117,-40]],12,2);
    shoulder.rivet(64,91,-34,2.7);
  }else cape=mantle(shoulder,c);
  const e=a.part('Elbow',102,194,0);
  a.extend(e.node,140,180,11);
  e.hinge(102,194,0,13,c.edge);
  e.rod(iron,[102,194,0],[127,261,-15],11);
  e.hull(c.plate,[[194,109,0,17,14],[218,114,-7,22,19],[235,120,-10,17,16],[257,126,-14,12,13]]);
  e.plate(c.edge,[[96,191,-12],[122,206,-23],[133,221,-16],[122,247,-24],[110,221,-28]],8,3);
  e.plate(c.plate,[[96,195,-22],[108,203,-32],[118,226,-33],[119,242,-26],[105,225,-25]],6,2);
  e.rivet(106,209,-33,1.6);
  crystal(e,c.gem,121,237,-26,11,44,-7);
  const hand=e.part('Claw',128,258,-16);
  hand.rod(c.edge,[125,249,-15],[128,258,-16],18,19,10);
  hand.rod(black,[128,257,-16],[134,273,-17],12,14,9);
  for(let j=0;j<4;j++){
    const x=122+j*7;
    hand.rod(iron,[x,270,-20],[x+5,286,-27],4,4,6);
    hand.rod(black,[x+5,286,-27],[x+2,297,-22],4.3,3.5,6);
    hand.rod(c.edge,[x+2,297,-22],[x-7,301,-11],3.5,.6,6);
    hand.rod(steel,[x+1,286,-27],[x+9,286,-27],2.8,2.8,8);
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
  l.plate(c.plate,[[38,252,-22],[52,236,-19],[68,252,-14],[65,279,-17],[51,297,-23],[38,280,-23]],8,3);
  l.rod(black,[41,259,-26],[49,275,-26],1.3);
  l.rod(black,[49,275,-26],[65,263,-21],1.3);
  l.rivet(48,262,-28,1.9);
  const k=l.part('Knee',56,307,-7);
  l.extend(k.node,238,292,thighExtra);
  k.hinge(56,307,-7,14,c.edge);
  k.hull(c.plate,[[303,57,-4,18,14],[325,62,-4,23,23],[350,69,2,21,19],[383,79,1,12,11],[397,80,0,16,13]]);
  k.plate(c.edge,[[37,303,-23],[55,276,-30],[79,313,-28],[65,340,-36],[43,325,-29]],12,4);
  k.plate(c.plate,[[42,304,-33],[56,285,-35],[75,313,-35],[63,330,-40]],10,3);
  k.plate(c.edge,[[77,319,-26],[88,336,-11],[84,385,-15],[74,363,-20]],8);
  k.rod(c.light,[65,337,-30],[79,376,-16],2.2,1.2);
  k.plate(c.plate,[[45,327,-25],[60,339,-31],[75,378,-18],[69,381,-17],[53,363,-18]],8,1.5);
  k.rod(iron,[54,337,-29],[64,359,-26],1.4);
  k.rivet(61,346,-31,1.8);
  k.rod(steel,[82,349,4],[90,390,0],3.4,2.8);
  if(s>0)crystal(k,c.gem,61,321,-42,13,39,-6);
  const foot=k.part('Ankle',80,398,0);
  k.extend(foot.node,337,377,shinExtra);
  foot.hull(iron,[[381,76,0,12,14],[415,83,-5,19,21],[432,86,-10,24,37],[440,86,-10,26,39]],.47);
  foot.plate(c.edge,[[58,401,-22],[76,378,-24],[105,409,-21],[93,418,-28],[78,410,-31],[67,425,-30]],39,4);
  foot.hull(c.plate,[[413,83,-20,11,18],[432,88,-26,24,31],[439,89,-27,25,32]],.44);
  foot.rod(c.edge,[74,435,-56],[99,435,-55],2.6);
  foot.plate(black,[[74,417,-39],[95,417,-39],[103,438,-56],[70,438,-56]],7,1.5);
  foot.plate(c.plate,[[78,417,-42],[92,416,-42],[99,433,-58],[75,434,-58]],6,1.3);
  foot.rivet(85,429,-58,1.8);
  return {leg:l.node,knee:k.node,ankle:foot.node};
}
// Negative energy tags the heat channels on this rig's existing alloy pass.
const plasma=paint(0xff611a,.26,.24,-1);
function crown(body,c){
  const mount=body.part('Crown',0,138,39);
  // A recessed socket on the spinal bearing, visible from the balcony.
  for(const [z,r,m] of [[42,38,black],[68,33,iron],[73,29,c.edge],[77,24,seal],[79,18,plasma],[82,11,sun]]){
    mount.rod(m,[0,138,z-5],[0,138,z],r,r*.96,16);
  }
  for(let j=0;j<10;j++){
    const a=j*Math.PI/5,x=31*Math.sin(a),y=138+31*Math.cos(a);
    mount.rivet(x,y,74,2.4,true);
  }
  mount.bilateral(p=>{
    p.rod(iron,[11,112,37],[36,102,62],7,6);
    p.rod(iron,[15,171,37],[36,172,64],7,6);
    p.plate(c.plate,[[9,167,71],[34,164,65],[27,198,54],[12,207,54]],-12,3);
    p.rod(c.edge,[8,174,73],[12,201,56],2.1);
  });
  const rays=[];
  for(const s of sides)for(let i=0;i<5;i++){
    const p=mount.part('Ray'+i,0,138,50,s);
    const [x,y]=[[146,0],[238,45],[272,121],[265,215],[248,306]][i];
    const f=(t,w,z)=>[x*t+(138-y)*w,138+(y-138)*t+x*w,z];
    p.plate(c.plate,[f(.1,-.016,49),f(.58,-.085,50),f(1,0,69),f(.63,.082,51),f(.12,.016,49)],14,4);
    p.plate(c.inset,[f(.31,0,42),f(.59,-.079,44),f(1,0,63),f(.66,.065,48)],12,5);
    p.plate(c.gem,[f(.46,.012,37),f(.61,-.07,41),f(1,0,59)],8,3);
    p.plate(c.light,[f(.55,-.028,35),f(.61,-.061,40),f(1,0,56)],4,2);
    // The back is an independent stepped shell, not the flat reverse of
    // the front plate. Offset both sides of the central molten channel.
    p.rod(black,f(.075,0,49),f(.48,0,58),7,13,8);
    p.rod(steel,f(.15,-.014,60),f(.37,-.025,67),2.3,3,8);
    p.plate(iron,[f(.22,-.018,65),f(.49,-.061,65),f(.84,-.039,74),
      f(.98,0,75),f(.59,.074,68),f(.29,.031,66)],-17,2);
    for(const k of [-1,1]){
      p.plate(k>0?c.plate:c.inset,[f(.33,.015*k,70),f(.6,.018*k,74),
        f(.9,.009*k,78),f(.61,.079*k,72)],-11,2.8);
    }
    p.plate(plasma,[f(.17,0,74),f(.54,-.017,78),f(.96,0,80),f(.56,.015,78)],-6,1);
    p.rod(c.edge,f(.41,-.052,71),f(.61,-.083,73),1.8,2,7);
    p.rod(c.edge,f(.61,-.083,73),f(.985,0,74),2,1,7);
    for(let j=0;j<5;j++){
      const t=.46+j*.049;
      p.rod(j===0?c.edge:iron,f(t,.019,77),f(t+.031,.045+Math.min(j,3)*.007,77),2,1.5,6);
    }
    const hinge=f(.284,0,72);
    p.rod(black,f(.284,0,60),hinge,8.4,9.3,12);
    p.rod(c.edge,hinge,f(.284,0,77),7.6,6.8,10);
    p.rivet(...f(.284,0,78),4,true);
    rays.push(p.node);
  }
  return rays;
}

export function regent(parent,boss){
  const r=chassis(parent,boss?'Cinder regent':'Crystal knight',boss?.011:.0088,440+thighExtra+shinExtra,true);
  const c=boss?king:knight;
  const hip=r.part('Pelvis',0,215,0);
  hip.hull(black,[[179,0,0,23,14],[204,0,0,45,21],[229,0,0,32,20]]);
  hip.plate(c.edge,[[-22,202,-26],[0,210,-30],[22,202,-26],[11,260,-34],[0,278,-29],[-14,262,-33]],11,4);
  hip.plate(c.plate,[[-11,207,-34],[12,207,-34],[7,251,-39],[0,263,-37],[-8,251,-39]],8);
  const spine=hip.part('Waist',0,185,0);
  for(let j=0;j<4;j++)spine.hull(j%2?iron:black,[[142+j*13,0,0,33,23],[155+j*13,0,0,28,21],[160+j*13,0,0,20,17]]);
  const body=spine.part('Breastplate',0,156,0);
  body.node.position.y+=6*r.scale;
  body.hull(c.plate,[[94,0,0,21,21],[111,0,0,63,29],[133,0,0,58,33],[164,0,0,24,27]]);
  body.bilateral(p=>{
    p.plate(c.edge,[[0,123,-46],[42,102,-32],[64,108,-22],[28,132,-36],[0,165,-42]],8,3);
    p.plate(c.plate,[[19,137,-36],[61,116,-23],[52,143,-27],[23,153,-34]],14,4);
    p.rod(c.edge,[11,191,-20],[36,151,-21],3,1);
    p.plate(c.plate,[[11,115,-39],[37,94,-26],[60,103,-27],[45,108,-34],[18,124,-44]],10,1.7);
    p.rod(iron,[28,132,-41],[51,126,-32],1.3);
    p.rod(c.edge,[31,139,-39],[54,129,-30],1.8,.7);
    p.rivet(42,104,-36,1.7);
    p.plate(iron,[[13,155,-30],[40,146,-26],[34,156,-24],[20,165,-28]],6);
    p.plate(black,[[13,172,-26],[32,163,-24],[27,173,-21],[15,180,-26]],6);
    p.rod(steel,[25,160,-29],[17,177,-27],1.8);
  });
  body.plate(c.light,[[-19,129,-46],[0,117,-51],[20,128,-47],[0,158,-50]],8,6);
  body.plate(c.gem,[[-14,112,-42],[0,119,-48],[14,112,-42],[0,126,-50]],6,3);
  Object.assign(r,{body:body.node,waist:spine.node,pelvis:hip.node,head:face(body,c,boss)});
  r.limbs=sides.map(s=>({...upper(body,s,c,boss),...greave(hip,s,c)}));
  if(boss)r.rays=crown(body,c);
  return r;
}
