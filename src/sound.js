import {loadStrikes} from './strike-clips.js';
import {Soundscape} from './soundscape.js';
import {combatSfx} from './combat-sfx.js';

// Local clips only. Each reading finishes before the next starts.
export class Sound {
  enabled=true;
  hidden=false;
  mode='idle';
  station=0;
  current=null;
  queue=[];
  bank=new Map();
  prepare(){
    // Decode locally before the first gesture, even with the intro skipped.
    if(window.OfflineAudioContext)this.loading??=loadStrikes(new window.OfflineAudioContext(1,1,44100),this.bank);
  }
  unlock(){
    if(!this.enabled||!window.AudioContext)return;
    if(!this.context){
      this.context=new window.AudioContext();
      this.loading??=loadStrikes(this.context,this.bank);
      this.mix=new Soundscape(this.context,this.bank);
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
  say(word,crit){
    if(!this.enabled)return;
    this.queue.push({word,crit});
    this.play();
  }
  play(){
    if(this.current||!this.queue.length)return;
    const {word,crit}=this.queue.shift();
    const clip=new Audio('./voice/'+word+(crit?'Crit':'')+'.wav');
    this.current=clip;
    this.mix?.duck(true);
    clip.volume=.9;
    const done=()=>{
      if(clip!==this.current)return;
      this.current=null;
      this.play();
      if(!this.current)this.mix?.duck(false);
    };
    clip.onended=clip.onerror=done;
    this.syncClip();
  }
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
    if(e.type==='miss')this.mix?.tone(153,.12,.065,0,.44);
    if(e.type==='word')this.say(e.word,e.perfect);
    if(this.mix)combatSfx(this.mix,e);
  }
}
