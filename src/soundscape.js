import {CUE_GAP} from './motion.js';

function gain(ctx,to,level=1){
  const node=ctx.createGain();
  node.gain.value=level;node.connect(to);
  return node;
}

// Levels for the layers present in each shot. The minecart keeps rolling
// under the destination ambience while the camera clears the tunnel.
function layers(mode,station){
  const bed=station?'furnace':'mill',score=station?'regent':'outpost';
  switch(mode){
    case 'intro':return {mill:.36,outpost:.18};
    case 'explore':return {[bed]:.34,[score]:.15};
    case 'alert':return {[bed]:.26,[score]:.25};
    case 'battle':return {[bed]:.23,[score]:station?.36:.26};
    case 'return':return {[bed]:.3,[score]:.18};
    case 'won':return {[bed]:.3};
    case 'depart':return {cart:.57,tunnel:.42};
    case 'arrival':return {cart:.23,[bed]:.35};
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
    this.pausedAt=new Map();
  }
  target(param,value,smoothing){
    const t=this.ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setTargetAtTime(value,t,smoothing);
  }
  scene(mode,station,enabled){
    const hold=mode==='paused'||!enabled;
    const next=hold?{}:layers(mode,station);
    const live=Object.keys(next).length>0;
    this.target(this.master.gain,live?1:0,live?.035:.008);
    if(!live)this.stopTransients();
    const t=this.ctx.currentTime;
    for(const [id,loop] of this.loops){
      if(id in next)continue;
      if(hold)this.pausedAt.set(id,(t-loop.origin)%loop.duration);
      this.target(loop.level.gain,0,live?.085:.007);
      loop.source.stop(t+(live?.48:.04));
      this.loops.delete(id);
    }
    for(const [id,volume] of Object.entries(next)){
      const clip=this.bank.get(id);
      if(!clip)continue;
      let loop=this.loops.get(id);
      if(!loop){
        const music=id==='outpost'||id==='regent';
        const level=gain(this.ctx,music?this.music:this.ambience,0);
        const source=this.ctx.createBufferSource();
        source.buffer=clip.buffer;
        source.loop=true;
        source.loopStart=clip.offset;
        source.loopEnd=clip.offset+clip.duration;
        source.connect(level);
        source.onended=()=>{source.disconnect();level.disconnect();};
        const elapsed=this.pausedAt.get(id)??0;
        source.start(t,clip.offset+elapsed);
        loop={source,level,origin:t-elapsed,duration:clip.duration};
        this.loops.set(id,loop);
      }
      this.target(loop.level.gain,volume,id==='cart'?.09:.22);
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
      this.transients.delete(source);
      source.disconnect();amp.disconnect();sweep?.disconnect();
    };
    source.start(t,clip.offset);
    source.stop(end);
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
