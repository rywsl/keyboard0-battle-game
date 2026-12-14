import test from 'node:test';
import assert from 'node:assert/strict';
import {strikeClips,loadStrikes} from '../src/strike-clips.js';
import {Sound} from '../src/sound.js';
import {Combat} from '../src/combat.js';
import {CUE_GAP} from '../src/motion.js';

// A control graph only. No file loading, decoding, rendering or sample reads.
class Param {
  targets=[];
  cancelScheduledValues(){}
  setTargetAtTime(v){this.targets.push(v);this.value=v;}
  setValueAtTime(v){this.start=v;}
  linearRampToValueAtTime(v,t){this.linear=v;this.at=t;}
  exponentialRampToValueAtTime(v,t){assert.ok(v>0&&Number.isFinite(t));this.end=v;}
}
class Node {
  playbackRate=new Param();
  frequency=new Param();
  gain=new Param();
  Q=new Param();
  pan=new Param();
  connect(to){this.to=to;}
  start(t,offset){this.begin=t;this.offset=offset;}
  stop(t){this.stopAt=t;}
  disconnect(){this.to=null;}
}
class Context {
  currentTime=0;
  sampleRate=16000;
  destination=new Node();
  createOscillator(){return new Node();}
  createGain(){return new Node();}
  createStereoPanner(){return new Node();}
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
  sound.loading=Promise.resolve();
  for(const id of strikeClips)sound.bank.set(id,{buffer:{id,duration:.22},gain:1});
  sound.unlock();sound.event({type:'reset',station});sound.event({type:'battle'});
  return sound;
}

