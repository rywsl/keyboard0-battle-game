import {Box3,Vector3} from 'three';
import {enemyFinish} from './actors/surfaces.js';
import {foundry} from './actors/foundry.js';
import {regent} from './actors/regent.js';
import {footfall,reachGuard} from './actors/pose.js';
import {weightShift} from './actors/gait.js';
import {ease} from './motion.js';

export function foe(parent,id){
  const r=id===0||id===2?foundry(parent,id===2):regent(parent,id===3);
  r.arms=r.limbs.map(l=>l.arm);
  r.legs=r.limbs.map(l=>l.leg);
  r.rest=r.pelvis.position.y;
  r.id=id;
  // In the same drawing units as the hulls: the outer lantern grille,
  // carrier vent and breastplate gem, not the pivot behind the armour.
  const socket=id===0?[-7,23,-71]:id===2?[-7,28,-74]:[-4,20,-53];
  r.socket=new Vector3(...socket).multiplyScalar(r.scale);
  if(id===3)r.core=new Vector3(0,18,82).multiplyScalar(r.scale);
  for(const l of r.limbs){
    // Contact anchors from the authored claw, drill and curled knuckle tips.
    const length=l.tool?111:r.waist?42:67;
    l.contactOffset=new Vector3(0,-length,-8).multiplyScalar(r.scale);
    if(id===2)l.cradle=new Vector3(0,-.44,-.06);
  }
  r.finish();
  r.finishState=enemyFinish(r);
  if(id===3)r.armor=r.finishState.brace;
  const bounds=new Box3().setFromObject(r.frame,true);
  r.height=bounds.max.y-bounds.min.y;
  r.headHeight=r.height+(id===3?.28:.19);
  return r;
}

// The struck plate moves first. Only then does the impulse reach the spine
// and finally the feet. Braced armour never receives a reaction packet.
export function response(hit,time){
  if(!hit)return {plate:0,torso:0,sink:0};
  const t=time-hit.t;
  const pulse=(a,b,c)=>hit.strength*ease(t,a,b)*(1-ease(t,b,c));
  return {plate:hit.side*pulse(0,42,165),torso:hit.side*pulse(23,91,219),sink:pulse(66,142,245)};
}

