import test from 'node:test';
import assert from 'node:assert/strict';
import {Combat,spawnPosition} from '../src/combat.js';
import {PORT,LINE,ALERT_MS,devices} from '../src/exploration.js';
import {INTRO_MS,RAIL} from '../src/motion.js';

function arrive(station=0){
  const g=new Combat(()=>.2,()=>.98);
  g.start(station,{intro:true,exploration:true});
  g.step(INTRO_MS);
  assert.equal(g.mode,'explore');
  assert.equal(g.hero.z,PORT);
  return g;
}

test('a 9 second walk, not a clock or a work route, trips each station alarm',()=>{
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
    g.step(8999);
    assert.equal(g.mode,'explore');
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

test('movement follows heading, is paused, collides with cargo and cannot skip the return gate',()=>{
  const g=arrive(),r=g.roam;
  r.yaw=Math.PI/2;r.keys.add('KeyW');g.step(1360);
  assert.ok(r.moved&&g.hero.x>5.9&&Math.abs(g.hero.z-PORT)<1e-6);
  r.yaw=0;r.keys.add('ShiftLeft');g.step(2000);
  assert.ok(Math.abs(g.hero.z-38.88)<.001);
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
    assert.ok(g.interact());g.step(10);assert.ok(!g.interact());
  }
  assert.equal(g.barrier,25);
  assert.equal(g.bots[0].due,3500);
  Object.assign(g.hero,{x:0,z:LINE});g.step(10+ALERT_MS);
  for(const c of 'ability')g.input(c);
  g.step(1500);
  assert.equal(g.scanned,false);
  assert.equal(g.bots[0].hp,230-112);
  g.step(1999);assert.equal(g.barrier,25);
  g.step(1);assert.equal(g.life,100);assert.equal(g.barrier,10);
  g.step(1125);assert.equal(g.life,95);assert.equal(g.barrier,0);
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
