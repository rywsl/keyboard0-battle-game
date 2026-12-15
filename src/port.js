import {viaduct} from './skyline.js';
import * as T from 'three';
import {pivot,box,armor,tube,ring,glow,crystal,shard} from './geometry.js';
import {cargo,devices,deviceProgress,dropSite,LINE} from './exploration.js';
import {ease} from './motion.js';

const iron=0x405261,dark=0x162531,rail=0x8294a0,ochre=0xb56d29,cyan=0x66edff,amber=0xffba5e;
const half=Math.PI/2;

function container(g,{x,z,w,d,h},paint){
  armor(g,paint,x,h*.5,z,w,h,d);
  for(const s of [-1,1]){
    for(const k of [-1,1]){
      box(g,dark,x+s*(w*.5-.17),h*.5,z+k*(d*.5-.17),.37,h,.37);
      box(g,rail,x+s*w*.28,h*.5,z+k*d*.5,.09,h*.86,.08);
      for(const y of [.15,h-.15])box(g,iron,x+s*(w*.5-.17),y,z+k*(d*.5-.17),.46,.3,.46);
    }
    for(const y of [.23,h-.23]){
      box(g,iron,x,y,z+s*d*.5,w,.12,.15);
      box(g,dark,x+s*w*.5,y,z,.17,.18,d);
    }
    for(let i=-2;i<=2;i++)box(g,dark,x+s*w*.5,h*.5,z+i*d*.14,.09,h*.7,.1);
    box(g,dark,x,h*.5,z+s*d*.5,w*.33,h*.35,.07);
    box(g,-amber,x,h*.52,z+s*(d*.5+.041),w*.2,.07,.03);
  }
}

