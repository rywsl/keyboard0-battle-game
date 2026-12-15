// Run on the built home page, without using the render fixture.
async page=>{
  const errors=[],check=(ok,msg)=>{if(!ok)throw Error(msg)};
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text())});
  await page.setViewportSize({width:1280,height:720});
  const home=new URL('/',page.url()).href;
  const mode=name=>page.locator('.field[data-mode="'+name+'"]').waitFor({timeout:4000});
  const hidden=async selector=>page.locator(selector).first().isHidden();
  const title=async()=>{
    await page.goto(home);
    await mode('idle');
    await page.waitForFunction(()=>document.querySelector('.field').dataset.open==='false');
    check(await hidden('.armor')&&await hidden('.tag'),'premature HUD');
    check(await page.locator('.mast h1').textContent()==='晶矿轨线','missing title');
    check(await page.locator('.prompt button').count()===1&&
      await page.getByRole('button',{name:'开始游戏'}).isVisible(),'expected only the start action');
    check(await page.locator('[data-boss]').count()===0,'boss shortcut still present');
    await page.keyboard.press('a');await mode('idle');
  };
  const checkOutpost=async()=>{
    check(await page.locator('.station').textContent()==='晶矿前哨'&&
      await page.locator('.bot:visible').count()===0&&await hidden('.crown'),'skipped first station');
  };
  const start=async input=>{
    await title();
    if(input==='click')await page.screenshot({path:'output/playwright/opening-title.png'});
    await page.evaluate(()=>{
      const f=document.querySelector('.field');
      const sample=window.sample={frames:[],leaks:0};
      let last;
      new MutationObserver(()=>{
        if(f.dataset.mode==='intro'&&!sample.start){
          last=sample.start=performance.now();
          requestAnimationFrame(frame);
        }
      }).observe(f,{attributes:true,attributeFilter:['data-mode']});
      function frame(){
        const now=performance.now();
        sample.frames.push(now-last);last=now;
        if(f.dataset.mode==='explore'){sample.elapsed=now-sample.start;return;}
        if(f.dataset.open!=='false'||f.dataset.typed!=='0'||f.dataset.locked||
          f.querySelector('.armor b').textContent!=='100'||
          f.querySelector('.tag').getClientRects().length)sample.leaks++;
        requestAnimationFrame(frame);
      }
    });
    if(input==='click')await page.locator('[data-start]').click();
    else await page.keyboard.press(input);
    await mode('intro');
    await page.keyboard.type('ability');
    await page.keyboard.press('Escape');
    await mode('intro');
    await mode('explore');
    const summary=await page.evaluate(()=>{
      const f=document.querySelector('.field');
      const frames=sample.frames.sort((a,b)=>a-b);
      return {elapsed:Math.round(sample.elapsed),frames:frames.length,leaks:sample.leaks,
        p95:Math.round(frames[Math.floor(frames.length*.95)]),max:Math.round(frames.at(-1)),
        station:f.querySelector('.station').textContent,words:f.querySelectorAll('.bot').length,
        hp:f.querySelector('.armor b').textContent,typed:f.dataset.typed,open:f.dataset.open};
    });
    check(summary.elapsed>=1470&&summary.elapsed<1900&&summary.leaks===0,'intro '+JSON.stringify(summary));
    check(summary.hp==='100'&&summary.typed==='0'&&summary.open==='false','landing');
    await checkOutpost();
    check(await hidden('.mast')&&!await hidden('.armor')&&await hidden('.tag')&&!await hidden('.keys'),'HUD handoff');
    if(input==='click')await page.screenshot({path:'output/playwright/opening-outpost.png'});
    await page.keyboard.press('Space');
    await page.keyboard.press('a');
    check(await page.locator('.field').getAttribute('data-typed')==='0','movement became word input');
    return summary;
  };
  const click=await start('click'),space=await start('Space');
  try{
    await page.emulateMedia({reducedMotion:'reduce'});
    await title();
    await page.keyboard.press('Enter');
    check(await page.locator('.field').getAttribute('data-mode')==='explore','reduced motion');
    await checkOutpost();
  }finally{
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.goto(home);
  }
  check(!errors.length,errors.join('\n'));
  return {click,space,reduced:true,errors};
}
