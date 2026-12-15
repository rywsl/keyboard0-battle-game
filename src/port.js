import {citadel} from './citadel.js';
import {escarpment} from './escarpment.js';
import {freight,container} from './freight.js';
import {terminals} from './terminals.js';
import {forgeMachinery} from './forge-machinery.js';
import {viaduct} from './skyline.js';
import * as T from 'three';
import {pivot,box,armor,tube,glow,shadow} from './geometry.js';
import {dropSite,LINE} from './exploration.js';
import {ease} from './motion.js';

const iron=0x405261,dark=0x162531,rail=0x8294a0,ochre=0xb56d29,cyan=0x66edff,amber=0xffba5e;
const half=Math.PI/2;

function gantry(base,z,paint){
  for(const s of [-1,1]){
    const x=19*s;
    armor(base,iron,x,7.6,z,2.25,16.3,2.14);
    for(let j=0;j<2;j++)tube(base,j?ochre:dark,x+s*(j-.5)*1.2,8,z+1.12,.23,.23,16,8);
    for(const y of [1,6,11,15])box(base,dark,x,y,z,3.2,.37,3.2);
    box(base,iron,s*15.85,11.82,z,.95,8.6,1.12,0,0,-s*.81);
    box(base,-amber,x-s*1.32,7.4,z,.11,4,.28);
  }
  for(const y of [14.68,16.55])box(base,paint,0,y,z,41,.46,2);
  for(let i=-10;i<=10;i++){
    box(base,iron,i*1.9,15.5,z,.25,2.73,.57,0,0,(i%2?1:-1)*.78);
    if(i%2===0)box(base,-amber,i*1.9,14.41,z,.89,.07,.62);
  }
}

// The transfer gantry is ahead of the console. The independent overhead
// freight at the arrival gate stays in motion while the pilot works.
function transferHoist(base){
  const {x,z,w,h,d}=dropSite;
  const rig=pivot(base,0,0,z),sling=pivot(rig,0,13.66,0),ropes=pivot(sling),load=pivot(sling),grip=pivot(sling);
  const contact=shadow(base,w*1.75,d*1.87);
  contact.material=contact.material.clone();
  load.userData.propShadow=true;load.userData.satin=true;
  armor(rig,dark,0,14,0,3.3,.68,2.36);
  container(load,{x:0,z:0,w,h,d},ochre);
  box(grip,dark,0,0,0,w*.88,.28,.6);
  const lamps=[];
  for(const s of [-1,1]){
    box(base,ochre,x+s*(w*.5+.12),.03,z,.12,.045,d+.22);
    box(base,ochre,x,.03,z+s*(d*.5+.08),w,.045,.1);
    box(grip,iron,s*.98,0,0,.47,.29,d*.88);
    for(const k of [-1,1]){
      tube(ropes,rail,s*.98,-.5,k*.66,.032,.032,1,6);
      box(grip,-amber,s*.98,0,k*d*.45,.39,.105,.052);
      tube(rig,ochre,s*.98,13.78,k*.66,.223,.223,.53,12,0,0,half);
    }
    lamps.push(glow(grip,amber,s*.98,0,d*.48,2.4));
  }
  return (r,t,reduced)=>{
    const u=reduced?+(r?.hoist===1):r?.hoist??0;
    const moving=r?.operation?.node.id==='lift';
    rig.position.x=11.4+(x-11.4)*ease(u,.22,.72);
    const height=(4.65+.84*ease(u,0,.22))*(1-ease(u,.72,1));
    sling.rotation.z=reduced?0:.046*Math.sin(2*Math.PI*ease(u,.18,.88));
    load.position.y=height-sling.position.y;
    contact.position.set(rig.position.x+height*.4,.021,z+.22*height);
    contact.scale.set(w*1.75+height*.4,d*1.87+height*.4,1);
    contact.material.opacity=.87/(1+height*.68);
    const release=u<1?0:reduced||r.notice?.node.id!=='lift'?1:ease(r.work-r.notice.t,120,1150);
    grip.position.y=load.position.y+h+.14+9.6*release;
    ropes.scale.y=-grip.position.y-.14;
    for(const lamp of lamps){
      lamp.visible=moving;
      lamp.material.opacity=reduced?.5:.7+.29*Math.sin(t*9);
    }
  };
}

