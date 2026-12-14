import {clipId,strikeCue} from './strike-clips.js';

const swing=Symbol('sword wind');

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
    return;
  }
  const cue=strikeCue(e);
  if(cue){
    // Contacts belong to the receiver: killing a charging foe stops the
    // beam, not our finishing cut. Never retrigger on damage/parry/word.
    const owner=type==='enemySwing'||type==='windup'?bot:
      type==='action'||type==='counter'?swing:undefined;
    m.clip(clipId(cue.key,e),cue,owner);
    if(cue.key==='arc'&&e.blocked)m.clip('B-guard',{level:.68});
  }
  if(!attack?.ground)return;
  if(type==='windup'){
    const duration=(attack.swing-e.t)/1000;
    m.effect({emitter:bot,from:180,to:920,q:3,level:.14,duration,attack:duration*.83});
  }else if(type==='enemyContact'&&!e.blocked){
    m.effect({from:176,to:48,level:e.evaded?.085:.13,duration:.32});
    m.effect({from:840,to:185,q:.72,level:.27,duration:.35,delay:.017});
  }
}
