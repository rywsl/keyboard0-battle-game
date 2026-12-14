import * as T from 'three';
import {batch} from './fx-batch.js';

// A small, shared, repeatable noise tile. Flow and smoke advect it in their
// own coordinate systems; neither needs a screen copy or another light.
let tile;
export function noiseTile(){
  if(tile)return tile;
  const data=new Uint8Array(128*128);
  let seed=33;
  for(let i=0;i<data.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    data[i]=seed>>>24;
  }
  tile=new T.DataTexture(data,128,128,T.RedFormat);
  tile.wrapS=tile.wrapT=T.RepeatWrapping;
  tile.generateMipmaps=true;
  tile.magFilter=T.LinearFilter;tile.minFilter=T.LinearMipmapLinearFilter;
  tile.needsUpdate=true;
  return tile;
}

const noise=/* glsl */`
  uniform sampler2D grain;
  uniform float clock,surge;
  float n(vec2 p){return texture2D(grain,p/128.).r;}
  float f(vec2 p){
    return .55*n(p)+.28*n(p*2.35+13.2)+.17*n(p*5.83);
  }`;

// Two troughs and the falling curtains that feed them, plus two strips of
// broken orange reflection on the steel lip. All six share one draw.
function melt(parent,uniforms){
  const mesh=batch(parent,6,{},uniforms,/* glsl */`
    uniform float clock,surge;
    varying vec2 st;
    varying float kind,side;
    void main(){
      kind=float(gl_InstanceID/2);
      side=gl_InstanceID%2==0?-1.:1.;
      st=uv;
      float x=uv.x*2.-1.;
      float z=uv.y*16.8-8.4;
      float phase=1.7*z-2.6*clock+side*3.2;
      float swell=sin(phase+.74*x)*.033+.023*sin(phase*1.78-x*4.6);
      vec3 p=vec3(side*6.3+x*1.064,-.117+swell+.038*surge,z);
      if(kind>1.5){
        p=vec3(side*(5.18-uv.x*2.45),.025,z);
      }else if(kind>.5){
        float t=uv.y;
        float width=.78-.17*t+.047*sin(5.*clock+11.*t+side)+.063*surge;
        p=vec3(side*6.3+x*width,4.34-4.54*t,-7.45+.56*t+.07*sin(6.*x-13.*t+7.*clock));
      }
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,noise+/* glsl */`
    varying vec2 st;
    varying float kind,side;
    void main(){
      vec2 v=vec2(st.x*2.-1.,st.y*16.8);
      float t=clock+side*6.43;
      if(kind>1.5){
        float glow=pow(1.-st.x,3.)*(.22+.8*f(vec2(v.y,.4*t)))*
          smoothstep(0.,.09,st.y)*(1.-smoothstep(.92,1.,st.y));
        gl_FragColor=vec4(1.95,.24,.016,glow*(.34+.09*surge));
        return;
      }
      bool spill=kind>.5;
      vec2 p=spill?vec2(v.x*4.,st.y*3.4-t*3.7):vec2(v.x*1.6,v.y*.94-t*.79);
      vec2 curl=vec2(f(p*.83+vec2(-.15*t,.2*t)),f(p*.72+31.))-.5;
      p+=curl*(spill?.8:2.1);
      float grain=f(p*2.8);
      float crust=f(p)+.29*(grain-.5);
      float seam=1.-smoothstep(.0,.07,abs(crust-.44));
      float heat=smoothstep(.32,.72,crust)+seam*.54+.12*surge;
      if(spill)heat+=.21+.22*grain-.24*pow(abs(v.x),4.);
      else heat+=.56*(1.-smoothstep(0.,1.8,abs(v.y-1.56)))+.09*abs(v.x);
      vec3 color=mix(vec3(.047,.012,.009),vec3(2.95,.13,.002),smoothstep(.035,.56,heat));
      color+=vec3(2.15,1.29,.09)*smoothstep(.55,1.18,heat);
      color+=vec3(1.5,1.05,.48)*smoothstep(1.11,1.57,heat);
      gl_FragColor=vec4(color*(.75+.46*grain),1.);
    }`,{segments:12,rows:58,additive:false});
  mesh.renderOrder=-3;
  return mesh;
}

// Convection behind the combatants. The particles live entirely on the
// GPU, including phase offsets, rising motion and independent vent cycles.
function vapor(parent,uniforms){
  return batch(parent,24,{},uniforms,/* glsl */`
    uniform float clock,hot,surge;
    varying float opacity,phase;
    varying vec2 st;
    void main(){
      float id=float(gl_InstanceID),port=floor(id/6.);
      float s=mod(port,2.)*2.-1.;
      float back=step(2.,port);
      phase=id*7.129;
      float t=clock*.42+phase;
      float age=fract(t);
      float pressure=smoothstep(-.35,.8,sin(clock*1.34+port*3.7));
      float blast=.35+.65*pressure;
      vec3 p=vec3(s*mix(6.3,8.25,back),.08,mix(-6.82,2.1,back));
      p.y+=age*(2.25+blast*1.25+surge*.7);
      p.x+=age*(.38*sin(phase)+.55*s);
      p.z+=.42*cos(phase)+age*.4;
      vec4 mv=modelViewMatrix*vec4(p,1.);
      // A side orbit crosses the nearer vent. Cull billboards at the lens
      // instead of letting a single puff cover the entire combat frame.
      if(mv.z>-.95){gl_Position=vec4(2.,2.,2.,1.);return;}
      mv.xy+=position.xy*(.53+age*2.67)*vec2(1.,1.33);
      st=uv*2.-1.;
      opacity=sin(age*3.14159)*mix(.31,.42,hot)*blast*(1.+.33*surge)*smoothstep(.95,4.5,-mv.z);
      gl_Position=projectionMatrix*mv;
    }`,noise+/* glsl */`
    uniform float hot;
    varying float opacity,phase;
    varying vec2 st;
    void main(){
      float v=max(0.,1.-dot(st,st));
      float mist=smoothstep(.18,.81,f(st*2.3+vec2(phase,-clock*.72)));
      vec3 c=mix(vec3(.42,.72,.89),vec3(1.45,.27,.042),hot);
      gl_FragColor=vec4(c,opacity*mist*v*v);
    }`);
}

function motes(parent,uniforms,forge){
  const geometry=new T.BufferGeometry(),seed=new Float32Array((forge?330:112)*3);
  let state=219;
  for(let i=0;i<seed.length;i++){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    seed[i]=state/4294967296;
  }
  geometry.setAttribute('position',new T.BufferAttribute(seed,3));
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,vertexShader:/* glsl */`
      uniform float clock,hot,surge;
      varying float opacity;
      void main(){
        float id=position.x*193.;
        float t=clock*(.14+position.y*.23)*mix(.53,1.,hot)+id;
        float age=fract(t);
        float s=position.x<.5?-1.:1.;
        float z=mix(-7.+position.z*13.,-6.8,step(.72,position.y));
        float speed=1.+.45*surge;
        vec3 p=vec3(s*(6.3+(position.z-.5)*1.32),.08+age*(1.4+5.5*position.y)*speed,z);
        p.x+=age*1.6*sin(clock*.44+id+age*2.);
        p.z+=age*1.7*cos(id*7.+age);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((29.+50.*position.z)/max(1.,-mv.z),1.,8.);
        opacity=sin(3.14159*age)*(.76+.24*sin(12.*t+id))*(1.+surge);
      }`,fragmentShader:/* glsl */`
      uniform float hot;
      varying float opacity;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=length(p*vec2(1.56,1.));
        vec3 c=mix(vec3(.13,.77,1.5),vec3(4.,1.02,.09),hot);
        gl_FragColor=vec4(c,opacity*(1.-smoothstep(.06,1.,r)));
      }`});
  const points=new T.Points(geometry,material);
  points.frustumCulled=false;parent.add(points);
  return points;
}

export function atmosphere(parent,forge){
  const uniforms={clock:{value:0},surge:{value:0},hot:{value:+forge},grain:{value:noiseTile()}};
  const lava=forge?melt(parent,uniforms):null;
  const steam=vapor(parent,uniforms),sparks=motes(parent,uniforms,forge);
  return {lava,steam,sparks,update(clock,alarm,reduced){
    uniforms.clock.value=clock*(reduced?.28:1);
    uniforms.surge.value=reduced?0:alarm;
    sparks.visible=!reduced;
  }};
}
