// Run with playwright-cli run-code --filename tests/browser.js on the local game.
async page=>{
  const approach=async()=>{
    await page.locator('.field[data-mode="explore"]').waitFor({timeout:8000});
    await page.keyboard.down('Shift');await page.keyboard.down('w');
    try{await page.locator('.field[data-mode="battle"]').waitFor({timeout:8500});}
    finally{await page.keyboard.up('w');await page.keyboard.up('Shift');}
  };
  const errors=[],timeline=[],words=[],screens=[];
  const assert=(ok,why)=>{if(!ok)throw Error(why)};
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
  page.on('requestfailed',r=>errors.push(new URL(r.url()).pathname+' '+r.failure()?.errorText));
  const field=page.locator('.field');
  const state=()=>field.evaluate(f=>({
    ...f.dataset,hp:+f.querySelector('.armor b').textContent,
    station:f.querySelector('.station').textContent,
    boss:+f.querySelector('.crown-track').getAttribute('aria-valuenow'),
    phase:f.querySelector('.crown small').textContent,
    words:[...f.querySelectorAll('.bot:not([hidden]) .tag')].map(n=>n.textContent),
    key:f.querySelector('.next').hidden?'':f.querySelector('.key').textContent
  }));
  const screen=async name=>{const path='output/playwright/'+name+'.png';await page.screenshot({path});screens.push(path)};
  const board=async station=>{
    const mode=name=>page.locator('.field[data-mode="'+name+'"]').waitFor({timeout:5000});
    const move=async(key,near)=>{
      await page.keyboard.down(key);
      try{await page.locator('.waypoint.cart'+(near?'.near':':not(.near)')).waitFor({timeout:3500});}
      finally{await page.keyboard.up(key);}
    };
    await mode('cleared');
    await page.waitForTimeout(1100);
    await move('s',false);
    await page.keyboard.press('e');await page.keyboard.press('Space');
    await page.waitForTimeout(2100);
    assert((await state()).mode==='cleared','auto-board or distant E');
    assert(await page.locator('.cart:not(.near)').textContent().then(t=>t.includes('矿车 · ')),'no directions');
    assert(await page.locator('.waypoint:visible').count()===1,'stale waypoints');
    await screen('cart-guide-'+station);
    await move('w',true);
    await page.keyboard.press('Space');
    await page.waitForTimeout(1100);
    assert((await state()).mode==='cleared','standing near cart triggered boarding');
    await screen('cart-interact-'+station);
    await move('s',false);await move('w',true);
    await page.keyboard.press('e');await mode('return');
    await page.keyboard.press('Space');await mode('won');
    assert(await page.evaluate(()=>!document.pointerLockElement),'seated pointer');
  };
  const ready=()=>page.locator('.field[data-mode="battle"][data-open="true"]').waitFor({timeout:5000});
  const completed=async n=>page.waitForFunction(n=>+document.querySelector('.field').dataset.completed>n,n,{timeout:5000});
  const send=async word=>{
    await ready();
    const before=await state();
    await page.keyboard.type(word);
    await completed(+before.completed);
    const after=await state();
    assert(after.result==='critical','perfect completion '+word+' '+JSON.stringify(after));
    assert(new Set(after.words.map(w=>w[0])).size===after.words.length,'duplicate initials');
    words.push(word+'Crit.wav');
    return after;
  };
  await page.setViewportSize({width:1280,height:720});
  await page.reload();await field.waitFor();
  await field.evaluate(()=>{
    window.railTest={media:[],contacts:[],cinematics:0,actions:[],frames:[],last:0};
    const native=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      if(this instanceof HTMLVideoElement)return native.call(this);
      const id=new URL(this.src).pathname.split('/').pop();
      if(this.volume!==.32)throw Error('reading volume '+this.volume);
      railTest.media.push([id,'play']);
      for(const event of ['playing','ended','error'])this.addEventListener(event,()=>railTest.media.push([id,event]),{once:true});
      return native.call(this);
    };
    new MutationObserver(records=>{
      const f=document.querySelector('.field');
      for(const r of records){
        if(r.attributeName==='data-contact')railTest.contacts.push(f.dataset.contact);
        if(r.attributeName==='data-cinematic'&&r.oldValue!=='true'&&f.dataset.cinematic==='true')railTest.cinematics++;
        if(r.attributeName==='data-action')railTest.actions.push(f.dataset.action);
      }
    }).observe(document.querySelector('.field'),{attributes:true,attributeOldValue:true});
    function frame(t){
      if(railTest.last)railTest.frames.push(t-railTest.last);
      railTest.last=t;requestAnimationFrame(frame);
    }requestAnimationFrame(frame);
  });
  await screen('combat-opening-title');
  const volume=page.locator('[data-volume]');
  assert(await page.locator('.tools button:visible').count()===1&&await volume.isVisible(),'idle toolbar');
  assert(await page.locator('[data-listen]').count()===0,'preview control still exists');
  for(const value of ['false','true']){
    await volume.click();
    assert(await volume.getAttribute('aria-pressed')===value,'sound toggle');
  }
  assert(await page.evaluate(()=>!railTest.media.length),'unexpected speech before battle');
  await page.locator('[data-start]').click();
  await approach();await ready();
  await screen('combat-upgrade-idle');
  await page.keyboard.type('ab');
  let s=await state();
  assert(s.locked==='ability'&&s.typed==='2'&&s.executed==='1'&&s.queued==='0','partial group '+JSON.stringify(s));
  assert(s.key==='I','spatial cap must show only next letter');
  const parts=await page.locator('.picked .syllable').allTextContents();
  assert(parts.join('/')==='a/bi/li/ty','approved ability groups');
  await page.keyboard.press('p');
  s=await state();assert(s.locked==='ability'&&s.typed==='2'&&s.perfect==='false','target lock and error');
  await page.keyboard.type('ilityenergy');
  s=await state();assert(s.locked==='ability'&&s.typed==='7'&&s.open==='false'&&+s.queued>=2,'whole-word queue');
  await page.keyboard.press('Escape');const paused=await state();
  await page.waitForTimeout(420);await page.keyboard.press('e');
  s=await state();assert(s.mode==='paused'&&s.completed===paused.completed&&s.queued===paused.queued&&s.hp===paused.hp,'pause');
  await page.keyboard.press('Escape');await completed(0);
  s=await state();assert(s.result==='normal'&&!s.locked&&s.words.length===3,'normal word');words.push('ability.wav');
  await screen('combat-upgrade-first-word');
  await page.waitForFunction(()=>railTest.media.some(x=>x[0]==='ability.wav'&&x[1]==='ended'),null,{timeout:5000});
  // A fresh encounter gives a deterministic telegraph to verify physical parry.
  await page.reload();await page.locator('[data-start]').click();
  await approach();await ready();
  // Reinstall playback telemetry after reload, without reading audio content.
  await field.evaluate(()=>{
    window.railTest={media:[],contacts:[],cinematics:0,actions:[],frames:[],last:0};
    const native=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      const id=new URL(this.src).pathname.split('/').pop();
      if(this.volume!==.32)throw Error('reading volume '+this.volume);
      railTest.media.push([id,'play']);
      for(const event of ['playing','ended','error'])this.addEventListener(event,()=>railTest.media.push([id,event]),{once:true});
      return native.call(this);
    };
    new MutationObserver(records=>{
      const f=document.querySelector('.field');
      for(const r of records){
        if(r.attributeName==='data-contact')railTest.contacts.push(f.dataset.contact);
        if(r.attributeName==='data-cinematic'&&r.oldValue!=='true'&&f.dataset.cinematic==='true')railTest.cinematics++;
        if(r.attributeName==='data-action')railTest.actions.push(f.dataset.action);
      }
    }).observe(document.querySelector('.field'),{attributes:true,attributeOldValue:true});
    function frame(t){if(railTest.last)railTest.frames.push(t-railTest.last);railTest.last=t;requestAnimationFrame(frame)}requestAnimationFrame(frame);
  });
  words.length=0;
  // Observe the HUD transitions themselves. A GPU screenshot can outlast a
  // counter or the slow-motion shot and otherwise sample the following move.
  await field.evaluate(async f=>{
    railTest.heldQueue={samples:0,releasedEarly:false};
    // Check scheduling calls only; no sample stream or media capture.
    railTest.signals=[];
    railTest.loopStarts=[];
    railTest.ducks=0;
    // Resolve signal offsets from the metadata only. Scene loops persist past
    // victory, so only one-shots count towards the cleanup assertion.
    const data=await (await fetch('./score/actions.bank')).arrayBuffer();
    const table=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,new DataView(data).getUint32(0,true))));
    const fx=railTest.fx={sweeps:0,live:0,peak:0};
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.loop)railTest.loopStarts.push(this.loopStart);
      else{
        fx.sweeps++;
        for(const id of ['alarm','chime'])if(args[1]===table[id][0])railTest.signals.push(id);
        fx.peak=Math.max(fx.peak,++fx.live);
        this.addEventListener('ended',()=>fx.live--,{once:true});
      }
      return start.apply(this,args);
    };
    const target=AudioParam.prototype.setTargetAtTime;
    AudioParam.prototype.setTargetAtTime=function(value,t,ramp){
      if(value===.65&&ramp===.05)railTest.ducks++;
      return target.call(this,value,t,ramp);
    };
    new MutationObserver(()=>{
      if(f.dataset.contact==='parry'&&!railTest.firstParry)
        railTest.firstParry={hp:+f.querySelector('.armor b').textContent,action:f.dataset.action};
      if(f.dataset.cinematic==='true'&&f.dataset.locked){
        if(+f.dataset.queued>0)railTest.heldQueue.samples++;
        if(+f.dataset.executed>0)railTest.heldQueue.releasedEarly=true;
      }
    }).observe(f,{attributes:true,attributeFilter:['data-contact','data-cinematic','data-executed','data-queued']});
  });
  // Wait on the released swing, not a wall-clock delay from an imprecise
  // locator poll. Only the final 270 ms of the telegraph allow a parry.
  await page.waitForFunction(()=>document.querySelector('.prompt small').textContent==='格挡 · 铜甲守卫',
    null,{timeout:4000});
  await page.keyboard.type('protect');
  s=await state();assert(s.action==='招架'&&s.hp===100&&s.contact!=='parry','parry preparation');
  await screen('combat-upgrade-parry-preparation');
  await page.waitForFunction(()=>railTest.firstParry,null,{timeout:1000});
  const parry=await page.evaluate(()=>railTest.firstParry);
  assert(parry.hp===100&&parry.action==='招架反击','contact-time counter '+JSON.stringify(parry));
  await screen('combat-upgrade-parry-contact');
  await completed(0);words.push('protectCrit.wav');
  s=await state();
  const remaining=await page.locator('.meter i').evaluateAll(bars=>bars.map(i=>Math.round(parseFloat(i.style.width)*2.3)));
  assert(remaining.join(',')==='194,230,166'&&s.words[0]==='ability'&&s.words[2]!=='protect',
    'counter and follow-up targeted the wrong guards '+JSON.stringify({remaining,words:s.words}));
  let ordinaryWords=1,nextQueued=false;
  while(s.mode==='battle'&&s.words.length&&ordinaryWords<14){
    s=await send(s.words[0]);ordinaryWords++;
    if(s.cinematic==='true'&&s.words.length&&!nextQueued){
      const before=+s.completed,word=s.words[0];
      await page.keyboard.type(word);
      s=await state();
      assert(s.cinematic==='true'&&s.locked===word&&s.typed===String(word.length)&&s.executed==='0'&&+s.queued>0,'cinematic pretyping');
      await page.waitForTimeout(220);await screen('combat-upgrade-execution');
      await completed(before);words.push(word+'Crit.wav');ordinaryWords++;nextQueued=true;s=await state();
    }
  }
  await board('outpost');
  assert(ordinaryWords>=7&&ordinaryWords<=10&&nextQueued,'guard durability or execution queue '+ordinaryWords);
  await screen('combat-upgrade-cart');
  await page.keyboard.press('Space');
  await page.waitForTimeout(360);await screen('combat-upgrade-depart');
  await page.waitForTimeout(1470);await screen('combat-upgrade-transit');
  assert((await state()).mode==='depart','rail transfer interrupted');
  await approach();
  s=await state();assert(s.station==='赤焰熔炉'&&s.boss===1380&&s.hp===100,'boss arrival');
  await screen('combat-upgrade-forge');
  const phases=new Set();
  while(s.mode==='battle'&&s.words.length&&timeline.length<25){
    phases.add(s.phase);const previous=s.boss;
    s=await send(s.words[0]);assert(s.boss<previous,'missing boss damage');timeline.push(s.boss);
    if(s.boss&&!phases.has(s.phase)){
      await page.waitForTimeout(80);await screen('combat-upgrade-phase-'+phases.size);
    }
  }
  assert(s.boss===0&&phases.size===3&&timeline.length>=12,'boss phases or durability');
  await board('forge');
  // Wait for every serialized whole-word clip before the next reset stops speech.
  await page.waitForFunction(n=>railTest.media.filter(x=>x[1]==='ended').length===n,words.length,{timeout:25000});
  await page.waitForFunction(()=>!railTest.fx.live,null,{timeout:3000});
  const observed=await page.evaluate(()=>railTest);
  const clips=observed.media.filter(x=>x[1]==='ended').map(x=>x[0]);
  assert(JSON.stringify(clips)===JSON.stringify(words),'whole-word speech order '+JSON.stringify({clips,words}));
  assert(observed.media.length===words.length*3,'playback events '+JSON.stringify(observed.media));
  assert(observed.fx.sweeps>=words.length*2&&observed.fx.live===0,'combat layers '+JSON.stringify(observed.fx));
  assert(observed.contacts.includes('parry')&&observed.actions.includes('招架反击'),'missing visible counter');
  assert(observed.cinematics===4,'three guards and boss executions');
  assert(observed.heldQueue.samples>0&&!observed.heldQueue.releasedEarly,'cinematic queue '+JSON.stringify(observed.heldQueue));
  await page.keyboard.press('Space');
  await approach();
  s=await state();assert(s.station==='晶矿前哨'&&s.hp===100,'station loop');
  await page.keyboard.press('Escape');
  const signals=await page.evaluate(()=>railTest.signals);
  const loops=await page.evaluate(async()=>{
    const data=await (await fetch('./score/scenes.bank')).arrayBuffer();
    const table=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,new DataView(data).getUint32(0,true))));
    return railTest.loopStarts.map(start=>Object.keys(table).find(id=>table[id][0]===start));
  });
  // The observer was installed during the first fight. Both landings must
  // carry their destination ambience across reset without starting it twice.
  assert(loops.join(',')==='victory,cart,tunnel,furnace,forge,regent,victory,cart,tunnel,mill,outpost,skirmish','loop sequence '+loops);
  assert(signals.join(',')==='chime,chime,chime,alarm,alarm,alarm,alarm,alarm,chime,chime,chime,alarm','horn sequence '+signals);
  assert(observed.ducks===words.length,'ambience ducking count '+observed.ducks);
  assert(!errors.length,errors.join('\n'));
  const sorted=observed.frames.slice(20).sort((a,b)=>a-b),round=x=>Math.round(x*100)/100;
  const performance={frames:sorted.length,medianMs:round(sorted[Math.floor(sorted.length*.5)]),p95Ms:round(sorted[Math.floor(sorted.length*.95)]),meanMs:round(sorted.reduce((a,b)=>a+b,0)/sorted.length)};
  return {ordinaryWords,bossWords:timeline.length,timeline,phases:[...phases],parry,remaining,clips,signals,loops,ducks:observed.ducks,fx:observed.fx,cinematics:observed.cinematics,heldQueue:observed.heldQueue,performance,screens,errors,station:s.station};
}
