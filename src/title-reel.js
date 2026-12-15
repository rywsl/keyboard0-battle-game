// The still, native video and WebGL view depict the same opening camera.
// Keep the video on the compositor while scene construction occupies JS.
export const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
const frameLength=1/60;

export class TitleReel {
  constructor(cover){
    this.cover=cover;
    this.still=cover.querySelector('img');
    this.video=cover.querySelector('video');
    this.presented=0;
    this.playing=false;
  }
  start(){
    const v=this.video;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches||!v.canPlayType('video/mp4'))return;
    v.muted=true;
    const show=()=>{
      if(this.stopped)return;
      this.playing=true;
      v.classList.add('playing');
    };
    // A compositor frame may arrive before, during or after the GPU primer.
    // Never wait for it, and never flash a late frame over the live scene.
    if(v.requestVideoFrameCallback){
      const frame=(_,meta)=>{
        if(this.stopped)return;
        this.presented=meta.mediaTime;
        if(!this.playing)show();
        this.callback=v.requestVideoFrameCallback(frame);
      };
      this.callback=v.requestVideoFrameCallback(frame);
    }
    v.play().then(()=>{
      if(!v.requestVideoFrameCallback)show();
    },()=>this.stop());
  }
  seconds(){
    if(!this.playing)return 0;
    const v=this.video;
    // After a long JS task the first video callback may still refer to
    // the old frame. Use the decoder clock only until callbacks catch up.
    if(this.callback!=null&&Math.abs(v.currentTime-this.presented)<frameLength*2)return this.presented;
    const end=Number.isFinite(v.duration)?Math.max(0,v.duration-frameLength):v.currentTime;
    return Math.min(v.currentTime,end);
  }
  stop(){
    if(this.stopped)return;
    this.stopped=true;
    const v=this.video;
    if(this.callback!=null)v.cancelVideoFrameCallback(this.callback);
    if(v.currentSrc||v.childElementCount){
      v.pause();
      v.replaceChildren();
      v.load();
    }
    this.playing=false;
  }
  async reveal(world,game,field){
    // A JS render return doesn't mean that the GPU has completed the
    // expensive all-mesh primer. Poll its fence without blocking playback.
    const gl=world.renderer.getContext();
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    gl.flush();
    await nextFrame();
    if(fence){
      while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)await nextFrame();
      gl.deleteSync(fence);
    }
    if(!this.playing)this.stop();
    const t=this.seconds(),v=this.video;
    const aspect=this.playing?v.videoWidth/v.videoHeight:this.still.naturalWidth/this.still.naturalHeight;
    if(aspect>0&&Number.isFinite(aspect))world.opening.cover={aspect,start:t};
    world.opening.clock=world.portClock=t;
    world.elapsed=t*1000;
    // No shutter history across the jump from the primer to the reel.
    world.pipeline.reset();
    world.update(game,0);
    field.classList.add('live');
    if(!world.reduced&&(this.playing||this.still.naturalWidth)){
      const fade=this.cover.animate([{opacity:1},{opacity:0}],{duration:120,easing:'ease-out',fill:'forwards'});
      let previous=t;
      do{
        await nextFrame();
        const now=this.seconds();
        if(now>previous){
          world.update(game,(now-previous)*1000);
          previous=now;
        }
      }while(fade.playState==='running');
    }
    this.cover.remove();
    this.stop();
  }
}
