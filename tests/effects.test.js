import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Particles,SwordTrail} from '../src/effects.js';
import {Pyro} from '../src/pyro.js';
import {SkillFX} from '../src/skill-fx.js';
import {Combat} from '../src/combat.js';
import {equipment} from '../src/exploration.js';

const matrix=(mesh,id)=>{const m=new T.Matrix4();mesh.getMatrixAt(id,m);return m;};
test('station-specific devices share the combat FX pool and release every layer on interruption',()=>{
  const fx=new SkillFX(new T.Scene()),camera=new T.PerspectiveCamera();
  const hero={root:new T.Group(),limbs:[{wrist:new T.Group()}]};
  const foes=Array.from({length:4},()=>({body:new T.Group()}));
  camera.position.set(0,4,8);
  const pool=fx.layers.slice();
  for(const station of [0,1])for(const node of equipment(station)){
    const game=new Combat();
    game.start(station,{exploration:true});
    Object.assign(game.hero,{x:node.x,z:node.z+3});
    game.step(1);game.interact();game.step(node.duration/2);
    const hub=new T.Vector3(node.x,3.5,node.z);
    fx.update(game,foes,hero,camera,false,hub);
    const kinds=pool.filter(m=>m.visible).map(m=>m.material.uniforms.kind.value);
    assert.deepEqual(kinds,[0,1,3,...(node.id==='scan'?game.bots.map(()=>1):node.id==='lift'?[3]:node.id==='cell'?[7,8]:[])]);
    if(node.id==='cell'){
      const flow=pool[4];
      const from=flow.localToWorld(new T.Vector3(0,-.5,0));
      const to=flow.localToWorld(new T.Vector3(0,.5,0));
      assert.ok(from.distanceTo(hub.clone().setY(.09))<1e-6);
      assert.ok(to.distanceTo(hero.root.position.clone().setY(.09))<1e-6);
    }
    game.roam.keys.add('KeyS');game.step(10);
    fx.update(game,foes,hero,camera,false,null);
    assert.equal(fx.used,0);assert.ok(pool.every(m=>!m.visible));
  }
});

test('particle trajectory is independent of rendering step size',()=>{
  const make=()=>{
    const p=new Particles(new T.Scene());
    p.items=[{id:0,origin:new T.Vector3(1,2,3),velocity:new T.Vector3(2,4,-1),t:0,duration:600,color:0xffffff,scale:.03}];
    return p;
  };
  const a=make(),b=make();a.update(200);
  for(let t=10;t<=200;t+=10)b.update(t);
  assert.deepEqual(matrix(a.mesh,0).elements,matrix(b.mesh,0).elements);
  const position=new T.Vector3().setFromMatrixPosition(matrix(a.mesh,0));
  assert.ok(position.distanceTo(new T.Vector3(1.4,2.64,2.8))<1e-6);
});
test('particle pools expire, stay bounded and clear all visible instances',()=>{
  const p=new Particles(new T.Scene());
  for(let n=0;n<12;n++)p.burst(new T.Vector3(),0,0xffffff,64);
  assert.ok(p.items.length<=480);assert.equal(new Set(p.items.map(x=>x.id)).size,p.items.length);
  p.update(100);p.clear();
  assert.equal(p.items.length,0);assert.ok(p.rings.every(r=>!r.mesh.visible));
  const scale=new T.Vector3();
  for(let id=0;id<p.max;id++){scale.setFromMatrixScale(matrix(p.mesh,id));assert.equal(scale.length(),0);}
  p.burst(new T.Vector3(),0);p.update(1000);assert.equal(p.items.length,0);
});
test('short cuts emit tangential sparks without a pressure ring and never bridge two beats',()=>{
  const scene=new T.Scene(),trail=new SwordTrail(scene),pool=new Particles(scene);
  const beat={},base=new T.Vector3(),tip=new T.Vector3(0,2,0);
  trail.update(0,base,tip,true,beat,.42);
  tip.x=1;
  const at=tip.clone().multiplyScalar(.62);
  const tangent=trail.tangent(at,base,tip,beat);
  assert.ok(tangent.distanceTo(new T.Vector3(1,0,0))<1e-6);
  pool.burst(at,8,0xffb76d,8,1,.39,tangent);
  assert.ok(pool.items.every(p=>p.velocity.dot(tangent)>0));
  assert.ok(pool.rings.every(r=>!r.mesh.visible));
  trail.update(8,base,tip,true,beat,.42);
  assert.equal(trail.geometry.drawRange.count,6);
  trail.update(31,base,tip,true,{},1);
  assert.equal(trail.geometry.drawRange.count,0);
  trail.update(50,base,tip,true,beat,.42);
  trail.update(120,base,tip,false);
  assert.equal(trail.samples.length,0);
});

test('landing dust shares the bounded pyro pass and expires in half a second',()=>{
  const p=new Pyro(new T.Scene());
  p.dust(0,{x:2,z:1},1);p.update(80,false);
  assert.equal(p.cursor,5);assert.ok(p.mesh.visible);
  p.update(500,false);assert.ok(!p.mesh.visible);
});

test('sword ribbon is bounded, expires and clears on encounter reset',()=>{
  const trail=new SwordTrail(new T.Scene()),base=new T.Vector3(),tip=new T.Vector3(0,2,0);
  for(let t=0;t<300;t+=5)trail.update(t,base,tip,true);
  assert.ok(trail.samples.length<=14);assert.ok(trail.geometry.drawRange.count<=78);
  const uv=trail.geometry.attributes.uv;
  assert.equal(uv.getX(0),0);assert.equal(uv.getX(1),1);
  assert.ok(uv.getY(0)<uv.getY(2));
  trail.update(360,base,tip,true);
  assert.equal(trail.geometry.drawRange.count,0,'no ribbon spanning separate swings');
  trail.update(500,base,tip,false);assert.equal(trail.geometry.drawRange.count,0);
  trail.update(501,base,tip,true);trail.clear();assert.equal(trail.samples.length,0);assert.equal(trail.geometry.drawRange.count,0);
});
