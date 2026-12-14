import * as T from 'three';
import {pivot,box,tube,shard,ring,bake,glow,radial} from './geometry.js';
import {RAIL} from './motion.js';

const pi=Math.PI;
// The two stages share exactly the same middle span. Halfway along it the
// track origin wraps by one stage; walls, sleepers and lights stay in phase.
function passage(parent,center,from,to){
  const shell=pivot(parent,0,0,center);
  const dark=0x141f26,rail=0x48535a;
  for(let i=0;i<12;i++){
    const a=(i-5.5)*pi/8;
    box(shell,i%2?dark:0x25313a,Math.sin(a)*6.55,3.5+Math.cos(a)*6.55,0,
      2.65,.32,19.2,0,0,-a);
  }
  for(let i=-4;i<=4;i++){
    const z=i*2.4,lit=i>1?from:i< -1?to:0xb0e5f7;
    ring(shell,rail,0,3.5,z,6.24,.19,0,0,32);
    ring(shell,-lit,0,3.5,z,6.026,.026,0,0,32);
    for(const s of [-1,1]){
      box(shell,rail,s*5.56,2.24,z,.42,4.5,.32);
      box(shell,-lit,s*5.33,2.45,z,.05,1.83,.11);
      for(let n=0;n<3;n++)box(shell,0xd79236,s*5.32,.59+n*.24,z,.06,.1,.32,.4);
      box(shell,0x2c383c,s*2.96,.32,z,.22,.64,2.4);
      box(shell,-lit,s*2.96,.65,z,.09,.022,1.45);
      box(shell,-lit,s*4.37,7.6,z,.38,.07,1.66,0,0,-s*.72);
    }
  }
  for(const s of [-1,1])for(const y of [1.4,1.8,4.9]){
    tube(shell,rail,s*5.63,y,0,.15,.15,19.2,10,pi/2);
  }
}

