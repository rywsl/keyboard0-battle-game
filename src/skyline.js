import {freightRun} from './motion.js';
import {bake,box,armor,pivot,tube,glow,ring,dome,panel} from './geometry.js';

const dark=0x14202b,trim=0xb08247,iron=0x364c5d,cyan=-0x60c5dc,amber=-0xffad55;
const half=Math.PI/2;

function mast(city,x,h,z,length){
  tube(city,iron,x,h+length/2,z,.043,.15,length,7);
  box(city,-0xff5925,x,h+length,z,.19,.27,.19);
  glow(city,0xff5113,x,h+length,z,1.9,1.9,.63);
}

// Staggered command decks hang from one off-centre service spine.
function exchange(city,x,z,h){
  // The spine must stop inside the projecting decks. Coincident front
  // faces used to alternate at the subpixel edges during the title drift.
  armor(city,dark,x,h-12,z,6.2,17,6.23,0,.68,1);
  const floor=x<0?15:0;
  box(city,dark,x-6,(h-18+floor)/2,z,5,h-18-floor,6);
  box(city,iron,x-3,h-18,z,13,1.3,6);
  for(let i=0;i<5;i++){
    const y=h-3.4*i,w=7+i*1.22,dx=x-i*.48;
    armor(city,iron,dx,y-1.65,z,w,3.27,7,0,.91,1);
    box(city,dark,dx,y-.97,z,w+.24,1.1,7.13);
    box(city,trim,dx,y-.2,z,w+.5,.25,7.4);
    box(city,dark,dx,y-2.24,z+3.501,w*.72,.79,.08);
    for(let j=0;j<8;j++){
      const u=dx+(j-3.5)*w*.083;
      box(city,j===6?trim:iron,u,y-2.24,z+3.61,w*.066,.68,.17,0,.22);
    }
    for(let j=0;j<12;j++){
      const px=dx+(j-5.5)*w/12;
      const lit=Math.sin(j*2.4+i)<.52;
      box(city,lit?(i===0?amber:cyan):0x2e5663,px,y-.85,z+3.58,w*.058,.39,.05);
      box(city,iron,px,y-1.21,z+3.604,w*.062,.075,.13);
    }
    for(let j=0;j<7;j++)box(city,cyan,dx+w/2+.14,y-.93,z+j-.3-3,.06,.31,.79);
  }
  armor(city,dark,x-2.5,h-8,z+3.79,1.7,21,1.4);
  box(city,amber,x-2.5,h-6,z+4.5,.09,15,.05);
  mast(city,x-2.5,h+2.4,z+3.8,5);
}

function reservoir(city,x,z,h,r,shared=false){
  tube(city,0x456576,x,h-9,z,r,r,18,28);
  const support=x>0?23:x;
  if(!shared){
    const floor=x>0?15:0;
    tube(city,dark,support,(h-18+floor)/2,z,2.5,3.4,h-18-floor,12);
  }
  box(city,iron,(x+support)/2,h-18,z,Math.abs(x-support)+2*r,1.4,2*r);
  if(support!==x)box(city,iron,x+4,h-22,z,1,11,1,0,0,.79);
  dome(city,iron,x,h,z,2*r,r*1.07,2*r);
  for(let i=0;i<6;i++){
    const y=h-i*3.5;
    tube(city,i===1?trim:dark,x,y,z,r+.34,r+.34,.56,28);
    if(i===0||i===3)tube(city,cyan,x,y-.42,z,r+.04,r+.04,.095,28);
  }
  for(let j=0;j<18;j++){
    const a=j*Math.PI/9,dx=x+(r+.14)*Math.sin(a),dz=z+(r+.14)*Math.cos(a);
    tube(city,j%3?iron:trim,dx,h-9,dz,.093,.093,18,8);
    for(const y of [h-2,h-8.1,h-13.2])tube(city,dark,dx,y,dz,.154,.154,.28,8);
    if(j%3)continue;
    armor(city,0xbabbb2,dx,h-5.96,dz,.54,1.56,.37,0,.91,.79,0,a);
    box(city,dark,dx+.205*Math.sin(a),h-5.96,dz+.205*Math.cos(a),.25,.95,.078,0,a);
  }
  tube(city,dark,x,h+.5*r,z,1.4,1.6,1,12);
  mast(city,x,h+.5*r,z,3);
}

