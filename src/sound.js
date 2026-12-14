// Local clips only. Each reading finishes before the next starts.
export class Sound {
  enabled=true;
  current=null;
  queue=[];
  unlock(){
    if(!this.enabled||!window.AudioContext)return;
    this.context??=new AudioContext();
    if(this.context.state==='suspended')this.context.resume().catch(()=>{});
  }
  stop(){
    this.current?.pause();
    this.current=null;
    this.queue=[];
  }
  say(word,crit,onstart,onend){
    if(!this.enabled)return;
    this.queue.push({word,crit,onstart,onend});
    this.play();
  }
  play(){
    if(this.current||!this.queue.length)return;
    const {word,crit,onstart,onend}=this.queue.shift();
    const clip=new Audio('./voice/'+word+(crit?'Crit':'')+'.wav');
    this.current=clip;
    clip.volume=.9;
    const done=()=>{
      if(clip!==this.current)return;
      this.current=null;
      onend?.();
      this.play();
    };
    clip.onended=clip.onerror=done;
    onstart?.();
    clip.play().catch(done);
  }
  tone(hz,duration,volume,delay=0,sweep=.78){
    const ctx=this.context;
    if(!this.enabled||!ctx)return;
    const o=ctx.createOscillator(),amp=ctx.createGain(),t=ctx.currentTime+delay;
    o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*sweep,t+duration);
    amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(volume,t+.005);
    amp.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(amp);amp.connect(ctx.destination);o.start(t);o.stop(t+duration+.005);
  }
  event(e){
    if(e.type==='reset'){this.stop();return;}
    if(e.type==='damage')this.tone(127,.24,.11,0,.32);
    if(e.type==='miss')this.tone(153,.12,.065,0,.44);
    if(e.type==='parry'){this.tone(920,.18,.065);this.tone(1220,.16,.04,.045);}
    if(e.type==='action')this.tone(490+e.index*76,.085,.034);
    if(e.type==='hit'){this.tone(e.counter?210:175,.12,.09,0,.36);}
    if(e.type==='word'){
      this.tone(180,.3,.14,0,.21);this.tone(740,.23,.069,.02,1);
      if(e.perfect){this.tone(988,.28,.06,.052,1);this.tone(1480,.32,.037,.087,1);}
      this.say(e.word,e.perfect);
    }
  }
}
