// Run after node tools/sfx/build.mjs. Mute the output and inspect scheduling
// and numeric levels only. No microphone, speech assets or system clipboard.
async page=>{
  const errors=[],requests=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('request',req=>requests.push(req.url()));
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.selection=s;}}});
    const start=AudioBufferSourceNode.prototype.start;
    const connect=AudioNode.prototype.connect;
    window.renders=new Map();
    window.starts=0;
    AudioNode.prototype.connect=function(dest,...rest){
      if(dest instanceof AudioDestinationNode&&this.context instanceof AudioContext){
        const mute=this.context.createGain();
        mute.gain.value=0;
        connect.call(mute,dest);
        return connect.call(this,mute,...rest);
      }
      return connect.call(this,dest,...rest);
    };
    AudioBufferSourceNode.prototype.start=function(t,...rest){
      if(this.context instanceof AudioContext){
        window.starts++;
        renders.set(this.buffer,this.buffer.duration);
      }
      return start.call(this,t,...rest);
    };
  });
  await page.goto(new URL('/sfx.html',page.url()).href);
  const ready=()=>page.waitForFunction(()=>!document.querySelector('.all').disabled);
  await ready();
  if(await page.evaluate(()=>window.starts))throw Error('autoplay');
  const btn=name=>page.getByRole('button',{name,exact:true});
  for(const width of [320,390,768,1280]){
    await page.setViewportSize({width,height:800});
    if(await page.evaluate(()=>document.body.scrollWidth>innerWidth||
      [...document.querySelectorAll('canvas')].some(c=>c.clientWidth<50)))throw Error('overflow '+width);
  }
  await btn('四连暴击').click();
  await btn('偏好 B').click();
  await btn('试听 B').click();
  await btn('试听 A').click();
  if(await page.locator('.live').count()!==1)throw Error('overlap');
  await page.keyboard.press('Escape');
  if(await page.locator('.live').count())throw Error('escape');
  await btn('招架反击').click();
  await btn('偏好 A').click();
  await btn('复制偏好').click();
  const choice=await page.evaluate(()=>window.selection);
  if(choice!=='四连暴击 B  /  招架反击 A')throw Error('choices: '+choice);
  await btn('依次试听').click();
  await page.waitForFunction(()=>document.querySelector('#status').innerText.endsWith('B'));
  await btn('停止').click();
  await btn('试听 C').click();
  await btn('仅听命中').click();
  if(await page.locator('.live').count())throw Error('scene switch');
  await btn('依次试听').click();
  await page.waitForFunction(()=>!document.querySelector('.live'));
  await page.locator('#volume').fill('37');
  if(await page.locator('output').innerText()!=='37%')throw Error('volume');
  await page.evaluate(()=>{
    for(const tab of document.querySelectorAll('nav button')){
      tab.click();
      document.querySelector('.all').click();
      document.querySelector('.all').click();
    }
  });
  const stats=await page.evaluate(()=>{
    const buckets={},peaks=[];
    for(const buffer of renders.keys()){
      let energy=0,peak=0;
      const rate=buffer.sampleRate;
      const low=1-Math.exp(-2*Math.PI*60/rate),mid=1-Math.exp(-2*Math.PI*1600/rate);
      for(let ch=0;ch<2;ch++){
        let bass=0,body=0;
        for(const x of buffer.getChannelData(ch)){
          bass+=low*(x-bass);
          body+=mid*(x-bass-body);
          energy+=(x-bass+.6*(x-bass-body))**2;
          peak=Math.max(peak,Math.abs(x));
        }
      }
      if(!(peak>.02&&peak<.701))throw Error('peak '+peak);
      peaks.push(peak);
      (buckets[buffer.length]??=[]).push(energy);
    }
    const groups=Object.values(buckets);
    if(groups.length!==6||groups.some(a=>a.length!==4||Math.max(...a)/Math.min(...a)>1.001)){
      throw Error('unmatched levels');
    }
    return {renders:renders.size,peak:Math.max(...peaks),groups:groups.length};
  });
  if(requests.length!==1||errors.length)throw Error(JSON.stringify({requests,errors}));
  return {stats,choice,requests};
}
