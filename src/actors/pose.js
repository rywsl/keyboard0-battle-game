import {Vector3,Quaternion} from 'three';
import {swingFoot,weightShift} from './gait.js';
import {ease} from '../motion.js';
export {stride} from './gait.js';

const v=(...p)=>new Vector3(...p);
const up=v(0,1,0);
const unit=(v)=>v.clone().normalize();
const turn=(from,to)=>new Quaternion().setFromUnitVectors(unit(from),unit(to));

// Two-link IK in the parent space of the first joint, with a bend pole.
export function solve(delta,first,second,pole){
  const a=first.length(),b=second.length();
  const distance=Math.max(Math.abs(a-b)+1e-6,Math.min(a+b-1e-6,delta.length()));
  if(delta.lengthSq()<1e-12)delta.copy(first).add(second);
  if(delta.lengthSq()<1e-12)delta.set(0,-1,0);
  const reach=delta.normalize().multiplyScalar(distance);
  const along=(a*a-b*b+distance*distance)/(2*distance);
  pole.projectOnPlane(reach);
  if(pole.lengthSq()<1e-10)pole.copy(Math.abs(reach.x)<.9*distance?v(1,0,0):up).projectOnPlane(reach);
  pole.normalize();
  const upper=unit(reach).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
  const lower=reach.sub(upper);
  const shoulder=turn(first,upper);
  const elbow=shoulder.clone().invert().multiply(turn(second,lower));
  return {shoulder,elbow};
}

// The enemy's leading hand or tool follows the guard point near contact.
// Blend from the authored windup, without changing the combat clock.
export function reachGuard(l,target,weight,contactOffset=l.contactOffset){
  const {arm,elbow,wrist}=l;
  const delta=arm.parent.worldToLocal(target.clone()).sub(arm.position);
  const axis=unit(delta);
  const joint=delta.addScaledVector(axis,-Math.min(contactOffset.length(),delta.length()*.7));
  const q=solve(joint,elbow.position,wrist.position,v(Math.sign(arm.position.x),-.63,.37));
  const end=q.shoulder.clone().multiply(q.elbow).invert().multiply(turn(contactOffset,axis));
  arm.quaternion.slerp(q.shoulder,weight);
  elbow.quaternion.slerp(q.elbow,weight);
  wrist.quaternion.slerp(end,weight);
}

export function holdCable(r,target,weight){
  const {arm,elbow,twist,wrist}=r.limbs[0];
  const delta=arm.parent.worldToLocal(target.clone()).sub(arm.position);
  const lower=wrist.position.clone().applyQuaternion(twist.quaternion).add(twist.position);
  const q=solve(delta,elbow.position,lower,v(-1,-.18,.68));
  arm.quaternion.slerp(q.shoulder,weight);
  elbow.quaternion.slerp(q.elbow,weight);
  wrist.rotation.x-=weight*.57;
}

// Right hand crosses the chest to the left hip. The blade pivot is in
// the palm, not at the wrist. Solve for that pivot before releasing the
// hilt, then let the arm follow the outgoing arc into the ready stance.
function drawHilt(r,reach,pull){
  const {arm,elbow,twist,wrist}=r.limbs[1];
  const grip=r.stored.localToWorld(v(.046,.19,-.055));
  grip.add(v(.67,.28,-.48).multiplyScalar(pull).applyQuaternion(r.frame.getWorldQuaternion(new Quaternion())));
  const palm=new Quaternion().setFromAxisAngle(v(0,0,1),-1.25);
  const inClavicle=arm.parent.getWorldQuaternion(new Quaternion()).invert()
    .multiply(r.frame.getWorldQuaternion(new Quaternion())).multiply(palm);
  const delta=arm.parent.worldToLocal(grip).sub(arm.position)
    .sub(r.blade.position.clone().applyQuaternion(inClavicle));
  const lower=wrist.position.clone().applyQuaternion(twist.quaternion).add(twist.position);
  const q=solve(delta,elbow.position,lower,v(.82,-.45,-.83));
  arm.quaternion.slerp(q.shoulder,reach);
  elbow.quaternion.slerp(q.elbow,reach);
  const hand=q.shoulder.multiply(q.elbow).multiply(twist.quaternion).invert().multiply(inClavicle);
  wrist.quaternion.slerp(hand,reach);
}

