import * as T from 'three';
import {pivot,box,tube,shard,ring,bake,glow} from './geometry.js';

const pi=Math.PI;
function randomSequence(n){
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
}

export function mine(scene,forge){
  const base=pivot(scene);
  const random=randomSequence(1928);
  const wall=forge?0x3d2632:0x132943;
  const dark=forge?0x251925:0x091524;
  const frame=forge?0x633e3b:0x294664;
  const trim=forge?0xbc7750:0x537997;
  const tile=forge?0x51363a:0x273f57;
  const beacon=forge?0xff712a:0x1ce3ff;
  const lamp=forge?0xffda82:0xbefbff;
  const hazard=0xe19433;
  const haze=forge?0x401925:0x102840;
  const sky=forge?0xff5923:0x27c3f4;
  // Raised deck and recessed rails above the lower galleries.
  box(base,dark,0,-.51,-8,15,.883,36);
  box(base,-beacon,0,-1.34,-6,37,.38,44);
  for(let i=-6;i<18;i++){
    const z=-i*1.54;
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        const x=s*(2.13+j*2.085);
        box(base,(i+j)%2?tile:wall,x,-.093,z,2.065,.175,1.51);
        for(const sign of [-1,1]){
          box(base,frame,x+sign*.936,.001,z+.61,.075,.011,.105);
          box(base,dark,x+sign*.895,.002,z-.54,.085,.008,.235);
        }
      }
      box(base,trim,s*1.078,-.04,z,.124,.074,1.511);
      box(base,dark,s*.829,-.02,z,.195,.116,1.54);
      box(base,trim,s*.829,.033,z,.151,.04,1.529);
      box(base,silverEdge(forge),s*.798,.058,z,.037,.016,1.542);
      box(base,frame,s*6.91,.054,z,.29,.265,1.543);
      for(let j=-2;j<3;j++){
        box(base,i%4===0?-beacon:hazard,s*5.89,.014,z+j*.279,.562,.019,.156,0,s*.48,0);
      }
      if(i%2===0)box(base,-lamp,s*1.184,.015,z,.068,.018,.433);
    }
    for(const off of [-.52,0,.52]){
      box(base,frame,0,-.063,z+off,1.76,.098,.214);
      box(base,wall,0,-.011,z+off,.84,.016,.133);
      for(const s of [-1,1])box(base,trim,.611*s,.002,z+off,.103,.047,.108);
    }
  }

  // Tall buttresses, cable trays and paired strip lights recede into the fog.
  for(let i=-1;i<8;i++){
    const z=3-i*4.88;
    for(const s of [-1,1]){
      box(base,wall,11.15*s,4,z,.51,14,5.021);
      box(base,dark,9.01*s,4,z,1.08,12,.983);
      box(base,frame,8.89*s,4.6,z,.69,11,1.1);
      box(base,trim,8.485*s,3.63,z,.161,9,.126);
      box(base,frame,7.136*s,8.65,z,.776,5.55,.899,0,0,s*.8);
      box(base,dark,8.46*s,5.113,z,1.94,.429,5);
      for(let k=0;k<2;k++){
        box(base,trim,s*7.635,5.18+k*.593,z,.086,.089,5);
        box(base,frame,s*7.635,5.369,z+k*2.47,.081,.931,.081);
      }
      box(base,-lamp,s*7.406,4.94,z,.101,.111,2.27);
      box(base,-beacon,s*8.274,3.49,z,.24,1.679,.171);
      if(i>0&&i<5)glow(base,sky,8.03*s,3.48,z+.1,3,4,.64);
      for(let j=0;j<2;j++){
        tube(base,frame,(5.03+j*.57)*s,7.39,z,.193,.193,4.92,10,pi/2);
        tube(base,dark,(5.03+j*.57)*s,7.39,z,.265,.265,.27,10,pi/2);
      }
      const cluster=pivot(base,s*(7.714+random()*.606),-.93,z-1.14);
      if(forge){
        for(let j=0;j<4;j++){
          const h=2+random()*5, x=j*.716-.896;
          box(cluster,wall,x,h/2,0,.577,h,.715);
          box(cluster,-beacon,x,h*.53,.359,.179,h*.872,.056);
          box(cluster,trim,x,h-.153,0,.693,.157,.816);
          for(let k=0;k<4;k++)box(cluster,dark,x,k*.95,.41,.618,.177,.059);
        }
        glow(cluster,beacon,0,1.24,.65,5,3,.69);
      }else{
        for(let j=0;j<9;j++){
          const r=.57+random()*1.09, h=1.56+random()*4.1;
          const x=random()*2.18-1.09,bend=(random()-.5)*.93;
          const depth=random()*1.9;
          shard(cluster,[0x147698,0x124e82,0x168eac][j%3],x,0,depth,r,h,r,bend);
          shard(cluster,j%2?-0x27bafa:-0x31eddc,x,.265,depth+.237,r*.364,h*.888,r*.537,bend);
        }
        glow(cluster,beacon,0,1.621,1.541,4.5,5,.91);
      }
      if(i>0&&i<6){
        for(let k=0;k<4;k++){
          const x=(6.65+random()*1.13)*s;
          tube(base,wall,x,.1,z+random()*2,.38,.615,.35+random()*.44,5,.11,.7,-.18);
        }
      }
    }
    box(base,wall,0,10.315,z,11.54,.684,1.127);
    box(base,-lamp,0,9.957,z,4.463,.078,.307);
  }
  // A large illuminated circular shaft on the track's vanishing point.
  for(const s of [-1,1]){
    box(base,wall,8.12*s,4.23,-16.58,8,12,1.4);
    for(let j=0;j<6;j++)box(base,dark,s*(4.62+j*1.13),4,-15.74,.226,8,.33);
    for(let j=0;j<3;j++)box(base,-beacon,s*(4.77+j*1.13),2.461,-15.51,.086,3.4,.055);
  }
  box(base,dark,0,9.18,-16.66,10.68,5.24,1.6);
  box(base,dark,0,3.27,-29.84,23,9,.6);
  for(let i=0;i<3;i++){
    const z=-15.024-4.05*i;
    ring(base,frame,0,2.15,z,4.644,.615,0,0,14);
    ring(base,-beacon,0,2.15,z+.497,4.46,.065,0,0,28);
    ring(base,dark,0,2.15,z,3.943,.214,0,0,14);
    for(let j=0;j<16;j++){
      const a=j*pi/8;
      box(base,trim,Math.sin(a)*4.305,2.15+Math.cos(a)*4.305,z+.614,.625,.784,.264,0,0,-a);
      box(base,-lamp,Math.sin(a)*4.305,2.15+Math.cos(a)*4.305,z+.756,.321,.249,.04,0,0,-a);
    }
  }
  glow(base,sky,0,2.984,-14.03,19,17,.93);
  glow(base,sky,0,2.24,-13.88,11,6,.61);
  const motes=new T.BufferGeometry(),positions=new Float32Array(225*3);
  for(let i=0;i<positions.length;i+=3){
    positions[i]=random()*22-11;
    positions[i+1]=random()*10;
    positions[i+2]=random()*23-17;
  }
  motes.setAttribute('position',new T.BufferAttribute(positions,3));
  const dust=new T.Points(motes,new T.PointsMaterial({size:forge?.044:.031,color:lamp,blending:T.AdditiveBlending,transparent:true,opacity:.75,depthWrite:false}));
  base.add(dust);
  bake(base);
  return {base,haze,sky,dust,update(t){
    dust.position.x=Math.sin(t*.35)*.21;
    dust.position.y=.55*Math.sin(.31*t)-.1;
  }};
}
function silverEdge(forge){return forge?0xefa876:0x9cb9c6;}
