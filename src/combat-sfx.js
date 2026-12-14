const swing=Symbol('sword wind');

// Shape the swing around the *scheduled* contact, but make steel ring only
// on an actual hit. A counter has a shorter lead than its original parry.
function slash(m,e){
  const lead=(e.hitAt-e.t)/1000;
  const up=e.action==='上挑',thrust=e.action==='破绽突刺';
  const pan=(e.index%2?-1:1)*(thrust?.08:.38);
  const force=e.finish||e.counter?1.15:1;
  if(e.action==='展翼突进'){
    m.effect({emitter:swing,from:330,to:1650,q:.64,level:.23,duration:lead+.065,attack:.04});
  }
  // Broad displaced air followed by the much narrower edge passing the ear.
  m.effect({emitter:swing,from:up?390:1690,to:up?2850:375,q:.82,pan,level:.34*force,
    duration:lead+.072,attack:lead*.72});
  m.effect({emitter:swing,from:up||thrust?1420:6100,to:up||thrust?6700:1280,q:1.9,pan,
    level:.21*force,delay:lead*.31,attack:lead*.56,duration:lead*.69+.082});
  if(e.action==='回旋斩'||e.action==='终结斩'){
    m.effect({emitter:swing,from:3100,to:640,q:1.1,pan:-pan,level:.15,
      delay:lead*.67,attack:lead*.31,duration:lead*.33+.155});
  }
}

// Unevenly spaced, independently decaying modes for two different surfaces.
// Avoid a harmonic chord or a downward bass sweep under every syllable.
const blade=[[1,.045,.17],[1.68,.032,.245],[2.83,.026,.14],[4.39,.014,.085]];
const plate=[[1,.056,.24],[1.47,.037,.18],[2.55,.033,.32],[4.07,.025,.155],[6.21,.014,.093]];
function steel(m,e,incoming){
  const guard=e.blocked,heavy=e.bot.boss||e.bot.role==='heavy';
  const cut=!incoming,accent=cut&&e.finish&&e.perfect;
  const pitch=guard?1050:heavy?515:e.bot.role==='suppress'?935:765;
  const scale=guard?1.22:cut&&!accent&&!e.counter?.8:1;
  const tail=guard||accent?1.4:cut?.81:1.1;
  // A short, broad crack; on a cutting hit the edge keeps sliding after it.
  m.effect({from:5400,to:2100,q:.65,level:.32*scale,duration:.042,attack:.001});
  if(cut){
    m.effect({from:5800,to:1350,q:2.6,level:.22*scale,duration:.164*tail,attack:.013,pan:.22});
    if(accent)m.effect({from:2350,to:6800,q:3.4,level:.14,duration:.23,delay:.018,attack:.036});
  }else{
    m.effect({from:guard?3400:1730,to:950,q:1.1,level:.26,duration:.096,delay:.006});
  }
  const modes=cut||guard?blade:plate;
  const base=pitch*(1+Math.sin(e.t*.091)*.032);
  for(const [ratio,level,duration] of modes){
    m.effect({from:base*ratio,level:level*scale,duration:duration*tail});
  }
  // A second surface answers the first: shorter, slightly late and lower.
  if(guard||heavy||accent){
    m.effect({from:base*.746,level:.037,duration:.21,delay:.009});
    m.effect({from:base*2.13,level:.026,duration:.125,delay:.012});
  }
}

function beam(m,e){
  // Stop charging or emitting when the source vanishes. The electrical
  // discharge at the receiver and the player's blade have their own tails.
  const emitter=e.bot;
  if(e.type==='windup'){
    const charge=(e.attack.swing-e.t)/1000;
    m.effect({emitter,from:620,to:3920,q:5,level:.1,duration:charge,attack:charge*.85});
    m.effect({emitter,from:465,to:1380,level:.019,duration:charge,attack:charge*.84});
  }else if(e.type==='enemySwing'){
    // The beam first appears on the swing frame, not at damage resolution.
    const travel=(e.attack.contact-e.t)/1000;
    m.effect({emitter,from:2850,to:365,shape:'triangle',level:.068,duration:travel+.05});
    m.effect({emitter,from:4180,to:640,level:.037,duration:travel*.62});
    m.effect({emitter,from:4900,to:1180,q:1.6,level:.18,duration:travel+.09,attack:.024});
  }else{
    // Scattering on a shield sweeps up; unblocked energy discharges down.
    m.effect({from:1540,to:e.blocked?5100:315,level:.059,duration:.145,shape:'triangle'});
    m.effect({from:6400,to:1850,q:.8,level:.26,duration:.084});
    m.effect({from:3810,to:740,q:1.7,level:.15,duration:.105,delay:.024});
  }
}

export function combatSfx(m,e){
  if(e.escape&&(e.type==='action'||e.type==='redirect')){
    if(e.type==='redirect')m.stopTransients(swing);
    m.effect({from:460,to:3350,q:.75,pan:e.escape.side*.61,level:.23,
      duration:(e.hitAt-e.t)/1000+.065,attack:.024});
  }else if(e.type==='redirect'){
    m.stopTransients(swing);
  }else if(e.type==='execution'){
    m.stopTransients(e.bot);
  }else if(e.type==='action'||e.type==='counter'){
    if(e.action!=='招架')slash(m,e);
  }else if(e.type==='hit'){
    steel(m,e,false);
  }else if(e.type==='windup'||e.type==='enemySwing'||e.type==='enemyContact'){
    // enemyContact already carries the block result. Never replay it on
    // the accompanying damage or parry notification.
    const {move,side,ground}=e.attack,emitter=e.bot;
    if(e.evaded){
      if(ground)m.effect({from:147,to:42,level:.085,duration:.29});
      return;
    }
    if(move==='pulse')beam(m,e);
    else if(e.type==='enemyContact'){
      steel(m,e,true);
      if(ground&&!e.blocked){
        m.effect({from:176,to:48,level:.13,duration:.32});
        m.effect({from:840,to:185,q:.72,level:.27,duration:.35,delay:.017});
      }
    }else if(e.type==='windup'&&ground){
      const duration=(e.attack.swing-e.t)/1000;
      m.effect({emitter,from:180,to:920,q:3,level:.14,duration,attack:duration*.83});
    }else if(e.type==='enemySwing'){
      const pan=-side*(move==='thrust'?.26:.52);
      m.effect({emitter,from:ground?1080:2360,to:ground?260:620,q:.83,level:ground?.36:.23,
        duration:.29,attack:.196,pan});
      if(move==='wing'||move==='surge'){
        m.effect({emitter,from:move==='surge'?5600:4100,to:810,q:2.3,pan,level:.24,
          delay:.072,attack:.13,duration:.26});
      }
    }
  }
}
