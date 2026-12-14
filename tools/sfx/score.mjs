import {Combat} from '../../src/combat.js';

// Capture the real attacks at build time, without the HUD, ambience or speech.
function capture(start,letters,end){
  const game=new Combat(()=>.31,()=>.99);
  game.start();game.step(start);
  for(const letter of letters)game.input(letter);
  game.step((end??game.bots[1].due)-start);
  return game.events.filter(e=>['action','hit','counter','windup','enemySwing','enemyContact'].includes(e.type))
    .map(({type,t,action,hitAt,index,finish,perfect,counter,blocked,attack,bot})=>({
      type,t,action,hitAt,index,finish,perfect,counter,blocked,bot:{role:bot.role},
      attack:attack&&{move:attack.move,side:attack.side,swing:attack.swing,contact:attack.contact}
    }));
}

const chain=capture(0,'ability',1150);
const incoming=capture(0,''); // through the first ranged contact
const clash=capture(1800,'pro',2110);
const melee=e=>e.type==='enemySwing'||e.type==='enemyContact';

function take(title,events){
  const start=events[0].t;
  const marks=events.filter(e=>e.type==='hit'||e.type==='enemyContact').map(e=>e.t-start);
  return {title,start,events,marks,length:marks.at(-1)+390};
}

export const takes=[
  take('单次斩击',chain.slice(0,2)),
  take('仅听命中',chain.filter(e=>e.type==='hit').slice(0,1)),
  take('四连暴击',chain),
  take('招架反击',clash.filter(e=>melee(e)||e.type==='counter'||e.type==='hit')),
  take('装甲受击',incoming.filter(melee).slice(0,2)),
  take('脉冲激光',incoming.filter(e=>e.attack.move==='pulse'))
];
