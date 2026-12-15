import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {banks,unpack,loadScore} from '../src/sound-bank.js';
import sources from '../tools/pixabay.json' with {type:'json'};
import {Sound} from '../src/sound.js';
import {Combat} from '../src/combat.js';
import {CUE_GAP} from '../src/motion.js';

function packed(name){
  return Uint8Array.from(readFileSync(new URL('../assets/score/'+name+'.bank',import.meta.url))).buffer;
}
test('every game cue has a Pixabay source and a separate interval in one of the shipped banks',()=>{
  const used=new Set();
  for(const name of banks){
    const {table,audio}=unpack(packed(name));
    assert.ok(audio.byteLength>100000);
    let end=0;
    for(const [id,[start,duration]] of Object.entries(table)){
      const original=sources.find(s=>s.key===id&&s.bank===name);
      assert.match(original.url,/^https:\/\/pixabay\.com\/(sound-effects|music)\/.+-\d+\/$/);
      assert.match(original.sha256,/^[a-f0-9]{64}$/);
      assert.ok(start>end&&duration>0&&duration<=original.length);
      assert.ok(!used.has(id));used.add(id);end=start+duration;
    }
  }
  assert.equal(used.size,sources.length);
});

// A control graph only. No decoding, rendering or sample reads.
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
  createGain(){return new Node();}
  createStereoPanner(){return new Node();}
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
  for(const name of banks){
    for(const [id,[offset,duration]] of Object.entries(unpack(packed(name)).table)){
      sound.bank.set(id,{buffer:{id},offset,duration});
    }
  }
  sound.unlock();sound.event({type:'reset',station});sound.event({type:'battle'});
  return sound;
}

test('one mixer per session, two launch horns, one arrival, stronger final phase signal',t=>{
  const s=start(t),m=s.mix;
  s.unlock();s.unlock();assert.equal(s.mix,m);
  const cue=(type,count)=>{
    s.event({type,station:1,pattern:{count}});
    const notes=[...m.transients.keys()].map(o=>[o.begin,o.playbackRate.value,o.buffer.id]);
    for(const o of m.transients.keys())o.onended();
    return notes;
  };
  assert.deepEqual([...m.loops.keys()],['mill','skirmish']);
  assert.deepEqual(cue('depart'),[[0,1,'chime'],[CUE_GAP.depart/1000,1,'chime']]);
  assert.deepEqual([...m.loops.keys()],['cart','tunnel']);
  const cart=m.loops.get('cart');
  assert.deepEqual(cue('arrival'),[[0,.96,'chime']]);
  assert.equal(cart,m.loops.get('cart'));
  assert.deepEqual([...m.loops.keys()],['cart','furnace']);
  s.event({type:'battle'});
  assert.deepEqual([...m.loops.keys()],['furnace','regent']);
  const first=cue('phase',2),last=cue('phase',3);
  assert.equal(first.length,2);assert.equal(last.length,2);
  assert.equal(first[1][0],CUE_GAP.phase/1000);
  assert.ok(last[0][1]>first[0][1]);
  assert.equal(last[0][2],'alarm');
  assert.equal(m.transients.size,0);
});

