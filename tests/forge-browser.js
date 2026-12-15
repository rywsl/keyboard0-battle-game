// Use only the isolated arena bundle for the two alternate furnace entries.
async page=>{
  const errors=[],frames={};
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text())});
  await page.setViewportSize({width:1280,height:720});
  await page.goto('http://127.0.0.1:5187/render-fixture.html?arena&opening');
  await page.waitForFunction(()=>window.renderReady);
  await page.evaluate(()=>{
    const {game:g,world:w,blockedBy}=renderArena,render=w.pipeline.render.bind(w.pipeline);
    const check=(ok,why)=>{if(!ok)throw Error(why)};
    const base=w.stages[1].base;
    check(!base.getObjectByName('Terminal cell')&&!base.getObjectByName('Terminal scan')&&
      !base.getObjectByName('Terminal lift')&&base.getObjectByName('Furnace resonator')&&
      base.getObjectByName('Cable carriage'),'wrong machinery');
    window.startAt=(x,z)=>{
      g.reset(1);g.start(1,{exploration:true});
      Object.assign(g.hero,{x,z});w.reduced=false;
    };
    window.advance=(ms,action)=>{
      const r=g.roam;
      if(action==='E')check(g.interact(),'cannot use '+r.near?.id);
      if(action==='W')r.keys.add('KeyW');
      if(action==='S')r.keys.add('KeyS');
      if(action==='word')for(const c of g.bots[0].word)g.input(c);
      while(ms>0){
        const dt=Math.min(ms,16);
        g.step(dt);
        for(const e of g.events)w.event(e,g);
        g.events.length=0;w.pipeline.render=ms<=32?render:()=>{};w.update(g,dt);
        ms-=dt;
      }
      r.keys.clear();
      const b=g.bots[0],p=w.hero.root.position;
      const [x,y]=w.screen(w.hero.head.localToWorld(p.clone().set(0,0,0)));
      const cart=base.getObjectByName('Cable carriage');
      const hand=w.hero.limbs[0].wrist.getWorldPosition(p.clone());
      const handle=cart.localToWorld(p.clone().set(r.ride?.down?.36:-.36,-.76,0));
      const round=x=>+x.toFixed(3);
      const core=w.contact(b,true),edge=w.hero.edge.getWorldPosition(p.clone()),tip=w.hero.tip.getWorldPosition(p.clone());
      const axis=tip.clone().sub(edge).normalize();
      const gap=core.distanceTo(edge.clone().addScaledVector(axis,Math.max(0,Math.min(tip.distanceTo(edge),core.clone().sub(edge).dot(axis)))));
      const knee=w.foes[3].limbs[1].knee.getWorldPosition(p.clone()).y;
      return {mode:g.mode,near:r.near?.id,hp:b.hp,p:p.toArray().map(round),time:g.time,fx:w.skills.used,
        gap:round(gap),knee:round(knee),depth:round(tip.distanceTo(core)),
        attack:b.attack?.move,high:r.high,eye:w.camera.position.toArray().map(round),
        x:Math.round(x),y:Math.round(y),blocked:blockedBy(),hand:r.hang===1?round(handle.distanceTo(hand)):null};
    };
  });
  const check=(ok,why)=>{if(!ok)throw Error(why+' '+JSON.stringify(frames))};
  const shot=async(label,...args)=>{
    const s=frames[label]=await page.evaluate(args=>advance(...args),args);
    await page.screenshot({path:'output/playwright/forge-'+label+'.png'});
    check(s.x>0&&s.x<1280&&s.y>0&&s.y<720,'pilot off screen '+label);
    return s;
  };
  await page.evaluate(()=>startAt(8.35,33.55));
  check((await shot('zip',700)).near==='zip','approach');
  const riding=await shot('ride',1710,'E');
  check(riding.mode==='explore'&&riding.hand!==null&&riding.hand<.015,'ride');
  const high=await shot('top',1700);
  check(high.high&&high.near==='down'&&high.hp===1380,'top');
  const edge=await shot('edge',1160,'W');
  check(edge.near==='dive'&&edge.mode==='explore','edge');
  await shot('launch',220,'E');
  const dive=await shot('dive',570);
  check(dive.mode==='alert'&&dive.fx===3&&dive.hp===1380,'dive early');
  const hit=await shot('hit',360);
  const pin=await shot('pin',258);
  const pull=await shot('pull',300);
  await shot('kick',225);
  await shot('land',283);
  const ready=await shot('ready',200);
  check(hit.mode==='alert'&&hit.hp===1150&&ready.mode==='battle'&&ready.hp===1150,'dive damage');
  check(hit.gap<.02&&pin.gap<.02&&pin.depth>.35&&pin.knee<.65&&pull.gap>.12,'plunge alignment');
  await page.evaluate(()=>{startAt(8.35,33.55);advance(710);advance(3200,'E')});
  const back=await shot('back',1640,'E');
  check(back.mode==='explore'&&back.hand!==null&&back.hand<.015,'descent');
  const low=await shot('low',1450);
  check(low.near==='zip'&&!low.high,'low');
  await page.evaluate(()=>{Object.assign(renderArena.game.hero,{x:-4.16,z:20.57})});
  check((await shot('turret',650)).near==='turret','turret');
  await shot('charge',1320,'E');
  const shell=await shot('shell',820);
  check(shell.mode==='alert'&&shell.fx===3,'projectile');
  const stun=await shot('stun',1010);
  check(stun.hp===1380&&stun.mode==='battle'&&stun.fx===2&&!stun.attack,'stun');
  const attack=await shot('strike',1430,'word');
  check(attack.hp===1298&&!attack.attack,'word during stun');
  const wake=await shot('wake',4170-attack.time);
  check(wake.attack==='rift','recovery');
  check(!errors.length,errors.join(';'));
  return frames;
}
