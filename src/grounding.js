import * as T from 'three';

// The moving contacts fit into one transparent draw, excluded from the
// velocity and AO buffers. The existing directional light casts long shadows.
export class Grounding {
  constructor(scene){
    const g=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`
        attribute float density;
        varying float alpha;
        varying vec2 point;
        void main(){
          alpha=density;point=uv*2.-1.;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying float alpha;
        varying vec2 point;
        void main(){
          float falloff=max(0.,1.-dot(point,point));
          gl_FragColor=vec4(.001,.003,.006,alpha*falloff*falloff);
        }`
    });
    const mesh=this.mesh=new T.InstancedMesh(g,material,20);
    this.density=new T.InstancedBufferAttribute(new Float32Array(20),1);
    g.setAttribute('density',this.density);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;mesh.renderOrder=-2;
    scene.add(mesh);
    this.p=new T.Vector3();this.mat=new T.Matrix4();
  }
  spot(x,z,width,depth,alpha,y=.022){
    if(alpha<=0)return;
    const i=this.mesh.count++;
    this.mat.makeScale(width,1,depth).setPosition(x,y,z);
    this.mesh.setMatrixAt(i,this.mat);
    this.density.setX(i,alpha);
  }
  actor(r){
    if(!r.root.visible)return;
    const {x,y,z}=r.root.position;
    const size=(r.height??3.15)/3.15;
    const strength=1/(1+2*Math.abs(y));
    this.spot(x,z,3*size,1.9*size,.47*strength);
    for(const l of r.limbs){
      const p=l.ankle.getWorldPosition(this.p);
      const sole=r.id==null?.414:(r.waist?42:30)*r.scale;
      this.spot(p.x,p.z,1.03*size,1.2*size,.82/(1+8*Math.abs(p.y-sole)));
    }
  }
  update(hero,foes,cart,riding){
    this.mesh.count=0;
    if(!riding)this.actor(hero);
    for(const f of foes)this.actor(f);
    if(cart.visible){
      this.spot(cart.position.x,cart.position.z,3.4,4.1,.84);
      for(const wheel of cart.userData.wheels){
        const p=wheel.getWorldPosition(this.p);
        this.spot(p.x,p.z,.55,.8,.86,.084);
      }
    }
    this.mesh.instanceMatrix.needsUpdate=this.density.needsUpdate=true;
  }
}
