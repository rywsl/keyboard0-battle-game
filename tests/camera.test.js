import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {actionBeat} from '../src/motion.js';
import {Director,attackShot} from '../src/camera.js';

const rad=Math.PI/180;
function beat(action,t=140,variation=0){
  const a={action,index:0,duration:300,t:0,finish:action==='终结斩'};
  return actionBeat(a,{t:0,lift:action==='展翼突进'?0:null,variation},t);
}
function rig(){
  const camera=new PerspectiveCamera(39,16/9,.12,190);
  const director=new Director(camera),root={position:new Vector3(-2,0,1)};
  const frame={root,foes:[],enemy:new Vector3(0,0,-1),station:0,compact:false,reduced:false,
    active:true,ms:16,t:0,approachX:-2.42,snap:false};
  const update=(b,overrides)=>director.update({...frame,beat:b,...overrides});
  update(beat('踏步斩',0),{snap:true,active:false});
  return {camera,director,frame,update};
}

test('camera variants use different physical moves, with distinct repeated openers',()=>{
  const shot=(action,t,v)=>attackShot(beat(action,t,v));
  const names=['踏步斩','横斩','上挑','展翼突进','招架','招架反击','破绽突刺','终结斩'];
  assert.equal(new Set(names.map(n=>shot(n).name)).size,8);
  assert.deepEqual([0,1,2].map(v=>shot('踏步斩',120,v).name),['shoulder','track','high']);
  assert.ok(shot('踏步斩',0).distance-shot('踏步斩',270).distance>2);
  assert.ok(Math.abs(shot('横斩',75).slide-shot('横斩',224).slide)>1);
  assert.ok(shot('上挑',280).height-shot('上挑',25).height>3);
  assert.ok(shot('展翼突进').height<1.6);
  assert.ok(shot('招架反击',135).distance<shot('招架反击',0).distance-1);
  assert.ok(shot('终结斩').distance<shot('踏步斩').distance);
});

test('no wrapping or roll even when targets cross behind the pilot at different frame rates',()=>{
  for(const ms of [8,16,33,120]){
    const {director,frame,update}=rig();
    for(let i=0;i<160;i++){
      const old=director.angle;
      frame.enemy.set(Math.sin(i*.09)*4,0,Math.cos(i*.09)*3);
      update(beat(i%2?'终结斩':'展翼突进',300),{ms});
      assert.ok(director.angle>=0&&director.angle<=30*rad);
      assert.ok(Math.abs(director.angle-old)<=.00092*Math.min(ms,50));
      assert.equal(director.roll,0);
    }
  }
});

test('a long pause mid-word does not release the camera and guarding holds until contact',()=>{
  const {director,camera,update}=rig();
  for(let t=0;t<=3000;t+=16)update(beat('展翼突进',t));
  assert.equal(director.shot,'hold');
  assert.ok(director.angle>11*rad&&director.height>3.5);
  const eye=camera.position.clone(),fov=camera.fov;
  for(let t=0;t<300;t+=16)update(beat('招架',t));
  assert.ok(eye.distanceTo(camera.position)<1e-6);
  assert.equal(camera.fov,fov);
  const r=director.radius;
  for(let t=0;t<190;t+=16)update(beat('招架反击',t));
  assert.ok(director.radius<r-.65);
});

test('a final counter releases to wide while a mid-word counter keeps the shoulder',()=>{
  for(const finish of [true,false]){
    const {director,update}=rig();
    const a={action:'招架反击',index:1,duration:240,t:0,finish};
    for(let t=0;t<=1200;t+=16)update(actionBeat(a,{t:-700,lift:0},t));
    assert.ok(finish?director.angle<3*rad:director.angle>15*rad);
  }
});

test('guard execution returns inside the limit before input resumes; final salute does not orbit',()=>{
  for(const lastKill of [false,true]){
    const {director,update}=rig();
    let peak=0;
    for(let t=0;t<=800;t+=8){
      const old=director.angle;
      update({...beat('终结斩',285),execution:t/800},{ms:8,lastKill});
      peak=Math.max(peak,director.angle);
      assert.ok(Math.abs(director.angle-old)<1.9*rad);
    }
    assert.ok(peak>45*rad&&peak<(lastKill?105:60)*rad);
    if(!lastKill)assert.ok(director.angle<=30*rad);
    else assert.ok(director.angle>90*rad);
  }
});

test('reduced motion bypasses attack profiles and kill turns',()=>{
  const {director,update}=rig();
  const wide=director.angle;
  for(let i=0;i<=50;i++)update({...beat('上挑'),execution:i/50},{reduced:true,lastKill:true});
  assert.equal(director.shot,'wide');
  assert.equal(director.angle,wide);
});