test('five different recordings follow exploration, rally, fight and boarding on both maps',t=>{
  const s=start(t),m=s.mix,seen=new Set();
  const at=(type,bed,id)=>{
    s.event({type});
    assert.deepEqual([...m.loops.keys()],[bed,id]);
    const loop=m.loops.get(id);
    assert.equal(loop.level.to,m.music);
    assert.equal(m.loops.get(bed).level.to,m.ambience);
    assert.equal(loop.source.loopEnd,loop.source.loopStart+s.bank.get(id).duration);
    const cue=sources.find(c=>c.key===id);
    assert.ok(cue.url.includes('/music/'));
    seen.add(cue.sha256);
    // A whole number of bars to the nearest millisecond.
    const bar=240/cue.bpm;
    assert.ok(Math.abs(loop.duration-Math.round(loop.duration/bar)*bar)<.001);
    return loop.source;
  };
  s.event({type:'reset',station:0});
  assert.equal(m.loops.size,0);
  const outpost=at('intro','mill','outpost');
  assert.equal(outpost,at('explore','mill','outpost'));
  s.context.currentTime=10;
  const fight=at('alert','mill','skirmish');
  assert.ok(outpost.stopAt>fight.begin&&outpost.stopAt<=fight.begin+1);
  assert.equal(outpost.to.gain.value,0);
  assert.equal(fight,at('battle','mill','skirmish'));
  const win=at('cleared','mill','victory');
  assert.equal(win,at('return','mill','victory'));
  assert.equal(win,at('won','mill','victory'));
  s.event({type:'depart'});
  assert.deepEqual([...m.loops.keys()],['cart','tunnel']);
  s.event({type:'arrival',station:1});
  const furnace=m.loops.get('furnace');
  s.event({type:'reset',station:1,transfer:true});
  at('explore','furnace','forge');
  assert.equal(m.loops.get('furnace'),furnace);
  const boss=at('alert','furnace','regent');
  assert.equal(boss,at('battle','furnace','regent'));
  s.event({type:'phase',pattern:{count:3}});
  assert.equal(boss,m.loops.get('regent').source);
  const ending=at('cleared','furnace','victory');
  assert.equal(ending,at('return','furnace','victory'));
  assert.notEqual(win,ending);
  assert.equal(ending,at('won','furnace','victory'));
  assert.equal(seen.size,5);
});

test('pause during a crossfade stops outgoing music and resumes only the current playhead',t=>{
  const s=start(t),m=s.mix;
  s.event({type:'explore'});
  const travel=m.loops.get('outpost').source;
  s.event({type:'battle'});
  const fight=m.loops.get('skirmish').source;
  s.context.currentTime=.25;
  s.event({type:'paused'});
  assert.equal(m.loops.size,0);
  assert.equal(travel.stopAt,undefined);
  s.context.currentTime=14;
  s.event({type:'battle'});
  assert.equal(m.loops.get('skirmish').source.offset,fight.offset+.25);
  assert.ok(!m.loops.has('outpost'));
  s.context.currentTime+=s.bank.get('skirmish').duration+1;
  s.setHidden(true);s.setHidden(false);
  assert.ok(Math.abs(m.loops.get('skirmish').source.offset-fight.offset-1.25)<1e-6);
  s.event({type:'dead'});
  assert.deepEqual([...m.loops.keys()],['mill']);
  assert.equal(m.pausedAt.size,0);
});

test('port devices cancel their own scheduled effects, not the mine ambience or other cues',t=>{
  const s=start(t),m=s.mix;
  s.event({type:'explore'});
  const mill=m.loops.get('mill');
  for(const id of ['cell','lift','scan']){
    const node={id};
    s.event({type:'deviceStart',node});
    const owned=[...m.transients].filter(([,owner])=>owner===node);
    assert.ok(owned.length>0);
    s.event({type:'deviceCancel',node});
    assert.ok(owned.every(([source])=>!m.transients.has(source)));
    assert.equal(m.loops.get('mill'),mill);
    s.event({type:'deviceStart',node});s.event({type:'device',node});
    assert.ok(![...m.transients.values()].includes(node));
    assert.equal([...m.transients.keys()].at(-1).buffer.id,'confirm');
  }
});

