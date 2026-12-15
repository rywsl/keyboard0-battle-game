import {Vector3} from 'three';
import {angleDelta,crewPaces,ease,pilotPace} from '../motion.js';

// Step length, stance width and the speed range for a running posture.
// The two foundry rigs have similar legs, but the loaded carrier takes
// slower, longer steps. Distances are in metres, speeds in metres/second.
// Combat and boarding still use the original movement thresholds.
const pilot={size:1,width:.32,walk:2.3,run:5};
const roaming={...pilot,...pilotPace};
const crews=[
  {size:1,width:.48,...crewPaces[0]},
  {size:1.18,width:.47,...crewPaces[1]},
  {size:1.18,width:.52,...crewPaces[2]},
  {size:1.53,width:.62,...crewPaces[3]}
];
const tau=2*Math.PI;
const mix=(a,b,t)=>a+(b-a)*t;

export function stride(r,ms,reset=false,exploring=false){
  const p=r.root.position;
  const yaw=r.root.rotation.y+r.frame.rotation.y;
  const fresh=!r.gait;
  const g=r.gait??={previous:new Vector3(),feet:[{},{}]};
  g.profile=crews[r.id]??(exploring?roaming:pilot);
  const dx=p.x-g.previous.x,dz=p.z-g.previous.z;
  const distance=Math.hypot(dx,dz);
  g.previous.copy(p);
  if(fresh||reset||distance>1.6){
    g.phase=g.amount=g.speed=g.run=g.lateral=g.stopping=g.rollover=0;
    g.yaw=yaw;
    g.forward=1;
    for(const foot of g.feet)foot.planted=false;
    return;
  }
  if(ms<=0)return;
  const speed=Math.min(9,distance*1000/ms);
  const blend=1-Math.exp(-ms*.018);
  g.pivot=Math.abs(angleDelta(yaw,g.yaw))>ms*.0028;
  g.yaw=yaw;g.cos=Math.cos(yaw);g.sin=Math.sin(yaw);
  if(speed<.03){
    if(!g.amount)return;
    // Finish the airborne step, then gather the support leg. Do not advance
    // the cycle in place or instantly snap the torso up to the idle height.
    if(!g.stopping)g.brake=g.amount;
    g.stopping+=ms;
    g.amount=g.brake*(1-ease(g.stopping,35,300));
    if(!g.amount)g.phase=g.speed=g.run=0;
    return;
  }
  if(!g.amount)g.phase=r.id==null?.25:.75;
  g.stopping=0;
  g.amount=mix(g.amount,Math.min(1,speed/.8),blend);
  g.speed=mix(g.speed,speed,blend);
  const {size,width,walk,run}=g.profile;
  g.run=ease(g.speed,walk,run);

  // Resolve real displacement in the chassis frame, not the camera frame.
  // Enemy rigs face the opposite way from the pilot in bind space.
  const side=(dx*g.cos-dz*g.sin)/distance;
  const forward=-(dx*g.sin+dz*g.cos)/distance;
  g.lateral=mix(g.lateral,side,blend);
  g.forward=mix(g.forward,forward,blend);
  // Lengthen the flight phase at speed instead of cycling the legs faster
  // than the chassis can carry them. A sidestep has a shorter contact patch.
  const lateral=Math.abs(g.lateral);
  // When turning, fade through the shorter lateral step. Once the hips
  // face the direction of travel the pilot can roll right over the toes.
  g.rollover=g.profile===roaming?ease(g.forward,.64,.98):0;
  const cruise=g.rollover,fast=ease(speed,walk,run);
  const length=mix(.56+.192*speed,1.96+.235*(speed-run),fast);
  const step=mix(.56*size+.24*speed,length,cruise)*(1-.2*lateral);
  // Short double support at a walk, a true flight interval at a run.
  // Limit the side reach so neither ankle crosses the centreline.
  g.width=mix(width+.145*size*lateral,.208-.036*g.run+.65*lateral,cruise);
  const reach=mix((1.155+.115*g.run)*size,1.615-.12*g.run,cruise);
  const support=Math.min((1.08-.22*g.run)*step,reach,
    Math.min(2*(g.width-.15*size),.79*size)/Math.max(.01,lateral));
  g.phase=(g.phase+Math.min(distance,.009*ms)/(2*step))%1;
  g.halfStance=support/(4*step);
  g.reach=support*.5;
}

