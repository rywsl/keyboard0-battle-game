import {Vector3,MathUtils} from 'three';
import {angleDelta,cartStop,ease,sat} from './motion.js';
import {DIVE} from './forge-route.js';

const v=(...p)=>new Vector3(...p);
const mix=MathUtils.lerp;

// These are absolute rail-relative compositions, not rotations added to
// the previous swing. Heading stays on one shoulder; motion comes mainly
// from the dolly, pedestal and lateral track. Units are metres and degrees.
const radians=Math.PI/180;

// Cruise around the port in world space. All offsets vanish along with
// their derivatives before the control hand-off, whatever the launch time.
export function openingCamera(cam,u,clock,portZ=0,aperture=cam.aspect){
  const settle=ease(u,0,1),drop=ease(u,.06,.97),tilt=ease(u,0,.68);
  const skyPitch=.24,skyFov=mix(64,52,ease(aperture,.62,1.55));
  const p=cam.position;
  p.x=mix(-4+7*Math.sin(clock*.19),p.x,settle);
  p.y=mix(31+2.6*Math.sin(clock*.12),p.y,drop);
  p.z=mix(portZ+15+2*Math.cos(clock*.18),p.z,ease(u,0,.78));
  const pitch=mix(.145+.05*Math.sin(clock*.16),cam.rotation.x,tilt)
    -.9*ease(u,.03,.5)*(1-ease(u,.5,.99));
  cam.rotation.set(pitch,-.094*Math.cos(clock*.19)*(1-tilt),0,'YXZ');
  // A cover video is centre-cropped, not stretched. Wider screens lose
  // vertical FOV, narrower ones already crop horizontally in projection.
  const fit=aperture>=cam.aspect?skyFov:
    2*Math.atan(Math.tan(skyFov*radians*.5)*aperture/cam.aspect)/radians;
  cam.fov=mix(fit,cam.fov,settle);
  cam.updateProjectionMatrix();cam.updateMatrixWorld();
  return {skyPitch,skyFov};
}
// Keep the eye on the same side of the pilot as the orbit turns back to
// the battle axis. Lift above freight rather than clipping through a crate.
export function roamCamera(cam,p,r,weight,ms,snap=false){
  if(weight<=0)return;
  const yaw=Math.atan2(Math.sin(r.yaw),Math.cos(r.yaw))*weight;
  const dx=-Math.sin(yaw),dz=Math.cos(yaw);
  // Give the low cart its own side of the frame instead of burying it
  // behind the wing pack. Return to normal follow out in the freight yard.
  const dock=r.clearedAt==null?0:1-ease(Math.hypot(p.x-cartStop.x,p.z-cartStop.z),4,13);
  const distance=cam.aspect<1?9.2:7.7-1.52*dock;
  let height=4.55+r.pitch*5+1.05*dock;
  const lower=height;
  const lift=r.height??0;
  for(const b of r.obstacles){
    if(lift>b.h)continue;
    const x=b.x-p.x,z=b.z-p.z;
    const along=x*dx+z*dz,across=x*dz-z*dx;
    const edge=(Math.abs(dx)*b.w+Math.abs(dz)*b.d)/2;
    const width=(Math.abs(dz)*b.w+Math.abs(dx)*b.d)/2;
    if(along+edge<0||along-edge>distance+1)continue;
    const influence=1-ease(Math.abs(across),width,width+1);
    const clearance=2.3+(Math.min(b.h,4)-1.95)*distance/Math.max(.9,along-edge);
    height=Math.max(height,mix(lower,Math.min(7.6,clearance),influence));
  }
  r.eye=snap||r.eye==null?height:mix(r.eye,height,1-Math.exp(-ms*.015));
  const aim=cam.getWorldDirection(v()).multiplyScalar(13).add(cam.position);
  const upper=ease(lift,1,6.4);
  const shoulder=Math.max(upper*3.48,(r.hang??0)*3.1,3.78*dock);
  aim.lerp(v(p.x-dx*3,2.28-r.pitch-1.05*upper-.4*dock,p.z-dz*3),weight);
  aim.y+=lift;
  // Interpolate the radius, not a chord through the mech, on alert.
  const radius=mix(Math.max(4,cam.position.z-p.z),distance,weight);
  cam.position.set(mix(cam.position.x,p.x-shoulder*dz,weight)+dx*radius,
    mix(cam.position.y,Math.min(r.eye+upper,12.7-lift),weight)+lift,p.z+dz*radius+shoulder*dx*weight);
  cam.fov=mix(cam.fov,Math.max(52,2*Math.atan(.49/cam.aspect)/radians),weight);
  cam.lookAt(aim);cam.updateProjectionMatrix();cam.updateMatrixWorld();
}

