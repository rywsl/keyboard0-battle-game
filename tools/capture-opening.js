// Playwright CLI + built render fixture. Capture only the live sky, not the
// title, controls or audio. Follow with node tools/encode-sky.mjs [ffmpeg].
async page=>{
  const results=[];
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('http://127.0.0.1:5187/render-fixture.html?arena&opening');
  await page.waitForFunction(()=>window.renderArena?.world.opening.sky.sky.value?.image?.naturalWidth);
  for(const [name,width,height] of [
    ['desktop',1920,1080],['wide',2160,1080],['laptop',1728,1080],
    ['compact',1440,1080]
  ]){
    await page.setViewportSize({width,height});
    const download=page.waitForEvent('download',{timeout:120000});
    const info=await page.evaluate(async name=>{
      const {world:w,game:g}=renderArena;
      const {renderer:r,pipeline:p}=w,canvas=r.domElement;
      w.resize();
      // Offline only: resolve four scene pixels into each delivered pixel
      // in addition to the game's own MSAA. Avoid a lossy JPEG intermediate.
      r.setPixelRatio(2);
      p.resize(innerWidth,innerHeight);
      const film=document.createElement('canvas');
      film.width=innerWidth;film.height=innerHeight;
      const ctx=film.getContext('2d',{alpha:false});
      if(canvas.width!==film.width*2||canvas.height!==film.height*2)throw Error('Invalid capture scale');
      p.reset();
      w.opening.clock=w.elapsed=w.portClock=0;
      const frames=[];
      for(let i=0;i<300;i++){
        w.update(g,i?1000/60:0);
        if(r.getContext().isContextLost())throw Error('Context lost at '+i);
        ctx.drawImage(canvas,0,0,film.width,film.height);
        frames.push(new Promise(resolve=>film.toBlob(resolve,'image/png')));
        if(i>=3&&!await frames[i-3])throw Error('Capture failed at '+(i-3));
      }
      const shots=await Promise.all(frames);
      if(shots.some(s=>!s))throw Error('Missing frames');
      const a=document.createElement('a');
      a.download=name+'.pngs';
      a.href=URL.createObjectURL(new Blob(shots,{type:'application/octet-stream'}));
      a.click();
      return {name,width:film.width,height:film.height,frames:shots.length,url:a.href};
    },name);
    await (await download).saveAs('output/playwright/'+name+'.pngs');
    await page.evaluate(url=>URL.revokeObjectURL(url),info.url);
    delete info.url;
    results.push(info);
  }
  return results;
}
