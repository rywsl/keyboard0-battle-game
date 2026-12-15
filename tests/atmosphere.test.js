import test from 'node:test';
import assert from 'node:assert/strict';
import {DirectionalLight,Group,ShaderLib,Vector3} from 'three';
import {Combat} from '../src/combat.js';
import {atmosphere} from '../src/atmosphere.js';
import {shadeMetal,trackSun} from '../src/grounding.js';
import {CUE_GAP,RAIL,railBeat,signalCue} from '../src/motion.js';

test('following the pilot keeps static points locked to the shadow texel grid',()=>{
  const sun=new DirectionalLight(),s=sun.shadow;
  s.mapSize.set(1536,1536);
  Object.assign(s.camera,{left:-8,right:8,top:8,bottom:-8,near:1,far:27});
  s.camera.updateProjectionMatrix();
  let start;
  for(let i=0;i<=150;i++){
    trackSun(sun,-12*i/150,48-40*i/150);
    sun.updateMatrixWorld();sun.target.updateMatrixWorld();s.updateMatrices(sun);
    const p=new Vector3(-1,2,31).applyMatrix4(s.matrix).multiplyScalar(1536);
    start??=p.clone();
    for(const axis of ['x','y']){
      const delta=p[axis]-start[axis];
      assert.ok(Math.abs(delta-Math.round(delta))<1e-7);
    }
    assert.ok(sun.position.clone().sub(sun.target.position).distanceTo(new Vector3(-6.6,9,-4.4))<1e-9);
  }
});

test('metal finishes share the directional visibility instead of fetching a second PCF sample',()=>{
  for(const armor of [false,true]){
    const shader={fragmentShader:ShaderLib.standard.fragmentShader};
    shadeMetal(shader,armor);
    const src=shader.fragmentShader;
    assert.match(src,/keyVisibility = .*getShadow\( directionalShadowMap/);
    assert.equal(src.match(/getShadow\( directionalShadowMap/g)?.length,1);
    assert.match(src,/reflectedLight.indirectSpecular\*=shade/);
    assert.ok(src.includes(armor?'vec3(.48,.53,.61)':'vec3(.19,.235,.3)'));
  }
});

test('platform cues follow rail time and issue one arrival per trip, including fractional frame steps',()=>{
  const g=new Combat();
  for(const station of [0,1]){
    g.start(station);g.enter('won');g.depart();g.depart();
    const events=type=>g.events.filter(e=>e.type===type);
    const cue=ms=>signalCue(railBeat('depart',ms),Infinity,false);
    assert.equal(events('depart').length,1);
    assert.equal(cue(95).send,1);
    assert.equal(cue(282).send,0);
    assert.equal(cue(CUE_GAP.depart+95).send,1);
    assert.equal(cue(RAIL.brake).receive,0);
    g.step(RAIL.brake-.01);assert.equal(events('arrival').length,0);
    g.step(17.34);g.step(1350);
    assert.deepEqual(events('arrival').map(e=>e.station),[1-station]);
    assert.equal(cue(RAIL.brake+200).receive,1);
    assert.equal(cue(RAIL.ride-210).transit,0);
    g.step(600);assert.equal(events('reset')[0].station,1-station);
    g.reset(1-station);
  }
});

test('two phase thresholds; a pair of short flashes over one sustained furnace swell',()=>{
  const g=new Combat();g.start(1);
  const b=g.bots[0];
  for(const hp of [910,897,892,415,414,413,0]){b.hp=hp;g.phase(b);}
  assert.deepEqual(g.events.filter(e=>e.type==='phase').map(e=>e.pattern.count),[2,3]);
  const cue=(t,reduced=false)=>signalCue(null,t,reduced);
  assert.equal(cue(95).alarm,1);
  assert.equal(cue(CUE_GAP.phase+95).alarm,1);
  assert.ok(cue(300).alarm<.3&&cue(300).heat===1);
  assert.ok(cue(300,true).alarm<=.4);
  assert.equal(cue(1310).heat,0);
  assert.equal(cue(Infinity).alarm,0);
});

test('one shared flow field, bounded batches and low-motion fallback',()=>{
  const cold=atmosphere(new Group(),false),hot=atmosphere(new Group(),true);
  assert.equal(cold.lava,null);
  assert.equal(hot.lava.geometry.instanceCount,6);
  assert.equal(hot.steam.geometry.instanceCount,24);
  assert.equal(hot.sparks.geometry.attributes.position.count,330);
  const uniforms=hot.lava.material.uniforms;
  assert.equal(cold.steam.material.uniforms.grain.value,uniforms.grain.value);
  hot.update(1,1,false);assert.equal(uniforms.surge.value,1);
  hot.update(2,1,true);assert.equal(uniforms.surge.value,0);
  assert.equal(hot.sparks.visible,false);
  assert.equal(uniforms.clock.value,.56);
});
