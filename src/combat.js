import {PORT,yard,explore,rally,useDevice,clearStation,freeWalk,byCart} from './exploration.js';
import verified from './lexicon.json' with {type:'json'};
import {groupsFor} from './syllables.js';
import {INTRO_MS,RAIL,guardWreck,bossWreck,releaseMovement} from './motion.js';
import {pilot,advanceTactics,knockback,escapeRoute,release} from './tactics.js';

// Period is first contact to first contact, including recovery and windup.
// Every move has its own swing, parry window and damage event.
function skill(name,damage,period,warning,interval,...moves){
  return {name,damage,period,warning,interval,moves,count:moves.length};
}
const FIRST_CONTACT=2000,SWING=270;
// Outpost only: stretch the gaps between attacks by 3/2, not the
// opening grace period, telegraphs, or the pilot's parry window.
const guardGap=ms=>ms*3/2;
const spacing=n=>guardGap(n===3?1350:1500);
const soloPeriod=guardGap(2000);
export const GUARDS = [
  skill('冲锋连刺',15,soloPeriod,810,guardGap(750),'thrust','thrust'),
  skill('脉冲扫射',10,soloPeriod,720,guardGap(460),'pulse','pulse','pulse'),
  skill('震地重锤',30,soloPeriod,940,0,'quake')
];
export const PHASES = [
  skill('熔岩裂地斩',30,1500,920,0,'rift'),
  skill('双翼交叉斩',15,1200,690,540,'wing','wing'),
  skill('过载三连',15,1500,570,460,'surge','surge','rupture')
];
// Pick a complete sequence once, before its first telegraph. A phase owns
// the clock and damage; a variation owns the gestures and contact effects.
const variations=[
  [['回翼横扫','sweep'],['陨火跃砸','leap'],['熔芯射线','ray']],
  [['回翼连斩','sweep','wing'],['跃砸横扫','leap','sweep'],['熔芯追射','ray','ray']],
  [['烈翼追击','sweep','surge','leap'],['焚空追砸','leap','wing','rupture'],['熔芯过载','ray','ray','rupture']]
];
function combo(b,hero){
  const p=b.pattern;
  if(!b.boss)return p;
  if(b.strike)return b.combo;
  const phase=PHASES.indexOf(p);
  const d=Math.hypot(hero.x-b.position.x,hero.z-b.position.z);
  const order=d<3.3?[0,1,2]:d>5?[2,1,0]:[1,0,2];
  // Announce every new phase with its signature. Return to the signature
  // after two adaptive combinations, never repeating the last two openers.
  const history=b.history;
  if(!history.length||!history.includes(-1)){
    history.unshift(-1);b.combo=p;
  }else{
    const choice=order.find(i=>!history.includes(i));
    const [name,...moves]=variations[phase][choice];
    b.combo={...p,name,moves};
    history.unshift(choice);
  }
  history.length=Math.min(2,history.length);
  return b.combo;
}

export const STATIONS=['晶矿前哨','赤焰熔炉'];
const NAMES=['铜甲守卫','晶翼守卫','重甲守卫','熔冠君王'];
const FIRST=['ability','energy','protect','victory'];
const ROLES=['flank','suppress','heavy','boss'];
const WORDS=Object.keys(verified);
const MAX_LIFE=100,WORD_HEAL=10;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const isThreat=(b,t)=>b.hp>0&&!!b.attack&&!b.attack.contacted&&t>=b.attack.start;

// The camera can scout the next formation before the first AI tick.
export function spawnPosition(id,compact=false){
  if(compact)return {x:[-2.95,.2,3,1.4][id],z:[-1.9,-4.6,-1.9,-3.8][id]};
  return {x:[-.9,2,4.65,2][id],z:[-.9,-3.6,-.8,-2.1][id]};
}

