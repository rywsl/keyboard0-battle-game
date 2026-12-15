// Run against the separate render fixture, never against the production bundle.
async page=>{
  const errors=[],stats=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const check=(v,reason)=>{if(!v)throw Error(reason);};
  await page.setViewportSize({width:1280,height:720});
  for(const station of [0,1]){
    await page.goto('http://127.0.0.1:5187/render-fixture.html?arena&opening');
    await page.waitForFunction(()=>window.renderReady);
    await page.evaluate(station=>{
      const {world:w,game:g}=renderArena;
      g.start(station,{exploration:true});
      window.frame=(ms)=>{
        g.step(ms);
        for(const event of g.events)w.event(event,g);
        g.events.length=0;w.update(g,ms);
      };
      frame(16);
    },station);
    for(const id of ['cell','lift','scan']){
      const opened=await page.evaluate(id=>{
        const {world:w,game:g}=renderArena;
        const device=w.scene.getObjectByName('Terminal '+id);
        const node=w.stages[g.station].base.getObjectByName(device.name);
        Object.assign(g.hero,{x:node.position.x+(id==='lift'?-2.32:2.32),z:node.position.z+2.6});
        frame(540);frame(16);
        const side=node.getObjectByName('Housing lock');
        const eye=w.camera.position.clone();
        const angle=side.rotation.z;
        if(!g.interact())throw Error('cannot operate '+id);
        frame(g.roam.operation.node.duration*.57);frame(16);
        const spindle=node.getObjectByName('Spindle').getWorldPosition(eye.clone());
        const halo=w.skills.layers[2].position;
        return {angle,drift:w.camera.position.distanceTo(eye),miss:halo.distanceTo(spindle)};
      },id);
      check(opened.angle>.6&&opened.drift<1e-6&&opened.miss<1e-5,JSON.stringify(opened));
      await page.screenshot({path:'output/playwright/terminal-'+station+'-'+id+'.png'});
      const closed=await page.evaluate(id=>{
        const {world:w,game:g}=renderArena;
        frame(1850);frame(16);
        const node=w.stages[g.station].base.getObjectByName('Terminal '+id);
        return g.roam.used.has(id)&&node.getObjectByName('Housing lock').rotation.z===0&&w.skills.used===0;
      },id);
      check(closed,'failed to release '+id);
      stats.push({station,id,...opened,closed});
    }
  }
  check(!errors.length,errors.join('; '));
  return stats;
}
