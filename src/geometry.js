import * as T from 'three';
import {shadeMetal} from './grounding.js';

import {mergeGeometries,toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';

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
const coat=new T.MeshStandardMaterial({vertexColors:true,map:grain,metalness:.51,roughness:.47,roughnessMap:grain});
const alloy=new T.MeshStandardMaterial({vertexColors:true,map:grain,metalness:.82,roughness:.39});
const darkMetal=new T.MeshStandardMaterial({vertexColors:true,map:grain,metalness:.72,roughness:.48});
const whiteCoat=new T.MeshPhysicalMaterial({vertexColors:true,map:grain,metalness:.27,roughness:.37,clearcoat:.32,clearcoatRoughness:.34});
const led=new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(2.35,2.35,2.35)});
const materials=[coat,led,alloy,darkMetal,whiteCoat];
// Stable part-space variation breaks up broad plastic-looking highlights.
// fwidth filters the micro finish when armor gets small on screen.
for(const material of [coat,alloy,darkMetal,whiteCoat]){
  material.onBeforeCompile=shader=>{
    shadeMetal(shader,false);
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vPartPosition;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvPartPosition=position;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',/* glsl */`#include <common>
      varying vec3 vPartPosition;
      float surfaceHash(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
      float surfaceNoise(vec3 p){
        vec3 cell=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
        return mix(mix(mix(surfaceHash(cell),surfaceHash(cell+vec3(1,0,0)),f.x),
          mix(surfaceHash(cell+vec3(0,1,0)),surfaceHash(cell+vec3(1,1,0)),f.x),f.y),
          mix(mix(surfaceHash(cell+vec3(0,0,1)),surfaceHash(cell+vec3(1,0,1)),f.x),
          mix(surfaceHash(cell+vec3(0,1,1)),surfaceHash(cell+vec3(1,1,1)),f.x),f.y),f.z);
      }
    `).replace('#include <color_fragment>',/* glsl */`#include <color_fragment>
      // Oily patches at metre scale, streaks down the vertical plating.
      // Use the two existing noise taps instead of another texture pass.
      float patina=surfaceNoise(vPartPosition*vec3(1.31,.54,1.31));
      float micro=surfaceNoise(vPartPosition*vec3(34.,4.,34.));
      float microWeight=1.0-smoothstep(.007,.032,length(fwidth(vPartPosition)));
      float oxide=smoothstep(.52,.9,patina+.27*(micro-.5)*microWeight);
      diffuseColor.rgb*=mix(vec3(.91,.95,1.),vec3(1.06,.82,.65),oxide)
        *(.75+.32*patina+.12*(micro-.5)*microWeight);
    `).replace('#include <roughnessmap_fragment>',/* glsl */`#include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.15*(patina-.45)+.08*(micro-.5)*microWeight+.12*oxide,.31,.76);
    `);
  };
  material.customProgramCacheKey=()=> 'crystal-armor-finish-v1';
}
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
  const wear=geo.getAttribute('wear');
  for(let i=0;i<n;i++){
    if(color>=0&&wear){
      const edge=wear.getX(i);
      c.clone().lerp(new T.Color(0x9da7a9),edge*.22).multiplyScalar(1+edge*.12).toArray(colors,i*3);
    }else c.toArray(colors,i*3);
  }
  geo.setAttribute('color',new T.BufferAttribute(colors,3));
  geo.deleteAttribute('wear');

  geo.scale(w,h,d);
  geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx||0,ry||0,rz||0,'YXZ')));
  geo.translate(x,y,z);
  if(color>=0){
    const p=geo.attributes.position;
    const uv=new Float32Array(n*2);
    // A triangle must use one projection, including on rounded bevels.
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    for(let i=0;i<n;i+=3){
      a.fromBufferAttribute(p,i);
      b.fromBufferAttribute(p,i+1).sub(a);
      c.fromBufferAttribute(p,i+2).sub(a);
      b.cross(c);
      const ax=Math.abs(b.x),ay=Math.abs(b.y),az=Math.abs(b.z);
      for(let j=i;j<i+3;j++){
        uv[2*j]=(ax>ay&&ax>az?p.getZ(j):p.getX(j))*.81;
        uv[2*j+1]=(ay>=ax&&ay>az?p.getZ(j):p.getY(j))*.81;
      }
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
    // Small moving assemblies use a common satin finish, leaving only
    // two batches per hinge: opaque plating and emissive inlays.
    if(g.userData.satin)parts[0].push(...parts.splice(2).flat());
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
export function dome(g,c,x,y,z,w,h,d,...rot){
  paint(g,stock('dome',()=>new T.SphereGeometry(.5,24,14)),c,x,y,z,w,h,d,...rot);
}
// Extruded silhouettes keep shoulder, visor and skirt shapes tied to the art.
export function panel(g,c,points,x,y,z,depth=.07,...rot){
  const shape=new T.Shape();
  points.forEach(([px,py],i)=>i?shape.lineTo(px,py):shape.moveTo(px,py));
  shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:.008,bevelThickness:.009,bevelSegments:2,steps:1});
  geo.translate(0,0,-depth/2);
  paint(g,geo,c,x,y,z,1,1,1,...rot);geo.dispose();
}
export function crystal(g,c,x,y,z,w,h,d,rz=0,rx=0){
  const shape=stock('gem',()=>{
    const points=[],n=5;
    const at=(i,y,r)=>[Math.cos(i*Math.PI*2/n)*r,y,Math.sin(i*Math.PI*2/n)*r];
    for(let i=0;i<n;i++){
      const j=(i+1)%n,a=at(i,.15,.5),b=at(j,.15,.5),u=at(i,.7,.35),v=at(j,.7,.35);
      points.push([0,0,0],b,a,a,b,u,b,v,u,u,v,[0,1,0]);
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));geo.computeVertexNormals();return geo;
  });
  paint(g,shape,c,x,y,z,w,h,d,rx,0,rz);
}
// Chamfered octagonal plates with independently tapered top, toe, and back.
const outline=[[-.32,.5],[.32,.5],[.5,.30],[.5,-.33],[.30,-.5],[-.30,-.5],[-.5,-.33],[-.5,.30]];
function shell(top,bottom,bevel){
  const pts=[],wear=[];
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
  for(const p of pts)wear.push(Math.abs(p[2])<.4?1:0);
  geo.setAttribute('wear',new T.Float32BufferAttribute(wear,1));
  geo.computeVertexNormals();
  return toCreasedNormals(geo,Math.PI*.31);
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

// Sweep a closed, convex radial profile around local Z. The visible lip
// runs from the hub outwards. Caps and chamfers share the metal batches.
export function sector(g,c,x,y,z,profile,angle,span,steps,rx=0){
  const shape=stock('arc:'+profile+':'+span+':'+steps,()=>{
    const vertices=[],wear=[];
    const cross=a=>profile.map(([r,d])=>[r*Math.cos(a),r*Math.sin(a),d]);
    const tri=(a,b,c,rim=0)=>{
      vertices.push(...a,...b,...c);
      wear.push(rim,rim,rim);
    };
    const start=cross(-span/2);
    let a=start;
    for(let j=1;j<=steps;j++){
      const b=cross((j/steps-.5)*span);
      for(let i=0;i<a.length;i++){
        const k=(i+1)%a.length,edge=i===1?.72:0;
        tri(a[i],a[k],b[i],edge);
        tri(b[i],a[k],b[k],edge);
      }
      a=b;
    }
    if(span<2*Math.PI)for(let k=2;k<a.length;k++){
      tri(start[0],start[k],start[k-1]);
      tri(a[0],a[k-1],a[k]);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('wear',new T.Float32BufferAttribute(wear,1));
    geo.computeVertexNormals();
    return toCreasedNormals(geo,Math.PI*.14);
  });
  paint(g,shape,c,x,y,z,1,1,1,rx,0,angle);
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
