// Check file identity at decode and start in the shipped page. Never
// inspect PCM or capture the sound output; mute the browser graph locally.
async page=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{
    if(m.type()==='error'||m.text().includes('Missing combat clip'))errors.push(m.text());
  });
  await page.addInitScript(()=>{
    const files=new WeakMap(),clips=new WeakMap();
    const events=window.strikeLog={decoded:[],scheduled:[]};
    const bytes=Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer=async function(){
      const data=await bytes.call(this);
      const match=this.url.match(/\/sfx\/([\w-]+)\.wav$/);
      if(match)files.set(data,match[1]);
      return data;
    };
    const decode=BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData=async function(data,...args){
      const result=await decode.call(this,data,...args);
      const id=files.get(data);
      if(id){clips.set(result,id);events.decoded.push(id);}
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
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      const name=clips.get(this.buffer);
      if(name)events.scheduled.push(name);
      return start.apply(this,args);
    };
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){this.muted=true;return play.call(this);};
  });
  const result=[];
  for(const reducedMotion of ['no-preference','reduce']){
    await page.emulateMedia({reducedMotion});
    await page.goto(new URL('/',page.url()).href);
    await page.locator('[data-start]').click();
    await page.locator('.field[data-mode="battle"]').waitFor();
    await page.keyboard.type('ability');
    await page.waitForFunction(()=>strikeLog.scheduled.includes('C-arc'),null,{timeout:6000});
    await page.keyboard.press('Escape');
    const log=await page.evaluate(()=>strikeLog);
    const expected=['B-swing','B-cut','B-swing','B-lift','B-swing','B-cut','A-swing','A-finish'];
    const includes=ids=>ids.every(id=>log.scheduled.includes(id));
    if(new Set(log.decoded).size!==14||log.decoded.length!==14||
        !expected.every((id,i)=>log.scheduled[i]===id)||!includes(['C-charge','C-pulse','C-arc','A-armor'])){
      throw Error(reducedMotion+' '+JSON.stringify(log));
    }
    result.push({reducedMotion,decoded:log.decoded.length,played:log.scheduled});
  }
  if(errors.length)throw Error(errors.join('\n'));
  return result;
}