function workEffects(base,forge){
  const cargoArm=pivot(base);
  if(!forge)container(cargoArm,{x:0,z:0,w:2.34,h:1.36,d:1.3},ochre);
  const ray=new T.Mesh(new T.CylinderGeometry(.035,.32,1,12,1,true),
    new T.MeshBasicMaterial({color:forge?0xff741c:cyan,transparent:true,opacity:.46,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));
  base.add(ray);
  const mark=glow(base,forge?0xff7a13:cyan,0,0,0,3);
  const end=new T.Vector3(),start=new T.Vector3(),up=new T.Vector3(0,1,0);
  return (g,foes,alpha)=>{
    const active=!!g&&alpha>.01;
    ray.visible=mark.visible=active;
    cargoArm.visible=active&&!forge;
    if(!active)return;
    const t=g.roam.work*.001;
    if(!forge){
      const job=g.bots[2].job;
      const u=t%12;
      const conveyor=Math.min(1,Math.max(0,(u-6.45)/1.85));
      const returning=Math.min(1,Math.max(0,(u-10)/2));
      cargoArm.position.set(job.x,job.crateY*alpha-1.52*(conveyor-returning),job.crateZ);
      cargoArm.scale.setScalar(alpha);
    }
    const rig=foes[forge?3:1];
    if(forge)start.copy(rig.core);
    else start.set(0,0,0);
    (forge?rig.body:rig.limbs[0].wrist).localToWorld(start);
    if(forge)end.set(6.32,.36,-4+Math.sin(t*2)*2.2);
    else end.set(-7.56+.62*Math.sin(t*2),2.1+Math.cos(t*2.1),-7.44);
    ray.position.lerpVectors(start,end,.5);
    mark.position.copy(end);
    ray.scale.y=start.distanceTo(end);
    ray.quaternion.setFromUnitVectors(up,start.sub(end).normalize());
    mark.material.opacity=alpha*(.7+.25*Math.sin(t*5));
    ray.material.opacity=alpha*(.41+.12*Math.sin(t*7));
  };
}

export function buildPort(base,forge){
  const paint=forge?0x9b4630:0x1a586b,lit=forge?0xff7832:cyan;
  const yard=pivot(base);
  const rock=escarpment(yard,forge),district=forge?null:citadel(yard);
  // Three walkable lanes join the original rail deck at the warning lights.
  for(const s of [-1,1]){
    // The crown sits on overhead girders between the real gantry legs. The
    // old solid piles went through the deck and blocked both side vistas.
    box(yard,iron,s*21.4,14.77,30,6.8,.86,43);
    for(const y of [14.29,15.36])box(yard,dark,s*18.29,y,30,.83,.41,43);
    for(let j=0;j<14;j++){
      box(yard,ochre,s*17.94,14.82,10.5+j*3,.18,1.19,.37,.47);
      box(yard,-lit,s*18.12,14.03,10.5+j*3,.29,.09,1.26);
    }
    for(const z of [18,43])for(const k of [-1,1])
      box(yard,iron,s*19,11.62,z+2.4*k,1.16,7.76,.89,k*.76);
    box(yard,iron,15*s,-1,35,6.36,1.94,46);
    for(let i=0;i<15;i++){
      const z=13.5+i*3;
      box(yard,dark,17.91*s,.26,z,.25,.55,3);
      tube(yard,iron,17.92*s,.8,z,.084,.084,1.6);
      armor(yard,iron,17.85*s,.63,z,.26,.58,.38,-s*.21,.68,1.03);
      box(yard,ochre,17.74*s,.72,z,.14,.16,.31);
      for(const h of [.83,1.52]){
        tube(yard,rail,17.92*s,h,z,.05,.05,3,8,half);
        tube(yard,dark,17.92*s,h,z,.106,.106,.28,8,half);
      }
      if(i%3===0){
        box(yard,dark,17.92*s,1.32,z,.25,.52,.51);
        box(yard,-lit,17.77*s,1.32,z,.06,.073,.31);
      }
      box(yard,-lit,17.73*s,.59,z,.05,.046,1.6);
      if(i%3===0)for(let j=0;j<4;j++)box(yard,ochre,12.64*s,.035,z+j*.24,.68,.03,.14,0,s*.59);
      if(i%2===0)box(yard,-lit,3.63*s,.022,z,.048,.03,1.89);
      box(yard,rail,3.32*s,.024,z,.048,.016,2.94);
      box(yard,iron,3.39*s,.023,z,.083,.01,2.94);
    }
    // The two sides of the arrival gate serve different parts of the port.
    if(s<0){
      for(let j=0;j<3;j++){
        const x=-19-j*6,h=17+Math.sin(j*1.79)*6;
        tube(yard,iron,x,h/2,62,2.7,2.9,h,14);
        tube(yard,dark,x,h+.8,62,1.2,2.73,1.6,14);
        for(let y=1;y<h;y+=4)tube(yard,paint,x,y,62,3,3,.48,14);
        tube(yard,-lit,x,h-.6,62,2.75,2.75,.15,14);
      }
    }else{
      for(const x of [18,30])armor(yard,iron,x,9,61,4,26,5,0,.55,1);
      for(const y of [6,14,21]){
        armor(yard,dark,24,y,61,17,3.56,7);
        box(yard,ochre,24,y-1.17,57.5,17,.21,.25);
        for(let j=0;j<13;j++)box(yard,-lit,16.8+j*1.2,y+.45,57.46,.84,.62,.15);
      }
    }
    // Patrol boundary is a physical hazard stripe, not an invisible timer.
    for(let i=0;i<29;i++)box(yard,ochre,s*(i+.5)*.34,.039,LINE,.18,.031,.58,0,s*.52);
    box(yard,-0xff6533,s*5,.05,LINE+.4,9.99,.03,.057);
  }
  box(yard,forge?-0xff4a13:0x102533,0,-9,33,79,.2,60);
  freight(yard,forge);
  for(const z of [18,43])gantry(yard,z,paint);
  const transfer=forge?null:transferHoist(yard);
  const lift=pivot(yard,12,13,43);
  armor(lift,ochre,0,.58,0,3.55,1.2,2.46);
  const cable=pivot(lift),lines=pivot(cable);
  for(const s of [-1,1])for(const k of [-1,1])tube(lines,rail,s*.85,-.5,k*.67,.033,.033,1,6);
  box(lift,dark,0,.09,0,3.7,.3,2.57);
  for(const s of [-1,1]){
    tube(lift,iron,s*.85,-.17,0,.27,.27,1.72,12,half);
    box(lift,-amber,s*1.05,.54,1.24,.66,.08,.04);
  }
  const load=pivot(cable,0,-5.4,0);
  load.userData.satin=true;
  container(load,{x:0,z:0,w:3,h:1.7,d:2.1},ochre);
  // Clear the upper service deck, its return line and the elevated camera.
  const express=viaduct(yard,true,forge?17.8:9.65);
  if(!forge)for(const z of [-3.07,2.38]){
    box(yard,dark,3.8,.027,z,2.58,.04,1.54);
    for(const side of [-1,1])box(yard,ochre,3.8+1.31*side,.041,z,.06,.05,1.59);
  }
  const stations=forge?forgeMachinery(yard):terminals(yard);
  const duties=workEffects(yard,forge);
  return {duties,update(r,t,reduced){
    rock(t,reduced);district?.(t,reduced);
    express(reduced?0:t+(forge?16:2));
    transfer?.(r,t,reduced);
    const activeHub=stations(r,t,reduced);
    const time=reduced?0:t,cycle=time%19;
    const traverse=ease(cycle,2,8)-ease(cycle,11,17);
    lift.position.x=12-19*traverse;
    lift.position.y=13.26;
    const payOut=ease(cycle,7,9)-ease(cycle,9.8,11.8);
    cable.rotation.z=.068*(Math.sin(2*Math.PI*ease(cycle,2,8.6))-Math.sin(2*Math.PI*ease(cycle,11,17.6)));
    load.position.y=-5.4-3.35*payOut;
    lines.scale.y=-load.position.y-1.7;
    return activeHub;
  }};
}
