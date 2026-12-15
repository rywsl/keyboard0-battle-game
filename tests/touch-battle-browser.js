// A complete run using only native touch contacts and the public HUD.
async page=>{
  const home='http://127.0.0.1:5187/';
  const ctx=await page.context().browser().newContext({
    viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true
  });
  const tab=await ctx.newPage(),cdp=await ctx.newCDPSession(tab),errors=[],trace=[];
  tab.on('pageerror',e=>errors.push(e.message));
  const send=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const check=(ok,msg)=>{if(!ok)throw Error(msg+' '+JSON.stringify({trace,errors}));};
  const wait=mode=>tab.waitForSelector('.touch[data-mode="'+mode+'"]',{timeout:10000});
  const shot=name=>tab.screenshot({path:'output/playwright/touch-'+name+'.png',scale:'css'});
  const state=()=>tab.evaluate(()=>{
    const f=document.querySelector('.field');
    const center=el=>{
      const {x,y,width,height}=el.getBoundingClientRect();
      return [x+width/2,y+height/2];
    };
    const key=f.querySelector('.next');
    const tags=[...f.querySelectorAll('.bot:not([hidden]) .tag')];
    return {...f.dataset,hp:f.querySelector('.armor b').textContent,
      tags:tags.map(el=>[el.textContent,...center(el)]),
      key:key.hidden?null:center(key)};
  });
  const press=(x,y)=>tab.touchscreen.tap(x,y);
  const forward=async selector=>{
    const {height}=tab.viewportSize();
    await send('touchStart',{x:100,y:height*.7});
    await send('touchMove',{x:100,y:height*.7-80});
    try{await tab.waitForSelector(selector,{timeout:8500});}
    finally{await send('touchEnd');}
  };
  const approach=async()=>{
    await wait('explore');
    await forward('[data-mode=alert]');
    await wait('battle');
    check(!await tab.isVisible('.stick'),'stuck pad');
  };
  const fight=async station=>{
    const start=Date.now();
    let taps=0;
    while(Date.now()-start<46000){
      const s=await state();
      if(s.mode==='cleared'){
        trace.push({station,taps,words:s.completed,hp:s.hp});return;
      }
      check(s.mode==='battle'&&s.perfect==='true','unexpected state '+JSON.stringify(s));
      if(s.open!=='true'){await tab.waitForTimeout(40);continue;}
      if(s.key){
        const [x,y]=s.key,{width,height}=tab.viewportSize();
        check(x>=23&&x<=width-23&&y>=23&&y<=height-23,'key outside '+JSON.stringify(s));
        await press(x,y);
      }else await press(24,tab.viewportSize().height*.7);
      taps++;
    }
    throw Error('battle timeout '+JSON.stringify(await state()));
  };
  const board=async station=>{
    await wait('cleared');
    await tab.waitForTimeout(1100);
    if(!await tab.isVisible('.cart.near'))await forward('.cart.near');
    await tab.waitForTimeout(300);
    await shot('cart-'+station);
    check((await tab.textContent('.cart.near'))==='上车','cart prompt');
    await tab.tap('.cart.near',{timeout:3000});
    await wait('return');await wait('won');
    check((await tab.textContent('[data-start]'))==='发车','space hint');
    await shot('travel-'+station);
    await tab.tap('[data-start]');await wait('depart');
  };
  try{
    await tab.goto(home);
    await tab.tap('[data-start]');await approach();
    await shot('guards');
    await send('touchStart',{x:70,y:740});
    await send('touchMove',{x:120,y:680});await send('touchEnd');
    await tab.tap('[data-volume]');
    check(!(await state()).locked,'swipe or sound targeted a guard');
    // The rightmost heavy is further away than the copper guard.
    const [word,x,y]=(await state()).tags[2];
    await press(x,y+120);
    const heavy=await state();
    check(heavy.locked===word&&heavy.typed==='1','body tap '+JSON.stringify(heavy));
    trace.push('body:'+word);
    await press(20,630);
    check((await state()).typed==='1','blank advanced a locked word');
    await shot('locked');
    for(let i=1;i<word.length;i++){
      const s=await state();
      check(s.key&&+s.typed===i,'letter consumed twice '+JSON.stringify(s));
      await press(...s.key);
    }
    await tab.waitForSelector('[data-completed="1"][data-open=true]',{timeout:4000});
    await tab.waitForSelector('.bot.ready',{timeout:4000});
    const warning=await tab.textContent('.bot.ready .tag');
    await press(25,620);
    const target=await state();
    check(target.locked===warning&&target.typed==='1','ignored threat '+warning+' '+JSON.stringify(target));
    trace.push('threat:'+warning);
    await tab.setViewportSize({width:844,height:390});
    await tab.waitForTimeout(240);
    await shot('guards-wide');
    for(let i=0;i<24;i++){
      const s=await state();
      if(s.open==='true'&&!s.locked)break;
      if(s.key)await press(...s.key);
      else await tab.waitForTimeout(70);
    }
    const [tag,tx,ty]=(await state()).tags[1];
    await press(tx,ty);
    check((await state()).locked===tag,'wrong nameplate');
    trace.push('tag:'+tag);
    await fight(0);
    await board(0);
    await approach();
    await press(25,285);
    check((await state()).locked==='victory','boss touch');
    await shot('boss-wide');
    await tab.setViewportSize({width:390,height:844});
    await tab.waitForTimeout(220);
    await shot('boss');
    await fight(1);
    await board(1);await wait('explore');
    check(!errors.length&&!(await tab.evaluate(()=>!!document.pointerLockElement)),'runtime');
    return {trace,errors};
  }finally{await ctx.close();}
}
