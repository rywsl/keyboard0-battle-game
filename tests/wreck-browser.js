// Run in the separate render fixture. Render the last two frames for
// motion history, using real Combat events and the normal slow-motion shot.
async page=>{
  const errors=[],shots=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.setViewportSize({width:1104,height:621});
  await page.goto(new URL('/render-fixture.html?arena',page.url()).href);
  await page.waitForFunction(()=>window.renderReady);
  await page.evaluate(()=>{
    const {game:g,world:w,blockedBy}=renderArena;
    const render=w.pipeline.render.bind(w.pipeline);
    const tick=(dt,draw=false)=>{
      g.step(dt);
      for(const e of g.events)w.event(e,g);
      g.events.length=0;
      w.pipeline.render=draw?render:()=>{};
      w.update(g,dt);
    };
    let f,b,start;
    window.kill=(id,reduced=false)=>{
      w.reduced=reduced;
      const station=+(id===3);
      g.reset(station);g.start(station);
      b=g.bots.find(bot=>bot.id===id);
      f=w.foes[id];
      tick(16,true);
      if(f.wreck||f.finishState.burn.value.length())throw Error('stale wreck');
      b.hp=1;
      for(const c of b.word)g.input(c);
      for(let i=0;i<150&&!f.wreck;i++)tick(10);
      if(!f.wreck||b.hp||!g.cinematic)throw Error('missed execution');
      start=f.wreck.start;
    };
    window.at=age=>{
      let ms=start+age-g.fxTime;
      if(ms<0)throw Error('non-monotone fixture');
      do{
        const dt=Math.min(ms,16);
        tick(dt,ms<=32);
        ms-=dt;
      }while(ms>0);
      const others=w.foes.filter(o=>o!==f);
      if(others.some(o=>o.finishState.burn.value.length()))throw Error('shared burn');
      let shadows=0;
      f.frame.traverse(o=>{if(o.castShadow)shadows++;});
      const state=f.wreck;
      const eroded=state.erosion>0;
      if(eroded&&shadows)throw Error('solid shadow');
      if(f.root.visible!==(age<state.duration))throw Error('wreck lifetime');
      if(state.next!==state.blasts.filter(b=>b.at<=age).length)throw Error('blast sequence');
      return {age,mode:g.mode,visible:f.root.visible,blasts:state.next,shadow:!!shadows,
        phase:+state.erosion.toFixed(2),particles:w.pyro.mesh.visible,blocked:blockedBy()};
    };
    window.freeze=()=>{
      const before=g.fxTime,count=w.pyro.cursor;
      g.pause();tick(3000,true);
      if(g.fxTime!==before||w.pyro.cursor!==count)throw Error('pause advanced burn');
      g.pause();
    };
  });
  const shot=async(label,age)=>{
    const state=await page.evaluate(t=>at(t),age);
    shots.push({label,...state});
    if(state.blocked.length)throw Error('blocked by another rig: '+label);
    if(state.visible)await page.screenshot({path:'output/playwright/wreck-'+label+'.png'});
    return state;
  };
  await page.evaluate(()=>kill(0));
  await shot('guard-blast',144);
  await page.evaluate(()=>freeze());
  await shot('guard-breach',322);
  await shot('guard-ash',555);
  await shot('guard-clear',800);
  for(const id of [1,2]){
    await page.evaluate(id=>kill(id,id===2),id);
    await shot('guard-'+id,377);
    await shot('clear-'+id,815);
  }
  await page.evaluate(()=>kill(3));
  await shot('boss-left',155);
  await shot('boss-right',415);
  await shot('boss-core',710);
  const salute=await shot('boss-salute',884);
  if(salute.mode!=='cleared'||salute.blocked.length)throw Error('salute '+JSON.stringify(salute));
  await shot('boss-ash',1110);
  const end=await shot('boss-clear',1500);
  if(end.particles||end.visible)throw Error('wreck tail '+JSON.stringify(end));
  if(errors.length)throw Error(errors.join('\n'));
  return shots;
}
