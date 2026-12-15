import {loadScore} from './sound-bank.js';
import {assetUrl} from './asset-url.js';
import {Soundscape} from './soundscape.js';
import {combatSfx} from './combat-sfx.js';
import {DIVE} from './forge-route.js';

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
    if(window.OfflineAudioContext)this.loading??=loadScore(new window.OfflineAudioContext(2,1,32000),this.bank,()=>this.syncMix());
  }
  unlock(){
    if(!this.enabled||!window.AudioContext)return;
    if(!this.context){
      this.context=new window.AudioContext();
      this.loading??=loadScore(this.context,this.bank,()=>this.syncMix());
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
    const clip=new Audio(assetUrl('voice/'+word+(crit?'Crit':'')+'.wav'));
    this.current=clip;
    this.mix?.duck(true);
    clip.volume=.32;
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
    const retry=e.type==='reset'&&this.mode==='dead'&&this.station===e.station;
    if(e.type==='reset'||e.type==='arrival')this.station=e.station;
    if(e.type==='reset'||e.type==='dead')this.stop();
    // Landing and retry emit reset and explore together. Crossfade directly
    // from the cart or defeat cue without briefly muting the entire mix.
    if(retry||e.type==='reset'&&e.transfer&&this.mode==='arrival')return;
    if(['reset','intro','explore','alert','battle','paused','dead','cleared','return','won','depart','arrival'].includes(e.type)){
      this.mode=e.type==='reset'?'idle':e.type;
      this.syncMix();
      this.syncClip();
    }
    if(!this.enabled||this.suspended)return;
    if(['depart','arrival','phase','miss'].includes(e.type))this.mix?.cue(e.type,e.pattern?.count===3);
    if(e.type==='deviceStart'&&this.mix){
      const node=e.node;
      if(node.id==='turret'){
        this.mix.clip('charge',{level:.26,rate:.91,duration:node.duration/1000},node);
      }else if(node.id==='zip'||node.id==='down'){
        this.mix.clip('confirm',{level:.17},node);
      }else if(node.id==='lift'){
        this.mix.clip('alarm',{level:.15,rate:.96},node);
        this.mix.clip('cart',{level:.14,delay:.25,duration:1.75},node);
      }else if(node.id==='scan'){
        this.mix.clip('scan',{level:.12},node);
      }else{
        this.mix.clip('confirm',{level:.18},node);
        this.mix.clip('charge',{level:.19,rate:.97,delay:.98},node);
      }
    }
    if(e.type==='deviceCancel'||e.type==='device')this.mix?.stopTransients(e.node);
    if(e.type==='device'&&!['turret','zip','down'].includes(e.node.id)){
      if(e.node.id==='lift')this.mix?.clip('stomp',{level:.3});
      this.mix?.clip('confirm',{level:.29});
    }
    if(e.type==='cableStart')this.mix?.clip('cart',{level:.19,rate:1.16,duration:2.28});
    if(e.type==='cableEnd')this.mix?.clip('stomp',{level:.24});
    if(e.type==='openerStart'){
      if(e.opener==='turret')this.mix?.clip('cannon',{level:.55,pan:.4});
      else{
        this.mix?.clip('dash',{level:.34,delay:DIVE.jump/1000});
        this.mix?.clip('slash',{level:.49,delay:(DIVE.hit-180)/1000,pan:-.43});
      }
    }
    if(e.type==='openerImpact'){
      this.mix?.clip(e.damage?'cut':'impact',{level:.58});
      this.mix?.clip(e.damage?'armor':'arc',{level:.32,delay:.04});
      if(e.damage){
        this.mix?.clip('slash',{level:.29,rate:1.19,delay:(DIVE.pull-DIVE.hit)/1000});
        this.mix?.clip('stomp',{level:.32,delay:(DIVE.land-DIVE.hit)/1000});
      }
    }
    if(e.type==='absorb')this.mix?.clip('guard',{level:.28});
    if(e.type==='alert')this.mix?.clip('alarm',{level:.23});
    if(e.type==='word')this.say(e.word,e.perfect);
    if(this.mix)combatSfx(this.mix,e);
  }
}