function relay(city,x,z,h){
  tube(city,dark,x,h/2-1,z,1.4,2.8,h+2,8);
  for(const y of [h-8,h-3,h]){
    tube(city,iron,x,y,z,3.1,2.2,1.1,10);
    tube(city,amber,x,y+.58,z,3.1,3.1,.15,10);
  }
  const dish=pivot(city,x,h+3.5,z);
  tube(city,iron,x,h+1.65,z,.63,1.21,3.3,10);
  tube(dish,iron,0,0,0,5.4,1,2.4,24,1.05);
  ring(dish,trim,0,.6,1.04,5.37,.18,1.05-half);
  for(const s of [-1,1])box(dish,dark,s*2.55,1.84,2.89,.13,6.8,.13,1.05,0,s*.86);
  tube(dish,cyan,0,2.85,4.95,.26,.52,.72,8,1.05);
  return dish;
}

function hoist(city,x,z,h){
  for(const s of [-1,1]){
    const dx=x+s*4;
    armor(city,dark,dx,h-15,z,2.7,30,4,0,.6,1);
    box(city,trim,dx,h-10,z+2,.35,21,.27);
    box(city,amber,dx+s*.53,h-7,z+2,.12,13,.14);
    mast(city,dx,h,z,3.6+s*1.25);
  }
  box(city,dark,x+6,(h-28)/2,z,4,h-28,4);
  for(const y of [h-2,h-16,h-28]){
    box(city,iron,x,y,z,12,2.25,5.1);
    for(let j=-5;j<=5;j++)box(city,amber,x+j,y,z+2.58,.76,.32,.08);
  }
  for(const j of [-1,0,1])tube(city,iron,x+j,h-9,z,.067,.067,13,6);
  armor(city,trim,x,h-11,z,4,3,2.85);
}

export function viaduct(city,local=false,height=9.65){
  // Keep the whole overhead track clear of the transfer cables at z=18.
  const bridge=pivot(city,0,local?height:28.8,local?14:-19);
  bridge.rotation.y=local?0:.083;
  box(bridge,dark,0,-.65,0,116,.62,3.85);
  for(const s of [-1,1]){
    if(!local){
      armor(bridge,iron,52*s,-5,0,15,17,9);
      for(const k of [-1,1]){
        box(bridge,dark,52*s,-15,k*7,4,12,2.7,-k*.75);
        box(bridge,iron,52*s,-27,k*11.1,4.3,20,3.4);
        box(bridge,trim,49.74*s,-26.8,k*11.1,.28,19,2.2);
      }
    }
    box(bridge,dark,52*s,1.7,0,15.5,4.2,4);
    box(bridge,trim,52*s,4,0,15.7,.48,5);
    if(!local)box(bridge,iron,s*21,-7,0,2.6,14.4,3.2);
    for(const d of [-1,1])box(bridge,iron,s*21+d*3,-4,0,.68,9,1.72,0,0,-d*.83);
    box(bridge,iron,0,-.16,s*.8,100,.22,.18);
    box(bridge,trim,0,-1.7,s*1.7,95,.19,.21);
  }
  for(let j=-25;j<=25;j++){
    box(bridge,iron,j*1.8,-1.24,1.7,.13,2.04,.14,0,0,j%2?1:-1);
    box(bridge,iron,j*1.8,-.29,0,.24,.16,3.44);
    if(j%3===0)box(bridge,amber,j*1.8,-.5,1.94,.8,.09,.05);
  }
  const train=pivot(bridge);
  panel(train,0xe4b36b,[[-3,.36],[3,.36],[2.86,1.04],[1.32,2.25],[-2.6,2.25],[-3,1.8]],0,0,0,2.3);
  for(let i=0;i<5;i++){
    const x=-i*6.1;
    box(train,dark,x,.41,0,6.09,.26,2.1);
    for(const s of [-1,1]){
      for(const k of [-1,1])tube(train,dark,x+k*1.98,.32,s*.81,.32,.32,.38,9,half);
      if(i===0){
        box(train,iron,-.89,2.33,0,2.77,.22,1.5);
        box(train,dark,-.18,.58,s*1.16,5.6,.19,.07);
        box(train,trim,-.2,.88,s*1.16,5.4,.31,.05);
        for(let j=0;j<5;j++)box(train,dark,-2.29+j*.19,.88,s*1.2,.1,.31,.06,0,0,-.4);
        box(train,amber,.4,.92,s*1.2,2.45,.07,.04);
        box(train,dark,2.1,1.71,0,.07,1.35,2.21,0,0,.91);
        box(train,dark,0,1.57,s*1.16,4.09,.84,.04);
        for(let j=-2;j<3;j++)box(train,-0xb5faff,j*.79,1.6,s*1.2,.62,.54,.04);
        box(train,-0xfff8c4,2.61,.9,s*.97,.74,.21,.45);
        glow(train,0xffeeb1,3,.95,s*.97,4.2,1.8,.92);
      }else{
        box(train,dark,x,.58,s*1.12,5.78,.32,.12);
        box(train,trim,x,.7,s*1.11,5.72,.32,.08);
        box(train,cyan,x,1.94,s*1.16,5.49,.102,.09);
        for(let k=-2;k<=2;k++)box(train,iron,x+k,1.41,s*1.17,.125,1.53,.12);
      }
    }
    if(i)box(train,dark,x,2.19,0,5.2,.15,1.87);
    if(i)armor(train,i%2?0x9e5828:iron,x,1.33,0,5.74,1.67,2.26,0,1,.86);
  }
  box(train,-0xff2c0a,-27.28,.78,0,.22,.26,1.83);
  return t=>{
    const run=freightRun(t);
    train.visible=run.visible;
    train.rotation.y=run.direction===1?0:Math.PI;
    train.position.x=run.x;
  };
}

