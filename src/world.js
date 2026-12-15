import {poseEnemy,response} from './enemies.js';
import {guideStrike,holdCable,posePilot,stride} from './actors/pose.js';
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RenderPipeline} from './rendering.js';
import {mine} from './mine.js';
import {player,foe,cart} from './models.js';
import {isThreat,spawnPosition} from './combat.js';
import {Particles,SwordTrail} from './effects.js';
import {actionBeat,angleDelta,ease,INTRO_MS,railBeat,signalCue,RAIL,cartStop} from './motion.js';
import {PORT,duty,deviceProgress,dropSite,ALERT_MS} from './exploration.js';
import {DIVE,platform,trolley} from './forge-route.js';
import {pinRegent,plungePose,plungeBeat} from './actors/plunge.js';
import {Director,diveCamera,roamCamera,cameraOrigin,handoffCamera} from './camera.js';
import {Opening} from './opening.js';
import {Grounding,trackSun} from './grounding.js';
import {resetWreck,startWreck,wreckPose} from './wreck.js';
import {Pyro} from './pyro.js';
import {SkillFX} from './skill-fx.js';
import {Propulsion} from './propulsion.js';

const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const skyFog=new T.Color(0x21455e),sunset=new T.Color(0xffb15e),daylight=new T.Color(0xffe4c7);
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=u=>u*u*(3-2*u);
const lerp=T.MathUtils.lerp;
const local=(g,x=0,y=0,z=0)=>g.localToWorld(vec(x,y,z));
// Keep the pilot near the enemies' depth plane so perspective does not
// dwarf the taller guards. Leave room for the wings on the left.
const startingDepth=station=>station?1.1:1.55;
const sheathing=age=>1-ease(age,190,810);

