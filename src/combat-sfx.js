import {clipId,strikeCue} from './strike-clips.js';

const swing=Symbol('sword wind');

function bossSkill(m,e,cue){
  const {move,side}=e.attack;
  if(e.type==='enemySwing'&&move==='wing'){
    // The two strokes cross the listener in opposite directions.
    Object.assign(cue,{level:.92,rate:.75,pan:.76*side});
    m.clip('B-swing',{level:.48,rate:1.24,pan:.88*side,delay:.115},e.bot);
  }
  if(move==='surge'){
    if(e.type==='enemySwing')m.clip('discharge',{level:.63,rate:side<0?.91:1.16,pan:.51*side},e.bot);
    if(e.type==='enemyContact')m.clip('discharge',{level:e.evaded?.36:.79,rate:.84});
  }
  if(e.type!=='enemyContact'||!e.attack.ground)return;
  // A missed slam still vents through the deck, never through the pilot.
  const ring=move==='rupture',power=e.evaded||e.blocked?.7:1;
  m.clip('blast',{level:power*(ring?1.74:1.42),rate:ring?.73:.9});
  m.clip('blast',{level:power*.72,rate:1.24,delay:ring?.17:.081,pan:.6*side});
  m.clip('fire',{level:power*(ring?1.03:.81),rate:ring?1.15:1,delay:.072});
}

export function combatSfx(m,e){
  const {type,bot,attack}=e;
  if(type==='redirect')m.stopTransients(swing);
  if(e.escape&&(type==='action'||type==='redirect')){
    m.effect({from:460,to:3350,q:.75,pan:e.escape.side*.61,level:.23,
      duration:(e.hitAt-e.t)/1000+.065,attack:.024});
    return;
  }
  if(type==='execution'){
    m.stopTransients(bot);
    // Detached from the old emitter, still owned by the effects bus so
    // mute, pause, retry and tab changes cancel even the delayed blasts.
    for(const {at,level,rate,side} of e.wreck.blasts){
      m.clip('blast',{delay:at/1000,level,rate,pan:side*.32});
    }
    m.clip('fire',{delay:e.wreck.breach/1000,level:bot.boss?.77:.49,rate:bot.boss?.89:1.4});
    return;
  }
  const cue=strikeCue(e);
  if(bot?.boss&&attack)bossSkill(m,e,cue);
  if(cue){
    // Contacts belong to the receiver: killing a charging foe stops the
    // beam, not our finishing cut. Never retrigger on damage/parry/word.
    const owner=type==='enemySwing'||type==='windup'?bot:
      type==='action'||type==='counter'?swing:undefined;
    m.clip(clipId(cue.key,e),cue,owner);
    if(cue.key==='arc'&&e.blocked)m.clip('B-guard',{level:.68});
  }
  if(!attack?.ground||bot.boss&&type==='enemyContact')return;
  if(type==='windup'){
    const duration=(attack.swing-e.t)/1000;
    m.effect({emitter:bot,from:180,to:920,q:3,level:.14,duration,attack:duration*.83});
  }else if(type==='enemyContact'&&!e.blocked){
    m.effect({from:176,to:48,level:e.evaded?.085:.13,duration:.32});
    m.effect({from:840,to:185,q:.72,level:.27,duration:.35,delay:.017});
  }
}
