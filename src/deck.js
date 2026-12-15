import * as T from 'three';
import {shadeMetal} from './grounding.js';
import {PORT,cargo,equipment} from './exploration.js';

// The four plates share a trim atlas. Cutouts, bolts and gratings are in the
// filtered surface, not hundreds of coplanar strips that disappear at a glancing angle.
let steel;
function deckFinish(){
  let seed=1851;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const size=1024;
  const layer=()=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    return canvas.getContext('2d',{willReadFrequently:true});
  };
  const paint=layer(),depth=layer();
  const plate=(x,y,w,h,r,color,height)=>{
    for(const ctx of [paint,depth]){
      ctx.fillStyle=ctx===paint?color:'rgb('+height+','+height+','+height+')';
      ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
    }
  };
  for(let k=0;k<4;k++){
    const x=k%2*512,y=(k>>1)*512;
    for(const ctx of [paint,depth]){ctx.save();ctx.translate(x,y);}
    plate(0,0,512,512,0,'#333941',54);
    plate(3,3,506,506,19,'#999da2',101);
    plate(6,6,500,500,16,'#ccd0d3',144);
    plate(10,10,492,492,13,'#b9bdbf',144);
    if(k===2){
      // Segmented drain grate with cross members, lip and dirt in the recess.
      plate(40,29,432,454,12,'#68727a',103);
      plate(44,33,424,446,9,'#939ca3',128);
      for(let i=0;i<11;i++)for(let j=0;j<3;j++){
        const u=56+i*37,v=47+j*145;
        plate(u,v,30,132,7,'#c3c6c4',152);
        plate(u+3,v+2,24,126,6,'#232b32',60);
      }
    }else{
      for(const u of [38,468]){
        plate(u,72,6,368,3,'#696e75',106);
        plate(u+1,74,3,364,1,'#484e53',93);
        for(let j=0;j<2;j++)plate(u-6,103+j*271,18,35,4,'#898f93',130);
      }
      if(k===1){
        plate(65,42,382,428,32,'#656d72',94);
        plate(70,47,372,418,28,'#d0d0cb',147);
        plate(73,50,366,412,26,'#a2a7aa',147);
        for(const u of [94,340]){
          plate(u,72,78,21,6,'#353e45',64);
          plate(u+4,74,70,9,4,'#717b82',117);
        }
        paint.fillStyle='#c5ba9c';paint.font='bold 20px monospace';
        paint.fillText('CL  //  07',98,423);
        for(let j=0;j<7;j++)paint.fillRect(300+j*17,407,10,16);
      }else{
        const inset=k===3?76:15;
        for(const v of [inset,502-inset])plate(80,v,352,4,2,'#83898d',119);
        if(k===3)for(let i=0;i<12;i++)plate(85+i*29,27,16,26,5,'#69737b',108);
      }
    }
    for(const u of [26,486])for(const v of [26,486]){
      plate(u-11,v-11,22,22,11,'#d5d4d0',157);
      plate(u-10,v-10,20,20,10,'#343b42',80);
      plate(u-6,v-6,12,12,5,'#969fa4',118);
      plate(u-4,v-1,8,2,1,'#474947',94);
    }
    for(const ctx of [paint,depth])ctx.restore();
  }
  // Sand dragged lengthwise by freight, and warm residue along panel edges.
  for(let i=0;i<12000;i++){
    const x=random()*size,y=random()*size;
    paint.fillStyle=random()>.65?'#fff9e515':'#311b0d12';
    paint.fillRect(x,y,random()*2.2,random()**3*52+1);
  }
  for(let i=0;i<320;i++){
    const x=random()*size,y=random()*size,r=12+random()*111;
    const stain=paint.createRadialGradient(x,y,0,x,y,r);
    stain.addColorStop(0,'#59391b21');stain.addColorStop(1,'#56311900');
    paint.fillStyle=stain;paint.fillRect(x-r,y-r,2*r,2*r);
  }
  const normal=depth.getImageData(0,0,size,size),data=normal.data;
  const heights=new Uint8Array(size*size);
  for(let i=0;i<heights.length;i++)heights[i]=data[i*4];
  // A prefiltered normal texture is stable even on steeply foreshortened plates.
  for(let i=size;i<heights.length-size;i++){
    const dx=(heights[i-1]-heights[i+1])*.016,dy=(heights[i+size]-heights[i-size])*.016;
    const length=127/Math.sqrt(1+dx*dx+dy*dy);
    data[4*i]=128+length*dx;data[4*i+1]=128+length*dy;data[4*i+2]=128+length;
  }
  depth.putImageData(normal,0,0);
  const map=new T.CanvasTexture(paint.canvas),normalMap=new T.CanvasTexture(depth.canvas);
  map.colorSpace=T.SRGBColorSpace;
  normalMap.anisotropy=map.anisotropy=8;
  return {map,normalMap};
}

