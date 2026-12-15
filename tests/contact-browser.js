// Isolated fixture: advance the real sim, pose and effects at different cadences.
// This measures blade vs armour socket, not collision against arbitrary triangles.
async page=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text())});
  await page.setViewportSize({width:1280,height:720});
  await page.goto('http://127.0.0.1:5187/render-fixture.html?arena');
  await page.waitForFunction(()=>window.renderReady);
  const runs=await page.evaluate(()=>{
    const {game:g,world:w}=renderArena,render=w.pipeline.render.bind(w.pipeline);
    const point=o=>o.getWorldPosition(o.position.clone());
    const check=(ok,why)=>{if(!ok)throw Error(why)};
    const step=(ms,draw=false)=>{
      g.step(ms);
      const events=g.events.splice(0);
      for(const e of events)w.event(e,g);
      w.pipeline.render=draw?render:()=>{};
      w.update(g,ms);
      return events;
    };
    const runs=[];
    for(const dt of [8,1000/60,1000/30]){
      const result={dt,hits:0,critical:0,ordinary:0,parries:0,miss:0,travel:0};
      for(const id of [0,1,2,3,'miss','parry']){
        const station=+(id===3);
        g.reset(station);g.start(station);
        step(dt);
        if(id==='parry')while(g.time<1700)step(dt);
        const word=id==='parry'?'pro':id==='miss'?'axbility':g.bots.find(b=>b.id===id).word;
        for(const c of word)g.input(c);
        let last=point(w.hero.tip);
        for(let i=0;i*dt<(id==='parry'?520:1500);i++){
          const events=step(dt),tip=point(w.hero.tip);
          result.travel=Math.max(result.travel,last.distanceTo(tip));
          last=tip;
          for(const e of events){
            const ring=w.particles.rings.find(r=>r.mesh.visible&&r.t===e.t);
            if(e.type==='parry'){
              result.parries++;
              check(ring&&ring.mesh.position.distanceTo(w.shield.position)<1e-5,'guard flash detached');
              continue;
            }
            if(e.type!=='hit')continue;
            const at=w.contact(e.bot),a=point(w.hero.edge),edge=tip.clone().sub(a);
            const u=Math.max(0,Math.min(1,at.clone().sub(a).dot(edge)/edge.lengthSq()));
            const miss=at.distanceTo(a.lerp(tip,u));
            result.hits++;result.miss=Math.max(miss,result.miss);
            check(Math.abs(tip.distanceTo(point(w.hero.blade))-2.052)<1e-5,'stretched blade');
            const sparks=w.particles.items.filter(p=>p.t===e.t&&p.origin.distanceTo(at)<1e-5);
            if(e.finish&&e.perfect){
              result.critical++;
              check(ring&&sparks.length===49&&w.trail.life===120,'missing critical flash');
            }else{
              result.ordinary++;
              check(!ring&&sparks.length===8&&w.trail.life===66,'ordinary flash '+id+' '+e.action);
            }
            check(miss<.025,'miss '+JSON.stringify({id,move:e.action,dt,miss}));
          }
        }
      }
      check(result.hits===17&&result.parries===1&&result.critical===4,JSON.stringify(result));
      runs.push(result);
    }
    window.viewStrike=(time,letters='ability',prep=450)=>{
      g.reset(0);g.start();
      for(let t=0;t<prep;t+=8)step(Math.min(8,prep-t));
      for(const c of letters)g.input(c);
      for(let t=0;t<time;t+=8)step(Math.min(8,time-t),time-t<=24);
      return {action:w.action?.action,t:g.time,fx:w.trail.mesh.material.uniforms.power.value};
    };
    return runs;
  });
  const frames={};
  for(const [name,...args] of [['light',204],['chase',755],['critical',1136],['guard',340,'pro',1700],['counter',442,'pro',1700]]){
    frames[name]=await page.evaluate(args=>viewStrike(...args),args);
    await page.screenshot({path:'output/playwright/contact-'+name+'.png'});
  }
  if(errors.length)throw Error(errors.join('\n'));
  return {runs,frames};
}
