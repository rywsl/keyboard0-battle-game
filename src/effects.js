import * as T from 'three';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const UP=V(0,1,0);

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
      const m=new T.Mesh(new T.RingGeometry(.92,1,48),new T.MeshBasicMaterial({color:0x9affff,
        transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));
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
  burst(pos,t,color=0x9affff,count=30,force=1){
    for(let i=0;i<count;i++){
      const a=i*2.399963+Math.random()*.2,y=Math.random()*1.5-.5;
      const speed=(1.6+Math.random()*5.4)*force;
      const p={id:this.cursor++%this.max,origin:pos.clone(),velocity:V(Math.cos(a),y,Math.sin(a)).normalize().multiplyScalar(speed),
        t,duration:230+Math.random()*440,color,scale:.018+Math.random()*.022};
      const previous=this.items.findIndex(x=>x.id===p.id);if(previous>=0)this.items.splice(previous,1);
      this.items.push(p);
    }
    if(count>10){
      const r=this.rings[this.ringIndex++%this.rings.length];
      r.t=t;r.mesh.position.copy(pos);r.mesh.material.color.set(color);r.force=force;r.mesh.visible=true;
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
      r.mesh.scale.setScalar((.1+(1-(1-u)**3)*1.1)*r.force);
      r.mesh.material.opacity=(1-u)*.85;if(camera)r.mesh.quaternion.copy(camera.quaternion);
    }
  }
}

export class SwordTrail {
  constructor(scene){
    this.samples=[];this.vertices=new Float32Array(13*18);this.colors=new Float32Array(13*18);
    this.geometry=new T.BufferGeometry();
    this.geometry.setAttribute('position',new T.BufferAttribute(this.vertices,3).setUsage(T.DynamicDrawUsage));
    this.geometry.setAttribute('color',new T.BufferAttribute(this.colors,3).setUsage(T.DynamicDrawUsage));
    this.mesh=new T.Mesh(this.geometry,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.63,
      side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));
    this.mesh.frustumCulled=false;scene.add(this.mesh);
  }
  clear(){this.samples=[];this.geometry.setDrawRange(0,0);}
  update(t,base,tip,active){
    this.samples=this.samples.filter(p=>t-p.t<135);
    if(active&&(!this.samples.length||t>this.samples.at(-1).t))this.samples.push({base:base.clone(),tip:tip.clone(),t});
    if(this.samples.length>14)this.samples.shift();
    let k=0;
    for(let i=1;i<this.samples.length;i++){
      const a=this.samples[i-1],b=this.samples[i],fade=Math.max(0,1-(t-a.t)/135);
      for(const v of [a.base,a.tip,b.tip,a.base,b.tip,b.base]){
        v.toArray(this.vertices,k);this.colors[k]=.2*fade;this.colors[k+1]=1.7*fade;this.colors[k+2]=2.4*fade;k+=3;
      }
    }
    this.geometry.setDrawRange(0,k/3);this.geometry.attributes.position.needsUpdate=true;this.geometry.attributes.color.needsUpdate=true;
  }
}
