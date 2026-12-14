// Fixed camera, same pose and post stack. Change only the key's shadow
// intensity, retaining foot contacts, AO and all other illumination.
async page=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text());});
  await page.setViewportSize({width:960,height:540});
  await page.goto(new URL('/render-fixture.html?arena',page.url()).href);
  await page.waitForFunction(()=>window.renderReady);
  const report=await page.evaluate(()=>{
    const {world:w,game:g}=renderArena;
    const check=(ok,why)=>{if(!ok)throw Error(why);};
    const draw=w.pipeline.render.bind(w.pipeline);
    function advance(ms){
      while(ms>0){
        const dt=Math.min(16,ms);
        g.step(dt);for(const e of g.events)w.event(e,g);
        g.events.length=0;
        w.pipeline.render=ms<=32?draw:()=>{};
        w.update(g,dt);ms-=dt;
      }
    }
    const copy=document.createElement('canvas');
    copy.width=960;copy.height=540;
    const ctx=copy.getContext('2d',{willReadFrequently:true});
    const shadow=w.sun.shadow,normal=shadow.intensity;
    const read=intensity=>{
      shadow.intensity=intensity;
      draw(16);
      ctx.drawImage(w.renderer.domElement,0,0,960,540);
      return ctx.getImageData(0,0,960,540).data;
    };
    function probe(station,rects){
      g.reset(station);g.start(station);advance(450);
      const a=read(0),b=read(normal),report={};
      for(const [name,[x,y,width,height]] of Object.entries(rects)){
        let dark=0,pixels=0;
        // Count clearly darkened pixels across the whole ROI rather than
        // looking for any one dark fragment or assuming a fixed deck color.
        for(let v=y;v<y+height;v++)for(let u=x;u<x+width;u++){
          const i=4*(v*960+u);
          const lit=a[i]+2*a[i+1]+a[i+2],shaded=b[i]+2*b[i+1]+b[i+2];
          if(lit>100&&shaded<.65*lit)dark++;
          pixels++;
        }
        report[name]={dark,pixels,coverage:Math.round(100*dark/pixels)};
        check(dark>pixels*.15,name+' missing deck shadow: '+JSON.stringify(report));
      }
      return report;
    }
    const outpost=probe(0,{pilot:[230,414,143,56],guard:[820,365,130,46]});
    const forge=probe(1,{boss:[642,412,101,34]});
    const {air,signals}=w.stages[1];
    const surge=()=>air.lava.material.uniforms.surge.value;
    const alarm=()=>signals.mesh.material.uniforms.signal.value.x;
    check(!signals.mesh.visible&&!surge(),'lights fired at rest');
    // Fixture-only fast path to a real threshold crossing on the first hit.
    g.bots[0].hp=900;
    for(const c of 'victory')g.input(c);
    advance(250);
    check(signals.mesh.visible&&alarm()>.9&&surge()>0,'first flash');
    let signalDraws=0,lavaDraws=0;
    signals.mesh.onBeforeRender=()=>signalDraws++;
    air.lava.onBeforeRender=()=>lavaDraws++;
    draw(16);
    check(signalDraws===1&&lavaDraws===1,'FX entered extra passes');
    signals.mesh.onBeforeRender=air.lava.onBeforeRender=()=>{};
    advance(340);
    check(alarm()>.9&&surge()>.9,'second flash');
    advance(1120);
    check(!signals.mesh.visible&&surge()===0,'lingering alarm');
    w.reduced=true;
    g.reset(1);g.start(1);g.bots[0].hp=900;
    for(const c of 'victory')g.input(c);
    advance(250);
    check(alarm()<=.4&&surge()===0&&!air.sparks.visible,'reduced motion');
    g.reset(1);advance(30);
    check(!signals.mesh.visible&&alarm()===0,'retry did not clear signal');
    return {outpost,forge,signalDraws,lavaDraws};
  });
  if(errors.length)throw Error(errors.join('\n'));
  return {report,errors};
}
