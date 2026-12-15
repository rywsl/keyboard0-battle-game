import * as T from 'three';
import {armor,box,pivot,tube} from './geometry.js';
import {cargo} from './exploration.js';

const frame=0x182630,rail=0x485e6a,lock=0xa38a63,gasket=0x101820,ceramic=0xbab9aa;
const both=[-1,1];

// The rails define the outer collision envelope. The double doors sit
// behind them; no thin second layer floating above a full-size box.
export function container(g,{x,z,w,d,h},paint,index=0){
  const small=h<2.2,post=small?.15:.235;
  const door=(w-post*2)*.5,face=d*.5;
  box(g,gasket,x,h*.5,z,w-.16,h-.22,d-.39);
  for(const s of both){
    const side=x+s*(w*.5-post*.5);
    for(const k of both){
      const end=z+k*(face-post*.5);
      box(g,frame,side,h*.5,end,post,h-.11,post);
      for(const y of [.14,h-.14]){
        box(g,rail,side,y,end,post+.072,.28,post+.087);
        box(g,gasket,side,y,z+k*(face+.05),post*.59,.102,.027);
      }
      box(g,paint,side,h*.5,z+k*(face+.021),post*.59,h-.74,.061);
      // Tapered catches protect both ends of the locking handle.
      const dx=x+s*(door*.5+.014);
      armor(g,paint,dx,h*.5,z+k*(face-.166),door-.04,h-.43,.172);
      box(g,frame,x+s*door*.16,h*.5,z+k*(face-.056),.082,h-.43,.113);
      for(const y of [.22,h-.22]){
        box(g,lock,x+s*door*.16,y,z+k*face,.18,.112,.09);
      }
      for(const y of [h*.3,h*.7]){
        box(g,rail,x+s*(door-.071),y,z+k*(face-.038),.225,.126,.094);
      }
      for(let j=0;j<3;j++){
        const a=door*(.66+j*.08);
        box(g,frame,x+s*a,h*.31,z+k*(face-.079),.045,h*.18,.035,0,0,-s*.32);
      }
      if(!small){
        const u=x+s*door*.29;
        box(g,gasket,u,h*.5,z+k*(face-.071),.113,h*.67,.074);
        tube(g,lock,u,h*.5,z+k*(face-.024),.036,.036,h*.59,8);
        for(const y of [h*.31,h*.69])box(g,rail,u,y,z+k*(face-.014),.162,.12,.113);
      }
    }
    // Side armour is recessed between the two runners.
    const ribs=Math.max(2,Math.round((d-.44)/.92)),step=(d-2*post)/ribs;
    for(let i=0;i<ribs;i++){
      const pz=z+(i-(ribs-1)*.5)*step;
      box(g,paint,x+s*(w*.5-.087),h*.5,pz,.09,h-.44,step-.084);
      box(g,frame,x+s*(w*.5-.042),h*.5,pz-.5*step,.09,h-.48,.076);
      box(g,rail,x+s*(w*.5-.023),h*.51,pz,.067,h*.57,.088);
      if((i+index)%3===0)box(g,lock,x+s*(w*.5+.015),h*.24,pz,.047,.122,step*.64);
    }
    for(const y of [.16,h-.16]){
      box(g,frame,x,y,z+s*(face-.074),w-2*post,.22,.145);
      box(g,frame,side,y,z,.19,.21,d-2*post);
      box(g,rail,x,y+.014,z+s*face,w-2*post-.22,.062,.05);
    }
    if(!small){
      const dx=x+s*(w*.5-.46);
      box(g,rail,dx,h-.069,z,.24,.135,d-.36);
      for(const k of both){
        box(g,ceramic,dx,h-.052,z+k*(face-.54),.33,.14,.34);
        box(g,gasket,dx,h+.026,z+k*(face-.54),.19,.02,.08);
      }
    }
    box(g,frame,x,h*.53,z+s*(face-.028),door*.43,.34,.126);
    box(g,lock,x,h*.53,z+s*(face+.05),door*.27,.23,.067);
    box(g,-0xffb85a,x,h*.53,z+s*(face+.096),door*.15,.048,.045);
  }
  for(let i=-1;i<=1;i++)box(g,paint,x+i*w*.207,h-.067,z,w*.195,.109,d-.62);
}

function shippingMarks(parent,blocks,forge){
  const c=document.createElement('canvas');
  c.width=512;c.height=1024;
  const ctx=c.getContext('2d');
  const vertices=[],uv=[];
  for(const [i,{x,z,w,h,d}] of blocks.entries()){
    const y=i*192;
    ctx.fillStyle='#e1dfcc';ctx.font='bold 123px Arial';
    ctx.fillText((forge?'F':'C')+(37+i*9),10,y+132,281);
    ctx.font='bold 32px monospace';ctx.fillText('NET',323,y+55);
    ctx.fillText((1450+i*280)+' KG',323,y+98,176);
    ctx.fillRect(18,y+149,481,7);
    for(let j=0;j<25;j++)ctx.fillRect(320+j*7,y+111,j%3?3:6,24);
    for(const s of both){
      for(const [u,v] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){
        vertices.push(x+s*w*(.162+u*.212),h*.555+v*w*.08,z+s*(d*.5-.069));
        uv.push(u,1-(y+(1-v)*192)/1024);
      }
    }
  }
  ctx.globalCompositeOperation='destination-out';ctx.fillStyle='#0008';
  for(let i=0;i<7400;i++)ctx.fillRect((i*163.25)%512,(i*47.389)%1024,1+i%9,2);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map,transparent:true,opacity:.68,depthWrite:false}));
  parent.add(mesh);
}

export function freight(parent,forge){
  const block=cargo(+forge);
  const paint=forge?[0x803d2b,0x7e8076,0x826b4a,0x974721,0x574c40]:[0x285169,0xa26935,0x626d68,0x996036,0x2b455b];
  const group=pivot(parent);
  group.userData.satin=true;
  for(const [i,b] of block.entries())container(group,b,paint[i],i);
  shippingMarks(parent,block,forge);
}