// Ease from the exact outgoing lens, including the player's free-look.
// Interpolate around the pilot instead of cutting through the armour.
export function cameraOrigin(cam,p){
  const offset=cam.position.clone().sub(p);
  return {offset,angle:Math.atan2(offset.x,offset.z),
    rotation:cam.quaternion.clone(),fov:cam.fov};
}

export function handoffCamera(cam,p,from,u){
  if(u>=1||!from)return;
  const delta=cam.position.clone().sub(p),a=from.offset;
  const yaw=from.angle+angleDelta(Math.atan2(delta.x,delta.z),from.angle)*u;
  const distance=mix(Math.hypot(a.x,a.z),Math.hypot(delta.x,delta.z),u);
  cam.position.set(Math.sin(yaw)*distance,mix(a.y,delta.y,u),Math.cos(yaw)*distance).add(p);
  cam.quaternion.slerp(from.rotation,1-u);
  cam.fov=mix(from.fov,cam.fov,u);
  cam.updateProjectionMatrix();cam.updateMatrixWorld();
}

// Follow the leap over the shoulder. Cut once, on steel meeting the
// vent, then dolly out through the extraction into the live arena lens.
export function diveCamera(cam,r,hero,foe,t,reduced){
  const {hit,pull,kick,end}=DIVE;
  const p=hero.root.position,head=hero.head.getWorldPosition(v());
  const core=foe.body.localToWorld(foe.core.clone());
  const eye=cam.position.clone(),aim=cam.getWorldDirection(v()).multiplyScalar(14).add(eye);
  const fov=cam.fov;
  if(t<hit||reduced){
    const follow=ease(t,0,reduced?880:570);
    const yaw=-r.yaw+angleDelta(.19,-r.yaw)*follow;
    const chase=1-ease(t,hit-230,hit);
    const back=mix(7.7,reduced?10:5.6+chase,follow),side=mix(-3.48,-2.28,follow);
    cam.position.set(p.x+back*Math.sin(yaw)+side*Math.cos(yaw),
      p.y+mix((r.eye??4.55)+1,5.95+chase*1.13,follow),p.z+back*Math.cos(yaw)-side*Math.sin(yaw));
    const look=v(p.x-3*Math.sin(yaw),p.y+1.23-r.pitch,p.z-3*Math.cos(yaw));
    look.lerp(head.clone().lerp(core,.47),follow);
    cam.fov=52;
    if(reduced){
      const release=ease(t,hit,end);
      cam.position.lerp(eye,release);look.lerp(aim,release);cam.fov=mix(52,fov,release);
    }
    cam.lookAt(look);
  }else{
    const draw=ease(t,pull,kick+90),out=ease(t,kick-55,end);
    const close=core.clone().lerp(head,.46);
    const radius=4.75-.34*ease(t,hit,pull)+1.79*draw;
    const angle=1.32-.24*draw;
    cam.position.copy(close).add(v(radius*Math.sin(angle),.61+.67*draw,radius*Math.cos(angle)));
    cam.position.lerp(eye,out);
    cam.fov=mix(46,fov,out);
    cam.lookAt(close.lerp(aim,out));
  }
  cam.updateProjectionMatrix();cam.updateMatrixWorld();
}

