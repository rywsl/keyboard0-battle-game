import {Soundscape} from '../../src/soundscape.js';
import {combatSfx} from './original.js';
import {normalizedClip,strikeCue,clipVoice} from '../../src/strike-clips.js';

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
      banks[id][key]=normalizedClip(buffer);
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
  const cue=strikeCue(event);
  if(cue)clipVoice(ctx,ctx.destination,bank[cue.key],cue,at).source.start(at);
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
