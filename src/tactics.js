import {angleDelta,ease} from './motion.js';

// Ground plane in metres. Both rigs and skill effects read these positions;
// the camera never gets a vote in the simulation.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const angle=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
const offset=(p,yaw,r)=>({x:p.x+Math.sin(yaw)*r,z:p.z-Math.cos(yaw)*r});
const blend=(p,q,k)=>{p.x+=(q.x-p.x)*k;p.z+=(q.z-p.z)*k;};
function constrain(p,station){
  const edge=station?4.05:5.65; // inside the molten channels
  p.x=clamp(p.x,-edge,edge);p.z=clamp(p.z,-5.35,3.65);
  return p;
}
function walk(p,q,step){
  blend(p,q,Math.min(1,step/Math.max(.001,distance(p,q))));
}
export function pilot(station){
  return {x:station?-2.42:-3.38,z:station?1.1:1.55,facing:0,
    side:1,changeAt:0,plantUntil:0,kickX:0,kickZ:0};
}

// A finite impulse, not an animation offset that springs back to the spawn.
export function knockback(body,from,speed){
  const p=body.position??body;
  const yaw=angle(from,p);
  body.kickX+=speed*Math.sin(yaw);body.kickZ-=speed*Math.cos(yaw);
}
function coast(body,dt){
  const p=body.position??body,decay=Math.exp(-dt*7);
  p.x+=body.kickX*(1-decay)/7;p.z+=body.kickZ*(1-decay)/7;
  body.kickX*=decay;body.kickZ*=decay;
}

// Distance from a guard to a firing line or escape lane.
function clearance(p,from,to){
  const x=to.x-from.x,z=to.z-from.z;
  const k=clamp(((p.x-from.x)*x+(p.z-from.z)*z)/(x*x+z*z||1),0,1);
  return Math.hypot(p.x-from.x-k*x,p.z-from.z-k*z);
}

// Prefer a free shoulder over a position directly behind a large rig.
// The rail, not the moving camera, defines the approach line.
const shoulder=yaw=>angleDelta(yaw,-.24);
function flankAngle(g,b,turn,range){
  const p=b.position,h=g.hero,from=angle(p,h);
  const intended=from+turn,opening=b.boss?2.16:1.31;
  if(Math.abs(shoulder(intended))>=opening)return intended;
  let best=-Infinity,approach=intended;
  for(const side of [-1,1]){
    const yaw=side*opening-.24;
    const q=constrain(offset(p,yaw,range),g.station);
    let score=distance(p,q)*2.2-distance(h,q);
    for(const other of g.bots){
      if(other!==b&&other.hp)score-=Math.max(0,2.2-distance(q,other.position));
    }
    if(score>best){best=score;approach=yaw;}
  }
  return approach;
}

// Evaluate both exits, then a diagonal retreat. Reject a path through a
// second guard, across the furnace lip or back into the incoming strike.
export function escapeRoute(g,b){
  const h=g.hero,foe=b.position,incoming=angle(h,foe),a=b.attack;
  if(a.contact-g.time<85)return null;
  const facing=a.alignment??Math.cos(incoming-h.facing);
  const chance=a.armored?1:a.ground?.72:b.role==='suppress'?.55:
    facing<-.25?.88:facing<.58?.64:facing<.94?.28:b.boss?.18:0;
  if(a.roll>=chance)return null;
  let best=null,score=-Infinity;
  for(const rad of [1.9,-1.9,2.42,-2.42]){
    const dest=constrain(offset(h,incoming+rad,a.ground?3.38:2.82),g.station);
    const travel=distance(h,dest);
    if(travel<(a.ground?2.48:2.02)||distance(dest,foe)<distance(h,foe)+.3)continue;
    const side=Math.sin(angle(h,dest)-incoming);
    if(Math.abs(side)*travel<1.45)continue;
    let gap=5;
    for(const other of g.bots){
      if(!other.hp||other===b)continue;
      if(clearance(other.position,h,dest)<1.48){gap=0;break;}
      gap=Math.min(gap,distance(other.position,dest));
    }
    if(gap<2.05)continue;
    const blind=Math.max(0,Math.cos(shoulder(angle(foe,dest)))+(b.boss?.54:0));
    const value=gap+travel+.75*Math.abs(side)-.29*Math.hypot(dest.x,dest.z+1)-5.6*blind;
    if(value>score){score=value;best={...dest,side:Math.sign(side)};}
  }
  return best;
}

