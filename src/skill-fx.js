import * as T from 'three';
import {deviceProgress,dropSite} from './exploration.js';
import {DIVE,summit} from './forge-route.js';
import {ease} from './motion.js';

const sat=x=>Math.max(0,Math.min(1,x));
const palette={thrust:0xffa325,pulse:0xff376f,quake:0xff7714,rift:0xff4e0a,
  sweep:0xffad35,ray:0xff4f08,leap:0xff6308,wing:0xff5842,surge:0xff2252,rupture:0xff2908};

// One shared shader, no offscreen targets. Local-space arcs follow the
// strike plane, beams face the camera and pressure waves stay on the deck.
const vertexShader=`
  varying vec2 v;
  uniform int kind;
  uniform float sweep;
  void main(){
    v=uv;
    vec3 p=position;
    if(kind==2){
      float a=position.x*1.94+sweep;
      p=vec3(sin(a),0.,cos(a))*(.64+.45*v.y);
    }else if(kind==7){
      float a=position.x*6.2831853;
      p=vec3(sin(a),position.y,cos(a));
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
const fragmentShader=`
  varying vec2 v;
  uniform int kind;
  uniform vec3 tint;
  uniform float gain,progress;
  float filament(float d,float width){
    return exp(-abs(d)/width);
  }
  void main(){
    vec2 p=v*2.-1.;
    float r=length(p),core,glow;
    if(kind==7){
      // Project the shield from the feet up, leaving a fading honeycomb.
      vec2 cell=v*vec2(18.,7.);
      vec2 pitch=vec2(1.,1.73205);
      vec2 a=mod(cell,pitch)-pitch*.5,b=mod(cell-pitch*.5,pitch)-pitch*.5;
      vec2 q=abs(dot(a,a)<dot(b,b)?a:b);
      float edge=.5-max(q.x,dot(q,vec2(.5,.866025)));
      float front=progress*1.24-v.y;
      float envelope=smoothstep(-.012,.012,front)*smoothstep(0.,.1,v.y)*(1.-smoothstep(.88,1.,v.y));
      core=filament(front,.009)*.7+.26*filament(edge,.024)*envelope;
      glow=.32*filament(front,.11)+.055*envelope;
    }else if(kind==0){
      core=exp(-13.*r)+.12*filament(r-.38,.024);
      glow=exp(-4.6*r)+.45*filament(p.y,.021)*exp(-3.1*abs(p.x));
    }else if(kind==8){
      float front=progress*1.38-v.y;
      float track=abs(p.x+.055*sin(v.y*19.));
      float flow=smoothstep(-.04,.01,front)*(1.-smoothstep(.0,.7,front));
      core=flow*(filament(track,.018)+.5*filament(abs(track-.21),.023));
      glow=flow*(.58*filament(track,.29)+.45*filament(front,.16)*filament(track,.77));
    }else if(kind==4){
      float d=abs(p.x);
      core=(filament(d-.36,.035)+.68*filament(d-.78,.016))*v.y;
      glow=filament(d-.36,.21)*v.y*v.y;
    }else if(kind==6){
      // A narrow hot leading edge with a curved trailing filament.
      float d=p.y+.34*p.x*p.x-.25*(1.-progress);
      float weight=(1.-smoothstep(.4,1.,abs(p.x)))*smoothstep(-.2,.12,progress*1.6-v.x);
      core=weight*(filament(d,.025)+.28*filament(d-.11+.08*p.x,.016));
      glow=weight*(filament(d,.14)+.12*filament(d-.2,.3));
    }else if(kind==5){
      // Broken, branching plasma between the release hand and the strike.
      float seed=floor(progress*9.);
      float span=sin(v.y*3.14159);
      float kink=abs(fract(5.*v.y+seed*.67)-.5);
      float path=p.x+span*(.36*sin(13.*v.y+seed)+.54*kink+.18*abs(fract(13.*v.y)-.5));
      core=filament(path,.033)+.58*filament(path+.46*span*sin(11.*v.y+seed),.018);
      glow=filament(path,.21);
    }else if(kind==1){
      float z=v.y-progress;
      core=filament(p.x,.056)*(.6+2.*filament(z,.15));
      glow=filament(p.x,.28)+.21*filament(abs(p.x)-.31,.022)*filament(z,.29);
    }else if(kind==2){
      float edge=abs(v.y-.78);
      float taper=sin(v.x*3.14159265);
      core=taper*taper*(filament(edge,.035)+.25*filament(v.y-.6-.1*v.x,.018));
      glow=taper*(filament(edge,.14)+.21*v.y*step(v.y,.78));
    }else{
      float a=atan(p.y,p.x);
      if(progress<0.){
        // Segmented warning converges before the expanding contact wave.
        float teeth=smoothstep(-.5,.2,sin(a*12.));
        core=teeth*filament(r-.58,.014);
        glow=.29*filament(r-.58,.078)+.6*filament(r-(.33-progress*.58),.018);
      }else{
        float front=.15+.78*(1.-pow(1.-progress,2.));
        float cracks=sin(a*8.+.46*sin(r*28.+sin(a*17.)));
        float fracture=filament(cracks,.092)*smoothstep(.08,.34,r)*step(r,front);
        core=filament(r-front,.016)+fracture+.42*filament(r-front*.78,.012);
        glow=filament(r-front,.09)+.25*step(r,front)*(1.-r);
      }
    }
    gl_FragColor=vec4((tint*glow*1.8+(vec3(1.)+tint*2.)*core)*gain,1.);
  }`;

function layer(parent,geometry){
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,
    uniforms:{kind:{value:0},tint:{value:new T.Color()},gain:{value:0},
      progress:{value:0},sweep:{value:0}},
    transparent:true,side:T.DoubleSide,forceSinglePass:true,
    blending:T.AdditiveBlending,depthWrite:false});
  const mesh=new T.Mesh(geometry,material);
  mesh.visible=false;mesh.frustumCulled=false;parent.add(mesh);
  return mesh;
}

const up=new T.Vector3(0,1,0);
export class SkillFX {
  constructor(scene){
    // At most two overlapping guards (charge + release); a single boss can
    // use a second blade plane. Reuse these same slots across both stations.
    const geometry=new T.PlaneGeometry(1,1,40,1);
    this.layers=Array.from({length:6},()=>layer(scene,geometry));
    this.axis=new T.Vector3();this.normal=new T.Vector3();this.width=new T.Vector3();
    this.basis=new T.Matrix4();
    this.floor=new T.Vector3();this.groundId=null;
    this.clear();
  }
  clear(){
    for(const m of this.layers)m.visible=false;
    this.used=0;
  }
  show(kind,gain,progress,sweep=0){
    const m=this.layers[this.used++],u=m.material.uniforms;
    u.kind.value=kind;u.tint.value.setHex(this.tint);u.gain.value=gain*this.strength;
    u.progress.value=progress;u.sweep.value=sweep;m.visible=true;
    return m;
  }
  streak(mesh,from,to,width,camera){
    mesh.position.lerpVectors(from,to,.5);
    this.axis.subVectors(to,from);
    mesh.scale.set(width,this.axis.length(),1);
    this.axis.normalize();
    this.normal.subVectors(camera.position,mesh.position);
    this.width.crossVectors(this.axis,this.normal).normalize();
    this.normal.crossVectors(this.width,this.axis);
    mesh.quaternion.setFromRotationMatrix(this.basis.makeBasis(this.width,this.axis,this.normal));
  }
  // Terminals borrow the idle combat layers. Nothing is drawn or allocated
  // for a terminal outside its operation window.
  operate(game,foes,hero,camera,hub,reduced){
    const r=game.roam,id=r.operation.node.id,u=deviceProgress(r);
    const connected=ease(u,.12,.25)*(1-ease(u,.89,1));
    const sweep=ease(u,.22,.92);
    this.tint=id==='lift'?0xffb143:id==='scan'?0x71eac6:0x41cdff;
    const hand=hero.limbs[0].wrist.localToWorld(new T.Vector3(0,-.12,-.03));
    const flare=this.show(0,connected*.95,u);
    flare.position.copy(hand);flare.quaternion.copy(camera.quaternion);flare.scale.setScalar(1.65);
    this.streak(this.show(1,.65*connected,(u*3)%1),hub,hand,.32,camera);
    const halo=this.show(3,.18*connected,-.65+.44*sweep);
    halo.position.copy(hub);halo.quaternion.copy(camera.quaternion);halo.scale.setScalar(3.1);
    if(id==='cell'){
      const shield=this.show(7,.78*connected*ease(u,.41,.57),reduced?1:ease(u,.44,.94));
      shield.position.copy(hero.root.position);shield.position.y+=1.7;
      shield.scale.set(1.66,3.7,1.66);
      const dx=hero.root.position.x-hub.x,dz=hero.root.position.z-hub.z;
      const transfer=this.show(8,1.08*connected,reduced?.67:ease(u,.16,.78));
      transfer.position.set(hub.x+dx*.5,.09,hub.z+dz*.5);
      transfer.scale.set(1.68,Math.hypot(dx,dz),1);
      transfer.rotation.set(-Math.PI/2,Math.atan2(-dx,-dz),0,'YXZ');
    }else if(id==='lift'){
      const pad=this.show(3,connected*.86,-1+.95*sweep);
      pad.position.set(dropSite.x,.095,dropSite.z);
      pad.rotation.set(-Math.PI/2,0,0);pad.scale.setScalar(6.8);
    }else if(id==='scan'){
      for(const b of game.bots){
        const target=foes[b.id].body.localToWorld(new T.Vector3(0,reduced?0:1.2-2.4*sweep,0));
        this.streak(this.show(1,.53*connected,sweep),hub,target,.64,camera);
      }
    }
  }
  approach(game,foe,hero,camera,hub){
    const {opener,approach:u}=game.roam;
    const target=foe.body.localToWorld((opener==='dive'?foe.core:foe.socket).clone());
    if(opener==='turret'&&hub){
      this.tint=0x56deff;
      const path=t=>hub.clone().lerp(target,t).addScaledVector(up,2.65*Math.sin(Math.PI*t));
      const center=path(u);
      const shell=this.show(0,1.48,u);
      shell.position.copy(center);shell.quaternion.copy(camera.quaternion);shell.scale.setScalar(3.55);
      this.streak(this.show(1,1.24,1),path(Math.max(0,u-.16)),center,1.08,camera);
      const ion=this.show(3,.96,u);
      ion.position.copy(center);ion.scale.setScalar(1.27);ion.quaternion.copy(camera.quaternion);
    }else if(opener==='dive'){
      this.tint=0xffbc65;
      const hand=hero.limbs[0].wrist.localToWorld(new T.Vector3(0,-.07,0));
      const anchor=summit[1],at=new T.Vector3(anchor.x,anchor.y+.13,anchor.z);
      const ms=u*DIVE.end;
      const tension=ease(ms,110,395)*(1-ease(ms,DIVE.hit-60,DIVE.hit+95));
      if(!tension)return;
      this.streak(this.show(1,.83*tension,u),at,hand,.39,camera);
      this.streak(this.show(1,.81*tension,1),hand,hand.clone().lerp(target,ease(ms,205,660)),.29,camera);
      const loop=this.show(2,.71*tension*ease(ms,550,680),u,4*u);
      loop.position.copy(target);loop.scale.setScalar(2.48-1.52*ease(ms,570,DIVE.hit));
    }
  }
  update(game,foes,hero,camera,reduced,hub){
    this.clear();
    this.strength=reduced?.42:1;
    if(game.mode==='alert'&&game.roam.opener)return this.approach(game,foes[3],hero,camera,hub);
    if(hub&&game.roam.operation)return this.operate(game,foes,hero,camera,hub,reduced);
    if(game.mode!=='battle')return;
    for(const bot of game.bots){
      if(bot.stunnedUntil>game.time&&bot.hp){
        const rig=foes[bot.id],core=rig.body.localToWorld(rig.socket.clone());
        this.tint=0x78caff;
        for(const l of rig.limbs){
          const side=l.shoulder.localToWorld(new T.Vector3(0,.18,-.36));
          this.streak(this.show(5,.56*ease(bot.stunnedUntil-game.time,0,460),reduced?.3:game.time*.0013),
            core,side,.67,camera);
        }
      }
      const a=bot.attack;
      if(!bot.hp||!a)continue;
      const {move,side,ground}=a,t=game.time;
      const prep=sat((t-a.start)/(a.swing-a.start));
      const swing=sat((t-a.swing)/(a.contact-a.swing));
      const tail=sat((t-a.contact)/(a.recoverEnd-a.contact));
      const f=foes[bot.id];
      const hand=f.limbs[side<0?0:1].wrist.localToWorld(new T.Vector3(0,-.24,-.06));
      if(move==='ray')f.body.localToWorld(hand.set(0,.09,.86));
      const target=bot.parry||a.blocked?hero.limbs[0].wrist.localToWorld(new T.Vector3(0,0,-.12)):
        hero.body.localToWorld(new T.Vector3(0,-.12,-.1));
      // From the moment an escape commits, the beam and the rig strike
      // empty space. The ground decal stays there throughout recovery.
      if(a.miss)target.set(a.miss.x,1.75,a.miss.z);
      this.tint=a.blocked?0x63efff:palette[move];
      const flare=this.show(0,(.08+prep*.92)*(1-tail),prep);
      flare.position.copy(hand);flare.quaternion.copy(camera.quaternion);
      flare.scale.setScalar((bot.boss?2.3:1.65)*(.48+.52*prep));
      if(ground){
        const ring=this.show(3,a.contacted?1.34*(1-tail):.12+.3*prep,a.contacted?tail:(swing+prep)*.5-1);
        if(!a.contacted||this.groundId!==a){
          const mark=a.impact??a.miss??hero.root.position;
          this.floor.set(mark.x,.095,mark.z);
          this.groundId=a;
        }
        ring.position.copy(this.floor);
        ring.rotation.set(-Math.PI/2,0,0);
        ring.scale.setScalar(move==='leap'?8.4:move==='rupture'?9:move==='rift'?7.4:6.4);
      }
      if(t<a.swing||move==='quake')continue;
      const power=Math.min(1,swing*4)*(1-tail);
      if(move==='ray'){
        // Twin filaments close on the beam. The ray stays on the old
        // target after a dodge and shuts off before the recovery ends.
        const strength=power*(1-sat((t-a.contact)/132));
        this.streak(this.show(1,1.86*strength,swing),hand,target,1.22,camera);
        this.streak(this.show(4,.83*strength,swing),hand,target,1.68,camera);
      }else if(move==='pulse'||move==='thrust'){
        if(t-a.contact>90)continue;
        const pulse=move==='pulse';
        if(pulse){
          target.x+=side*(1-swing)*1.95;
          target.y+=.7*(1-swing);
        }else{
          const start=new T.Vector3(a.origin.x,1.45,a.origin.z);
          if(!reduced)this.streak(this.show(4,power,swing),start,hand,1.58,camera);
          hand.lerp(start,.36);
          target.lerp(hand,(1-swing)*.7);
        }
        const beam=this.show(1,power*(pulse?1.42:1.12)*(1-sat((t-a.contact)/90)),swing);
        this.streak(beam,hand,target,pulse?.51:.86,camera);
      }else{
        if(move==='surge'){
          const bolt=this.show(5,power*(reduced?.32:1.45),swing+.32*tail);
          bolt.material.uniforms.tint.value.setHex(0x937aff);
          this.streak(bolt,hand,target,1.16,camera);
        }
        if(move==='wing'&&swing>.28){
          // Read the crossing even when one 3D sweep is seen edge-on.
          const edge=this.show(6,power*1.1,(swing-.28)/.72);
          edge.quaternion.copy(camera.quaternion);
          edge.position.copy(target).lerp(hand,.16);
          edge.translateZ(.47);
          edge.rotateZ(.71*side);
          edge.scale.set(3.94,1.15,1);
        }
        const center=f.body.localToWorld(new T.Vector3(0,-.46,0));
        this.axis.subVectors(target,center);
        const radius=this.axis.length()+.38;
        this.axis.normalize();
        this.width.crossVectors(up,this.axis).normalize();
        this.normal.crossVectors(this.axis,this.width);
        this.basis.makeBasis(this.width,this.normal,this.axis);
        const tilt=move==='sweep'?.09:move==='leap'||move==='rift'?1.46:move==='surge'?.28:.71;
        // Keep a fading imprint of the first blade on the second pass.
        const cross=move==='wing'&&a.strike===1;
        for(let i=0;i<(move==='rupture'||move==='leap'||cross?2:1);i++){
          const dir=i?-side:side;
          const echo=cross&&i===1;
          const arc=this.show(2,power*(echo?.73:1.35),swing,echo?-.09*dir:dir*(1.22*(1-swing)-.78*tail));
          arc.position.copy(center);arc.scale.setScalar(radius);
          arc.quaternion.setFromRotationMatrix(this.basis);
          arc.rotateZ(dir*tilt);
        }
      }
    }
  }
}