export function attackShot(beat){
  const {u,cut,flight,swing,variation,action}=beat;
  const frame=(name,yaw,height,distance,slide,zoom)=>({name,yaw:yaw*radians,height,distance,slide,zoom});
  if(beat.evade)return frame('slip',17,4.25,11.45,beat.side*.68*beat.slip,-1.6*beat.slip);
  if(beat.block)return frame('brace',14,3.6,10,0,0);
  if(beat.counter){
    const contact=ease(u,0,.42)*(1-ease(u,.62,1));
    return frame('counter',22,2.6,8.55-1.1*contact,.18,1.9*contact);
  }
  if(beat.dive)return frame('plunge',23,2.4+3.75*flight,9.7-1.1*cut,.43,1.36*cut);
  if(beat.chase)return frame('pursuit',21,4.41+.87*beat.pulse,9.51,.77*swing,1.12*cut);
  if(beat.switching)return frame('reverse',26,2.02+.94*cut,9.17,-1.2*swing,.74*cut);
  if(beat.dash)return frame('chase',12,1.06+.28*flight,11.15-1.9*ease(u,0,.94),.68,-2.1*beat.drive);
  if(beat.rising)return frame('lift',19,1.12+3.55*ease(u,.19,.92),8.55,-.12,.55);
  if(beat.thrust)return frame('pierce',16,3.83,9.25-1.5*cut,.22,1.2*cut);
  if(beat.spinning||beat.sidestep||action==='横斩'||(action==='踏步斩'&&variation===1)){
    return frame('track',26,2.68,9.65,1.04*swing+.46,0);
  }
  // A one-syllable word is both an opener and a finisher. Vary its lens
  // without consuming combat randomness or starting another camera orbit.
  if(action==='终结斩'||(beat.finish&&variation===2)){
    return frame('settle',28,1.94,8.15-.58*cut,.32,1.18*cut);
  }
  if(variation===2)return frame('high',21,5.45,10.26,.62,-.62);
  return frame('shoulder',14,3.92,10.5-2.25*ease(u,0,.82),-.65,.45);
}

// Look just ahead of the lens on its arc. If an unrelated guard crosses
// the line to the pilot, crane above its shoulders rather than hiding it.
// Only the guard centres are needed, not a raycast against every armour panel.
function craneHeight(foes,p,eyeX,eyeZ){
  const dx=eyeX-p.x,dz=eyeZ-p.z,len=Math.max(.01,Math.hypot(dx,dz));
  let height=0;
  for(const {root,height:h,wreck} of foes){
    if(!root.visible||wreck)continue;
    const x=root.position.x-p.x,z=root.position.z-p.z;
    const along=(x*dx+z*dz)/len,lateral=Math.abs(x*dz-z*dx)/len;
    const cover=ease(along,.25,1.4)*(1-ease(along,len,len+2))*(1-ease(lateral,1.3,3.4));
    if(!cover)continue;
    const y=p.y+2.35;
    const above=y+Math.max(.5,h+root.position.y+.75-y)*len/Math.max(1.4,along);
    height=Math.max(height,cover*Math.min(7.8,above));
  }
  return height;
}

// Pick a clear side once per kill, before the lens moves. With another
// guard between the camera and the blast, a smaller insert beats a view
// of the back of its armor. Prefer the same shoulder whenever possible.
function clearInsert(p,enemy,foes){
  for(const angle of [.99,.815,.68,.42,.21,0,-.25]){
    const dx=Math.sin(angle),dz=Math.cos(angle);
    const blocked=foes.some(({root,wreck})=>{
      if(!root.visible||wreck)return false;
      return [p,enemy].some(q=>{
        const x=root.position.x-q.x,z=root.position.z-q.z;
        const depth=x*dx+z*dz;
        return depth>.4&&depth<8.5&&Math.abs(x*dz-z*dx)<1.98;
      });
    });
    if(!blocked)return angle;
  }
  return 0;
}

// Pan in the rail frame, then fit the projected shoulder line and the
// nearest head. Never rotate the camera to chase a change in pilot facing.
function fitGroup(p,foes,aim,angle,radius,aspect,fov,weight){
  const members=[p];
  let left=p.x,right=p.x,near=p.z,far=p.z;
  for(const {root,wreck} of foes){
    if(!root.visible||wreck)continue;
    const q=root.position;
    members.push(q);
    left=Math.min(left,q.x);right=Math.max(right,q.x);
    far=Math.min(far,q.z);near=Math.max(near,q.z);
  }
  const share=weight*(members.length>2?.78:.69);
  aim.x=mix(aim.x,(left+right)/2,share);
  aim.z=mix(aim.z,(near+far)/2,share);
  const dx=Math.sin(angle),dz=Math.cos(angle);
  const vertical=Math.tan(fov*radians*.5),horizontal=vertical*aspect;
  let safe=radius;
  for(const q of members){
    const x=q.x-aim.x,z=q.z-aim.z;
    const depth=x*dx+z*dz,lateral=Math.abs(x*dz-z*dx);
    safe=Math.max(safe,depth+(lateral+1.55)/horizontal,
      depth+(q===p?2.15+q.y*.74:2.52)/vertical);
  }
  return mix(radius,safe,weight);
}

