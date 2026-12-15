import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Mesh,MeshPhysicalMaterial,PerspectiveCamera,Scene,Vector3} from 'three';
import {RenderPipeline} from '../src/rendering.js';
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
        if(!last)assert.ok(cam.rotation.x>.09&&cam.position.y>28);
        else{
          assert.ok(Math.abs(cam.rotation.x-last.tilt)<.031,'tilt jump');
          assert.ok(cam.position.distanceTo(last.eye)<.37,'position jump');
          assert.ok(cam.position.z<=last.eye.z+.005,'backtracked');
        }
        last={tilt:cam.rotation.x,eye:cam.position.clone()};
      }
      assert.ok(cam.position.distanceTo(eye)<1e-6);
      assert.ok(cam.quaternion.angleTo(orientation)<1e-6);
      assert.equal(cam.fov,fov);
    }
  }
});

test('live lens follows centered object-fit cover on both axes for a non-native viewport',()=>{
  for(const [viewport,film] of [[21/9,2],[1.24,4/3],[1.42,4/3],[1.6,16/10],[1.73,16/9]]){
    const capture=new PerspectiveCamera(45,film),live=new PerspectiveCamera(45,viewport);
    openingCamera(capture,0,2.7);
    openingCamera(live,0,2.7,0,film);
    const scale=Math.max(1,viewport/film);
    for(const p of [new Vector3(-13,41,-45),new Vector3(9,35,-36),new Vector3(15,38,-12)]){
      const a=p.clone().project(capture),b=p.clone().project(live);
      assert.ok(Math.abs(a.x*scale*film-b.x*viewport)<1e-6);
      assert.ok(Math.abs(a.y*scale-b.y)<1e-6);
    }
  }
});

test('first sky frame primes only live meshes in HDR and restores culling and render target',async()=>{
  const scene=new Scene(),camera=new PerspectiveCamera();
  const material=new MeshPhysicalMaterial();
  const a=new Mesh(undefined,material),b=new Mesh(undefined,material);
  const off=new Group(),boss=new Mesh(undefined,new MeshPhysicalMaterial());
  const effect=new Mesh();effect.frustumCulled=false;
  off.visible=false;off.add(boss);
  scene.add(a,b,effect,off);
  const previous={},hdr={};
  let target=previous,compiles=0,draws=0;
  const pipeline=Object.assign(Object.create(RenderPipeline.prototype),{
    beauty:{scene,camera},composer:{readBuffer:hdr},
    renderer:{
      getRenderTarget:()=>target,
      setRenderTarget:t=>{target=t;},
      async compileAsync(mesh,cam,world){
        assert.equal(target,hdr);
        assert.equal(cam,camera);assert.equal(world,scene);
        assert.equal(mesh.material,material);
        compiles++;
      }
    },
    render(ms){
      draws++;
      assert.equal(ms,16);
      assert.equal(target,previous);
      assert.ok(!a.frustumCulled&&!b.frustumCulled&&!effect.frustumCulled);
      assert.ok(!off.visible&&boss.frustumCulled);
    }
  });
  const compiling=pipeline.compileOpening();
  assert.equal(target,previous);
  await compiling;
  pipeline.primeOpening(16);
  assert.equal(compiles,1);assert.equal(draws,1);
  assert.ok(a.frustumCulled&&b.frustumCulled&&!effect.frustumCulled);
  pipeline.render=()=>{throw Error('draw');};
  assert.throws(()=>pipeline.primeOpening(16),/draw/);
  assert.ok(a.frustumCulled&&b.frustumCulled&&!effect.frustumCulled);
  pipeline.renderer.compileAsync=async()=>{throw Error('compile');};
  await assert.rejects(pipeline.compileOpening(),/compile/);
  assert.equal(target,previous);
});
