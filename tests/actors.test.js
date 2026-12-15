import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Group,Vector3,Quaternion,Matrix4} from 'three';
import {player} from '../src/actors/player.js';
import {foe,poseEnemy,response} from '../src/enemies.js';
import {guideStrike,plant,posePilot,reachGuard,stride} from '../src/actors/pose.js';
import {crewPaces,pilotPace,ease} from '../src/motion.js';
import {duty} from '../src/exploration.js';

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

test('guided contact preserves the arm chain and releases cleanly into idle',()=>{
  const r=factory(-1),{arm,elbow,twist,wrist}=r.limbs[1];
  const joints=[arm,elbow,twist,wrist,r.blade,r.tip];
  posePilot(r,base);
  const neutral=joints.map(position);
  let previous=null;
  for(const phase of [-.3,-.16,-.05,0,.18,.33]){
    posePilot(r,{...base,cut:.93,pulse:.84});
    const target=V(.7,2,-1.5);
    previous=guideStrike(r,target,V(0,0,1),base,phase,16,previous);
    finite(r);
    if(!phase){
      const a=position(r.edge),d=position(r.tip).sub(a);
      const u=target.clone().sub(a).dot(d)/d.lengthSq();
      assert.ok(u>0&&u<1&&a.addScaledVector(d,u).distanceTo(target)<1e-5);
    }
    for(const joint of joints)assert.ok(Math.abs(position(joint.parent).distanceTo(position(joint))-joint.position.length())<1e-6);
  }
  posePilot(r,base);
  joints.forEach((joint,i)=>assert.ok(position(joint).distanceTo(neutral[i])<1e-6,joint.name));
});

test('shoulder leads torso and pelvis, with a mirrored response and no residual recoil',()=>{
  const at=(t,side=1)=>response({t:0,side,strength:1},t);
  assert.equal(at(20).torso,0);assert.ok(at(20).plate>0);
  assert.equal(at(42,-1).plate,-1);assert.equal(at(48).sink,0);
  assert.equal(at(91).torso,1);assert.equal(at(142).sink,1);
  assert.deepEqual(at(245),response(null,0));
});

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

test('cast keeps its relative stature on a shared floor without scaling any joints',()=>{
  // The drawn sword extends above the helmet in the bind pose.
  const heights=[3.1492,3.7335,4.0304,3.9124,5.203];
  for(const [i,height] of heights.entries()){
    const r=factory(i-1),bounds=new Box3();
    if(i===0){r.blade.visible=false;r.stored.visible=true;}
    r.root.traverseVisible(m=>{if(m.isMesh)bounds.expandByObject(m,true);});
    assert.ok(Math.abs(bounds.max.y-height)<.001,r.root.name+' silhouette');
    assert.ok(Math.abs(bounds.min.y)<1e-6,r.root.name+' floor');
    for(const l of r.limbs)
      assert.ok(Math.abs(new Box3().setFromObject(l.ankle,true).min.y)<1e-6,'both feet planted');
    for(const node of [r.root,r.frame,...r.bones])assert.ok(node.scale.equals(V(1,1,1)),node.name);
    if(i>0){
      assert.ok(Math.abs(r.height-bounds.max.y)<1e-6);
      assert.ok(r.headHeight>bounds.max.y+.18,'word anchor above armor');
    }
  }
});

