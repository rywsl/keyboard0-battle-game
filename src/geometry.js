import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Geometry is baked once per rigid part. No draw call per panel, rivet or light.
const coat=new T.MeshPhongMaterial({vertexColors:true,shininess:39,specular:0x464d58,flatShading:true});
const led=new T.MeshBasicMaterial({vertexColors:true});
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
  geo.deleteAttribute('uv');
  geo.scale(w,h,d);
  geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx||0,ry||0,rz||0,'YXZ')));
  geo.translate(x,y,z);
  parent.userData.parts??=[[],[]];
  parent.userData.parts[Number(color<0)].push(geo);
}
export function bake(root){
  root.traverse(g=>{
    const parts=g.userData.parts;
    if(!parts)return;
    parts.forEach((list,i)=>{
      if(!list.length)return;
      const geo=mergeGeometries(list);
      const mesh=new T.Mesh(geo,i?led:coat);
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
  const shape=stock('p'+top+':'+bottom,()=>shell(top,bottom,.19));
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