// Local ambient occlusion and sun penumbrae for static objects. Kept in
// deck coordinates so they also cross the rail origin change without a pop.
function ambient(forge){
  const canvas=document.createElement('canvas');
  canvas.width=640;canvas.height=1280;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,640,1280);
  ctx.setTransform(16,0,0,16,320,256);
  ctx.fillStyle='#151920';
  function shade(x,z,w,d,blur,weight,radius=.15){
    ctx.globalAlpha=weight;
    ctx.filter='blur('+blur+'px)';
    ctx.beginPath();ctx.roundRect(x-w/2,z-d/2,w,d,radius);ctx.fill();
  }
  for(const s of [-1,1]){
    shade(17*s,35,4,46,33,.62);
    shade(11*s,0,4,27,26,.66);
    shade(s*1.06,24,.48,80,4,.51);
    shade(s*9.8,-8,4.3,6,19,.82);
    shade(s*6.4,-8,3,6,10,.61);
  }
  for(const [z,width] of [[18,4],[43,2],[53,7],[-8,2]]){
    shade(0,z+3,41,width,24,.53);
  }
  for(const b of [...cargo(+forge),...equipment(forge)]){
    const w=b.w??2.44,d=b.d??2.44,r=b.w?.18:1.2,h=b.h??2.85;
    shade(b.x,b.z,w+1,d+1,19,.57,r);
    shade(b.x,b.z,w+.26,d+.26,3,.78,r);
    for(let j=1;j<=4;j++)shade(b.x+h*.172*j,b.z+h*.108*j,w,d,2+j*1.65,.24,r);
  }
  const map=new T.CanvasTexture(canvas);
  map.flipY=false;
  return map;
}

function surfaceMaterial(forge){
  const m=new T.MeshStandardMaterial({...steel??=deckFinish(),normalScale:new T.Vector2(.62,.62),
    vertexColors:true,roughness:.58,metalness:.57});
  const light=ambient(forge);
  m.onBeforeCompile=shader=>{
    shadeMetal(shader,false);
    shader.uniforms.cover={value:light};
    shader.vertexShader='varying vec2 deckUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ndeckUV=(position.xz+vec2(20.,16.))/vec2(40.,80.);');
    shader.fragmentShader='uniform sampler2D cover; varying vec2 deckUV;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor+=.17*(.5-sampledDiffuseColor.g);')
      .replace('#include <opaque_fragment>',`
        float shadeAmount=texture2D(cover,deckUV).r;
        outgoingLight*=mix(vec3(.055,.086,.137),vec3(.92,.965,1.),shadeAmount*shadeAmount);
        #include <opaque_fragment>`);
  };
  return m;
}

export function deck(base,forge){
  const positions=[],uv=[],colors=[],normals=[];
  function tile(x,z,w,d,kind,tint){
    const color=new T.Color(tint).multiplyScalar(.92+.08*Math.cos(x*33+z*6));
    for(const [s,t] of [[0,0],[1,1],[1,0],[0,0],[0,1],[1,1]]){
      positions.push(x+(s-.5)*w,0,z+(t-.5)*d);
      normals.push(0,1,0);
      uv.push(((kind%2)*512+2+s*508)/1024,1-((kind>>1)*512+2+t*508)/1024);
      colors.push(color.r,color.g,color.b);
    }
  }
  for(const side of [-1,1]){
    for(let j=0;j<15;j++)for(let i=0;i<3;i++){
      tile(side*(12.6+i*2.1),13.5+j*3,2.1,3,i===2?2:j%4===i?1:0,
        i===0?(forge?0xa06a54:0x47748a):0x61717e);
    }
    for(let j=0;j*2.4<98+PORT;j++){
      const z=-60+j*2.4;
      for(let i=0;i<5;i++){
        if(forge&&i===2&&Math.abs(z)<8)continue;
        const type=i===3?2:i===0?3:(j+i*2)%5===0?1:0;
        tile(side*(i+1)*2.1,z,2.1,2.4,type,forge?[0x716a61,0x57585a,0x595659,0x69605b,0x675f5a][i]:
          [0x637783,0x4c5e6a,0x485967,0x657583,0x596974][i]);
      }
    }
  }
  const g=new T.BufferGeometry();
  for(const [name,array,n] of [['position',positions,3],['normal',normals,3],['uv',uv,2],['color',colors,3]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,n));
  const surface=new T.Mesh(g,surfaceMaterial(forge));
  surface.receiveShadow=true;surface.name='Freight deck';
  base.add(surface);
}
