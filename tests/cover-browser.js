// Run against the shipped page in a fresh Edge process, starting on about:blank.
async page=>{
  const home='http://127.0.0.1:5187/';
  const check=(value,message)=>{if(!value)throw Error(message)};
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    const log=window.coverTest={},now=()=>Math.round(performance.now());
    document.addEventListener('playing',e=>{
      if(e.target instanceof HTMLVideoElement)log.video??=now();
    },true);
    const native=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      if(type==='webgl2'&&this.closest('.field')&&!log.gl){
        log.gl=now();
        log.clip=document.querySelector('.poster video')?.matches('.playing');
        const img=document.querySelector('.poster img');
        log.poster=img?.naturalWidth?new URL(img.currentSrc).pathname:null;
      }
      return native.call(this,type,...args);
    };
    new MutationObserver(()=>{
      const field=document.querySelector('.field');
      if(!field)return;
      if(field.classList.contains('live')&&!log.scene)log.scene=now();
      if(!field.querySelector('.poster')&&!log.gone)log.gone=now();
    }).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  });
  const result=async name=>{
    await page.waitForFunction(()=>window.coverTest?.gone);
    const log=await page.evaluate(()=>({
      ...coverTest,paint:Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime),
      requests:performance.getEntriesByType('resource').filter(e=>e.name.endsWith('.webp')).length
    }));
    check(log.poster==='/opening/'+name+'.webp'&&log.requests===1,'wrong or late backdrop '+JSON.stringify(log));
    check(log.clip&&log.video<=log.gl,'no reel during warm-up '+JSON.stringify(log));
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
  // Hold the texture past the title paint. It is the first rendered sky, not
  // a timeout, that should retire the still and release a queued start.
  const delayed=async(width,height,name,early)=>{
    await page.setViewportSize({width,height});
    let release;
    const gate=new Promise(resolve=>release=resolve);
    const sky='**/sky.png';
    await page.route(sky,async route=>{await gate;await route.continue()});
    try{
      await page.goto(home,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.coverTest?.gl);
      const field=page.locator('.field');
      const boxes=()=>page.evaluate(()=>['.mast','[data-start]'].map(s=>document.querySelector(s).getBoundingClientRect().toJSON()));
      const before=await boxes();
      if(early){
        await page.locator('[data-start]').click();
        await page.waitForFunction(()=>document.pointerLockElement===document.querySelector('.field'),null,{timeout:2000});
        await page.keyboard.press('Space');
        await page.keyboard.type('ability');
      }
      await page.waitForTimeout(450);
      const covered=await field.evaluate(f=>{
        const img=f.querySelector('.poster img');
        return f.dataset.mode==='idle'&&img?.naturalWidth&&getComputedStyle(img.parentElement).opacity==='1'
          &&img.clientWidth===innerWidth&&img.clientHeight===innerHeight;
      });
      check(covered,'exposed a blank canvas or started without a sky');
      await page.screenshot({path:'output/playwright/cover-'+name+'-still.png'});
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
      release();
      const log=await result(name);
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
      return log;
    }finally{release();await page.unroute(sky)}
  };
  const desktop=await delayed(1280,720,'desktop',false);
  const compact=await delayed(1024,768,'compact',true);
  check(!errors.length,errors.join('; '));
  return {loads,desktop,compact,errors};
}
