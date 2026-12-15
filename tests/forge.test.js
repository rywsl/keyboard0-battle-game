import test from 'node:test';
import assert from 'node:assert/strict';
import {Combat} from '../src/combat.js';
import {LINE,ALERT_MS,devices} from '../src/exploration.js';
import {DIVE,furnace,platform,STUN_MS} from '../src/forge-route.js';

function arrive(){
  const g=new Combat(()=>.22,()=>.99);
  g.start(1,{exploration:true});
  return g;
}
function approach(g,id){
  const node=furnace.find(n=>n.id===id);
  Object.assign(g.hero,{x:node.x,z:node.z+3});
  g.step(560);
  assert.equal(g.roam.near,node);
  assert.ok(g.interact());
  g.step(node.duration);
}
function move(g,key,ms){
  g.roam.keys.add(key);g.step(ms);g.roam.keys.clear();
}
function up(g){
  approach(g,'zip');g.step(2280);
  assert.equal(g.roam.height,platform.y);
  assert.equal(g.roam.near.id,'down');
}

test('the furnace removes outpost devices and their collisions, not just their labels',()=>{
  const g=arrive();
  for(const node of devices){
    Object.assign(g.hero,{x:node.x,z:node.z});
    g.step(15);
    assert.ok(!g.roam.obstacles.some(o=>o.x===node.x&&o.z===node.z));
    assert.notEqual(g.roam.near,node);
    g.roam.near=node;
    assert.equal(g.interact(),false);
  }
  assert.deepEqual(g.roam.nodes.map(n=>n.id),['turret','zip']);
  Object.assign(g.hero,{x:0,z:LINE});
  g.step(10+ALERT_MS);
  assert.equal(g.mode,'battle');
  assert.ok(!g.roam.opener&&!g.bots[0].stunnedUntil);
  assert.equal(g.bots[0].hp,1380);
  assert.equal(g.bots[0].due,2000);
  assert.ok(!g.events.some(e=>e.type==='openerImpact'));
});

test('cable and raised floor remain in exploration; walking, waiting or pressing E away from a marker never spends the attack',()=>{
  const g=arrive(),r=g.roam;
  approach(g,'zip');
  g.step(985);
  assert.ok(r.ride&&r.height>0&&r.height<platform.y);
  const before=[r.work,r.height,r.cable,g.hero.x,g.hero.z];
  g.pause();g.step(10000);
  assert.deepEqual([r.work,r.height,r.cable,g.hero.x,g.hero.z],before);
  g.pause();assert.equal(g.interact(),false);
  move(g,'KeyA',1295);
  assert.ok(r.high&&!r.ride&&!r.keys.size);
  move(g,'KeyW',610);assert.ok(!r.near&&!g.interact());
  move(g,'KeyW',3200);g.step(15000);
  assert.ok(g.hero.z>LINE&&r.high&&r.near.id==='dive');
  assert.equal(g.mode,'explore');assert.equal(g.bots[0].hp,1380);
  assert.equal(r.used.size,0);
  move(g,'KeyS',1500);
  assert.equal(r.near.id,'down');
  assert.ok(g.interact());g.step(2770);
  assert.ok(!r.high&&!r.ride&&!r.height&&!r.cable&&!r.hang);
  assert.equal(r.near.id,'zip');assert.equal(g.mode,'explore');
  assert.ok(g.interact());g.step(2900);
  assert.equal(r.near.id,'down');assert.equal(r.used.size,0);
});

test('E at the balcony commits exactly one sixth on contact, without a word, healing or a stun',()=>{
  const g=arrive(),boss=g.bots[0];
  up(g);move(g,'KeyW',1120);g.life=82;
  assert.equal(g.roam.near.id,'dive');assert.ok(g.interact());
  assert.equal(g.mode,'alert');
  assert.equal(g.interact(),false);assert.equal(g.input('v'),false);
  g.step(DIVE.hit-1);assert.equal(boss.hp,1380);
  g.step(1);assert.equal(boss.hp,1150);
  assert.ok(!g.open&&!g.input('v')&&g.roam.height>3);
  g.step(DIVE.land-DIVE.hit);
  assert.equal(g.roam.height,0);assert.equal(g.mode,'alert');
  g.step(DIVE.end-DIVE.land-1);
  assert.ok(!g.input('v')&&!boss.attack);
  g.step(1);
  assert.equal(g.time,0);assert.equal(boss.hp,1150);
  assert.ok(!boss.stunnedUntil&&g.open&&!g.roam.high&&!g.roam.height);
  assert.equal(g.life,82);assert.equal(g.completed,0);
  assert.ok(!g.events.some(e=>e.type==='word'||e.type==='hit'));
  assert.equal(g.events.filter(e=>e.type==='openerImpact').length,1);
  assert.equal(g.interact(),false);
  for(const c of 'victory')g.input(c);
  g.step(1500);assert.equal(boss.hp,1068);assert.equal(g.life,92);
  assert.equal(boss.due,2000);
});

test('returning to ground still allows the turret; firing commits, stun lasts four playable seconds and preserves a full warning',()=>{
  const g=arrive(),boss=g.bots[0];
  up(g);g.interact();g.step(2900);
  approach(g,'turret');
  assert.equal(g.mode,'alert');assert.ok(!g.interact());
  g.step(ALERT_MS-1);assert.equal(boss.stunnedUntil,0);
  g.step(1);assert.equal(g.mode,'battle');assert.equal(g.time,0);
  assert.equal(boss.hp,1380);assert.equal(boss.stunnedUntil,4000);
  const p={...boss.position};
  g.step(850);assert.deepEqual(boss.position,p);
  assert.equal(boss.tactic,'stunned');assert.equal(boss.attack,null);
  g.pause();g.step(6000);g.pause();
  assert.equal(g.time,850);assert.ok(g.open);
  for(const c of 'victory')g.input(c);
  g.step(STUN_MS-851);
  assert.equal(boss.hp,1298);assert.equal(g.completed,1);assert.equal(g.life,100);
  assert.equal(boss.attack,null);assert.equal(boss.armored,false);
  g.step(1);assert.equal(boss.attack.move,'rift');
  assert.equal(boss.attack.contact-g.time,boss.pattern.warning);
  g.step(boss.pattern.warning);assert.equal(g.life,70);
  assert.equal(g.events.filter(e=>e.type==='openerImpact').length,1);
  g.enter('dead');g.start();
  assert.equal(g.mode,'explore');assert.equal(g.bots[0].hp,1380);
  assert.ok(!g.roam.opener&&!g.bots[0].stunnedUntil&&!g.roam.used.size&&!g.roam.height);
  assert.deepEqual(g.roam.nodes,furnace);
});