// Guide only the middle of a cut. The authored draw and recovery still
// determine the silhouette; the target is the moving socket on the hull.
export function guideStrike(r,target,normal,beat,phase,ms,previous){
  const {side,thrust,rising,dive}=beat;
  const weight=ease(phase,-.39,-.04)*(1-ease(phase,.035,.38));
  const {arm,elbow,twist,wrist}=r.limbs[1];
  const authored=wrist.getWorldQuaternion(new Quaternion());
  // Work in the clavicle frame so the shoulder, not the world, carries the
  // arc. A short, off-axis grip leaves room for the hilt on close passes.
  const delta=arm.parent.worldToLocal(target.clone()).sub(arm.position);
  const face=normal.clone().applyQuaternion(arm.parent.getWorldQuaternion(new Quaternion()).invert());
  const across=v(face.z,0,-face.x).normalize();
  if(!thrust){
    const swing=phase*4.7;
    delta.addScaledVector(across,swing*side*(rising||dive?.41:1));
    delta.y+=swing*(rising?1:dive?-1:-.29);
  }
  const lower=wrist.position.clone().applyQuaternion(twist.quaternion).add(twist.position);
  // At reach the tip scores the hull. At close range keep the wrist
  // alongside the plate and run the long edge across it, not through it.
  const depth=delta.dot(face),tight=1-ease(Math.abs(depth),.56,1.12);
  const reach=Math.max(-.5,Math.min(.79,delta.length()-1.92));
  const grip=unit(delta).multiplyScalar(reach).addScaledVector(across,.56);
  const skim=delta.clone().projectOnPlane(face).multiplyScalar(-.62)
    .addScaledVector(across,.41).clampLength(0,Math.sqrt(Math.max(.03,.79**2-depth**2)))
    .addScaledVector(face,depth);
  grip.lerp(skim,thrust?0:tight);
  // Project into the overlap of the arm's reach and the sharpened part
  // of the blade. Aerial passes can otherwise hit with the hilt or miss
  // with the tip when a heavy guard turns its chest.
  const distanceToGrip=grip.distanceTo(delta);
  const safe=unit(delta).multiplyScalar(Math.max(-.69,Math.min(.77,delta.length()-1.16)));
  grip.lerp(safe,1-ease(distanceToGrip,.52,.91)*(1-ease(distanceToGrip,1.72,2.08)));
  const q=solve(grip,elbow.position,lower,v(.95,-.69,.27));
  arm.quaternion.slerp(q.shoulder,weight);
  elbow.quaternion.slerp(q.elbow,weight);
  // Cap joint speeds across changes of lead and IK pole singularities.
  if(previous){
    const lock=weight**4;
    arm.quaternion.copy(previous.arm.rotateTowards(arm.quaternion,.019*ms).slerp(arm.quaternion,lock));
    elbow.quaternion.copy(previous.elbow.rotateTowards(elbow.quaternion,.023*ms).slerp(elbow.quaternion,lock));
  }

  // Preserve the authored world arc as the elbow bends underneath it.
  // Rotate the grip about the wrist, accounting for the palm-to-hilt
  // offset; the blade and both arm segments keep their original lengths.
  const parent=twist.getWorldQuaternion(new Quaternion());
  const aim=arm.parent.localToWorld(delta.add(arm.position))
    .sub(wrist.getWorldPosition(v())).applyQuaternion(authored.clone().invert());
  const origin=r.blade.position;
  const axis=up.clone().applyQuaternion(r.blade.quaternion);
  const along=axis.dot(origin);
  const distance=Math.sqrt(Math.max(0,aim.lengthSq()-origin.lengthSq()+along*along))-along;
  const point=axis.multiplyScalar(Math.max(r.edge.position.y,Math.min(r.tip.position.y,distance))).add(origin);
  const desired=authored.clone().multiply(turn(point,aim));
  const blade=authored.slerp(desired,weight).multiply(r.blade.quaternion);
  if(previous){
    // Ease out of a rapid change of heading but never lag behind a hit.
    const catchUp=phase===0?1:phase>0?0:ms/(ms-145*phase);
    const step=Math.max(.021*ms,previous.blade.angleTo(blade)*catchUp);
    blade.copy(previous.blade.rotateTowards(blade,step));
  }
  wrist.quaternion.copy(parent.invert()).multiply(blade).multiply(r.blade.quaternion.clone().invert());
  return {arm:arm.quaternion.clone(),elbow:elbow.quaternion.clone(),blade};
}