function footwork(g,live,dt){
  const h=g.hero,t=g.time,beat=g.inFlight;
  const nearest=live.reduce((a,b)=>distance(h,a.position)<distance(h,b.position)?a:b);
  const mark=beat?.danger??g.lock??nearest;
  const facing=angle(h,mark.position),delta=angleDelta(facing,h.facing);
  const rate=beat?20:5;
  h.facing+=clamp(delta,-rate*dt,rate*dt);
  if(beat?.escape){
    const end=beat.danger.attack.contact;
    blend(h,beat.escape,1-Math.pow(Math.max(0,end-t)/Math.max(.001,end-t+dt*1000),2));
    return;
  }
  if(beat?.awaitParry)return;
  if(beat){
    // Track a moving opponent up to the cut. Change the lead foot on each
    // beat, with a wider pass around the slow hammer guard.
    const b=beat.bot,side=beat.index%2?1:-1;
    const arc=beat.action==='换侧斜斩'?1.13:beat.action==='凌空追斩'?.39:
      beat.action==='空中穿刺'||beat.action==='展翼突刺'?.17:b.role==='heavy'?.61:.35;
    const turn=arc*side;
    const range=b.boss?2.38:1.78;
    beat.approach??=flankAngle(g,b,turn,range);
    const left=Math.max(0,beat.hitAt-t);
    const pace=beat.action==='俯冲终斩'?1.84:beat.action==='展翼突刺'?1.03:1.35;
    const k=1-Math.pow(left/(left+dt*1000),pace);
    // Round the defender rather than cutting through its centre.
    const from=angle(b.position,h),d=distance(h,b.position);
    const q=offset(b.position,from+k*angleDelta(beat.approach,from),d+(range-d)*k);
    h.x=q.x;h.z=q.z;
    return;
  }
  coast(h,dt);
  if(t<h.plantUntil||t<360)return;
  // Strafe into open space. Preserve the chosen lane long enough to
  // actually take a step, rather than oscillating between equal scores.
  if(t>=h.changeAt){
    let best=-Infinity;
    const prior=h.side;
    for(const side of [-1,1]){
      const q=constrain(offset(h,facing+side*1.72,2.18),g.station);
      let score=distance(h,q)-.55*Math.hypot(q.x,q.z+.55);
      for(const b of live)score-=Math.max(0,3.6-distance(q,b.position));
      if(side!==prior)score+=.68;
      if(score>best){best=score;h.side=side;}
    }
    h.changeAt=t+1030;
  }
  const d=distance(h,mark.position),range=mark.boss?3.52:g.lock?2.67:3.3;
  const closing=clamp((range-d)*.46,-.78,.94);
  const retreat=nearest!==mark&&distance(h,nearest.position)<2.5;
  const yaw=retreat?angle(nearest.position,h):facing+h.side*(Math.PI/2+closing);
  walk(h,offset(h,yaw,1),dt*(retreat?2.6:1.32));
}

