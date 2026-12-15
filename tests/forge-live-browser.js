// Production page, real keys, no station skip or access to the simulation.
async page=>{
  const errors=[],shots=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  const check=(v,why)=>{if(!v)throw Error(why)};
  const mode=name=>page.locator('.field[data-mode="'+name+'"]').waitFor({timeout:13000});
  const locked=expected=>page.waitForFunction(expected=>
    (document.pointerLockElement===document.querySelector('.field'))===expected,expected,{timeout:2000});
  const near=name=>page.locator('.waypoint.'+name+'.near').waitFor({timeout:4800});
  const travel=async(key,fn)=>{
    await page.keyboard.down(key);
    try{await fn();}finally{await page.keyboard.up(key);}
  };
  const distance=n=>page.waitForFunction(n=>{
    const line=document.querySelector('.waypoint.line');
    return !line.hidden&&parseInt(line.textContent.split('·')[1])<=n;
  },n,{timeout:6200});
  const shot=async name=>{
    await page.waitForTimeout(300);
    await page.screenshot({path:'output/playwright/live-'+name+'.png'});
    shots.push(name);
  };
  await page.setViewportSize({width:1280,height:720});
  await page.goto('http://127.0.0.1:5187/');
  await page.locator('[data-start]').click();await mode('explore');
  await travel('Shift',()=>travel('w',()=>mode('battle')));
  await page.mouse.move(510,310);
  const field=page.locator('.field');
  for(let i=0;i<13;i++){
    await page.waitForFunction(()=>{
      const f=document.querySelector('.field');
      return f.dataset.open==='true'||f.dataset.mode!=='battle';
    },null,{timeout:4500});
    if(await field.getAttribute('data-mode')!=='battle')break;
    const word=await page.locator('.bot:not([hidden]) .tag').first().textContent();
    await page.keyboard.type(word);
    await page.waitForFunction(i=>+document.querySelector('.field').dataset.completed>i,i,{timeout:4600});
  }
  await mode('cleared');await locked(true);
  await page.waitForTimeout(1150);
  await shot('clear');
  await travel('s',()=>page.waitForFunction(()=>/· (?:[89]|1\d) m/.test(document.querySelector('.cart').textContent),null,{timeout:2300}));
  await page.mouse.move(930,310);
  await page.locator('.cart.offscreen').waitFor({timeout:2000});
  await shot('bearing');
  await page.mouse.move(510,310);
  await page.locator('.cart:not(.offscreen)').waitFor({timeout:2000});
  await page.keyboard.press('Escape');await mode('paused');await locked(false);
  await page.mouse.click(510,310);await mode('cleared');await locked(true);
  await travel('w',()=>near('cart'));
  await shot('board');
  await page.keyboard.press('e');await mode('return');await mode('won');
  await locked(false);
  await page.keyboard.press('Space');await locked(true);await mode('explore');
  check(await page.locator('.station').textContent()==='赤焰熔炉','station');
  check(!await page.locator('.navigation :is(.cell,.scan,.lift):visible').count(),'outpost markers');
  const findLine=async()=>{
    await travel('w',()=>distance(23));
    await travel('d',()=>near('zip'));
  };
  await findLine();
  await shot('zip');
  await page.keyboard.press('e');await near('down');await shot('balcony');
  await travel('w',()=>near('dive'));
  await shot('edge');
  await page.waitForTimeout(2350);
  check(await field.getAttribute('data-mode')==='explore','automatic battle');
  await travel('s',()=>near('down'));
  await page.keyboard.press('e');await near('zip');
  await travel('a',()=>page.waitForTimeout(1640));
  await travel('w',()=>distance(11));
  await travel('a',()=>near('turret'));
  await shot('turret');
  await page.keyboard.press('e');
  await page.getByRole('progressbar',{name:'震荡炮台'}).waitFor({timeout:1500});
  await mode('alert');await mode('battle');
  await shot('stun');
  check((await page.locator('.crown small').textContent()).includes('眩晕'),'stun');
  const hp=async()=>+(await page.locator('.crown-track').getAttribute('aria-valuenow'));
  check(await hp()===1380,'mixed opener');
  await page.keyboard.type('victory');
  await page.waitForFunction(()=>document.querySelector('.field').dataset.completed==='1',null,{timeout:2200});
  check(await hp()===1298,'damage during stun');
  await page.locator('.crown small').getByText('熔岩裂地斩').waitFor({timeout:5000});
  const afterWord=await hp();
  // Retry through the ordinary damage/defeat path. The old stun and
  // the spent turret must not affect a balcony attack in the next life.
  await mode('dead');await locked(false);
  await page.locator('[data-start]').click();await mode('explore');await locked(true);
  await findLine();
  await page.keyboard.press('e');await near('down');
  await travel('w',()=>near('dive'));
  await page.keyboard.press('e');await mode('alert');
  await page.waitForTimeout(402);await shot('plunge');
  await page.waitForFunction(()=>document.querySelector('.damage').textContent==='−230'&&
    document.querySelector('.field').dataset.mode==='alert',null,{timeout:1500});
  await page.keyboard.type('vic');
  await shot('core');
  await mode('battle');
  check(await field.getAttribute('data-typed')==='0','early typing consumed');
  check(await hp()===1150,'wrong dive HP '+await hp());
  check(!((await page.locator('.crown small').textContent()).includes('眩晕')),'stun leaked across attempts');
  check(await field.getAttribute('data-completed')==='0','opener completed a word');
  await shot('dive-hit');
  await page.keyboard.press('Escape');
  check(!errors.length,errors.join('; '));
  return {shots,afterWord,afterDive:await hp(),errors};
}
