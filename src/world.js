import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {mine} from './mine.js';
import {player,foe,cart} from './models.js';
import {glow} from './geometry.js';
import {isThreat} from './combat.js';
import {Particles,SwordTrail} from './effects.js';

const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=u=>u*u*(3-2*u);
const lerp=T.MathUtils.lerp;
const local=(g,x=0,y=0,z=0)=>g.localToWorld(vec(x,y,z));
const Y=vec(0,1,0);
const TAU=Math.PI*2;

function beam(parent,color,r){
  const m=new T.Mesh(new T.CylinderGeometry(r*.4,r,1,6),
    new T.MeshBasicMaterial({color,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  parent.add(m);
  return (from,to,opacity)=>{
    const delta=to.clone().sub(from);
    m.visible=opacity>.015;
    m.position.copy(from).addScaledVector(delta,.5);
    m.scale.y=delta.length();
    m.quaternion.setFromUnitVectors(Y,delta.normalize());
    m.material.opacity=opacity;
  };
}

export class World {
  constructor(canvas){
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.02;
    this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.scene=new T.Scene();
    const pmrem=new T.PMREMGenerator(this.renderer),env=new RoomEnvironment();
    this.environment=pmrem.fromScene(env,.025);
    this.scene.environment=this.environment.texture;
    this.scene.environmentIntensity=.88;
    env.dispose();pmrem.dispose();
    this.composer=new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene,new T.PerspectiveCamera()));
    this.bloom=new UnrealBloomPass(new T.Vector2(1280,720),.29,.55,1.15);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.camera=new T.PerspectiveCamera(45,1,.12,190);
    this.composer.passes[0].camera=this.camera;
    this.stages=[mine(this.scene,false),mine(this.scene,true)];
    this.hero=player(this.scene);
    this.foes=[0,1,2,3].map(id=>foe(this.scene,id));
    this.cart=cart(this.scene);
    this.particles=new Particles(this.scene);
    this.trail=new SwordTrail(this.scene);
    this.swordRay=beam(this.scene,0x65ebff,.068);
    this.incoming=beam(this.scene,0xff5e25,.092);
    this.shield=new T.Group();this.scene.add(this.shield);
    for(let i=0;i<3;i++){
      const mesh=new T.Mesh(i===2?new T.CircleGeometry(.98,6):new T.RingGeometry(.93-i*.19,.98-i*.19,6),
        new T.MeshBasicMaterial({color:0x43efff,transparent:true,blending:T.AdditiveBlending,
        side:T.DoubleSide,opacity:i===2?.19:.75,depthWrite:false}));
      this.shield.add(mesh);
    }
    this.scene.add(new T.HemisphereLight(0xc7dbea,0x10202b,.57));
    this.rim=new T.DirectionalLight(0x7bb4c6,2.1);
    this.rim.position.set(-3,6,-8);
    const sun=new T.DirectionalLight(0xffead5,2.7);
    sun.position.set(-5,10,6);
    sun.castShadow=true;
    sun.shadow.mapSize.set(2048,2048);
    Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:1,far:40});
    sun.shadow.bias=-.00022;
    sun.shadow.normalBias=.07;
    const fill=new T.DirectionalLight(0xb5d4ff,.8);
    fill.position.set(-6,1,5);
    this.scene.add(this.rim,sun,fill);
    this.red=new T.PointLight(0xff4018,0,7);
    this.scene.add(this.red);
    this.eye=vec();this.look=vec(0,1.6,-1.3);
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.reset(0);
    this.resize();
  }

  reset(station){
    this.station=station;
    this.stages.forEach((s,i)=>{s.base.visible=i===station;});
    const stage=this.stages[station];
    this.scene.background=new T.Color(stage.haze);
    this.scene.fog=new T.FogExp2(stage.haze,.015);
    this.rim.color.set(stage.sky);
    this.action=null;
    this.shotSide=-1;
    this.hurt=null;
    this.focus=null;
    this.cart.visible=false;
    this.particles.clear();this.trail.clear();
    this.clash=null;this.kick=null;this.lastExhaust=0;
    this.foes.forEach(f=>{f.root.visible=false;f.hit=-1000;f.fall=-1000;delete f.baseX;delete f.baseZ;});
    this.hero.root.position.set(-2.15,0,3.45);
    this.hero.root.rotation.set(0,0,0);
    this.eye.set(0,3.1,10.9);
    this.elapsed=0;
    this.look.set(0,1.6,-1.3);
    this.snap=true;
  }

  resize(){
    const {clientWidth:w,clientHeight:h}=this.renderer.domElement;
    this.width=Math.max(1,w);this.height=Math.max(1,h);
    const aspect=w/h;
    this.camera.aspect=aspect;
    this.compact=aspect<1.11;
    this.camera.fov=Math.max(38,2*Math.atan((this.compact?.478:.562)/aspect)*180/Math.PI);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,Math.sqrt(2800000/(w*h))));
    this.renderer.setSize(w,h,false);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w,h);
    this.snap=true;
  }

  screen(pos){
    const p=pos.clone().project(this.camera);
    return [(p.x+1)*this.width/2,(1-p.y)*this.height/2];
  }
  head(bot){
    const f=this.foes[bot.id];
    return this.screen(local(f.root,0,bot.boss?3.35:bot.id===0?2.92:bot.id===1?3.06:2.86,0));
  }
  contact(bot){
    return local(this.foes[bot.id].root,-.32,1.88,.61);
  }
  keyPosition(game){
    if(game.slot?.danger)return this.screen(local(this.hero.arms[0],0,-.65,-.1));
    if(game.slot?.action==='展翼突进')return this.screen(local(this.hero.wings[1],.45,-.15,.1));
    return this.screen(this.contact(game.lock));
  }
  event(e,game){
    if(e.type==='reset'){this.reset(game.station);return;}
    if(e.type==='action'||e.type==='counter'){
      this.action=e;this.focus=e.bot;
      if(e.type==='counter')this.action={...e,duration:240,action:'招架反击'};
    }
    if(e.type==='execution'){
      const middle=this.hero.root.position.clone().lerp(this.foes[e.bot.id].root.position,.55).setY(1.7);
      const score=side=>{
        const eye=middle.clone().add(vec(side*3.8,1.3,5));
        const ray=new T.Line3(eye,middle);
        return game.living.reduce((sum,b)=>{
          const center=this.foes[b.id].root.position.clone().setY(1.7);
          const distance=ray.closestPointToPoint(center,true,vec()).distanceTo(center);
          return sum+Math.max(0,1.8-distance)**2;
        },0);
      };
      this.shotSide=score(-1)<=score(1)?-1:1;
    }
    if(e.type==='damage'){
      this.hurt=e;this.kick={t:e.t,strength:.10};
      this.particles.burst(local(this.hero.body,0,-.08,-.1),e.t,0xff8d45,38,1.2);
    }
    if(e.type==='parry'){
      this.clash=e;this.kick={t:e.t,strength:.13};
      this.particles.burst(local(this.hero.arms[0],0,-.56,-.16),e.t,0xe4faff,55,1.2);
    }
    if(e.type==='hit'){
      const f=this.foes[e.bot.id];f.hit=e.t;
      if(!e.bot.hp)f.fall=e.t;
      this.kick={t:e.t,strength:e.finish?.095:.035};
      this.particles.burst(this.contact(e.bot),e.t,e.finish&&e.perfect?0xffd99b:0x8deeff,
        e.finish?64:24,e.finish?1.5:.8);
    }
  }

  placeFoes(g,clock,dt){
    this.red.intensity=0;
    for(const b of g.bots){
      const f=this.foes[b.id],{root,body,arms,crown,legs}=f;
      const fall=b.hp?0:sat((g.time-f.fall)/480);
      root.visible=b.hp>0||fall<1;
      if(!root.visible)continue;
      const a=b.attack,t=g.time;
      const prep=a?sat((t-a.start)/Math.max(1,a.swing-a.start)):0;
      const swing=a?smooth(sat((t-a.swing)/270)):0;
      const recovery=a?smooth(sat((t-a.contact)/360)):0;
      const attack=swing*(1-recovery);
      const recoil=Math.sin(Math.PI*sat((t-f.hit)/240));
      const wobble=Math.sin(clock*2.2+b.id);
      const target=vec(b.position.x,b.position.y||0,b.position.z);
      if(this.compact){target.x=[-2.95,.2,3,1.4][b.id];target.z=[-1.9,-4.6,-1.9,-3.8][b.id];}
      f.baseX=lerp(f.baseX??target.x,target.x,dt*.55);
      f.baseZ=lerp(f.baseZ??target.z,target.z,dt*.55);
      const base=vec(f.baseX,0,f.baseZ);
      if(b.role!=='suppress'){
        const dir=base.clone().sub(this.hero.root.position).setY(0).normalize();
        const contact=this.hero.root.position.clone().addScaledVector(dir,b.boss?1.95:1.4).setY(0);
        base.lerp(contact,attack*.88);
      }
      root.position.copy(base);root.position.y-=2.5*fall*fall;
      root.rotation.y=Math.atan2(this.hero.root.position.x-root.position.x,this.hero.root.position.z-root.position.z);
      root.rotation.x=-.16*recoil-fall*.96+attack*.2;
      root.rotation.z=fall*.22;
      body.position.y=1.71+.018*wobble-.1*prep*(1-attack);
      body.rotation.y=.025*wobble+prep*.45*(1-attack)-attack*.58;
      body.rotation.x=attack*.1;
      arms[0].rotation.set(-.03*wobble-prep*.46+attack*.6,0,-.13-prep*.32);
      arms[1].rotation.set(.07*wobble-prep*1.5+attack*2.95,attack*.22,.13+prep*.38-attack*.3);
      crown.rotation.z=.035*Math.sin(clock*1.8)+prep*.15+attack*.2;
      for(let i=0;i<2;i++){legs[i].rotation.x=(i?1:-1)*attack*.38;legs[i].rotation.z=(i?1:-1)*prep*.05;}
      if(isThreat(b,t)){
        this.red.position.copy(local(body,0,.26,1));this.red.intensity=3+(1+Math.sin(clock*14))*2;
      }
    }
  }

  update(g,ms){
    if(g.mode==='paused'&&!this.snap)return;
    const t=g.time;
    this.elapsed+=g.mode==='paused'?0:ms*(g.cinematic?.3:1);
    const clock=this.elapsed*.001,dt=this.snap?1:1-Math.exp(-ms*.012);
    const a=this.action,age=a?t-a.t:1e6;
    const duration=a?.duration||300;
    const execution=g.cinematic?.bot===a?.bot&&g.cinematic;
    const u=execution?lerp(.56,.8,sat((t-execution.t)/(execution.end-execution.t))):sat(age/duration);
    const anticipation=Math.sin(Math.PI*sat(u/.28))*.22;
    const swing=smooth(sat((u-.2)/.42));
    const follow=smooth(sat((u-.62)/.38));
    const pulse=Math.sin(Math.PI*u),cut=swing*(1-follow);
    const block=a?.action==='招架';
    const counter=a?.action==='招架反击';
    const rising=a?.action==='上挑';
    const spinning=a?.action==='回旋斩';
    const sidestep=a?.action==='侧闪斩';
    const dash=a?.action==='展翼突进';
    const finish=a?.finish&&!block;
    const onCart=['return','won','depart'].includes(g.mode);
    const leap=g.mode==='return'?smooth(sat((t-g.since)/1000)):onCart?1:0;
    const depart=g.mode==='depart'?sat((t-g.since)/1850):0,drive=depart*depart*19;
    const idle=this.reduced?0:Math.sin(clock*2.96);
    const {root,body,head,wings,arms,legs,blade,tip,elbows,knees}=this.hero;
    this.stages[this.station].update(clock);
    this.placeFoes(g,clock,dt);
    const mark=g.cinematic?.bot??g.lock??this.focus;
    const active=mark&&!onCart&&(g.lock||age<660||g.cinematic);
    const enemy=active?this.foes[mark.id].root.position:null;
    const home=this.compact?-1.24:-2.42;
    const lunge=cut*(block?-.12:finish?.8:dash?1.05:.55);
    const x=enemy?lerp(home,enemy.x-1.4,this.compact?.28:.65)+lunge*.35+(sidestep?pulse*.6:0):home;
    const z=enemy?Math.max(.6,enemy.z+2.15)-lunge:3.45;
    const to=vec(x,0,z);
    if(g.mode==='return'){
      this.returnOrigin??=root.position.clone();to.lerpVectors(this.returnOrigin,vec(0,.38,2.18),leap);
      to.y+=Math.sin(leap*Math.PI)*1.15;
    }else{this.returnOrigin=null;if(onCart)to.set(0,.38,2.18-drive);}
    root.position.lerp(to,onCart?1:dt*.75);
    const yaw=enemy?-Math.atan2(enemy.x-root.position.x,root.position.z-enemy.z)*.85:0;
    const deltaYaw=T.MathUtils.euclideanModulo(yaw-root.rotation.y+Math.PI,TAU)-Math.PI;
    root.rotation.y+=deltaYaw*dt;
    const hurtAge=this.hurt?t-this.hurt.t:1e6,recoil=Math.sin(Math.PI*sat(hurtAge/320));
    root.rotation.x=g.mode==='dead'?-.6:recoil*.18;
    root.rotation.z=sidestep?-pulse*.19:0;
    if(g.mode==='dead')root.position.y+=(-.52-root.position.y)*dt;
    const side=a?.index%2?1:-1;
    body.position.y=2.02+idle*.012+pulse*(dash?.17:rising?.12:.03);
    body.rotation.y=block?-.3*pulse:spinning?cut*side*1.7:(cut*.72-anticipation)*side;
    body.rotation.x=block?.15*pulse:finish?-.23*cut:anticipation*.3-cut*.12;
    head.rotation.y=-body.rotation.y*.35;
    arms[0].rotation.set(.1+idle*.025+(block?-1.25*pulse:cut*.2),0,-.13-pulse*(block?.5:.28));
    arms[1].rotation.set(.1+(block?-1.45*pulse:rising?cut*1.35:-cut*.95)+anticipation,cut*.32,.2+(block?pulse*.45:side*cut*.65));
    if(elbows){elbows[0].rotation.x=block?-1.0*pulse:-.12;elbows[1].rotation.x=-.24-anticipation*1.8+(counter?cut*.3:0);}
    blade.rotation.order='YXZ';
    blade.rotation.z=-1.05+(block?.4*pulse:(rising?1:-1)*side*(cut*2.2-anticipation*.8));
    blade.rotation.y=.15+(spinning?cut*1.8:cut*.4);
    blade.rotation.x=block?-.9*pulse:finish?-.5*cut:.12*cut;
    blade.visible=!onCart;
    for(let i=0;i<2;i++){
      const s=i*2-1;
      wings[i].rotation.z=s*(idle*.016-leap*.17+pulse*(dash?.46:finish?.24:.09));
      wings[i].rotation.y=s*(.03+pulse*(dash?.28:.09));
      legs[i].rotation.x=s*(.05+cut*.35+Math.sin(Math.PI*leap)*.6);
      legs[i].rotation.z=s*(.02+pulse*.04);
      if(knees)knees[i].rotation.x=.05+pulse*(i?.22:.12);
    }
    g.hero.x=root.position.x;g.hero.z=root.position.z;
    this.cart.visible=onCart;this.cart.position.set(0,-.02,2.18-drive);
    this.shield.visible=!!((block&&u<1)||(this.clash&&t-this.clash.t<150));
    if(this.shield.visible){
      this.shield.position.copy(local(arms[0],0,-.55,-.12));
      this.shield.quaternion.copy(this.camera.quaternion);this.shield.rotation.z+=.524;
      this.shield.scale.setScalar(.63+pulse*.22);
    }
    this.incoming(vec(),vec(),0);this.swordRay(vec(),vec(),0);
    for(const b of g.bots){
      const incoming=b.attack;
      if(b.hp&&b.role==='suppress'&&incoming&&t>=incoming.swing&&t<incoming.contact+90){
        const from=local(this.foes[b.id].arms[1],0,-.8,.1),target=local(body,0,0,-.1);
        this.incoming(from,target,1-sat((t-incoming.contact)/90));
      }
    }
    this.trail.update(t,local(blade,0,.48,0),local(tip),age<duration&&!block&&u>.16&&u<.9);
    if(dash&&u>.1&&u<.75&&t-this.lastExhaust>32){
      this.lastExhaust=t;
      for(const wing of wings)this.particles.burst(local(wing,0,-.18,.18),t,0x69e6ff,2,.3);
    }
    // Separate damped eye and focus avoid snapping when targets or actions change.
    const cameraX=this.compact?0:(root.position.x-home)*.4;
    const eye=vec(onCart?cameraX*(1-leap):cameraX,this.compact?4.9:active?4.2:3.55,11.6-drive);
    const look=vec(cameraX*.45,this.compact?1.9:this.station?1.75:1.5,-1.1-drive);
    let zoom=0;
    if(g.cinematic&&!this.reduced){
      const c=g.cinematic,progress=sat((t-c.t)/(c.end-c.t));
      const weight=Math.sin(Math.PI*progress)**.7;
      const middle=root.position.clone().lerp(this.foes[c.bot.id].root.position,.55);middle.y=1.7;
      const close=middle.clone().add(vec(this.compact?.3:this.shotSide*3.8,1.3,this.compact?7:5));
      eye.lerp(close,weight*.9);look.lerp(middle,weight*.9);zoom=weight*5;
    }else if(this.clash&&!this.reduced){
      const w=(1-sat((t-this.clash.t)/320))*.3;
      const middle=root.position.clone().lerp(this.foes[this.clash.bot.id].root.position,.5);middle.y=1.8;
      look.lerp(middle,w);eye.z-=w*.5;
    }
    this.eye.lerp(eye,onCart?1:dt*.55);this.look.lerp(look,onCart?1:dt*.6);
    this.camera.position.copy(this.eye);
    if(this.kick&&!this.reduced){
      const k=(1-sat((t-this.kick.t)/180))**2*this.kick.strength;
      this.camera.position.x+=Math.sin((t-this.kick.t)*.08)*k;this.camera.position.z+=k*.8;
    }
    const baseFov=Math.max(39,2*Math.atan((this.compact?.478:.562)/this.camera.aspect)*180/Math.PI);
    this.camera.fov=lerp(this.camera.fov,baseFov-zoom,dt*.5);this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.look);this.camera.updateMatrixWorld();
    this.particles.update(t,this.camera);
    this.composer.render();this.snap=false;
  }
}