export class World {
  constructor(canvas,{opening=true}={}){
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.07;
    this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.scene=new T.Scene();
    const pmrem=new T.PMREMGenerator(this.renderer),env=new RoomEnvironment();
    this.environment=pmrem.fromScene(env,.025);
    this.scene.environment=this.environment.texture;
    this.scene.environmentIntensity=.62;
    env.dispose();pmrem.dispose();
    this.camera=new T.PerspectiveCamera(45,1,.12,190);
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.pipeline=new RenderPipeline(this.renderer,this.scene,this.camera,{reduced:this.reduced});
    this.stages=[mine(this.scene,false),mine(this.scene,true)];
    this.hero=player(this.scene);
    this.foes=[0,1,2,3].map(id=>foe(this.scene,id));
    this.cart=cart(this.scene);
    this.grounding=new Grounding(this.scene);
    this.director=new Director(this.camera);
    if(opening)this.opening=new Opening(this.scene);
    this.particles=new Particles(this.scene);
    this.trail=new SwordTrail(this.scene);
    this.jets=new Propulsion(this.scene,this.hero);
    this.skills=new SkillFX(this.scene);
    this.pyro=new Pyro(this.scene);
    this.shield=new T.Group();this.scene.add(this.shield);
    for(let i=0;i<3;i++){
      const mesh=new T.Mesh(i===2?new T.CircleGeometry(.98,6):new T.RingGeometry(.93-i*.19,.98-i*.19,6),
        new T.MeshBasicMaterial({color:0x43efff,transparent:true,blending:T.AdditiveBlending,
        side:T.DoubleSide,opacity:i===2?.19:.75,depthWrite:false}));
      this.shield.add(mesh);
    }
    this.scene.add(new T.HemisphereLight(0xc7dbea,0x101722,.28));
    this.rim=new T.DirectionalLight(0x7bb4c6,3.25);
    this.rim.position.set(4,5,6);
    const sun=this.sun=new T.DirectionalLight(0xffe4c7,4.35);
    sun.position.set(-6.6,9,-4.4);
    sun.castShadow=true;
    sun.shadow.mapSize.set(1536,1536);
    Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:1,far:27});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias=-.00014;
    sun.shadow.normalBias=.012;
    const fill=new T.DirectionalLight(0xb5d4ff,.3);
    fill.position.set(-6,1,5);
    this.scene.add(this.rim,sun,sun.target,fill);
    this.heroLight=new T.PointLight(0x52d6ff,.76,2.3,2);
    this.scene.add(this.heroLight);
    this.red=new T.PointLight(0xff4018,0,7);
    this.scene.add(this.red);
    this.rimBase=3.25;
    this.portClock=0;
    this.reset(0);
    this.resize();
  }

  get approachX(){return this.compact?-1.24:-2.42;}
  get homeX(){return !this.compact&&!this.station?-3.38:this.approachX;}

  reset(station){
    this.station=station;
    this.sun.color.copy(daylight);
    this.stages.forEach((s,i)=>{s.base.visible=i===station;s.base.position.z=0;});
    const stage=this.stages[station];
    this.scene.background=new T.Color(stage.haze);
    this.scene.fog=new T.FogExp2(stage.haze,.015);
    this.rim.color.set(stage.sky);
    this.action=null;
    this.contacts=[];
    this.grip=null;
    this.phraseNumber=0;this.phrase=null;this.boarding=null;this.stageIndex=station;
    this.saluteAt=this.phaseAt=-Infinity;this.clearView=null;
    this.hurt=null;this.lead=1;this.link=this.inspect=this.tune=0;
    this.focus=null;
    this.cart.visible=false;
    this.particles.clear();this.trail.clear();this.skills.clear();this.pyro.clear();
    this.jets.mesh.visible=false;
    this.clash=null;this.kick=null;this.lastExhaust=0;
    this.foes.forEach(f=>{f.root.visible=false;f.hit=null;f.skidAt=-1000;resetWreck(f);});
    this.hero.root.position.set(this.homeX,0,startingDepth(station));
    this.hero.root.rotation.set(0,0,0);
    for(const rig of [this.hero,...this.foes]){rig.aloft=false;rig.touchdown=-1000;}
    this.elapsed=0;
    this.snap=true;
    this.pipeline.reset();
  }

  resize(){
    const {clientWidth:w,clientHeight:h}=this.renderer.domElement;
    this.width=Math.max(1,w);this.height=Math.max(1,h);
    const aspect=w/h;
    this.camera.aspect=aspect;
    this.compact=aspect<1.11;
    this.camera.fov=Math.max(38,2*Math.atan((this.compact?.478:.562)/aspect)*180/Math.PI);
    this.camera.updateProjectionMatrix();
    // Keep the HDR, depth and motion buffers bounded on high-DPI phones.
    const touch=this.renderer.domElement.closest('.touch');
    const pixels=touch?950000:3200000;
    this.renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio,1.25),touch?1.5:1.75,Math.sqrt(pixels/(w*h))));
    this.renderer.setSize(w,h,false);
    this.pipeline.resize(w,h);
    this.pipeline.grade.panel?.resize();
    this.snap=true;
  }

  screen(pos){
    const p=pos.clone().project(this.camera);
    return [(p.x+1)*this.width/2,(1-p.y)*this.height/2];
  }
  head(bot){
    const f=this.foes[bot.id];
    return this.screen(local(f.root,0,f.headHeight,0));
  }
  pickFoe(x,y,bots){
    // Cast only on a target-selection gesture, never against the city
    // or a dissolving wreck. A small screen-space core catches gaps in
    // an articulated rig when the camera pulls back.
    const ray=new T.Raycaster(),hits=[];
    ray.setFromCamera({x:x*2/this.width-1,y:1-y*2/this.height},this.camera);
    let hit=null,core=null,distance=Infinity,miss=Infinity;
    for(const bot of bots){
      const f=this.foes[bot.id];
      if(!f.root.visible)continue;
      f.root.traverseVisible(mesh=>{
        if(mesh.isMesh)mesh.raycast(ray,hits);
      });
      for(const h of hits){
        if(h.distance<distance){hit=bot;distance=h.distance;}
      }
      hits.length=0;
      const [cx,cy]=this.screen(local(f.root,0,f.height*.54,0));
      const [,top]=this.head(bot);
      const d=Math.hypot(x-cx,(y-cy)*.6);
      if(d<miss&&d<Math.max(20,(cy-top)*.5)){core=bot;miss=d;}
    }
    return hit??core;
  }
  visorBounds(){
    const p=local(this.hero.head,0,.08,-.08),[x,y]=this.screen(p);
    const scale=this.height/(2*Math.tan(this.camera.fov*Math.PI/360)*p.distanceTo(this.camera.position));
    return {x,bottom:y+.28*scale,w:.72*scale,h:.72*scale};
  }
  contact(bot,rear=false){
    const f=this.foes[bot.id];
    return f.body.localToWorld((rear?f.core:f.socket).clone());
  }
  keyPosition(game){
    if(game.slot?.escape)return this.screen(local(this.hero.wings[game.slot.escape.side>0?1:0],0,-.16,.12));
    if(game.slot?.danger)return this.screen(local(this.hero.limbs[0].wrist,0,0,-.12));
    if(game.slot?.action?.startsWith('展翼'))return this.screen(local(this.hero.wings[1],.45,-.15,.1));
    return this.screen(this.contact(game.lock));
  }
  event(e,game){
    if(e.type==='reset'){this.reset(game.station);return;}
    if(e.type==='device'&&!game.station&&!this.reduced){
      if(e.node.id==='lift'){
        for(const s of [-1,1])this.particles.burst(vec(dropSite.x+s*1.2,.16,dropSite.z+.95),e.t,0xffc879,10,.7);
      }else{
        const at=e.node.id==='cell'?local(this.hero.body,0,.08,.4):vec(e.node.x,3.36,e.node.z);
        this.particles.burst(at,e.t,0x74f6ff,22,.69);
      }
    }
    if(e.type==='openerImpact'){
      this.trail.clear();
      if(e.damage)this.pipeline.reset();
      else{
        this.kick={t:e.t,strength:.1};
        this.foes[3].hit={t:e.t,side:1,strength:this.reduced?.3:.94};
      }
      this.contacts.push(e);
    }
    if(e.type==='battle'&&game.roam.opener==='dive'){
      this.particles.clear();this.trail.clear();
      this.contacts=this.contacts.filter(c=>c.type!=='openerImpact');
    }
    if(e.type==='action'||e.type==='redirect'||e.type==='counter'){
      if(!this.phrase||e.type==='action'&&e.index===0){
        // A target swap is still part of the same camera move. Only an
        // actual rest can release the framing back to the wide shot.
        const carry=this.phrase?actionBeat(this.action,this.phrase,e.t).engage:0;
        this.phrase={t:e.t,lift:null,carry,variation:this.phraseNumber++%3};
      }
      this.action=e;this.focus=e.escape?e.danger:e.bot;
      if(e.action==='招架'||e.escape)this.phrase.lift=null;
      if(e.escape&&!this.reduced){
        const p=this.hero.root.position.clone().setY(.25);
        this.particles.burst(p,e.t,0x94eeff,18,.8);
      }
      if(e.type==='counter')this.action={...e,duration:240,action:'招架反击'};
      if(['展翼突进','展翼突刺','上挑','腾空斩','回旋斩','侧闪斩','招架反击'].includes(this.action.action)
        &&(this.phrase.lift==null||e.t-this.phrase.lift>720))this.phrase.lift=e.t;
    }
    if(e.type==='phase')this.phaseAt=e.t;
    if(e.type==='dead')this.phaseAt=-Infinity;
    if(e.type==='cinematicEnd')this.saluteAt=e.t;
    if(e.type==='cleared'&&!this.clearView){
      this.clearView=cameraOrigin(this.camera,this.hero.root.position);
      this.action=this.phrase=this.focus=this.grip=null;
    }
    if(e.type==='return'){
      const start=this.hero.root.position.clone();
      this.boarding={start,yaw:this.hero.root.rotation.y,view:cameraOrigin(this.camera,start),age:e.t-this.saluteAt};
    }
    if(e.type==='enemyContact'){
      const {impact,move,ground}=e.attack;
      if(ground&&e.bot.boss)this.pyro.ground(e,this.reduced);
      if(ground&&!e.blocked){
        const center=vec(impact.x,.15,impact.z);
        this.particles.burst(center,e.t,0xff7023,this.reduced?8:62,1.55);
      }
      if(move==='surge'||move==='ray'){
        this.particles.burst(vec(impact.x,1.58,impact.z),e.t,0xb398ff,this.reduced?7:27,1.07);
      }
    }
    if(e.type==='damage'){
      this.hurt=e;this.kick={t:e.t,strength:e.damage>=30?.14:.10};
      this.particles.burst(local(this.hero.body,0,-.08,-.1),e.t,0xff8d45,38,1.2);
    }
    if(e.type==='parry'){
      this.clash=e;this.kick={t:e.t,strength:.13};
      this.contacts.push(e);
    }
    if(e.type==='execution')startWreck(this.foes[e.bot.id],e,game.hero);
    if(e.type==='hit'){
      const f=this.foes[e.bot.id],critical=e.finish&&e.perfect;
      if(!e.armored){
        const mass=f.id===3?.48:f.id===2?.7:1;
        f.hit={t:e.t,side:e.index%2?1:-1,strength:mass*(critical?1:e.counter?.82:.57)*(this.reduced?.36:1)};
      }
      this.kick={t:e.t,strength:critical?.095:.021};
      // Socket transforms still describe the previous frame at dispatch.
      this.contacts.push(e);
    }
  }

  // The narrow arrival layout blends into the same arena, not static slots.
  arrivalBlend(g){
    if(!this.compact||g.expedition)return 0;
    if(g.mode==='idle'||g.mode==='intro')return 1;
    return 1-ease(g.time,0,650);
  }
  land(rig,g,enabled){
    const height=rig.root.position.y;
    if(!enabled||this.reduced||this.snap)rig.aloft=false;
    else if(height>.48)rig.aloft=true;
    else if(rig.aloft&&height<.095){
      rig.aloft=false;rig.touchdown=g.fxTime;
      for(const l of rig.limbs)this.pyro.dust(g.fxTime,local(l.ankle),rig.id===3?1.57:.91);
    }
    const age=g.fxTime-rig.touchdown;
    return ease(age,0,61)*(1-ease(age,61,215));
  }
  placeFoes(g,clock,ms,working,plunge){
    this.red.intensity=0;
    for(const b of g.bots){
      const f=this.foes[b.id],{root,body}=f;
      const w=f.wreck;
      root.visible=b.hp>0||!!w&&g.fxTime-w.start<w.duration;
      if(!root.visible)continue;
      const a=b.hp?b.attack:null,t=g.time;
      const swing=a?smooth(sat((t-a.swing)/(a.contact-a.swing))):0;
      const prep=a?smooth(sat((t-a.start)/(a.swing-a.start)))*(1-swing):0;
      const recovery=a?smooth(sat((t-a.contact)/(a.recoverEnd-a.contact))):0;
      const attack=swing*(1-recovery),move=a?.move,side=a?.side??-1;
      const slam=move==='quake'||move==='rupture'||move==='leap',cross=move==='wing'||move==='surge'||move==='sweep';
      const reaction=response(b.armored?null:f.hit,t),recoil=Math.abs(reaction.torso);
      if(f.armor)f.armor.value=b.armored?(this.reduced?.54:.91+.13*Math.sin(clock*12)):0;
      const wobble=Math.sin(clock*2.2+b.id);
      const base=vec(b.position.x,(b.job?.y??0)*working,b.position.z);
      const arrival=this.arrivalBlend(g);
      if(arrival){
        const p=spawnPosition(b.id,true);
        base.lerp(vec(p.x,0,p.z),arrival);
      }
      if(!this.reduced){
        if(move==='leap')base.y+=2.8*ease(t,a.start,a.swing)*(1-ease(swing,.16,.95));
        else if(slam)base.y+=(move==='rupture'?1.15:.62)*Math.sin(Math.PI*swing);
        if(cross)base.y+=.58*attack+.24*prep;
      }
      root.position.copy(base);
      const aim=a?.miss??this.hero.root.position;
      const toward=Math.atan2(aim.x-root.position.x,aim.z-root.position.z);
      const skid=Math.hypot(b.kickX,b.kickZ);
      // Lead a flanking run with the hips, not a full-speed sideways shuffle.
      // The chest and optics keep tracking the target until the feet square up.
      let lead=0;
      if(!b.job&&!w&&f.gait&&skid<1&&ms>0){
        const last=f.gait.previous;
        const crossSpeed=((base.x-last.x)*Math.cos(toward)-(base.z-last.z)*Math.sin(toward))*1000/ms;
        lead=.91*Math.tanh(crossSpeed*.49)*(1-prep)*(1-attack);
      }
      f.lead=this.snap?0:lerp(f.lead??0,lead,1-Math.exp(-ms*.009));
      const yaw=b.job?toward+angleDelta(b.job.yaw,toward)*working:toward+f.lead;
      if(!w)root.rotation.y+=angleDelta(yaw,root.rotation.y)*(this.snap?1:1-Math.exp(-ms*.023));
      root.rotation.x=-.042*recoil+attack*.2+(move==='leap'?.32*attack:0);
      root.rotation.z=(cross?.24:move==='thrust'?.11:0)*side*(prep-attack);
      stride(f,ms,this.snap||!!w||skid>3||base.y>.05);
      if(!this.reduced&&skid>4&&t-(f.skidAt??-Infinity)>60&&b.hp){
        f.skidAt=t;
        for(const l of f.limbs)this.particles.burst(local(l.ankle).setY(.14),t,0xffc078,3,.56);
      }
      const guarding=b.parry||this.clash?.bot===b&&t-this.clash.t<150;
      const guard=guarding?local(this.hero.limbs[0].wrist,0,0,-.12):local(this.hero.body,0,0,-.13);
      if(a?.miss)guard.set(aim.x,1.75,aim.z);
      if(slam&&!guarding)guard.y=.18;
      const stun=b.stunnedUntil>t?ease(t,0,225)*ease(b.stunnedUntil-t,0,460):0;
      poseEnemy(f,{clock,prep,attack,wobble,recoil,guard,move,side,job:b.job,working,...reaction,stun});
      this.land(f,g,!!b.hp&&g.mode==='battle');
      if(b.job&&working)this.workPose(f,b.job,working,wobble);
      if(plunge)pinRegent(f,t-g.since,b.job,toward);
      if(w)wreckPose(f,g.fxTime,this.pyro,this.reduced,this.red);
      if(isThreat(b,t)){
        this.red.position.copy(local(body,0,.26,1));this.red.intensity=3+(1+Math.sin(clock*14))*2;
      }
    }
  }

  workPose(f,job,alpha,wobble){
    f.head.rotation.y+=wobble*.42*alpha;
    if(job.task==='patrol')return;
    f.head.rotation.x+=.32*alpha;
    if(job.task==='haul')return;
    f.body.rotation.x+=.12*alpha;
    for(const [i,l] of f.limbs.entries()){
      const s=i*2-1;
      if(job.task==='survey'&&i===0){
        l.arm.rotation.x+=(1.06+wobble*.27)*alpha;
        l.arm.rotation.y+=wobble*.31*alpha;
      }else if(job.task==='siphon'){
        l.arm.rotation.z+=s*(.91+wobble*.12)*alpha;
        l.elbow.rotation.x-=.76*alpha;
      }
    }
  }

  // Reveal the destination crew as the platform comes into view. These
  // rigs have no combat state or word tags until the pilot lands.
  receivingCrew(q,clock){
    for(const id of this.station?[0,1,2]:[3]){
      const f=this.foes[id],{root}=f;
      const job=duty(id,0);
      root.visible=true;
      root.position.set(job.x,job.y??0,job.z+q.offset-PORT);
      root.rotation.set(0,job.yaw,0);
      f.gait=null;
      poseEnemy(f,{clock,prep:0,attack:0,recoil:0,wobble:Math.sin(clock*2.2+id),job});
      this.workPose(f,job,1,0);
    }
  }

  // Move the track under the bogies instead of letting the subjects outrun
  // the light frustum. Only one stage is visible, even during the crossing.
  stageFrame(rail,clock,phaseAge){
    const index=rail?.arrival?1-this.station:this.station;
    const stage=this.stages[index];
    if(index!==this.stageIndex){
      this.stages[this.stageIndex].base.visible=false;
      this.stageIndex=index;stage.base.visible=true;
      this.pipeline.reset();
    }
    const tunnel=rail?.tunnel??0;
    stage.base.position.z=rail?.arrival?rail.offset-PORT:rail?.offset??0;
    const cue=signalCue(rail,phaseAge,this.reduced);
    stage.update(clock,cue,this.reduced);
    this.rim.color.setHex(stage.sky);
    if(cue.alarm>0)this.rim.color.lerp(new T.Color(0xff2008),.77*cue.alarm);
    if(rail){
      const a=this.stages[this.station],b=this.stages[1-this.station];
      const cross=ease(rail.distance,17,31);
      this.scene.background.setHex(a.haze).lerp(new T.Color(b.haze),cross);
      this.scene.fog.color.copy(this.scene.background);
      this.rim.color.setHex(a.sky).lerp(new T.Color(b.sky),cross);
    }
    this.sun.intensity=4.35-tunnel*3.15;
    this.rim.intensity=this.rimBase+1.15*cue.alarm+tunnel*(.65+.6*Math.cos((rail?.distance??0)*Math.PI/1.2));
    this.scene.environmentIntensity=.62-.3*tunnel;
  }

  board(q,clock,ms,idle,expedition){
    const r=this.hero,{root}=r,cart=this.cart;
    const {board,ride,approach,hop,exit,height,jump,seated,stow,fold,landing,speed}=q;
    const from=this.boarding??{start:root.position.clone(),yaw:root.rotation.y,age:Infinity};
    const age=from.age+board*RAIL.board,flourish=1-ease(age,0,320);
    // Step up on the side the player approached, never through the tub.
    const side=from.start.x,along=from.start.z-cartStop.z;
    const scale=1/Math.max(1,Math.abs(side)/1.89,Math.abs(along)/2.23);
    const step=vec(side*scale,0,cartStop.z+along*scale);
    const other=1-this.station;
    const endX=this.compact?-1.24:other?-2.42:-3.38;
    const bob=this.reduced?0:speed*.013*Math.sin(q.distance*5.24);
    cart.visible=true;
    cart.position.set(0,bob,q.z+8*ease(ride,.9,1));
    for(const w of cart.userData.wheels)w.rotation.x=(cart.position.z-cartStop.z-q.distance)/.23;
    root.position.copy(from.start).lerp(step,approach).lerp(vec(0,0,q.z+RAIL.seatZ),hop)
      .lerp(expedition?vec():vec(endX,0,startingDepth(other)),exit);
    root.position.y+=height+bob;
    const walkYaw=Math.atan2(side,along);
    const turn=from.yaw+angleDelta(walkYaw,from.yaw)*ease(board,.09,.31);
    const yaw=turn+angleDelta(0,turn)*ease(board,.42,.79);
    root.rotation.set(-.09*jump-.09*landing,yaw+.42*Math.sin(exit*Math.PI),.06*jump);
    stride(r,ms,this.snap||hop>0);
    posePilot(r,{idle,pulse:0,cut:0,anticipation:0,side:1,
      onCart:stow>.52,leap:hop-exit,seat:seated,stow,fold,flourish,landing,
      deploy:sheathing(age),
      glance:-.41*flourish+seated*(-.21+.28*Math.sin(clock*1.56))+.14*idle,
      lean:speed*.45+landing,recoil:0});
    if(q.arrival)this.receivingCrew(q,clock);
  }

  fight(g,beat,dt,ms,clock,idle){
    const r=this.hero,{root}=r,a=this.action;
    const {block,pulse,sidestep,dash,flight,side,bank,flourish,engage,age,slip}=beat;
    const descent=g.mode==='intro'&&g.expedition&&!this.reduced?1-ease(g.time/INTRO_MS,.24,.88):0;
    const lift=beat.altitude+pulse*(sidestep?.24:0);
    root.position.x=lerp(g.hero.x,this.homeX,this.arrivalBlend(g));
    root.position.z=g.hero.z;
    root.position.y=descent?descent*6.4:lerp(root.position.y,g.mode==='dead'?-.52:lift,dt);
    const roam=g.roam;
    if(roam.ride||roam.high||roam.opener&&g.mode==='alert')root.position.y=roam.height;
    const yaw=-g.hero.facing;
    const scan=g.mode==='idle'&&!this.opening&&!this.reduced?ease(clock%8,1.2,2.55)*(1-ease(clock%8,3.6,4.8)):0;
    // The pilot can turn through a cut without taking the spectator along.
    const facing=Math.sin(g.hero.facing+this.director.angle);
    if(Math.abs(facing)>.15)this.lead+= (Math.sign(facing)-this.lead)*dt;
    const lead=this.lead;
    const targetYaw=yaw-lead*(.24*engage+.25*flight)-1.55*scan;
    const turn=angleDelta((this.clearView?.angle??this.director.angle)+Math.PI,targetYaw)*flourish;
    root.rotation.y+=angleDelta(targetYaw+turn,root.rotation.y)*(this.snap?1:1-Math.exp(-ms*(g.inFlight?.025:.014)));
    const hurtAge=this.hurt?g.time-this.hurt.t:1e6,recoil=Math.sin(Math.PI*sat(hurtAge/320));
    root.rotation.x=g.mode==='dead'?-.6:recoil*.18-.13*flight-.44*beat.dive*pulse-.17*beat.chase*beat.cut;
    root.rotation.z=(sidestep?-pulse*side*.23:0)+bank*flight*.21+.31*beat.chase*beat.swing-.54*side*slip;
    const resetStride=this.snap||beat.plunge||flight>.08||descent>0||!!roam.ride||g.mode==='dead'||Math.hypot(g.hero.kickX,g.hero.kickZ)>3;
    stride(r,ms,resetStride,g.walking);
    const glance=-.78*scan-lead*engage*(.54+.26*flight+.27*beat.cut)*(1-flourish)+.47*side*slip+
      (this.reduced?0:(.5+.5*Math.sin(clock*.87))*.36*Math.sin(clock*1.42))*(1-engage);
    const progress=deviceProgress(g.roam);
    const near=g.roam.near;
    const bearing=near?Math.atan2(near.x-g.hero.x,g.hero.z-near.z):0;
    const look=near&&!this.reduced?-.74*Math.sin(bearing-g.hero.facing):0;
    this.inspect=lerp(this.inspect,look,dt);
    // The pilot looks over before reaching, turns the wrist to aim, then
    // relaxes the hand ahead of the elbow when releasing the link.
    const instrument=g.roam.operation?.node.id;
    const cycle=Math.sin(Math.PI*progress);
    const tune=instrument==='scan'?Math.sin(progress*2*Math.PI):instrument==='lift'?1-2*progress:.78;
    this.tune=lerp(this.tune,this.reduced?0:cycle*tune,dt);
    const reaching=ease(progress,.05,.23)*(1-ease(progress,.91,1));
    this.link=lerp(this.link,reaching,dt);
    const plant=this.land(r,g,g.mode==='battle'||g.mode==='intro'||beat.plunge);
    // Unsheathe within the existing rally. Finish before the cable strike
    // takes over the wrist; exploration and both rides leave the hands free.
    const mode=g.mode==='paused'?g.resumeMode:g.mode;
    const deploy=mode==='cleared'?sheathing(g.time-roam.clearedAt):mode==='alert'?sat((g.time-g.since)/710):
      mode==='explore'||g.expedition&&(mode==='intro'||mode==='idle')?0:1;
    posePilot(r,{...beat,idle,glance:(glance+this.inspect)*(1-this.link),recoil,flight:Math.max(flight,descent),
      link:this.link,tune:this.tune,fold:beat.fold??.42*this.link,lean:.4*this.link,
      landing:beat.landing??(g.mode==='intro'?ease(g.time,1190,1310)*(1-ease(g.time,1310,1490)):.53*plant),
      guard:block&&age<a.duration?ease(beat.u,0,.2):beat.counter?1-ease(age,14,145):0,
      onCart:false,leap:0,deploy});
    if(roam.hang){
      const p=trolley(roam.cable);
      holdCable(r,vec(p.x+(roam.ride.down?.36:-.36),p.y+3.28,p.z),roam.hang);
    }
  }

  update(g,ms){
    if(g.mode==='paused'&&!this.snap)return;
    const t=g.time;
    const mode=g.mode==='paused'?g.resumeMode:g.mode;
    const cleared=mode==='cleared';
    const onFoot=cleared||mode==='explore'||mode==='alert'||(mode==='idle'||mode==='intro')&&g.expedition;
    const rally=mode==='alert'?ease(t-g.since,0,ALERT_MS):0;
    const working=onFoot&&!cleared?1-ease(rally,0,.45):0;
    this.elapsed+=g.mode==='paused'?0:ms*(g.cinematic?.3:1);
    const clock=this.elapsed*.001,dt=this.snap?1:1-Math.exp(-ms*.012);
    const a=this.action,roam=g.roam;
    const entry=mode==='alert'&&roam.opener;
    const plunge=entry==='dive',elapsed=t-g.since;
    const beat=actionBeat(a,this.phrase,t,g.cinematic);
    if(plunge){
      beat.plunge=true;
      plungeBeat(beat,elapsed);
    }else if(entry||roam.hang){
      beat.altitude=0;
      beat.flight=entry?ease(roam.approach,0,.22)*(1-ease(roam.approach,.72,1)):.51*roam.hang;
      beat.drive=entry?.92*beat.flight:.14*roam.hang;
      beat.bank=roam.ride?.down?-1:1;
    }
    if(!g.cinematic&&t-this.saluteAt<320){
      beat.release=1-ease(t-this.saluteAt,0,g.lock?165:320);
      beat.flourish=beat.release;
    }
    const {age,u,block}=beat;
    const rail=['return','won','depart'].includes(g.mode)?railBeat(g.mode,t-g.since):null;
    const idle=this.reduced?0:Math.sin(clock*2.96);
    const {root,body,wings,tip,limbs}=this.hero;
    this.stageFrame(rail,clock,t-this.phaseAt);
    if(!rail){
      this.cart.visible=cleared;
      if(cleared){
        this.cart.position.set(cartStop.x,0,cartStop.z);
        for(const w of this.cart.userData.wheels)w.rotation.x=0;
      }
      this.fight(g,beat,dt,ms,clock,idle);
    }
    this.placeFoes(g,clock,ms,working,plunge);
    if(plunge){
      plungePose(this.hero,this.foes[3],elapsed);
    }else if(mode==='battle'&&a?.bot&&!block&&!beat.evade&&age<a.duration+100){
      const contact=g.cinematic?.bot===a.bot ? .56 : (a.hitAt-a.t)/a.duration;
      const landed=this.contacts.some(e=>e.type==='hit'&&e.bot===a.bot);
      const normal=this.foes[a.bot.id].body.getWorldDirection(vec()).negate();
      this.grip=guideStrike(this.hero,this.contact(a.bot),normal,beat,landed?0:u-contact,ms,this.grip);
    }else this.grip=null;
    const edge=local(this.hero.edge),point=local(tip);
    for(const e of this.contacts){
      if(e.type==='openerImpact'){
        this.particles.burst(this.contact(e.bot,!!e.damage),e.t,e.damage?0xffcf82:0x75ebff,this.reduced?7:51,1.62,.86);
        continue;
      }
      if(e.type==='parry'){
        this.particles.burst(local(limbs[0].wrist,0,0,-.12),e.t,0xe4faff,this.reduced?8:43,1.17,.7);
        continue;
      }
      const at=this.contact(e.bot),critical=e.finish&&e.perfect;
      const direction=this.trail.tangent(at,edge,point,a);
      this.particles.burst(at,e.t,e.armored?0xffa929:critical?0xffe3ac:0xffb76d,
        this.reduced?3:critical?49:8,critical?1.49:1.07,critical&&e.bot.hp?.74:.39,direction);
    }
    this.contacts.length=0;
    const port=this.stages[this.stageIndex].port;
    // Freight and hoists keep their place across both origin changes:
    // clicking the title, and rebasing the incoming port after arrival.
    if(g.mode!=='paused'&&!this.reduced)this.portClock+=ms*.001;
    this.terminal=port.update(rail?.arrival?null:g.roam,this.portClock,this.reduced);
    port.duties(working?g:null,this.foes,working);
    const mark=g.cinematic?.bot??(block&&u<1?a.danger:this.focus);
    // A mid-word riposte can face someone other than the word's owner.
    // Keep the same shoulder while waiting for the next syllable.
    const engaged=g.lock===mark||(beat.counter||beat.evade)&&!beat.finish;
    const active=!!(mark&&!rail&&g.mode!=='dead'&&(engaged||age<950||g.cinematic));
    const enemy=active?this.foes[mark.id].root.position:null;
    if(rail)this.board(rail,clock,ms,idle,g.expedition);
    const walk=onFoot?1-rally:0;
    const track=rail?1-ease(rail.ride,0,.25):walk;
    trackSun(this.sun,root.position.x*track,root.position.z*track,roam.height*walk);
    const launching=this.opening&&(g.mode==='idle'||g.mode==='intro');
    this.director.update({root,enemy,foes:this.foes,active,station:this.station,compact:this.compact,reduced:this.reduced,
      snap:this.snap||launching||onFoot||mode==='return',ms,t,beat,rail,kick:this.kick,arena:g.mode==='battle',
      lastKill:!!g.cinematic&&!g.bots.some(b=>b.hp),
      approachX:this.approachX,returnAngle:this.boarding?.view.angle,clock});
    if(plunge)diveCamera(this.camera,roam,this.hero,this.foes[3],elapsed,this.reduced);
    else if(walk)roamCamera(this.camera,root.position,g.roam,walk,ms,this.snap);
    if(cleared)handoffCamera(this.camera,root.position,this.clearView,ease(t-roam.clearedAt,85,960));
    if(mode==='return')handoffCamera(this.camera,root.position,this.boarding?.view,ease(elapsed,0,660));
    if(g.expedition&&rail?.arrival){
      roamCamera(this.camera,vec(),{yaw:0,pitch:0,obstacles:[]},ease(rail.ride,.72,.99),ms,true);
    }
    if(this.opening){
      const openAir=launching||onFoot||rail?.arrival||mode==='return'||mode==='won';
      this.opening.root.visible=!!openAir;
      if(openAir){
        const portZ=rail?.arrival?rail.offset:PORT;
        this.opening.update(this.camera,ms,launching?t:INTRO_MS,this.scene.background,this.reduced,portZ,!launching);
        const altitude=launching?1-ease(t/INTRO_MS,.12,.8):0;
        this.scene.fog.color.copy(this.scene.background).lerp(skyFog,Math.max(altitude,this.stageIndex?0:.56));
        this.scene.fog.density=.015+.003*altitude;
        this.sun.color.copy(daylight).lerp(sunset,altitude);
      }
      const panel=this.pipeline.grade.panel;
      if(panel){
        panel.visible=g.mode==='idle';
        if(panel.visible)panel.update(ms,this.reduced);
      }
    }
    const onDeck=roam.high&&!roam.ride&&!entry;
    this.grounding.update(this.hero,this.foes,this.cart,rail?.seated>.1,onDeck?platform.y:0);
    this.shield.visible=!!((block&&u<1)||(this.clash&&t-this.clash.t<150));
    if(this.shield.visible){
      this.shield.position.copy(local(limbs[0].wrist,0,0,-.12));
      this.shield.quaternion.copy(this.camera.quaternion);this.shield.rotation.z+=.524;
      this.shield.scale.setScalar(.63+beat.pulse*.22);
    }
    this.pyro.update(g.fxTime,this.reduced,this.snap);
    this.skills.update(g,this.foes,this.hero,this.camera,this.reduced,this.terminal);
    const power=this.reduced?.18:plunge||beat.finish&&a?.perfect?.93:.42;
    const tracing=plunge?elapsed>DIVE.pull&&elapsed<DIVE.kick+105:mode==='battle'&&!block&&!beat.evade&&u>.26&&u<.79;
    this.trail.update(t,edge,point,tracing,a,power);
    const drive=g.mode==='intro'&&g.expedition&&!this.reduced?.6*(1-ease(t,1000,1270)):!rail&&(g.mode==='battle'||entry||roam.ride)?beat.drive:0;
    this.jets.update(ms,clock,drive*(this.reduced?.32:1));
    if(mode==='battle'&&drive>.27&&t-this.lastExhaust>32&&!this.reduced){
      this.lastExhaust=t;
      for(const wing of wings)this.particles.burst(local(wing,0,-.18,.18),t,0x69e6ff,2,.3);
    }
    this.particles.update(t,this.camera);
    this.heroLight.position.copy(local(body,0,.1,.5));
    this.heroLight.intensity=.76+drive*4+this.link*1.6;
    this.pipeline.motion.active=!this.reduced&&g.mode!=='paused';
    if(this.opening&&g.mode==='idle'&&!this.opening.primed){
      // A zero-length wake pays for the descent shader before the click.
      this.jets.mesh.visible=true;
      try{this.pipeline.primeOpening(ms);}
      finally{this.jets.mesh.visible=false;}
      this.opening.primed=true;
    }else this.pipeline.render(ms);
    this.snap=false;
  }
}
