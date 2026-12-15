// Follow full paths between the rendered keyframes in direction-browser.js.
// Keep combat, rig and Three's final lookAt (including impact shake); skip GPU draws.
async page=>{
  await page.setViewportSize({width:960,height:540});
  await page.goto(new URL('/render-fixture.html?arena',page.url()).href);
  await page.waitForFunction(()=>window.renderReady);
  return page.evaluate(()=>{
    const {world:w,game:g}=renderArena;
    const check=(ok,msg)=>{if(!ok)throw Error(msg)};
    const direction=w.camera.position.clone(),dt=16,deg=180/Math.PI;
    const round=x=>Math.round(x*10)/10;
    w.pipeline.render=()=>{};
    function run(station,targets,{kill=false,wait=false,guardHp,screened=false}={}){
      g.reset(station);g.start(station);
      // A cross-target riposte can concentrate three finishing hits on
      // one guard. Keep the swap sequence non-lethal to test the 30° cap.
      if(guardHp)for(const b of g.bots)b.hp=b.maxHP=guardHp;
      if(kill)g.bots[targets[0]].hp=1;
      let sent=0,buffered=false,rest=0,holding=0;
      let last=0,travel=0,maxYaw=0,maxStep=0,insert=0;
      const moves=new Set();
      for(let t=0;t<24000;t+=dt){
        if(t>=450&&g.open&&!g.lock&&sent<targets.length){
          const b=g.bots[targets[sent++]];
          check(b.hp>0,'target already gone');
          if(g.cinematic)buffered=true;
          for(const c of wait?'a':b.word)check(g.input(c),'letter dropped');
        }
        if(wait&&t>=2200&&g.at===1)for(const c of 'bility')check(g.input(c),'resume');
        g.step(dt);
        for(const e of g.events)w.event(e,g);
        g.events.length=0;
        w.update(g,dt);
        const d=w.camera.getWorldDirection(direction);
        const yaw=Math.atan2(-d.x,-d.z)*deg;
        const step=Math.abs(yaw-last);
        last=yaw;
        travel+=step;
        const info=' at '+t+'ms: '+w.director.shot+' '+yaw+'°';
        if(g.cinematic||g.mode==='cleared'){
          check(kill&&yaw>=0&&yaw<105&&step<3,'abrupt execution'+info);
          insert=Math.max(insert,yaw);
          if(g.mode==='cleared')break;
        }else{
          check(yaw>=-.5&&yaw<=30,'crossed rail axis or exceeded 30°'+info);
          check(step<1.5&&w.director.roll===0,'sudden turn or roll'+info);
          maxYaw=Math.max(maxYaw,yaw);
          maxStep=Math.max(maxStep,step);
          const shot=w.director.shot;
          if(shot==='hold'){
            check(yaw>10,'lost shoulder mid-word'+info);
            holding+=dt;
          }else if(shot!=='wide')moves.add(shot);
        }
        if(g.completed===targets.length&&!g.cinematic&&g.open&&!g.lock)rest+=dt;
        if(rest>1150)break;
      }
      check(g.completed===targets.length,'did not finish sequence');
      if(wait)check(holding>750,'missing mid-word hold');
      if(kill&&station)check(g.mode==='cleared'&&insert>90,'missing final portrait');
      else{
        check(rest>1150&&last<3,'did not release to wide: '+JSON.stringify({station,targets,wait,kill,last,rest,moves:[...moves]}));
        if(kill){
          check(buffered,'next word did not buffer');
          check(screened?insert>30&&insert<45:insert>45&&insert<60,'wrong execution angle '+insert);
        }
      }
      return {words:g.completed,moves:[...moves],maxYaw:round(maxYaw),maxStep:round(maxStep),
        travel:Math.round(travel),insert:round(insert)};
    }
    const report={
      ability:run(0,[0]),energy:run(0,[1]),swap:run(0,[0,1,2,0,1,2],{guardHp:300}),
      boss:run(1,Array(12).fill(0)),slow:run(0,[0],{wait:true}),
      // With slower pursuit, the carrier screens the copper guard from
      // the wide insert. Killing the carrier first leaves a clear lane.
      screened:run(0,[0,1],{kill:true,screened:true}),
      buffered:run(0,[2,1],{kill:true}),salute:run(1,[0],{kill:true})
    };
    check(report.swap.moves.length>=5,'too few moves in actual combat');
    check(report.energy.travel<70&&report.swap.travel<180&&report.boss.travel<230,
      'unnecessary back-and-forth: '+JSON.stringify(report));
    return report;
  });
}
