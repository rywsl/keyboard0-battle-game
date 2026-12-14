import {Soundscape} from './soundscape.js';

// Local clips only. Each reading finishes before the next starts.
export class Sound {
  enabled=true;
  hidden=false;
  mode='idle';
  station=0;
  current=null;
  queue=[];
  unlock(){
    if(!this.enabled||!window.AudioContext)return;
    if(!this.context){
      this.context=new window.AudioContext();
      this.mix=new Soundscape(this.context);
      this.syncMix();
    }
    if(this.context.state==='suspended')this.context.resume().catch(()=>{});
  }
  get suspended(){return this.hidden||this.mode==='paused';}
  syncMix(){
    this.mix?.scene(this.mode,this.station,this.enabled&&!this.hidden);
  }
  setEnabled(value){
    this.enabled=value;
    if(!value)this.stop();
    this.syncMix();
    if(value)this.unlock();
  }
  setHidden(value){
    this.hidden=value;
    this.syncMix();
    this.syncClip();
  }
  stop(){
    const clip=this.current;
    this.current=null;
    clip?.pause();
    this.queue=[];
    this.mix?.duck(false);
  }
  syncClip(){
    const clip=this.current;
    if(!clip)return;
    if(this.suspended)clip.pause();
    else if(clip.paused)clip.play().catch(err=>{
      if(err?.name!=='AbortError')clip.onerror();
    });
  }
  say(word,crit,onstart,onend){
    if(!this.enabled)return;
    this.queue.push({word,crit,onstart,onend});
    this.play();
  }
  play(){
    if(this.current||!this.queue.length)return;
    const {word,crit,onstart,onend}=this.queue.shift();
    const clip=new Audio('./voice/'+word+(crit?'Crit':'')+'.wav');
    this.current=clip;
    this.mix?.duck(true);
    clip.volume=.9;
    const done=()=>{
      if(clip!==this.current)return;
      this.current=null;
      onend?.();
      this.play();
      if(!this.current)this.mix?.duck(false);
    };
    clip.onended=clip.onerror=done;
    onstart?.();
    this.syncClip();
  }
  tone(...args){this.mix?.tone(...args);}
  event(e){
    if(e.type==='reset'||e.type==='arrival')this.station=e.station;
    if(e.type==='reset'||e.type==='dead')this.stop();
    if(['reset','battle','paused','dead','return','won','depart','arrival'].includes(e.type)){
      this.mode=e.type==='reset'?'idle':e.type;
      this.syncMix();
      this.syncClip();
    }
    if(!this.enabled||this.suspended)return;
    if(['depart','arrival','phase'].includes(e.type))this.mix?.cue(e.type,e.pattern?.count===3);
    if(e.type==='damage')this.tone(127,.24,.11,0,.32);
    if(e.type==='miss')this.tone(153,.12,.065,0,.44);
    if(e.type==='parry'){this.tone(920,.18,.065);this.tone(1220,.16,.04,.045);}
    if(e.type==='action'){
      this.tone(490+e.index*76,.085,.034);
      if(e.action==='展翼突进')this.tone(85,.29,.073,.04,3.6);
      if(e.action==='终结斩')this.tone(330,.21,.05,.082,.23);
    }
    if(e.type==='hit'){this.tone(e.counter?210:175,.12,.09,0,.36);}
    if(e.type==='word'){
      this.tone(180,.3,.14,0,.21);this.tone(740,.23,.069,.02,1);
      if(e.perfect){this.tone(988,.28,.06,.052,1);this.tone(1480,.32,.037,.087,1);}
      this.say(e.word,e.perfect);
    }
  }
}
