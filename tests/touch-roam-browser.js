// playwright-cli run-code --filename tests/touch-roam-browser.js
async page=>{
  const context=await page.context().browser().newContext({
    viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2
  });
  const tab=await context.newPage(),errors=[];
  tab.on('pageerror',e=>errors.push(e.message));
  const cdp=await context.newCDPSession(tab);
  const send=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const check=(ok,why)=>{if(!ok)throw Error(why);};
  const shot=name=>tab.screenshot({path:'output/playwright/touch-'+name+'.png',scale:'css'});
  const line=()=>tab.locator('.line').evaluate(el=>[el.style.transform,el.textContent]);
  const pad=(x,y)=>(dx=0,dy=0)=>({x:x+60*dx,y:y+60*dy,id:1});
  try{
    await tab.goto('http://127.0.0.1:5187/');
    await tab.waitForSelector('.field.live');
    await shot('title');
    await tab.tap('[data-start]');
    await tab.waitForSelector('.touch[data-mode=explore]',{timeout:8000});
    check(!await tab.isVisible('.stick'),'pad should wait for a drag');
    check(!await tab.evaluate(()=>!!document.pointerLockElement),'touch acquired mouse');
    check(!await tab.isVisible('.keys'),'desktop key hint');
    await shot('yard');
    let p=pad(135,580);
    await send('touchStart',p());
    await send('touchMove',p(0,-1));
    const box=await tab.locator('.stick').boundingBox();
    check(Math.abs(box.x+box.width/2-135)<1&&Math.abs(box.y+box.height/2-580)<1,'pad did not follow contact');
    await shot('pad');
    const look={x:70,y:330,id:2};
    await send('touchStart',p(0,-1),look);
    await send('touchMove',p(0,-1),{...look,x:125});
    await tab.waitForTimeout(250);
    check(await tab.isVisible('.stick.boost'),'stick lost second finger');
    const turned=await line();
    check(!turned[0].includes('(195px,')&&!turned[1].includes('40 m'),'two fingers '+turned);
    await send('touchCancel');
    await tab.waitForTimeout(80);
    check(!await tab.isVisible('.stick.held'),'cancel stuck');
    const stopped=await line();
    await tab.waitForTimeout(420);
    check(stopped[1]===(await line())[1],'motion after cancel');
    await tab.tap('[data-pause]');
    await tab.waitForSelector('[data-mode=paused]');
    check(!await tab.isVisible('.stick'),'stick in pause');
    await tab.touchscreen.tap(170,330);
    await tab.waitForSelector('[data-mode=explore]');
    // Start on the centre line again. Move at an angle to the left terminal.
    await tab.reload();
    await tab.tap('[data-start]');
    await tab.waitForSelector('.touch[data-mode=explore]');
    p=pad(95,710);
    await send('touchStart',p());
    await send('touchMove',p(-.84,-.63));
    await tab.waitForSelector('.waypoint.near',{timeout:4000});
    await send('touchEnd');
    await tab.waitForTimeout(250);
    check((await tab.textContent('.waypoint.near'))==='晶矿充能','wrong device');
    check(!(await tab.textContent('.waypoint.near')).includes('E'),'E hint');
    await shot('device');
    await tab.tap('.waypoint.near');
    await tab.waitForSelector('.waypoint [role=progressbar]');
    await tab.waitForTimeout(300);
    await shot('charging');
    await send('touchStart',p());
    await send('touchMove',p(-.5,-.3));
    await tab.waitForSelector('.waypoint.near span:not([hidden]):not([role])',{timeout:900});
    await send('touchEnd');
    check((await tab.textContent('.notice'))==='操作中断','missed interruption');
    await tab.setViewportSize({width:844,height:390});
    await tab.waitForTimeout(900);
    await shot('land-device');
    await tab.tap('.waypoint.near');
    await tab.waitForFunction(()=>document.querySelector('.shield').textContent.includes('25'),null,{timeout:3000});
    check(!await tab.isVisible('.waypoint.near'),'repeated device');
    await shot('shield');
    check(!errors.length,errors.join('; '));
    return {turned,stopped,interrupted:true,shield:25,errors};
  }finally{await context.close();}
}