function terminal(base,n,paint){
  const {x,z}=n;
  tube(base,iron,x,.13,z,1.12,1.34,.28,8);
  armor(base,dark,x,1.02,z,1.3,2,.89,0,.9,.7);
  armor(base,paint,x,1.89,z,1.96,1.34,1);
  for(const s of [-1,1]){
    box(base,dark,x,1.96,z+s*.51,1.52,.88,.08);
    for(let j=0;j<4;j++)box(base,-cyan,x-.19+j*.041,2.18-j*.15,z+s*.56,.9-j*.12,.043,.027);
  }
  const hub=pivot(base,x,3.15,z);
  ring(hub,-cyan,0,0,0,.58,.022);
  ring(hub,rail,0,0,0,.68,.049);
  if(n.id==='cell')crystal(hub,-cyan,0,-.47,0,.51,1.01,.51);
  if(n.id==='lift'){
    box(hub,-amber,0,.19,0,.73,.08,.07);
    for(const s of [-1,1])box(hub,-amber,.26*s,0,0,.22,.44,.1,0,0,-s*.52);
  }
  if(n.id==='scan'){
    ring(hub,-amber,0,0,0,.31,.045);
    tube(hub,-cyan,0,0,0,.13,.13,.1,10,half);
  }
  return hub;
}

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
  const rig=pivot(base,0,0,z),ropes=pivot(rig,0,13.66,0),load=pivot(rig),grip=pivot(rig);
  armor(rig,dark,0,14,0,3.3,.68,2.36);
  container(load,{x:0,z:0,w,h,d},ochre);
  box(grip,dark,0,0,0,w*.88,.28,.6);
  const lamps=[];
  for(const s of [-1,1]){
    box(base,ochre,x+s*(w*.5+.12),.03,z,.12,.045,d+.22);
    box(base,ochre,x,.03,z+s*(d*.5+.08),w,.045,.1);
    tube(ropes,rail,s*.98,-.5,0,.033,.033,1,6);
    box(grip,-amber,s*.98,0,.33,.43,.12,.03);
    lamps.push(glow(grip,amber,s*.98,0,.37,2.4));
  }
  return (r,t,reduced)=>{
    const u=reduced?+(r?.hoist===1):r?.hoist??0;
    const moving=r?.operation?.node.id==='lift';
    rig.position.x=11.4+(x-11.4)*ease(u,.22,.72);
    load.position.y=(4.65+.84*ease(u,0,.22))*(1-ease(u,.72,1));
    const release=u<1?0:reduced||r.notice?.node.id!=='lift'?1:ease(r.work-r.notice.t,120,1150);
    grip.position.y=load.position.y+h+.14+9.6*release;
    ropes.scale.y=ropes.position.y-grip.position.y-.14;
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
    start.set(0,0,0);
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
  // Three walkable lanes join the original rail deck at the warning lights.
  for(const s of [-1,1]){
    box(yard,iron,15*s,-1,35,6.36,1.94,46);
    for(let i=0;i<15;i++){
      const z=13.5+i*3;
      box(yard,dark,17.91*s,.26,z,.25,.55,3);
      tube(yard,iron,17.92*s,.8,z,.084,.084,1.6);
      for(const h of [.83,1.52])tube(yard,rail,17.92*s,h,z,.05,.05,3,8,half);
      box(yard,-lit,17.73*s,.59,z,.05,.046,1.6);
      if(i%3===0)for(let j=0;j<4;j++)box(yard,ochre,12.64*s,.035,z+j*.24,.68,.03,.14,0,s*.59);
      if(i%2===0)box(yard,-lit,3.63*s,.022,z,.048,.03,1.89);
      box(yard,rail,3.32*s,.024,z,.048,.016,2.94);
      box(yard,iron,3.39*s,.023,z,.083,.01,2.94);
    }
    for(let i=0;i<9;i++){
      const z=10+i*6;
      const h=14+12*Math.sin(i*17+s)**2;
      shard(yard,forge?0x372d2a:0x2a3339,28*s,-9,z,16,h+12,12,s*.18,.07,7);
      if(i===1)continue;
      if(s<0){
        for(let j=0;j<5;j++){
          const x=-21-j*1.23,pz=z+j%3,high=h*(.46+.17*Math.sin(i+j))+(forge?2:4);
          crystal(yard,forge?0x793121:0x207699,x,-3,pz,3.84,high,3.22,(j-2)*.18);
          shard(yard,-lit,x+1.12,-1,pz,.14,high*.63,.16,(j-2)*.18);
        }
        glow(yard,lit,-20,2,z,6,12,.34);
      }else{
        tube(yard,paint,22,-1,z,2.44,2.67,h,16);
        for(const y of [0,4,6,h*.5-1]){
          tube(yard,dark,22,y,z,2.65,2.65,.27,16);
          tube(yard,-amber,22,y-.27,z,2.5,2.5,.11,16);
        }
        tube(yard,iron,19.5,1,z,.32,.32,h*.94,10);
      }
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
  for(const [i,block] of cargo(+forge).entries())container(yard,block,i%2?ochre:paint);
  for(const z of [18,43])gantry(yard,z,paint);
  const transfer=transferHoist(yard);
  const lift=pivot(yard,12,13,43);
  armor(lift,ochre,0,.58,0,3.55,1.2,2.46);
  for(const s of [-1,1])tube(lift,rail,s*.85,-1.83,0,.045,.045,4,6);
  box(lift,dark,0,.09,0,3.7,.3,2.57);
  for(const s of [-1,1]){
    tube(lift,iron,s*.85,-.17,0,.27,.27,1.72,12,half);
    box(lift,-amber,s*1.05,.54,1.24,.66,.08,.04);
  }
  const load=pivot(lift,0,-5.4,0);
  container(load,{x:0,z:0,w:3,h:1.7,d:2.1},ochre);
  const express=viaduct(yard,true);
  if(!forge)for(const z of [-3.07,2.38]){
    box(yard,dark,3.8,.027,z,2.58,.04,1.54);
    for(const side of [-1,1])box(yard,ochre,3.8+1.31*side,.041,z,.06,.05,1.59);
  }
  const stations=devices.map(n=>terminal(yard,n,paint));
  const duties=workEffects(yard,forge);
  return {duties,update(r,t,reduced){
    express(reduced?0:t+(forge?16:2));
    transfer(r,t,reduced);
    let activeHub=null;
    for(const [i,hub] of stations.entries()){
      const used=r?.used.has(devices[i].id);
      const active=r?.operation?.node===devices[i];
      const u=active?deviceProgress(r):0;
      hub.rotation.y=reduced?0:t*1.4+Math.PI*2*ease(u,.1,.96);
      hub.position.y=used?2.4:3.45+(reduced?0:.15*Math.sin(t*2+i)+.26*Math.sin(u*Math.PI));
      hub.scale.setScalar(used?.25:1+.13*Math.sin(u*Math.PI));
      if(active)activeHub=hub.position;
    }
    lift.position.x=12+(reduced?0:2*Math.sin(t*.63));
    lift.position.y=13+(reduced?0:.35*Math.sin(t*.9));
    return activeHub;
  }};
}
