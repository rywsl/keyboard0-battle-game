import verified from './lexicon.json' with {type:'json'};
import {groupsFor} from './syllables.js';
import {INTRO_MS,RAIL} from './motion.js';

export const GUARDS = [
  {name:'侧翼突刺',damage:10,warning:900,count:1,rest:4300},
  {name:'脉冲压制',damage:8,warning:850,count:2,interval:1050,rest:5200},
  {name:'破甲重锤',damage:18,warning:1250,count:1,rest:6100}
];
export const GUARD=GUARDS[0];
export const PHASES = [
  {name:'熔岩重击',damage:20,warning:1200,count:1,rest:3100},
  {name:'双翼横扫',damage:14,warning:1000,count:2,rest:2700,interval:1100},
  {name:'过载三连',damage:12,warning:850,count:3,rest:2300,interval:900}
];
export const STATIONS=['晶矿前哨','赤焰熔炉'];
const NAMES=['铜甲守卫','晶翼守卫','重甲守卫','熔冠君王'];
const FIRST=['ability','energy','protect','victory'];
const ROLES=['flank','suppress','heavy','boss'];
const WORDS=Object.keys(verified);
const MAX_LIFE=100,WORD_HEAL=25;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const isThreat=(b,t)=>b.hp>0&&!!b.attack&&!b.attack.contacted&&t>=b.attack.start;

// The camera can scout the next formation before the first AI tick.
export function spawnPosition(id,compact=false){
  if(compact)return {x:[-2.95,.2,3,1.4][id],z:[-1.9,-4.6,-1.9,-3.8][id]};
  return {x:[-.9,2,4.65,2][id],z:[-.9,-3.6,-.8,-2.1][id]};
}
export function formation(b,target,threatened){
  const selected=target===b.id;
  if(b.role==='flank'&&target!==undefined&&!selected)return {x:-3.8,z:1.05};
  if(b.role==='suppress')return {x:selected?1.5:2.1,z:-4.1};
  if(b.role==='heavy')return {x:selected?3.1:4.45,z:threatened?.1:-1.05};
  return spawnPosition(b.id);
}

