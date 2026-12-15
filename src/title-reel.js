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
  async start(){
    const v=this.video;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches||!v.canPlayType('video/mp4'))return;
    // Let <picture> pick a single crop for both assets.
    if(!this.still.currentSrc)return;
    v.muted=true;
    v.src=this.still.currentSrc.replace(/\.webp$/,'.mp4');
    // play() can resolve before the compositor has a frame. Keep the
    // matching WebP in front of the empty video surface until then.
    const decoded=v.requestVideoFrameCallback&&new Promise(resolve=>{
      const frame=(_,meta)=>{
        this.presented=meta.mediaTime;
        resolve(true);
        this.callback=v.requestVideoFrameCallback(frame);
      };
      this.callback=v.requestVideoFrameCallback(frame);
    });
    // A missing file or autoplay restriction must not gate WebGL.
    // On a cold browser the video decoder and the first compositor
    // callback can start hundreds of ms apart. Once data is decoded,
    // a late frame callback must not throw away a playable film.
    const started=await Promise.race([
      v.play().then(()=>true,()=>false),
      new Promise(resolve=>setTimeout(()=>{
        // A cold decoder may already have the file locally while waiting
        // for the first surface. Only extend the wait for buffered media.
        if(v.readyState>=1&&v.buffered.length)setTimeout(()=>resolve(false),650);
        else resolve(false);
      },550))
    ]);
    if(!started||!v.videoWidth){this.stop();return;}
    if(decoded)await Promise.race([decoded,nextFrame().then(nextFrame)]);
    this.playing=true;
    v.classList.add('playing');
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
    const v=this.video;
    if(this.callback!=null)v.cancelVideoFrameCallback(this.callback);
    if(v.hasAttribute('src')){
      v.pause();
      v.removeAttribute('src');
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
    const t=this.seconds(),v=this.video;
    const aspect=this.playing?v.videoWidth/v.videoHeight:this.still.naturalWidth/this.still.naturalHeight;
    if(aspect>0&&Number.isFinite(aspect))world.opening.cover={aspect,start:t};
    world.opening.clock=world.portClock=t;
    world.elapsed=t*1000;
    // No shutter history across the jump from the primer to the reel.
    world.pipeline.reset();
    world.update(game,0);
    field.classList.add('live');
    if(!world.reduced){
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