// Compose the shot in polar space around the subject. Interpolating Cartesian
// eye positions between opposite sides of the mech would cut through its head.
export class Director {
  constructor(camera){
    this.camera=camera;
    this.look=v();
    this.angle=this.heading=0;
    this.radius=13;this.height=3.55;
  }

  update({root,enemy,foes,station,compact,active,reduced,snap,ms,t,beat,rail,
    lastKill,kick,approachX,returnAngle,clock,arena}){
    const p=root.position,cam=this.camera;
    const cx=compact||arena?0:Math.max(0,p.x-approachX)*.4;
    const wide=v(cx*.45,station?2.94:compact?1.9:1.5,-1.1);
    const aim=wide.clone();
    const far=(station?12.75:11.6)-wide.z,high=compact?4.9:active?4.2:3.55;
    let az=Math.atan2(cx-wide.x,far),radius=Math.hypot(far,cx-wide.x),height=high;
    this.shot=rail?'rail':'wide';
    let roll=0,zoom=0,portrait=0;
    if(!beat?.execution)this.insertYaw=null;
    const baseFov=Math.max(39,2*Math.atan((compact?.478:.562)/cam.aspect)*180/Math.PI);
    if(rail){
      const {board,ride,hop,tunnel,landing}=rail;
      const widen=ease(board,.04,.43),sit=ease(board,.55,1);
      const leave=ease(ride,.71,.993);
      const front=2.46+Math.sin(clock*1.35)*.048*(1-ease(ride,0,.12));
      const from=returnAngle==null?this.angle:2.46+angleDelta(returnAngle,2.46);
      const loading=mix(from,front,ease(board,.04,.93));
      // Show the seated face first; turn across the tunnel wall at the seam,
      // then behind the wings so the approaching station fills the frame.
      const traverse=mix(front,1.57,ease(ride,.04,.396))*(1-ease(ride,.396,.72));
      az=ride>0?traverse:loading;
      radius=mix(5.3,7.75,widen)-2.05*sit-1.04*tunnel;
      height=1.38+2.5*widen-1.26*sit-.77*tunnel+.43*hop*(1-sit);
      aim.copy(p).lerp(v(0,0,rail.z),.42*widen);
      aim.y=2.29-.71*widen+.78*rail.jump+.07*sit;
      radius=mix(radius,station?12.7:13.85,leave);
      height=mix(height,compact?4.9:3.55,leave);
      aim.lerp(v(0,station?(compact?1.9:1.5):2.94,-1.1),leave);
      zoom=(2*(1-widen)+2.8*sit-3*tunnel)*(1-leave);
      roll=.023*Math.sin(ride*10)*rail.speed+.012*landing;
      if(reduced){az=.25;zoom=roll=0;radius=Math.max(radius,7-2.9*tunnel);}
    }else if(enemy&&active&&!reduced){
      const shot=attackShot(beat);
      const {engage,execution,flight}=beat;
      // A defeated guard gets a brief insert that unwinds *inside* slow
      // motion. Only the last defeat hands a wider angle off to boarding.
      const insert=lastKill?ease(execution,0,.96):
        ease(execution,0,.48)*(1-ease(execution,.52,1));
      portrait=insert;
      if(insert&&!lastKill)this.insertYaw??=clearInsert(p,enemy,foes);
      this.shot=execution>0?'execution':shot.name;
      // A last-moment parry can precede the word's push-in. Give the
      // lens back to the phrase as the counter finishes, even on a final beat.
      const riposte=beat.counter?ease(beat.u,0,.36)*(1-ease(beat.u,.62,1)):0;
      const weight=Math.max(1-(1-engage)**3,insert,riposte);
      const framing=lastKill?(station?.20:.03):.34;
      const frame=p.clone().lerp(enemy,mix(.43,framing,insert));
      frame.x+=shot.slide*(1-insert);
      frame.y=mix((station?2.55:2.03)+flight*.74,station?2.41:2.12,insert);
      // Keep the rails as a visual anchor when switching targets.
      aim.lerp(frame,weight*(compact?.7:.85)+.15*insert);
      az=mix(az,shot.yaw,weight);
      const distance=shot.distance+(station?1.32:0)+(compact?1.3:0);
      radius=mix(radius,mix(distance,lastKill?(station?6.58:5.3):7.32,insert),weight);
      // Drop with the thrusters, not with the slower push-in. An uppercut
      // can then raise the same camera without another change of side.
      const pedestal=beat.dash?Math.max(weight,ease(beat.u,0,.53)):weight;
      height=mix(high,mix(shot.height,1.42,insert),pedestal);
      zoom=mix(shot.zoom,2.5,insert)*weight*(compact?.45:1);
      if(beat.hold>0){
        // Ease out the dolly, not the heading, while a word is unfinished.
        height=mix(height,3.65,beat.hold);
        radius=mix(radius,station?11.2:10.3,beat.hold);
        if(beat.hold===1)this.shot='hold';
      }
      if(beat.block&&beat.u<1&&!snap){
        // Plant the camera as well as the feet until actual contact.
        aim.copy(this.look);az=this.heading;height=this.height;
        radius=this.radius;zoom=baseFov-cam.fov;
      }
    }
    const group=arena&&!rail&&!beat.block?ease(t,450,1000)*(1-portrait):0;
    if(group){
      aim.y=mix(aim.y,station?2.88:2.14,group*(active?.36:.87));
      radius=fitGroup(p,foes,aim,this.heading,radius,cam.aspect,baseFov-zoom,group);
      // Leave vertical headroom for the Regent's leap and the boss bar.
      if(station){
        aim.y=mix(aim.y,Math.max(aim.y,3.15),group);
        radius=mix(radius,Math.max(radius,11.65),group);
        // Make space for a rising boss, including the target label above
        // its crown. Only crane and pull back, never orbit to follow it.
        const jump=group*Math.max(0,(foes?.[3]?.root.position.y??0)-.35);
        aim.y+=.58*jump;
        height+=.61*jump;
        radius+=1.86*jump;
      }
    }
    const dt=Math.min(ms,50);
    const follow=snap?1:1-Math.exp(-dt*(rail?.014:.008+portrait*.005));
    const smooth=(value,target,speed,response=follow)=>snap?target:value+
      MathUtils.clamp((target-value)*response,-speed*dt,speed*dt);
    // No shortest-path wrap: a new word cannot push a heading across ±π.
    // Isolate the execution offset so it cannot leak into buffered input.
    if(rail)this.heading=this.angle;
    this.heading=smooth(this.heading,rail?az:MathUtils.clamp(az,0,29*radians),rail?.004:.00091);
    this.angle=mix(this.heading,lastKill?1.76:this.insertYaw??.99,portrait);
    this.radius=smooth(this.radius,radius,rail?.019:.009);
    this.look.lerp(aim,follow);
    if((active||group>0)&&!reduced&&this.shot!=='brace'&&(!portrait||!lastKill)){
      const lead=mix(this.angle,portrait?this.insertYaw:az,.3);
      for(const a of [this.angle,lead]){
        height=Math.max(height,craneHeight(foes,p,
          this.look.x+Math.sin(a)*this.radius,this.look.z+Math.cos(a)*this.radius));
      }
    }
    const lifting=this.shot==='lift'||this.shot==='chase';
    this.height=smooth(this.height,height,rail?.012:lifting?.008:.005,
      lifting?1-Math.exp(-dt*.013):follow);
    this.roll=mix(this.roll??0,roll,follow);
    cam.position.set(this.look.x+Math.sin(this.angle)*this.radius,this.height,
      this.look.z+Math.cos(this.angle)*this.radius);
    if(kick&&!rail&&!reduced){
      const k=(1-sat((t-kick.t)/180))**2*kick.strength*.55;
      cam.position.x+=Math.sin((t-kick.t)*.08)*k;cam.position.z+=k*.8;
    }
    cam.fov=smooth(cam.fov,baseFov-zoom,.009);cam.updateProjectionMatrix();
    cam.lookAt(this.look);cam.rotateZ(this.roll);cam.updateMatrixWorld();
  }
}
