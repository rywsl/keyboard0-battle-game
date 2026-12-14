import verified from './lexicon.json' with {type:'json'};

export const GUARD = {name:'突袭', damage:12, warning:1150, count:1, rest:7800};
export const PHASES = [
  {name:'熔岩重击', damage:20, warning:1350, count:1, rest:4150},
  {name:'双翼横扫', damage:14, warning:1080, count:2, rest:3400, interval:1520},
  {name:'过载三连', damage:12, warning:940, count:3, rest:2650, interval:1240}
];
export const STATIONS = ['晶矿前哨','赤焰熔炉'];
const NAMES = ['铜甲守卫','晶翼守卫','重甲守卫','熔冠君王'];
const FIRST = ['ability','energy','protect','victory'];
const INITIAL_ATTACK = [4300,6900,9500,3800];
const DELAY = {推进:415, 展翼:350, 格挡:330, 终结斩:660, 失误:245};
const WORDS = Object.keys(verified);
export const isThreat = (b,t) => b.hp>0 && !b.blocked && t>=b.due-b.pattern.warning;

// One slot, never a queue of keystrokes. A more urgent threat can replace
// the action in that slot without changing its letter or the locked target.
export class Combat {
  constructor(random=Math.random){
    this.random=random;
    this.events=[];
    this.reset(0);
  }

  reset(station){
    this.station=station;
    this.mode='idle';
    this.time=0;
    this.since=0;
    this.life=100;
    this.completed=0;
    this.lock=null;
    this.at=0;
    this.perfect=true;
    this.readyAt=0;
    this.previous=null;
    this.slot=null;
    this.bag=[];
    this.bots=(station?[3]:[0,1,2]).map(id=>({
      id,name:NAMES[id],boss:id===3,word:FIRST[id],hp:id===3?1080:100,
      pattern:id===3?PHASES[0]:GUARD,blocked:false,strike:0,due:INITIAL_ATTACK[id]
    }));
    this.events.length=0;
    this.emit('reset');
  }

  emit(type,data={}){this.events.push({type,t:this.time,...data});}
  get living(){return this.bots.filter(b=>b.hp>0);}
  get open(){return this.mode==='idle'||!!this.slot;}
  get expected(){return this.lock?.word[this.at]??'';}
  enter(mode){
    this.mode=mode;
    this.since=this.time;
    this.slot=null;
    this.emit(mode);
  }
  start(station=this.station){
    if(this.mode!=='idle'&&this.mode!=='dead')return;
    this.reset(station);
    this.enter('battle');
    this.plan();
  }
  pause(){
    if(this.mode==='battle')this.enter('paused');
    else if(this.mode==='paused'){this.enter('battle');this.plan();}
  }
  depart(){if(this.mode==='won')this.enter('depart');}

  draw(){
    // Reject conflicts against every currently visible word, including the one being replaced.
    const used=new Set(this.living.map(b=>b.word[0]));
    const ok=w=>!used.has(w[0]);
    if(!this.bag.some(ok)){
      this.bag=WORDS.filter(w=>!FIRST.includes(w));
      for(let i=this.bag.length-1;i>0;i--){
        const j=Math.floor(this.random()*(i+1));
        [this.bag[i],this.bag[j]]=[this.bag[j],this.bag[i]];
      }
    }
    return this.bag.splice(this.bag.findIndex(ok),1)[0];
  }

  plan(){
    if(this.mode!=='battle'||this.time<this.readyAt)return;
    const danger=this.living.filter(b=>isThreat(b,this.time)).sort((a,b)=>a.due-b.due)[0];
    let action='斩击';
    if(danger)action='格挡';
    else if(!this.lock)action='推进';
    else if(this.at===1)action='展翼';
    else if(this.at===this.lock.word.length-1)action='终结斩';
    if(this.slot?.action!==action||this.slot?.danger!==danger)this.slot={action,danger};
  }

  step(ms){
    if(['idle','paused','dead','won'].includes(this.mode))return;
    this.time+=ms;
    if(this.mode==='return'){
      if(this.time-this.since>=1050)this.enter('won');
      return;
    }
    if(this.mode==='depart'){
      if(this.time-this.since>=1850){
        this.reset(1-this.station);
        this.enter('battle');
        this.plan();
      }
      return;
    }
    for(const bot of this.living){
      while(bot.due<=this.time){
        const {pattern}=bot;
        if(!bot.blocked){
          this.life=Math.max(0,this.life-pattern.damage);
          this.emit('damage',{bot,pattern});
          if(!this.life){this.enter('dead');return;}
        }
        bot.blocked=false;
        bot.strike=(bot.strike+1)%pattern.count;
        bot.due+=bot.strike?pattern.interval:pattern.rest;
      }
    }
    this.plan();
  }

  input(letter){
    if(!/^[a-z]$/.test(letter))return false;
    if(this.mode==='idle'&&this.living.some(b=>b.word[0]===letter))this.start();
    if(!this.slot)return false;
    const {action,danger}=this.slot;
    this.slot=null;
    const bot=this.lock??this.living.find(b=>b.word[0]===letter);
    if(!bot||bot.word[this.at]!==letter){
      if(this.lock)this.perfect=false;
      this.recover('失误',DELAY.失误);
      this.emit('miss',{bot});
      return false;
    }
    this.lock=bot;
    if(danger)danger.blocked=true;
    const finish=this.at+1===bot.word.length;
    const cooldown=finish?DELAY.终结斩:DELAY[action]??(this.at%2?295:380);
    this.recover(action,cooldown);
    const damage=finish?Math.min(bot.hp,this.perfect?100:58):
      action==='斩击'?Math.min(bot.hp-1,bot.boss?7:4):0;
    bot.hp-=damage;
    this.emit('action',{bot,danger,action,finish,damage,perfect:this.perfect,index:this.at,word:bot.word});
    this.at++;
    if(bot.boss&&bot.hp){
      const next=PHASES[bot.hp>702?0:bot.hp>324?1:2];
      if(bot.pattern!==next){bot.pattern=next;bot.strike=0;}
    }
    if(finish){
      this.completed++;
      if(bot.hp)bot.word=this.draw();
      this.at=0;
      this.lock=null;
      this.perfect=true;
      if(!this.living.length)this.enter('return');
    }
    return true;
  }

  recover(action,duration){
    this.previous={action,t:this.time,duration};
    this.readyAt=this.time+duration;
  }
}
