import * as T from 'three';
import {batch} from './fx-batch.js';

const vertex=/* glsl */`
  attribute vec3 origin,tail;
  attribute float engine;
  uniform float power,clock;
  varying vec2 plume;
  varying float core;
  void main(){
    float x=uv.x,y=uv.y*2.-1.;
    vec3 axis=tail-origin;
    vec3 center=origin+axis*x;
    vec3 width=cross(axis,cameraPosition-center);
    width/=max(.001,length(width));
    float pulse=1.+.036*sin(clock*66.+float(gl_InstanceID));
    float radius=mix(.074,.43,engine)*(.45+.55*power)*pulse;
    center+=width*radius*y*(1.-.54*x);
    plume=vec2(x,y);
    core=engine;
    gl_Position=projectionMatrix*viewMatrix*vec4(center,1.);
  }`;
const fragment=/* glsl */`
  uniform float power,clock;
  varying vec2 plume;
  varying float core;
  void main(){
    float x=plume.x,y=plume.y;
    float cells=.5+.5*cos(31.*x-38.*clock);
    y+=sin(58.*x-clock*33.)*.04*x;
    float d=abs(y)*mix(1.,1.4-.47*cells,core);
    float glow=exp(-5.*d*d);
    float plasma=exp(-87.*d*d)*(1.-smoothstep(.13,.79,x));
    float fade=(1.-x)*(1.-x);
    vec3 hot=mix(vec3(.035,.65,2.9),vec3(.06,1.,4.),core);
    vec3 color=hot*glow*fade+vec3(1.7,2.8,3.5)*plasma*(1.-x);
    gl_FragColor=vec4(color,power*mix(.66,1.45,core));
  }`;

// Eight tapered wakes: two engine cores, plus a fine streak at each actual
// vane tip. Tail inertia preserves the path of the previous wing stroke.
export class Propulsion {
  constructor(parent,hero){
    this.hero=hero;
    this.ports=[];
    for(const [i,l] of hero.limbs.entries()){
      const s=i*2-1;
      const port=(node,offset,main)=>this.ports.push({node,main,s,
        local:new T.Vector3(...offset).multiplyScalar(hero.scale),tail:new T.Vector3()});
      port(l.wing,[s*27,9,35],true);
      for(const f of l.feathers)port(f,f.userData.wake,false);
    }
    const n=this.ports.length;
    const attr=()=>new T.InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
    this.origin=attr();this.tail=attr();
    const engine=new T.InstancedBufferAttribute(Float32Array.from(this.ports,p=>+p.main),1);
    this.uniforms={clock:{value:0},power:{value:0}};
    this.mesh=batch(parent,n,{origin:this.origin,tail:this.tail,engine},this.uniforms,vertex,fragment);
    this.at=new T.Vector3();this.end=new T.Vector3();
    this.mesh.visible=false;
  }

  update(ms,clock,power){
    const snap=!this.mesh.visible||ms>95;
    this.mesh.visible=power>.02;
    if(!this.mesh.visible)return;
    this.uniforms.clock.value=clock;this.uniforms.power.value=power;
    const follow=snap?1:1-Math.exp(-ms*.022);
    for(const [i,p] of this.ports.entries()){
      const at=p.node.localToWorld(this.at.copy(p.local));
      const end=this.end.set(p.s*(p.main?.16:.08),p.main?-.27:-.11,1)
        .applyQuaternion(this.hero.root.quaternion)
        .multiplyScalar((p.main?3.22:1.64)*(.28+.72*power)).add(at);
      p.tail.lerp(end,follow);
      this.origin.setXYZ(i,at.x,at.y,at.z);
      this.tail.setXYZ(i,p.tail.x,p.tail.y,p.tail.z);
    }
    this.origin.needsUpdate=this.tail.needsUpdate=true;
  }
}
