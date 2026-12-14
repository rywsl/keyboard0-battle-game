// Check headroom and raycast the pilot's visor during six seeded fights.
// Skip GPU draws; refresh the whole rig before each raycast, not just its root.
async page=>{
  await page.setViewportSize({width:1024,height:576});
  await page.goto(new URL('/render-fixture.html?arena',page.url()).href);
  await page.waitForFunction(()=>window.renderReady);
  return page.evaluate(()=>{
    const {game:g,world:w,blockedBy}=renderArena;
    const result=[];
    w.pipeline.render=()=>{};
    for(let k=0;k<6;k++){
      let seed=3+k;
      const station=k%2;
      g.reset(station);g.start(station);
      g.roll=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      let next=station?1210:360,t=0,total=0,hidden=0,longest=0,streak=0,off=0;
      while(g.mode==='battle'&&t<32000){
        if(g.time>=next&&g.open&&!g.lock&&!g.cinematic){
          const b=g.living[(k+g.completed)%g.living.length];
          for(const c of b.word)g.input(c);
          next=g.time+(station?0:950);
        }
        g.step(16);for(const e of g.events)w.event(e,g);
        g.events.length=0;w.update(g,16);t+=16;
        if(t%80||g.cinematic)continue;
        total++;
        w.scene.updateMatrixWorld();
        if(blockedBy().length){hidden++;streak+=80;longest=Math.max(longest,streak);}
        else streak=0;
        for(const b of g.living){let [x,y]=w.head(b);if(x<0||x>innerWidth||y<0||y>innerHeight)off++;}
      }
      const sample={station,total,hidden,longest,off};
      if(g.living.length||total<80||off||longest>480||hidden/total>(station?.06:.2))
        throw Error('sightline regression: '+JSON.stringify(sample));
      result.push(sample);
    }
    return result;
  });
}
