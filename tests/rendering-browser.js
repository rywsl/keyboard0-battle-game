// Run with playwright-cli against the separately built fixture.
async page=>{
  const errors=[],warnings=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(m.type()==='warning')warnings.push(m.text());});
  const assert=(ok,text)=>{if(!ok)throw Error(text);};
  await page.setViewportSize({width:1280,height:720});
  await page.goto('http://127.0.0.1:5187/render-fixture.html?velocity');
  await page.waitForFunction(()=>window.renderResult);
  const velocity=await page.evaluate(()=>window.renderResult);
  const by=Object.fromEntries(velocity.map(x=>[x.label,x]));
  assert(by.first.max<1e-5,'first frame velocity');
  assert(by.object.left>.01&&Math.abs(by.object.right)<1e-5,'per-object velocities '+JSON.stringify(by.object));
  assert(by.still.max<1e-5,'stationary frame ghosting');
  assert(by.camera.left<-.01&&by.camera.right<-.01,'camera velocities');
  assert(by.reset.max<1e-5&&by.reset.exposure===0,'cut/reset history');
  assert(by.reduced.exposure===0&&by.reduced.count===0,'reduced motion');
  const portraits=[];
  for(const id of [-1,0,1,2,3]){
    await page.goto('http://127.0.0.1:5187/render-fixture.html?id='+id);
    await page.waitForFunction(()=>window.renderReady);
    await page.waitForTimeout(350);
    await page.evaluate(()=>renderStudy.pipeline.render(16.667));
    const path='output/playwright/render-portrait-'+id+'.png';await page.screenshot({path});portraits.push(path);
  }
  await page.setViewportSize({width:2240,height:800});
  await page.goto('http://127.0.0.1:5187/render-fixture.html?lineup');
  await page.waitForFunction(()=>window.renderReady);
  const heights=await page.evaluate(()=>renderStudy.heights);
  assert(heights.length===5&&heights.slice(1,4).every(h=>h>heights[0]&&h<heights[4]),'cast heights');
  await page.screenshot({path:'output/playwright/cast-webgl.png'});
  await page.setViewportSize({width:1280,height:720});
  await page.goto('http://127.0.0.1:5187/render-fixture.html?arena');
  await page.waitForFunction(()=>window.renderReady);
  const config=await page.evaluate(()=>{
    const {world,game}=renderArena;
    const p=world.pipeline;
    const size=p.composer.renderTarget1;
    return {samples:size.samples,passes:p.composer.passes.map(x=>x.constructor.name),
      width:size.width,height:size.height,ao:[p.ao.width,p.ao.height],motion:p.motion.active,
      hp:game.life,voices:document.querySelectorAll('audio').length};
  });
  assert(config.samples>=2,'offscreen MSAA missing');
  assert(config.passes.indexOf('SMAAPass')<config.passes.indexOf('OutputPass'),'SMAA linear color ordering');
  assert(config.passes.includes('MotionBlurPass')&&config.passes.includes('ContactAO'),'missing render stages');
  const performance=await page.evaluate(async()=>{
    const {world,game}=renderArena,frames=[];let previous=0;
    const info=world.renderer.info;
    info.autoReset=false;
    await new Promise(resolve=>{
      function frame(t){
        const delta=previous?t-previous:16.667;previous=t;
        info.reset();game.step(delta);world.update(game,delta);frames.push(delta);
        if(frames.length<150)requestAnimationFrame(frame);else resolve();
      }requestAnimationFrame(frame);
    });
    info.autoReset=true;
    frames.splice(0,30);frames.sort((a,b)=>a-b);
    return {frames:frames.length,median:frames[60],p95:frames[114],draw:world.renderer.info.render.calls,
      triangles:world.renderer.info.render.triangles,renderer:world.renderer.getContext().getParameter(world.renderer.getContext().RENDERER)};
  });
  // Measure projected armor, not just world-space height. A close foreground
  // pilot can make the two front guards look smaller despite their longer legs.
  const framing=await page.evaluate(()=>{
    const {world,game}=renderArena;
    function silhouette(r){
      const p=r.root.position.clone();
      let top=Infinity,bottom=-Infinity;
      r.root.traverseVisible(m=>{
        if(!m.isMesh||m.parent===r.blade)return;
        const vertices=m.geometry.attributes.position;
        for(let i=0;i<vertices.count;i++){
          p.fromBufferAttribute(vertices,i).applyMatrix4(m.matrixWorld).project(world.camera);
          const y=(1-p.y)*innerHeight/2;
          top=Math.min(top,y);bottom=Math.max(bottom,y);
        }
      });
      return {top:Math.round(top),bottom:Math.round(bottom),height:Math.round(bottom-top)};
    }
    return [0,1].map(station=>{
      game.reset(station);world.reset(station);world.update(game,16);
      return [world.hero,...game.bots.map(b=>world.foes[b.id])].map(silhouette);
    });
  });
  const [[pilot,copper,,carrier],[challenger,boss]]=framing;
  assert(copper.height>pilot.height&&carrier.height>pilot.height,'foreground dwarfs guards');
  assert(boss.height>challenger.height*1.35&&boss.top>175&&challenger.bottom<640,'boss framing');
  assert(!errors.length,errors.join('\n'));
  return {velocity,config,performance,portraits,heights,framing,errors,warnings};
}
