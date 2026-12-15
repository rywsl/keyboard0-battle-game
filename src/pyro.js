import * as T from 'three';
import {batch} from './fx-batch.js';
import {noiseTile} from './atmosphere.js';

// One bounded pool, including the hot ground footprints. Lifetime and
// ballistic motion live on the GPU. No emitter spawns a light or a timer.
const BLAST=0,FLAME=1,SCORCH=2,SHARD=3,EMBER=4,DUST=5;
const vertexShader=/* glsl */`
  attribute vec3 origin,drift;
  attribute vec4 life;
  uniform float now,strength;
  varying vec2 p;
  varying float age,fade;
  flat varying float seed,kind;
  void main(){
    float ms=now-life.x;
    if(ms<0.||ms>=life.y){gl_Position=vec4(2.,2.,2.,1.);return;}
    age=ms/life.y;
    seed=float(gl_InstanceID)*7.379;
    kind=life.z;
    vec3 at=origin;
    float size=life.w;
    p=uv*2.-1.;
    if(kind==2.){
      at.xz+=position.xy*size;
      fade=strength;
      gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
      return;
    }
    if(kind==5.){
      at+=drift*age*(2.-age);
    }else if(kind>=3.){
      float s=ms*.001;
      at+=drift*s;
      if(kind==3.)at.y-=7.6*s*s;
      else at.y+=s*s;
      size*=1.-age*age;
    }else at+=drift*age;
    vec4 mv=viewMatrix*vec4(at,1.);
    fade=strength*smoothstep(1.35,4.1,-mv.z);
    vec2 q=position.xy;
    if(kind==0.)q*=size*(.22+.78*(1.-pow(1.-age,5.)));
    if(kind==1.){
      float h=(1.-age*.7)*smoothstep(.0,.085,age);
      q.y=(q.y+.5)*h*1.63;
      q.x+=.13*q.y*sin(12.*age+seed);
      q*=size;
    }
    if(kind==5.)q*=vec2(1.,.49)*size*(.6+age);
    else if(kind>=3.){
      float a=seed+age*12.;
      q=mat2(cos(a),sin(a),-sin(a),cos(a))*vec2(q.x*.49,q.y)*size;
    }
    mv.xy+=q;
    gl_Position=projectionMatrix*mv;
  }`;
const fragmentShader=/* glsl */`
  varying vec2 p;
  varying float age,fade;
  flat varying float seed,kind;
  uniform sampler2D grain;
  float n(vec2 x){return texture2D(grain,x/128.).r;}
  float flow(vec2 x){
    return .52*n(x)+.28*n(x*2.21+seed)+.14*n(x*5.41)+.06*n(x*11.7);
  }
  vec3 plasma(float h){
    vec3 c=mix(vec3(.041,.021,.018),vec3(2.7,.15,.006),smoothstep(.06,.54,h));
    c+=vec3(2.3,1.12,.06)*smoothstep(.46,.77,h);
    return c+vec3(2.6,2.9,1.75)*smoothstep(.75,1.05,h);
  }
  void main(){
    float r=length(p);
    vec3 color;
    float alpha;
    if(kind==5.){
      float f=flow(p*4.+vec2(seed,-age*1.7));
      color=mix(vec3(.13,.104,.084),vec3(.64,.56,.48),f);
      alpha=(1.-smoothstep(.12,1.,r+.45*(f-.5)))*smoothstep(.0,.09,age)*(1.-age)*.42;
    }else if(kind>=3.){
      float rim=max(abs(p.y),abs(p.x+.38*p.y)+.44*p.y);
      if(rim>1.)discard;
      float h=kind==3.?(.28+.32*step(.61,rim)+.1*p.x)*(1.-age):.89-.42*age;
      color=plasma(h);
      alpha=1.-smoothstep(.48,1.,age);
    }else if(kind==2.){
      float charcoal=flow(p*5.+seed);
      float h=(1.-smoothstep(.01,1.,r))*(.47+charcoal);
      color=plasma(h*.78*(1.-.79*age));
      alpha=smoothstep(.02,.61,h)*(1.-age)*.63;
    }else{
      bool jet=kind==1.;
      float y=.5+.5*p.y;
      float d=jet?length(vec2(p.x*(.86+.57*y),y)):r;
      vec2 q=p*vec2(3.8,jet?2.6:3.8)+vec2(seed,-age*(jet?6.:2.2));
      q+=1.26*vec2(n(q+age),n(q-5.1));
      float f=flow(q);
      float edge=1.-d+.82*(f-.5);
      float h=jet?edge+.03-.35*age:edge+.52-.99*age;
      color=plasma(h);
      float mask=smoothstep(.015,.32,edge)*(1.-smoothstep(.73,1.,d));
      alpha=mask*(1.-smoothstep(.25,1.,age))*(jet?.75:.94);
    }
    gl_FragColor=vec4(color,alpha*fade);
  }`;

