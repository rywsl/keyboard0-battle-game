import {pivot,armor,box,tube,bake,glow} from './geometry.js';
import {RAIL} from './motion.js';
export {player} from './actors/player.js';
export {foe} from './enemies.js';

const sides=[-1,1],pi=Math.PI;
const silver=0x879299,navy=0x263946,black=0x101720,blue=0x27508b,cyan=-0x59faff,gold=0xffb647;

export function cart(parent){
  const g=pivot(parent),wheels=[];
  // Open tub: the footwell, cushion, rails and backrest are separate solids.
  box(g,black,0,RAIL.floor-.07,0,2.05,.14,2.63);
  box(g,navy,0,.88,.38,1.2,.88,.74);
  armor(g,black,0,1.32,.36,1.14,.16,.78);
  armor(g,navy,0,1.52,.8,1.18,.93,.21,0,.8,1,-.16);
  for(const s of sides){
    box(g,navy,0,.89,s*1.24,2.04,.95,.14);
    box(g,silver,0,1.38,s*1.24,2.2,.082,.2);
    armor(g,blue,0,.94,s*1.322,.45,.45,.07,pi/4);
    armor(g,cyan,0,.94,s*1.365,.26,.26,.025,pi/4);
    for(const t of sides){
      box(g,silver,t*.96,.91,s*1.24,.137,1.01,.22);
      box(g,-0xffb159,t*.76,1.12,s*1.329,.2,.08,.04);
      for(let i=0;i<3;i++)box(g,gold,t*(.37+i*.17),.73,s*1.323,.09,.24,.02,0,0,-.44);
    }
    armor(g,navy,s*.965,.94,0,.15,1.05,2.53);
    box(g,silver,s*.965,1.49,0,.184,.1,2.6);
    box(g,blue,s*1.041,1.24,0,.04,.26,2.39);
    box(g,cyan,s*1.07,1.27,0,.02,.035,2.27);
    box(g,black,s*.61,1.83,-.07,.14,.1,.66);
    tube(g,silver,s*.61,1.56,.16,.046,.046,.5);
    for(let i=-2;i<=2;i++){
      box(g,silver,s*1.054,.84,i*.44,.06,.68,.066);
      tube(g,black,s*1.09,.99,i*.44,.03,.03,.03,8,0,0,pi/2);
    }
    for(const t of sides){
      const w=pivot(g,s*.83,.31,t*.83);
      tube(w,black,0,0,0,.23,.23,.24,18,0,0,pi/2);
      tube(w,silver,s*.122,0,0,.18,.18,.07,18,0,0,pi/2);
      tube(w,navy,s*.16,0,0,.093,.093,.05,10,0,0,pi/2);
      box(w,gold,s*.18,.125,0,.018,.06,.04);
      wheels.push(w);
    }
    glow(g,0x97edff,0,.94,s*1.4,.72,.72,.23);
  }
  g.userData.wheels=wheels;
  return bake(g);
}
