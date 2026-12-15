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
  }
  if(errors.length)throw Error(errors.join('; '));
  return views;
}
