// Side and trailing views, sampled at equal fractions of one stride.
async page=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text())});
  await page.setViewportSize({width:320,height:380});
  await page.goto('http://127.0.0.1:5187/render-fixture.html?id=-1');
  await page.waitForFunction(()=>window.renderReady);
  const steps=await page.evaluate(()=>{
    const {model:r,c,pipeline,stride,posePilot}=renderStudy;
    const canvas=document.querySelector('canvas'),sheet=document.createElement('canvas');
    const width=244,height=290,ctx=sheet.getContext('2d');
    sheet.width=width*6;sheet.height=height*3;
    const neutral={idle:0,pulse:0,cut:0,anticipation:0,side:1,onCart:false,leap:0,recoil:0,deploy:0};
    const strides=[];
    r.root.rotation.set(0,0,0);
    for(const [row,speed] of [5,6.5,6.5].entries()){
      const ms=1000/180;
      r.root.position.z=0;
      stride(r,ms,true,true);
      const step=()=>{
        r.root.position.z-=speed*ms*.001;
        stride(r,ms,false,true);
        posePilot(r,neutral);
      };
      for(let i=0;i<180;i++)step();
      const start=r.gait.phase;
      step();
      strides.push(speed*ms/1000/((1+r.gait.phase-start)%1));
      c.position.set(...(row===2?[1.3,2.2,5.8]:[-5.96,1.57,-.6]));c.lookAt(0,1.5,0);
      c.updateMatrixWorld();
      for(let i=0;i<6;i++){
        const at=(.25+i/6)%1;
        for(let j=0;(1+at-r.gait.phase)%1<.98&&(1+at-r.gait.phase)%1>.006;j++){
          if(j>260)throw Error('no gait cycle');
          step();
        }
        const z=r.root.position.z;
        r.root.position.z=0;
        pipeline.render(16.67);
        ctx.drawImage(canvas,i*width,row*height,width,height);
        r.root.position.z=z;
      }
    }
    document.body.replaceChildren(sheet);
    sheet.style.cssText='width:auto;height:auto';
    return strides;
  });
  await page.setViewportSize({width:1464,height:870});
  await page.screenshot({path:'output/playwright/gait.png'});
  await page.setViewportSize({width:1024,height:576});
  await page.goto('http://127.0.0.1:5187/render-fixture.html?arena&opening');
  await page.waitForFunction(()=>window.renderReady);
  const handoff=await page.evaluate(()=>{
    const {game:g,world:w}=renderArena,render=w.pipeline.render.bind(w.pipeline);
    const frames=[];
    for(const station of [0,1]){
      g.reset(station);g.start(station,{exploration:true});
      const r=w.hero;
      let grip,first,full;
      w.pipeline.render=()=>{};
      for(let i=0;i<1020;i++){
        if(i===2)g.roam.keys.add('KeyW');
        g.step(8);
        for(const event of g.events)w.event(event,g);
        g.events.length=0;
        w.update(g,8);
        if(g.mode==='explore'&&(r.blade.visible||!r.stored.visible))throw Error('early draw');
        if(g.mode==='alert'){
          if(!first&&r.blade.visible){
            first=g.time-g.since;
            const v=r.root.position.clone();
            grip=r.blade.getWorldPosition(v).distanceTo(r.stored.localToWorld(v.clone().set(.046,.19,-.055)));
          }
          if(r.foil.scale.y===1)full??=g.time-g.since;
        }
        if(g.mode==='battle')break;
      }
      if(g.mode!=='battle'||!(grip<.004&&first<full&&full<710))throw Error('incomplete draw '+[first,full,grip]);
      frames.push({station,first,full,grip});
    }
    w.pipeline.render=render;
    return frames;
  });
  if(errors.length)throw Error(errors.join(';'));
  return {steps,handoff};
}