// Solve in character space. Undo both rotations at the ankle to hold the sole
// parallel to the rail even while the pelvis turns.
export function plant({leg,knee,ankle,toe},target,forward,lift,step){
  const hip=leg.parent;
  const delta=target.clone().sub(hip.position).applyQuaternion(hip.quaternion.clone().invert()).sub(leg.position);
  const q=solve(delta,knee.position,ankle.position,v(0,0,forward));
  leg.quaternion.copy(q.shoulder);
  knee.quaternion.copy(q.elbow);
  ankle.quaternion.copy(hip.quaternion).multiply(leg.quaternion).multiply(knee.quaternion).invert();
  if(step)ankle.rotateY(step.yaw);
  ankle.rotateX(-forward*lift*.5+(step?.roll??0));
  if(toe)toe.rotation.x=forward*lift*.8+(step?.toe??0);
}

export function footfall(r,l,i,target,lift,amount){
  const step=amount>.001?swingFoot(r,i,target,amount):null;
  if(!step&&r.gait)r.gait.feet[i].planted=false;
  plant(l,target,-1,lift,step);
}

const mix=(a,b,t)=>a+(b-a)*t;
export function posePilot(r,{idle,pulse,cut,anticipation,side,block,counter,rising,spinning,
  sidestep,dash,finish,chase=false,dive=false,switching=false,onCart,leap,recoil,thrust,flight=0,swing=0,flourish=0,glance=0,
  seat=0,fold=0,landing=0,stow=0,lean=0,guard=0,slip=0,bank=side,draw=0,stroke=0,drive=0,link=0,tune=0,deploy=1}){
  const brace=block?Math.max(guard,Math.min(1,pulse*1.75)):counter?guard:0,strike=block?0:cut;
  const air=Math.sin(Math.PI*leap),liftOff=Math.max(air,flight);
  const gait=weightShift(r,(1-pulse)*(1-liftOff)*(1-seat)*(1-brace));
  const {move,run,step,sway}=gait;
  const pull=ease(deploy,.36,.86),reachHilt=ease(deploy,0,.32)*(1-ease(deploy,.61,1));
  const free=1-ease(deploy,0,.38);
  idle*=1-free*move*.94;
  const load=block?0:anticipation;
  const weight=gait.drop+.06+.12*pulse+.15*brace+.17*air+.31*landing+.16*draw+.28*slip+.18*load;
  const overhead=dive?Math.sin(Math.PI*Math.min(1,pulse+.3*flight)*.5)*flight:0;
  const wind=side*(strike*(spinning?1.85:.64)-anticipation*1.46)+.73*swing;
  const hipRoll=-.12*swing-.085*flight*bank-.19*switching*swing+.09*flourish;
  const twist=wind-.42*brace-.38*flourish-.62*side*slip+.49*switching*swing-.48*link+.94*reachHilt*(1-pull);
  // Drive the hip on the advancing side, but lead with the opposite shoulder.
  const hipTurn=(.115+.06*run-.046*free*run)*step;
  r.pelvis.position.set((sidestep?-.19*pulse:.04*strike)+.062*sway,mix(1.83-weight,1.15,seat),-.06*strike);
  r.pelvis.rotation.set(.06*landing,twist*.22+hipTurn,hipRoll*.36+.038*sway);
  r.waist.rotation.set(-.17*strike+.09*recoil-.23*landing-.16*lean-gait.lean*.68+.1*flourish,
    .11*(1-seat)*(1-free)+twist*.34-hipTurn,hipRoll*.44-.10*side*pulse-.061*sway-.1*gait.bank);
  r.body.rotation.set(-.04-(finish?.3:.13)*strike+.016*idle+.11*brace-.19*flight-.1*seat+.1*flourish-gait.lean*.32,
    twist*.44-hipTurn,.05*idle+.12*side*strike+hipRoll*.2-.21*load);
  // The head leads the return, counter-rotating relative to the shoulders.
  r.neck.rotation.set(.015*idle+.12*flight+gait.lean*.71,-wind*.29+glance*.32+.76*hipTurn,.06*gait.bank);
  r.head.rotation.set(.09*strike-.12*recoil-.1*flourish+.09*seat+.27*link,
    -wind*.47-.08*(1-free)+glance*.68+.29*flourish+.37*link-.55*reachHilt*(1-pull),-.08*side*strike+.09*glance);
  const rest=Math.max(stow,seat);
  for(const [i,l] of r.limbs.entries()){
    const s=i*2-1,lead=i?1:0;
    l.scapula.rotation.set(.045*idle,
      mix(.16*s+.26*s*brace+lead*(strike*.36-anticipation+swing*.6),s*.06,rest),
      s*(.12*pulse+.035*idle+.07*flourish)-lead*.46*load);
    l.shoulder.rotation.set(0,.12*s*brace,s*(.05+.3*pulse+.07*liftOff));
    const reach=i?(rising?.82:thrust?1.28:1.15)*strike-1.2*anticipation:-.68*strike;
    const raise=i?.8*flourish+1.86*overhead:-.18*flourish;
    const swingArm=-s*(gait.pendulum??0);
    const pump=mix(-(i?.16+.09*run:.32+.27*run)*step*s,(.39+.35*run)*swingArm,free);
    const bias=free*(.29*move+.068*run);
    l.arm.rotation.set(mix(.06+.025*idle+.74*brace+pump-.18*run-bias+reach+raise-.22*air-.61*slip,.05+.32*seat,rest),
      mix(s*(.08+.65*brace)+lead*(strike*.48+swing*.56),s*.08,rest),
      s*mix(.23-.09*free*move+.16*brace+.33*strike+.48*slip+.65*anticipation+(i?.42:.12)*flourish+(i?.1:.74)*flight,.19,rest));
    const flex=mix((i?.22:.67)*run,.87*run+(.14+.1*run)*swingArm,free);
    l.elbow.rotation.set(mix(.24+.96*brace+.11*move+flex+(i?anticipation*2.6+(counter?.43:thrust?-.2:.19)*strike+.47*flourish:.5*strike),
      .34+.84*seat,rest),0,0);
    l.twist.rotation.y=s*(.11+.64*brace+.3*strike+.4*seat);
    l.wrist.rotation.set(.04+.12*brace+.15*seat,.1*s,s*(.18*pulse-.06+.13*flourish));
    // Keep the blade low and open the free palm towards the terminal.
    if(!i){
      l.arm.rotation.x+=1.18*link;
      l.arm.rotation.z+=.19*link+.17*tune;
      l.elbow.rotation.x+=.49*link-.15*tune;
      l.twist.rotation.y-=1.1*link+.34*tune;
      l.wrist.rotation.x+=.44*link+.18*tune;
    }
    const open=i?(onCart?.3:.21*free):.21+.49*brace+.21*liftOff+.18*strike+.63*link;
    l.digits.forEach((b,j)=>{b.rotation.z=s*open*(1-j*.09);b.rotation.x=(1.5-j)*open*.15;});
    l.thumb.rotation.y=s*(.12+.6*open);
    const flare=pulse*(dash?.28:finish?.32:.15)+liftOff*.53+.23*flourish;
    const flap=stroke*(1-s*bank*.13)-draw*.83;
    // Uncover the elbows in the rear view. The heavy wing pack trails
    // the torso rather than whipping side to side with every shoulder.
    const sweep=free*move;
    l.wing.rotation.set(-.04-.3*flare-.88*fold-.32*draw+.34*stroke-.19*run,
      s*(.04+.21*flare-.29*fold-.43*drive-.39*overhead-.21*run+.096*sweep)+.31*chase*swing+.68*hipTurn*free,
      s*(-.095+flare+.035*idle-.25*fold+.38*flap+.225*sweep)+.12*swing);
    l.spar.rotation.z=s*(.04*idle+flare*.42-.09*fold+.25*flap);
    l.spar.rotation.x=-.23*drive;
    for(const [j,f] of l.feathers.entries()){
      f.rotation.z=s*((1-j)*(.055+.34*flare-.13*fold+.18*flap)+.025*idle);
      f.rotation.y=s*((.05+j*.06)*flare-(.13+j*.09)*drive);
    }
    // Tuck one knee into the turn, leave the other leg trailing. On board,
    // the ankles stay on the footwell while the pelvis lowers to the seat.
    const inside=(s*bank+1)*.5;
    const lift=(i?air*.63:air*.26)+anticipation*.45*lead+flight*mix(.29,.72,inside);
    const z=-s*(.14+.2*strike+.13*flourish)-air*.3+flight*mix(.53,-.46,inside);
    const foot=v(s*mix(.45+.12*brace+.1*flourish+.3*slip,.35,seat),.414+lift,mix(z,-.88,seat));
    footfall(r,l,i,foot,lift,move);
    l.skirt.rotation.x=l.leg.rotation.x*.63;
    l.skirt.rotation.z=s*(.08+Math.abs(l.leg.rotation.x)*.22);
  }
  const carry=(1-ease(deploy,.52,1))*(1-seat);
  r.scabbard.position.z=18*r.scale-.13*carry;
  r.scabbard.rotation.set(-.12-.28*pulse-1.02*seat-carry*(.49+.22*run),-.58*hipTurn*free,-.20*carry);
  if(reachHilt)drawHilt(r,reachHilt,pull);
  r.blade.visible=!onCart&&deploy>=.36;r.stored.visible=!r.blade.visible;
  const extension=ease(deploy,.38,.87);
  r.foil.visible=extension>0;
  r.foil.scale.y=Math.max(.001,extension);
  r.foil.position.y=(extension-1)*44*r.scale;
  // Blade orientation is authored in pilot space and remains palm-mounted.
  const x=.97-1.04*brace+(side===1?-1.88:.24)*strike-1.45*swing-.7*load;
  const y=-.68+1.58*brace+(rising?1.76:finish?.33:.68)*strike+4.1*load;
  const z=-.24-.36*brace-(thrust?3:1.25)*strike;
  const blade=v(x,y,z)
    .lerp(v(.79,-.39,1.32),.32*move+.68*run)
    .lerp(v(.25,1,.16),overhead)
    .lerp(v(.19,-1,-1.65),dive?strike:0)
    .lerp(v(-side*1.47,-1.24,-1.74),switching?strike:0)
    .lerp(v(.8,-.28,1.4),slip).lerp(v(1.15,1.03,.22),flourish).lerp(v(.22,-1,.46),stow);
  if(reachHilt)blade.lerp(v(-.37,-.67,.79).lerp(v(.98,.12,-.82),pull),reachHilt);
  const inverse=new Quaternion();
  for(let p=r.limbs[1].wrist;p!==r.frame;p=p.parent)inverse.premultiply(p.quaternion);
  r.blade.quaternion.copy(inverse.invert()).multiply(turn(up,blade));
  r.blade.rotateY(.52*strike+.25*flourish);
}
