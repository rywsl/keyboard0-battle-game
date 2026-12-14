import {pivot,armor,box,tube,bake,shadow} from './geometry.js';
export {player} from './actors/player.js';
export {foe} from './enemies.js';

const sides=[-1,1],pi=Math.PI;
const silver=0x879299,navy=0x182734,black=0x0d131a,blue=0x254477,cyan=-0x59faff,gold=0xffb647;

export function cart(parent){
  const g=pivot(parent);
  armor(g,navy,0,.656,0,2.18,.725,1.83,0,1,.79);
  for(const s of sides){
    box(g,silver,0,1.021,.873*s,2.28,.092,.159);
    box(g,silver,s*1.074,1.021,0,.132,.092,1.79);
    box(g,navy,0,.31,.69*s,1.98,.166,.232);
    for(const t of sides){
      tube(g,black,s*.825,.193,t*.547,.214,.214,.22,14,0,0,pi/2);
      tube(g,silver,s*.95,.193,t*.547,.124,.124,.078,12,0,0,pi/2);
    }
    for(let i=0;i<4;i++)box(g,gold,s*(.478+i*.126),.774,.934,.067,.204,.038,0,0,-.44);
  }
  armor(g,blue,0,.752,.915,.39,.39,.113,pi/4);
  armor(g,cyan,0,.752,.981,.223,.223,.029,pi/4);
  shadow(g,3.2,2.58);
  return bake(g);
}
