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
    g.phase=g.amount=g.speed=g.run=g.lateral=g.stopping=0;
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
  // At 5 m/s the old running stride would leave both boots airborne.
  // Keep the walk inside the leg's reach, opening up again for Shift.
  const cruise=g.profile===roaming;
  const extension=cruise?mix(.16,.24,ease(speed,run,roaming.sprint)):.24;
  const step=(.56*size+extension*speed)*(1-.2*lateral);
  // Short double support at a walk, a true flight interval at a run.
  // Limit the side reach so neither ankle crosses the centreline.
  g.width=width+.145*size*lateral;
  const reach=cruise?1.39:(1.155+.115*g.run)*size;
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
  const drop=(.105*move+.083*run+(.094*run-.037*move)*Math.cos(2*cycle))*g.profile.size;
  const lean=(.075*move+.25*run)*g.forward;
  return {move,run,step,sway,drop,lean,bank:move*g.lateral};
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
  const drive=contact?-reach*phase/half:
    reach*(2*ease(u,.06,.94)-1)-(.085+.17*run)*forward*forward*Math.sin(tau*u);
  // Lift the heel before the knee passes the planted leg. The toe unrolls
  // independently, and the heel leads again on the way back down.
  const push=Math.sin(Math.PI*Math.min(1,u*2))**2;
  const rise=profile.size*((.19+.32*run)*arc*arc*(1+.47*run*Math.cos(Math.PI*u))*(1-.32*Math.abs(lateral))
    +(.11+.055*run)*push*Math.max(0,forward));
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
  const roll=amount*forward*(.16*arc*arc*ease(u,.46,.68)-(.36+.7*run)*ease(u,.01,.33)*(1-ease(u,.39,.7)));
  const toe=amount*.32*push;
  return {roll,toe,yaw:plant?angleDelta(foot.yaw,g.yaw):0};
}