export function poseEnemy(f,{clock,prep:wind,attack,wobble,recoil,guard,move,side=-1,job,working=1,plate=0,torso=0,sink=0,stun=0}){
  const slam=move==='quake'||move==='rupture'||move==='leap',chop=slam||move==='rift';
  const wing=move==='wing'||move==='surge'||move==='sweep',aim=move==='pulse'||move==='ray';
  const hover=ease(f.root.position.y,0,.45);
  const gait=weightShift(f,(1-attack)*(1-recoil)*(1-hover));
  const {run,sway}=gait;
  const heavy=f.id===2||f.id===3;
  // Keep walking during the windup, but free the upper body for the strike
  // or the crate. A hovering rig trails a leg instead of pedalling in air.
  const grip=(job?.grip??0)*working,bend=grip*(1-(job?.carry??0));
  const free=(1-wind)*(1-grip),step=gait.step*free;
  const hipTurn=gait.step*(heavy?.095:.14);
  const track=f.lead??0;
  const turn=(move==='sweep'?side*.94*(attack-wind):0)-side*(wind*(wing?1.05:.51)-attack*(wing?1.22:.78));
  const knight=!!f.waist;
  f.pelvis.position.x=(heavy?.098:.071)*sway;
  f.pelvis.position.y=f.rest-.025-gait.drop-(heavy?.054:.02)*gait.move-.71*bend
    -(slam?.24:.10)*wind-(chop?.34:.056)*attack+.012*wobble-.13*sink-.53*stun;
  f.pelvis.rotation.set(0,-turn*.16+hipTurn+.047*torso,.037*sway);
  if(f.waist)f.waist.rotation.y=-turn*.33-hipTurn;
  f.body.rotation.set(-.04-gait.lean*free-.26*bend-(chop?.51:.18)*attack+.09*recoil+wind*(chop?.24:0)-.44*stun,
    -turn*(knight?.51:.84)+.04*wobble-(knight?0:hipTurn)-.13*step-.36*track+.22*torso,
    .03*wobble-.08*wind-.068*sway-.085*gait.bank+.105*torso);
  f.head.rotation.set(-.035+.08*wind+.66*gait.lean*free+.09*recoil-.21*stun,
    turn*.51+.1*step-.64*track-.15*torso,-.04*wobble+.062*gait.bank-.09*plate);
  if(f.lantern)f.lantern.rotation.z=.084*wobble+.46*attack-.18*wind;
  f.limbs.forEach((l,i)=>{
    const s=i*2-1;
    const lead=s===side;
    const lift=slam||lead&&chop;
    const fan=wing&&(lead||move==='surge');
    const struck=Math.max(0,s*plate);
    l.shoulder.rotation.set(.16*struck,-.19*s*struck,s*(.033*wobble+.16*wind+.24*struck));
    const pump=(heavy?.21+.14*run:.31+.2*run)*step*s;
    l.arm.rotation.set(-.09+.035*wobble-pump-.27*struck+.35*stun+(lead?-.9*wind+1.35*attack:-.47*attack+.44*wind),
      s*(.08+wind*.22),s*((knight?.11:.045)+(lead?.49:.11)*wind+.11*attack));
    l.elbow.rotation.set(.21+(heavy?.24:.46)*run*free+(lead?1.12*wind-.10*attack:.4*wind+.51*attack),0,0);
    l.wrist.rotation.set(0,0,s*(.08*wobble-.18*attack));
    if(lift){
      l.arm.rotation.x+=3.06*wind;
      l.arm.rotation.z+=s*.39*wind;
      l.elbow.rotation.x-=.57*wind;
    }else if(fan){
      l.arm.rotation.z+=s*(.88*wind+.62*attack);
      l.arm.rotation.y-=s*(.82*wind-.31*attack);
    }else if(aim&&lead){
      l.arm.rotation.x+=1.9*wind;
      l.elbow.rotation.x-=.95*wind;
    }
    if(move==='sweep'){
      l.arm.rotation.z+=s*.59*(wind+attack);
      l.arm.rotation.y+=s*1.03*(attack-wind);
    }
    if(move==='ray'){
      l.arm.rotation.z+=s*.83*(wind+attack);
      l.elbow.rotation.x-=.62*(wind+attack);
    }
    if(move!=='ray'&&(lead||slam)&&guard&&attack>0)reachGuard(l,guard,attack*attack*(3-2*attack));
    if(grip){
      // Hold the case between the two forearm housings, not the tool tips.
      // Rebase the job coordinates with the deck during a station arrival.
      const p=f.root.position;
      const handle=new Vector3(p.x-s*1.48,job.crateY+.82,p.z+job.crateZ-job.z-.28);
      reachGuard(l,handle,grip,l.cradle);
    }
    if(l.grip)l.grip.rotation.x=.13+.33*wind;
    if(l.tool)l.tool.rotation.y=clock*2+attack*7;
    if(l.cape)l.cape.rotation.set(-.06-.22*attack+.04*wobble,.08*wind,.03*wobble);
    const y=knight?42:30,x=knight?80:65;
    const tuck=hover*(i?.43:.18);
    const z=s*(.08-side*(move==='thrust'?.39:.11)*attack)+(i?-.32:.49)*hover;
    footfall(f,l,i,new Vector3(s*(x*f.scale+wind*.042),y*f.scale+tuck,z),tuck,gait.move);
  });
  if(f.rays)f.finishState.thermal.value.set(clock,(1-.91*stun)*(1+.56*wind));
  f.rays?.forEach((ray,j)=>{
    const s=j<5?-1:1;
    const unfold=wing&&s===side||move==='rupture'||move==='ray'||move==='leap';
    const i=j%5,siphon=job?.task==='siphon'?working:0;
    const fan=siphon*(.5+.5*Math.sin(clock*2.1-i*.67));
    const collapse=stun*(1.19-.17*i);
    ray.rotation.z=s*(Math.sin(clock*1.4+i)*.032-.076*run+wind*(unfold?.48:.16)
      -attack*(unfold?.6:.11)+siphon*(2-i)*.061+.104*fan-collapse);
    ray.rotation.x=-.02+.14*wind-(unfold?.7:.21)*attack+.18*fan-.24*stun;
    ray.rotation.y=-s*(.052+.057*i+.11*fan+.38*stun);
  });
}
