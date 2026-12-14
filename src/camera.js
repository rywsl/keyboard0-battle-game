import {Vector3,MathUtils} from 'three';
import {angleDelta,ease,RAIL,sat} from './motion.js';

const v=(...p)=>new Vector3(...p);
const mix=MathUtils.lerp;

// Score a swept boom, not just its end point: the ore carrier can fill
// the lens halfway through a move even when the final portrait is clear.
export function orbitSide(target,foes,preferred){
  const px=target.x-1.7,pz=target.z+2;
  const cost=side=>{
    let score=side===preferred?0:.55;
    for(let i=2;i<=12;i++){
      const az=(-.7+side*2.64)*i/12;
      const x=Math.sin(az),z=Math.cos(az);
      for(const f of foes){
        const dx=f.x-px,dz=f.z-pz,depth=dx*x+dz*z;
        if(depth<=0||depth>9)continue;
        const lateral=Math.abs(dx*z-dz*x);
        score+=Math.max(0,2.4-lateral)**2;
      }
    }
    return score;
  };
  return cost(1)<=cost(-1)?1:-1;
}

// Look just ahead of the lens on its arc. If an unrelated guard crosses
// the line to the pilot, crane above its shoulders rather than hiding it.
// Only the guard centres are needed, not a raycast against every armour panel.
function craneHeight(foes,enemy,p,eyeX,eyeZ){
  const dx=eyeX-p.x,dz=eyeZ-p.z,len=Math.max(.01,Math.hypot(dx,dz));
  let height=0;
  for(const {root,height:h} of foes){
    if(!root.visible||root.position===enemy)continue;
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

// Compose the shot in polar space around the subject. Interpolating Cartesian
// eye positions between opposite sides of the mech would cut through its head.
export class Director {
  constructor(camera){
    this.camera=camera;
    this.look=v();
    this.angle=0;
  }

  update({root,enemy,foes,station,compact,active,reduced,snap,ms,t,beat,rail,
    side,clash,kick,approachX,returnAngle,clock}){
    const p=root.position,cam=this.camera;
    const cx=compact?0:Math.max(0,p.x-approachX)*.4;
    const wide=v(cx*.45,station?2.94:compact?1.9:1.5,-1.1);
    const aim=wide.clone();
    const far=(station?12.75:11.6)-wide.z,high=compact?4.9:active?4.2:3.55;
    let az=Math.atan2(cx-wide.x,far),radius=Math.hypot(far,cx-wide.x),height=high;
    let roll=0,zoom=0;
    const baseFov=Math.max(39,2*Math.atan((compact?.478:.562)/cam.aspect)*180/Math.PI);
    if(rail){
      const {board,ride,hop,tunnel,landing}=rail;
      const widen=ease(board,.04,.43),sit=ease(board,.55,1);
      const leave=ease(ride,.71,.993);
      const from=returnAngle??this.angle;
      const front=2.46+Math.sin(clock*1.35)*.048*(1-ease(ride,0,.12));
      const loading=from+angleDelta(front,from)*ease(board,.04,.93);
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
      const {execution,flight,orbit,pulse,life,flourish,block}=beat;
      const close=Math.max(ease(execution,0,.53),beat.release);
      const amount=Math.max(orbit,close);
      const facing=-Math.atan2(enemy.x-p.x,p.z-enemy.z);
      const targetAngle=facing+side*(1.64+.63*ease(life,260,890)+.37*flourish-.46*ease(life,960,1510));
      // Keep enough parallax to see both characters even when the target
      // looms over the pilot. At the kill, transfer focus to the face.
      const subject=p.clone().lerp(enemy,.39-.34*close);
      subject.y=(station?2.56:1.97)+flight*.82+flourish*.28;
      aim.lerp(subject,amount);
      // Leave the enemy on the same side of the face on the return trip.
      // Taking the shortest path from >180° would sweep through its back.
      az=mix(az,MathUtils.clamp(targetAngle,-3.08,3.08),amount);
      const distance=(station?8.75:7.45)+.43*flight-.46*pulse;
      radius=mix(radius,mix(distance,5.3,close),amount);
      height=mix(height,mix(2.64+.35*flight-.5*block-.32*pulse,1.38,close),amount);
      zoom=amount*(1.6+2*close-.95*flight);
      roll=amount*(.056*side*flight+.048*beat.swing-.034*side*close);
      if(clash){
        const brace=1-ease(t-clash.t,0,320);
        radius-=.85*brace;zoom+=1.9*brace;
        aim.y-=.19*brace;
      }
      if(compact){radius+=1.4*amount;zoom*=.45;}
    }
    const follow=snap?1:1-Math.exp(-ms*(rail?.014:.012));
    const delta=angleDelta(az,this.angle);
    const limit=ms*(rail?.005:.006);
    this.angle=snap?az:this.angle+MathUtils.clamp(delta*follow,-limit,limit);
    this.radius=mix(this.radius??radius,radius,follow);
    this.look.lerp(aim,follow);
    if(active&&!station&&!reduced){
      const lead=this.angle+MathUtils.clamp(delta*.7,-.36,.36);
      for(const a of [this.angle,lead]){
        height=Math.max(height,craneHeight(foes,enemy,p,
          this.look.x+Math.sin(a)*this.radius,this.look.z+Math.cos(a)*this.radius));
      }
    }
    this.height=mix(this.height??height,height,follow);
    this.roll=mix(this.roll??0,roll,follow);
    cam.position.set(this.look.x+Math.sin(this.angle)*this.radius,this.height,
      this.look.z+Math.cos(this.angle)*this.radius);
    if(kick&&!rail&&!reduced){
      const k=(1-sat((t-kick.t)/180))**2*kick.strength;
      cam.position.x+=Math.sin((t-kick.t)*.08)*k;cam.position.z+=k*.8;
    }
    cam.fov=mix(cam.fov,baseFov-zoom,follow);cam.updateProjectionMatrix();
    cam.lookAt(this.look);cam.rotateZ(this.roll);cam.updateMatrixWorld();
  }
}
