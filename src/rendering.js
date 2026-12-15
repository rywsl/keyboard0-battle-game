import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {SMAAPass} from 'three/addons/postprocessing/SMAAPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {Pass,FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

const screenVertex=/* glsl */`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;

export const motionVertex=/* glsl */`
uniform mat4 previousViewProjection;
uniform mat4 previousModel;
varying vec4 vCurrent;
varying vec4 vPrevious;
varying float vDepth;
void main(){
  vec4 local=vec4(position,1.0);
  vCurrent=projectionMatrix*modelViewMatrix*local;
  vPrevious=previousViewProjection*previousModel*local;
  vDepth=-(modelViewMatrix*local).z;
  gl_Position=vCurrent;
}`;
export const motionFragment=/* glsl */`
varying vec4 vCurrent;
varying vec4 vPrevious;
varying float vDepth;
void main(){
  vec2 velocity=(vCurrent.xy/max(vCurrent.w,0.001)-vPrevious.xy/max(vPrevious.w,0.001))*0.5;
  gl_FragColor=vec4(velocity,vDepth,1.0);
}`;
export const blurFragment=/* glsl */`
uniform sampler2D tDiffuse;
uniform sampler2D tVelocity;
uniform vec2 resolution;
uniform float exposure;
varying vec2 vUv;
void main(){
  vec4 movement=texture2D(tVelocity,vUv);
  vec2 velocity=movement.xy*exposure;
  float pixels=length(velocity*resolution);
  velocity*=min(1.0,18.0/max(pixels,0.001));
  vec4 center=texture2D(tDiffuse,vUv);
  if(pixels<0.45||movement.w<0.5){gl_FragColor=center;return;}
  vec3 result=center.rgb;float total=1.0;
  for(int i=0;i<10;i++){
    float offset=(float(i)+0.5)/10.0-0.5;
    vec2 uv=clamp(vUv+velocity*offset,0.5/resolution,1.0-0.5/resolution);
    // Adjacent pixels can take the early return above. Neither single-level
    // render target needs implicit gradients from those missing neighbours.
    vec4 neighbor=textureLod(tVelocity,uv,0.);
    float weight=(1.0-abs(offset))*exp(-abs(neighbor.z-movement.z)/max(0.16,movement.z*0.018));
    weight*=neighbor.w;
    result+=textureLod(tDiffuse,uv,0.).rgb*weight;total+=weight;
  }
  gl_FragColor=vec4(result/total,center.a);
}`;

// Override materials do not run the armor's burn/discard shader. Exclude
// broken plates so there is no solid silhouette behind the holes.
const skipPrepass=o=>o.material?.transparent||o.material?.userData?.ablating;

// Rigid-part velocity records both articulation and camera motion. No history
// color is accumulated, so stationary frames cannot retain a ghost image.
export class MotionBlurPass extends Pass {
  constructor(scene,camera){
    super();this.scene=scene;this.camera=camera;
    this.target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
    this.previousViewProjection=new T.Matrix4();this.currentViewProjection=new T.Matrix4();
    this.history=new WeakMap();this.valid=false;this.active=true;
    this.velocity=new T.ShaderMaterial({vertexShader:motionVertex,fragmentShader:motionFragment,
      uniforms:{previousViewProjection:{value:new T.Matrix4()},previousModel:{value:new T.Matrix4()}},blending:T.NoBlending});
    this.velocity.onBeforeRender=(renderer,scene,camera,geometry,object)=>{
      const prior=this.history.get(object);
      this.velocity.uniforms.previousModel.value.copy(this.valid&&prior?prior:object.matrixWorld);
      this.velocity.uniforms.previousViewProjection.value.copy(this.valid?this.previousViewProjection:this.currentViewProjection);
      this.velocity.uniformsNeedUpdate=true;
    };
    this.material=new T.ShaderMaterial({vertexShader:screenVertex,fragmentShader:blurFragment,depthTest:false,depthWrite:false,
      uniforms:{tDiffuse:{value:null},tVelocity:{value:this.target.texture},resolution:{value:new T.Vector2(1,1)},exposure:{value:0}}});
    this.quad=new FullScreenQuad(this.material);
  }
  reset(){this.valid=false;this.history=new WeakMap();}
  setSize(w,h){this.target.setSize(w,h);this.material.uniforms.resolution.value.set(w,h);this.reset();}
  render(renderer,write,read,delta=1/60){
    const scene=this.scene,hidden=[],objects=[];
    scene.updateMatrixWorld();this.camera.updateMatrixWorld();
    this.currentViewProjection.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse);
    if(delta>.1||!this.active)this.reset();
    const blur=this.active&&this.valid;
    const oldTarget=renderer.getRenderTarget(),background=scene.background,override=scene.overrideMaterial;
    const clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha(),autoClear=renderer.autoClear;
    const shadows=renderer.shadowMap.autoUpdate;
    try{
      scene.traverseVisible(o=>{
        if(o.isMesh&&!o.isInstancedMesh&&!o.isSkinnedMesh&&!Array.isArray(o.material)&&!skipPrepass(o))objects.push(o);
        else if(o.isMesh||o.isSprite||o.isPoints||o.isLine){hidden.push(o);}
      });
      for(const o of hidden)o.visible=false;
      scene.background=null;scene.overrideMaterial=this.velocity;
      renderer.shadowMap.autoUpdate=false;
      renderer.autoClear=true;renderer.setClearColor(0,0);renderer.setRenderTarget(this.target);renderer.clear();
      if(this.active)renderer.render(scene,this.camera);
    }finally{
      scene.overrideMaterial=override;scene.background=background;
      for(const o of hidden)o.visible=true;
      renderer.setClearColor(clear,alpha);renderer.autoClear=autoClear;renderer.shadowMap.autoUpdate=shadows;
      renderer.setRenderTarget(oldTarget);
    }
    for(const o of objects){
      let previous=this.history.get(o);if(!previous){previous=new T.Matrix4();this.history.set(o,previous);}
      previous.copy(o.matrixWorld);
    }
    this.previousViewProjection.copy(this.currentViewProjection);this.valid=this.active;
    this.material.uniforms.tDiffuse.value=read.texture;
    // A fixed 6 ms shutter avoids blur strength changing with refresh rate.
    this.material.uniforms.exposure.value=blur?Math.min(.85,.006/Math.max(delta,.001)):0;
    renderer.setRenderTarget(this.renderToScreen?null:write);this.quad.render(renderer);
  }
  dispose(){this.target.dispose();this.velocity.dispose();this.material.dispose();this.quad.dispose();}
}

class ContactAO extends GTAOPass {
  setSize(w,h){super.setSize(Math.max(1,Math.round(w*.7)),Math.max(1,Math.round(h*.7)));}
  render(renderer,...args){
    // The beauty pass already rendered the animated shadow map. The normal
    // prepass only needs depth and normals, not another full shadow draw.
    const auto=renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate=false;
    try{super.render(renderer,...args);}
    finally{renderer.shadowMap.autoUpdate=auto;}
  }
  _overrideVisibility(){
    this.scene.traverse(o=>{
      if(o.visible&&(o.isPoints||o.isLine||o.isSprite||o.isMesh&&skipPrepass(o))){
        this._visibilityCache.push(o);o.visible=false;
      }
    });
  }
}

class GradePass extends ShaderPass {
  render(renderer,write,read){
    super.render(renderer,write,read);
    if(this.panel?.visible)this.panel.render(renderer,read);
  }
}

export class RenderPipeline {
  constructor(renderer,scene,camera,{reduced=false}={}){
    this.renderer=renderer;
    const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples)});
    target.texture.name='CrystalLine.HDR.MSAA';
    this.composer=new EffectComposer(renderer,target);
    this.beauty=new RenderPass(scene,camera);
    this.composer.addPass(this.beauty);
    this.ao=new ContactAO(scene,camera);
    this.ao.updateGtaoMaterial({radius:.32,thickness:.65,distanceFallOff:1.4,scale:1,samples:12});
    this.ao.updatePdMaterial({radius:5,samples:8,depthPhi:3,normalPhi:4});
    this.ao.blendIntensity=.8;this.composer.addPass(this.ao);
    this.motion=new MotionBlurPass(scene,camera);this.motion.active=!reduced;
    this.composer.addPass(this.motion);
    this.bloom=new UnrealBloomPass(new T.Vector2(1,1),.24,.65,1.35);
    this.composer.addPass(this.bloom);
    this.grade=new GradePass({uniforms:{tDiffuse:{value:null}},vertexShader:screenVertex,fragmentShader:/* glsl */`
      uniform sampler2D tDiffuse;varying vec2 vUv;
      void main(){
        vec4 c=texture2D(tDiffuse,vUv);
        float l=dot(c.rgb,vec3(.2126,.7152,.0722));
        c.rgb=mix(vec3(l),c.rgb,1.04);
        c.rgb*=mix(vec3(.96,.99,1.04),vec3(1.035,1.015,.97),smoothstep(.1,1.8,l));
        gl_FragColor=vec4(max(c.rgb,vec3(0.0)),c.a);
      }`});
    this.composer.addPass(this.grade);
    this.smaa=new SMAAPass();this.composer.addPass(this.smaa);
    this.composer.addPass(new OutputPass());
  }
  resize(w,h){this.composer.setPixelRatio(this.renderer.getPixelRatio());this.composer.setSize(w,h);}
  // Start the costly variants while the decoder is showing the port.
  // Poll parallel shader compilation rather than stalling GPU presentation
  // at the first getProgramInfoLog. Match the HDR target, not the screen.
  compileOpening(){
    const {scene,camera}=this.beauty;
    const metals=new Map();
    scene.traverseVisible(o=>{
      if(o.material?.isMeshStandardMaterial)metals.set(o.material,o);
    });
    const target=this.renderer.getRenderTarget();
    try{
      this.renderer.setRenderTarget(this.composer.readBuffer);
      return Promise.all([...metals.values()].map(mesh=>this.renderer.compileAsync(mesh,camera,scene)));
    }finally{
      this.renderer.setRenderTarget(target);
    }
  }
  // Pay for real buffers, VAOs, normal and velocity passes before descent.
  // Never reveal hidden rigs or the other station, even for this one frame.
  primeOpening(ms){
    const {scene}=this.beauty,culled=[];
    scene.traverseVisible(o=>{
      if(o.frustumCulled&&(o.isMesh||o.isPoints||o.isSprite||o.isLine))culled.push(o);
    });
    try{
      for(const o of culled)o.frustumCulled=false;
      this.render(ms);
    }finally{
      for(const o of culled)o.frustumCulled=true;
    }
  }
  render(ms=16.667){this.composer.render(ms*.001);}
  reset(){this.motion.reset();}
  dispose(){for(const pass of this.composer.passes)pass.dispose();this.composer.dispose();}
}
