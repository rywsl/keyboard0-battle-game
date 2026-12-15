// On the separately built render fixture only. Step the actual game and rig
// at <=16 ms, rendering the last two frames for valid shutter history.
async page=>{
  const errors=[],frames={};
  const check=(ok,why)=>{if(!ok)throw Error(why+' '+JSON.stringify(frames))};
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errors.push(m.text())});
  await page.setViewportSize({width:960,height:540});
  await page.goto(new URL('/render-fixture.html?arena',page.url()).href);
  await page.waitForFunction(()=>window.renderReady,null,{timeout:8000});
  await page.evaluate(()=>{
    const {world:w,game:g,blockedBy}=renderArena,render=w.pipeline.render.bind(w.pipeline);
    const round=x=>Math.round(x*100)/100;
    window.begin=(station,finisher=false)=>{
      g.reset(station);g.start(station);
      // Fixture-only short route to the finisher. browser.js fights the
      // full 1380 HP boss and verifies the two-way trip with real inputs.
      if(finisher)g.bots[0].hp=1;
    };
    window.go=(ms,key)=>{
      if(key===' ')g.depart();else if(key)for(const c of key)g.input(c);
      do{
        const dt=Math.min(ms,16);
        g.step(dt);
        for(const e of g.events)w.event(e,g);
        g.events.length=0;
        w.pipeline.render=ms<=32?render:()=>{};
        w.update(g,dt);
        ms-=dt;
      }while(ms>0);
      const h=w.hero.head,p=h.getWorldPosition(h.position.clone());
      const front=h.getWorldDirection(h.position.clone()).negate();
      const eye=w.camera.position;
      const [x,y]=w.screen(p).map(Math.round);
      const face=round(front.dot(eye.clone().sub(p).normalize()));
      const hips=w.hero.pelvis.getWorldPosition(p.clone());
      const tip=w.hero.tip.getWorldPosition(p.clone());
      return {shot:w.director.shot,mode:g.mode,stage:w.stageIndex,station:g.station,x,y,face,blocked:blockedBy(),
        focus:w.focus?.id,locked:g.lock?.id,shield:w.shield.visible,
        angle:round(w.director.angle),elevation:round(w.hero.root.position.y),
        crew:w.foes.filter(f=>f.root.visible).map(f=>f.id),hips:round(hips.y),tip:round(tip.y),
        cart:w.cart.visible,blade:w.hero.blade.visible,contacts:w.grounding.mesh.count,
        stages:w.stages.filter(s=>s.base.visible).length};
    };
  });
  const shot=async(name,dt,key)=>{
    const s=frames[name]=await page.evaluate(([dt,key])=>go(dt,key),[dt,key]);
    await page.screenshot({path:'output/playwright/direction-'+name+'.png'});
    check(s.x>22&&s.x<938&&s.y>20&&s.y<520,'pilot head clipped: '+name);
    check(s.stages===1&&s.contacts<=20,'stage or shadow budget: '+name);
    return s;
  };
  await page.evaluate(()=>renderArena.game.reset(0));
  const glance=await shot('glance',3140);
  check(glance.face>.4,'idle turn');
  for(const word of ['ability','protect','energy']){
    await page.evaluate(()=>{begin(0);go(450)});
    if(word==='energy')await shot('flight',310,word);
    const s=await shot(word,word==='energy'?425:700,word==='energy'?null:word);
    check(s.face>.4&&!s.blocked.length,'face obscured: '+word);
  }
  check(frames.flight.elevation>.8&&!frames.flight.blocked.length,'flight');
  for(const key of ['ability','protect','flight','energy']){
    check(frames[key].angle>0&&frames[key].angle<=Math.PI/6,'lost the action axis: '+key);
  }
  const chained=await page.evaluate(()=>{
    const {game:g,world:w}=renderArena;
    go(245);
    const word=g.bots[1].word;
    const from=w.director.angle;
    go(90,word);
    return {word,from,angle:w.director.angle,carry:w.phrase.carry};
  });
  check(chained.carry>.5&&chained.angle>0&&Math.abs(chained.angle-chained.from)<.09,'fast chain restarted the shot');
  await page.evaluate(()=>{begin(0);go(1700)});
  const brace=await shot('guard',240,'pro');
  check(brace.shot==='brace'&&brace.shield&&brace.locked===2&&brace.focus===0,'guard the incoming swing');
  const riposte=await shot('riposte',180);
  check(riposte.shot==='counter'&&riposte.locked===2&&riposte.focus===0,'counter targeted the owner');
  const resume=await shot('resume',250,'tect');
  check(!resume.shield&&resume.locked===2&&resume.focus===2,'failed to return to the locked target');
  const hold=await page.evaluate(()=>{begin(0);go(1700);return go(1400,'pro')});
  check(hold.shot==='hold'&&hold.locked===2&&hold.angle>.18,'lost the shoulder while waiting after a parry');
  await page.evaluate(()=>{begin(1,true);go(500)});
  await shot('boss',510,'victory');
  await shot('finish',730);
  // Armor can defer the last syllable into a separate cut after a dodge.
  const toSalute=await page.evaluate(()=>{
    const g=renderArena.game;
    return (g.cinematic.end-g.time)/.3;
  });
  const pose=await shot('pose',toSalute+64);
  check(pose.mode==='cleared'&&pose.face>.75&&pose.tip>3.4&&!pose.blocked.length,'raised sword');
  const free=await shot('free',3600);
  check(free.mode==='cleared'&&free.cart&&!free.blade,'free exploration');
  await page.evaluate(()=>{
    const {game:g}=renderArena;
    g.roam.keys.add('KeyW');
    for(let i=0;i<160&&!g.interact();i++)go(16);
    if(g.mode!=='return')throw Error('cannot board');
  });
  const board=await shot('boarding',1130);
  check(board.cart&&!board.blade,'cart or blade flicker');
  const seated=await shot('seated',1125);
  check(seated.mode==='won'&&seated.cart&&Math.abs(seated.hips-1.58)<.02&&seated.face>.75,'seat');
  const before=await shot('tunnel',1950,' ');
  const after=await shot('cross',50);
  check(before.stage===1&&after.stage===0&&after.station===1&&after.mode==='depart','stage wrap');
  check(Math.abs(before.x-after.x)<12&&Math.abs(before.y-after.y)<12,'camera cut in tunnel');
  const braking=await shot('braking',1775);
  check(braking.crew.length===3&&braking.cart&&braking.station===1,'approach');
  const jump=await shot('jump',750);
  check(jump.elevation>.65&&jump.mode==='depart','dismount');
  const arrived=await shot('arrival',560);
  check(!arrived.cart&&arrived.mode==='battle'&&arrived.station===0&&arrived.elevation===0,'landing');
  const config=await page.evaluate(()=>{
    const w=renderArena.world;
    let draws=0,probe;
    w.hero.head.traverseVisible(o=>{if(o.isMesh&&o.castShadow)probe=o;});
    const before=probe.onBeforeShadow;
    probe.onBeforeShadow=()=>draws++;
    w.update(renderArena.game,16);
    probe.onBeforeShadow=before;
    return {casters:w.scene.children.filter(c=>c.isLight&&c.castShadow).length,
      shadowSize:w.sun.shadow.mapSize.x,instanced:w.grounding.mesh.isInstancedMesh,draws};
  });
  check(config.casters===1&&config.shadowSize<=1536&&config.instanced&&config.draws===1,
    'shadow budget '+JSON.stringify(config));
  await page.evaluate(()=>{renderArena.world.reduced=true;begin(0);go(450)});
  const reduced=await shot('reduced',735,'energy');
  check(Math.abs(reduced.angle)<.22&&!await page.evaluate(()=>renderArena.world.pipeline.motion.active),'reduced motion');
  check(!errors.length,errors.join('\n'));
  return {frames,config,chained,errors};
}
