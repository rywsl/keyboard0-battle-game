import test from 'node:test';
import assert from 'node:assert/strict';
import {Combat} from '../src/combat.js';
import {stickVector,cartStop} from '../src/motion.js';
import {devices,LINE} from '../src/exploration.js';

function arrive(){
  const g=new Combat();
  g.start(0,{exploration:true});
  return g;
}

test('pad has a dead zone, walking band, timed run and direction-independent sprint rim',()=>{
  const g=arrive(),r=g.roam;
  assert.equal(stickVector(.1,-.08),null);
  const speed=ms=>{
    const {x,z}=g.hero;
    g.step(ms);
    return +(Math.hypot(g.hero.x-x,g.hero.z-z)*1000/ms).toFixed(3);
  };
  r.stick=stickVector(0,-.39);
  assert.equal(speed(500),2.5);
  r.stick=stickVector(0,-.75);
  assert.equal(speed(1000),5);
  g.step(1000);assert.equal(speed(120),6.5);
  r.stick=stickVector(-.8,.8);
  g.step(440);assert.equal(speed(100),8.4);
  r.stick=stickVector(-3,3);
  assert.equal(speed(100),8.4);
  r.stick=null;assert.equal(speed(100),0);
  r.yaw=Math.PI/2;r.stick=stickVector(0,-.72);
  const {x,z}=g.hero;
  g.step(100);
  assert.ok(Math.abs(g.hero.x-x-.5)<1e-6&&Math.abs(g.hero.z-z)<1e-6);
});

test('pad interrupts equipment, and pause, contact and boarding never retain deflection',()=>{
  const g=arrive(),r=g.roam;
  Object.assign(g.hero,{x:devices[0].x,z:devices[0].z+3});
  g.step(10);assert.ok(g.interact());
  r.stick=stickVector(1,0);
  g.step(1);assert.equal(r.operation,null);assert.ok(r.notice.interrupted);
  g.pause();g.pause();
  assert.equal(r.stick,null);
  Object.assign(g.hero,{x:0,z:LINE+.1});
  r.stick=stickVector(0,-1);
  g.step(50);assert.equal(g.mode,'alert');assert.equal(r.stick,null);
  g.enter('cleared');
  Object.assign(g.hero,{x:cartStop.x,z:cartStop.z-2.8});
  r.stick=stickVector(.5,0);
  assert.ok(g.interact());assert.equal(r.stick,null);assert.equal(g.mode,'return');
});