// Typed letters, queued syllables and physical contacts have independent clocks.
// No keyboard operation writes an enemy's attack schedule or cancels its swing.
export class Combat {
  constructor(random=Math.random){this.random=random;this.events=[];this.reset(0);}
  reset(station){
    Object.assign(this,{station,mode:'idle',time:0,since:0,life:MAX_LIFE,completed:0,
      lock:null,at:0,perfect:true,readyAt:0,previous:null,slot:null,bag:[],
      queue:[],executed:0,wordDamage:0,wordBaseDamage:0,inFlight:null,
      cinematic:null,sequence:0,hero:{x:-2.15,z:3.45}});
    this.bots=(station?[3]:[0,1,2]).map(id=>({
      id,name:NAMES[id],boss:id===3,role:ROLES[id],word:FIRST[id],
      hp:id===3?1380:230,maxHP:id===3?1380:230,
      pattern:id===3?PHASES[0]:GUARDS[id],strike:0,due:[3200,4700,6400,3500][id],
      attack:null,parry:null,posture:0,exposedUntil:0,blocked:false,
      position:spawnPosition(id),tactic:ROLES[id]
    }));
    this.events.length=0;this.emit('reset',{station});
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
  start(station=this.station,{intro=false}={}){
    if(!['idle','dead'].includes(this.mode))return;
    this.reset(station);
    if(intro){this.enter('intro');return;}
    this.enter('battle');this.plan();
  }
  pause(){
    if(this.mode==='battle')this.enter('paused');
    else if(this.mode==='paused'){this.enter('battle');this.plan();}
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
      if(!isThreat(b,this.time)||b.parry||this.time<b.attack.swing)continue;
      if(!first||b.attack.contact<first.attack.contact)first=b;
    }
    return first;
  }
  choose(danger=this.incoming()){
    let action='横斩',duration=280;
    if(danger){action='招架';duration=clamp(danger.attack.contact-this.time+190,260,500);}
    else if(this.executed===0){action=this.lock?.role==='suppress'?'展翼突进':'踏步斩';duration=300;}
    else if(this.executed===this.groups.length-1){action='终结斩';duration=420;}
    else if(this.lock?.exposedUntil>this.time){action='破绽突刺';duration=230;}
    else if(this.lock?.role==='heavy'){action='侧闪斩';duration=260;}
    else if(this.executed%2){action='上挑';duration=240;}
    else{action='回旋斩';duration=320;}
    return {action,danger,duration};
  }
  plan(){
    if(this.mode!=='battle'||!this.open){this.slot=null;return;}
    const next=this.inFlight?.awaitParry?this.inFlight:this.choose();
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
    // A committed guard/counter already paid for one swing. Don't spend
    // it twice. A normal strike remains redirectable until contact.
    if(pending?.danger||(!pending&&!this.queue.length))return;
    const danger=this.incoming();
    if(!danger&&(pending||this.time<this.readyAt))return;
    const token=pending??this.queue.shift(),next=this.choose(danger);
    if(!pending)this.executed++;
    Object.assign(token,next,{start:this.time,hitAt:this.time+Math.round(next.duration*.56),done:false});
    this.previous={action:next.action,t:this.time,duration:next.duration};
    this.readyAt=this.time+next.duration;
    if(danger){
      const a=danger.attack;
      danger.parry={id:a.id,until:a.contact+60};
      // Redirect this beat only, never the lock or later queued syllables.
      token.bot=danger;
      token.hitAt=a.contact+110;
      token.awaitParry=true;
    }
    this.inFlight=token;
    this.emit(pending?'redirect':'action',{...token,perfect:this.perfect,damage:0});
  }
  phase(bot){
    if(!bot.boss||!bot.hp)return;
    const next=PHASES[bot.hp>bot.maxHP*.65?0:bot.hp>bot.maxHP*.3?1:2];
    if(next!==bot.pattern){bot.pattern=next;bot.strike=0;this.emit('phase',{bot,pattern:next});}
  }
  hit(token){
    const bot=token.bot;
    if(!bot.hp)return;
    const budget=this.perfect?82:54;
    const base=token.finish?Math.max(12,budget-this.wordBaseDamage):Math.max(5,Math.floor(36/this.groups.length));
    const bonus=token.counter?18:0;
    const raw=base+bonus;
    const damage=Math.min(token.finish?bot.hp:Math.max(0,bot.hp-1),raw);
    bot.hp-=damage;this.wordDamage+=damage;this.wordBaseDamage+=base;
    this.phase(bot);
    this.emit('hit',{...token,damage,perfect:this.perfect});
    if(!token.finish)return;
    const perfect=this.perfect,word=token.word;
    this.completed++;
    const healed=Math.min(WORD_HEAL,MAX_LIFE-this.life);
    this.life+=healed;
    this.emit('word',{bot,owner:this.lock,word,perfect,healed,damage:this.wordDamage,killed:!bot.hp});
    if(!bot.hp){
      this.cinematic={bot,t:this.time,end:this.time+240,word};
      this.emit('execution',{bot,word});
    }
    // The counter may have landed on a different enemy, even on the
    // final beat. Rotate the word that was actually typed.
    if(this.lock.hp)this.lock.word=this.draw();
    Object.assign(this,{lock:null,at:0,perfect:true,executed:0,wordDamage:0,wordBaseDamage:0,queue:[]});
  }
  coordinate(){
    const target=this.lock?.id;
    for(const b of this.living){
      const threatened=isThreat(b,this.time);
      b.tactic=b.exposedUntil>this.time?'exposed':threatened?'attack':b.role;
      Object.assign(b.position,formation(b,target,threatened));
    }
  }
  enemies(){
    for(const b of this.living){
      if(b.attack?.contacted&&this.time>=b.attack.recoverEnd){b.attack=null;b.blocked=false;}
      if(!b.attack&&this.time>=b.due-b.pattern.warning){
        b.attack={id:++this.sequence,start:b.due-b.pattern.warning,swing:b.due-270,contact:b.due,
          recoverEnd:b.due+360,pattern:b.pattern,contacted:false,blocked:false};
        this.emit('windup',{bot:b,attack:{...b.attack}});
      }
      const a=b.attack;
      if(!a||a.contacted)continue;
      // Use the same game clock as the visible beam and enemy rig. A windup
      // can end in a pause or a kill before this attack is ever released.
      if(!a.swung&&this.time>=a.swing){
        a.swung=true;
        this.emit('enemySwing',{bot:b,attack:{...a}});
      }
      if(this.time<a.contact)continue;
      a.contacted=true;
      const blocked=b.parry?.id===a.id&&b.parry.until>=this.time;
      a.blocked=b.blocked=blocked;b.parry=null;
      this.emit('enemyContact',{bot:b,attack:{...a},blocked});
      if(blocked){
        b.posture+=40;b.exposedUntil=this.time+1700;
        this.emit('parry',{bot:b,attack:{...a}});
        if(this.inFlight?.danger===b&&this.inFlight.awaitParry){
          this.inFlight.counter=true;this.inFlight.awaitParry=false;
          this.emit('counter',{...this.inFlight,action:'招架反击',damage:0});
        }
      }else{
        const flank=b.role==='flank'&&this.lock&&this.lock!==b&&this.living.length>1?3:0;
        const damage=a.pattern.damage+flank;
        this.life=Math.max(0,this.life-damage);this.emit('damage',{bot:b,pattern:a.pattern,damage});
        if(!this.life){this.queue=[];this.inFlight=null;this.cinematic=null;this.enter('dead');return;}
      }
      b.strike=(b.strike+1)%a.pattern.count;
      let delay=b.strike?a.pattern.interval:b.pattern.rest;
      if(blocked&&!b.strike)delay+=450;
      // Role clocks remain autonomous. Space contacts so a readable parry is possible.
      let due=a.contact+delay;
      for(const other of this.living){if(other!==b&&Math.abs(other.due-due)<340)due=other.due+340;}
      b.due=due;
    }
  }
  tick(ms){
    if(['idle','paused','dead','won'].includes(this.mode))return;
    const previous=this.time;
    this.time+=ms*(this.cinematic?.3:1);
    // The shot has its own time budget. Enemies get their full opening
    // delay and the first syllable cannot be spent before the camera lands.
    if(this.mode==='intro'){
      if(this.time>=INTRO_MS){
        this.time-=INTRO_MS;
        this.enter('battle');this.plan();
      }
      return;
    }
    if(this.mode==='return'){if(this.time-this.since>=RAIL.board)this.enter('won');return;}
    if(this.mode==='depart'){
      const brakeAt=this.since+RAIL.brake;
      if(previous<brakeAt&&this.time>=brakeAt)this.emit('arrival',{station:1-this.station});
      if(this.time-this.since>=RAIL.ride){this.reset(1-this.station);this.enter('battle');this.plan();}return;
    }
    if(this.cinematic&&this.time>=this.cinematic.end){
      this.cinematic=null;this.emit('cinematicEnd');
      if(!this.living.length){this.enter('return');return;}
    }
    this.coordinate();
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
