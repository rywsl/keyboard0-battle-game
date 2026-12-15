// Verify offsets against the encoded cue index without capturing sound.
async page=>{
  const approach=async()=>{
    await page.locator('.field[data-mode="explore"]').waitFor({timeout:8000});
    await page.keyboard.down('Shift');await page.keyboard.down('w');
    try{await page.locator('.field[data-mode="battle"]').waitFor({timeout:8500});}
    finally{await page.keyboard.up('w');await page.keyboard.up('Shift');}
  };
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{
    if(m.type()==='error'||m.text().includes('Missing audio bank'))errors.push(m.text());
  });
  await page.addInitScript(()=>{
    const files=new Map(),clips=new WeakMap();
    const events=window.strikeLog={decoded:[],scheduled:[],loops:[]};
    const bytes=Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer=async function(){
      const data=await bytes.call(this);
      const match=this.url.match(/\/score\/(\w+)\.bank$/);
      if(match){
        const size=new DataView(data).getUint32(0,true);
        const table=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,size)));
        files.set(data.byteLength-4-size,{name:match[1],table});
      }
      return data;
    };
    const decode=BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData=async function(data,...args){
      const file=files.get(data.byteLength);
      const result=await decode.call(this,data,...args);
      if(file){clips.set(result,file.table);events.decoded.push(file.name);}
      return result;
    };
    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(to,...args){
      if(to instanceof AudioDestinationNode){
        const muted=this.context.createGain();
        muted.gain.value=0;
        connect.call(muted,to);
        return connect.call(this,muted,...args);
      }
      return connect.call(this,to,...args);
    };
    BaseAudioContext.prototype.createOscillator=()=>{throw Error('Unexpected oscillator')};
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(t,offset,...rest){
      const table=clips.get(this.buffer);
      const row=Object.entries(table??{}).find(([,v])=>v[0]===(this.loop?this.loopStart:offset));
      if(!row)throw Error('Unmapped audio source');
      (this.loop?events.loops:events.scheduled).push(row[0]);
      return start.call(this,t,offset,...rest);
    };
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){this.muted=true;return play.call(this);};
  });
  const result=[];
  for(const reducedMotion of ['no-preference','reduce']){
    await page.emulateMedia({reducedMotion});
    await page.goto(new URL('/',page.url()).href);
    await page.waitForFunction(()=>strikeLog.decoded.length===2,null,{timeout:5000});
    if(await page.evaluate(()=>strikeLog.loops.length||strikeLog.scheduled.length))throw Error('autoplay');
    await page.locator('[data-start]').click();
    await approach();
    await page.keyboard.type('ability');
    await page.waitForFunction(()=>strikeLog.scheduled.includes('arc'),null,{timeout:6000});
    await page.keyboard.press('Escape');
    const log=await page.evaluate(()=>strikeLog);
    const expected=['alarm','swing','cut','swing','cut','swing','cut','slash','cut','armor'];
    if(log.decoded.sort().join()!=='actions,scenes'||log.loops.join()!=='mill,outpost,skirmish'||
        !expected.every((id,i)=>log.scheduled[i]===id)||!['charge','pulse','impact','arc','armor'].every(id=>log.scheduled.includes(id))){
      throw Error(reducedMotion+' '+JSON.stringify(log));
    }
    result.push({reducedMotion,...log});
  }
  if(errors.length)throw Error(errors.join('\n'));
  return result;
}
