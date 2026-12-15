import {angleDelta,ease,releaseMovement} from './motion.js';

// Drawing, traversal and both interaction planes share these endpoints.
export const platform={x:7.2,y:6.4,z:12.7,w:6.2,d:8.2};
export const lower={x:8.55,y:0,z:31},upper={x:7.65,y:platform.y,z:15.6};
export const STUN_MS=4000;
// The blade, damage event, camera cut and sound cues share the alert clock.
export const DIVE={jump:240,apex:660,hit:1150,pull:1540,kick:1770,land:2190,end:2400};

export function divePath(g,ms,spawn,landing){
  const r=g.roam,b=g.bots[0],p=b.position,h=g.hero,from=r.entry;
  const {jump,apex,hit,kick,land}=DIVE;
  const fly=ease(ms,jump,hit),drop=ease(ms,apex,hit),away=ease(ms,kick,land);
  const recover=ease(ms,kick+90,land+160);
  p.x=b.job.x+(spawn.x-b.job.x)*recover;
  p.z=b.job.z+(spawn.z-b.job.z)*recover;
  landing.facing=Math.atan2(spawn.x-landing.x,landing.z-spawn.z);
  const heading=Math.atan2(b.job.x-from.x,from.z-b.job.z);
  const face=from.facing+angleDelta(heading,from.facing)*ease(ms,0,420);
  h.facing=face+angleDelta(.42,face)*ease(ms,740,hit)+
    angleDelta(landing.facing,.42)*away;
  h.x=from.x+(b.job.x-.95-from.x)*fly+(landing.x-b.job.x+.95)*away;
  h.z=from.z+(b.job.z+.88-from.z)*fly+(landing.z-b.job.z-.88)*away;
  r.height=ms>=land?0:(platform.y+1.85*ease(ms,jump,apex)-4.52*drop*drop-1.52*ease(ms,hit,hit+220))*
    (1-away)+1.08*Math.sin(Math.PI*away);
  if(ms>=hit)openerImpact(g);
}
export const furnace=[
  {id:'turret',x:-6.6,z:18,w:3.42,d:3.5,h:3.8,name:'震荡炮台',code:'01',
    result:'命中眩晕 4 秒',duration:1650,steps:['接入炉网','汇聚脉冲','释放震荡弹'],
    use:'向熔冠君王发射震荡弹。开火即交战，无法再发动绞索斩。',
    log:'炉膛失控时，值班员用这一声闷雷叫停整座熔厂。君王的脊柱里，还装着同一代断路器。'},
  {id:'zip',x:10.65,z:31,w:1.52,d:2.32,h:4.7,name:'上行滑索',code:'02',
    result:'前往高台 · 可原路返回',duration:620,steps:['识别吊具','扣合滑轮','锁紧挂钩'],
    use:'滑往炉顶检修台。前缘可发动绞索斩，登台不会惊动君王。',
    log:'旧班组习惯从炉顶交接班。钢索还在转，工牌却都留在了地面。'}
];
export const summit=[
  {id:'down',...upper,name:'下行滑索',code:'02',reach:2.58,
    result:'返回货场 · 不触发交战',duration:490,steps:['召回吊具','扣合滑轮','锁紧挂钩'],
    use:'沿来路滑回地面，仍可前往震荡炮台。',
    log:'下行吊具总会空出一个位置。最后一趟班车开走以后，这条规矩也没变。'},
  {id:'dive',x:6.38,y:platform.y,z:9.1,reach:3.06,name:'绞索斩',code:'03',
    result:'削去君王 1/6 生命',use:'从高台借索俯冲，直击炉心。出手即交战，无法再启用炮台。',
    log:'检修员曾在这里垂索下探，拆下君王背后的第一块护板。那道锁缝至今没能合严。'}
];

export function trolley(u){
  return {x:lower.x+(upper.x-lower.x)*u,y:platform.y*u-.28*Math.sin(Math.PI*u),z:lower.z+(upper.z-lower.z)*u};
}

export function boardLine(g,node){
  const r=g.roam;
  r.ride={from:{...g.hero},start:r.work,down:node.id==='down',yaw:r.yaw};
  r.near=r.notice=null;
  releaseMovement(r);r.travel=r.sprint=0;
  r.moved=true;
  g.emit('cableStart',{down:r.ride.down});
}

// Riding is still exploration, not a committed opener. Use the exploration
// clock so a pause freezes the hanger, rider and destination together.
export function rideLine(g){
  const r=g.roam,h=g.hero,{from,start,down,yaw}=r.ride;
  const ms=r.work-start,join=ease(ms,0,390),travel=ease(ms,340,2100);
  const u=down?1-travel:travel;
  const at=trolley(u);
  const turn=down?Math.PI:0;
  r.yaw=yaw+angleDelta(0,yaw)*ease(ms,0,850);
  r.cable=u;
  r.hang=join*(1-ease(ms,1950,2280));
  h.x=from.x+(at.x-from.x)*join;
  h.z=from.z+(at.z-from.z)*join;
  h.facing=from.facing+angleDelta(turn,from.facing)*join;
  r.height=at.y+.36*r.hang;
  if(ms<2280)return;
  r.ride=null;r.high=!down;releaseMovement(r);
  r.nodes=down?furnace:summit;
  g.emit('cableEnd',{down});
}

export function confinePlatform(h){
  const {x,z,w,d}=platform;
  h.x=Math.max(x-w/2+.92,Math.min(x+w/2-.92,h.x));
  h.z=Math.max(z-d/2+.88,Math.min(z+d/2-.88,h.z));
}

// Flash, control lock and the damage event are deliberately separate.
// Only arrival in the arena can affect boss state; neither trip spends a word.
export function openerImpact(g){
  const r=g.roam,bot=g.bots[0];
  if(!r.opener||r.impacted)return;
  r.impacted=true;
  const damage=r.opener==='dive'?bot.maxHP/6:0;
  if(damage)bot.hp-=damage;
  else{
    bot.stunnedUntil=STUN_MS;
    bot.recoveredAt=STUN_MS;
    bot.due=STUN_MS+bot.pattern.warning;
  }
  g.emit('openerImpact',{bot,damage,opener:r.opener});
}