export function skyline(parent){
  const city=pivot(parent);
  exchange(city,-16,-10,42);
  reservoir(city,15,-12,38,4.1);
  reservoir(city,23,-15,35,2.65,true);
  const dish=relay(city,-13,-45,41);
  hoist(city,-34,-32,53);
  exchange(city,35,-38,47);
  reservoir(city,-27,-57,37,5);
  hoist(city,9,-73,48);
  reservoir(city,-18,-68,33,3.4);
  const freight=viaduct(city);
  const gate=pivot(city,9,35,-36);gate.rotation.y=-.26;
  for(const [r,t,c] of [[10,.83,dark],[10,.16,trim],[9,.15,iron],[8.8,.046,cyan],[11,.21,iron],[11.3,.045,amber]])ring(gate,c,0,0,t<.2?.76:0,r,t,0,0,80);
  for(let i=0;i<40;i++){
    const a=i*Math.PI/20;
    const x=Math.sin(a),y=Math.cos(a);
    armor(gate,i%5?iron:trim,x*10,y*10,0,1.14,i%5?1.35:2.9,2,-a);
    box(gate,i%5?cyan:amber,x*10,y*10,1.02,.14,1.18,.03,0,0,-a);
  }
  const lift=pivot(city,0,0,0);
  for(let i=0;i<3;i++){
    const x=i*1.3,z=i*1.82,y=-i*.7;
    armor(lift,iron,x,y,z,1.4,.66,2.6,0,1,.45,0,1);
    for(const s of [-1,1]){
      box(lift,dark,x+.25*s,y,z+.4,.19,.24,1.73,0,.53);
      box(lift,cyan,x+.25*s-.5,y,z+1,.19,.16,.5,0,.53);
    }
  }
  bake(city);
  city.traverse(o=>{o.castShadow=o.receiveShadow=false});
  return t=>{
    freight(t);
    dish.rotation.y=.65+.69*Math.sin(.31*t);
    gate.rotation.z=t*.038;
    lift.position.set(22*Math.sin(t*.105),36+.48*Math.sin(t*.4),-23-5*Math.cos(t*.105));
  };
}