// Typed letters, queued syllables and physical contacts have independent clocks.
// No keyboard operation writes an enemy's attack schedule or cancels its swing.
export class Combat {
  constructor(random=Math.random,roll=Math.random){this.random=random;this.roll=roll;this.events=[];this.reset(0);}
  reset(station,{transfer=false}={}){
    Object.assign(this,{station,mode:'idle',time:0,fxTime:0,since:0,life:MAX_LIFE,completed:0,
      lock:null,at:0,perfect:true,readyAt:0,previous:null,slot:null,bag:[],
      queue:[],executed:0,airUntil:0,wordDamage:0,wordBaseDamage:0,scanCarry:0,inFlight:null,
      cinematic:null,sequence:0,lastTurn:null,hero:pilot(station),barrier:0,scanned:false,roam:yard(station)});
    this.bots=(station?[3]:[0,1,2]).map(id=>({
      id,name:NAMES[id],boss:id===3,role:ROLES[id],word:FIRST[id],
      hp:id===3?1380:230,maxHP:id===3?1380:230,
      pattern:id===3?PHASES[0]:GUARDS[id],strike:0,due:FIRST_CONTACT+(station?0:id*spacing(3)),recoveredAt:0,
      attack:null,history:[],parry:null,posture:0,exposedUntil:0,blocked:false,
      position:spawnPosition(id),tactic:ROLES[id],side:id===0?-1:1,
      kickX:0,kickZ:0,pursuit:0,armored:false,stunnedUntil:0
    }));
    this.events.length=0;this.emit('reset',{station,transfer});
  }
  emit(type,data={}){this.events.push({type,t:this.time,...data});}
  get living(){return this.bots.filter(b=>b.hp>0);}
  get open(){
    if(this.mode!=='battle')return false;
    if(this.lock)return this.at<this.lock.word.length;
    return this.living.length>0&&(!!this.cinematic||this.time>=this.readyAt&&!this.inFlight);
  }
  get expected(){return this.lock?.word[this.at]??'';}
  get groups(){return this.lock?groupsFor(this.lock.word):[];}
  get typedGroups(){let n=0,end=0;for(const s of this.groups){end+=s.length;if(end<=this.at)n++;}return n;}
  enter(mode){this.mode=mode;this.since=this.time;this.slot=null;this.emit(mode);}
  preparePort(){
    this.expedition=true;
    Object.assign(this.hero,{x:0,z:PORT});
    explore(this,0);
  }
  start(station=this.station,{intro=false,exploration=this.expedition??false}={}){
    if(!['idle','dead'].includes(this.mode))return;
    this.expedition=exploration;
    this.reset(station);
    if(exploration&&intro)this.preparePort();
    if(intro){this.enter('intro');return;}
    this.land();
  }
  land(){
    if(this.expedition){
      this.preparePort();
      this.enter('explore');
    }else{this.enter('battle');this.plan();}
  }
  get walking(){return this.mode==='explore'||this.mode==='cleared';}
  interact(){
    if(!byCart(this))return useDevice(this);
    releaseMovement(this.roam);
    this.enter('return');
    return true;
  }
  pause(){
    if(this.mode==='battle'||this.walking){
      this.resumeMode=this.mode;releaseMovement(this.roam);this.enter('paused');
    }else if(this.mode==='paused'){this.enter(this.resumeMode);this.plan();}
  }
  depart(){if(this.mode==='won')this.enter('depart');}
  draw(){
    const used=new Set(this.living.map(b=>b.word[0]));
    const ok=w=>!used.has(w[0]);
    if(!this.bag.some(ok)){
      this.bag=WORDS.filter(w=>!FIRST.includes(w));
      for(let i=this.bag.length-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[this.bag[i],this.bag[j]]=[this.bag[j],this.bag[i]];}
    }
    return this.bag.splice(this.bag.findIndex(ok),1)[0];
  }
  // Warnings remain visible throughout windup. Only a released swing can
  // claim an action, and the earliest crossing wins when threats overlap.
  incoming(){
    let first=null;
    for(const b of this.bots){
      if(!isThreat(b,this.time)||b.parry||b.attack.miss||this.time<b.attack.swing)continue;
      if(!first||b.attack.contact<first.attack.contact)first=b;
    }
    return first;
  }
  choose(danger=this.incoming()){
    let action='横斩',duration=280;
    if(danger){
      const escape=escapeRoute(this,danger);
      const duration=clamp(danger.attack.contact-this.time+(escape?120:190),240,500);
      return {action:escape?'闪避':'招架',escape,danger,duration};
    }
    const b=this.lock,h=this.hero;
    const range=b?Math.hypot(b.position.x-h.x,b.position.z-h.z):0;
    const air=this.time<this.airUntil;
    if(this.executed===0){
      duration=300;
      if(!this.completed)action=b?.role==='suppress'?'展翼突进':'踏步斩';
      else if(range>4.25)action='展翼突刺';
      else if(range<2.85)action='换侧斜斩';
      else action=this.completed%2?'腾空斩':'展翼突进';
    }else if(this.executed===this.groups.length-1){
      action=air?'俯冲终斩':'终结斩';duration=420;
    }else if(air){
      action=this.executed%2?'空中穿刺':'凌空追斩';duration=this.executed%2?240:320;
    }else if(b?.exposedUntil>this.time){action='破绽突刺';duration=230;}
    else if(b?.role==='heavy'){action='侧闪斩';duration=260;}
    else if(this.executed%2){action='上挑';duration=240;}
    else{action='回旋斩';duration=320;}
    return {action,danger,duration};
  }
  plan(){
    if(this.mode!=='battle'||!this.open){this.slot=null;return;}
    const next=this.inFlight?.awaitParry||this.inFlight?.escape?this.inFlight:this.choose();
    if(this.slot?.action!==next.action||this.slot?.danger!==next.danger)this.slot=next;
  }
  input(letter){
    if(!/^[a-z]$/.test(letter))return false;
    if(!this.open)return false;
    const bot=this.lock??this.living.find(b=>b.word[0]===letter);
    if(!bot)return false;
    if(bot.word[this.at]!==letter){
      this.perfect=false;this.emit('miss',{bot});this.plan();return false;
    }
    if(!this.lock){this.lock=bot;this.emit('lock',{bot,word:bot.word});}
    this.at++;
    let end=0;
    for(const [index,s] of this.groups.entries()){
      end+=s.length;
      if(end===this.at)this.queue.push({bot,word:bot.word,index,end,finish:end===bot.word.length});
    }
    this.emit('typed',{bot,index:this.at-1});
    this.pump();this.plan();return true;
  }
  pump(){
    if(this.mode!=='battle'||this.cinematic)return;
    const pending=this.inFlight;
    // An evasive last syllable defers the finisher to the next beat. It
    // cannot buy another defense or let input spill into the next word.
    if(pending?.danger||pending?.resume||(!pending&&!this.queue.length))return;
    const resume=!pending&&this.queue[0]?.resume;
    const danger=resume?null:this.incoming();
    if(!danger&&(pending||this.time<this.readyAt))return;
    const token=pending??this.queue.shift();
    const next=resume?{action:'终结斩',duration:360}:this.choose(danger);
    if(!pending&&!resume)this.executed++;
    Object.assign(token,next,{start:this.time,hitAt:this.time+Math.round(next.duration*.56),done:false});
    this.previous={action:next.action,t:this.time,duration:next.duration};
    this.readyAt=this.time+next.duration;
    const flying=['展翼突进','展翼突刺','腾空斩','上挑','侧闪斩','回旋斩','凌空追斩','空中穿刺'].includes(next.action);
    this.airUntil=flying&&!token.finish?this.readyAt+255:0;
    if(danger){
      const a=danger.attack;
      if(next.escape){
        a.miss={x:this.hero.x,z:this.hero.z};
        token.hitAt=a.contact;
        this.hero.kickX=this.hero.kickZ=0;
      }else{
        danger.parry={id:a.id,until:a.contact+60};
        // Redirect this beat only, never the lock or later queued syllables.
        token.bot=danger;
        token.hitAt=a.contact+110;
        token.awaitParry=true;
        delete token.approach;
      }
    }
    this.inFlight=token;
    this.emit(pending?'redirect':'action',{...token,perfect:this.perfect,damage:0});
  }
  phase(bot){
    if(!bot.boss||!bot.hp)return;
    const next=PHASES[bot.hp>bot.maxHP*.65?0:bot.hp>bot.maxHP*.3?1:2];
    if(next!==bot.pattern){
      bot.pattern=next;bot.strike=0;bot.history=[];
      // Never replace a telegraphed swing. Give the next phase a fresh windup.
      if(!isThreat(bot,this.time))bot.due=Math.max(bot.recoveredAt,this.time)+next.warning;
      this.emit('phase',{bot,pattern:next});
    }
  }
  hit(token){
    const bot=token.bot;
    if(!bot.hp)return;
    const budget=this.perfect?82:54;
    const base=token.finish?Math.max(12,budget-this.wordBaseDamage):Math.max(5,Math.floor(36/this.groups.length));
    const bonus=token.counter?18:0;
    let raw=base+bonus;
    if(this.scanned){
      // Carry fractional tenths to the next contact of this word, including
      // a redirected counter. More syllables must not change its total bonus.
      const extra=Math.round((raw+this.scanCarry)/10);
      this.scanCarry+=raw-extra*10;
      raw+=extra;
    }
    const damage=Math.min(token.finish?bot.hp:Math.max(0,bot.hp-1),raw);
    bot.hp-=damage;this.wordDamage+=damage;this.wordBaseDamage+=base;
    const armored=bot.armored&&!!bot.hp;
    if(!armored){
      const force=(token.finish?11:5.3)+(token.counter?3.5:0);
      knockback(bot,this.hero,force*(bot.boss?.46:bot.role==='heavy'?.68:1));
    }
    if(!bot.hp)bot.armored=false;
    this.hero.plantUntil=this.time+95;
    this.phase(bot);
    this.emit('hit',{...token,damage,armored,perfect:this.perfect});
    if(!token.finish)return;
    const perfect=this.perfect,word=token.word;
    this.completed++;
    const healed=Math.min(WORD_HEAL,MAX_LIFE-this.life);
    this.life+=healed;
    this.emit('word',{bot,owner:this.lock,word,perfect,healed,damage:this.wordDamage,killed:!bot.hp});
    if(!bot.hp){
      if(!bot.boss)this.spaceGuards();
      this.cinematic={bot,t:this.time,end:this.time+240,word};
      this.emit('execution',{bot,word,fxAt:this.fxTime,wreck:bot.boss?bossWreck:guardWreck});
    }
    // The counter may have landed on a different enemy, even on the
    // final beat. Rotate the word that was actually typed.
    if(this.lock.hp)this.lock.word=this.draw();
    Object.assign(this,{lock:null,at:0,perfect:true,executed:0,wordDamage:0,wordBaseDamage:0,scanCarry:0,queue:[]});
  }
  // Close a fallen guard's slot without moving a committed combo or
  // shortening an incoming warning. The next turn follows the last opener.
  spaceGuards(){
    const live=this.living;
    if(!live.length)return;
    const gap=live.length===1?live[0].pattern.period:spacing(live.length);
    let due=this.lastTurn===null?FIRST_CONTACT:this.lastTurn+gap;
    for(const b of live.sort((a,b)=>a.due-b.due)){
      if(b.strike)continue;
      if(!isThreat(b,this.time))b.due=Math.max(due,Math.max(this.time,b.recoveredAt)+b.pattern.warning);
      due=b.due+gap;
    }
  }
  scheduleNext(b,a){
    const p=b.pattern;
    b.strike=p===a.phase?(a.strike+1)%p.count:0;
    if(!b.boss&&!a.strike)this.lastTurn=a.contact;
    const n=this.living.length;
    const period=n===1?p.period:spacing(n)*n;
    const gap=p!==a.phase?p.warning+180:b.strike?p.interval:period-a.strike*p.interval;
    b.due=a.contact+gap;
    // Split the time between hits between recoil and preparation, keeping
    // the full parry window even on the last pulse of a rapid burst.
    b.recoveredAt=a.recoverEnd=a.contact+Math.min(340,(gap-SWING)/2);
  }
  enemies(){
    for(const b of this.living){
      if(b.stunnedUntil>this.time)continue;
      if(b.attack?.contacted&&this.time>=b.attack.recoverEnd){b.attack=null;b.blocked=false;}
      const start=Math.max(b.recoveredAt,b.due-b.pattern.warning);
      if(!b.attack&&this.time>=start){
        const pattern=combo(b,this.hero),move=pattern.moves[b.strike];
        b.armored=['rift','surge','rupture','leap'].includes(move);
        if(b.armored)b.kickX=b.kickZ=0;
        b.attack={id:++this.sequence,start,swing:b.due-SWING,contact:b.due,
          armored:b.armored,roll:this.roll(),
          recoverEnd:b.due+340,phase:b.pattern,pattern,strike:b.strike,move,
          ground:['quake','rift','rupture','leap'].includes(move),
          side:b.strike%2?1:-1,contacted:false,blocked:false};
        this.emit('windup',{bot:b,attack:{...b.attack}});
      }
      const a=b.attack;
      if(!a||a.contacted)continue;
      // Use the same game clock as the visible beam and enemy rig. A windup
      // can end in a pause or a kill before this attack is ever released.
      if(!a.swung&&this.time>=a.swing){
        a.swung=true;release(b,this.hero);
        this.emit('enemySwing',{bot:b,attack:{...a}});
      }
      if(this.time<a.contact)continue;
      a.contacted=true;
      this.scheduleNext(b,a);
      // Keep the entire overload string braced, including the short gaps.
      b.armored=a.armored&&b.strike>0;
      if(!b.strike)b.side*=-1;
      const blocked=b.parry?.id===a.id&&b.parry.until>=this.time;
      a.blocked=b.blocked=blocked;b.parry=null;
      const evaded=!!a.miss;
      const {x,z}=a.miss??this.hero;
      a.impact={x,z};
      this.emit('enemyContact',{bot:b,attack:{...a},blocked,evaded,fxAt:this.fxTime});
      if(evaded){
        const beat=this.inFlight;
        this.hero.plantUntil=this.readyAt;
        this.emit('evade',{bot:b,attack:{...a}});
        if(beat.finish){
          const {bot,word,index,end}=beat;
          this.queue.unshift({bot,word,index,end,finish:true,resume:true});
        }
        this.inFlight=null;
      }else if(blocked){
        if(!b.armored){b.posture+=40;b.exposedUntil=this.time+1700;}
        this.emit('parry',{bot:b,attack:{...a}});
        if(this.inFlight?.danger===b&&this.inFlight.awaitParry){
          this.inFlight.counter=true;this.inFlight.awaitParry=false;
          this.emit('counter',{...this.inFlight,action:'招架反击',damage:0});
        }
      }else{
        const absorbed=Math.min(this.barrier,a.pattern.damage);
        const damage=a.pattern.damage-absorbed;
        this.barrier-=absorbed;
        if(absorbed)this.emit('absorb',{bot:b,absorbed});
        if(!damage)continue;
        knockback(this.hero,b.position,damage>=30?6:3.2);
        this.life=Math.max(0,this.life-damage);this.emit('damage',{bot:b,pattern:a.pattern,damage});
        if(!this.life){this.queue=[];this.inFlight=null;this.cinematic=null;this.enter('dead');return;}
      }
    }
  }
  tick(ms){
    if(['idle','paused','dead','won'].includes(this.mode))return;
    const previous=this.time;
    // Pyrotechnics run in real time through slow-motion inserts, not pauses.
    this.fxTime+=ms;
    this.time+=ms*(this.cinematic?.3:1);
    // The shot has its own time budget. Enemies get their full opening
    // delay and the first syllable cannot be spent before the camera lands.
    if(this.mode==='intro'){
      if(this.time>=INTRO_MS){
        this.time-=INTRO_MS;
        this.land();
      }
      return;
    }
    if(this.mode==='explore'){explore(this,ms);return;}
    if(this.mode==='cleared'){freeWalk(this,ms);return;}
    if(this.mode==='alert'){rally(this,spawnPosition,pilot(this.station));return;}
    if(this.mode==='return'){if(this.time-this.since>=RAIL.board)this.enter('won');return;}
    if(this.mode==='depart'){
      const brakeAt=this.since+RAIL.brake;
      if(previous<brakeAt&&this.time>=brakeAt)this.emit('arrival',{station:1-this.station});
      if(this.time-this.since>=RAIL.ride){this.reset(1-this.station,{transfer:true});this.land();}return;
    }
    if(this.cinematic&&this.time>=this.cinematic.end){
      this.cinematic=null;this.emit('cinematicEnd');
      if(!this.living.length){clearStation(this);return;}
    }
    advanceTactics(this,this.time-previous);
    // Re-evaluate queued actions against the threat at their execution time.
    this.pump();this.enemies();
    if(this.mode!=='battle')return;
    const token=this.inFlight;
    if(token&&!token.done&&this.time>=token.hitAt){
      token.done=true;
      this.hit(token);
    }
    if(token?.done){this.inFlight=null;}
    this.pump();this.plan();
  }
  step(ms){
    if(!Number.isFinite(ms)||ms<0)return;
    let left=ms;
    while(left>0){const dt=Math.min(left,10);this.tick(dt);left-=dt;}
  }
}