test('one synth per session, two launch horns, one arrival, stronger final phase signal',t=>{
  const s=start(t),m=s.mix;
  s.unlock();s.unlock();assert.equal(s.mix,m);
  const cue=(type,count)=>{
    s.event({type,station:1,pattern:{count}});
    const notes=[...m.transients.keys()].filter(o=>o.type==='triangle').map(o=>[o.begin,o.frequency.start]);
    for(const o of m.transients.keys())o.onended();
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
  assert.equal(m.effects.gain.value,.62);
  assert.equal(m.alert.gain.value,.52);
  s.event({type:'phase',pattern:{count:2}});
  assert.equal(m.alert.gain.value,.52);
  const voices=[...m.transients.keys()];
  s.event({type:'paused'});
  assert.ok(first.paused&&m.master.gain.value===0&&voices.every(o=>o.stopAt===undefined));
  s.event({type:'battle'});assert.equal(first.paused,false);
  first.onended();assert.ok(s.current.url.endsWith('energyCrit.wav'));
  assert.deepEqual(m.ambience.gain.targets.slice(-2),[.22,.22]);
  s.current.onerror();
  assert.equal(s.current,null);assert.equal(m.ambience.gain.value,1);
  assert.equal(m.alert.gain.value,1);
  assert.equal(m.effects.gain.value,1);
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

// Drive the real combat clock; inspect node scheduling only.
function encounter(t){
  const s=start(t),m=s.mix,g=new Combat(()=>.31,()=>.99),log=[];
  g.start();
  function step(ms,letters=''){
    for(const c of letters)g.input(c);
    g.step(ms);
    for(const e of g.events){
      s.context.currentTime=e.t/1000;
      const before=new Set(m.transients.keys());
      s.event(e);
      const voices=[...m.transients.keys()].filter(n=>!before.has(n));
      if(voices.length)log.push({type:e.type,t:e.t,bot:e.bot,voices});
    }
    g.events.length=0;
  }
  step(0);
  return {s,m,g,log,step};
}

test('sword wind precedes contact, alternate strokes pan oppositely and a word adds no bass hit',t=>{
  const {s,m,log,step}=encounter(t);
  step(167,'ability');
  assert.equal(log.length,1);
  const [wind]=log[0].voices;
  assert.equal(wind.buffer.id,'B-swing');
  const first=wind.to;
  assert.equal(first.to.pan.start,-first.to.pan.linear);
  assert.ok(wind.stopAt>.168);
  assert.equal(first.to.to,m.effects);
  step(1);
  const hit=log.at(-1);
  assert.equal(hit.type,'hit');
  assert.equal(hit.voices[0].buffer.id,'B-cut');
  step(132);
  const lift=log.at(-1).voices[0].to;
  assert.equal(lift.to.pan.start,-first.to.pan.start);
  step(1200);
  assert.deepEqual(log.flatMap(e=>e.voices.map(v=>v.buffer.id)),[
    'B-swing','B-cut','B-swing','B-lift','B-swing','B-cut','A-swing','A-finish']);
  assert.equal(log[5].voices[0].playbackRate.value,.91);
  assert.equal(log[7].voices[0].to.gain.value,1.38);
  assert.deepEqual(log.map(x=>x.type),Array(4).fill(['action','hit']).flat());
  assert.ok(s.current.url.endsWith('abilityCrit.wav'));
  for(const n of m.transients.keys())n.onended();
  assert.equal(m.transients.size,0);
  assert.equal(first.to,null);
});

test('turning an unspent strike into a guard stops its swish without a phantom hit',t=>{
  const {log,step}=encounter(t);
  step(1700);step(30,'pro');
  assert.ok(log[0].voices.every(n=>n.stopAt===undefined));
  step(270);
  assert.deepEqual(log.map(e=>e.type),['action','enemySwing','enemyContact','counter']);
});

test('parry rings only once at contact, followed by a separate counter slash and cut',t=>{
  const {log,step}=encounter(t);
  step(1800);
  step(199,'protect');
  assert.deepEqual(log.map(x=>x.type),['enemySwing']);
  step(1);
  assert.deepEqual(log.map(x=>[x.type,x.t]),[['enemySwing',1730],['enemyContact',2000],['counter',2000]]);
  assert.deepEqual(log.flatMap(e=>e.voices.map(v=>v.buffer.id)),['B-swing','B-guard','B-swing']);
  assert.equal(log[2].voices[0].playbackRate.value,168/110);
  step(110);
  assert.equal(log.at(-1).voices[0].buffer.id,'B-cut');
  assert.equal(log.at(-1).type,'hit');
  assert.equal(log.at(-1).t,2110);
});

test('beam tracks actual charge, visible release and discharge across a pause; damage is not replayed',t=>{
  const {m,g,log,step}=encounter(t);
  const beamAt=g.bots[1].due;
  step(beamAt-271);
  assert.deepEqual(log.map(x=>x.type),['enemySwing','enemyContact','enemySwing','enemyContact','windup']);
  assert.equal(log[1].voices[0].buffer.id,'A-armor');
  assert.equal(log[4].voices[0].buffer.id,'C-charge');
  g.pause();step(1000);
  assert.equal(m.transients.size,0);
  g.pause();step(1);
  const beam=log.at(-1);
  assert.equal(beam.type,'enemySwing');
  assert.equal(beam.t,g.bots[1].attack.swing);
  assert.equal(beam.voices[0].buffer.id,'C-pulse');
  step(270);
  assert.equal(log.at(-1).type,'enemyContact');
  assert.equal(log.at(-1).t,beamAt);
  assert.deepEqual(log.at(-1).voices.map(v=>v.buffer.id),['C-arc']);
  step(g.bots[1].pattern.interval);
  assert.deepEqual(log.filter(x=>x.bot===g.bots[1]).slice(-3).map(x=>x.type),['windup','enemySwing','enemyContact']);
});

test('shield catches a beam once while a sword striking the ranged guard still cuts metal',t=>{
  const {s,g,log,step}=encounter(t);
  const beamAt=g.bots[1].due;
  step(beamAt-250);
  step(250,'energy');
  const flash=log.find(x=>x.type==='enemyContact'&&x.t===beamAt);
  assert.deepEqual(flash.voices.map(v=>v.buffer.id),['C-arc','B-guard']);
  step(110);
  const hit=log.at(-1);
  assert.equal(hit.type,'hit');
  assert.equal(hit.voices[0].buffer.id,'B-cut');
  s.setEnabled(false);
  assert.equal(s.mix.transients.size,0);
  step(1200);
  assert.equal(log.at(-1),hit);
});

test('a guard destroyed while charging never releases a phantom beam',t=>{
  const {g,log,step}=encounter(t);
  step(g.bots[1].due-500);
  g.bots[1].hp=1;g.bots[1].word='flight';
  step(1550,'flight');
  const charge=log.find(e=>e.type==='windup');
  assert.ok(charge.voices.every(n=>n.stopAt===undefined));
  assert.ok(log.find(e=>e.type==='hit').voices.every(n=>n.stopAt>0));
  assert.ok(!log.some(e=>e.type==='enemySwing'&&e.bot===g.bots[1]));
});

test('a pulse that misses still fires, with jet motion but without a discharge or a counter',t=>{
  const {g,log,step}=encounter(t);
  g.roll=()=>0;
  const beamAt=g.bots[1].due;
  step(beamAt-250);
  step(250,'energy');
  assert.equal(g.bots[1].attack.contacted,true);
  assert.ok(g.bots[1].attack.miss);
  assert.deepEqual(log.filter(e=>e.t>=beamAt-270).map(e=>e.type),['enemySwing','action']);
  assert.equal(log.at(-1).voices.length,1);
  assert.equal(g.life,70);
});

test('a corrected word never switches to the critical kit',t=>{
  const {log,step}=encounter(t);
  step(1200,'axbility');
  assert.deepEqual(log.slice(-2).map(e=>e.voices[0].buffer.id),['B-swing','B-finish']);
});

test('a missing sample falls back immediately; late decoding never replays a strike',async t=>{
  const s=start(t),bank=s.bank;
  bank.clear();
  t.mock.method(globalThis,'fetch',async url=>({ok:!url.includes('B-cut'),arrayBuffer:async()=>null}));
  const warn=t.mock.method(console,'warn',()=>{});
  const pending=loadStrikes({decodeAudioData:async()=>({sampleRate:16000,getChannelData:()=>[2,2]})},bank);
  s.event({type:'hit',index:1});
  await pending;
  assert.equal(warn.mock.callCount(),1);
  assert.equal(bank.size,strikeClips.length-1);
  assert.equal(bank.get('B-lift').gain,1);
  assert.equal(s.mix.transients.size,1);
  assert.equal([...s.mix.transients.keys()][0].buffer,s.mix.pressure.buffer);
});

test('boss skills layer only at release/contact, with crossed pans and distinct elemental tails',t=>{
  const {g,log,step}=encounter(t);
  const pattern=(hp,count)=>{
    log.length=0;
    g.reset(1);g.start(1);
    const b=g.bots[0];
    b.hp=hp;g.phase(b);
    step(b.due+(count-1)*b.pattern.interval);
    return type=>log.filter(e=>e.type===type).map(e=>e.voices.filter(n=>n.buffer?.id));
  };
  const names=arr=>arr.map(nodes=>nodes.map(n=>n.buffer.id));
  const rift=pattern(1380,1);
  assert.deepEqual(names(rift('enemyContact')),[['blast','blast','fire','A-armor']]);
  assert.equal(rift('enemyContact')[0][2].begin,2.072);
  const cross=pattern(897,2);
  const cuts=cross('enemySwing');
  assert.equal(cuts.length,2);
  assert.equal(cuts[0][1].to.to.pan.start,-cuts[1][1].to.to.pan.start);
  assert.deepEqual(names(cross('enemyContact')),[['A-armor'],['A-armor']]);
  const overload=pattern(414,3);
  assert.deepEqual(names(overload('enemyContact')),[
    ['discharge','A-armor'],['discharge','A-armor'],['blast','blast','fire','A-armor']]);
});

test('dodging a rift still ignites the deck without an armor hit',t=>{
  const {g,log,step}=encounter(t);
  g.reset(1);g.start(1);
  step(1800);step(200,'vic');
  assert.equal(g.life,100);
  assert.deepEqual(log.find(e=>e.type==='enemyContact').voices.map(v=>v.buffer.id),['blast','blast','fire']);
});

test('a guard vents once and the Regent detonates in three stages, even while settling into return',t=>{
  const {s,m,g,log,step}=encounter(t);
  for(const station of [0,1]){
    log.length=0;
    g.reset(station);g.start(station);
    const b=g.bots[0];
    b.hp=1;
    step(1140,b.word);
    const cut=log.filter(e=>e.type==='hit').at(-1);
    const end=log.find(e=>e.type==='execution');
    assert.ok(end&&cut.t===end.t);
    const beats=end.voices.filter(n=>n.buffer.id==='blast');
    assert.deepEqual(beats.map(n=>Math.round(n.begin*1000-end.t)),station?[44,303,607]:[42]);
    assert.equal(end.voices.at(-1).buffer.id,'fire');
    assert.ok(end.voices.every(n=>n.to.to===m.effects||n.to.to.to===m.effects));
    assert.ok(cut.voices[0].stopAt>0);
    assert.ok(end.voices.every(n=>n.stopAt>0));
    if(station){
      assert.equal(g.mode,'battle');
      step(800);
      assert.equal(g.mode,'return');
      assert.ok(end.voices.every(n=>n.stopAt>0));
      s.setEnabled(false);
    }else{
      g.pause();step(0);
    }
    assert.ok(end.voices.every(n=>n.stopAt===undefined));
    assert.equal(m.transients.size,0);
  }
});
