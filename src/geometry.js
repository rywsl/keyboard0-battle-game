import * as T from 'three';

import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Geometry is baked once per rigid part. No draw call per panel, rivet or light.
// A tile of brushed metal, chipped paint and grime. Project in part space
// before merging, so detail remains pinned to every moving plate.
function finish(){
  let seed=21793;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const c=document.createElement('canvas');
  c.width=c.height=512;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#eee';ctx.fillRect(0,0,512,512);
  for(let i=0;i<3800;i++){
    ctx.fillStyle=rand()<.52?'#ffffff10':'#24222108';
    ctx.fillRect(rand()*512,rand()*512,rand()*84,rand()*1.25);
  }
  for(let i=0;i<1400;i++){
    ctx.fillStyle=rand()>.42?'#0c0c0c14':'#fff4';
    ctx.fillRect(rand()*512,rand()*512,rand()*2.2,rand()*2.6);
  }
  for(let i=0;i<65;i++){
    const x=rand()*512,y=rand()*512;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rand()*39-18,y+rand()*43);
    ctx.strokeStyle='#36373320';ctx.lineWidth=rand()+.32;ctx.stroke();
  }
  const texture=new T.CanvasTexture(c);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.anisotropy=4;
  return texture;
}
const grain=finish();
const coat=new T.MeshStandardMaterial({vertexColors:true,map:grain,metalness:.57,
  roughness:.43,roughnessMap:grain,bumpMap:grain,bumpScale:.0007});