test('furnace mobility, launch and impact use separate recorded cues, cancellation never fires',t=>{
  const s=start(t,1),m=s.mix;
  s.event({type:'explore'});
  const cues=()=>[...m.transients.keys()].map(source=>source.buffer.id);
  for(const id of ['turret','zip','down']){
    const node={id,duration:1650};
    s.event({type:'deviceStart',node});
    assert.deepEqual(cues(),[id==='turret'?'charge':'confirm']);
    s.event({type:'deviceCancel',node});
    assert.deepEqual(cues(),[]);
  }
  s.event({type:'cableStart'});s.event({type:'cableEnd'});
  assert.deepEqual(cues(),['cart','stomp']);
  for(const [opener,damage,expected] of [['turret',0,['cannon','impact','arc']],['dive',230,['dash','slash','cut','armor','slash','stomp']]]){
    m.stopTransients();
    s.event({type:'openerStart',opener});
    assert.deepEqual(cues(),expected.slice(0,damage?2:1));
    s.event({type:'openerImpact',damage,opener});
    assert.deepEqual(cues(),expected);
  }
});

test('readings ease only ambience and music, including pause and a failed clip',t=>{
  const s=start(t,1),m=s.mix;
  s.say('ability',false);s.say('energy',true);
  const first=s.current;
  assert.equal(first.paused,false);
  assert.equal(first.volume,.32);
  assert.equal(m.ambience.gain.value,.65);
  assert.equal(m.music.gain.value,.74);
  assert.equal(m.effects.gain.value,1);
  assert.equal(m.alert.gain.value,1);
  s.event({type:'phase',pattern:{count:2}});
  assert.equal(m.alert.gain.value,1);
  const voices=[...m.transients.keys()];
  s.event({type:'paused'});
  assert.ok(first.paused&&m.master.gain.value===0&&voices.every(o=>o.stopAt===undefined));
  s.event({type:'battle'});assert.equal(first.paused,false);
  first.onended();assert.ok(s.current.url.endsWith('energyCrit.wav'));
  assert.deepEqual(m.ambience.gain.targets.slice(-2),[.65,.65]);
  assert.equal(s.current.volume,.32);
  s.current.onerror();
  assert.equal(s.current,null);assert.equal(m.ambience.gain.value,1);
  assert.equal(m.alert.gain.value,1);
  assert.equal(m.music.gain.value,1);
  assert.equal(m.effects.gain.value,1);
});

