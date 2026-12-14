import {CUE_GAP} from './motion.js';

function gain(ctx,to,level=1){
  const node=ctx.createGain();
  node.gain.value=level;node.connect(to);
  return node;
}

// One persistent machinery bed, two independently ducked buses and a
// short-lived voice per impact or horn. No ambient files or input device.
export class Soundscape {
  constructor(ctx){
    this.ctx=ctx;
    this.master=gain(ctx,ctx.destination,0);
    this.ambience=gain(ctx,this.master);
    this.alert=gain(ctx,this.master);
    this.transients=new Set();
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
      for(const o of this.transients)o.stop();
      this.transients.clear();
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
  }
  tone(hz,duration,volume,delay=0,sweep=.78,bus=this.master,shape='sine'){
    const ctx=this.ctx,t=ctx.currentTime+delay;
    const o=ctx.createOscillator(),amp=gain(ctx,bus,0);
    o.type=shape;
    o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*sweep,t+duration);
    amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(volume,t+.005);
    if(bus===this.alert)amp.gain.exponentialRampToValueAtTime(volume*.71,t+duration*.37);
    amp.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(amp);this.transients.add(o);
    o.onended=()=>{this.transients.delete(o);amp.disconnect();};
    o.start(t);o.stop(t+duration+.005);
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
