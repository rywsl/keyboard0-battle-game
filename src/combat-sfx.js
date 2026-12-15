const swing=Symbol('sword wind');

// One mechanical windup per salvo. Each projectile has its own discharge;
// only the collision event knows whether it reached armor, a guard or air.
function energySfx(m,{type,bot,attack,evaded,blocked,t}){
  const {move,side,strike}=attack,ray=move==='ray';
  if(type==='windup'&&!strike){
    const duration=(attack.swing-t)/1000;
    if(duration>0)m.clip('charge',{level:ray?.24:.17,duration},bot);
  }else if(type==='enemySwing'){
    if(ray){
      m.clip('cannon',{level:.56,rate:strike?1.03:1},bot);
      m.clip('plasma',{level:.39,pan:.32*side},bot);
    }else{
      m.clip('pulse',{level:.58,rate:[1,.97,1.03][strike],pan:.29*side},bot);
    }
  }else if(type==='enemyContact'&&!evaded){
    if(blocked){
      m.clip('guard',{level:.38,rate:.94});
      m.clip('arc',{level:.23});
    }else{
      m.clip('impact',{level:ray?.45:.35});
      m.clip('arc',{level:ray?.3:.22,rate:.94});
      if(ray)m.clip('fire',{level:.27,delay:.045});
    }
  }
}

// Every layer points to a recorded cue in the actions bank. No fallback tone
// and no hit on a mere swing, evasion, or word-completion notification.
export function combatSfx(m,e){
  const {type,bot,attack}=e;
  if(type==='redirect')m.stopTransients(swing);
  if(type==='redirect'||type==='action'||type==='counter'){
    if(e.escape){
      m.clip('dash',{level:.46,pan:e.escape.side*.61});
      return;
    }
    if(type==='redirect'||e.action==='招架')return;
    const critical=e.perfect&&e.finish&&!e.counter;
    const rate=Math.min(1.12,Math.max(.9,168/(e.hitAt-e.t)));
    m.clip(critical?'slash':'swing',{level:e.counter?.27:e.finish?.52:.38,
      rate,pan:e.index%2?-.56:.56},swing);
    return;
  }
  if(type==='hit'){
    if(e.finish&&e.perfect&&!e.counter){
      m.clip('cut',{level:.65,rate:.94});
      m.clip('armor',{level:.25,rate:.92,delay:.025});
    }else{
      m.clip('cut',{level:e.finish?.55:e.counter?.51:.44,rate:e.index===2?.92:e.index%2?1.04:1});
    }
    return;
  }
  if(type==='execution'){
    m.stopTransients(bot);
    // Match the two side vents and the larger reactor detonation.
    for(const {at,level,rate,side} of e.wreck.blasts){
      m.clip(bot.boss&&!side?'debris':'blast',{delay:at/1000,level:level*.42,rate,pan:side*.32});
    }
    m.clip('fire',{delay:e.wreck.breach/1000,level:bot.boss?.32:.19,rate:bot.boss?.94:1.1});
    return;
  }
  if(!attack)return;
  const {move,side,ground}=attack;
  if(move==='pulse'||move==='ray')return energySfx(m,e);
  if(type==='windup'){
    if(move==='leap')m.clip('dash',{level:.36,rate:.89},bot);
    else if(ground)m.clip('charge',{level:.16,duration:(attack.swing-e.t)/1000},bot);
  }else if(type==='enemySwing'){
    if(move==='sweep'){
      m.clip('slash',{level:.41,rate:.9,pan:.86*side},bot);
    }else if(move==='wing'){
      m.clip('slash',{level:.39,rate:.91,pan:.76*side},bot);
      m.clip('swing',{level:.29,rate:1.1,pan:.88*side,delay:.115},bot);
    }else{
      m.clip('swing',{level:.32,rate:.91,pan:.36*side},bot);
      if(move==='surge')m.clip('arc',{level:.27,rate:side<0?.95:1.05,pan:.51*side},bot);
    }
  }else if(type==='enemyContact'){
    if(move==='leap')m.clip('stomp',{level:.46,rate:.83});
    if(move==='surge')m.clip('arc',{level:e.evaded?.19:.41,rate:.84});
    if(ground){
      const power=e.evaded||e.blocked?.65:1;
      if(bot.boss){
        const ring=move==='rupture';
        m.clip(ring?'debris':'blast',{level:power*.67,rate:ring?1.18:.88});
        m.clip('fire',{level:power*(ring?.51:.37),rate:ring?1.15:1,delay:.072});
      }else m.clip('stomp',{level:power*.59,rate:.9});
    }
    if(e.evaded)return;
    if(e.blocked){
      m.clip('guard',{level:.4,rate:.94});
      m.clip('impact',{level:.25});
    }else m.clip('armor',{level:.46});
  }
}