const alloy=new T.MeshStandardMaterial({vertexColors:true,map:grain,metalness:.92,roughness:.27,bumpMap:grain,bumpScale:.0006});
const darkMetal=new T.MeshStandardMaterial({vertexColors:true,metalness:.78,roughness:.39});
const whiteCoat=new T.MeshPhysicalMaterial({vertexColors:true,map:grain,metalness:.24,roughness:.37,clearcoat:.25,clearcoatRoughness:.28});
const led=new T.MeshBasicMaterial({vertexColors:true});
const materials=[coat,led,alloy,darkMetal,whiteCoat];
const shapes=new Map();
function stock(key,build){
  if(!shapes.has(key)) shapes.set(key,build());
  return shapes.get(key);
}
export function pivot(parent,x=0,y=0,z=0){
  const group=new T.Group();
  parent.add(group);
  group.position.set(x,y,z);
  return group;
}
function paint(parent,shape,color,x,y,z,w,h,d,rx,ry,rz){
  const geo=shape.index?shape.toNonIndexed():shape.clone();
  const c=new T.Color(color<0? -color:color);
  const n=geo.attributes.position.count, colors=new Float32Array(n*3);
  for(let i=0;i<n;i++)c.toArray(colors,i*3);
  geo.setAttribute('color',new T.BufferAttribute(colors,3));

  geo.scale(w,h,d);
  geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx||0,ry||0,rz||0,'YXZ')));
  geo.translate(x,y,z);
  if(color>=0){
    const p=geo.attributes.position,normal=geo.attributes.normal;
    const uv=new Float32Array(n*2);
    for(let i=0;i<n;i++){
      const ax=Math.abs(normal.getX(i)),ay=Math.abs(normal.getY(i)),az=Math.abs(normal.getZ(i));
      uv[2*i]=(ax>ay&&ax>az?p.getZ(i):p.getX(i))*.81;
      uv[2*i+1]=(ay>ax&&ay>az?p.getZ(i):p.getY(i))*.81;
    }
    geo.setAttribute('uv',new T.BufferAttribute(uv,2));
  }else geo.deleteAttribute('uv');
  let material=color<0?1:0;
  if(color>=0){
    const r=(color>>16&255)/255,g=(color>>8&255)/255,b=(color&255)/255;
    const max=Math.max(r,g,b),min=Math.min(r,g,b);
    if(max<.26)material=3;
    else if(max-min<.13&&min>.68)material=4;
    else if(max-min<.16&&min>.3)material=2;
  }
  parent.userData.parts??=materials.map(()=>[]);
  parent.userData.parts[material].push(geo);
}
export function bake(root){
  root.traverse(g=>{
    const parts=g.userData.parts;
    if(!parts)return;
    parts.forEach((list,i)=>{
      if(!list.length)return;
      const geo=mergeGeometries(list);
      const mesh=new T.Mesh(geo,materials[i]);
      mesh.receiveShadow=i!==1;
      mesh.castShadow=i!==1;
      g.add(mesh);
      for(const part of list)part.dispose();
    });
    delete g.userData.parts;
  });
  return root;
}
export function box(g,c,x,y,z,w,h,d,...rot){
  paint(g,stock('cube',()=>new T.BoxGeometry()),c,x,y,z,w,h,d,...rot);
}
export function tube(g,c,x,y,z,rt,rb,h,n=10,...rot){
  const ratio=rt/rb;
  const shape=stock('c'+n+':'+ratio,()=>new T.CylinderGeometry(ratio,1,1,n));
  paint(g,shape,c,x,y,z,rb,h,rb,...rot);
}
// Chamfered octagonal plates with independently tapered top, toe, and back.
const outline=[[-.32,.5],[.32,.5],[.5,.30],[.5,-.33],[.30,-.5],[-.30,-.5],[-.5,-.33],[-.5,.30]];
function shell(top,bottom,bevel){
  const pts=[];
  const rings=[[-.5,1-bevel],[-.34,1],[.34,1],[.5,1-bevel]].map(([z,s])=>
    outline.map(([x,y])=>[x*s*(y>0?top:bottom),y*s,z]));
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    pts.push([0,0,-.5],rings[0][i],rings[0][j],[0,0,.5],rings[3][j],rings[3][i]);
    for(let k=1;k<4;k++){
      const a=rings[k-1],b=rings[k];
      pts.push(a[i],b[i],a[j],b[i],b[j],a[j]);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3));
  geo.computeVertexNormals();
  return geo;
}
export function armor(g,c,x,y,z,w,h,d,rz=0,top=1,bottom=1,rx=0,ry=0){
  const shape=stock('p'+top+':'+bottom,()=>shell(top,bottom,.095));
  paint(g,shape,c,x,y,z,w,h,d,rx,ry,rz);
}
export function shard(g,c,x,y,z,w,h,d,rz=0,rx=0,facets=5){
  const shape=stock('s'+facets,()=>{
    const geo=new T.CylinderGeometry(0,.5,1,facets,1,false);
    geo.translate(0,.5,0);
    return geo;
  });
  paint(g,shape,c,x,y,z,w,h,d,rx,0,rz);
}
export function ring(g,c,x,y,z,r,t,rx=0,ry=0,n=32){
  const shape=stock('r'+r+':'+t+':'+n,()=>new T.TorusGeometry(r,t,6,n));
  paint(g,shape,c,x,y,z,1,1,1,rx,ry,0);
}

const textures={};
export function radial(kind){
  if(textures[kind])return textures[kind];
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64);
  const stops=kind==='shadow'?[[0,.95],[.43,.65],[.8,.18],[1,0]]:[[0,.94],[.14,.52],[.36,.19],[.64,.063],[1,0]];
  for(const [r,a] of stops)grad.addColorStop(r,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
  return textures[kind]=new T.CanvasTexture(canvas);
}
export function glow(parent,color,x,y,z,w,h=w,opacity=.72){
  const sprite=new T.Sprite(new T.SpriteMaterial({map:radial('light'),color,opacity,
    fog:false,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  sprite.position.set(x,y,z);sprite.scale.set(w,h,1);
  parent.add(sprite);
  return sprite;
}
const shadowMat=new T.MeshBasicMaterial({map:null,transparent:true,opacity:.91,depthWrite:false,color:0x00040b});
export function shadow(parent,w,d){
  shadowMat.map=radial('shadow');
  const mesh=new T.Mesh(stock('plane',()=>new T.PlaneGeometry()),shadowMat);
  mesh.rotation.x=-Math.PI/2;mesh.scale.set(w,d,1);mesh.position.y=.022;
  parent.add(mesh);
  return mesh;
}
