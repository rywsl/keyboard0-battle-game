import * as T from 'three';

// Track the pilot in whole orthographic shadow texels. Both light and target
// move by the same correction, so lighting direction never oscillates.
const offset=new T.Vector3(-6.6,9,-4.4);
const across=new T.Vector3(0,1,0).cross(offset).normalize();
const up=offset.clone().cross(across).normalize();
export function trackSun(sun,x,z,y=0){
  const {camera:c,mapSize}=sun.shadow;
  const origin=sun.target.position.set(x,y,z);
  const snap=(axis,pitch)=>{
    const p=origin.dot(axis);
    origin.addScaledVector(axis,Math.round(p/pitch)*pitch-p);
  };
  snap(across,(c.right-c.left)/mapSize.x);
  snap(up,(c.top-c.bottom)/mapSize.y);
  sun.position.copy(origin).add(offset);
}

// The steel deck reflects the bright studio environment even in cast shade.
// Retain the visibility already computed for the key; don't sample PCF twice.
const lights=T.ShaderChunk.lights_fragment_begin.replace(
  /directLight\.color \*= (.*getShadow\( directionalShadowMap.*);/,
  `keyVisibility = $1;
   vec2 shadowEdge=abs(vDirectionalShadowCoord[i].xy-.5);
   keyVisibility=mix(keyVisibility,1.,smoothstep(.4,.495,max(shadowEdge.x,shadowEdge.y)));
   directLight.color *= keyVisibility;`
);
export function shadeMetal(shader,armor){
  const floor=armor?'vec3(.48,.53,.61)':'vec3(.19,.235,.3)';
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <lights_fragment_begin>', 'float keyVisibility=1.;\n'+lights)
    .replace('#include <aomap_fragment>',`#include <aomap_fragment>
       vec3 shade=mix(${floor},vec3(1.),keyVisibility);
       reflectedLight.indirectDiffuse*=shade;
       reflectedLight.indirectSpecular*=shade;
       reflectedLight.directSpecular*=shade;
       reflectedLight.directDiffuse*=shade;`);
}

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
  actor(r,floor=0){
    if(!r.root.visible)return;
    const {x,y,z}=r.root.position;
    const size=(r.height??3.15)/3.15;
    const weight=1-(r.wreck?.erosion??0);
    const strength=weight/(1+2*Math.abs(y-floor));
    this.spot(x,z,3.65*size,2.3*size,.64*strength,floor+.022);
    for(const l of r.limbs){
      const p=l.ankle.getWorldPosition(this.p);
      const sole=r.id==null?.414:(r.waist?42:30)*r.scale;
      this.spot(p.x,p.z,1.29*size,1.54*size,.94*weight/(1+8*Math.abs(p.y-sole-floor)),floor+.022);
    }
  }
  update(hero,foes,cart,riding,floor=0){
    this.mesh.count=0;
    if(!riding)this.actor(hero,floor);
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
