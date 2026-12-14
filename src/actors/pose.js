import {Vector3,Quaternion} from 'three';

const v=(...p)=>new Vector3(...p);
const up=v(0,1,0);
const unit=(v)=>v.clone().normalize();
const turn=(from,to)=>new Quaternion().setFromUnitVectors(unit(from),unit(to));

// Solve in character space. Choose the forward pole of each knee explicitly,
// then undo both rotations at the ankle to hold the sole parallel to the rail.
export function plant({leg,knee,ankle,toe},target,forward,lift){
  const hip=leg.parent;
  const delta=target.clone().sub(hip.position).applyQuaternion(hip.quaternion.clone().invert()).sub(leg.position);
  const a=knee.position.length(),b=ankle.position.length();
  const distance=Math.max(Math.abs(a-b)+1e-6,Math.min(a+b-1e-6,delta.length()));
  if(delta.lengthSq()<1e-12)delta.copy(knee.position).add(ankle.position);
  if(delta.lengthSq()<1e-12)delta.set(0,-1,0);
  const reach=delta.normalize().multiplyScalar(distance);
  const along=(a*a-b*b+distance*distance)/(2*distance);
  const pole=v(0,0,forward).projectOnPlane(reach).normalize();
  if(pole.lengthSq()<1e-10)pole.set(1,0,0).projectOnPlane(reach).normalize();
  const upper=unit(reach).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
  const lower=reach.sub(upper);
  leg.quaternion.copy(turn(knee.position,upper));
  knee.quaternion.copy(leg.quaternion).invert().multiply(turn(ankle.position,lower));
  ankle.quaternion.copy(hip.quaternion).multiply(leg.quaternion).multiply(knee.quaternion).invert();
  ankle.rotateX(-forward*lift*.5);
  if(toe)toe.rotation.x=forward*lift*.8;
}

export function posePilot(r,{idle,pulse,cut,anticipation,side,block,counter,rising,spinning,sidestep,dash,finish,onCart,leap,recoil,thrust}){
  const brace=block?Math.min(1,pulse*1.65):0,strike=block?0:cut;
  const air=Math.sin(Math.PI*leap);
  const weight=.06+.09*pulse+.07*brace+.16*air;
  const wind=side*(strike*(spinning?2.2:.88)-anticipation*1.8);
  r.pelvis.position.set(sidestep?-.13*pulse:.025*strike,1.83-weight,-.045*strike);
  r.pelvis.rotation.set(0,wind*.2,0);
  r.waist.rotation.set(-strike*.12+.09*recoil,.11+wind*.37,-.08*side*pulse);
  r.body.rotation.set(-.035+(finish?-.22:-.09)*strike+.008*idle+.14*brace,wind*.43-.29*brace,.04*idle+.11*side*strike);
  r.neck.rotation.set(.01*idle,-wind*.22,0);
  r.head.rotation.set(.05*strike-.08*recoil,-wind*.39-.08,-.04*side*strike);
  for(const [i,l] of r.limbs.entries()){
    const s=i*2-1,lead=i?1:0;
    l.scapula.rotation.set(.06*idle,.16*s+.26*s*brace+lead*(strike*.43-anticipation),s*(.09*pulse+.04*idle));
    l.shoulder.rotation.set(0,.12*s*brace,s*(.05+.23*pulse));
    l.arm.rotation.set(.06+.025*idle+.58*brace+(i?(rising?.54:1.08)*strike-.83*anticipation:-.47*strike),
      s*(.08+.68*brace)+lead*strike*.33,s*(.24+.13*brace+.24*strike+anticipation));
    l.elbow.rotation.x=.24+.85*brace+(i?anticipation*3+(counter?.4:thrust?-.16:.32)*strike:.7*strike);
    l.twist.rotation.y=s*(.11+.64*brace+.3*strike);
    l.wrist.rotation.set(.04+.12*brace,.1*s,(i?1:-1)*(.18*pulse-.06));
    const flare=pulse*(dash?.6:finish?.4:.2)+air*.32;
    l.wing.rotation.set(-.04-.25*flare,s*(.04+.28*flare),s*(-.095+flare+.024*idle));
    l.spar.rotation.z=s*(.04*idle+flare*.48);
    for(const [j,f] of l.feathers.entries()){
      f.rotation.z=s*((1-j)*(.055+.38*flare)+.024*idle);
      f.rotation.y=s*(.05+j*.06)*flare;
    }
    const lift=(i?air*.63:air*.26)+Math.max(0,anticipation)*.45*lead;
    plant(l,v(s*(.45+.09*brace),.414+lift,-s*(.14+.18*strike)-lift*.45),-1,lift);
    l.skirt.rotation.x=l.leg.rotation.x*.6;
    l.skirt.rotation.z=s*(.08+Math.abs(l.leg.rotation.x)*.2);
  }
  r.scabbard.rotation.x=-.12-.28*pulse;
  r.blade.visible=!onCart;r.stored.visible=onCart;
  // The edge direction is defined in pilot space, independent of forearm roll.
  // The grip is always at the palm and the tip follows the whole chain.
  const x=.97-1.04*brace+(side===1?-1.95:.36)*strike-.7*anticipation;
  const y=-.68+1.58*brace+(rising?1.47:finish?.19:.62)*strike+4.1*anticipation;
  const z=-.24-.36*brace-(thrust?3:1.1)*strike;
  const wrist=r.limbs[1].wrist;
  const inverse=new Quaternion();
  for(let p=wrist;p!==r.frame;p=p.parent)inverse.premultiply(p.quaternion);
  r.blade.quaternion.copy(inverse.invert()).multiply(turn(up,v(x,y,z)));
  r.blade.rotateY(.52*strike);
}
