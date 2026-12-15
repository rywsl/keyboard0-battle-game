// Use playwright-cli run-code --filename tests/recovery.js.
async page=>{
  const approach=async()=>{
    await page.locator('.field[data-mode="explore"]').waitFor({timeout:8000});
    await page.keyboard.down('Shift');await page.keyboard.down('w');
    try{await page.locator('.field[data-mode="battle"]').waitFor({timeout:8500});}
    finally{await page.keyboard.up('w');await page.keyboard.up('Shift');}
  };
  const errors=[];
  const report=(ok,why)=>{if(!ok)throw Error(why)};
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:1280,height:720});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.reload();
  await page.locator('.field').evaluate(async field=>{
    // Observe playback scheduling and UI timing, not the audio stream.
    const data=await (await fetch('./score/scenes.bank')).arrayBuffer();
    const size=new DataView(data).getUint32(0,true);
    const table=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,size)));
    const log=window.recovery={loops:[],cues:[],losses:[]};
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(t,offset,...rest){
      if(this.loop)log.loops.push(Object.keys(table).find(id=>table[id][0]===this.loopStart));
      else if(offset===table.defeat[0]){
        const cue={};
        log.cues.push(cue);
        this.addEventListener('ended',()=>cue.seconds=this.context.currentTime-t,{once:true});
      }
      return start.call(this,t,offset,...rest);
    };
    const retry=field.querySelector('[data-start]'),title=field.querySelector('.overlay');
    let loss;
    new MutationObserver(()=>{
      if(field.dataset.mode!=='dead'){loss=null;return;}
      if(!loss){
        loss={at:performance.now(),title:title.innerText,locked:retry.hidden&&retry.disabled};
        log.losses.push(loss);
      }
      if(!retry.hidden&&!retry.disabled&&!loss.delay){
        loss.delay=performance.now()-loss.at;
        loss.fade=getComputedStyle(retry).animationName;
      }
    }).observe(field,{attributes:true,subtree:true,attributeFilter:['data-mode','hidden','disabled']});
  });
  const retry=async (station,full)=>{
    await page.locator('.field[data-mode="dead"]').waitFor({timeout:27000});
    report(await page.locator('.armor b').textContent()==='0','HP did not reach zero');
    report(await page.locator('.next').isHidden()&&await page.locator('.enemies').isHidden(),'combat prompts after death');
    const button=page.locator('[data-start]');
    report(await button.isHidden()&&await button.isDisabled(),'early retry');
    await button.evaluate(b=>b.click());
    for(const key of ['v','Enter','Space'])await page.keyboard.press(key);
    report(await page.locator('.field').getAttribute('data-mode')==='dead','input restarted dead state');
    await page.screenshot({path:'output/playwright/defeat-'+station+'.png'});
    await button.waitFor({timeout:3000});
    const loss=await page.evaluate(()=>recovery.losses.at(-1));
    report(loss.locked&&loss.title==='机体损毁'&&loss.delay>=1450&&loss.delay<1900,'defeat timing '+JSON.stringify(loss));
    report(loss.fade==='retry-in'&&await button.textContent()==='重新挑战','missing retry fade');
    await page.waitForFunction(()=>+getComputedStyle(document.querySelector('[data-start]')).opacity===1);
    if(full)await page.waitForFunction(()=>recovery.cues.at(-1)?.seconds,null,{timeout:7500});
    await page.screenshot({path:'output/playwright/retry-'+station+'.png'});
    await button.click();
    await page.locator('.field[data-mode="explore"]').waitFor({timeout:2000});
    await page.waitForFunction(()=>recovery.cues.at(-1)?.seconds,null,{timeout:1000});
    const log=await page.evaluate(()=>recovery);
    const {seconds}=log.cues.at(-1);
    report(log.cues.length===station+1&&(full?Math.abs(seconds-6.94)<.2:seconds>1.5&&seconds<3),
      'defeat score duration or count '+JSON.stringify(log));
    report(log.loops.at(-1)===(station?'forge':'outpost'),'wrong retry music');
    report(await page.locator('.station').textContent()===(station?'赤焰熔炉':'晶矿前哨'),'retry changed stations');
    report(await page.locator('.armor b').textContent()==='100','retry HP');
  };
  await page.locator('[data-start]').click();
  await approach();
  report(await page.locator('.station').textContent()==='晶矿前哨','wrong starting station');
  await retry(0,true);
  await approach();
  const tags=page.locator('.bot:not([hidden]) .tag');
  for(let n=0;n<14&&await tags.count();n++){
    await page.locator('.field[data-open="true"]').waitFor({timeout:4000});
    await page.keyboard.type(await tags.first().textContent());
    await page.waitForFunction(n=>+document.querySelector('.field').dataset.completed>n,n,{timeout:4000});
  }
  await page.locator('.field[data-mode="cleared"]').waitFor({timeout:5000});
  await page.keyboard.down('w');
  try{await page.locator('.waypoint.cart.near').waitFor({timeout:3500});}
  finally{await page.keyboard.up('w');}
  await page.keyboard.press('e');
  await page.locator('.field[data-mode="won"]').waitFor({timeout:5000});
  await page.keyboard.press('Space');
  await approach();
  await retry(1,false);
  report(await page.locator('.crown b').textContent()==='1380 / 1380','retry boss HP');
  const recovery=await page.evaluate(()=>window.recovery);
  await approach();
  await page.keyboard.down('v');
  await page.locator('.field[data-open="true"]').waitFor();
  await page.keyboard.down('v');
  report(await page.locator('.field').getAttribute('data-typed')==='1','repeat consumed a slot');
  report(await page.locator('.field').getAttribute('data-perfect')==='true','repeat marked wrong');
  await page.keyboard.up('v');
  await page.keyboard.press('I');
  report(await page.locator('.field').getAttribute('data-typed')==='2','uppercase input');
  const performance=await page.evaluate(async()=>{
    const delta=[];
    let previous;
    for(let i=0;i<121;i++)await new Promise(done=>requestAnimationFrame(t=>{
      if(previous!==undefined)delta.push(t-previous);
      previous=t;
      done();
    }));
    const gl=document.querySelector('canvas').getContext('webgl2');
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    const sorted=[...delta].sort((a,b)=>a-b);
    const round=x=>Math.round(x*100)/100;
    return {
      frames:delta.length,
      viewport:[innerWidth,innerHeight],
      medianMs:round(sorted[Math.floor(sorted.length*.5)]),
      p95Ms:round(sorted[Math.floor(sorted.length*.95)]),
      meanMs:round(delta.reduce((a,b)=>a+b,0)/delta.length),
      renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
      userAgent:navigator.userAgent
    };
  });
  // Take two full swings before completing victory. The entire word can
  // be typed now; life must not change until its pending hits finish.
  const armor=page.locator('.armor div');
  await page.locator('.armor [aria-valuenow="40"]').waitFor({timeout:8000});
  await page.keyboard.type('ctory');
  report(await armor.getAttribute('aria-valuenow')==='40','pretyping healed before contact');
  await page.locator('.field[data-completed="1"]').waitFor({timeout:3000});
  const healed=await armor.getAttribute('aria-valuenow');
  report(healed==='50'&&await page.locator('.armor b').textContent()===healed,'word recovery');
  await page.keyboard.press('Escape');
  await page.reload();
  report(!errors.length,errors.join(', '));
  return {death:true,retry:true,recovery,heldKeyIgnored:true,uppercase:true,healed,performance,errors};
}
