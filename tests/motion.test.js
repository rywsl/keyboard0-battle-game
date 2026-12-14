import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Group,Vector3} from 'three';
import {Combat} from '../src/combat.js';
import {RAIL,railBeat,actionBeat,angleDelta} from '../src/motion.js';
import {player} from '../src/actors/player.js';
import {posePilot} from '../src/actors/pose.js';
import {Propulsion} from '../src/propulsion.js';

test('boarding and travel protect the pilot and accept space only when seated',()=>{
  const g=new Combat();g.start(1);g.bots[0].hp=1;
  for(const c of 'victory')g.input(c);
  while(!g.cinematic&&g.time<2000)g.step(10);
  assert.ok(g.cinematic);
  g.step(2900);g.depart();
  assert.equal(g.mode,'return');assert.equal(g.open,false);
  g.step(110);assert.equal(g.mode,'won');
  g.step(7000);assert.equal(g.mode,'won');
  g.depart();g.step(4990);g.depart();
  assert.equal(g.mode,'depart');assert.equal(g.station,1);
  assert.equal(g.input('a'),false);
  g.step(10);assert.equal(g.mode,'battle');assert.equal(g.station,0);
  assert.equal(g.life,100);assert.equal(g.time,0);assert.equal(g.queue.length,0);
});

test('continuous rail travel through one wrap, braking before dismount',()=>{
  const aboard=railBeat('won',0);
  assert.deepEqual(railBeat('return',RAIL.board),aboard);
  assert.deepEqual(railBeat('depart',0),aboard);
  let prev=aboard,wraps=0;
  for(let ms=10;ms<=RAIL.ride;ms+=10){
    const q=railBeat('depart',ms);
    assert.ok(q.distance>=prev.distance&&q.distance-prev.distance<.17);
    if(q.arrival!==prev.arrival){wraps++;assert.equal(q.tunnel,1);}
    if(q.exit>0)assert.equal(q.speed,0);
    if(q.speed>.1)assert.equal(q.seated,1);
    prev=q;
  }
  assert.equal(wraps,1);assert.equal(prev.offset,0);assert.ok(prev.height<1e-6);
  assert.equal(prev.exit,1);assert.equal(prev.stow,0);
});

test('boarded legs bend into a seated L and both boots touch the footwell',()=>{
  const r=player(new Group()),q=railBeat('won',0);
  posePilot(r,{idle:0,pulse:0,cut:0,anticipation:0,side:1,onCart:true,leap:0,
    recoil:0,seat:q.seated,fold:q.fold,stow:q.stow});
  r.root.position.set(0,q.height,RAIL.seatZ);r.root.updateMatrixWorld(true);
  const at=b=>b.getWorldPosition(new Vector3());
  for(const l of r.limbs){
    const hip=at(l.leg),knee=at(l.knee),foot=at(l.ankle);
    assert.ok(hip.z-knee.z>.56&&Math.abs(hip.y-knee.y)<.09);
    assert.ok(knee.y-foot.y>.7);
    const b=new Box3().setFromObject(l.ankle,true);
    assert.ok(Math.abs(b.min.y-RAIL.floor)<1e-5&&b.min.z>-1.1);
  }
  assert.equal(r.blade.visible,false);assert.equal(r.stored.visible,true);
});

test('attack directions alternate within one continuous flying shot',()=>{
  const phrase={side:1,t:0,lift:0};
  const beat=(index,t)=>actionBeat({action:'展翼突进',index,t:index*300,duration:300},phrase,t);
  assert.equal(beat(0,200).side,-beat(1,500).side);
  assert.ok(beat(0,280).flight>.9);
  assert.ok(Math.abs(beat(0,299).engage-beat(1,300).engage)<.01);
  assert.ok(Math.abs(beat(0,299).bank-beat(1,300).bank)<.02);
  assert.ok(beat(0,140).bank*beat(1,540).bank<0);
  assert.ok(Math.abs(angleDelta(-3.12,3.12))<.05);
  assert.equal(beat(1,1200).engage,0);
});

test('wing compression leads ignition, eight nozzle and vane trails stop at rest',()=>{
  const scene=new Group(),r=player(scene),fx=new Propulsion(scene,r);
  const sample=(t,action='展翼突进')=>actionBeat({action,t:0,index:0,duration:300},{t:0,side:1,lift:0},t);
  const load=sample(40),fire=sample(106);
  assert.ok(load.draw>.92&&load.drive<.1&&fire.drive>.95);
  assert.ok(fire.stroke>.9&&sample(210).stroke<0);
  assert.equal(sample(106,'招架').drive,0);
  const pose=b=>posePilot(r,{...b,leap:0,idle:0,recoil:0});
  pose(load);const rest=r.wings[1].rotation.z;
  pose(fire);assert.ok(r.wings[1].rotation.z>rest+.7);
  fx.update(16,.106,fire.drive);
  assert.equal(fx.mesh.geometry.instanceCount,8);
  assert.ok(fx.origin.array.every(Number.isFinite)&&fx.tail.array.every(Number.isFinite));
  const tip=fx.ports.at(-1);
  assert.ok(new Vector3().fromBufferAttribute(fx.origin,7).distanceTo(tip.node.localToWorld(tip.local.clone()))<1e-5);
  fx.update(16,1,sample(1000).drive);
  assert.equal(fx.mesh.visible,false);
});
