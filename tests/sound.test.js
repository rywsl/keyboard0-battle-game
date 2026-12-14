import test from 'node:test';
import assert from 'node:assert/strict';
import {Sound} from '../src/sound.js';
import {CUE_GAP} from '../src/motion.js';

// A control graph only. No file loading, decoding, rendering or sample reads.
class Param {
  targets=[];
  cancelScheduledValues(){}
  setTargetAtTime(v){this.targets.push(v);this.value=v;}
  setValueAtTime(v){this.start=v;}
  exponentialRampToValueAtTime(v){this.end=v;}
}
class Node {
  frequency=new Param();
  gain=new Param();
  connect(to){this.to=to;}
  start(t){this.begin=t;}
  stop(t){this.stopAt=t;}
  disconnect(){this.to=null;}
}
class Context {
  currentTime=0;
  sampleRate=8000;
  destination=new Node();
  createOscillator(){return new Node();}
  createGain(){return new Node();}
  createBiquadFilter(){return new Node();}
  createBuffer(){return {copyToChannel(){}};}
  createBufferSource(){return new Node();}
}
class Clip {
  paused=true;
  constructor(url){this.url=url;}
  play(){this.paused=false;return Promise.resolve();}
  pause(){this.paused=true;}
}
function start(t,station=0){
  const {window,Audio}=globalThis;
  t.after(()=>Object.assign(globalThis,{window,Audio}));
  globalThis.window={AudioContext:Context};
  globalThis.Audio=Clip;
  const sound=new Sound();
  sound.unlock();sound.event({type:'reset',station});sound.event({type:'battle'});
  return sound;
}

test('one synth per session, two launch horns, one arrival, stronger final phase signal',t=>{
  const s=start(t),m=s.mix;
  s.unlock();s.unlock();assert.equal(s.mix,m);
  const cue=(type,count)=>{
    s.event({type,station:1,pattern:{count}});
    const notes=[...m.transients].filter(o=>o.type==='triangle').map(o=>[o.begin,o.frequency.start]);
    for(const o of m.transients)o.onended();
    return notes;
  };
  assert.equal(m.rumble.gain.value,.11);
  assert.deepEqual(cue('depart'),[[0,370],[CUE_GAP.depart/1000,494]]);
  assert.ok(m.motors[0].frequency.value>100);
  assert.deepEqual(cue('arrival'),[[0,880]]);
  assert.equal(m.motors[0].frequency.value,57);
  assert.equal(m.rumble.gain.value,.32);
  const first=cue('phase',2),last=cue('phase',3);
  assert.equal(first.length,2);assert.equal(last.length,2);
  assert.equal(first[1][0],CUE_GAP.phase/1000);
  assert.ok(last[0][1]>first[0][1]);
  assert.equal(m.transients.size,0);
});

test('continuous readings keep machinery and alarms ducked, including pause and a failed clip',t=>{
  const s=start(t,1),m=s.mix;
  s.say('ability',false);s.say('energy',true);
  const first=s.current;
  assert.equal(first.paused,false);
  assert.equal(m.ambience.gain.value,.22);
  assert.equal(m.alert.gain.value,.52);
  s.event({type:'phase',pattern:{count:2}});
  assert.equal(m.alert.gain.value,.52);
  const voices=[...m.transients];
  s.event({type:'paused'});
  assert.ok(first.paused&&m.master.gain.value===0&&voices.every(o=>o.stopAt===undefined));
  s.event({type:'battle'});assert.equal(first.paused,false);
  first.onended();assert.ok(s.current.url.endsWith('energyCrit.wav'));
  assert.deepEqual(m.ambience.gain.targets.slice(-2),[.22,.22]);
  s.current.onerror();
  assert.equal(s.current,null);assert.equal(m.ambience.gain.value,1);
  assert.equal(m.alert.gain.value,1);
});

test('mute, hidden tab and reset silence already scheduled signals; no stale alarm on retry',t=>{
  const s=start(t);
  s.event({type:'depart'});s.setHidden(true);
  assert.equal(s.mix.master.gain.value,0);assert.equal(s.mix.transients.size,0);
  s.event({type:'arrival',station:1});s.setHidden(false);
  assert.equal(s.mix.transients.size,0);assert.equal(s.mix.rumble.gain.value,.32);
  s.event({type:'word',word:'victory',perfect:true});
  const old=s.current;
  s.setEnabled(false);
  assert.ok(old.paused&&s.current===null&&s.mix.master.gain.value===0);
  s.event({type:'phase'});assert.equal(s.mix.transients.size,0);
  s.setEnabled(true);assert.equal(s.mix.master.gain.value,1);
  s.event({type:'dead'});assert.equal(s.mix.master.gain.value,0);
  s.event({type:'reset',station:0});s.event({type:'battle'});
  old.onended();
  assert.equal(s.mix.rumble.gain.value,.11);assert.equal(s.mix.transients.size,0);
});
