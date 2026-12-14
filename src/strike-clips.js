// Both the audition and live mixer use the same energy, timing and pan laws.
export const strikeClips=['B-swing','B-cut','B-lift','B-finish','B-guard',
  'A-swing','A-finish','A-armor','C-charge','C-pulse','C-arc','blast','fire','discharge'];

export function normalizedClip(buffer){
  let energy=0;
  for(const v of buffer.getChannelData(0))energy+=v*v;
  if(!(energy>0))throw Error('Silent sample');
  return {buffer,gain:Math.sqrt(buffer.sampleRate*.0005/energy)};
}

export async function loadStrikes(ctx,bank){
  await Promise.all(strikeClips.map(async id=>{
    try{
      const response=await fetch('./sfx/'+id+'.wav');
      if(!response.ok)throw Error(String(response.status));
      const buffer=await ctx.decodeAudioData(await response.arrayBuffer());
      bank.set(id,normalizedClip(buffer));
    }catch(err){
      // Never replay a late event, or disable the rest of the kit.
      console.warn('Missing combat clip:',id,err.message);
    }
  }));
}

export function strikeCue(e){
  const {type,index,finish,counter,attack}=e;
  if(e.evaded||e.escape||type==='action'&&e.action==='招架')return;
  if(attack?.move==='pulse'){
    if(type==='windup')return {key:'charge',level:.43};
    if(type==='enemySwing')return {key:'pulse',level:1};
    if(type==='enemyContact')return {key:'arc',level:.89};
  }else if(type==='enemySwing'){
    return {key:'swing',level:.52,rate:.68,pan:-.36};
  }else if(type==='enemyContact'){
    return {key:e.blocked?'guard':'armor',level:1.05};
  }else if(type==='action'||type==='counter'){
    return {key:'swing',level:counter?.42:finish?.91:.71,rate:168/(e.hitAt-e.t),pan:index%2?-.56:.56};
  }else if(type==='hit'){
    return {key:finish?'finish':index%2?'lift':'cut',level:finish?1.38:counter?1.12:1,rate:index===2?.91:1};
  }
}

export function clipId(key,e){
  if(key==='charge'||key==='pulse'||key==='arc')return 'C-'+key;
  const critical=e.finish&&e.perfect&&!e.counter;
  return (critical||key==='armor'?'A-':'B-')+key;
}

export function clipVoice(ctx,destination,clip,{level,rate=1,pan=0},at){
  const source=ctx.createBufferSource(),gain=ctx.createGain();
  const duration=clip.buffer.duration/rate,nodes=[gain];
  source.buffer=clip.buffer;
  source.playbackRate.value=rate;
  gain.gain.value=level*clip.gain*Math.sqrt(rate);
  source.connect(gain);
  if(pan){
    const sweep=ctx.createStereoPanner();
    sweep.pan.setValueAtTime(-pan,at);
    sweep.pan.linearRampToValueAtTime(pan,at+duration);
    gain.connect(sweep);sweep.connect(destination);
    nodes.push(sweep);
  }else gain.connect(destination);
  return {source,nodes,duration};
}
