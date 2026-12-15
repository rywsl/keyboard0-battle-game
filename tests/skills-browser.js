// Step the real rigs in the isolated render fixture. All hits use the combat clock.
async page=>{
  const errors=[],shots=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(['warning','error'].includes(m.type())&&!m.text().includes('X3595'))errors.push(m.text())});
  await page.setViewportSize({width:960,height:540});
  await page.goto(new URL('/render-fixture.html?arena',page.url()).href);
  await page.waitForFunction(()=>window.renderReady);
  await page.evaluate(()=>{
    const {world:w,game:g}=renderArena,draw=w.pipeline.render.bind(w.pipeline);
    window.encounter=(station,hp)=>{
      g.reset(station);g.start(station);
      if(hp){g.bots[0].hp=hp;g.phase(g.bots[0]);}
      return g.bots[0].due;
    };
    window.frame=at=>{
      while(g.time<at){
        const ms=Math.min(16,at-g.time);
        g.step(ms);
        for(const e of g.events)w.event(e,g);
        g.events.length=0;
        w.pipeline.render=at-g.time<=16?draw:()=>{};
        w.update(g,ms);
        if(g.mode!=='battle')throw Error('unexpected '+g.mode);
      }
      const layers=w.skills.layers.filter(m=>m.visible);
      let calls=0;
      for(const m of layers)m.onBeforeRender=()=>calls++;
      draw(16);
      for(const m of layers)m.onBeforeRender=()=>{};
      return {time:g.time,hp:g.life,calls,flames:w.pyro.mesh.visible,layers:layers.map(m=>m.material.uniforms.kind.value),
        attacks:g.bots.map(b=>b.attack?.move).filter(Boolean)};
    };
  });
  const shot=async(name,t,hp,kinds)=>{
    const s=await page.evaluate(t=>frame(t),t);
    shots.push({name,...s});
    if(s.hp!==hp||s.calls!==s.layers.length||s.calls>4||!kinds.every(k=>s.layers.includes(k))||
      (!kinds.length&&s.calls))
      throw Error(name+' '+JSON.stringify(s));
    await page.screenshot({path:'output/playwright/skill-'+name+'.png'});
  };
  await page.evaluate(()=>encounter(0));
  await shot('thrust',1910,100,[0,4,1]);
  await shot('follow',3055,85,[0,4,1]);
  await shot('pulse',3925,70,[0,1]);
  await shot('pulse-two',4605,60,[0,1]);
  await shot('pulse-three',5315,50,[0,1]);
  await shot('lift',5860,40,[0,3]);
  await shot('quake',6190,10,[3]);
  for(const [hp,name] of [[1380,'rift'],[897,'wing'],[414,'surge']]){
    const t=await page.evaluate(hp=>encounter(1,hp),hp);
    await shot(name,t-54,100,[0,2]);
    if(name==='rift'){
      await shot('fireline',t+195,70,[3]);
      await shot('embers',t+505,70,[]);
      if(!shots.at(-1).flames||!shots.at(-2).flames)throw Error('missing fireline');
    }
    if(name==='wing'){
      await shot('cross',t+498,85,[2]);
      if(shots.at(-1).layers.filter(k=>k===2).length!==2)throw Error('missing crossed blades');
    }
    if(name==='surge'){
      if(!shots.at(-1).layers.includes(5))throw Error('missing lightning');
      await shot('rupture',t+1010,55,[2,3]);
      await shot('firering',t+1165,55,[0]);
      if(!shots.at(-1).flames)throw Error('missing fire ring');
    }
  }
  for(const [distance,move,kinds] of [[2.5,'sweep',[0,2]],[4,'leap',[0,2,3]],[6,'ray',[0,1,4]]]){
    await page.evaluate(distance=>{
      encounter(1);frame(2579);
      const {game:g}=renderArena;
      Object.assign(g.hero,{x:-distance/2,z:0});
      Object.assign(g.bots[0].position,{x:distance/2,z:0});
      frame(2580);
    },distance);
    await shot(move,move==='leap'?3280:3400,70,kinds);
    if(shots.at(-1).attacks[0]!==move)throw Error('unexpected variation');
    const top=await page.evaluate(()=>renderArena.world.head(renderArena.game.bots[0])[1]);
    if(top<8)throw Error(move+' crown clipped: '+top);
  }
  await page.evaluate(()=>encounter(0));
  await shot('reset',100,100,[]);
  if(shots.at(-1).flames)throw Error('stale fire after reset');
  await page.evaluate(()=>{
    const {game:g,world:w}=renderArena;
    w.reduced=true;
    frame(1800);
    for(const c of 'pro')g.input(c);
  });
  await shot('deflect',2040,100,[0,1]);
  const parried=await page.evaluate(()=>{
    const {game:g,world:w}=renderArena;
    return g.bots[0].blocked&&g.lock.id===2&&w.shield.visible&&
      w.skills.used===2&&w.skills.layers[0].material.uniforms.tint.value.getHex()===0x63efff;
  });
  if(!parried)throw Error('missing reduced-motion deflection');
  if(errors.length)throw Error(errors.join('\n'));
  return {shots,errors};
}
