// With the local game and render fixture built, run in playwright-cli:
// run-code --filename tools/capture-opening.js
// Render the opening camera directly, without the DOM title, buttons or vignette.
async page=>{
  const results=[];
  await page.goto('http://127.0.0.1:5187/render-fixture.html?arena&opening');
  await page.waitForFunction(()=>window.renderArena?.world.opening.sky.sky.value?.image?.naturalWidth);
  for(const [name,width,height] of [
    ['wide',1024,512],['desktop',1024,576],['laptop',960,600],
    ['compact',800,600],['tablet',576,720],['phone',360,760]
  ]){
    await page.setViewportSize({width,height});
    const download=page.waitForEvent('download');
    const stats=await page.evaluate(async name=>{
      const {world,game}=renderArena;
      world.resize();
      world.opening.clock=0;
      world.update(game,0);
      const canvas=world.renderer.domElement;
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.79));
      if(blob?.type!=='image/webp')throw Error('WebP encoding unavailable');
      const a=document.createElement('a');
      a.download=name+'.webp';
      a.href=URL.createObjectURL(blob);
      a.click();
      return {name,width:canvas.width,height:canvas.height,bytes:blob.size};
    },name);
    await (await download).saveAs('assets/opening/'+name+'.webp');
    results.push(stats);
  }
  return results;
}
