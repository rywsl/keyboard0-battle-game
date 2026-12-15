// Run against the shipped page in a fresh Edge process, starting on about:blank.
async page=>{
  const home='http://127.0.0.1:5187/';
  const check=(value,message)=>{if(!value)throw Error(message)};
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    const log=window.coverTest={},now=()=>Math.round(performance.now());
    const native=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      if(type==='webgl2'&&this.closest('.field')&&!log.gl){
        log.gl=now();
        const img=document.querySelector('.poster img');
        log.poster=img?.currentSrc?new URL(img.currentSrc).pathname:null;
      }
      return native.call(this,type,...args);
    };
    new MutationObserver(()=>{
      const field=document.querySelector('.field');
      if(!field)return;
      if(field.querySelector('.poster video.playing'))log.video??=now();
      if(field.classList.contains('live')&&!log.scene){
        log.scene=now();
        const img=field.querySelector('.poster img');
        if(img?.naturalWidth)log.poster=new URL(img.currentSrc).pathname;
      }
      if(!field.querySelector('.poster')&&!log.gone)log.gone=now();
    }).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  });
  const result=async name=>{
    await page.waitForFunction(()=>window.coverTest?.gone);
    const log=await page.evaluate(()=>({
      ...coverTest,paint:Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime),
      requests:performance.getEntriesByType('resource').filter(e=>e.name.includes('/opening/')&&e.name.endsWith('.webp')).length
    }));
    check(log.poster==='/opening/'+name+'.webp'&&log.requests===1,'wrong or late backdrop '+JSON.stringify(log));
    check(log.video<=log.scene,'no reel during warm-up '+JSON.stringify(log));
    check(log.gl<log.scene&&log.scene<=log.gone,'removed before the scene was ready '+JSON.stringify(log));
    return log;
  };
  const loads=[];
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.setViewportSize({width:1280,height:720});
  for(let i=0;i<3;i++){
    await page.goto(home);
    loads.push(await result('desktop'));
  }
  // Neither a blocked movie nor an unresolved image can hold the start.
  const delayed=async(width,height,name,early)=>{
    await page.setViewportSize({width,height});
    let release;
    const gate=new Promise(resolve=>release=resolve);
    const blocked=early?/\/(sky\.webp|opening\/.*\.(mp4|webp))$/:/\/(sky\.webp|opening\/.*\.mp4)$/;
    const held=[],pending=[];
    await page.route(blocked,route=>{
      held.push(route.request().url());
      const task=gate.then(()=>route.continue());
      pending.push(task);
      return task;
    });
    try{
      await page.goto(home,{waitUntil:'domcontentloaded'});
      await page.waitForSelector('.field[data-mode=idle]');
      const field=page.locator('.field');
      const boxes=()=>page.evaluate(()=>['.mast','[data-start]'].map(s=>document.querySelector(s).getBoundingClientRect().toJSON()));
      const before=await boxes();
      if(early){
        await page.locator('[data-start]').click();
        await page.waitForFunction(()=>document.pointerLockElement===document.querySelector('.field'),null,{timeout:2000});
        await page.keyboard.press('Space');
        await page.keyboard.type('ability');
      }
      const button=page.locator('[data-start]');
      const plate=()=>button.evaluate(b=>({
        face:getComputedStyle(b,'::before').clipPath,rim:getComputedStyle(b,'::after').clipPath,
        fold:Number(getComputedStyle(b).getPropertyValue('--fold')),
        width:b.getBoundingClientRect().width
      }));
      if(!early){
        const a=await plate();
        check(a.face.startsWith('polygon')&&a.rim.startsWith('polygon')&&a.fold===0,'missing console '+JSON.stringify(a));
        await button.hover();
        await page.waitForTimeout(360);
        const b=await plate();
        check(b.fold===1&&a.width===b.width&&a.face!==b.face,'tips did not retract '+JSON.stringify(b));
        await page.screenshot({path:'output/playwright/cover-'+name+'-hover.png'});
      }
      await page.waitForFunction(()=>window.coverTest?.gone,null,{timeout:5000});
      const log=await page.evaluate(()=>coverTest);
      check(!log.video&&log.gl<log.scene&&log.scene<=log.gone,'late media won race '+JSON.stringify(log));
      check(held.some(s=>s.endsWith('/sky.webp'))&&held.some(s=>s.endsWith('.mp4')),'media not held');
      if(early)check(held.some(s=>s.endsWith('/opening/'+name+'.webp')),'poster not held');
      await page.screenshot({path:'output/playwright/cover-'+name+'-preview.png'});
      if(early){
        await page.locator('.field[data-mode="explore"]').waitFor({timeout:5000});
        check(await field.evaluate(f=>f===document.pointerLockElement),'lock lost on handoff');
        check(await field.evaluate(f=>f.dataset.typed==='0'&&f.querySelector('.armor b').textContent==='100'),
          'early typing or enemy timers leaked into combat');
      }else{
        check(JSON.stringify(before)===JSON.stringify(await boxes()),'title or button shifted');
        check((await plate()).fold===1,'hover lost on handoff');
        await page.screenshot({path:'output/playwright/cover-'+name+'-hover-live.png'});
        await page.mouse.move(0,0);await page.waitForTimeout(360);
        await page.screenshot({path:'output/playwright/cover-'+name+'-live.png'});
      }
      release();
      await page.waitForFunction(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('/sky.webp')&&e.decodedBodySize));
      await page.waitForTimeout(250);
      check(await field.evaluate(f=>f.classList.contains('live')&&!f.querySelector('.poster')),'late cover returned');
      return log;
    }finally{release();await Promise.all(pending);await page.unroute(blocked)}
  };
  const desktop=await delayed(1280,720,'desktop',false);
  const compact=await delayed(1024,768,'compact',true);
  check(!errors.length,errors.join('; '));
  return {loads,desktop,compact,errors};
}
