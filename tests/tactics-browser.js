// Only the separately built arena can control the clock and tactical rolls.
async page=>{
  const errors=[],shots={};
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text());});
  await page.setViewportSize({width:960,height:540});
  await page.goto(new URL('/render-fixture.html?arena',page.url()).href);
  await page.waitForFunction(()=>window.renderReady);
  await page.evaluate(()=>{
    const {world:w,game:g}=renderArena;
    const draw=w.pipeline.render.bind(w.pipeline);
    const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
    const pt=p=>[p.x,p.z].map(v=>Math.round(v*100)/100);
    window.beginFight=station=>{
      g.reset(station);g.start(station);g.roll=()=>.08;
    };
    window.frame=(at,letters)=>{
      for(const c of letters)if(!g.input(c))throw Error('key '+c);
      while(g.time<at){
        const dt=Math.min(16,at-g.time);
        g.step(dt);
        for(const e of g.events)w.event(e,g);
        g.events.length=0;
        w.pipeline.render=at-g.time<20?draw:()=>{};
        w.update(g,dt);
        if(g.mode!=='battle')throw Error('unexpected '+g.mode);
        if(w.director.angle>Math.PI/6)throw Error('camera turned with pilot');
        if(g.time<700)continue;
        if(dist(g.hero,w.hero.root.position)>.001)throw Error('pilot snapped back');
        for(const b of g.living){
          if(dist(b.position,w.foes[b.id].root.position)>.001)throw Error('render-only enemy');
          const [x,y]=w.head(b);
          if(x<10||x>innerWidth-10||y<0||y>innerHeight)throw Error('offscreen at '+g.time+': '+[b.id,x,y]);
        }
      }
      const f=g.bots[0],a=f.attack;
      return {hero:pt(g.hero),crew:g.bots.map(b=>pt(b.position)),lock:g.lock?.id,hp:g.life,
        pose:w.director.shot,evade:a?.miss&&pt(a.miss),floor:pt(w.skills.floor),
        armor:w.foes[3].armor.value,jet:w.jets.mesh.visible,shield:w.shield.visible,
        gait:w.foes[0].gait?.amount,angle:w.director.angle,health:f.hp};
    };
  });
  const check=(ok,why)=>{if(!ok)throw Error(why+' '+JSON.stringify(shots));};
  const begin=station=>page.evaluate(n=>beginFight(n),station);
  const shot=async(name,at,keys='')=>{
    const s=shots[name]=await page.evaluate(([t,k])=>frame(t,k),[at,keys]);
    await page.screenshot({path:'output/playwright/tactics-'+name+'.png'});
    return s;
  };
  await begin(0);
  const side=await shot('flank',1530,'p');
  check(side.lock===2&&side.crew[0][0]<side.hero[0]-2&&side.gait>.2,'no flanking step');
  const prior=await shot('rear',1800);
  const slip=await shot('slip',1950,'ro');
  check(slip.pose==='slip'&&!slip.shield&&slip.jet&&slip.lock===2,'guard instead of a jet dodge');
  const clear=await shot('clear',2080);
  check(clear.hp===100&&clear.health===230&&String(clear.evade)===String(prior.hero),'phantom counter');
  await shot('pursuit',2320,'tect');
  await begin(0);
  const before=await shot('cut',170,'a');
  const after=await shot('skid',315);
  check(Math.hypot(...before.crew[0].map((n,i)=>n-after.crew[0][i]))>.4,'no skid');
  await begin(1);
  const wind=await shot('armor',1430);
  const hit=await shot('absorb',1650,'vic');
  check(wind.armor>.7&&hit.armor>.7&&hit.health===1368,'armor');
  const start=await shot('aim',1800);
  const miss=await shot('rift',2030,'to');
  check(miss.hp===100&&!miss.shield&&!miss.armor&&String(miss.floor)===String(start.hero),'rift followed pilot');
  check(Math.hypot(...miss.hero.map((n,i)=>n-miss.floor[i]))>2.4,'short escape');
  await page.setViewportSize({width:390,height:820});
  await page.evaluate(()=>renderArena.world.resize());
  await begin(0);
  const compact=await shot('compact',1700,'p');
  check(compact.crew[0][0]<-4,'compact flanking disabled');
  check(!errors.length,errors.join('\n'));
  return {shots,errors};
}
