import {CUE_GAP} from './motion.js';

function gain(ctx,to,level=1){
  const node=ctx.createGain();
  node.gain.value=level;node.connect(to);
  return node;
}

const scores=new Set(['outpost','skirmish','forge','regent','victory']);

// Cross into the combat cue while the enemies rally. Keep its playhead at
// first contact, just as the victory phrase continues through boarding.
function layers(mode,station){
  const bed=station?'furnace':'mill',travel=station?'forge':'outpost';
  const combat=station?'regent':'skirmish';
  switch(mode){
    case 'intro':
    case 'explore':return {[bed]:station?.17:.13,[travel]:.24};
    case 'alert':return {[bed]:.1,[combat]:.25};
    case 'battle':return {[bed]:.08,[combat]:station?.34:.3};
    case 'dead':return {[bed]:.045};
    case 'cleared':
    case 'return':
    case 'won':return {[bed]:.12,victory:.24};
    case 'depart':return {cart:.45,tunnel:.29};
    case 'arrival':return {cart:.2,[bed]:.19};
    default:return {};
  }
}

export class Soundscape {
  constructor(ctx,bank){
    this.bank=bank;
    this.ctx=ctx;
    this.master=gain(ctx,ctx.destination,0);
    this.ambience=gain(ctx,this.master);
    this.music=gain(ctx,this.master);
    this.alert=gain(ctx,this.master);
    this.effects=gain(ctx,this.master);
    this.transients=new Map();
    this.loops=new Map();
    this.fading=new Set();
    this.pausedAt=new Map();
  }
  target(param,value,smoothing){
    const t=this.ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setTargetAtTime(value,t,smoothing);
  }
  syncDefeat(mode,live,t){
    if(live&&mode==='dead'&&this.mode==='battle'){
      // Swing/windup emitters and queued signals can no longer fire. Contact
      // layers have no emitter: let the lethal hit and its fire tail ring out.
      for(const [source,owner] of this.transients){
        if(owner===undefined)continue;
        source.stop();
        this.transients.delete(source);
      }
      this.defeatAt=t+.18;
    }
    if(!live||mode!=='dead')this.defeatAt=null;
    if(this.defeatAt!=null&&this.bank.has('defeat')){
      // A late decode may join this defeat, never a retry or a later unmute.
      const delay=Math.max(0,this.defeatAt-t);
      this.outro=this.clip('defeat',{level:.21,delay},null,this.music);
      this.defeatAt=null;
    }
    if(!live)this.outro=null;
    else if(mode!=='dead'&&this.outro){
      const {source,amp,end}=this.outro;
      this.target(amp.gain,0,.065);
      source.stop(Math.min(end,t+.325));
      this.outro=null;
    }
  }
  scene(mode,station,enabled){
    const hold=mode==='paused'||!enabled;
    const next=hold?{}:layers(mode,station);
    const live=Object.keys(next).length>0;
    this.target(this.master.gain,live?1:0,live?.035:.008);
    const t=this.ctx.currentTime;
    this.syncDefeat(mode,live,t);
    this.mode=mode;
    if(!live){
      this.stopTransients();
      // A quick pause/resume must not bring back the previous track.
      for(const source of this.fading)source.stop();
      this.fading.clear();
    }
    for(const [id,loop] of this.loops){
      if(id in next)continue;
      if(hold)this.pausedAt.set(id,(t-loop.origin)%loop.duration);
      const fade=!live?.007:scores.has(id)?.19:.085;
      this.target(loop.level.gain,0,fade);
      loop.source.stop(t+fade*5);
      this.fading.add(loop.source);
      this.loops.delete(id);
    }
    for(const [id,volume] of Object.entries(next)){
      const clip=this.bank.get(id);
      if(!clip)continue;
      let loop=this.loops.get(id);
      if(!loop){
        const level=gain(this.ctx,scores.has(id)?this.music:this.ambience,0);
        const source=this.ctx.createBufferSource();
        source.buffer=clip.buffer;
        source.loop=true;
        source.loopStart=clip.offset;
        source.loopEnd=clip.offset+clip.duration;
        source.connect(level);
        source.onended=()=>{this.fading.delete(source);source.disconnect();level.disconnect();};
        const elapsed=this.pausedAt.get(id)??0;
        source.start(t,clip.offset+elapsed);
        loop={source,level,origin:t-elapsed,duration:clip.duration};
        this.loops.set(id,loop);
      }
      this.target(loop.level.gain,volume,id==='cart'?.09:.19);
    }
    if(!hold||mode==='idle'||mode==='dead')this.pausedAt.clear();
  }
  duck(speaking){
    // Leave impacts and warnings at their normal level through a reading.
    this.target(this.ambience.gain,speaking?.65:1,speaking?.05:.18);
    this.target(this.music.gain,speaking?.74:1,speaking?.06:.24);
  }
  stopTransients(emitter){
    for(const [source,owner] of this.transients){
      if(emitter&&owner!==emitter)continue;
      source.stop();
      this.transients.delete(source);
    }
  }
  clip(id,{level,rate=1,delay=0,pan=0,duration=Infinity},emitter,bus=this.effects){
    const clip=this.bank.get(id);
    if(!clip||duration<=0)return;
    const ctx=this.ctx,t=ctx.currentTime+delay,end=t+Math.min(duration,clip.duration/rate);
    const source=ctx.createBufferSource(),amp=ctx.createGain();
    source.buffer=clip.buffer;
    source.playbackRate.value=rate;
    amp.gain.value=level;
    if(duration<clip.duration/rate){
      amp.gain.setValueAtTime(level,Math.max(t,end-.035));
      amp.gain.linearRampToValueAtTime(0,end);
    }
    source.connect(amp);
    const sweep=pan?ctx.createStereoPanner():null;
    if(sweep){
      sweep.pan.setValueAtTime(-pan,t);
      sweep.pan.linearRampToValueAtTime(pan,end);
      amp.connect(sweep);sweep.connect(bus);
    }else amp.connect(bus);
    this.transients.set(source,emitter);
    source.onended=()=>{
      if(this.outro?.source===source)this.outro=null;
      this.transients.delete(source);
      source.disconnect();amp.disconnect();sweep?.disconnect();
    };
    source.start(t,clip.offset);
    source.stop(end);
    return {source,amp,end};
  }
  cue(type,urgent){
    const play=(id,level,rate,delay=0)=>this.clip(id,{level,rate,delay},null,this.alert);
    if(type==='depart'){
      play('chime',.21,1);play('chime',.23,1,CUE_GAP.depart/1000);
    }else if(type==='arrival'){
      play('chime',.23,.96);
    }else if(type==='phase'){
      play('alarm',.31,urgent?1.04:.96);
      play('alarm',.34,urgent?1.09:1,CUE_GAP.phase/1000);
    }else if(type==='miss')play('miss',.16,.94);
  }
}
