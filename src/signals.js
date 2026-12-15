import {PORT} from './exploration.js';
import * as T from 'three';
import {box,tube} from './geometry.js';
import {batch} from './fx-batch.js';
import {RAIL} from './motion.js';

// Housings join the baked scenery. Lenses, running lights and reflected
// pools of light are instances of one quad, not individual point lights.
export function railSignals(base){
  const lamps=[];
  const iron=0x465052,dark=0x151d21;
  for(const side of [-1,1]){
    for(let i=-15;i<=15;i++){
      const z=RAIL.z+i*2.4+(i>6?PORT:0),x=1.22*side;
      box(base,dark,x,.017,z,.23,.027,1.09);
      lamps.push(x,.035,z,0);
    }
    for(const z of [-8.9,7.6]){
      const x=4.53*side;
      box(base,iron,x,.14,z,.56,.28,.56);
      box(base,dark,x,.78,z,.29,1.14,.29);
      for(let i=0;i<3;i++)box(base,0xd2852a,x,.45+i*.2,z,.31,.08,.31);
      tube(base,iron,x,1.37,z,.25,.21,.18,8);
      tube(base,0x532617,x,1.62,z,.16,.16,.36,8);
      tube(base,dark,x,1.84,z,.16,.23,.09,8);
      lamps.push(x,1.62,z,1,x,.032,z,2);
    }
    for(const portal of [-1,1]){
      const center=RAIL.z+(portal>0?PORT:0)+portal*RAIL.length/2,x=side*5.36;
      box(base,dark,x+side*.29,2.39,center,.25,.39,19.2);
      for(let i=-4;i<4;i++){
        const z=center+(i+.5)*2.4;
        box(base,iron,x,2.39,z,.36,.86,.65);
        box(base,dark,x-side*.21,2.39,z,.12,.71,.54);
        for(const y of [2.1,2.68])box(base,iron,x-side*.3,y,z,.12,.06,.52);
        lamps.push(x-side*.29,2.39,z,1);
      }
    }
  }
  const uniforms={signal:{value:new T.Vector4()},cartZ:{value:RAIL.z},quiet:{value:0}};
  const mesh=batch(base,lamps.length/4,{lamp:new T.InstancedBufferAttribute(new Float32Array(lamps),4)},
    uniforms,/* glsl */`
    attribute vec4 lamp;
    uniform vec4 signal;
    uniform float cartZ,quiet;
    varying vec2 st;
    varying float kind,brightness;
    void main(){
      st=uv*2.-1.;
      kind=lamp.w;
      // In cart space the chase continues across the 48 m stage wrap.
      float distanceAhead=cartZ-lamp.z;
      float band=smoothstep(-6.,-1.,distanceAhead)*(1.-smoothstep(2.,12.,distanceAhead));
      float wave=mix(.14+.86*band,.36,quiet);
      brightness=max(signal.x,signal.w*max(signal.y,wave));
      vec3 p=lamp.xyz;
      if(kind<.5)p.xz+=position.xy*vec2(1.5,2.65);
      if(kind>1.5)p.xz+=position.xy*vec2(3.1,3.1);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      if(kind==1.){
        mv.xy+=position.xy*vec2(2.55,2.25);
        mv.z+=.18;
      }
      brightness*=smoothstep(.75,2.35,-mv.z);
      gl_Position=projectionMatrix*mv;
    }`,/* glsl */`
    uniform vec4 signal;
    varying vec2 st;
    varying float kind,brightness;
    void main(){
      vec3 hue=signal.x>0.?vec3(1.,.018,.006):
        mix(vec3(1.,.32,.018),vec3(.04,.77,1.),signal.z);
      float halo=max(0.,1.-dot(st,st));
      if(kind>1.5){
        gl_FragColor=vec4(hue,.56*halo*halo*brightness);
        return;
      }
      vec2 size=kind<.5?vec2(.082,.32):vec2(.119,.14);
      float lens=1.-smoothstep(.83,1.,length(max(abs(st)/size-.6,0.)) * 2.);
      float falloff=halo*halo*(kind<.5?.37:(.075+.91/(1.+23.*dot(st,st))));
      if(kind==1.)falloff+=.19*exp(-34.*abs(st.y))*halo;
      vec3 light=hue*(falloff+4.*lens)+vec3(.35)*lens;
      gl_FragColor=vec4(light,brightness);
    }`);
  mesh.visible=false;
  return {mesh,update(cue,offset,reduced){
    mesh.visible=cue.transit>0||cue.alarm>0;
    uniforms.signal.value.set(cue.alarm,cue.send,cue.receive,cue.transit);
    uniforms.cartZ.value=RAIL.z-offset;
    uniforms.quiet.value=+reduced;
  }};
}