export function weightShift(r,weight=1){
  const g=r.gait;
  const move=(g?.amount??0)*weight;
  if(!move)return {move:0,run:0,step:0,sway:0,drop:0,lean:0,bank:0};
  const cycle=tau*g.phase,run=move*g.run;
  const step=move*Math.sin(cycle)*g.forward;
  const sway=-Math.cos(cycle)*move;
  // In walking the pelvis rises over the planted leg. Running reverses
  // this: the knee compresses under load, then extends into flight.
  const bob=Math.cos(2*cycle);
  const chassis=(.105*move+.083*run+(.094*run-.037*move)*bob)*g.profile.size;
  // Long, upright passing leg at a walk; compress over the planted boot
  // and spring out of contact at a run. Arms lag the hips slightly.
  const upright=.009-.077*bob;
  // Start descending before the leading heel arrives, not after it.
  const spring=.096+.079*Math.cos(2*cycle+1.06);
  const drop=mix(chassis,upright*move+(spring-upright)*run,g.rollover);
  const lean=(.075*move+.25*run-.093*run*g.rollover)*g.forward;
  const pendulum=move*Math.sin(cycle-.18)*g.forward;
  return {move,run,step,sway,drop,lean,bank:move*g.lateral,pendulum};
}

// Heel, ankle-to-ball and ball-to-tip dimensions in the pilot bind pose.
// Pivot about the contact patch instead of rotating the boot in mid-air.
// The forefoot has its own hinge: it stays flat as the heel peels up.
function rocker(roll,toe){
  const c=Math.cos(roll),s=Math.sin(roll);
  if(roll>=0)return {y:.414*(c-1)+.21*s,z:.414*s+.21*(1-c)};
  const a=roll+toe,h=Math.cos(a),k=Math.sin(a);
  return {y:.282*(c-1)-.144*s+.132*(h-1)-.33*k,
    z:.282*s-.144*(1-c)+.132*k-.33*(1-h)};
}

function pilotStep(phase,half,contact,u,run,reach){
  const heel=.235-.155*run,off=.49+.03*run;
  const load=ease(phase,-half,-.58*half),push=ease(phase,.33*half,half);
  const carry=ease(u,.12,.82),fold=ease(u,0,.28)*(1-ease(u,.28,.72));
  const roll=contact?heel*(1-load)-off*push:
    mix(-off,heel,carry)-(.19+.43*run)*fold;
  const toe=contact?(.46-.06*run)*push:
    (.46-.06*run)*(1-ease(u,0,.39));
  if(contact)return {roll,toe,lift:0,drive:-reach*phase/half};
  // A trailing heel first travels backwards, folds under the hamstring,
  // then passes the other shin. Decelerate the leg before heel strike.
  const arc=Math.sin(Math.PI*u);
  const lift=arc*arc*(.09+.235*run)*(1+.76*run*Math.cos(Math.PI*u))
    +.14*run*ease(u,.55,.77)*(1-ease(u,.77,.97));
  const travel=reach*(1-2*half)/half;
  const drive=reach*(2*ease(u)-1)-travel*u*(1-u)*(1-2*u)
    -(.18+.53*run)*fold+.25*run*ease(u,.51,.75)*(1-ease(u,.75,.94));
  return {roll,toe,lift,drive};
}