test('mute, hidden tab and reset silence already scheduled signals; no stale alarm on retry',t=>{
  const s=start(t);
  s.event({type:'depart'});s.setHidden(true);
  assert.equal(s.mix.master.gain.value,0);assert.equal(s.mix.transients.size,0);
  s.event({type:'arrival',station:1});s.setHidden(false);
  assert.equal(s.mix.transients.size,0);assert.ok(s.mix.loops.has('furnace'));
  s.event({type:'word',word:'victory',perfect:true});
  const old=s.current;
  s.setEnabled(false);
  assert.ok(old.paused&&s.current===null&&s.mix.master.gain.value===0);
  s.event({type:'phase'});assert.equal(s.mix.transients.size,0);
  s.setEnabled(true);assert.equal(s.mix.master.gain.value,1);
  s.event({type:'dead'});assert.equal(s.mix.master.gain.value,1);
  s.event({type:'reset',station:0});s.event({type:'battle'});
  old.onended();
  assert.ok(s.mix.loops.has('mill'));assert.equal(s.mix.transients.size,0);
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

test('the fatal contact rings through one defeat cue, then only the station ambience remains',t=>{
  const {s,m,g,log,step}=encounter(t);
  for(const [station,bed,fight] of [[0,'mill','skirmish'],[1,'furnace','regent']]){
    g.reset(station);g.start(station);step(0);
    const ambience=m.loops.get(bed),song=m.loops.get(fight).source;
    g.life=1;
    step(g.bots[0].due-1);
    s.event({type:'phase'});
    s.say('ability',true);
    step(1);
    assert.equal(g.mode,'dead');
    assert.equal(s.current,null);
    const hit=log.at(-2),end=log.at(-1);
    assert.equal(hit.type,'enemyContact');
    assert.equal(end.type,'dead');
    assert.equal(end.voices.length,1);
    const [cue]=end.voices;
    assert.equal(cue.buffer.id,'defeat');
    assert.equal(cue.to.to,m.music);
    assert.ok(!cue.loop&&cue.stopAt-cue.begin>=5&&cue.stopAt-cue.begin<=7);
    assert.ok(cue.begin>s.context.currentTime&&cue.begin<song.stopAt);
    assert.equal(song.to.gain.value,0);
    assert.ok(hit.voices.every(n=>n.stopAt>cue.begin));
    assert.deepEqual([...m.transients.keys()],[...hit.voices,cue]);
    s.syncMix();
    assert.equal(m.transients.size,hit.voices.length+1);
    s.context.currentTime=cue.stopAt;
    for(const n of m.transients.keys())n.onended();
    s.syncMix();
    assert.equal(m.transients.size,0);
    assert.deepEqual([...m.loops.keys()],[bed]);
    assert.equal(m.loops.get(bed),ambience);
    assert.ok(ambience.level.gain.value>0&&ambience.level.gain.value<.08);
  }
});

test('retry fades the defeat cue under the same station exploration music without extending its end',t=>{
  const s=start(t,1),m=s.mix;
  for(const wait of [1.6,7.05]){
    s.event({type:'dead'});
    const [cue]=m.transients.keys(),end=cue.stopAt,bed=m.loops.get('furnace');
    s.context.currentTime+=wait;
    s.event({type:'reset',station:1});s.event({type:'explore'});
    assert.equal(m.loops.get('furnace'),bed);
    assert.deepEqual([...m.loops.keys()],['furnace','forge']);
    assert.ok(cue.stopAt>m.loops.get('forge').source.begin);
    assert.ok(cue.stopAt<=end&&cue.stopAt<=s.context.currentTime+.4);
    assert.equal(cue.to.gain.value,0);
    cue.onended();
    s.event({type:'battle'});
  }
});

test('a late defeat cue may join once, but mute, tab hiding and retry cancel it',t=>{
  const s=start(t),m=s.mix,cue=s.bank.get('defeat');
  for(const cancel of ['none','mute','hide','retry']){
    s.bank.delete('defeat');
    s.event({type:'dead'});
    if(cancel==='retry'){
      s.event({type:'reset',station:0});s.event({type:'explore'});
    }else if(cancel==='mute')s.setEnabled(false);
    else if(cancel==='hide')s.setHidden(true);
    s.context.currentTime+=.5;
    s.bank.set('defeat',cue);
    s.syncMix();s.setEnabled(true);s.setHidden(false);
    assert.equal(m.transients.size,cancel==='none'?1:0);
    if(cancel==='none'){
      const [voice]=m.transients.keys();
      assert.equal(voice.begin,s.context.currentTime);
      s.setHidden(true);s.setHidden(false);
      assert.equal(m.transients.size,0);
    }
    s.event({type:'battle'});
  }
});

test('sword wind precedes contact, alternate strokes pan oppositely and a word adds no bass hit',t=>{
  const {s,m,log,step}=encounter(t);
  step(167,'ability');
  assert.equal(log.length,1);
  const [wind]=log[0].voices;
  assert.equal(wind.buffer.id,'swing');
  const first=wind.to;
  assert.equal(first.to.pan.start,-first.to.pan.linear);
  assert.ok(wind.stopAt>.168);
  assert.equal(first.to.to,m.effects);
  step(1);
  const hit=log.at(-1);
  assert.equal(hit.type,'hit');
  assert.equal(hit.voices[0].buffer.id,'cut');
  step(132);
  const lift=log.at(-1).voices[0].to;
  assert.equal(lift.to.pan.start,-first.to.pan.start);
  step(1200);
  assert.deepEqual(log.flatMap(e=>e.voices.map(v=>v.buffer.id)),[
    'swing','cut','swing','cut','swing','cut','slash','cut','armor']);
  assert.equal(log[5].voices[0].playbackRate.value,.92);
  assert.equal(log[7].voices[0].to.gain.value,.65);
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
  assert.deepEqual(log.flatMap(e=>e.voices.map(v=>v.buffer.id)),['swing','guard','impact','swing']);
  assert.equal(log[2].voices[0].playbackRate.value,1.12);
  step(110);
  assert.equal(log.at(-1).voices[0].buffer.id,'cut');
  assert.equal(log.at(-1).type,'hit');
  assert.equal(log.at(-1).t,2110);
});

test('beam tracks actual charge, visible release and discharge across a pause; damage is not replayed',t=>{
  const {m,g,log,step}=encounter(t);
  const beamAt=g.bots[1].due;
  step(beamAt-271);
  assert.deepEqual(log.map(x=>x.type),['enemySwing','enemyContact','enemySwing','enemyContact','windup']);
  assert.equal(log[1].voices[0].buffer.id,'armor');
  assert.equal(log[4].voices[0].buffer.id,'charge');
  g.pause();step(1000);
  assert.equal(m.transients.size,0);
  g.pause();step(1);
  const beam=log.at(-1);
  assert.equal(beam.type,'enemySwing');
  assert.equal(beam.t,g.bots[1].attack.swing);
  assert.equal(beam.voices[0].buffer.id,'pulse');
  step(270);
  assert.equal(log.at(-1).type,'enemyContact');
  assert.equal(log.at(-1).t,beamAt);
  assert.deepEqual(log.at(-1).voices.map(v=>v.buffer.id),['impact','arc']);
  step(g.bots[1].pattern.interval);
  assert.deepEqual(log.filter(x=>x.bot===g.bots[1]).map(x=>x.type),['windup','enemySwing','enemyContact','enemySwing','enemyContact']);
});

test('shield catches a beam once while a sword striking the ranged guard still cuts metal',t=>{
  const {s,g,log,step}=encounter(t);
  const beamAt=g.bots[1].due;
  step(beamAt-250);
  step(250,'energy');
  const flash=log.find(x=>x.type==='enemyContact'&&x.t===beamAt);
  assert.deepEqual(flash.voices.map(v=>v.buffer.id),['guard','arc']);
  step(110);
  const hit=log.at(-1);
  assert.equal(hit.type,'hit');
  assert.equal(hit.voices[0].buffer.id,'cut');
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

test('the three-pulse salvo winds up once and fires a distinct burst per projectile',t=>{
  const {g,log,step}=encounter(t);
  const b=g.bots[1],first=b.due;
  step(first+2*b.pattern.interval);
  const shots=log.filter(e=>e.bot===b);
  assert.equal(shots[0].voices[0].stopAt,(first-270)/1000);
  assert.deepEqual(shots.map(e=>e.voices.map(v=>v.buffer.id)),[
    ['charge'],['pulse'],['impact','arc'],['pulse'],['impact','arc'],['pulse'],['impact','arc']]);
  const bursts=shots.filter(e=>e.type==='enemySwing').map(e=>e.voices[0]);
  assert.equal(new Set(bursts.map(n=>n.playbackRate.value)).size,3);
  for(const n of bursts)assert.ok(n.stopAt-n.begin>.45&&n.stopAt-n.begin<b.pattern.interval/1000);
});

test('Regent ray has its own cannon and plasma release, and burns only on a direct hit',t=>{
  const {s,g,log,step}=encounter(t);
  g.reset(1);g.start(1);
  const b=g.bots[0];
  step(b.due);
  const start=Math.max(b.due-b.pattern.warning,b.recoveredAt);
  step(start-g.time-1);
  Object.assign(g.hero,{x:-3,z:0});
  Object.assign(b.position,{x:3,z:0});
  log.length=0;
  step(1);step(b.due-g.time);
  assert.equal(b.attack.move,'ray');
  assert.deepEqual(log.map(e=>e.voices.map(v=>v.buffer.id)),[
    ['charge'],['cannon','plasma'],['impact','arc','fire']]);
  assert.equal(log[1].t,b.attack.swing);
  assert.equal(log[2].t,b.attack.contact);
  s.mix.stopTransients();
  const contact={type:'enemyContact',bot:b,attack:b.attack};
  s.event({...contact,evaded:true});
  assert.equal(s.mix.transients.size,0);
  s.event({...contact,blocked:true});
  assert.deepEqual([...s.mix.transients.keys()].map(n=>n.buffer.id),['guard','arc']);
});

test('a corrected word never switches to the critical kit',t=>{
  const {log,step}=encounter(t);
  step(1200,'axbility');
  assert.deepEqual(log.slice(-2).map(e=>e.voices[0].buffer.id),['swing','cut']);
});

test('missing effects stay silent; only current scene layers join after late decoding',async t=>{
  const s=start(t),bank=s.bank;
  bank.clear();
  s.syncMix();
  t.mock.method(globalThis,'fetch',async url=>({ok:url.endsWith('scenes.bank'),arrayBuffer:async()=>packed('scenes')}));
  const warn=t.mock.method(console,'warn',()=>{});
  const {table}=unpack(packed('scenes'));
  const duration=Math.max(...Object.values(table).map(([at,len])=>at+len));
  const pending=loadScore({decodeAudioData:async()=>({duration})},bank,()=>s.syncMix());
  s.event({type:'hit',index:1});
  s.event({type:'depart'});
  assert.equal(s.mix.loops.size,0);
  await pending;
  assert.equal(warn.mock.callCount(),1);
  assert.equal(bank.size,Object.keys(table).length);
  assert.deepEqual([...s.mix.loops.keys()],['cart','tunnel']);
  assert.equal(s.mix.transients.size,0);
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
  assert.deepEqual(names(rift('enemyContact')),[['blast','fire','armor']]);
  assert.equal(rift('enemyContact')[0][1].begin,2.072);
  const cross=pattern(897,2);
  const cuts=cross('enemySwing');
  assert.equal(cuts.length,2);
  assert.equal(cuts[0][1].to.to.pan.start,-cuts[1][1].to.to.pan.start);
  assert.deepEqual(names(cross('enemyContact')),[['armor'],['armor']]);
  const overload=pattern(414,3);
  assert.deepEqual(names(overload('enemyContact')),[
    ['arc','armor'],['arc','armor'],['debris','fire','armor']]);
});

test('dodging a rift still ignites the deck without an armor hit',t=>{
  const {g,log,step}=encounter(t);
  g.reset(1);g.start(1);
  step(1800);step(200,'vic');
  assert.equal(g.life,100);
  assert.deepEqual(log.find(e=>e.type==='enemyContact').voices.map(v=>v.buffer.id),['blast','fire']);
});

test('a guard vents once and the Regent detonates in three stages, even after clearing the station',t=>{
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
    const beats=end.voices.filter(n=>['blast','debris'].includes(n.buffer.id));
    assert.deepEqual(beats.map(n=>Math.round(n.begin*1000-end.t)),station?[44,303,607]:[42]);
    assert.equal(end.voices.at(-1).buffer.id,'fire');
    assert.ok(end.voices.every(n=>n.to.to===m.effects||n.to.to.to===m.effects));
    assert.ok(cut.voices[0].stopAt>0);
    assert.ok(end.voices.every(n=>n.stopAt>0));
    if(station){
      assert.equal(g.mode,'battle');
      step(800);
      assert.equal(g.mode,'cleared');
      assert.ok(end.voices.every(n=>n.stopAt>0));
      s.setEnabled(false);
    }else{
      g.pause();step(0);
    }
    assert.ok(end.voices.every(n=>n.stopAt===undefined));
    assert.equal(m.transients.size,0);
  }
});
