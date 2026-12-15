import test from 'node:test';
import assert from 'node:assert/strict';
import {Combat,spawnPosition} from '../src/combat.js';
import {PORT,LINE,ALERT_MS,devices,equipment,deviceProgress,dropSite} from '../src/exploration.js';
import {INTRO_MS,RAIL} from '../src/motion.js';

function arrive(station=0){
  const g=new Combat(()=>.2,()=>.98);
  g.start(station,{intro:true,exploration:true});
  g.step(INTRO_MS);
  assert.equal(g.mode,'explore');
  assert.equal(g.hero.z,PORT);
  return g;
}

test('a 6.55 second approach, not a clock or a work route, trips each station alarm',()=>{
  for(const station of [0,1]){
    const g=arrive(station);
    const positions=g.bots.map(b=>({...b.position}));
    g.step(13140);
    assert.equal(g.life,100);assert.equal(g.mode,'explore');
    assert.deepEqual(g.bots.map(b=>b.job.task),station?['siphon']:['patrol','survey','haul']);
    for(const [i,b] of g.bots.entries()){
      assert.notDeepEqual(b.position,positions[i]);
      assert.equal(b.attack,null);
      assert.equal(g.input(b.word[0]),false);
    }
    g.roam.keys.add('KeyW');
    g.step(6553);
    assert.equal(g.mode,'explore');
    assert.ok(g.hero.z>LINE&&g.hero.z-LINE<.0065);
    g.step(1);
    assert.equal(g.mode,'alert');
    assert.equal(g.roam.keys.size,0);
    assert.equal(g.open,false);
    g.step(ALERT_MS-1);
    assert.ok(!g.lock&&g.bots.every(b=>!b.attack));
    g.step(1);
    assert.equal(g.time,0);assert.equal(g.mode,'battle');
    assert.equal(g.open,true);
    for(const b of g.bots)assert.deepEqual(b.position,spawnPosition(b.id));
    g.step(1999);assert.equal(g.life,100);
    g.step(1);assert.ok(g.life<100);
  }
});

test('hold to walk, ease into a run, sprint on demand and restart on foot',()=>{
  const g=arrive(),r=g.roam;
  r.keys.add('KeyW');
  const pace=ms=>{
    const z=g.hero.z;g.step(ms);
    return +((z-g.hero.z)*1000/ms).toFixed(3);
  };
  const walk=pace(1500);
  assert.equal(walk,5);
  const ramp=Array.from({length:10},()=>pace(100));
  const run=pace(500);
  assert.equal(run,walk*1.3);
  assert.ok(ramp.every((speed,i)=>speed>(ramp[i-1]??walk)&&speed<run));
  r.keys.add('ShiftRight');g.step(440);
  assert.equal(pace(200),8.4);
  r.keys.delete('ShiftRight');g.step(440);
  assert.equal(pace(200),run);
  r.keys.clear();assert.equal(pace(80),0);
  r.keys.add('KeyS');assert.equal(pace(300),-walk);
  g.step(2400);assert.equal(pace(100),-run);
  r.keys.clear();r.keys.add('KeyW');
  assert.equal(pace(100),walk);
});

test('movement follows heading, is paused, collides with cargo and cannot skip the return gate',()=>{
  const g=arrive(),r=g.roam;
  r.yaw=Math.PI/2;r.keys.add('KeyW');g.step(1200);
  assert.ok(r.moved&&Math.abs(g.hero.x-6)<1e-6&&Math.abs(g.hero.z-PORT)<1e-6);
  r.yaw=0;r.keys.add('ShiftLeft');g.step(2000);
  assert.ok(Math.abs(g.hero.z-38.88)<.001);
  assert.equal(r.travel,0);assert.equal(r.sprint,0);
  g.pause();const before={...g.hero};g.step(5000);g.pause();g.step(600);
  assert.deepEqual(g.hero,before);assert.equal(r.keys.size,0);
  r.keys.add('KeyS');g.step(12000);
  assert.equal(g.hero.z,55);
});

test('optional equipment is proximity gated, one use, and changes real contacts',()=>{
  const g=arrive();
  assert.equal(g.interact(),false);
  for(const d of devices){
    Object.assign(g.hero,{x:d.x,z:d.z+2});
    g.step(10);assert.equal(g.roam.near,d);
    assert.ok(g.interact());g.step(d.duration-1);assert.ok(!g.interact());
    assert.ok(!g.roam.used.has(d.id));
    g.step(1);assert.ok(g.roam.used.has(d.id));
    assert.equal(g.roam.near,null);
  }
  assert.equal(g.barrier,25);
  assert.equal(g.bots[0].due,3500);
  Object.assign(g.hero,{x:0,z:LINE});g.step(10+ALERT_MS);
  for(const c of 'ability')g.input(c);
  g.step(1500);
  assert.equal(g.scanned,true);
  assert.equal(g.bots[0].hp,230-90);
  g.step(1999);assert.equal(g.barrier,25);
  g.step(1);assert.equal(g.life,100);assert.equal(g.barrier,10);
  g.step(1125);assert.equal(g.life,95);assert.equal(g.barrier,0);
});

