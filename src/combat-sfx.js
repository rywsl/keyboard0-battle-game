const swing=Symbol('sword wind');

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
    const rate=Math.min(1.45,Math.max(.83,168/(e.hitAt-e.t)));
    m.clip(critical?'slash':'swing',{level:e.counter?.27:e.finish?.52:.38,
      rate,pan:e.index%2?-.56:.56},swing);
    return;
  }
  if(type==='hit'){
    if(e.finish&&e.perfect&&!e.counter){
      m.clip('cut',{level:.72,rate:.91});
      m.clip('armor',{level:.29,rate:.86,delay:.025});
    }else{
      m.clip(e.index%2&&!e.finish?'slash':'cut',
        {level:e.finish?.61:e.counter?.56:.48,rate:e.index===2?.92:1});
    }
    return;
  }
  if(type==='execution'){
    m.stopTransients(bot);
    // Match the two side vents and the larger reactor detonation.
    for(const {at,level,rate,side} of e.wreck.blasts){
      m.clip(bot.boss&&!side?'debris':'blast',{delay:at/1000,level:level*.42,rate,pan:side*.32});
    }
    m.clip('fire',{delay:e.wreck.breach/1000,level:bot.boss?.37:.22,rate:bot.boss?.94:1.4});
    return;
  }
  if(!attack)return;
  const {move,side,ground}=attack;
  if(type==='windup'){
    if(move==='ray')m.clip('charge',{level:.41,rate:.92},bot);
    if(move==='leap')m.clip('dash',{level:.36,rate:.76},bot);
    if(move==='pulse')m.clip('charge',{level:.29,rate:1.3},bot);
    if(ground)m.clip('charge',{level:.18,rate:.87},bot);
  }else if(type==='enemySwing'){
    if(move==='ray'){
      m.clip('laser',{level:.56,rate:.72,pan:.17*side},bot);
      m.clip('arc',{level:.29,rate:.82,delay:.055},bot);
    }else if(move==='sweep'){
      m.clip('slash',{level:.55,rate:.76,pan:.92*side},bot);
    }else if(move==='pulse'){
      m.clip('laser',{level:.57,rate:1,pan:.31*side},bot);
    }else if(move==='wing'){
      m.clip('slash',{level:.5,rate:.86,pan:.76*side},bot);
      m.clip('swing',{level:.29,rate:1.24,pan:.88*side,delay:.115},bot);
    }else{
      m.clip('swing',{level:.32,rate:.82,pan:-.36},bot);
      if(move==='surge')m.clip('arc',{level:.33,rate:side<0?.91:1.16,pan:.51*side},bot);
    }
  }else if(type==='enemyContact'){
    if(move==='ray')m.clip('fire',{level:.27,rate:1.3});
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
    if(move==='pulse')m.clip('arc',{level:.45});
    if(e.blocked)m.clip('guard',{level:.64});
    else if(move!=='pulse')m.clip('armor',{level:.59});
  }
}
