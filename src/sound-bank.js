import {assetUrl} from './asset-url.js';

// Two local, indexed soundtracks. The offset and duration are in seconds of
// decoded audio, not bytes. Every cue in a bank shares one decoded buffer.
export const banks=['actions','scenes'];

export function unpack(data){
  const size=new DataView(data).getUint32(0,true);
  const table=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,size)));
  return {table,audio:data.slice(4+size)};
}

export async function loadScore(ctx,bank,ready){
  await Promise.all(banks.map(async name=>{
    try{
      const response=await fetch(assetUrl('score/'+name+'.bank'),{priority:'low'});
      if(!response.ok)throw Error(String(response.status));
      const {table,audio}=unpack(await response.arrayBuffer());
      const buffer=await ctx.decodeAudioData(audio);
      for(const [id,[offset,duration]] of Object.entries(table)){
        if(!(offset>=0&&duration>0&&offset+duration<=buffer.duration))throw Error('Invalid cue '+id);
        bank.set(id,{buffer,offset,duration});
      }
      // A late score can join the current scene. Never replay missed attacks.
      if(name==='scenes')ready?.();
    }catch(err){
      console.warn('Missing audio bank:',name,err.message);
    }
  }));
}
