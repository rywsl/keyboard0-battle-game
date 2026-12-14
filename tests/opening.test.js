import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {Combat} from '../src/combat.js';
import {INTRO_MS} from '../src/motion.js';
import {Director,openingCamera} from '../src/camera.js';

test('both stations hold input, enemy timers and damage until the camera lands',()=>{
  assert.equal(INTRO_MS,1500);
  for(const station of [0,1]){
    const g=new Combat();
    assert.equal(g.input('a'),false);
    g.start(station,{intro:true});
    const first=g.bots[0];
    g.start(1-station);
    g.step(INTRO_MS-1);
    assert.equal(g.mode,'intro');
    assert.equal(g.open,false);
    assert.equal(g.input(first.word[0]),false);
    g.pause();
    assert.equal(g.station,station);
    assert.equal(g.slot,null);
    assert.equal(g.lock,null);
    assert.equal(g.life,100);
    g.step(1);
    assert.equal(g.time,0);
    assert.equal(g.mode,'battle');
    assert.equal(g.open,true);
    assert.ok(g.input(first.word[0]));
    g.step(first.due-1);
    assert.equal(g.life,100);
    g.step(1);
    assert.equal(g.life,100-first.pattern.damage);
  }
});

test('time after a frame straddling the landing is counted once',()=>{
  const g=new Combat();
  g.start(0,{intro:true});g.step(1487);g.step(31);
  assert.equal(g.time,18);
  assert.equal(g.events.filter(e=>e.type==='battle').length,1);
});

test('continuous tilt clears the return gate and lands on the exact combat lens',()=>{
  for(const aspect of [16/9,21/9,1,.48]){
    for(const station of [0,1]){
      const cam=new PerspectiveCamera(45,aspect,.12,190);
      const director=new Director(cam);
      const wide=()=>director.update({root:{position:new Vector3(-2,0,1)},station,
        compact:aspect<1.11,snap:true,approachX:-1.24,ms:10});
      wide();
      const eye=cam.position.clone(),orientation=cam.quaternion.clone(),fov=cam.fov;
      let last;
      for(let ms=0;ms<=INTRO_MS;ms+=10){
        wide();openingCamera(cam,ms/INTRO_MS,12+ms*.001);
        assert.ok(cam.position.z<13.8||cam.position.y>10.4,'camera intersected gate');
        if(!last)assert.ok(cam.rotation.x>.8);
        else{
          assert.ok(Math.abs(cam.rotation.x-last.tilt)<.017,'tilt jump');
          assert.ok(cam.position.distanceTo(last.eye)<.16,'position jump');
          assert.ok(cam.position.z<=last.eye.z,'backtracked');
        }
        last={tilt:cam.rotation.x,eye:cam.position.clone()};
      }
      assert.ok(cam.position.distanceTo(eye)<1e-6);
      assert.ok(cam.quaternion.angleTo(orientation)<1e-6);
      assert.equal(cam.fov,fov);
    }
  }
});
