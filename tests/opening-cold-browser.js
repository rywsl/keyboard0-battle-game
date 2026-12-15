// Run in a fresh browser process; measure the real title, not the arena fixture.
// Timing varies by GPU. Program links and first-use allocations are deterministic.
async page=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('X3595'))errors.push(m.text());});
  await page.addInitScript(()=>{
    const gl=WebGL2RenderingContext.prototype;
    const plates=new WeakSet(),programs=new WeakSet();
    let active=false;
    const log=window.startup={armor:[],links:[],buffers:0,bytes:0,vaos:0,frames:[]};
    function trace(name,record){
      const orig=gl[name];
      gl[name]=function(...args){
        const now=performance.now(),result=orig.apply(this,args);
        record(args,now,performance.now()-now);
        return result;
      };
    }
    trace('shaderSource',([shader,text])=>{if(text.includes('attribute vec3 alloy;'))plates.add(shader);});
    trace('attachShader',([program,shader])=>{if(plates.has(shader))programs.add(program);});
    trace('linkProgram',(_,t)=>{if(active)log.links.push(Math.round(t-log.start));});
    trace('getProgramInfoLog',([program],t,wait)=>{
      if(programs.has(program))log.armor.push({intro:active,at:Math.round(t-(log.start||0)),wait:Math.round(wait)});
    });
    trace('bufferData',([,data])=>{if(active){log.buffers++;log.bytes+=data.byteLength||0;}});
    trace('createVertexArray',()=>{if(active)log.vaos++;});
    document.addEventListener('click',e=>{
      if(!e.target.matches('[data-start]'))return;
      const field=document.querySelector('.field');
      const requested=performance.now();
      let last;
      const intro=()=>{
        if(field.dataset.mode!=='intro'||active)return;
        observer.disconnect();
        last=log.start=performance.now();
        log.queued=Math.round(last-requested);
        active=true;
        requestAnimationFrame(sample);
      };
      function sample(){
        const t=performance.now();
        log.frames.push(t-last);last=t;
        if(field.dataset.mode==='explore'){
          active=false;
          log.elapsed=Math.round(t-log.start);
        }else requestAnimationFrame(sample);
      }
      // An early click may precede WebGL construction. Report this time
      // separately and measure resources for the actual visible descent.
      const observer=new MutationObserver(intro);
      observer.observe(field,{attributes:true,attributeFilter:['data-mode']});
      intro();
    });
  });
  const run=async(width,height)=>{
    await page.setViewportSize({width,height});
    await page.goto('http://127.0.0.1:5187/');
    await page.locator('[data-start]').click();
    await page.waitForFunction(()=>window.startup?.elapsed>0,null,{timeout:6000});
    return page.evaluate(()=>{
      const {frames,start,...log}=startup;
      const sorted=frames.slice().sort((a,b)=>a-b);
      let t=0,descentMax=0;
      for(const dt of frames){
        if(t<1000&&t+dt>=500)descentMax=Math.max(descentMax,dt);
        t+=dt;
      }
      return {...log,count:frames.length,p95:Math.round(sorted[Math.floor(frames.length*.95)]),
        max:Math.round(sorted.at(-1)),descentMax:Math.round(descentMax)};
    });
  };
  await page.emulateMedia({reducedMotion:'no-preference'});
  const results=[await run(1280,720),await run(1280,720),await run(1440,900)];
  for(const result of results){
    if(result.links.length||result.vaos||result.buffers||!result.armor.length||result.armor.some(p=>p.intro)){
      throw Error('Cold resources during tilt: '+JSON.stringify(result));
    }
  }
  if(errors.length)throw Error(errors.join('; '));
  return results;
}
