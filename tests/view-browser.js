// Real Pointer Lock in an isolated desktop browser. No access to game state.
async page=>{
  const tab=await page.context().newPage(),errors=[];
  tab.on('pageerror',e=>errors.push(e.message));
  const wait=mode=>tab.locator('.field[data-mode="'+mode+'"]').waitFor({timeout:8000});
  const lock=state=>tab.waitForFunction(state=>
    (document.pointerLockElement===document.querySelector('.field'))===state,state,{timeout:2000});
  const line=()=>tab.locator('.line').evaluate(el=>el.hidden?null:el.style.transform);
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  try{
    await tab.setViewportSize({width:1280,height:720});
    await tab.goto('http://127.0.0.1:5187/');
    await tab.locator('[data-start]').click();
    await lock(true);await wait('intro');
    await tab.mouse.move(600,350);
    await wait('explore');
    const front=await line();
    check(front?.includes('(640px,'),'input leaked through the flight: '+front);
    await tab.mouse.move(688,379);await tab.waitForTimeout(180);
    const turned=await line();
    check(turned&&turned!==front,'no relative motion '+turned);
    await tab.mouse.move(600,350);await tab.waitForTimeout(300);
    check((await line())?.includes('(640px,'),'camera not reversible');
    await tab.keyboard.press('Escape');await wait('paused');await lock(false);
    await tab.mouse.click(620,300);await wait('explore');await lock(true);
    // Simulate browser-initiated loss without sending an Escape keydown.
    await tab.evaluate(()=>document.exitPointerLock());
    await wait('paused');await lock(false);
    await tab.mouse.click(570,370);await wait('explore');await lock(true);
    await tab.keyboard.down('Shift');await tab.keyboard.down('w');
    await wait('alert');await tab.keyboard.up('w');await tab.keyboard.up('Shift');
    await tab.mouse.move(45,40);
    await wait('battle');await lock(true);
    await tab.keyboard.type('a');
    check(await tab.locator('.field').getAttribute('data-typed')==='1','typing after look');
    await tab.keyboard.press('Escape');await wait('paused');await lock(false);
    await tab.mouse.click(550,370);await wait('battle');await lock(true);
    check(!errors.length,errors.join('; '));
    return {front,turned,escape:true,nativeLoss:true,combat:true};
  }finally{await tab.close();}
}
