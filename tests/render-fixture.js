// This entry is built separately. No testing globals enter the playable bundle.
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {MotionBlurPass,RenderPipeline} from '../src/rendering.js';
import {player,foe} from '../src/models.js';
import {Combat} from '../src/combat.js';
import {World} from '../src/world.js';

const canvas=document.querySelector('canvas');
async function velocityCheck(){
  const r=new T.WebGLRenderer({canvas,antialias:true});r.setSize(320,180,false);
  const s=new T.Scene(),c=new T.PerspectiveCamera(45,320/180,.1,30);c.position.z=6;c.updateMatrixWorld();
  const geometry=new T.BoxGeometry(.8,1,.5),material=new T.MeshBasicMaterial({color:0xffffff});
  const a=new T.Mesh(geometry,material),b=new T.Mesh(geometry,material);a.position.x=-.8;b.position.x=.8;s.add(a,b);
  const pass=new MotionBlurPass(s,c);pass.setSize(320,180);
  const read=new T.WebGLRenderTarget(320,180,{type:T.HalfFloatType}),write=read.clone();
  const result=[];
  const sample=label=>{
    r.setRenderTarget(read);r.render(s,c);pass.render(r,write,read,1/60);
    const pixels=new Uint16Array(320*180*4);r.readRenderTargetPixels(pass.target,0,0,320,180,pixels);
    let max=0,left=0,right=0,count=0,lcount=0,rcount=0;
    for(let i=0;i<pixels.length;i+=4){
      if(T.DataUtils.fromHalfFloat(pixels[i+3])<.5)continue;
      const v=T.DataUtils.fromHalfFloat(pixels[i]);max=Math.max(max,Math.abs(v));count++;
      if(i/4%320<160){left+=v;lcount++;}else{right+=v;rcount++;}
    }
    result.push({label,max,left:left/Math.max(1,lcount),right:right/Math.max(1,rcount),count,exposure:pass.material.uniforms.exposure.value});
  };
  sample('first');a.position.x+=.23;sample('object');sample('still');
  c.position.x+=.2;sample('camera');pass.reset();sample('reset');
  a.position.x+=.2;pass.active=false;sample('reduced');
  pass.dispose();read.dispose();write.dispose();geometry.dispose();material.dispose();r.dispose();
  return result;
}
function portrait(id){
  const r=new T.WebGLRenderer({canvas,antialias:true});r.setSize(innerWidth,innerHeight,false);r.setPixelRatio(1.25);
  r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.04;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
  const s=new T.Scene();s.background=new T.Color(0x18232e);s.fog=new T.Fog(0x18232e,12,24);
  const pm=new T.PMREMGenerator(r),env=new RoomEnvironment(),map=pm.fromScene(env,.02);s.environment=map.texture;s.environmentIntensity=.65;env.dispose();pm.dispose();
  s.add(new T.HemisphereLight(0xb8d2ea,0x18202b,.27));
  const key=new T.DirectionalLight(0xffdfbd,4);key.position.set(-4,7,4);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.02;s.add(key);
  const rim=new T.DirectionalLight(0x80d9ff,3.3);rim.position.set(3,4,-3);s.add(rim);
  const ground=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshStandardMaterial({color:0x25313c,metalness:.46,roughness:.4}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;ground.position.y=-.025;s.add(ground);
  const model=id<0?player(s):foe(s,id);
  model.root.rotation.y=id<0?-.25:.31;
  if(id<0){model.blade.rotation.z=-2.5;model.elbows[1].rotation.x=-.34;}
  model.arms[0].rotation.x=-.14;model.arms[1].rotation.x=-.13;
  model.arms[0].rotation.z=-.1;model.arms[1].rotation.z=.1;
  model.legs[0].rotation.x=-.06;model.legs[1].rotation.x=.06;
  const height=id===3?4.6:3.4;
  const c=new T.PerspectiveCamera(34,innerWidth/innerHeight,.1,60);c.position.set(id<0?4.6:4.1,height*.8,id===3?10:8);c.lookAt(0,height*.48,0);c.updateMatrixWorld();
  const view=query.get('view');
  let camera=c;
  if(view){
    model.root.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(model.root),size=box.getSize(new T.Vector3());
    const h=Math.max(id===3?5.12:id<0?3.48:3.7,size.x*innerHeight/innerWidth*1.12),w=h*innerWidth/innerHeight;
    camera=new T.OrthographicCamera(-w/2,w/2,h/2,-h/2,.1,35);
    const middle=box.getCenter(new T.Vector3()).y;
    camera.position.set(0,middle,9);camera.lookAt(0,middle,0);
    for(const b of model.bones??[])b.rotation.set(0,0,0);
    model.root.rotation.y=Number(view)*Math.PI/180;
    if(id<0){model.blade.visible=false;model.stored.visible=true;}
  }
  const pipeline=new RenderPipeline(r,s,camera,{reduced:true});pipeline.resize(innerWidth,innerHeight);
  requestAnimationFrame(()=>{pipeline.render(16.667);window.renderReady=true;});
  window.renderStudy={r,s,c:camera,model,pipeline};
}
function arena(){
  const world=new World(canvas),game=new Combat(()=>.31);game.start();game.step(16);world.update(game,16);
  window.renderArena={world,game};window.renderReady=true;
}
const query=new URLSearchParams(location.search);
if(query.has('velocity'))velocityCheck().then(result=>{window.renderResult=result;});
else if(query.has('arena'))arena();
else portrait(Number(query.get('id')??-1));
