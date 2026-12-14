import * as T from 'three';
import {mine} from './mine.js';
import {player,foe,cart} from './models.js';
import {glow} from './geometry.js';
import {isThreat} from './combat.js';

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

class Impact {
  constructor(scene){
    this.root=new T.Group();
    scene.add(this.root);
    this.flash=glow(this.root,0xbaffff,0,0,.18,2.4);
    this.rays=Array.from({length:18},(_,i)=>({
      dir:vec(Math.sin(i*2.4),Math.cos(i*2.4),Math.sin(i*14)).normalize(),
      draw:beam(this.root,i%2?0xffffff:0xffd68f,.022)
    }));
    this.ring=new T.Mesh(new T.RingGeometry(.975,1,40),new T.MeshBasicMaterial({
        color:0x79fbff,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide
    }));
    this.root.add(this.ring);
    this.root.visible=false;
  }
  show(pos,t,color,big){
    this.root.position.copy(pos);this.t=t;this.big=big;
    this.ring.material.color.set(color);
    this.flash.material.color.set(color);
  }
  update(t){
    const u=sat((t-this.t)/(this.big?500:265));
    this.root.visible=u<1;
    if(!this.root.visible)return;
    const d=(this.big?2.1:1)*(1-(1-u)**3);
    this.flash.material.opacity=1.5*(1-u);
    this.flash.scale.setScalar((this.big?5:2.5)*(1-u));
    this.ring.scale.setScalar(d*.706);
    this.ring.material.opacity=(1-u)*.9;
    this.rays.forEach(({dir,draw},i)=>{
      const end=dir.clone().multiplyScalar(d*(.41+i%5*.179));
      draw(end.clone().multiplyScalar(.6+.37*u),end,(1-u)*1.35);
    });
  }
}

export class World {
  constructor(canvas){
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    this.scene=new T.Scene();
    this.camera=new T.PerspectiveCamera(39,1,.12,58);
    this.stages=[mine(this.scene,false),mine(this.scene,true)];
    this.hero=player(this.scene);
    this.foes=[0,1,2,3].map(id=>foe(this.scene,id));
    this.cart=cart(this.scene);
    this.impact=new Impact(this.scene);
    this.swordRay=beam(this.scene,0x65ebff,.068);
    this.incoming=beam(this.scene,0xff5e25,.092);
    this.shield=new T.Group();this.scene.add(this.shield);
    for(let i=0;i<3;i++){
      const mesh=new T.Mesh(i===2?new T.CircleGeometry(.98,6):new T.RingGeometry(.93-i*.19,.98-i*.19,6),
        new T.MeshBasicMaterial({color:0x43efff,transparent:true,blending:T.AdditiveBlending,
        side:T.DoubleSide,opacity:i===2?.19:.75,depthWrite:false}));
      this.shield.add(mesh);
    }
    this.scene.add(new T.HemisphereLight(0xe6f3ff,0x887089,1.42));
    this.rim=new T.DirectionalLight(0x8bdbff,2.85);
    this.rim.position.set(-3,6,-8);
    const sun=new T.DirectionalLight(0xfff5dd,2.18);
    sun.position.set(5,9,6);
    const fill=new T.DirectionalLight(0xb5d4ff,.89);
    fill.position.set(-6,1,5);
    this.scene.add(this.rim,sun,fill);
    this.red=new T.PointLight(0xff4018,0,7);
    this.scene.add(this.red);
    this.eye=vec();
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.reset(0);
    this.resize();
  }

  reset(station){
    this.station=station;
    this.stages.forEach((s,i)=>{s.base.visible=i===station;});
    const stage=this.stages[station];
    this.scene.background=new T.Color(stage.haze);
    this.scene.fog=new T.FogExp2(stage.haze,.039);
    this.rim.color.set(stage.sky);
    this.action=null;
    this.hurt=null;
    this.focus=null;
    this.cart.visible=false;
    this.impact.t=undefined;
    this.impact.root.visible=false;
    this.foes.forEach(f=>{f.root.visible=false;f.hit=-1000;f.fall=-1000;});
    this.hero.root.position.set(-2.15,0,3.45);
    this.hero.root.rotation.set(0,0,0);
    this.eye.set(0,3.1,10.9);
    this.elapsed=0;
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
    if(game.slot?.danger)return this.screen(local(this.hero.arms[1],.04,-.67,.07));
    if(game.slot?.action==='展翼')return this.screen(local(this.hero.wings[1],.56,-.22,.15));
    return this.screen(this.contact(game.lock));
  }
  event(e,game){
    if(e.type==='reset'){this.reset(game.station);return;}
    if(e.type==='damage'){
      this.hurt=e;
      this.impact.show(local(this.hero.body,0,0,.15),e.t,0xff6824,true);
    }
    if(e.type==='action'){
      this.action=e;this.focus=e.bot;
      const foe=this.foes[e.bot.id];
      if(e.damage){
        foe.hit=e.t;
        if(!e.bot.hp)foe.fall=e.t;
        this.impact.show(this.contact(e.bot),e.t,e.finish&&e.perfect?0xffbd31:0x64ffff,e.finish);
      }else if(e.danger)this.impact.show(local(this.hero.arms[1],0,-.54,0),e.t,0x58feff,false);
    }
  }

