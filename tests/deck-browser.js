// Run on the built render fixture. Hold everything but the camera fixed.
async page=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.setViewportSize({width:1280,height:720});
  await page.goto('http://127.0.0.1:5187/render-fixture.html?arena&opening');
  await page.waitForFunction(()=>window.renderReady);
  const result=await page.evaluate(()=>{
    const {world:w,game:g}=renderArena;
    g.start(0,{exploration:true});
    for(const event of g.events)w.event(event,g);
    g.events.length=0;
    g.step(16);w.update(g,16);
    const {renderer,camera,pipeline}=w,gl=renderer.getContext(),info=renderer.info;
    info.autoReset=false;
    const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
    function capture(){
      info.reset();pipeline.render(16.667);
      const pixels=new Uint8Array(width*height*4);
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      return pixels;
    }
    pipeline.motion.active=false;
    const a=capture();
    function difference(b){
      let n=0,big=0,total=0,max=0;
      for(let y=0;y<height*.43;y++)for(let x=0;x<width;x++){
        if(x>width*.34&&x<width*.66)continue;
        const i=(y*width+x)*4,d=Math.abs(a[i+1]-b[i+1]);
        if(d>8)big++;
        total+=d;n++;max=Math.max(max,d);
      }
      return {n,big,mean:total/n,max};
    }
    const still=difference(capture());
    camera.position.x+=.0005;
    const shift=difference(capture());
    camera.position.x-=.0005;
    pipeline.motion.active=true;capture();capture();
    return {still,shift,draws:info.render.calls,triangles:info.render.triangles};
  });
  await page.screenshot({path:'output/playwright/deck.png'});
  if(errors.length)throw Error(errors.join(';'));
  if(result.still.max>1)throw Error('unstable static frame '+JSON.stringify(result));
  return result;
}
