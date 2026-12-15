import * as T from 'three';
import {armor,box,glow,pivot,ring,tube} from './geometry.js';
import {furnace,platform,upper,lower,trolley} from './forge-route.js';
import {deviceProgress} from './exploration.js';
import {ease} from './motion.js';

const steel=0x667681,frame=0x253845,black=0x14212b,copper=0xb47747,paint=0xb95526;
const ceramic=0xcac9b8,ion=0x61e9ff,amber=0xff9c39,half=Math.PI/2;
const v=(...p)=>new T.Vector3(...p);
function moving(parent,...p){
  const part=pivot(parent,...p);
  part.userData.satin=part.userData.propShadow=true;
  return part;
}

// A disused furnace breaker. The floating core and segmented ceramic
// petals open independently from the turntable as the pilot approaches.
function resonator(base){
  const [{x,z}]=furnace;
  const pad=pivot(base,x,0,z);
  pad.name='Furnace resonator';
  for(const [y,r,h,c] of [[.13,1.91,.23,black],[.36,1.66,.26,frame],[.61,1.34,.24,steel],
    [.83,1.25,.2,black],[.97,1.28,.12,copper],[1.12,1.21,.17,frame]]){
    tube(pad,c,0,y,0,r*.94,r,h,16);
  }
  ring(pad,-amber,0,.28,0,1.72,.025,half);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,dx=Math.sin(a),dz=Math.cos(a);
    armor(pad,i%3?frame:paint,dx*1.5,.45,dz*1.5,.64,.68,.47,0,.75,1,-.58,a);
    tube(pad,copper,dx*1.7,.32,dz*1.7,.087,.09,.12,8);
    box(pad,-amber,dx*1.27,.82,dz*1.27,.32,.044,.089,0,a);
  }
  const turret=moving(pad,0,1.16,0);
  const axis=moving(turret,0,1.34,0);
  for(const s of [-1,1]){
    armor(turret,frame,s*1.02,.64,0,.41,1.69,1.19,-s*.11,.78,1);
    armor(turret,ceramic,s*1.25,.78,.07,.18,1.27,.84,-s*.11,.75,1);
    for(const [d,r,c] of [[1.21,.58,steel],[1.32,.44,black],[1.43,.34,paint],[1.5,.21,copper],[1.54,.124,-ion]])
      tube(turret,c,s*d,1.34,0,r,r,.13,12,0,0,half);
  }
  for(const [d,r,h,c] of [[.83,.67,.51,frame],[.42,.84,.42,black],[.18,.83,.11,copper],
    [-.44,.61,1.14,steel],[-1.07,.73,.22,black],[-1.27,.65,.21,copper],[-1.41,.48,.18,black]]){
    tube(axis,c,0,0,d,r,r,h,16,half);
  }
  const petals=[];
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3,s=Math.sin(a),c=Math.cos(a);
    const petal=moving(axis,0,0,.17);
    petal.rotation.z=-a;
    armor(petal,i%2?paint:ceramic,0,.78,-.93,.72,.26,1.93,0,.74,1,-.04);
    box(petal,black,0,.89,-1.12,.38,.091,1.56);
    box(petal,-ion,0,.941,-1.31,.099,.02,.97);
    box(petal,copper,0,.79,-1.9,.54,.22,.13);
    for(let j=0;j<3;j++)box(petal,steel,0,.96,-.28-j*.12,.49,.064,.054);
    petals.push(petal);
    box(axis,-ion,s*.65,c*.65,-.46,.12,.082,1.25,0,0,-a);
  }
  const rotor=moving(axis);
  for(const d of [-1.96,-1.72])ring(rotor,d< -1.8?copper:steel,0,0,d,.46,.062);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    box(rotor,-ion,.446*Math.sin(a),.446*Math.cos(a),-1.85,.126,.085,.22,0,0,-a);
  }
  ring(axis,copper,0,0,1.11,.49,.073);
  for(let i=-2;i<=2;i++)box(axis,-ion,i*.14,0,1.1,.045,.62-Math.abs(i)*.12,.04);
  const light=glow(axis,ion,0,0,-2.09,4);
  const socket=pivot(axis,0,0,1.18);
  const muzzle=pivot(axis,0,0,-2.11);
  return (r,time,reduced)=>{
    const open=ease(r?.covers.turret??0);
    const active=r?.operation?.node.id==='turret';
    const shot=r?.opener==='turret'?r.approach:1;
    const u=active?deviceProgress(r):1-ease(shot,0,.42);
    const kick=reduced?0:1-ease(shot,0,.29);
    turret.rotation.y=-.37*open;
    axis.rotation.x=.04+.22*(1-open)+.17*kick;
    axis.position.z=.32*kick;
    rotor.rotation.z=reduced?0:time*.32+ease(u)*Math.PI*2;
    for(const [i,petal] of petals.entries())petal.rotation.set(.13*open+.18*u,0,-i*Math.PI/3,'ZXY');
    light.material.opacity=.14+.33*open+.5*u+kick;
    light.scale.setScalar(2.53+3*u+5*kick);
    if(shot<1)return muzzle.getWorldPosition(v());
    return active||r?.near?.id==='turret'?socket.getWorldPosition(v()):null;
  };
}