  placeFoes(g,clock,dt){
    // Open a lane to the chosen opponent; keep unselected names separated.
    const lane=g.lock?.id??(this.action&&g.time-this.action.t<395?this.focus?.id:null);
    const xs=this.compact?[-3.07,.1,3.04,1.29]:
      lane===2?[-2.82,-.15,3.56,2.08]:lane===1?[-2.37,1.47,4.71,2.08]:
      lane===0?[-.57,2.08,4.78,2.08]:[-.96,1.98,4.66,2.08];
    const zs=this.compact?[-1.83,-4.42,-1.87,-3.94]:
      lane===2?[-1.96,-4.45,.29,-2.12]:lane===1?[-2.1,.12,-2.12,-2.12]:
      lane===0?[.51,-3.25,-1.44,-2.12]:[-.89,-3.59,-.82,lane===3?-1.32:-2.12];
    this.red.intensity=0;
    for(const b of g.bots){
      const f=this.foes[b.id],{root,body,arms,crown}=f;
      const fall=!b.hp?sat((g.time-f.fall)/298):0;
      root.visible=b.hp>0||fall<1;
      if(!root.visible)continue;
      const attack=this.hurt?.bot===b?Math.sin(Math.PI*sat((g.time-this.hurt.t)/420)):0;
      const wobble=Math.sin(clock*2.7+b.id);
      const recoil=Math.sin(Math.PI*sat((g.time-f.hit)/277));
      const threat=isThreat(b,g.time);
      const prep=threat?Math.min(1,(b.pattern.warning-b.due+g.time)/330):0;
      f.baseX=lerp(f.baseX??xs[b.id],xs[b.id],dt);
      f.baseZ=lerp(f.baseZ??zs[b.id],zs[b.id],dt);
      root.position.set(f.baseX-.29*attack,-2.93*fall*fall,f.baseZ+attack*.89-.32*recoil);
      root.rotation.y=Math.atan2(this.hero.root.position.x-root.position.x,this.hero.root.position.z-root.position.z)*.705;
      root.rotation.x=-.16*recoil-fall*.897+.21*attack;
      body.position.y=1.71+.037*wobble-.081*prep;
      body.rotation.y=.06*wobble+.44*prep-.65*attack;
      arms[0].rotation.x=-.081*wobble-prep*.49-attack*1.22;
      arms[1].rotation.x=.17*wobble-prep*1.52-attack*.98;
      arms[0].rotation.z=-.136-.32*prep;
      arms[1].rotation.z=.136+.39*prep;
      crown.rotation.z=.069*Math.sin(clock*1.87)+.23*prep+attack*.44;
      if(threat){
        this.red.position.copy(local(body,0,.26,1.24));
        this.red.intensity=4+(1+Math.sin(clock*15))*3;
      }
    }
  }

