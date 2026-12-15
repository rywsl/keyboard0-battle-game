import * as T from 'three';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const UP=V(0,1,0);

// The glint and the fading pressure front share the original hit pool.
// Quads stay local to the point of contact, never flashing the whole frame.
function impact(){
  return new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{age:{value:0},tint:{value:new T.Color()}},
    vertexShader:`
      varying vec2 disc;
      void main(){
        disc=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 disc;
      uniform vec3 tint;
      uniform float age;
      void main(){
        float r=length(disc);
        float life=1.-age;
        float wave=.83*(1.-life*life)+.045;
        float line=abs(r-wave);
        float ring=(1.-smoothstep(.001,.016,line))+.16*exp(-28.*line);
        float breakup=.5+.47*sin(atan(disc.y,disc.x)*5.+age*4.);
        float glare=exp(-11.*r)*3.+exp(-95.*abs(disc.y)-3.*abs(disc.x))*1.8;
        vec3 flash=(vec3(1.)+tint*3.)*glare*pow(life,7.);
        gl_FragColor=vec4(flash+tint*ring*breakup*1.7*life*life,1.);
      }`
  }));
}

// Fixed-size instance pools keep repeated hits independent without allocation spikes.
export class Particles {
  constructor(scene){
    this.max=480;this.items=[];this.cursor=0;
    this.mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({
      color:0xffffff,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false}),this.max);
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);this.mesh.frustumCulled=false;
    this.dummy=new T.Object3D();this.color=new T.Color();
    for(let i=0;i<this.max;i++){this.dummy.scale.setScalar(0);this.dummy.updateMatrix();this.mesh.setMatrixAt(i,this.dummy.matrix);}
    scene.add(this.mesh);
    this.rings=Array.from({length:7},()=>{
      const m=impact();
      m.visible=false;scene.add(m);return {mesh:m,t:-1e9,duration:360};
    });
    this.ringIndex=0;
  }
  clear(){
    this.items.length=0;this.rings.forEach(r=>r.mesh.visible=false);
    this.dummy.scale.setScalar(0);this.dummy.updateMatrix();
    for(let i=0;i<this.max;i++)this.mesh.setMatrixAt(i,this.dummy.matrix);
    this.mesh.instanceMatrix.needsUpdate=true;
  }
  burst(pos,t,color=0x9affff,count=30,force=1,life=1,tangent=null){
    for(let i=0;i<count;i++){
      const a=i*2.399963+Math.random()*.2,y=Math.random()*1.5-.5;
      const speed=(1.6+Math.random()*5.4)*force;
      const velocity=V(Math.cos(a),y,Math.sin(a)).normalize();
      if(tangent)velocity.addScaledVector(tangent,count>10?1.15:1.85).normalize();
      const p={id:this.cursor++%this.max,origin:pos.clone(),velocity:velocity.multiplyScalar(speed),
        t,duration:(230+Math.random()*440)*life,color,scale:(.018+Math.random()*.022)*(tangent?.59:1)};
      const previous=this.items.findIndex(x=>x.id===p.id);if(previous>=0)this.items.splice(previous,1);
      this.items.push(p);
    }
    if(count>10){
      const r=this.rings[this.ringIndex++%this.rings.length];
      r.t=t;r.mesh.position.copy(pos);r.mesh.material.uniforms.tint.value.set(color);
      r.duration=360*life;r.force=force;r.mesh.visible=true;
    }
  }
  update(t,camera){
    for(const p of [...this.items]){
      const age=(t-p.t)/p.duration;
      if(age>=1){
        this.dummy.scale.setScalar(0);this.items.splice(this.items.indexOf(p),1);
      }else{
        const seconds=Math.max(0,t-p.t)*.001;
        this.dummy.position.copy(p.origin).addScaledVector(p.velocity,seconds);
        this.dummy.position.y-=4*seconds*seconds;
        const velocity=p.velocity.clone();velocity.y-=8*seconds;
        this.dummy.quaternion.setFromUnitVectors(UP,velocity.normalize());
        const fade=(1-age)**1.5;
        this.dummy.scale.set(p.scale*fade,p.scale*(4+p.velocity.length()*.8)*fade,p.scale*fade);
        this.color.set(p.color).multiplyScalar(.4+fade*2.6);this.mesh.setColorAt(p.id,this.color);
      }
      this.dummy.updateMatrix();this.mesh.setMatrixAt(p.id,this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
    for(const r of this.rings){
      if(!r.mesh.visible)continue;
      const u=(t-r.t)/r.duration;
      if(u>=1){r.mesh.visible=false;continue;}
      r.mesh.scale.setScalar(1.56*r.force);
      r.mesh.material.uniforms.age.value=u;
      if(camera)r.mesh.quaternion.copy(camera.quaternion);
    }
  }
}

export class SwordTrail {
  constructor(scene){
    this.samples=[];this.vertices=new Float32Array(13*18);this.uv=new Float32Array(13*12);
    this.geometry=new T.BufferGeometry();
    this.geometry.setAttribute('position',new T.BufferAttribute(this.vertices,3).setUsage(T.DynamicDrawUsage));
    this.geometry.setAttribute('uv',new T.BufferAttribute(this.uv,2).setUsage(T.DynamicDrawUsage));
    // A thin hot rim and two afterimages on one swept surface. Keep the
    // centre translucent so the guard and the pilot read through the arc.
    this.mesh=new T.Mesh(this.geometry,new T.ShaderMaterial({
      uniforms:{power:{value:1}},
      vertexShader:`
        varying vec2 ribbon;
        void main(){
          ribbon=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 ribbon;
        uniform float power;
        void main(){
          float x=ribbon.x,t=ribbon.y;
          float aa=min(.06,.5*fwidth(x));
          float edge=1.-smoothstep(.002,.024+aa,abs(x-.976));
          float streak=(1.-smoothstep(.0,.014+aa,abs(x-.78-.12*(1.-t))))*power;
          float wake=x*x*smoothstep(.0,.55,t)*power*power;
          vec3 light=vec3(.045,.64,1.35)*wake+vec3(1.,2.6,3.)*edge+vec3(.1,.6,.9)*streak;
          gl_FragColor=vec4(light,power*t*(.48+.52*t));
        }`,
      transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,blending:T.AdditiveBlending}));
    this.mesh.frustumCulled=false;scene.add(this.mesh);
  }
  clear(){this.samples=[];this.action=null;this.geometry.setDrawRange(0,0);}
  // Velocity of the same point along the edge in consecutive poses,
  // rather than a screen-space fan or a radial blast at the enemy root.
  tangent(at,base,tip,action){
    const last=this.samples.at(-1),axis=tip.clone().sub(base);
    if(!last||action!==this.action)return axis.normalize();
    const u=T.MathUtils.clamp(at.clone().sub(base).dot(axis)/axis.lengthSq(),0,1);
    const delta=base.clone().lerp(tip,u).sub(last.base.clone().lerp(last.tip,u));
    return (delta.lengthSq()<1e-6?axis:delta).normalize();
  }
  vertex(i,p,tip,t){
    (tip?p.tip:p.base).toArray(this.vertices,i*3);
    this.uv[i*2]=tip;
    this.uv[i*2+1]=1-(t-p.t)/this.life;
  }
  update(t,base,tip,active,action=null,power=1){
    if(active){
      if(this.action!==action)this.clear();
      this.action=action;
      this.life=power<.6?66:120;
      this.mesh.material.uniforms.power.value=power;
    }
    this.samples=this.samples.filter(p=>t-p.t<this.life);
    const last=this.samples.at(-1);
    if(active&&(!last||t>last.t)){
      if(last&&t-last.t>55)this.samples.length=0;
      this.samples.push({base:base.clone(),tip:tip.clone(),t});
    }
    if(this.samples.length>14)this.samples.shift();
    let k=0;
    for(let i=1;i<this.samples.length;i++){
      const a=this.samples[i-1],b=this.samples[i];
      this.vertex(k++,a,0,t);this.vertex(k++,a,1,t);this.vertex(k++,b,1,t);
      this.vertex(k++,a,0,t);this.vertex(k++,b,1,t);this.vertex(k++,b,0,t);
    }
    this.geometry.setDrawRange(0,k);this.geometry.attributes.position.needsUpdate=true;this.geometry.attributes.uv.needsUpdate=true;
  }
}
