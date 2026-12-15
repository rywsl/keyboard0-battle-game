import * as T from 'three';
import {box,armor,pivot,tube,ring,glow} from './geometry.js';

const blue=0x283e56,black=0x101d2a,copper=0xac7447,ivory=0xc1c0ad,ice=-0x6ddff8,gold=-0xffb656;
const half=Math.PI*.5;

// The customs wheel is anchored in a fixed cradle. Only the segmented
// inner lock rotates. Its normal faces across the trench, not down the track.
function wheel(parent){
  const cradle=pivot(parent,-53,5,31);
  cradle.rotation.set(.21,1.46,-.08,'YXZ');
  cradle.userData.satin=true;
  for(const s of [-1,1]){
    armor(cradle,blue,12.4*s,-11,0,5.2,31,8.6,-s*.07,.49,1);
    box(cradle,black,s*12,-6.7,4,4.7,11,1.24);
    for(let j=0;j<8;j++)box(cradle,j%3?ivory:copper,s*12,-3-j,4.62,4.2,.32,.54);
    box(cradle,gold,s*10.5,-9,5,.17,8,.13);
  }
  for(const [r,size,z,c] of [[13,.93,0,black],[12.9,.18,1.12,ivory],[13.7,.22,1.17,copper],[11.81,.097,1.18,ice],[10.32,.4,0,blue],[10.2,.1,.48,gold]]){
    ring(cradle,c,0,0,z,r,size,0,0,80);
  }
  const rotor=pivot(cradle);rotor.userData.satin=true;rotor.name='Customs lock';
  for(let i=0;i<48;i++){
    const a=i*Math.PI/24,x=Math.sin(a),y=Math.cos(a);
    box(rotor,i%4?blue:copper,11.17*x,11.17*y,0,1.31,1.35,1.2,0,0,-a);
    box(rotor,i%4?ice:gold,11.17*x,11.17*y,.63,.21,.9,.07,0,0,-a);
    if(i%4)continue;
    armor(cradle,ivory,13*x,13*y,.61,1.83,3.65,2.27,-a,.61,1);
    box(cradle,black,13*x,13*y,1.77,.63,2.48,.14,0,0,-a);
    box(cradle,gold,13*x,13*y,1.87,.17,1.39,.07,0,0,-a);
  }
  return rotor;
}

// The window grid shares one filtered emissive atlas. Lit floors are broken
// into occupancy bands; distant windows converge to the colour of the glass.
function facade(){
  const c=document.createElement('canvas');c.width=c.height=512;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#122535';ctx.fillRect(0,0,512,512);
  let seed=317;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<32;i++){
    const busy=rand();
    for(let j=0;j<24;j++){
      ctx.fillStyle=rand()>busy*.72?'#223245':rand()>.28?'#78b5c6':'#fdaa58';
      ctx.fillRect(j*22+1,i*16+2,17,7);
      ctx.fillStyle='#576574';ctx.fillRect(j*22,i*16+11,21,1);
    }
  }
  const map=new T.CanvasTexture(c);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshBasicMaterial({map});
}

function city(parent){
  const blocks=pivot(parent);
  blocks.userData.satin=true;
  const pos=[],uv=[];
  for(const s of [-1,1]){
    for(let j=0;j<21;j++){
      const row=j<10?0:1;
      const z=(j%10)*11.5-25+row*5.6;
      const x=s*(row?78+Math.cos(j*13)*6:54+Math.sin(j*37)*4);
      if(!row&&s<0&&z>12&&z<51)continue;
      const h=(row?24:11)+Math.sin(j*19.31+s*2)*8+4*Math.cos(j*854);
      const w=5.7+1.42*(j%3);
      const profile=j%4;
      box(blocks,blue,x,(h-19)*.5,z,7.92,h+19,w);
      // Recessed glass, opaque floors, crown and a service spine.
      for(const [a,b] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){
        pos.push(x-s*4,-17+b*(h+16.5),z+(a-.5)*w*s);
        uv.push(a*w*.067,(h+16.5)*b*.036+j*.27);
      }
      for(let k=0;k<=profile;k++){
        const y=h-1-k*4.5;
        box(blocks,black,x,y,z,8.7,.82,w+.41);
        box(blocks,k===0&&profile===1?copper:blue,x-4.36*s,y+.3,z,.5,.38,w+.76);
        if(k===0)box(blocks,j%3?ice:gold,x-4.49*s,y-.21,z,.12,.14,w*.92);
      }
      box(blocks,black,x-s*4.1,(h-18)*.5,z-.38*w,1.03,h+18,.89);
      box(blocks,j%2?copper:blue,x-s*4.67,h-3,z-.38*w,.42,9,.62);
      if(profile===0){
        tube(blocks,blue,x,h+1,z,1.51,3,3.4,12);
        tube(blocks,black,x,h+4,z,.18,.54,4,8);
        box(blocks,-0xff5431,x,h+6,z,.23,.28,.23);
      }else if(profile===2){
        armor(blocks,blue,x,h+1,z,7,5,w,0,.54,1);
        box(blocks,ivory,x-s*3.43,h+.59,z,.53,1.16,w*.73);
      }
    }
    for(const [x,y] of [[40,1],[66,8],[32,-4]]){
      box(blocks,black,s*x,y,35,2.8,.87,102);
      box(blocks,blue,s*(x-1.49),y+.12,35,.24,.49,102);
      for(let j=-5;j<8;j++){
        box(blocks,j%4?ice:gold,s*(x-1.65),y+.22,35+j*8,.12,.093,5.1);
        if(j%2===0)box(blocks,blue,s*x,y-8,35+j*8,2.64,16,2.97);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const glass=new T.Mesh(g,facade());glass.name='Habitat windows';parent.add(glass);
}

// Three levels of opposing traffic. Tunnels hide the turnaround at the
// ends of each lane; gliders are grouped by lane, not per marker light.
function traffic(parent){
  const lanes=[];
  for(const s of [-1,1])for(let j=0;j<3;j++){
    const lane=pivot(parent,s*[40,66,32][j],[1,8,-4][j]+1.24,0);
    lane.userData.satin=true;lane.name='Carrier lane';
    const dir=j===1?-s:s;
    for(const offset of [0,16,19.8,47,59]){
      const z=offset*dir;
      armor(lane,j===1?copper:blue,0,0,z,1.37,.86,2.97,0,.67,1);
      box(lane,black,0,.33,z,.81,.35,1.76);
      box(lane,ivory,-s*.63,.11,z,.18,.28,1.7);
      box(lane,ice,-s*.66,.16,z+dir*.79,.21,.19,.59);
      box(lane,-0xff4723,0,-.07,z-dir*1.45,.79,.13,.21);
    }
    lanes.push({lane,dir,j});
  }
  return t=>{
    for(const {lane,dir,j} of lanes)lane.position.z=34+dir*((t*(7+j*2)+j*40+61)%174-116);
  };
}

export function citadel(parent){
  city(parent);
  const rotor=wheel(parent),fly=traffic(parent);
  const flare=glow(parent,0x41b6fb,-48,8.6,35,16,8,.23);
  return (t,reduced)=>{
    const time=reduced?0:t;
    rotor.rotation.z=time*.027;fly(time);
    flare.material.opacity=.19+.054*Math.sin(time*.65);
  };
}
