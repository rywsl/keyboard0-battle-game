// Exercise the absolute reel clock on the same geometry used by the title.
async page=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  await page.setViewportSize({width:1600,height:900});
  await page.goto('http://127.0.0.1:5187/render-fixture.html?arena&opening');
  await page.waitForFunction(()=>window.renderArena?.world.opening.sky.sky.value?.image?.naturalWidth);
  const result=await page.evaluate(()=>{
    const {world:w,game:g}=renderArena,{root}=w.opening;
    const check=(ok,why)=>{if(!ok)throw Error(why);};
    const pick=name=>{
      const object=root.getObjectByName(name);
      check(object,'missing '+name);
      return object;
    };
    for(const name of ['Maintenance skins','Bridge glazing','Cryogenic vessel']){
      const m=pick(name);
      check(m.material.map.image.width>=1024&&m.material.map.generateMipmaps,'cladding '+name);
    }
    const outer=pick('Mooring locks'),inner=pick('Induction race'),dish=pick('Azimuth drive');
    const hull=pick('Cabin 1'),train=pick('Ore express'),load=pick('Cargo cradle');
    const at=t=>{
      w.opening.clock=w.portClock=t;w.elapsed=1000*t;
      w.pipeline.reset();w.update(g,0);
      return [outer.rotation.z,inner.rotation.z,dish.rotation.y,hull.matrixWorld.elements[12],
        train.position.x,load.position.y,...w.camera.matrixWorld.elements];
    };
    const a=at(0),b=at(4);
    check(b[0]>a[0]&&b[1]<a[1],'counterrotation');
    check(b.slice(2,6).every((n,i)=>Math.abs(n-a[i+2])>.2),'stationary machinery');
    check(train.visible&&b[4]===0,'wrong arrival');
    at(11);check(!train.visible,'turnaround exposed');
    at(18);check(train.visible&&train.rotation.y===Math.PI,'reverse run');
    check(at(4).every((n,i)=>Math.abs(n-b[i])<1e-6),'absolute clock drifted');
    return {time:4,ring:b.slice(0,2),train:b[4]};
  });
  await page.screenshot({path:'output/playwright/harbor-express.png'});
  if(errors.length)throw Error(errors.join('; '));
  return result;
}