// Each leg has its own stance anchor in deck coordinates. Solve it back
// into the rotating chassis before IK. The swing returns heel-first.
export function swingFoot(r,i,target,amount){
  const g=r.gait,foot=g.feet[i],sign=i?1:-1;
  const {profile,halfStance:half,reach,lateral,forward,run}=g;
  const phase=(g.phase+i*.5+.5)%1-.5;
  const contact=Math.abs(phase)<=half;
  let gather=0;
  if(g.stopping){
    const last=Math.abs(phase)<.25;
    const u=last?ease(g.stopping,115,300):ease(g.stopping,0,155);
    const weight=amount/g.amount*g.brake;
    amount=weight*(1-u);
    if(last)gather=.09*weight*Math.sin(Math.PI*u);
  }
  const u=contact?0:((phase<0?phase+1:phase)-half)/(1-2*half);
  const arc=Math.sin(Math.PI*u);
  let drive=contact?-reach*phase/half:
    reach*(2*ease(u,.06,.94)-1)-(.085+.17*run)*forward*forward*Math.sin(tau*u);
  // Lift the heel before the knee passes the planted leg. The toe unrolls
  // independently, and the heel leads again on the way back down.
  const push=Math.sin(Math.PI*Math.min(1,u*2))**2;
  let rise=profile.size*((.19+.32*run)*arc*arc*(1+.47*run*Math.cos(Math.PI*u))*(1-.32*Math.abs(lateral))
    +(.11+.055*run)*push*Math.max(0,forward));
  let roll=forward*(.16*arc*arc*ease(u,.46,.68)-(.36+.7*run)*ease(u,.01,.33)*(1-ease(u,.39,.7)));
  let toe=.32*push;
  if(g.rollover){
    const pilot=pilotStep(phase,half,contact,u,run,reach);
    drive=mix(drive,pilot.drive,g.rollover);
    rise=mix(rise,pilot.lift,g.rollover);
    roll=mix(roll,pilot.roll,g.rollover);
    toe=mix(toe,pilot.toe,g.rollover);
  }
  const x=sign*Math.max(.13*profile.size,g.width+sign*drive*lateral);
  target.x=mix(target.x,x,amount);
  target.z=mix(target.z,-drive*forward,amount);
  target.y+=rise*amount+gather;

  const p=r.root.position;
  const plant=contact&&amount>.92&&!g.pivot;
  if(plant&&foot.planted){
    const dx=foot.x-p.x,dz=foot.z-p.z;
    const localX=dx*g.cos-dz*g.sin,localZ=dx*g.sin+dz*g.cos;
    // Release a pivot before it crosses the other knee on a sharp reversal.
    if(sign*localX>.1&&Math.hypot(localX-target.x,localZ-target.z)<.32*profile.size){
      target.x=localX;target.z=localZ;
    }else foot.planted=false;
  }
  if(plant&&!foot.planted){
    foot.x=p.x+target.x*g.cos+target.z*g.sin;
    foot.z=p.z-target.x*g.sin+target.z*g.cos;
    foot.yaw=g.yaw;
  }
  foot.planted=plant;
  roll*=amount;toe*=amount;
  const yaw=plant?angleDelta(foot.yaw,g.yaw):0;
  if(g.rollover){
    const offset=rocker(roll,toe);
    target.y+=offset.y*g.rollover;
    target.x+=offset.z*Math.sin(yaw)*g.rollover;
    target.z+=offset.z*Math.cos(yaw)*g.rollover;
    // Keep a little bend in the swinging knee. Near full reach the IK
    // otherwise hits a straight-leg singularity and pops on the next step.
    const limb=r.limbs[i],hip=limb.leg.position.clone().applyQuaternion(r.pelvis.quaternion).add(r.pelvis.position);
    const reach=target.distanceTo(hip);
    const soft=(limb.knee.position.length()+limb.ankle.position.length())*.96;
    if(reach>soft&&!contact){
      const limit=soft+.043*(1-Math.exp((soft-reach)/.043));
      target.lerp(hip,g.rollover*(1-limit/reach));
    }
  }
  return {roll,toe,yaw};
}