// A cantilever keeps the low lane and the direct alarm route open.
function balcony(base){
  const {x,y,z,w,d}=platform;
  const deck=pivot(base,x,y,z);
  deck.name='Inspection balcony';
  for(const k of [-3,0,3]){
    armor(deck,frame,1.25,-.64,k,8.38,.67,.58,0,1,.78);
    armor(deck,steel,3.16,-2.05,k,6.22,.47,.47,-.48);
    for(const s of [-1,1])box(deck,copper,1,-.59,k+s*.31,7.92,.11,.048);
    box(deck,paint,4.34,-2.29,k,.58,4.81,1);
  }
  armor(deck,black,0,-.26,0,w,.42,d,0,1,.96);
  for(let i=0;i<5;i++){
    const dz=(i-2)*1.61;
    box(deck,i%2?0x485863:0x354856,0,-.049,dz,w-.27,.096,1.58);
    for(const s of [-1,1]){
      box(deck,steel,s*2.54,.01,dz,.54,.035,1.56);
      box(deck,black,s*2.54,.035,dz,.32,.028,1.27);
      for(let j=-2;j<=2;j++)box(deck,copper,s*2.54,.054,dz+j*.23,.37,.029,.071,0,s*.32);
    }
  }
  for(const s of [-1,1]){
    for(const h of [.77,1.34])tube(deck,steel,s*2.97,h,0,.054,.054,d,8,half);
    for(let i=-2;i<=2;i++){
      armor(deck,paint,s*2.97,.53,i*1.94,.24,1.83,.24,0,.72,1);
      box(deck,-amber,s*2.97,1.36,i*1.94,.26,.12,.29);
    }
    box(deck,copper,s*3,-.18,0,.24,.31,d+.03);
    box(deck,-ion,s*2.05,.015,0,.035,.027,d-.24);
    box(deck,paint,0,-.31,s*d*.5,w,.53,.12);
    for(let j=-4;j<=4;j++)box(deck,black,j*.57,-.27,s*(d*.5+.068),.23,.39,.035,.0,0,.54);
  }
  for(const [dz,rad,c] of [[-2.47,1.19,copper],[-2.47,.97,-amber],[2.86,.85,-ion]]){
    ring(deck,c,dz>0?.45:-.82,.028,dz,rad,.034,half);
  }
  for(const s of [-1,1])for(let j=0;j<3;j++)
    box(deck,-amber,-.82+s*.25,.032,-2.94+j*.42,.63,.023,.071,0,-s*.56);
}

function cableway(base){
  balcony(base);
  const root=pivot(base);
  root.name='Furnace cableway';
  for(const end of [lower,upper]){
    const {x,y,z}=end,post=end===lower?10.65:9.97;
    armor(root,frame,post,y+2.31,z,.68,4.83,1.25,0,.73,1);
    armor(root,paint,post,y+.6,z,1.54,1.18,2.26,0,.71,1);
    for(const s of [-1,1]){
      armor(root,steel,post+s*.41,y+2.08,z,.16,2.94,.64);
      box(root,-ion,post+s*.51,y+2.18,z,.053,1.35,.14);
      tube(root,black,post,y+4.38,z+s*.39,.38,.38,1.03,16,0,0,half);
    }
    armor(root,paint,(x+post)/2,y+4.62,z,post-x+1.12,.44,.94);
    armor(root,steel,post-.51,y+3.79,z,.19,1.69,.35,.76);
    for(const s of [-1,1])tube(root,copper,x+s*.19,y+4.29,z,.23,.23,.18,16,0,0,half);
    box(root,-ion,x,y+4.68,z+.49,.94,.063,.043);
  }
  // Both guide lines and the carriage sample the same sagging curve.
  for(let i=0;i<12;i++){
    const a=trolley(i/12),b=trolley((i+1)/12);
    const len=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
    const yaw=Math.atan2(a.x-b.x,a.z-b.z);
    for(const s of [-1,1])tube(root,s===1?steel:black,(a.x+b.x)*.5+s*.17,4.04+(a.y+b.y)*.5,(a.z+b.z)*.5,
      .043,.043,len+.012,8,half+Math.asin((b.y-a.y)/len),yaw);
  }
  const carriage=moving(root);
  carriage.name='Cable carriage';
  armor(carriage,black,0,0,0,.86,.42,1.45,0,1,.7);
  for(const s of [-1,1]){
    armor(carriage,paint,.38*s,.09,0,.12,.54,1.46);
    box(carriage,-ion,.45*s,.07,0,.03,.09,.72);
    for(const k of [-1,1])tube(carriage,steel,.28*s,.11,k*.46,.19,.19,.28,12,0,0,half);
  }
  const bail=moving(carriage);
  for(const s of [-1,1])tube(bail,steel,s*.39,-.44,0,.045,.045,.68,8);
  tube(bail,copper,0,-.76,0,.061,.061,1.1,10,0,0,half);
  const cube=glow(carriage,ion,0,0,.74,1.25);
  return (r,time,reduced)=>{
    const {x,y,z}=trolley(r?.cable??0);
    carriage.position.set(x,y+4.04,z);
    const reach=r?.high?1:r?.covers.zip??0;
    bail.scale.y=.35+.65*ease(reach);
    if(r?.ride)bail.scale.y=1;
    cube.material.opacity=reduced?.34:.36+.17*Math.sin(time*3);
    return ['zip','down'].includes(r?.near?.id)?bail.localToWorld(v(0,-.75,0)):null;
  };
}

export function forgeMachinery(base){
  const pulse=resonator(base),line=cableway(base);
  return (r,t,reduced)=>{
    const core=pulse(r,t,reduced),handle=line(r,t,reduced);
    return core??handle;
  };
}
