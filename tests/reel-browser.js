// Real compositor video vs. the first aligned WebGL frame. Use a new page
// per case so interception of play() and animate() stays in this test only.
async page=>{
  const home='http://127.0.0.1:5187/',results=[];
  for(const [name,width,height,mode] of [
    ['desktop',1920,1080],['wide',1680,720],['laptop',1440,900],['compact',880,600],
    ['desktop',1280,720,'train'],
    ['desktop',1280,720,'blocked'],['desktop',1280,720,'reduce']
  ]){
    const tab=await page.context().newPage();
    const videos=new Set(),errors=[];
    tab.on('request',req=>{if(req.url().endsWith('.mp4'))videos.add(req.url());});
    tab.on('pageerror',e=>errors.push(e.message));
    try{
      await tab.emulateMedia({reducedMotion:mode==='reduce'?'reduce':'no-preference'});
      await tab.setViewportSize({width,height});
      await tab.addInitScript(mode=>{
        const l=window.testReel={},time=()=>Math.round(performance.now());
        // A queued "playing" event may run after the GPU fence. Record the
        // actual frame presented to the compositor, not the event delivery.
        const proto=HTMLVideoElement.prototype,request=proto.requestVideoFrameCallback;
        proto.requestVideoFrameCallback=function(cb){
          return request.call(this,(t,meta)=>{l.firstFrame??=time();cb(t,meta);});
        };
        // Simulate a slow GPU, not a slow texture: the latter must no
        // longer hold the reel open once the first frame is available.
        if(mode==='train'){
          const gl=WebGL2RenderingContext.prototype,wait=gl.clientWaitSync;
          gl.clientWaitSync=function(...args){
            if(time()<4500&&(!l.playing||time()-l.playing<2800))return this.TIMEOUT_EXPIRED;
            return wait.apply(this,args);
          };
        }
        if(mode==='blocked')HTMLVideoElement.prototype.play=()=>Promise.reject(new DOMException('Blocked','NotAllowedError'));
        document.addEventListener('playing',e=>{
          if(e.target instanceof HTMLVideoElement){
            l.playing??=time();
            l.plays=(l.plays??0)+1;
          }
        },true);
        const context=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(k,...args){
          if(k==='webgl2'&&!l.gl)l.gl=time();
          return context.call(this,k,...args);
        };
        const animate=Element.prototype.animate;
        Element.prototype.animate=function(...args){
          if(this.classList.contains('poster')){
            const cv=document.querySelector('.field canvas'),v=this.querySelector('video');
            l.fade=time();
            if(v.videoWidth&&v.matches('.playing')){
              l.t=v.currentTime;l.muted=v.muted;
              l.size=[v.videoWidth,v.videoHeight];
              l.dropped=v.getVideoPlaybackQuality().droppedVideoFrames;
              const w=innerWidth,h=innerHeight,zoom=Math.max(w/v.videoWidth,h/v.videoHeight);
              const c=document.createElement('canvas');c.width=w;c.height=h;
              const ctx=c.getContext('2d',{willReadFrequently:true});
              ctx.drawImage(v,(w-v.videoWidth*zoom)/2,(h-v.videoHeight*zoom)/2,v.videoWidth*zoom,v.videoHeight*zoom);
              const video=ctx.getImageData(0,0,w,h).data;
              ctx.drawImage(cv,0,0,w,h);
              const live=ctx.getImageData(0,0,w,h).data;
              let sum=0,over=0,n=0;
              for(let i=0;i<live.length;i+=4){
                // Omit the interactive flight console, which is never recorded.
                const y=i/4/w;
                if(y>h*.6&&y<h*.83&&i/4%w<w*.45)continue;
                const d=Math.abs(video[i+1]-live[i+1]);
                sum+=d;over+=+(d>32);n++;
              }
              l.delta=+(sum/n).toFixed(3);l.pct=+(100*over/n).toFixed(3);
            }
          }
          return animate.apply(this,args);
        };
      },mode);
      await tab.goto(home);
      await tab.waitForSelector('.field.live:not(:has(.poster))');
      const l=await tab.evaluate(()=>window.testReel);
      const check=(ok,why)=>{if(!ok)throw Error(why+' '+name+' '+mode+' '+JSON.stringify(l));};
      if(mode==='reduce'||mode==='blocked'){
        check(!l.playing&&!l.t&&(mode!=='reduce'||!videos.size),'video fallback');
        await tab.keyboard.press('Enter');
        await tab.waitForSelector('.field[data-mode=explore]',{timeout:5000});
      }else{
        check(videos.size===1&&videos.has(home+'opening/'+name+'.mp4'),'wrong clip');
        check(l.muted&&l.firstFrame<=l.fade&&l.gl<l.fade&&l.t>(mode==='train'?2.7:0)&&l.t<5,'playback');
        check(l.delta<8&&l.pct<3,'frame discontinuity');
      }
      check(!errors.length,errors.join('; '));
      results.push({name,mode,...l});
    }finally{await tab.close();}
  }
  return results;
}
