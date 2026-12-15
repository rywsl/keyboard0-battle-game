import * as T from 'three';
import {assetUrl} from './asset-url.js';
import {armor,bake,box,glow,pivot,tube,ring} from './geometry.js';
import {skyline} from './skyline.js';
import {openingCamera} from './camera.js';
import {INTRO_MS,ease} from './motion.js';

// A distant sky projected from the same world direction throughout the tilt,
// not a screen-space image moving with the title. Only the cloud bank drifts.
function skyPlate(parent){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{
      sky:{value:null},preview:{value:null},detail:{value:1},basis:{value:new T.Vector3()},
      framing:{value:new T.Vector4()},clock:{value:0},haze:{value:new T.Color()},amount:{value:1}
    },
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);
        gl_Position=vec4(position.xy,1.,1.);
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform sampler2D sky,preview;
      uniform float detail;
      uniform vec3 basis,haze;
      uniform vec4 framing;
      uniform float clock,amount;
      void main(){
        float d=max(.01,dot(ray.yz,basis.xy));
        vec2 p=vec2(ray.x,dot(ray.yz,vec2(-basis.y,basis.x)))/(d*basis.z);
        vec2 uv=framing.xy+p*framing.zw;
        uv.x+=.009*sin(clock*.115+uv.y*3.)*(1.-smoothstep(.26,.62,uv.y));
        vec2 sampleUV=vec2(uv.x,abs(uv.y));
        vec3 color=texture2D(sky,sampleUV).rgb;
        if(detail<1.)color=mix(texture2D(preview,sampleUV).rgb,color,detail);
        color=pow(color,vec3(.82))*1.2;
        vec3 dir=normalize(ray);
        vec3 skyline=mix(vec3(.144,.254,.32),vec3(.012,.041,.087),smoothstep(-.13,.45,dir.y));
        float clearHorizon=(1.-smoothstep(.32,.79,d))*(1.-smoothstep(.48,.98,amount));
        vec3 atmosphere=mix(haze,skyline,clearHorizon);
        gl_FragColor=vec4(mix(atmosphere,color,amount*smoothstep(-.09,.09,uv.y)*smoothstep(.01,.65,d)),1.);
      }`
  });
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),material);
  plane.frustumCulled=false;
  plane.renderOrder=-10;
  parent.add(plane);
  return material.uniforms;
}

const steel=0x34424a,iron=0x202d39,trim=0x87613b;
function cable(g,a,b,width){
  const [x,y,z]=a,[dx,dy]=[b[0]-x,b[1]-y];
  tube(g,iron,x+dx/2,y+dy/2,z,width,width,Math.hypot(dx,dy),6,0,0,-Math.atan2(dx,dy));
}

// One baked assembly. The stepped housings, trusses and suspended tackle
// are real foreground silhouettes, so they move faster than the high clouds.
function derrick(parent,side,x,y,z,span){
  const g=pivot(parent,x,y,z);
  g.scale.x=side;
  box(g,iron,0,-(y-15)/2,0,3.7,y-15,4);
  for(const s of [-1,1]){
    box(g,steel,s*1.9,-8,2,.42,18,.62);
    box(g,-0x74dfff,s*1.9,-7,2.34,.08,4,.04);
    tube(g,steel,2.12,-8,s*.76,.18,.18,15,10);
    for(let i=0;i<6;i++)tube(g,iron,2.12,-2.4-i*2.35,s*.76,.24,.24,.25,10);
  }
  for(let i=0;i<5;i++){
    const h=-3.5-i*3.6;
    box(g,steel,0,h,0,5.3,.37,5.4);
    box(g,trim,0,h-.29,2.6,4.9,.12,.18);
    box(g,-0x77dffa,2.62,h-.2,0,.12,.09,2.9);
    for(let j=0;j<5;j++)box(g,iron,2.62,h+.45,j-2,.065,.8,.06);
    box(g,iron,2.62,h+.85,0,.065,.06,4.85);
    for(let j=0;j<6;j++)box(g,0x101b22,0,h+j*.28+.6,2.08,2.4,.14,.2);
  }
  box(g,steel,0,.4,0,5.8,1.7,4.5);
  box(g,trim,.5,-.45,0,5.3,.31,4.7);
  box(g,iron,-1.6,1.23,0,2.3,1.4,3.3);
  for(let j=0;j<4;j++)box(g,-0x87d7ee,-2.51+j*.56,1.5,1.67,.42,.28,.04);
  for(const k of [-1,1]){
    const d=.85*k;
    for(const h of [0,1.3])box(g,steel,span*.5,h,d,span,.2,.18);
    for(let i=0;i<span;i++)box(g,trim,i+.5,.65,d,.13,1.67,.13,0,0,i%2?.66:-.66);
    cable(g,[-2,.7,d],[.45,6,d],.16);
    cable(g,[.45,6,d],[2,.65,d],.15);
    for(const end of [span*.66,span-1])cable(g,[.45,6,d],[end,1.36,d],.041);
  }
  for(let i=0;i<span;i++){
    box(g,iron,i,.05,0,.09,.14,1.8);
    if(i%3===0)box(g,-0xffbd76,i,-.05,0,.22,.05,.74);
  }
  // Traveling winch, two grooved drums and a weighted lifting block.
  const hook=span-1;
  box(g,iron,hook,-.24,0,2,.68,2.1);
  for(const s of [-1,1]){
    box(g,trim,hook+s*.71,-.24,0,.17,.81,2.26);
    tube(g,iron,hook+s*.62,.27,0,.31,.31,2.17,16,Math.PI/2);
    tube(g,trim,hook+s*.62,.27,1.13,.17,.17,.16,12,Math.PI/2);
    tube(g,steel,hook+s*.32,-2.7,.4,.048,.048,4.6,7);
    tube(g,trim,hook+s*.32,-2.7,.57,.04,.04,4.6,7);
  }
  for(let j=0;j<span;j++){
    box(g,steel,j+.4,1.63,.91,.055,.57,.069);
    box(g,iron,j+.5,1.91,.91,1,.066,.072);
    box(g,iron,j+.5,.094,.96,.83,.19,.12);
    if(j%2)continue;
    box(g,0xb5ad94,j+.5,1.26,.98,.8,.31,.14);
    box(g,trim,j+.5,1.28,1.08,.32,.15,.04);
  }
  box(g,-0xff8329,span-.3,-.61,.87,.4,.07,.26);
  armor(g,trim,hook,-5,.4,1.27,.79,.61,0,.85,1);
  for(const s of [-1,1]){
    tube(g,iron,hook+s*.31,-4.87,.4,.244,.244,.68,14,Math.PI/2);
    tube(g,steel,hook+s*.31,-4.87,.4,.17,.17,.75,14,Math.PI/2);
    tube(g,trim,hook+s*.31,-4.87,.4,.09,.09,.79,12,Math.PI/2);
    box(g,iron,hook,-5.195,.4+s*.32,1.04,.22,.086);
    for(let j=-2;j<=2;j++)box(g,0xdda446,hook+j*.191,-5.195,.4+s*.38,.113,.215,.054,0,0,-.47);
  }
  tube(g,steel,hook,-5.48,.4,.17,.12,.28,12);
  ring(g,iron,hook,-5.83,.4,.277,.089,0,0,24);
  tube(g,trim,hook,-5.63,.4,.19,.19,.09,12);
  for(let j=0;j<3;j++)tube(g,steel,-2.4+j*.46,3.1,0,.048,.081,6-j*1.2,6);
  box(g,-0xff4316,.45,6,0,.21,.26,.21);
  return glow(g,0xff4610,.45,6.22,0,3,3);
}

// Silhouettes on the far rim of the excavation behind the moving cranes.
function headframe(parent,x,y,z){
  const g=pivot(parent,x,y,z);
  box(g,steel,0,-y/2,0,3,y-30,2);
  for(const side of [-1,1]){
    box(g,iron,side*1.48,-(y-15)/2,0,.36,y-15,.72);
    tube(g,steel,side*1.07,-6,0,.11,.11,15,8);
    tube(g,iron,side*.5,1.1,0,.072,.13,6+side*3,8);
    for(let j=0;j<6;j++)box(g,steel,0,-j*2.6-1.3,0,.16,3.9,.22,0,0,.84*side);
  }
  for(const h of [0,-5.1,-10.3]){
    box(g,steel,0,h,0,4.3,.46,2.2);
    box(g,-0x67b7d4,0,h-.27,1,2.6,.06,.12);
    box(g,iron,0,h+.8,1,4.1,.06,.06);
    for(let i=-2;i<=2;i++)box(g,iron,i,h+.53,1,.05,.63,.06);
  }
  box(g,iron,0,.62,0,1.8,1.4,1.1);
  box(g,-0xff430a,.5,5.6,0,.17,.23,.17);
}

export class Opening {
  constructor(scene){
    this.root=pivot(scene);
    this.sky=skyPlate(this.root);
    // Neither texture is a startup barrier. Never let a late preview replace
    // full detail; if it won the race, fade to the sharper texture in place.
    const load=(url,small)=>new T.TextureLoader().load(url,texture=>{
      const u=this.sky;
      if(small&&u.sky.value){texture.dispose();return;}
      texture.colorSpace=T.SRGBColorSpace;
      texture.wrapS=T.MirroredRepeatWrapping;
      if(u.sky.value&&this.drewSky){
        u.preview.value=u.sky.value;
        u.detail.value=0;
      }else u.sky.value?.dispose();
      u.sky.value=texture;
    });
    load(assetUrl('sky.webp'),false);
    if(typeof __SKY_PREVIEW__!=='undefined')load(__SKY_PREVIEW__,true);
    this.beacons=[derrick(this.root,1,-21,45,1,10),derrick(this.root,-1,23,37,-4,9)];
    headframe(this.root,-19.7,39,-19);
    headframe(this.root,20.1,43,-25);
    headframe(this.root,-23,47,-37);
    this.fly=skyline(this.root);
    bake(this.root);
    this.root.traverse(o=>{o.castShadow=o.receiveShadow=false;});
    this.clock=0;
  }
  update(cam,ms,elapsed,haze,reduced,portZ=0,cruise=false){
    if(!reduced)this.clock+=ms*.001;
    this.root.position.z=portZ;
    this.fly(this.clock);
    // Resolve the recorded crop gently after the dissolve. On a queued
    // start the physical lens must be back in control before the dive.
    let aperture=cam.aspect;
    if(this.cover){
      const {aspect,start}=this.cover;
      const release=Math.max(ease(this.clock-start,.16,1.32),ease(elapsed/INTRO_MS,0,.5));
      aperture=aspect+(cam.aspect-aspect)*release;
      if(release===1)this.cover=null;
    }
    const {skyPitch,skyFov}=cruise?{skyPitch:.24,skyFov:52}:openingCamera(cam,elapsed/INTRO_MS,this.clock,portZ,aperture);
    const u=this.sky;
    if(u.sky.value)this.drewSky=true;
    if(u.preview.value){
      u.detail.value=Math.min(1,u.detail.value+ms/180);
      if(u.detail.value===1){
        u.preview.value.dispose();
        u.preview.value=null;
      }
    }
    u.basis.value.set(Math.sin(skyPitch),-Math.cos(skyPitch),Math.tan(skyFov*Math.PI/360));
    const scale=Math.min(1,aperture/1.5);
    u.framing.value.set(.5+.15*(1-scale),.365,.46*scale/aperture,.71*scale/aperture);
    this.root.scale.x=.85+.15*ease(aperture,.14,1.15);
    u.clock.value=this.clock;
    // Wide portrait lenses still see a sliver above the tunnel at landing.
    u.amount.value=u.sky.value?1-.66*ease(elapsed/INTRO_MS,.6,.98):0;
    u.haze.value.copy(haze);
    this.beacons.forEach((sprite,i)=>{
      sprite.material.opacity=reduced?.5:.35+.65*Math.max(0,Math.sin(3.2*this.clock+i*2))**8;
    });
  }
}
