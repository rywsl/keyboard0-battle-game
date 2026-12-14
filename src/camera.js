import {Vector3,MathUtils} from 'three';
import {ease,RAIL,sat} from './motion.js';

const v=(...p)=>new Vector3(...p);
const mix=MathUtils.lerp;

// These are absolute rail-relative compositions, not rotations added to
// the previous swing. Heading stays on one shoulder; motion comes mainly
// from the dolly, pedestal and lateral track. Units are metres and degrees.
const radians=Math.PI/180;

// Every frame starts from the director's actual shoulder shot, including
// the boss and portrait framing. Reach that exact lens with zero end speed.
export function openingCamera(cam,u,clock){
  const tilt=ease(u,0,.72),drop=ease(u,.14,1),settle=ease(u,.34,1);
  const pastGate=.78*ease(u,0,.63)+.22*ease(u,.2,1);
  const skyPitch=.82,skyFov=mix(64,52,ease(cam.aspect,.62,1.55));
  const sway=(1-tilt)*Math.sin(clock*.29);
  const p=cam.position;
  // Clear the upper lip of the return tunnel before descending to the rail.
  p.z=mix(17.6,p.z,pastGate);
  p.y=mix(14.8,p.y,drop);
  p.x+=sway*.22-(.26+.65*ease(cam.aspect,.85,1.6))*ease(u,.18,.65)*(1-ease(u,.65,1));
  const pitch=mix(skyPitch,cam.rotation.x,tilt)-.095*ease(u,.31,.62)*(1-ease(u,.62,1));
  cam.rotation.set(pitch+.004*sway,0,0);
  cam.fov=mix(skyFov,cam.fov,settle);
  cam.updateProjectionMatrix();cam.updateMatrixWorld();
  return {skyPitch,skyFov};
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
      const from=returnAngle??this.angle;
      const front=2.46+Math.sin(clock*1.35)*.048*(1-ease(ride,0,.12));
      const loading=mix(from,front,ease(board,.04,.93));
      // Show the seated face first; turn across the tunnel wall at the seam,
      // then behind the wings so the approaching station fills the frame.
      const traverse=mix(front,1.57,ease(ride,.04,.396))*(1-ease(ride,.396,.72));
      az=ride>0?traverse:loading;
      radius=mix(5.3,7.75,widen)-2.05*sit-1.04*tunnel;
      height=1.38+2.5*widen-1.26*sit-.77*tunnel+.43*hop*(1-sit);
      aim.copy(p).lerp(v(0,0,RAIL.z),.42*widen);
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
      frame.y=mix((station?2.55:2.03)+flight*.65,station?2.41:2.12,insert);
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
      }
    }
    const dt=Math.min(ms,50);
    const follow=snap?1:1-Math.exp(-dt*(rail?.014:.008+portrait*.005));
    const smooth=(value,target,speed,response=follow)=>snap?target:value+
      MathUtils.clamp((target-value)*response,-speed*dt,speed*dt);
    // No shortest-path wrap: a new word cannot push a heading across ±π.
    // Isolate the execution offset so it cannot leak into buffered input.
    if(rail)this.heading=this.angle;
    const bound=rail?Math.PI:29*radians;
    this.heading=smooth(this.heading,MathUtils.clamp(az,0,bound),rail?.004:.00091);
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
