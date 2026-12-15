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
  await page.reload();
  await page.locator('[data-start]').click();
  await approach();
  report(await page.locator('.station').textContent()==='晶矿前哨','wrong starting station');
  const tags=page.locator('.bot:not([hidden]) .tag');
  for(let n=0;n<14&&await tags.count();n++){
    await page.locator('.field[data-open="true"]').waitFor({timeout:4000});
    await page.keyboard.type(await tags.first().textContent());
    await page.waitForFunction(n=>+document.querySelector('.field').dataset.completed>n,n,{timeout:4000});
  }
  await page.locator('.field[data-mode="won"]').waitFor({timeout:5000});
  await page.keyboard.press('Space');
  await approach();
  await page.locator('.field[data-mode="dead"]').waitFor({timeout:27000});
  report(await page.locator('.armor b').textContent()==='0','HP did not reach zero');
  report(await page.locator('.next').isHidden(),'key remained after death');
  await page.keyboard.press('v');
  report(await page.locator('.field').getAttribute('data-mode')==='dead','input restarted dead state');
  await page.locator('[data-start]').click();
  report(await page.locator('.station').textContent()==='赤焰熔炉','retry changed stations');
  report(await page.locator('.armor b').textContent()==='100','retry HP');
  report(await page.locator('.crown b').textContent()==='1380 / 1380','retry boss HP');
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
  return {death:true,retry:true,heldKeyIgnored:true,uppercase:true,healed,performance,errors};
}