test('regent rear socket and heat vanes move with the torso and dim when stunned',()=>{
  const r=factory(3);
  const pose=(stun,job)=>poseEnemy(r,{clock:.54,prep:0,attack:0,wobble:0,recoil:0,job,stun});
  pose(0,duty(3,0));
  const heat=r.finishState.thermal.value;
  const socket=r.body.localToWorld(r.core.clone());
  assert.ok(socket.z<0&&heat.y===1);
  assert.ok(new Set(r.rays.map(o=>o.rotation.x)).size===5);
  const open=r.rays.map(o=>o.rotation.z);
  pose(1);finite(r);
  assert.ok(heat.y<.1&&r.body.localToWorld(r.core.clone()).y<socket.y);
  r.rays.forEach((o,i)=>assert.ok((o.rotation.z-open[i])*(i<5?1:-1)>.2));
  pose(0,duty(3,0));
  assert.equal(heat.y,1);
  assert.deepEqual(r.rays.map(o=>o.rotation.z),open);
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
    assert.equal(l.digits.length,4);
    for(const b of [...l.digits,l.thumb])assert.equal(b.parent,l.wrist);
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
        r.pelvis.position.clone().add(l.leg.position.clone().applyQuaternion(r.pelvis.quaternion)),
        r.pelvis.position.clone().add(l.leg.position.clone().add(V(0,0,-.6)).applyQuaternion(r.pelvis.quaternion))];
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

test('guard contact IK reaches a world target without stretching the upper or lower arm',()=>{
  for(let id=0;id<4;id++){
    const r=factory(id),l=r.limbs[0];
    r.root.position.set(3,1,4);r.root.rotation.y=-.7;
    poseEnemy(r,{clock:1,prep:1,attack:.6,wobble:.2,recoil:.04});
    const a=l.elbow.position.length(),b=l.wrist.position.length(),c=l.contactOffset.length();
    const target=position(l.arm).addScaledVector(V(.1,-.6,.9).normalize(),.8*(a+b)+c);
    reachGuard(l,target,1);finite(r);
    const contact=l.wrist.localToWorld(l.contactOffset.clone());
    assert.ok(contact.distanceTo(target)<1e-5,'effector '+id);
    reachGuard(l,V(25,100,-200),1);finite(r);
    assert.ok(Math.abs(position(l.arm).distanceTo(position(l.elbow))-a)<1e-6);
    assert.ok(Math.abs(position(l.elbow).distanceTo(position(l.wrist))-b)<1e-6);
    assert.ok(position(l.arm).distanceTo(l.wrist.localToWorld(l.contactOffset.clone()))<=a+b+c+1e-6);
  }
});

test('movement alternates toe lift, then returns to rest and resets on cart travel',()=>{
  const r=factory(-1),lifted=new Set();
  stride(r,16,true);
  for(let j=0;j<48;j++){
    r.root.position.z-=.055;
    stride(r,16);posePilot(r,base);finite(r);
    const active=r.limbs.map(l=>Math.abs(l.toe.rotation.x)>.01);
    assert.ok(!active.every(Boolean));
    active.forEach((yes,i)=>{if(yes)lifted.add(i);});
  }
  assert.equal(lifted.size,2);
  for(let j=0;j<40;j++)stride(r,16);
  posePilot(r,base);
  assert.ok(r.limbs.every(l=>Math.abs(l.toe.rotation.x)<1e-6));
  r.root.position.z-=14;stride(r,16,true);
  assert.equal(r.gait.amount,0);assert.equal(r.gait.phase,0);
});

function groundPose(r,exploring=false){
  if(r.id==null)posePilot(r,exploring?{...base,deploy:0}:base);
  else poseEnemy(r,{clock:0,prep:0,attack:0,wobble:0,recoil:0});
}

// Measure the actual bones in world space, not just the IK targets.
function travel(r,speed,bearing=0,fps=60,exploring=r.id==null){
  const ms=1000/fps;
  r.root.rotation.y=.73;
  const axis=V(0,1,0),yaw=r.frame.rotation.y+r.root.rotation.y;
  const dir=V(Math.sin(bearing),0,-Math.cos(bearing)).applyAxisAngle(axis,yaw);
  const right=V(1,0,0).applyAxisAngle(axis,yaw);
  stride(r,ms,true,exploring);
  const previous=[null,null],contacts=[0,0];
  let lift=0,air=0,reach=0,opposed=0;
  for(let frame=0;frame<fps*3;frame++){
    r.root.position.addScaledVector(dir,speed/fps);
    stride(r,ms,false,exploring);groundPose(r,exploring);
    if(frame<fps)continue;
    r.root.updateMatrixWorld(true);
    if(!r.gait.feet.some(f=>f.planted))air++;
    for(const [i,l] of r.limbs.entries()){
      const p=position(l.ankle),height=new Box3().setFromObject(l.ankle,true).min.y;
      const relative=p.clone().sub(r.root.position);
      assert.ok(relative.dot(right)*(i?1:-1)>.09,'crossed feet');
      assert.ok(height>-.001,'boot below the deck');
      lift=Math.max(lift,height);
      reach=Math.max(reach,relative.dot(dir));
      if(r.gait.feet[i].planted){
        assert.ok(height<.001,'support leg cannot reach ground');
        // The ankle moves as the foot rolls over the contact patch. Measure
        // the actual heel and toe vertices, not the moving ankle centre.
        let point=p;
        if(r.gait.rollover){
          const heel=l.ankle.localToWorld(V((i?1:-1)*.036,-.414,.21));
          const toe=l.toe.localToWorld(V((i?1:-1)*.054,-.132,-.33));
          const front=toe.y<heel.y;
          point=(front?toe:heel).sub(V((i?1:-1)*(front?.108:.036),0,front?-.474:.21).applyAxisAngle(axis,yaw));
        }
        if(previous[i])assert.ok(previous[i].distanceTo(point)<.001,'stance foot slid');
        else contacts[i]++;
        previous[i]=point;
      }else previous[i]=null;
    }
    if(!bearing){
      const [a,b]=r.limbs;
      const span=joint=>position(a[joint]).sub(position(b[joint])).dot(dir);
      if(Math.abs(span('ankle'))>.9){
        assert.ok(span('wrist')*span('ankle')<0,'same-side arm and foot');
        opposed++;
      }
    }
    if(r.blade?.visible)assert.ok(position(r.tip).y>.2,'dragging blade');
    if(exploring)assert.ok(r.stored.visible&&!r.blade.visible,'sword should stay sheathed');
  }
  assert.ok(contacts.every(n=>n>=1),'both feet must bear weight');
  return {air,lift,reach,opposed,phase:r.gait.phase};
}

test('all chassis plant their boots and bring the opposite wrist forward; running adds flight',()=>{
  for(let id=-1;id<4;id++){
    const r=factory(id),pace=crewPaces[id]??pilotPace;
    const walk=travel(r,pace.walk),run=travel(r,pace.run);
    assert.equal(walk.air,0);
    assert.ok(run.air>5&&run.lift>walk.lift+.13&&run.opposed>20);
    if(id<0){
      assert.ok(run.reach>walk.reach+.1);
      assert.ok(travel(r,pace.sprint).air>run.air);
      assert.ok(travel(r,pace.walk,0,60,false).air>5,'combat still runs at 5 m/s');
    }
    for(const bearing of [Math.PI/2,-Math.PI/2,Math.PI])travel(r,pace.run,bearing);
  }
});

test('stride frequency follows travelled distance, frame rate and chassis size',()=>{
  const r=factory(-1);
  const thirty=travel(r,5,0,30),fast=travel(r,5,0,120);
  assert.ok(Math.abs(thirty.phase-fast.phase)<1e-8);
  const advance=id=>{
    const f=factory(id);
    stride(f,16,true);
    for(let j=0;j<10;j++){f.root.position.z+=.04;stride(f,16);}
    return f.gait.phase-.75;
  };
  const copper=advance(0),heavy=advance(2),boss=advance(3);
  assert.ok(copper>heavy&&heavy>boss);
});

test('exploration rolls heel to toe, recovers the heel and never snaps the knee straight while accelerating',()=>{
  const r=factory(-1);
  for(const fps of [30,60,120]){
    const ms=1000/fps,phases=new Set(),arms=[[],[]];
    stride(r,ms,true,true);
    for(let j=0;j<4*fps;j++){
      const t=(j+.5)*ms;
      const speed=5+1.5*ease(t,1500,2500)+1.9*ease(t,2650,3090);
      r.root.position.z-=speed/fps;
      stride(r,ms,false,true);groundPose(r,true);
      for(const [i,l] of r.limbs.entries()){
        const hip=position(l.leg),knee=position(l.knee),ankle=position(l.ankle);
        const angle=knee.clone().sub(hip).angleTo(ankle.clone().sub(knee));
        assert.ok(angle>.14&&angle<2.35,'knee outside flexion range');
        assert.ok(Math.abs(ankle.x)>.145&&Math.abs(ankle.x)<.46);
        if(t<350)continue;
        const heel=l.ankle.localToWorld(V(0,-.414,.21));
        const tip=l.toe.localToWorld(V(0,-.132,-.33));
        if(r.gait.feet[i].planted){
          assert.ok(Math.abs(Math.min(heel.y,tip.y))<.001,'lost contact while accelerating');
          if(t<1500&&i===0)phases.add(tip.y>.025?'heel':heel.y>.025?'toe':'flat');
        }
        if(t>=2500){
          if(heel.y>.69&&ankle.z>hip.z+.32)phases.add('recovery');
          arms[i].push(position(l.wrist).z-hip.z);
        }
      }
    }
    assert.deepEqual(phases,new Set(['heel','flat','toe','recovery']));
    for(const hand of arms)assert.ok(Math.min(...hand)<-.42&&Math.max(...hand)>.22,'both wrists swing');
  }
});

test('the right palm reaches the stowed grip before extending the edge, including aerial entries',()=>{
  const r=factory(-1);
  r.root.position.set(4,6,9);r.root.rotation.y=-.81;
  for(const flight of [0,1]){
    let length=0;
    for(let i=0;i<=100;i++){
      const deploy=i/100;
      posePilot(r,{...base,deploy,flight});finite(r);
      assert.equal(r.blade.visible,deploy>=.36);
      assert.notEqual(r.blade.visible,r.stored.visible);
      if(i===36)assert.ok(position(r.blade).distanceTo(r.stored.localToWorld(V(.046,.19,-.055)))<.001);
      assert.ok(r.foil.scale.y>=length);
      length=r.foil.scale.y;
    }
    assert.equal(length,1);
    assert.equal(r.foil.position.y,0);
  }
});

test('stopping a run finishes the free step before gathering the support leg',()=>{
  const r=factory(-1);
  stride(r,16,true);
  for(let j=0;j<99;j++){r.root.position.z-=.08;stride(r,16);groundPose(r);}
  const i=r.gait.feet.findIndex(f=>f.planted);
  assert.ok(i>=0);
  const support=r.limbs[i].ankle,free=r.limbs[1-i].ankle;
  const p=position(support),start=position(free);
  for(let j=0;j<6;j++){stride(r,16);groundPose(r);}
  assert.ok(position(support).distanceTo(p)<.001);
  assert.ok(position(free).y<start.y-.2);
  for(let j=0;j<14;j++){stride(r,16);groundPose(r);}
  assert.equal(r.gait.amount,0);
  for(const l of r.limbs)assert.ok(Math.abs(position(l.ankle).y-.414)<1e-6);
});

test('floating crews tuck a knee and never take walking steps in the air',()=>{
  for(const id of [1,3]){
    const r=factory(id);
    r.root.position.y=.8;
    const ankles=()=>r.limbs.map(l=>r.frame.worldToLocal(position(l.ankle)));
    groundPose(r);
    const before=ankles();
    assert.ok(before[1].y>before[0].y+.2);
    for(let j=0;j<64;j++){
      r.root.position.x+=.04;stride(r,16);groundPose(r);
      ankles().forEach((v,i)=>assert.ok(v.distanceTo(before[i])<1e-6));
    }
  }
});

test('the carrier squats to lift and keeps the crate between its forearms on every step',()=>{
  const r=factory(2);
  let low,high;
  for(let i=0;i<=320;i++){
    const clock=i*.02,job=duty(2,clock);
    r.root.position.set(job.x,0,job.z);
    r.root.rotation.y=job.yaw;
    stride(r,20);
    poseEnemy(r,{job,clock,prep:0,attack:0,recoil:0,wobble:Math.sin(clock*2.2+2)});
    if(i===0)low=r.pelvis.position.y;
    if(i===50)high=r.pelvis.position.y;
    for(const [index,l] of r.limbs.entries()){
      const contact=l.wrist.localToWorld(l.cradle.clone());
      const relative=contact.sub(V(job.x,job.crateY,job.crateZ));
      assert.ok(relative.distanceTo(V(index?-1.48:1.48,.82,-.28))<.001);
    }
  }
  assert.ok(high>low+.6&&r.pelvis.position.y<high-.6);
});

test('terminal operation raises the free wrist and returns it to rest without sliding the feet',()=>{
  const r=factory(-1),left=r.limbs[0];
  posePilot(r,base);
  const start=position(left.wrist),feet=r.limbs.map(l=>position(l.ankle));
  posePilot(r,{...base,link:1,fold:.42,lean:.4});finite(r);
  const hand=position(left.wrist);
  assert.ok(hand.y>start.y+.4&&hand.z<start.z-.3);
  for(const [i,l] of r.limbs.entries())assert.ok(feet[i].distanceTo(position(l.ankle))<1e-6);
  posePilot(r,base);finite(r);
  assert.ok(position(left.wrist).distanceTo(start)<1e-6);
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