export class Pyro {
  constructor(parent){
    this.capacity=160;
    const attr=n=>new T.InstancedBufferAttribute(new Float32Array(this.capacity*n),n).setUsage(T.DynamicDrawUsage);
    this.origin=attr(3);this.drift=attr(3);this.life=attr(4);
    const data={origin:this.origin,drift:this.drift,life:this.life};
    this.uniforms={grain:{value:noiseTile()},now:{value:0},strength:{value:1}};
    this.mesh=batch(parent,this.capacity,data,this.uniforms,vertexShader,fragmentShader,{additive:false});
    this.mesh.renderOrder=-1;
    this.clear();
  }
  clear(){
    this.cursor=0;this.until=-1;
    this.life.array.fill(0);this.life.needsUpdate=true;
    this.mesh.visible=false;
  }
  put(kind,t,duration,size,x,y,z,vx=0,vy=0,vz=0){
    const i=this.cursor++%this.capacity;
    this.origin.setXYZ(i,x,y,z);
    this.drift.setXYZ(i,vx,vy,vz);
    this.life.setXYZW(i,t,duration,kind,size);
    this.until=Math.max(this.until,t+duration);
    this.dirty=true;
  }
  dust(t,{x,z},size){
    for(let i=0;i<5;i++){
      const a=i*2.4+x,r=(.46+.09*i)*size;
      this.put(DUST,t+i*6,380+23*i,size,x,.09,z,Math.cos(a)*r,.13*size,Math.sin(a)*r);
    }
  }
  explosion(t,at,size,reduced){
    const {x,y,z}=at;
    for(let i=0;i<(reduced?2:6);i++){
      const a=i*2.4,r=i?.43*size:0;
      const dx=r*Math.sin(a),dz=r*Math.cos(a);
      this.put(BLAST,t+i*16,465-i*29,(i?1.12:1.94)*size,x+dx,y+.17*dx,z+dz,dx*.6,.85*size,dz*.6);
    }
    for(let i=0;i<(reduced?5:23);i++){
      const a=i*2.4,speed=(1.6+Math.random()*4.8)*size;
      const ember=i%3===0;
      this.put(ember?EMBER:SHARD,t+i*3,350+Math.random()*305,(ember?.047:.09+Math.random()*.15)*size,
        x,y,z,Math.cos(a)*speed,Math.random()*5.8-1.3,Math.sin(a)*speed);
    }
  }
  ashes(t,{x,y,z},r,reduced,remaining){
    for(let i=0;i<(reduced?1:4);i++){
      const a=t*.023+i*2.4,dx=Math.cos(a),dz=Math.sin(a);
      this.put(EMBER,t,Math.min(remaining,210+Math.random()*151),.064+Math.random()*.042,
        x+r*.52*dx,Math.max(.12,y-r*(Math.random()*1.45-.44)),z+r*.45*dz,
        dx*1.2,1.5+Math.random()*2,dz*1.2);
    }
  }
  ground({attack,fxAt},reduced){
    const {impact,origin,move}=attack,ring=move==='rupture'||move==='leap';
    const dx=impact.x-origin.x,dz=impact.z-origin.z,length=Math.hypot(dx,dz);
    this.explosion(fxAt,{...impact,y:.34},ring?1.45:1.13,reduced);
    const count=ring?29:17;
    for(let i=0;i<count;i++){
      const a=i*2*Math.PI/count,u=i/(count-1);
      const r=2.85+.19*Math.cos(7*a);
      const k=u*(1+2.15/Math.max(.1,length));
      const x=ring?impact.x+Math.cos(a)*r:origin.x+dx*k+.15*Math.sin(i*3.6);
      const z=ring?impact.z+Math.sin(a)*r:origin.z+dz*k+.15*Math.cos(i*3.6);
      const t=fxAt+(ring?132+18*Math.sin(5*a):159*u);
      const size=(ring?.99:1.24)*(.84+.22*Math.sin(i*37.1));
      this.put(SCORCH,t,720,size*1.81,x,.067,z);
      this.put(FLAME,t,536+140*Math.cos(i*8),size,x,.081,z,.11,.01,.08);
    }
  }
  update(t,reduced,prime=false){
    // A zero-life batch on the initial sky frame primes both VAO and program.
    this.mesh.visible=prime||t<this.until;
    this.uniforms.now.value=t;this.uniforms.strength.value=reduced?.39:1;
    if(this.dirty){
      this.origin.needsUpdate=this.drift.needsUpdate=this.life.needsUpdate=true;
      this.dirty=false;
    }
  }
}
