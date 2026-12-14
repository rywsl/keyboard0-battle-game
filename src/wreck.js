import {Vector3} from 'three';
import {ease,sat} from './motion.js';

export function resetWreck(f){
  f.wreck=null;
  f.finishState.burn.value.set(0,0);
  f.finishState.brace.value=0;
  f.finishState.occlude(true);
}

export function startWreck(f,{fxAt,wreck,bot},hero){
  const {x,z}=bot.position;
  const away=new Vector3(x-hero.x,0,z-hero.z).normalize();
  // Leave the foreground clear for the pilot's salute.
  const side=Math.sign(away.x-away.z)||1;
  away.x+=side*.56;
  away.z=Math.min(-.29,away.z-.93);
  f.wreck={...wreck,start:fxAt,away:away.normalize(),next:0,erosion:0,ashAt:0};
}

// Called after the usual rig pose, so neither the recoil nor the fall is
// integrated twice. Vent origins follow the shoulders, not a screen point.
export function wreckPose(f,t,pyro,reduced,light){
  const w=f.wreck,age=t-w.start;
  const u=sat(age/w.duration),sag=ease(u,.13,1);
  const force=reduced?.28:1;
  f.root.position.addScaledVector(w.away,force*(1-(1-u)**3)*(f.id===3?.77:1.18));
  f.root.rotation.x-=force*.58*sag;
  f.root.rotation.z+=force*.24*sag;
  f.head.rotation.x-=.43*sag;
  for(const [i,l] of f.limbs.entries()){
    l.arm.rotation.z+=(i?1:-1)*force*.66*Math.sin(u*Math.PI);
    l.elbow.rotation.x-=.46*sag;
  }

  const core=f.body.localToWorld(new Vector3(0,.04,-.09));
  while(w.next<w.blasts.length&&age>=w.blasts[w.next].at){
    const {side,at,size}=w.blasts[w.next++];
    const vent=side?f.limbs[side<0?0:1].arm:f.body;
    const p=vent.localToWorld(new Vector3(0,.1,-f.scale*(side?25:46)));
    pyro.explosion(w.start+at,p,size,reduced);
  }
  const last=w.blasts[w.next-1];
  const pulse=last?(1-sat((age-last.at)/209))**3:.25;
  const flash=pulse*(reduced?.22:1);
  if(light.intensity<flash*12){
    light.position.copy(core);
    light.intensity=flash*12;
  }

  const {burn,breach,occlude}=f.finishState;
  w.erosion=sat((age-w.breach)/(w.duration-w.breach));
  breach.value.set(core.x,core.y,core.z,1/f.height);
  burn.value.set(w.erosion*.88,flash);
  occlude(w.erosion===0);
  if(w.erosion>0&&w.erosion<.86&&age>=w.ashAt){
    w.ashAt=age+36;
    pyro.ashes(t,core,w.erosion*f.height*.78,reduced,w.duration-age);
  }
}