export function mine(scene,forge){
  const base=pivot(scene),lit=forge?0xff7436:0x7fdfec,white=0xc6d0d6;
  const steel=forge?0x393330:0x29383d,dark=0x151d21,iron=0x465052;
  const rock=forge?0x302a27:0x252c30;
  let seed=149;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // The combat deck crosses a deep, multi-level open excavation.
  box(base,dark,0,-1.55,-14,24,2.6,110);
  for(let z=-60;z<38;z+=2.4){
    for(const sign of [-1,1]){
      for(let i=0;i<5;i++){
        const x=sign*(2.1+i*2.1);
        box(base,i%3===0?0x404b50:0x303b40,x,-.11,z,2.078,.22,2.372);
        for(const s of [-1,1]){
          tube(base,dark,x+s*.87,.01,z+.94,.047,.047,.023,8);
          box(base,dark,x+.85*s,.009,z-.3,.023,.008,.99);
        }
        if(i===3){
          for(let k=0;k<8;k++)box(base,dark,x-.8+k*.22,.011,z,.076,.014,2.1);
        }
      }
      box(base,iron,sign*.83,.015,z,.13,.1,2.4);
      box(base,0xaeb7b5,sign*.83,.069,z,.039,.023,2.4);
      box(base,0x212b31,sign*11.84,.27,z,.17,.58,2.4);
      if(Math.round(z*10)%48===0){
        tube(base,iron,sign*11.7,.79,z,.047,.047,1.45,8);
        for(const h of [.63,1.38])tube(base,iron,sign*11.7,h,z,.036,.036,2.4,8,pi/2);
      }
      if(Math.round(z*10)%96===0){
        const inPassage=Math.abs(Math.abs(z-RAIL.z)-RAIL.length/2)<10;
        box(base,inPassage?-0xb0e5f7:-lit,sign*1.1,.018,z,.08,.023,.65);
        box(base,0x927948,sign*10.55,.023,z,.66,.03,1.27,0,sign*.45,0);
      }
    }
    for(let i=0;i<4;i++)box(base,iron,0,-.06,z-.9+i*.6,1.7,.1,.17);
  }
  // Worn landing paint, docking machinery and scattered deck fittings.
  for(const s of [-1,1]){
    for(let i=0;i<7;i++){
      box(base,0x8e7a43,s*(6+i*.22),.017,5.6,.1,.017,1.7,0,s*.55);
      box(base,iron,s*10.3,.44,-4-i*7,.7,.87,1.2);
      box(base,dark,s*10.3,.94,-4-i*7,.79,.1,1.3);
      box(base,-lit,s*9.94,.5,-3.39-i*7,.035,.075,.045);
    }
    for(let i=-1;i<9;i++){
      const z=8-i*10.6;
      // Exposed concrete supports, cable trays, service levels and overhead spans.
      box(base,rock,s*22.8,10,z,6,42,9.6);
      box(base,steel,s*18,9.2,z,1.3,23,1.8);
      box(base,iron,s*17.3,8.2,z,.09,17,.77);
      for(const h of [5.5,12.3,20.5]){
        box(base,dark,s*16.1,h,z,5.1,.43,10.5);
        box(base,iron,s*13.9,h+.7,z,.1,1.5,.1);
        for(const p of [-4,0,4]){
          tube(base,iron,s*13.9,h+.72,z+p,.04,.04,1.5,8);
        }
        for(const y of [h+.68,h+1.4])tube(base,steel,s*13.9,y,z,.032,.032,10.6,8,pi/2);
        box(base,-lit,s*14.1,h-.21,z,.065,.04,4.8);
        for(let k=0;k<3;k++){
          tube(base,steel,s*(17.7+k*.42),h+1.28,z,.17,.17,10.6,12,pi/2);
          tube(base,iron,s*(17.7+k*.42),h+1.28,z,.23,.23,.22,12,pi/2);
        }
      }
      box(base,iron,s*10.5,18,z,1.7,.6,1.6);
      box(base,steel,s*13,15.6,z,.51,8.4,.67,0,0,s*.74);
      for(let j=0;j<5;j++){
        box(base,0x38484a,s*(2.2+j*2.65),24.3,z,.25,.3,1);
      }
      if(i>0&&i<6)glow(base,lit,s*17,8,z,2.8,6,.16);
    }
    // Deep pits, turbine shafts and lift gantries beyond the combat floor.
    for(let i=0;i<8;i++){
      const z=-i*11-2;
      tube(base,steel,s*(24+rand()*4),-1,z,3.4,3.4,19,24);
      for(const y of [-9,-4,2,7])tube(base,iron,s*25,y,z,3.6,3.6,.23,24);
      box(base,-lit,s*21.4,-1,z,.06,10,.22);
      box(base,rock,s*31,-3,z,5,50,10);
    }
    for(let i=0;i<10;i++){
      const z=-i*8;
      const x=s*(25+rand()*5),height=8+rand()*15;
      shard(base,rock,x,-16,z,8,height,9,(rand()-.5)*.32,.08,7);
    }
  }
  for(let z=8;z>-75;z-=10.6){
    box(base,steel,0,23.7,z,36,.72,1.5);
    box(base,iron,0,24.5,z,36,.12,.84);
    box(base,steel,0,21.2,z,27,.35,.61);
    for(const x of [-12,-6,0,6,12]){
      tube(base,iron,x,22.4,z,.034,.034,2.6,8);
      box(base,0xa8acaa,x,20.91,z,1.3,.3,.6);
      box(base,-0xe0f1ef,x,20.72,z,1.12,.018,.44);
    }
  }
  // Heavy transfer crane, overhead cabling and cargo frames.
  const crane=pivot(base,0,17,-22);
  box(crane,0x75613f,0,0,0,26,1.1,2.8);
  box(crane,dark,0,.68,0,27,.23,3.1);
  for(let i=0;i<15;i++)box(crane,iron,-12+i*1.7,.15,1.44,.08,.6,.14,0,0,-.52);
  box(crane,steel,2,-1.1,0,2.3,1.4,2.1);
  for(const s of [-1,1]){
    tube(crane,iron,2+s*.37,-4,0,.035,.035,5.2,8);
    tube(crane,dark,2+s*.37,-6.8,0,.17,.17,.68,12,0,0,pi/2);
  }
  box(crane,iron,2,-7.3,0,2.3,.4,1);
  // Nearby extraction machinery gives depth and scale to the open arena.
  for(const s of [-1,1]){
    const gen=pivot(base,s*9.8,0,-8.5);
    tube(gen,steel,0,2.6,0,1.1,1.1,4.8,24,pi/2);
    for(let i=0;i<6;i++){
      tube(gen,iron,0,2.6,-2+i*.8,1.2,1.2,.12,24,pi/2);
    }
    for(const x of [-.8,.8]){
      box(gen,steel,x,1.4,0,.32,2.7,3.8);
      box(gen,dark,x,.2,0,.9,.4,5.2);
      box(gen,iron,x,3.6,0,.31,.16,4.8);
      for(let k=0;k<4;k++){
        box(gen,0x74694b,x,1.4,k*.65-1,.36,1.1,.1);
      }
    }
    box(gen,steel,0,.9,2.7,1.7,1.8,.48);
    box(gen,dark,0,1.1,2.96,1.37,.85,.03);
    box(gen,-lit,-.34,1.18,2.99,.49,.16,.02);
    for(let k=0;k<3;k++)tube(gen,k===0?-0xfcb86c:iron,.48,.8+k*.17,3,.037,.037,.02,12,pi/2);
    const crane=pivot(base,s*16,0,-14);
    box(crane,steel,0,5,0,1.8,10,2.1);
    for(const x of [-.8,.8]){
      box(crane,iron,x,5,0,.09,9,.13);
      for(let k=0;k<12;k++)box(crane,iron,0,1+k*.65,1.13,1.48,.04,.08);
    }
    tube(crane,dark,-s*2,8,0,.43,.43,4.2,20,0,0,pi/2);
    tube(crane,iron,-s*4.1,8,0,.72,.72,.26,24,0,0,pi/2);
    box(crane,steel,-s*4,6.4,0,1.4,3.6,1.9,0,0,-s*.28);
    tube(crane,dark,-s*4.3,4.75,0,.51,.51,1.8,16);
    for(let k=0;k<6;k++)tube(crane,iron,-s*4.3,4.1-k*.24,0,.57-k*.069,.52-k*.069,.15,16);
    glow(base,0xffb36a,s*9,4.8,-6,1.9,1.8,.19);
  }
  const other=forge?0x7fdfec:0xff7436;
  passage(base,RAIL.z-RAIL.length/2,lit,other);
  passage(base,RAIL.z+RAIL.length/2,other,lit);
  // Return shots look back at the receiving gate, not into empty sky.
  for(const s of [-1,1]){
    box(base,steel,s*12,7,19,11,21,1);
    for(let i=0;i<6;i++)box(base,iron,s*(7+i*1.76),7,18.3,.45,20,.6);
    for(const h of [2,6,11])box(base,-lit,s*11.9,h,18.4,10,.06,.09);
  }
  box(base,dark,0,14,19,14,8,.85);
  box(base,dark,0,7,39,36,25,.81);
  // Reactor doors at the end of the branch.
  for(let i=0;i<4;i++){
    const z=-36-i*12;
    ring(base,steel,0,7,z,11.5,.54,0,0,48);
    ring(base,iron,0,7,z+.45,10.72,.13,0,0,48);
    ring(base,-lit,0,7,z+.49,10.43,.026,0,0,64);
    for(let j=0;j<16;j++){
      const a=j*pi/8;
      box(base,steel,Math.sin(a)*11,7+Math.cos(a)*11,z+.5,1.1,.64,.9,0,0,-a);
      if(j%2===0)box(base,-lit,Math.sin(a)*11,7+Math.cos(a)*11,z+1,.54,.09,.01,0,0,-a);
    }
  }
  box(base,dark,0,8,-96,44,32,1.5);
  glow(base,lit,0,7,-38,13,12,.21);
  if(forge){
    box(base,-0xe13a09,0,-13,-20,66,.3,112);
    for(const s of [-1,1]){
      for(let i=0;i<5;i++){
        const z=-8-i*14;
        tube(base,steel,s*21,1,z,2.8,3.4,20,24);
        tube(base,dark,s*21,11,z,2.9,2.9,.4,24);
        for(let k=0;k<7;k++)box(base,-0xff6223,s*21,8-k*.8,z+2.76,.18,.42,.12);
        glow(base,0xff5622,s*21,-4,z,9,13,.34);
      }
    }
  }
  const motes=new T.BufferGeometry(),p=new Float32Array(840*3);
  for(let i=0;i<p.length;i+=3){p[i]=(rand()-.5)*54;p[i+1]=rand()*27;p[i+2]=rand()*94-76;}
  motes.setAttribute('position',new T.BufferAttribute(p,3));
  const dust=new T.Points(motes,new T.PointsMaterial({map:radial('light'),size:forge?.10:.073,color:lit,
    opacity:.44,blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
  base.add(dust);
  bake(base);
  // The environment has static contact shadowing and receives character shadows.
  base.traverse(n=>{if(n.isMesh)n.castShadow=false;});
  return {base,dust,haze:forge?0x1a1515:0x0c181f,sky:forge?0xff974f:0x7fc9dd,update(t){
    dust.position.y=Math.sin(t*.14)*.5;
    crane.position.x=Math.sin(t*.15)*1.8;
  }};
}
