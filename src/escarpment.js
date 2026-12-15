import * as T from 'three';
import {noiseTile} from './atmosphere.js';
import {mineral} from './mineral.js';
import {batch} from './fx-batch.js';
import {glow,box,tube,armor} from './geometry.js';

const vein=/* glsl */`
  uniform sampler2D grain;
  uniform float clock;
  float n(vec2 p){return texture2D(grain,p/128.).r;}
  float ridges(vec2 p){
    return n(p)*.45+n(p*2.47)*.29+n(p*6.41)*.18+n(p*18.8)*.08;
  }`;

function cliff(parent,side,hot,uniforms){
  // Offset bedrock shelves overhang a narrower, broken heel. The strata
  // are continuous in Z, but switch inclination on either side of a fault.
  const positions=[],colors=[],tri=[],cols=63,rows=hot?24:11;
  for(let i=0;i<=cols;i++){
    const z=i-10;
    const pitch=.57*Math.sin(z*.29)+.8*Math.cos(z*.98)+.18*Math.sin(4.35*z);
    const step=Math.sin(z*1.57+.4)*.49+Math.cos(z*.31)*1.3;
    for(let j=0;j<=rows;j++){
      const ledge=j%3;
      const phase=i*3.782+j*41.391;
      const variation=.55*Math.sin(phase)+.31*Math.cos(phase*4.68);
      const crest=hot?32:Math.max(5.1,8.75+3.4*Math.cos(z*.52)+1.1*Math.sin(z*2.51));
      const depth=hot?28:24;
      const y=-10+(j/rows)*crest+.38*variation+pitch*.37;
      const x=depth+step+1.49*Math.cos(i*.35+j*.38)+variation+(ledge===0?1.5:ledge===1?-.57:0);
      positions.push(side*x,y,z+20+.15*variation);
      const a=(ledge===0?.45:ledge===1?.83:.94)+variation*.15;
      colors.push(a,a,a);
      if(!j||!i)continue;
      const b=i*(rows+1)+j,c=b-rows-1;
      if(side>0)tri.push(c-1,b-1,c,b,c,b-1);
      else tri.push(c-1,c,b-1,b,b-1,c);
    }
  }
  const raw=new T.BufferGeometry();
  raw.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  raw.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  raw.setIndex(tri);
  const g=raw.toNonIndexed();g.computeVertexNormals();raw.dispose();
  const m=new T.ShaderMaterial({uniforms,vertexColors:true,side:T.DoubleSide,
    vertexShader:`
      varying vec3 p,N;
      varying float shade;
      void main(){
        p=position;shade=color.r;N=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:vein+`
      uniform float hot;
      varying vec3 p,N;
      varying float shade;
      void main(){
        vec2 q=p.zy+vec2(p.x*.19,p.x*.27);
        q.y+=.23*sin(p.z*.68)+.2*sin(p.z*.26)+.34*ridges(q*.58);
        float macro=ridges(q*vec2(.45,1.76));
        float detail=ridges(q*vec2(4.,15.));
        float strata=abs(sin(q.y*3.72+1.5*macro+detail*.68));
        float cut=smoothstep(.0,.28+fwidth(strata),strata);
        float mineral=smoothstep(.51,.85,detail+.46*macro-.28);
        float light=.35+.65*max(0.,dot(N,normalize(vec3(.35,.79,-.51))));
        vec3 basalt=mix(vec3(.061,.097,.139),vec3(.142,.087,.065),hot);
        vec3 rock=basalt*(.35+1.2*detail+mineral)*shade*light*(.52+.48*cut);
        float seam=smoothstep(.57,.76,macro)*(.34+.66*mineral)*(1.-cut);
        vec3 heat=mix(vec3(.02,.36,.68),vec3(2.6,.34,.016),hot);
        float falloff=1.-smoothstep(-6.,2.65,p.y);
        rock+=heat*(seam*(.64+.25*sin(clock+q.y))+.36*falloff*shade);
        gl_FragColor=vec4(rock,1.);
      }`});
  const mesh=new T.Mesh(g,m);mesh.name='Fault face';parent.add(mesh);
}

function deposits(parent,hot){
  const centers=hot?[-24,24,-39,49,-53]:[-24,-40,-51];
  const ore=mineral(parent,hot,centers.length*17);
  ore.name='Exposed vein';
  const at=new T.Object3D();
  let i=0;
  for(const center of centers){
    const s=Math.sign(center),z=Math.abs(center);
    const power=hot?.65:1;
    for(let j=0;j<17;j++){
      const a=j*2.39996,r=Math.sqrt(j/17);
      const w=.32+(1-r)*1.77;
      const length=power*(2.1+6.8*(1-r)+Math.sin(a));
      at.position.set(s*(22.75+1.78*r*Math.sin(a)),length*.39-1.4,z+3.7*r*Math.cos(a));
      at.rotation.set(-.48*Math.cos(a)*r,a*.5,s*(.15+.53*Math.sin(a)*r));
      at.scale.set(w,length,w*.84);at.updateMatrix();ore.setMatrixAt(i++,at.matrix);
    }
    glow(parent,hot?0xff5a16:0x41ccff,s*20.8,.69,z,5.5,7,.31);
  }
  ore.material.uniforms.power.value=hot?.36:.47;
  return ore.material.uniforms.time;
}

// Molten spillways are below the walking deck. The stream stretches along
// gravity; a second, slower flow breaks it into cooling knots of clinker.
function slag(parent,uniforms){
  const falls=batch(parent,5,{},uniforms,`
    varying vec2 st;
    varying float id;
    void main(){
      id=float(gl_InstanceID);st=uv;
      float s=1.-2.*mod(id,2.);
      float z=24.+id*7.;
      vec3 p=vec3(s*(21.21+.72*uv.y),-8.95+uv.y*12.,z+position.x*2.8);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,vein+`
    varying vec2 st;
    varying float id;
    void main(){
      vec2 q=vec2(st.x*6.+id*39.,st.y*5.8+clock*2.3);
      float run=ridges(q*vec2(1.,.66)),silt=ridges(q*vec2(2.57,1.9)-vec2(0.,clock*2.6));
      float rim=1.-smoothstep(.22,.45,abs(st.x-.5)+.28*(run-.5));
      float core=rim*smoothstep(.21,.75,.6*run+.4*silt);
      gl_FragColor=vec4(vec3(3.8,.51,.042)*core+vec3(2.6,1.34,.21)*pow(core,3.),rim);
    }`);
  falls.name='Slag falls';
  for(let i=0;i<5;i++){
    const s=i%2?-1:1,z=24+i*7;
    box(parent,0x372a25,s*27,3.84,z,9.7,1.74,3.9);
    box(parent,0x151921,s*22.35,3.42,z,.72,1.18,3.31);
    box(parent,-0xff7314,s*21.96,3.18,z,.09,.36,2.22);
    for(const k of [-1,1]){
      armor(parent,0x665345,s*22.32,3.81,z+k*1.47,1.55,2.56,.54);
      tube(parent,0x944a29,s*22.26,6,z+k*1.43,.26,.26,2.43,12);
      tube(parent,0x473738,s*26.87,7.24,z+k*1.43,.3,.3,9.6,12,0,0,Math.PI/2);
    }
    glow(parent,0xff5818,s*21,1,z,5.8,9,.49);
  }
}

function fallout(parent,uniforms,hot){
  const geo=new T.BufferGeometry();
  const count=hot?604:360;
  const p=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    p[i*3]=(i*.61803)%1;p[i*3+1]=(i*.31731)%1;p[i*3+2]=(i*.7548777)%1;
  }
  geo.setAttribute('position',new T.BufferAttribute(p,3));
  const m=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float clock,hot;
      varying float strength;
      void main(){
        float t=position.y*41.,a=fract(position.z+clock*(.084+position.y*.14));
        float s=position.x>.5?1.:-1.;
        vec3 p=vec3(s*(18.55+2.4*sin(t)+1.7*sin(t+5.*a)),a*10.-1.8,19.+position.y*38.);
        p.y=mix(7.-p.y,p.y,hot);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((29.+position.y*44.)/max(1.,-mv.z),1.,6.);
        strength=sin(a*3.14159)*smoothstep(2.,6.,-mv.z)*(1.-smoothstep(29.,46.,-mv.z));
      }`,
    fragmentShader:`
      varying float strength;
      uniform float hot;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(mix(vec3(.19,.63,1.),vec3(3.,.58,.04),hot),strength*(1.-smoothstep(.03,.5,d)));
      }`});
  const points=new T.Points(geo,m);points.frustumCulled=false;parent.add(points);
  return points;
}

export function escarpment(parent,hot){
  const uniforms={grain:{value:noiseTile()},clock:{value:0},hot:{value:+hot}};
  cliff(parent,-1,hot,uniforms);
  if(hot){cliff(parent,1,true,uniforms);slag(parent,uniforms);}
  const particles=fallout(parent,uniforms,hot);
  const core=deposits(parent,hot);
  return (t,reduced)=>{
    uniforms.clock.value=core.value=reduced?0:t;
    particles.visible=!reduced;
  };
}