test('equipment unfolds before operating range and reverses smoothly without a camera cut',()=>{
  for(const station of [0,1])for(const n of equipment(station)){
    const g=arrive(station),r=g.roam;
    Object.assign(g.hero,{x:n.x,z:n.z+5});
    g.step(225);const halfway=r.covers[n.id];
    assert.ok(halfway>0&&halfway<1);assert.ok(!r.near&&!g.interact());
    g.pause();g.step(700);g.pause();assert.equal(r.covers[n.id],halfway);
    g.hero.z+=2;g.step(130);assert.ok(r.covers[n.id]>0&&r.covers[n.id]<halfway);
    g.hero.z=n.z+3;g.step(600);assert.equal(r.covers[n.id],1);
    if(station){
      g.hero.z=n.z+8;g.step(570);
    }else{
      assert.ok(g.interact());g.step(n.duration+570);
    }
    assert.ok(r.covers[n.id]>0&&r.covers[n.id]<1);
    g.step(320);assert.equal(r.covers[n.id],0);
    assert.equal(r.yaw,0);assert.equal(r.pitch,0);
  }
});

test('both ports require an uninterrupted operation; moving on the last tick gives nothing',()=>{
  for(const station of [0,1])for(const node of equipment(station)){
    const g=arrive(station),r=g.roam,due=g.bots.map(b=>b.due);
    Object.assign(g.hero,{x:node.x,z:node.z+2.6,facing:Math.PI});
    g.step(1);
    assert.ok(g.interact());g.step(node.duration-1);
    assert.ok(Math.cos(g.hero.facing)>.99);
    assert.ok(deviceProgress(r)>.99&&deviceProgress(r)<1);
    assert.equal(g.barrier,0);assert.ok(!g.scanned);assert.deepEqual(g.bots.map(b=>b.due),due);
    assert.ok(!r.obstacles.includes(dropSite));
    r.keys.add('KeyD');g.step(1);r.keys.clear();
    assert.equal(r.operation,null);assert.equal(deviceProgress(r),0);
    assert.equal(r.used.size,0);assert.ok(r.notice.interrupted);
    g.step(3000);
    assert.equal(r.hoist,0);assert.equal(g.barrier,0);assert.ok(!g.scanned);
    assert.deepEqual(g.bots.map(b=>b.due),due);
    assert.equal(r.near,node);assert.ok(g.interact());
    g.step(node.duration/2);g.pause();g.step(5000);
    assert.equal(deviceProgress(r),.5);assert.ok(!g.interact());
    g.pause();g.step(node.duration/2);
    assert.ok(!r.operation&&!r.near);
    if(station){
      assert.equal(r.used.size,node.id==='turret'?1:0);
      assert.equal(g.mode,node.id==='turret'?'alert':'explore');
      assert.equal(!!r.ride,node.id==='zip');
      assert.deepEqual(g.bots.map(b=>b.due),due);
      assert.equal(g.barrier,0);assert.ok(!g.scanned);
      continue;
    }
    assert.equal(r.notice.node,node);
    assert.equal(r.used.size,1);assert.ok(!g.interact());
    assert.equal(g.barrier,node.id==='cell'?25:0);assert.equal(g.scanned,node.id==='scan');
    assert.equal(r.obstacles.includes(dropSite),node.id==='lift');
    assert.deepEqual(g.bots.map(b=>b.due),due.map(t=>t+(node.id==='lift'?1500:0)));
    assert.deepEqual(g.events.map(e=>e.type).filter(n=>n.startsWith('device')),
      ['deviceStart','deviceCancel','deviceStart','device']);
  }
});

test('a dropped load blocks its own footprint and resets at the next port',()=>{
  const g=arrive(),lift=devices.find(n=>n.id==='lift');
  Object.assign(g.hero,{x:lift.x,z:lift.z+2});
  g.step(1);g.interact();g.step(lift.duration);
  assert.equal(g.roam.hoist,1);
  Object.assign(g.hero,{x:dropSite.x,z:dropSite.z+3});
  g.roam.keys.add('KeyW');g.step(1300);
  assert.ok(Math.abs(g.hero.z-dropSite.z-dropSite.d/2-.88)<1e-6);
  g.enter('won');g.depart();g.step(RAIL.ride);
  assert.equal(g.roam.hoist,0);
  assert.ok(!g.roam.obstacles.includes(dropSite));
});

test('rail arrival and retry start in a fresh port, without carrying over movement or upgrades',()=>{
  const g=arrive();
  for(const station of [1,0]){
    g.barrier=25;g.scanned=true;g.roam.used.add('cell');g.roam.keys.add('KeyA');
    g.enter('won');g.depart();g.step(RAIL.ride);
    assert.equal(g.mode,'explore');assert.equal(g.station,station);
    assert.equal(g.roam.keys.size+g.roam.used.size+g.barrier,0);
    assert.equal(g.hero.z,PORT);assert.ok(!g.scanned&&!g.roam.moved);
    g.enter('dead');g.start();
    assert.equal(g.station,station);assert.equal(g.mode,'explore');
  }
});
