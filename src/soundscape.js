import {clipVoice} from './strike-clips.js';
import {CUE_GAP} from './motion.js';

function gain(ctx,to,level=1){
  const node=ctx.createGain();
  node.gain.value=level;node.connect(to);
  return node;
}

// One persistent machinery bed, independently ducked buses and a
// short-lived voice per impact or horn. No ambient files or input device.
export class Soundscape {
  constructor(ctx,bank){
    this.bank=bank;
    this.ctx=ctx;
    this.master=gain(ctx,ctx.destination,0);
    this.ambience=gain(ctx,this.master);
    this.alert=gain(ctx,this.master);
    this.effects=gain(ctx,this.master);
    this.noiseOffset=0;
    this.transients=new Map();
    this.motors=[57,114.6].map((hz,i)=>{
      const o=ctx.createOscillator();
      o.type=i?'sine':'triangle';
      o.frequency.value=hz;
      o.connect(gain(ctx,this.ambience,i?.014:.023));
      o.start();
      return o;
    });

    // Synthesize a short, looping pressure source, filtered down to a rumble.
    const samples=new Float32Array(ctx.sampleRate*3);
    for(let i=0;i<samples.length;i++)samples[i]=(2*Math.random()-1)*(.81+.19*Math.sin(i*4*Math.PI/samples.length));
    const source=this.pressure=ctx.createBufferSource();
    source.buffer=ctx.createBuffer(1,samples.length,ctx.sampleRate);
    source.buffer.copyToChannel(samples,0);
    source.loop=true;
    this.low=ctx.createBiquadFilter();this.low.type='lowpass';
    this.low.frequency.value=170;
    this.rumble=gain(ctx,this.ambience,0);
    source.connect(this.low);this.low.connect(this.rumble);
    source.start();
  }
  target(param,value,smoothing){
    const t=this.ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setTargetAtTime(value,t,smoothing);
  }
  scene(mode,station,enabled){
    const live=enabled&&['battle','return','won','depart','arrival'].includes(mode);
    this.target(this.master.gain,live?1:0,live?.054:.008);
    if(!live){
      this.stopTransients();
      return;
    }
    const moving=mode==='depart',braking=mode==='arrival';
    const speed=moving?1.98:1;
    const time=moving?.52:braking?.28:.14;
    this.target(this.motors[0].frequency,57*speed,time);
    this.target(this.motors[1].frequency,114.6*speed,time);
    this.target(this.low.frequency,moving?540:station?270:155,time);
    this.target(this.rumble.gain,moving?.35:station?.32:.11,time);
  }
  duck(speaking){
    this.target(this.ambience.gain,speaking?.22:1,speaking?.016:.16);
    this.target(this.alert.gain,speaking?.52:1,speaking?.016:.12);
    // Leave the attack transient intact, then make room for consonants.
    this.target(this.effects.gain,speaking?.62:1,speaking?.032:.1);
  }
  stopTransients(emitter){
    for(const [source,owner] of this.transients){
      if(emitter&&owner!==emitter)continue;
      source.stop();
      this.transients.delete(source);
    }
  }
  transient(source,t,duration,nodes,offset,emitter){
    this.transients.set(source,emitter);
    source.onended=()=>{
      this.transients.delete(source);
      source.disconnect();
      for(const n of nodes)n.disconnect();
    };
    if(offset===undefined)source.start(t);
    else source.start(t,offset);
    source.stop(t+duration+.005);
  }
  clip(id,cue,emitter){
    const clip=this.bank.get(id),delay=cue.delay??0;
    if(!clip){
      // Short air transient for an unavailable sample, not the old ringing synth.
      const wind=id.endsWith('swing');
      this.effect({emitter,delay,from:wind?1950:4200,to:530,q:.8,level:.2*cue.level,
        duration:wind?.19:.09,attack:wind?.11:.002,pan:cue.pan});
      return;
    }
    const t=this.ctx.currentTime+delay;
    const {source,nodes,duration}=clipVoice(this.ctx,this.effects,clip,cue,t);
    this.transient(source,t,duration,nodes,undefined,emitter);
  }
  // A swept band of synthetic air (q) or one pitched partial. Reuse the
  // unfiltered noise bed at different offsets, never allocate PCM per hit.
  effect({from,to=from,level,duration,delay=0,attack=.002,q,pan=0,shape='sine',emitter}){
    const ctx=this.ctx,t=ctx.currentTime+delay,end=t+duration;
    const source=q?ctx.createBufferSource():ctx.createOscillator();
    const amp=gain(ctx,this.effects,0),nodes=[amp];
    let signal=source,offset;
    if(q){
      source.buffer=this.pressure.buffer;
      offset=this.noiseOffset=(this.noiseOffset+.317)%2.4;
      signal=ctx.createBiquadFilter();
      signal.type='bandpass';signal.Q.value=q;
      source.connect(signal);nodes.push(signal);
    }else source.type=shape;
    const limit=ctx.sampleRate*.46;
    signal.frequency.setValueAtTime(Math.min(from,limit),t);
    signal.frequency.exponentialRampToValueAtTime(Math.min(to,limit),end);
    if(pan){
      const p=ctx.createStereoPanner();
      p.pan.setValueAtTime(-pan,t);
      p.pan.linearRampToValueAtTime(pan,end);
      signal.connect(p);signal=p;nodes.push(p);
    }
    signal.connect(amp);
    amp.gain.setValueAtTime(0,t);
    amp.gain.linearRampToValueAtTime(level,t+attack);
    amp.gain.exponentialRampToValueAtTime(level*.24,t+attack+(duration-attack)*.42);
    amp.gain.exponentialRampToValueAtTime(.0001,end);
    this.transient(source,t,duration,nodes,offset,emitter);
  }
  tone(hz,duration,volume,delay=0,sweep=.78,bus=this.master,shape='sine'){
    const ctx=this.ctx,t=ctx.currentTime+delay;
    const o=ctx.createOscillator(),amp=gain(ctx,bus,0);
    o.type=shape;
    o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*sweep,t+duration);
    amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(volume,t+.005);
    if(bus===this.alert)amp.gain.exponentialRampToValueAtTime(volume*.71,t+duration*.37);
    amp.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(amp);
    this.transient(o,t,duration,[amp]);
  }
  cue(type,urgent){
    const ring=(hz,duration,volume,at=0,sweep=1)=>{
      this.tone(hz,duration,volume,at,sweep,this.alert,'triangle');
      this.tone(hz*2.01,duration*.82,volume*.34,at,sweep,this.alert);
    };
    if(type==='depart'){
      ring(370,.255,.114);ring(494,.28,.114,CUE_GAP.depart/1000);
    }else if(type==='arrival'){
      ring(880,.78,.089);
    }else if(type==='phase'){
      const hz=urgent?684:512;
      ring(hz,.31,.128,0,1.32);
      ring(hz*1.22,.4,.126,CUE_GAP.phase/1000,.74);
    }
  }
}
