import {Vector3,Quaternion} from 'three';
import {DIVE} from '../forge-route.js';
import {ease,angleDelta} from '../motion.js';
import {plant,solve} from './pose.js';

const v=(...p)=>new Vector3(...p);
const {jump,apex,hit,pull,kick,land,end}=DIVE;
const windowed=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d));

export function plungeBeat(beat,t){
  const soar=windowed(t,jump,apex,810,hit);
  const launch=windowed(t,kick-45,kick+115,kick+180,land);
  beat.flight=.86*soar+.83*launch;
  beat.drive=windowed(t,jump-85,jump+65,410,605)+.69*launch;
  beat.fold=.91*windowed(t,690,981,kick-100,kick+85);
  beat.landing=windowed(t,0,178,196,jump+120)+windowed(t,land-95,land+30,land+30,end);
  beat.bank=1;
}

// The regent stays facing the furnace until the pilot pushes off. The
// upper spine yields first, then the rear knee drops and the fan buckles.
export function pinRegent(f,t,job,facing){
  const settle=ease(t,0,740),recover=ease(t,kick+65,end);
  const away=Math.PI+angleDelta(job.yaw,Math.PI)*(1-settle);
  f.root.rotation.y=away+angleDelta(facing,away)*recover;
  const bow=windowed(t,hit,hit+116,kick+35,land+135);
  const kneel=windowed(t,hit+35,hit+216,kick+55,land+160);
  f.body.rotation.x-=.77*bow;
  f.head.rotation.x-=.34*bow;
  f.pelvis.position.y-=1.18*kneel;
  for(const [i,l] of f.limbs.entries()){
    const s=i?1:-1;
    l.arm.rotation.x+=(i?.29:.87)*bow;
    l.elbow.rotation.x+=.32*kneel;
    l.arm.rotation.z+=s*.26*bow;
    if(kneel)plant(l,v(s*.88,.462,s*.08+(i?.97:-1.14)*kneel),-1,i?1.9*kneel:0);
  }
  for(const [i,ray] of f.rays.entries()){
    ray.rotation.z+=(i<5?1:-1)*(.83-.09*(i%5))*bow;
    ray.rotation.x-=.44*bow;
  }
}

// Place the wrist a blade-length from the moving heat vent. Aim with
// the palm offset included; the sword remains a rigid child of the hand.
function pierce(r,core,t){
  const {arm,elbow,twist,wrist}=r.limbs[1];
  const wind=windowed(t,440,797,1010,hit);
  const pullOut=ease(t,pull,kick);
  const reach=windowed(t,895,hit,kick,land-48);
  arm.rotation.x+=2.6*wind;
  elbow.rotation.x+=.78*wind;
  if(!reach)return;
  const depth=ease(t,hit,hit+125)*(1-pullOut);
  const distance=r.tip.position.y-.58*depth+.54*pullOut;
  const offset=v(0,distance,0).applyQuaternion(r.blade.quaternion).add(r.blade.position);
  const target=arm.parent.worldToLocal(core.clone()).sub(arm.position);
  const lower=wrist.position.clone().applyQuaternion(twist.quaternion).add(twist.position);
  const axis=target.clone().normalize();
  const hand=target.clone().addScaledVector(axis,-offset.length());
  const q=solve(hand,elbow.position,lower,v(.91,.18,.48));
  arm.quaternion.slerp(q.shoulder,reach);
  elbow.quaternion.slerp(q.elbow,reach);
  const aim=twist.worldToLocal(core.clone()).sub(wrist.position);
  const rotation=new Quaternion().setFromUnitVectors(offset.normalize(),aim.normalize());
  wrist.quaternion.slerp(rotation,reach);
}

export function plungePose(r,f,t){
  const brace=windowed(t,hit-155,hit,kick-15,kick+135);
  const compress=windowed(t,hit-95,hit+118,pull,kick);
  const dive=windowed(t,apex,998,1010,hit);
  const extend=windowed(t,150,555,930,hit+130);
  const shoulder=f.limbs[0].shoulder.localToWorld(v(-.06,.57,.12));
  // Follow the collapsing pauldron until the ankle releases.
  const planted=shoulder.clone().add(v(-.26,-.91+.25*ease(t,pull,kick),.89));
  r.root.position.lerp(planted,brace);
  r.pelvis.position.y-=.42*brace+.22*compress;
  r.waist.rotation.x-=.32*brace+.21*dive;
  r.body.rotation.x-=.29*compress+.18*dive;
  r.body.rotation.y+=.26*brace;
  r.head.rotation.x-=.33*extend+.13*brace;
  r.head.rotation.y-=.53*brace;
  for(const wing of r.wings)wing.rotation.x+=.67*brace;
  const left=r.limbs[0];
  left.arm.rotation.x+=1.57*extend;
  left.arm.rotation.z-=.85*brace;
  left.elbow.rotation.x+=.42*brace;
  if(brace){
    for(const [i,l] of r.limbs.entries()){
      const at=r.frame.worldToLocal(l.ankle.getWorldPosition(v()));
      const foot=i?r.frame.worldToLocal(shoulder):v(-.49,.94,.68);
      plant(l,at.lerp(foot,brace),-1,i?.29*brace:1.42*brace);
      l.skirt.rotation.x=l.leg.rotation.x*.63;
    }
  }
  pierce(r,f.body.localToWorld(f.core.clone()),t);
}
