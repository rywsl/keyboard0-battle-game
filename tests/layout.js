// Use playwright-cli run-code --filename tests/layout.js.
async page=>{
  const approach=async()=>{
    await page.locator('.field[data-mode="explore"]').waitFor({timeout:8000});
    await page.keyboard.down('Shift');await page.keyboard.down('w');
    try{await page.locator('.field[data-mode="battle"]').waitFor({timeout:8500});}
    finally{await page.keyboard.up('w');await page.keyboard.up('Shift');}
  };
  const errors=[],violations=[];
  page.on('pageerror',e=>errors.push(e.message));
  const screen=async name=>page.screenshot({path:'output/playwright/'+name+'.png'});
  const collision=async label=>{
    const hits=await page.locator('main').evaluate(root=>{
      const names=['.mast','.stage','.armor','.prompt button:not([hidden])','.tools button:not([hidden])','.tag','.label:not(:empty)','.crown:not([hidden])','.key:not([hidden])','.action','.prompt strong','.prompt small'];
      // The title pre-lays out the hidden HUD to warm its fonts. Its boxes
      // have size but cannot overlap visible labels or receive pointer input.
      const list=[...root.querySelectorAll(names.join())]
        .filter(el=>getComputedStyle(el).visibility==='visible')
        .map(el=>({el,r:el.getBoundingClientRect(),n:el.className+' '+el.textContent.slice(0,16)}))
        .filter(a=>a.r.width&&a.r.height);
      const hits=[];
      for(const [i,a] of list.entries()){
        if(a.r.right>innerWidth+.5||a.r.bottom>innerHeight+.5||a.r.left<-.5||a.r.top<-.5)hits.push('clipped '+a.n);
        for(const b of list.slice(i+1)){
          if(a.el.contains(b.el)||b.el.contains(a.el))continue;
          if(Math.min(a.r.right,b.r.right)-Math.max(a.r.left,b.r.left)>1&&Math.min(a.r.bottom,b.r.bottom)-Math.max(a.r.top,b.r.top)>1)hits.push([a.n,b.n]);
        }
      }
      return {hits,overflow:document.body.scrollWidth>innerWidth};
    });
    if(hits.hits.length||hits.overflow)violations.push([label,hits]);
  };
  const playOutpost=async (stopAtExecution=false)=>{
    await page.reload();
    await page.locator('[data-start]').click();
    await approach();
    const tags=page.locator('.bot:not([hidden]) .tag');
    for(let i=0;i<14&&await tags.count();i++){
      await page.locator('.field[data-open="true"]').waitFor({timeout:4000});
      const before=await page.locator('.field').getAttribute('data-completed');
      await page.keyboard.type(await tags.first().textContent());
      await page.waitForFunction(n=>+document.querySelector('.field').dataset.completed>n,+before,{timeout:4000});
      // A riposte may hit another guard, so the third word need not kill.
      if(stopAtExecution&&await page.locator('.field').getAttribute('data-cinematic')==='true')break;
    }
  };
  const sizes=[[1366,768],[1024,700],[736,540],[571,415],[320,500],[390,820],[667,375],[1920,1080]];
  for(const [w,h] of sizes){
    await page.setViewportSize({width:w,height:h});
    await page.reload();
    await page.waitForTimeout(300);
    await collision(w+' idle');
    if(w===1366||w===320)await screen('verify-idle-'+w);
    await page.locator('[data-start]').click();
    await approach();
    await collision(w+' landed');
    await page.keyboard.press('e');
    await page.waitForTimeout(700);
    await collision(w+' energy');
    await page.keyboard.press('Escape');
    await collision(w+' paused');
    if([1366,320,667].includes(w)){
      await playOutpost(true);
      await page.locator('.field[data-cinematic="true"]').waitFor({timeout:1000});
      const next=await page.locator('.bot:not([hidden]) .tag').first().textContent();
      await page.keyboard.press(next[0]);await page.waitForTimeout(220);
      await collision(w+' execution with next word');
      await screen('verify-execution-'+w);
    }
  }
  // Reach the boss once by rail, then check the same lock at every size.
  await playOutpost();
  await page.locator('.field[data-mode="cleared"]').waitFor({timeout:5000});
  await page.keyboard.down('w');
  try{await page.locator('.waypoint.cart.near').waitFor({timeout:3500});}
  finally{await page.keyboard.up('w');}
  await page.keyboard.press('e');
  await page.locator('.field[data-mode="won"]').waitFor({timeout:5000});
  await page.keyboard.press('Space');
  await approach();
  await page.keyboard.press('v');
  await page.locator('.boss.picked').waitFor({timeout:1000});
  for(const [w,h] of sizes){
    await page.setViewportSize({width:w,height:h});
    await page.waitForTimeout(180);
    await collision(w+' boss');
    if(w===1366||w===320)await screen('verify-boss-'+w);
  }
  if(errors.length||violations.length)throw Error(JSON.stringify({errors,violations}));
  return {errors,violations};
}