  update(g,ms){
    if(g.mode==='paused'&&!this.snap)return;
    const moving=g.mode==='battle'||g.mode==='idle';
    this.elapsed+=ms;
    const t=g.time,clock=this.elapsed*.001;
    const dt=this.snap?1:1-Math.exp(-ms*.009);
    const a=this.action,age=a?t-a.t:1e6;
    const block=a?.danger;
    const onCart=['return','won','depart'].includes(g.mode);
    const leap=g.mode==='return'?smooth(sat((t-g.since)/1000)):onCart?1:0;
    const depart=g.mode==='depart'?sat((t-g.since)/1850):0;
    const drive=depart*depart*19;
    const strike=a?.damage>0;
    const u=sat(age/(a?.finish?455:284));
    const pulse=Math.sin(Math.PI*u);
    const hurtTime=this.hurt?t-this.hurt.t:1e6;
    const recoil=Math.sin(Math.PI*sat(hurtTime/360));
    const idle=this.reduced?0:Math.sin(clock*2.96);
    const {root,body,head,wings,arms,legs,blade,tip}=this.hero;
    this.stages[this.station].update(clock);
    this.placeFoes(g,clock,dt);

    // A short advance per command keeps the three targets inside the follow camera.
    const mark=g.lock??this.focus;
    const active=mark&&!onCart&&(g.lock||age<640);
    const enemy=active?this.foes[mark.id].root.position:null;
    const home=this.compact?-1.24:-2.42;
    const lunge=pulse*(block?-.115:strike?.55:.42);
    const aimX=enemy?enemy.x-1.87:home;
    const x=moving&&enemy?lerp(home,aimX,this.compact?.32:.68)+lunge*.67:home;
    const z=moving&&enemy?Math.max(enemy.z+1.83,2.68-lunge):3.45;
    const to=vec(x,0,z);
    if(g.mode==='return'){
      if(!this.returnOrigin)this.returnOrigin=root.position.clone();
      to.lerpVectors(this.returnOrigin,vec(0,.38,2.18),leap);
      to.y+=Math.sin(leap*Math.PI)*1.28;
    }else{
      this.returnOrigin=null;
      if(onCart)to.set(0,.38,2.18-drive);
    }
    root.position.lerp(to,onCart?1:dt);
    const yaw=enemy?-Math.atan2(enemy.x-root.position.x,root.position.z-enemy.z)*.76:0;
    root.rotation.y=lerp(root.rotation.y,yaw,dt);
    root.rotation.x=g.mode==='dead'?-.58:recoil*.19;
    root.position.y+=g.mode==='dead'?(-.52-root.position.y)*dt:0;
    body.position.y=2.02+idle*.019+pulse*(a?.action==='展翼'?.174:.052);
    const swing=(a?.index%2?1:-1);
    body.rotation.y=strike?swing*pulse*.42:0;
    body.rotation.x=pulse*(block?.14:-.16);
    head.rotation.y=yaw*.25;
    arms[0].rotation.set(.12+idle*.048+pulse*(block?1.28:-.48),0,-.109-pulse*.28);
    arms[1].rotation.set(.12+pulse*(block?1.25:strike?.98:.51),.026,.218+pulse*.409);
    blade.rotation.order='YXZ';
    blade.rotation.z=-1.43+(strike?Math.sin(u*TAU)*swing*1.07:0)+idle*.034;
    blade.rotation.y=.226+pulse*.66;
    blade.visible=!onCart;
    for(let i=0;i<2;i++){
      const s=i*2-1;
      wings[i].rotation.z=s*(idle*.026+leap*-.17+pulse*(a?.action==='展翼'?.429:.129));
      wings[i].rotation.y=s*(.035+.09*pulse);
      legs[i].rotation.x=s*(.092+pulse*.40+Math.sin(Math.PI*leap)*.62);
      legs[i].rotation.z=s*(.025+pulse*.051);
    }
    this.cart.visible=onCart;
    this.cart.position.set(0,-.02,2.18-drive);
    const cameraX=this.compact?0:(root.position.x-home)*.376;
    const cameraTarget=vec(onCart?cameraX*(1-leap):cameraX,this.compact?4.78:active?3.86:3.1,10.9-drive);
    if(!this.compact&&active)cameraTarget.z-=.59;
    this.eye.lerp(cameraTarget,onCart?1:dt*.69);
    this.camera.position.copy(this.eye);
    if(!this.reduced){
      this.camera.position.x+=recoil*.075*Math.sin(clock*97);
      this.camera.position.z-=pulse*(a?.finish?.155:.048);
    }
    this.camera.lookAt(this.eye.x*.42,this.compact?1.94:this.station?1.7:1.34,-1.33-drive);
    this.camera.updateMatrixWorld();
    this.shield.visible=!!block&&u<1;
    if(this.shield.visible){
      this.shield.position.copy(local(arms[1],0,-.56,.016));
      this.shield.quaternion.copy(this.camera.quaternion);
      this.shield.rotation.z+=.524;
      this.shield.scale.setScalar(.58+pulse*.72);
    }
    this.incoming(vec(),vec(),0);
    this.swordRay(vec(),vec(),0);
    if(hurtTime<310)this.incoming(this.contact(this.hurt.bot),local(body),1-hurtTime/310);
    if(block&&age<240)this.incoming(this.contact(block),this.shield.position,1-age/240);
    if(strike&&age<247)this.swordRay(local(tip),this.contact(a.bot),1-age/247);
    this.impact.update(t);
    this.renderer.render(this.scene,this.camera);
    this.snap=false;
  }
}
