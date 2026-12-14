import {Soundscape} from '../../src/soundscape.js';
import {combatSfx} from '../../src/combat-sfx.js';

const hz=44100;
const context=ms=>new OfflineAudioContext(2,Math.round(hz*ms/1000),hz);

export async function decode(files){
  const ctx=context(1);
  const banks={};
  for(const [id,filesByType] of Object.entries(files)){
    banks[id]={};
    for(const [key,encoded] of Object.entries(filesByType)){
      const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
      const buffer=await ctx.decodeAudioData(bytes.buffer);
      let energy=0;
      for(const v of buffer.getChannelData(0))energy+=v*v;
      if(!(energy>0))throw Error('Silent sample: '+id+'-'+key);
      banks[id][key]={buffer,gain:Math.sqrt(hz*.0005/energy)};
    }
  }
  return banks;
}

function original(ctx,take){
  const mix=new Soundscape(ctx);
  mix.ambience.gain.value=0;
  mix.master.gain.value=1;
  for(const event of take.events){
    const offset=(event.t-take.start)/1000;
    combatSfx({effect:params=>mix.effect({...params,delay:offset+(params.delay||0)})},event);
  }
}

function sample(ctx,bank,event,at){
  function play(key,level,rate=1,pan=0){
    const clip=bank[key],source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=clip.buffer;
    source.playbackRate.value=rate;
    gain.gain.value=level*clip.gain*Math.sqrt(rate);
    source.connect(gain);
    if(pan){
      const sweep=ctx.createStereoPanner();
      sweep.pan.setValueAtTime(-pan,at);
      sweep.pan.linearRampToValueAtTime(pan,at+clip.buffer.duration/rate);
      gain.connect(sweep).connect(ctx.destination);
    }else gain.connect(ctx.destination);
    source.start(at);
  }
  const {type,index,finish,counter,attack}=event;
  if(attack?.move==='pulse'){
    if(type==='windup')play('charge',.43);
    if(type==='enemySwing')play('pulse',1);
    if(type==='enemyContact')play('arc',.89);
  }else if(type==='enemySwing'){
    play('swing',.52,.68,-.36);
  }else if(type==='enemyContact'){
    play(event.blocked?'guard':'armor',1.05);
  }else if(type==='action'||type==='counter'){
    play('swing',counter?.42:finish?.91:.71,168/(event.hitAt-event.t),index%2?-.56:.56);
  }else if(type==='hit'){
    const key=finish?'finish':index%2?'lift':'cut';
    play(key,finish?1.38:counter?1.12:1,index===2?.91:1);
  }
}

// Match the four renders of each take by weighted energy. A light low cut
// and high shelf approximate perceived level; this is not a LUFS reading.
function measure(buffer){
  let energy=0,peak=0;
  const low=1-Math.exp(-2*Math.PI*60/hz),mid=1-Math.exp(-2*Math.PI*1600/hz);
  for(let i=0;i<2;i++){
    let bass=0,body=0;
    for(const x of buffer.getChannelData(i)){
      bass+=low*(x-bass);
      body+=mid*(x-bass-body);
      const v=x-bass+.6*(x-bass-body);
      energy+=v*v;
      peak=Math.max(peak,Math.abs(x));
    }
  }
  const rms=Math.sqrt(energy/(2*buffer.length));
  if(!(rms>0))throw Error('Empty render');
  return {buffer,rms,peak};
}

export async function compare(take,banks){
  const results=await Promise.all([null,banks.A,banks.B,banks.C].map(async bank=>{
    const ctx=context(take.length);
    if(!bank)original(ctx,take);
    else for(const e of take.events)sample(ctx,bank,e,(e.t-take.start)/1000);
    return measure(await ctx.startRendering());
  }));
  // Reserve headroom with a single common target, never a clipped louder take.
  const target=Math.min(.08,...results.map(r=>.70*r.rms/r.peak));
  return results.map(({buffer,rms})=>{
    for(let i=0;i<2;i++){
      const data=buffer.getChannelData(i);
      for(let j=0;j<data.length;j++)data[j]*=target/rms;
    }
    return buffer;
  });
}
