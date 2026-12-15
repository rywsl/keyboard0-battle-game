// Optional rebuild, not part of npm ci or game startup. Only use files obtained
// from the listed work pages; the downloadable originals stay outside the repo.
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import sources from './pixabay.json' with {type:'json'};

const dir=process.argv[2];
if(!dir)throw Error('Usage: node tools/pack-score.mjs <Pixabay download directory>');
const files=readdirSync(dir);
const rate=32000, stride=2, pad=Buffer.alloc(rate*.08*stride*4);
const ff=(args,input)=>execFileSync(process.env.FFMPEG||'ffmpeg',
  ['-v','error','-nostdin',...args],{input,maxBuffer:32*1024*1024});

function excerpt({key,url,start,length,sha256,bank,lowpass,loopFade=0}){
  const id=url.match(/-(\d+)\/$/)[1];
  const name=files.find(f=>f.endsWith('-'+id+'.mp3'));
  if(!name)throw Error('Missing download for '+url);
  const file=join(dir,name);
  if(createHash('sha256').update(readFileSync(file)).digest('hex')!==sha256)
    throw Error('Unexpected source file for '+url);
  const short=bank==='actions';
  // Clear subsonic rumble before normalizing so the attack stays audible
  // on smaller speakers. Tame bright metal and interface noise at source.
  const eq=short?['-af','highpass=f=48'+(lowpass?',lowpass=f='+lowpass:'')]:[];
  const raw=ff(['-ss',String(start),'-i',file,'-t',String(length+(short?1:loopFade)),
    '-vn',...eq,'-ar',String(rate),'-ac','2','-f','f32le','pipe:1']);
  const pcm=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4);
  let peak=0;
  for(const v of pcm)peak=Math.max(peak,Math.abs(v));
  if(!(peak>0))throw Error('Empty cue: '+key);
  // Align the contact to the impact, not to any preceding sword movement.
  const contact=['cut','armor','guard','stomp','impact'].includes(key);
  const at=short?pcm.findIndex(v=>Math.abs(v)>peak*(contact?.32:.035)):0;
  const offset=Math.max(0,Math.floor(at/stride)-(contact?96:192))*stride;
  const clip=pcm.subarray(offset,offset+Math.round(length*rate)*stride);
  // Wrap only the short lead-in before beat one. Use the next downbeat's
  // pre-roll from the same recording, without shortening the musical bar.
  if(loopFade){
    const frames=Math.round(loopFade*rate);
    if(pcm.length<clip.length+frames*stride)throw Error('Missing loop tail: '+key);
    for(let i=0;i<frames*stride;i++){
      const t=Math.floor(i/stride)/(frames-1);
      clip[i]=pcm[clip.length+i]*(1-t)+clip[i]*t;
    }
  }
  let power=0;
  for(const v of clip)power+=v*v;
  const rms=Math.sqrt(power/clip.length);
  if(!(rms>0))throw Error('Silent cue: '+key);
  const gain=Math.min(.82/peak,(short?.143:.104)/rms);
  const fadeIn=rate*(short?.001:.065),fadeOut=rate*(short?.045:.22);
  for(let i=0;i<clip.length;i+=stride){
    const g=loopFade?gain:gain*Math.min(1,i/stride/fadeIn,(clip.length-i)/stride/fadeOut);
    clip[i]*=g;clip[i+1]*=g;
  }
  return Buffer.from(clip.buffer,clip.byteOffset,clip.byteLength);
}

mkdirSync('output',{recursive:true});
mkdirSync('assets/score',{recursive:true});
for(const bank of ['actions','scenes']){
  const cues={},parts=[pad];
  let bytes=pad.length;
  for(const source of sources.filter(s=>s.bank===bank)){
    const clip=excerpt(source);
    // Give the MP3 encoder the same neighbors as the in-game loop, not
    // a sudden edge against silence. The handles are outside the cue.
    const handle=source.loopFade?pad.length:0;
    if(handle){parts.push(clip.subarray(-handle));bytes+=handle;}
    cues[source.key]=[bytes/(stride*4*rate),clip.length/(stride*4*rate)];
    parts.push(clip,clip.subarray(0,handle),pad);bytes+=clip.length+handle+pad.length;
  }
  // One compressed timeline per bank. The seek table belongs to that encoding.
  const dest='output/'+bank+'.mp3';
  ff(['-y','-f','f32le','-ar',String(rate),'-ac','2','-i','pipe:0','-codec:a','libmp3lame',
    '-b:a',bank==='actions'?'160k':'128k',dest],Buffer.concat(parts));
  const table=Buffer.from(JSON.stringify(cues)),size=Buffer.alloc(4);
  size.writeUInt32LE(table.length);
  writeFileSync('assets/score/'+bank+'.bank',Buffer.concat([size,table,readFileSync(dest)]));
  console.log(bank,Object.keys(cues).length,'cues,',bytes/(stride*4*rate),'s');
}
