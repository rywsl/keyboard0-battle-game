async page=>{
  const errors=[],views=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.setViewportSize({width:1280,height:720});
  for(const station of [0,1]){
    await page.goto('http://127.0.0.1:5187/render-fixture.html?arena&opening');
    await page.waitForFunction(()=>window.renderReady);
    for(const [name,x,z,yaw] of [['left',-12,34,-1.65],['right',10,31,1.38],['gate',0,21,0],['dock',0,48,0]]){
      const info=await page.evaluate(({station,x,z,yaw})=>{
        const {game:g,world:w}=renderArena;
        if(g.mode==='idle'){
          g.start(station,{exploration:true});
          for(const e of g.events)w.event(e,g);
          g.events.length=0;
        }
        Object.assign(g.hero,{x,z,facing:yaw});g.roam.yaw=yaw;g.roam.eye=null;
        g.step(1010);w.update(g,1010);
        const info=w.renderer.info;info.autoReset=false;info.reset();
        g.step(16);w.update(g,16);
        return {calls:info.render.calls,triangles:info.render.triangles};
      },{station,x,z,yaw});
      await page.screenshot({path:'output/playwright/bay-'+station+'-'+name+'.png'});
      views.push({station,name,...info});
    }
    const dynamics=await page.evaluate(()=>{
      const {game:g,world:w}=renderArena;
      const {base,port}=w.stages[g.station];
      const get=name=>base.getObjectByName(name);
      const ore=get('Exposed vein'),falls=get('Slag falls'),lane=get('Carrier lane');
      const clock=()=>falls?falls.material.uniforms.clock.value:get('Customs lock').rotation.z;
      const check=(ok,why)=>{if(!ok)throw Error(why);};
      check(ore.isInstancedMesh&&ore.count>=50,'missing mineral deposits');
      check(g.station?falls&&!lane:lane&&!falls,'crossed station environments');
      port.update(g.roam,1,false);
      const before=clock(),z=lane?.position.z;
      port.update(g.roam,2,false);
      check(clock()!==before&&(!lane||z!==lane.position.z),'frozen machinery');
      port.update(g.roam,4,true);
      const still=clock(),rest=lane?.position.z;
      port.update(g.roam,9,true);
      check(still===clock()&&rest===lane?.position.z,'reduced motion not honored');
      return {ore:ore.count,station:g.station,animated:true};
    });
    views.push(dynamics);
  }
  if(errors.length)throw Error(errors.join('; '));
  return views;
}
