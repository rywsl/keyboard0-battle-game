import {Vector3,Quaternion} from 'three';

const v=(...p)=>new Vector3(...p);
const up=v(0,1,0);
const unit=(v)=>v.clone().normalize();
const turn=(from,to)=>new Quaternion().setFromUnitVectors(unit(from),unit(to));

// Two-link IK in the parent space of the first joint, with a bend pole.
function solve(delta,first,second,pole){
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
export function reachGuard(l,target,weight){
  const {arm,elbow,wrist,contactOffset}=l;
  const delta=arm.parent.worldToLocal(target.clone()).sub(arm.position);
  const axis=unit(delta);
  const joint=delta.addScaledVector(axis,-Math.min(contactOffset.length(),delta.length()*.7));
  const q=solve(joint,elbow.position,wrist.position,v(Math.sign(arm.position.x),-.63,.37));
  const end=q.shoulder.clone().multiply(q.elbow).invert().multiply(turn(contactOffset,axis));
  arm.quaternion.slerp(q.shoulder,weight);
  elbow.quaternion.slerp(q.elbow,weight);
  wrist.quaternion.slerp(end,weight);
}

// Solve in character space. Undo both rotations at the ankle to hold the sole
// parallel to the rail even while the pelvis turns.
export function plant({leg,knee,ankle,toe},target,forward,lift){
  const hip=leg.parent;
  const delta=target.clone().sub(hip.position).applyQuaternion(hip.quaternion.clone().invert()).sub(leg.position);
  const q=solve(delta,knee.position,ankle.position,v(0,0,forward));
  leg.quaternion.copy(q.shoulder);
  knee.quaternion.copy(q.elbow);
  ankle.quaternion.copy(hip.quaternion).multiply(leg.quaternion).multiply(knee.quaternion).invert();
  ankle.rotateX(-forward*lift*.5);
  if(toe)toe.rotation.x=forward*lift*.8;
}

// Distance advances the stride. The stance foot travels back relative to the
// pelvis, while the opposite toe lifts. Ignore spawn, resets and cart travel.
export function stride(r,ms,reset=false){
  const p=r.root.position;
  if(reset||!r.gait){
    r.gait={previous:p.clone(),phase:0,velocity:v(),amount:0};
    return;
  }
  const g=r.gait,delta=p.clone().sub(g.previous).setY(0);
  g.previous.copy(p);
  if(ms<=0)return;
  const distance=delta.length(),blend=1-Math.exp(-ms*.023);
  g.phase+=Math.min(distance,ms*.0065)*Math.PI/.76;
  g.amount+=(Math.min(1,distance*440/ms)-g.amount)*blend;
  if(distance>1e-5)g.velocity.lerp(delta.normalize(),blend);
}

export function footfall(r,l,i,target,lift){
  const g=r.gait;
  if(g&&g.amount>.001){
    const phase=g.phase+Math.PI*i;
    const dir=g.velocity.clone().applyQuaternion(r.frame.getWorldQuaternion(new Quaternion()).invert()).setY(0);
    const swing=Math.max(0,Math.sin(phase));
    const rise=.16*g.amount*swing*swing;
    target.addScaledVector(dir,-.22*g.amount*Math.cos(phase));
    target.y+=rise;lift+=rise;
  }
  plant(l,target,-1,lift);
}


const mix=(a,b,t)=>a+(b-a)*t;
export function posePilot(r,{idle,pulse,cut,anticipation,side,block,counter,rising,spinning,
  sidestep,dash,finish,chase=false,dive=false,switching=false,onCart,leap,recoil,thrust,flight=0,swing=0,flourish=0,glance=0,
  seat=0,fold=0,landing=0,stow=0,lean=0,guard=0,slip=0,bank=side,draw=0,stroke=0,drive=0,link=0}){
  const brace=block?Math.max(guard,Math.min(1,pulse*1.75)):0,strike=block?0:cut;
  const air=Math.sin(Math.PI*leap),liftOff=Math.max(air,flight);
  const run=(r.gait?.amount??0)*(1-pulse)*(1-liftOff)*(1-seat)*(1-brace);
  const step=run*Math.sin(r.gait?.phase??0);
  const weight=.044*run+.055*Math.abs(step)+.06+.12*pulse+.15*brace+.17*air+.31*landing+.16*draw+.28*slip;
  const overhead=dive?Math.sin(Math.PI*Math.min(1,pulse+.3*flight)*.5)*flight:0;
  const wind=side*(strike*(spinning?1.85:.64)-anticipation*1.46)+.73*swing;
  const hipRoll=.056*step-.12*swing-.085*flight*bank-.19*switching*swing+.09*flourish;
  const twist=wind+.16*step-.42*brace-.38*flourish-.62*side*slip+.49*switching*swing-.48*link;
  r.pelvis.position.set(sidestep?-.19*pulse:.04*strike,mix(1.83-weight,1.15,seat),-.06*strike);
  r.pelvis.rotation.set(.06*landing,twist*.22,hipRoll*.36);
  r.waist.rotation.set(-.17*strike+.09*recoil-.23*landing-.16*lean-.09*run+.1*flourish,
    .11*(1-seat)+twist*.34,hipRoll*.44-.10*side*pulse);
  r.body.rotation.set(-.04-(finish?.3:.13)*strike+.016*idle+.11*brace-.19*flight-.1*seat+.1*flourish,
    twist*.44,.05*idle+.12*side*strike+hipRoll*.2);
  // The head leads the return, counter-rotating relative to the shoulders.
  r.neck.rotation.set(.015*idle+.12*flight,-wind*.29+glance*.32,0);
  r.head.rotation.set(.09*strike-.12*recoil-.1*flourish+.09*seat+.27*link,
    -wind*.47-.08+glance*.68+.29*flourish+.37*link,-.08*side*strike+.09*glance);
  const rest=Math.max(stow,seat);
  for(const [i,l] of r.limbs.entries()){
    const s=i*2-1,lead=i?1:0;
    l.scapula.rotation.set(.045*idle,
      mix(.16*s+.26*s*brace+lead*(strike*.36-anticipation+swing*.6),s*.06,rest),
      s*(.12*pulse+.035*idle+.07*flourish));
    l.shoulder.rotation.set(0,.12*s*brace,s*(.05+.3*pulse+.07*liftOff));
    const reach=i?(rising?.82:thrust?1.28:1.15)*strike-1.2*anticipation:-.68*strike;
    const raise=i?.8*flourish+1.86*overhead:-.18*flourish;
    l.arm.rotation.set(mix(.06+.025*idle+.74*brace+.23*step*s+reach+raise-.22*air-.61*slip,.05+.32*seat,rest),
      mix(s*(.08+.65*brace)+lead*(strike*.48+swing*.56),s*.08,rest),
      s*mix(.23+.16*brace+.33*strike+.48*slip+.65*anticipation+(i?.42:.12)*flourish+(i?.1:.74)*flight,.19,rest));
    l.elbow.rotation.x=mix(.24+.96*brace+(i?anticipation*2.6+(counter?.43:thrust?-.2:.19)*strike+.47*flourish:.5*strike),
      .34+.84*seat,rest);
    l.twist.rotation.y=s*(.11+.64*brace+.3*strike+.4*seat);
    l.wrist.rotation.set(.04+.12*brace+.15*seat,.1*s,s*(.18*pulse-.06+.13*flourish));
    // Keep the blade low and open the free palm towards the terminal.
    if(!i){
      l.arm.rotation.x+=1.18*link;
      l.arm.rotation.z+=.19*link;
      l.elbow.rotation.x+=.49*link;
      l.twist.rotation.y-=1.1*link;
      l.wrist.rotation.x+=.44*link;
    }
    const open=i?(onCart?.3:0):.21+.49*brace+.21*liftOff+.18*strike+.63*link;
    l.digits.forEach((b,j)=>{b.rotation.z=s*open*(1-j*.09);b.rotation.x=(1.5-j)*open*.15;});
    l.thumb.rotation.y=s*(.12+.6*open);
    const flare=pulse*(dash?.28:finish?.32:.15)+liftOff*.53+.23*flourish;
    const flap=stroke*(1-s*bank*.13)-draw*.83;
    l.wing.rotation.set(-.04-.3*flare-.88*fold-.32*draw+.34*stroke,s*(.04+.21*flare-.29*fold-.43*drive-.39*overhead)+.31*chase*swing,
      s*(-.095+flare+.035*idle-.25*fold+.38*flap)+.12*swing);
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
    footfall(r,l,i,foot,lift);
    l.skirt.rotation.x=l.leg.rotation.x*.63;
    l.skirt.rotation.z=s*(.08+Math.abs(l.leg.rotation.x)*.22);
  }
  r.scabbard.rotation.x=-.12-.28*pulse-1.02*seat;
  r.blade.visible=!onCart;r.stored.visible=onCart;
  // Blade orientation is authored in pilot space and remains palm-mounted.
  const x=.97-1.04*brace+(side===1?-1.88:.24)*strike-1.45*swing-.7*anticipation;
  const y=-.68+1.58*brace+(rising?1.76:finish?.33:.68)*strike+4.1*anticipation;
  const z=-.24-.36*brace-(thrust?3:1.25)*strike;
  const blade=v(x,y,z)
    .lerp(v(.25,1,.16),overhead)
    .lerp(v(.19,-1,-1.65),dive?strike:0)
    .lerp(v(-side*1.47,-1.24,-1.74),switching?strike:0)
    .lerp(v(.8,-.28,1.4),slip).lerp(v(1.15,1.03,.22),flourish).lerp(v(.22,-1,.46),stow);
  const inverse=new Quaternion();
  for(let p=r.limbs[1].wrist;p!==r.frame;p=p.parent)inverse.premultiply(p.quaternion);
  r.blade.quaternion.copy(inverse.invert()).multiply(turn(up,blade));
  r.blade.rotateY(.52*strike+.25*flourish);
}