// Only self-propelled pursuit builds momentum. Lunges, knockback and crowd
// separation still own their original timing and cannot prime a running start.
const pursuit={
  flank:{walk:2.3,hold:.32,full:.8},
  suppress:{walk:1.65,hold:.48,full:1.14},
  heavy:{walk:1.78,hold:.56,full:1.36},
  boss:{walk:1.78,hold:.64,full:1.45}
};
function circle(g,b,live,dt){
  const h=g.hero,p=b.position,t=g.time,a=b.attack;
  const d=distance(h,p),bearing=angle(h,p);
  if(a&&t>=a.swing){
    b.pursuit=0;
    if(a.swung&&!a.contacted&&a.move!=='pulse'&&a.move!=='ray'){
      // A released thrust travels to the old line if the pilot jets out.
      const dest=offset(a.miss??h,a.bearing,b.boss?2.36:1.74);
      const u=ease(t,a.swing,a.contact),prev=ease(t-1000*dt,a.swing,a.contact);
      blend(p,dest,Math.min(1,(u-prev)/Math.max(1e-8,1-prev)));
    }
    return;
  }
  if(t<360||(!b.armored&&b.exposedUntil>t+1350)){b.pursuit=0;return;}
  const side=b.side;
  let radius,yaw,speed;
  if(b.role==='flank'){
    // Move along the short arc, not the chord through the pilot.
    yaw=h.facing+side*(g.lock===b?1.17:2.46);
    radius=a?3.3:3.65;speed=4.65;
  }else if(b.role==='suppress'){
    radius=6.3;speed=2.86;
    let best=-Infinity;
    for(const bias of [1.22,-1.22,.6,-.6,2.1,-2.1]){
      const q=constrain(offset(h,h.facing+bias,radius),g.station);
      let score=distance(h,q)-.34*distance(p,q)+(bias*side>0?.72:0);
      for(const ally of live)if(ally!==b)score-=2*Math.max(0,1.88-clearance(ally.position,h,q));
      if(score>best){best=score;yaw=h.facing+bias;}
    }
  }else if(b.boss){
    yaw=h.facing+side*(b.armored?.38:1.34);
    if(a?.move==='ray'){radius=6.7;speed=3.6;}
    else if(a?.move==='sweep'){radius=2.65;speed=4.11;}
    else{radius=b.armored?3.55:4.3;speed=b.armored?1.55:3.16;}
  }else{
    // Cut off the pilot's projected escape instead of following the flanker.
    yaw=h.facing+h.side*1.44;radius=a?3.06:4.12;speed=2.95;
  }
  const turn=clamp(angleDelta(yaw,bearing),-.64,.64);
  const target=constrain(offset(h,bearing+turn,Math.max(radius,d*.82)),g.station);
  const mobility=clamp(1-Math.hypot(b.kickX,b.kickZ)/3,0,1);
  const profile=pursuit[b.role];
  const start=Math.min(profile.walk,speed);
  const pace=start+(speed-start)*ease(b.pursuit+dt*.5,profile.hold,profile.full);
  if(mobility>.5&&distance(p,target)>.001)b.pursuit=Math.min(profile.full,b.pursuit+dt);
  else b.pursuit=Math.max(0,b.pursuit-dt*4);
  walk(p,target,dt*pace*mobility);
}

function separate(b,other,min,share){
  const p=b.position,q=other.position??other,d=distance(p,q);
  if(d>=min)return;
  const yaw=d<.001?b.id*2:angle(q,p);
  const x=Math.sin(yaw)*(min-d),z=-Math.cos(yaw)*(min-d);
  p.x+=share*x;p.z+=share*z;
  q.x-=(1-share)*x;q.z-=(1-share)*z;
}

export function advanceTactics(g,ms){
  const live=g.living,h=g.hero,dt=ms*.001;
  if(!live.length||g.cinematic)return;
  footwork(g,live,dt);
  constrain(h,g.station);
  for(const b of live){
    b.tactic=b.armored?'armor':b.attack&&!b.attack.contacted?'attack':
      b.exposedUntil>g.time?'exposed':b.role;
    coast(b,dt);circle(g,b,live,dt);
  }
  // Keep silhouettes separate even when a dash crosses another lane.
  for(let pass=0;pass<2;pass++){
    for(const [i,b] of live.entries()){
      for(let j=i+1;j<live.length;j++)separate(b,live[j],2.06,.5);
      const gap=b.boss?2.18:1.6;
      separate(b,h,gap,b.armored?0:1);
      constrain(b.position,g.station);
      // If the wall absorbed the push, leave space on the inside instead.
      separate(b,h,gap,0);
      constrain(h,g.station);
    }
  }
}

export function release(b,h){
  const a=b.attack;
  a.bearing=angle(h,b.position);
  a.alignment=Math.cos(a.bearing-h.facing);
  a.origin={...b.position};
}
