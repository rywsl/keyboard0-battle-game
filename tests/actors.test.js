import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3,Quaternion,Matrix4} from 'three';
import {player} from '../src/actors/player.js';
import {foe,poseEnemy} from '../src/enemies.js';
import {plant,posePilot} from '../src/actors/pose.js';

const V=(...p)=>new Vector3(...p);
const position=b=>b.getWorldPosition(V());
const factory=id=>id<0?player(new Group()):foe(new Group(),id);
const base={idle:0,pulse:0,cut:0,anticipation:0,side:1,block:false,counter:false,rising:false,
  spinning:false,sidestep:false,dash:false,finish:false,onCart:false,leap:0,recoil:0,thrust:false};
function finite(r){
  r.root.updateMatrixWorld(true);
  r.skeleton.update();
  for(const b of r.bones){
    assert.ok(b.matrixWorld.elements.every(Number.isFinite),b.name+' world transform');
    assert.ok(Math.abs(b.quaternion.length()-1)<1e-8,b.name+' unit rotation');
  }
  assert.ok([...r.skeleton.boneMatrices].every(Number.isFinite));
}

test('all five rebuilt actors have unique rigid bones and valid geometric attributes',()=>{
  for(let id=-1;id<4;id++){
    const r=factory(id),names=r.bones.map(b=>b.name);
    assert.equal(new Set(names).size,names.length);
    assert.equal(r.bones.length,r.skeleton.bones.length);
    let meshes=0,triangles=0;
    r.root.traverse(m=>{
      if(!m.isMesh)return;
      meshes++;
      assert.ok(m.parent.isBone,'each armor island is bone mounted');
      const g=m.geometry,n=g.attributes.position.count;
      for(const name of ['position','normal','color','alloy']){
        const a=g.getAttribute(name);
        assert.equal(a.count,n,name+' vertex count');
        assert.ok([...a.array].every(Number.isFinite),name+' finite values');
      }
      assert.equal(g.index.count%3,0);
      for(const i of g.index.array)assert.ok(i>=0&&i<n);
      for(let i=0;i<n;i++){
        const a=g.attributes.normal;
        assert.ok(Math.abs(Math.hypot(a.getX(i),a.getY(i),a.getZ(i))-1)<1e-5);
      }
      triangles+=g.index.count/3;
    });
    assert.ok(meshes>=18&&triangles>8000);
    finite(r);
    for(let i=0;i<r.bones.length;i++){
      const rest=new Matrix4().multiplyMatrices(r.bones[i].matrixWorld,r.skeleton.boneInverses[i]);
      assert.ok(rest.elements.every((v,j)=>Math.abs(v-(j%5===0?1:0))<1e-8));
    }
  }
});

test('pilot has independent spine, shoulder, forearm, wrist, knee, ankle and feather channels',()=>{
  const r=factory(-1);
  assert.equal(r.body.parent,r.waist);
  assert.equal(r.waist.parent,r.pelvis);
  for(const l of r.limbs){
    assert.equal(l.arm.parent,l.scapula);
    assert.equal(l.shoulder.parent,l.scapula);
    assert.equal(l.elbow.parent,l.arm);
    assert.equal(l.twist.parent,l.elbow);
    assert.equal(l.wrist.parent,l.twist);
    assert.equal(l.knee.parent,l.leg);
    assert.equal(l.ankle.parent,l.knee);
    assert.equal(l.toe.parent,l.ankle);
    assert.equal(l.spar.parent,l.wing);
    assert.equal(l.feathers.length,3);
    for(const feather of l.feathers)assert.equal(feather.parent,l.spar);
  }
  const before=r.limbs[0].feathers[1].quaternion.clone();
  r.limbs[0].feathers[0].rotateZ(.8);
  assert.ok(r.limbs[0].feathers[1].quaternion.equals(before));
  assert.equal(r.blade.parent,r.limbs[1].wrist);
  assert.equal(r.edge.parent,r.blade);
  assert.equal(r.tip.parent,r.blade);
});

test('two bone foot IK reaches targets and clamps singular or unreachable positions',()=>{
  for(let id=-1;id<4;id++){
    const r=factory(id);
    r.root.position.set(2,1,-3);r.root.rotation.y=.76;
    r.pelvis.rotation.set(0,.4,0);
    for(const [i,l] of r.limbs.entries()){
      const s=i*2-1,h=id<0?.414:id===1||id===3?42*r.scale:30*r.scale;
      const targets=[V(s*.48,h,-s*.14),V(s*.39,h+.18,.09),V(100,-100,50),
        r.pelvis.position.clone().add(l.leg.position),
        r.pelvis.position.clone().add(l.leg.position).add(V(0,0,-.6).applyQuaternion(r.pelvis.quaternion))];
      for(const target of targets){
        const hip=r.pelvis.position.clone().add(l.leg.position.clone().applyQuaternion(r.pelvis.quaternion));
        const lengthA=l.knee.position.length(),lengthB=l.ankle.position.length();
        const original=target.distanceTo(hip),d=Math.max(Math.abs(lengthA-lengthB)+1e-6,Math.min(lengthA+lengthB-1e-6,original));
        plant(l,target,-1,0);finite(r);
        const actual=r.frame.worldToLocal(position(l.ankle));
        assert.ok(Math.abs(actual.distanceTo(hip)-d)<1e-6,'clamped reach '+id);
        if(original>Math.abs(lengthA-lengthB)+1e-6&&original<lengthA+lengthB-1e-6)
          assert.ok(actual.distanceTo(target)<1e-6,'reachable ankle '+id);
        const foot=l.ankle.getWorldQuaternion(new Quaternion());
        const frame=r.frame.getWorldQuaternion(new Quaternion());
        assert.ok(foot.angleTo(frame)<1e-6,'planted foot orientation '+id);
      }
    }
  }
});

test('all pilot action poses remain finite, hold the sword grip and preserve edge length',()=>{
  const r=factory(-1),expected=r.edge.position.distanceTo(r.tip.position),grip=r.blade.position.length();
  for(const flag of ['idle','block','counter','rising','spinning','sidestep','dash','finish','thrust','onCart']){
    for(const side of [-1,1])for(let j=0;j<=24;j++){
      const u=j/24;
      posePilot(r,{...base,idle:Math.sin(j),pulse:Math.sin(Math.PI*u),cut:Math.sin(Math.PI*u),
        anticipation:Math.sin(Math.PI*Math.min(1,u/.28))*.22,side,[flag]:true,leap:flag==='onCart'?u:0});
      finite(r);
      assert.ok(Math.abs(position(r.edge).distanceTo(position(r.tip))-expected)<1e-6);
      assert.ok(Math.abs(position(r.blade).distanceTo(position(r.limbs[1].wrist))-grip)<1e-6);
      assert.equal(r.blade.visible,flag!=='onCart');
      assert.equal(r.stored.visible,flag==='onCart');
    }
  }
});

test('all guards and boss articulate through windup, swing, recoil and recovery',()=>{
  for(let id=0;id<4;id++){
    const r=factory(id);
    for(let j=0;j<=64;j++){
      const u=j/64;
      poseEnemy(r,{clock:j*.1,prep:Math.min(1,u*2),attack:Math.sin(Math.PI*u),wobble:Math.sin(j),recoil:Math.sin(Math.PI*u)});
      finite(r);
    }
    if(id===0)assert.ok(r.lantern?.isBone);
    if(id===2)assert.ok(r.limbs.some(l=>l.tool?.isBone));
    if(id===3){assert.equal(r.rays.length,10);assert.equal(new Set(r.rays).size,10);}
  }
});
