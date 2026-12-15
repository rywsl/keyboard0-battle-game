import {angleDelta,ease,pilotPace,cartStop,releaseMovement} from './motion.js';
import {furnace,DIVE,divePath,boardLine,rideLine,confinePlatform,openerImpact} from './forge-route.js';

export const PORT=48, LINE=8.4, ALERT_MS=1150;
const reach=3.85;
// The east hoist sets a real obstacle beside the outpost track.
export const dropSite={x:5,z:18,w:2.9,d:2.2,h:2.05};
export const devices=[
  {id:'cell',x:-12,z:39,name:'晶矿充能',result:'护盾 +25',code:'01',
    duration:1800,steps:['连接晶簇','引导能量','展开护盾'],
    use:'引出晶簇里的余电，为机甲撑起护盾。',
    log:'撤离那晚，矿工把最后一块电池拆了下来。直到今天，这条栈桥的灯还亮着。'},
  {id:'lift',x:13,z:27,name:'转运吊机',result:'敌方首轮攻击延迟 1.5 秒',code:'02',
    duration:2000,steps:['锁定吊钩','牵引矿箱','下放矿箱'],
    use:'将矿箱吊到巡逻线上，拖慢守卫出击。',
    log:'听见三短一长，千万别落钩。那不是钢索在响，是井下还有人敲着吊笼。'},
  {id:'scan',x:-7,z:16,name:'弱点扫描',result:'本场攻击伤害 +10%',code:'03',
    duration:1600,steps:['校准探头','扫描装甲','标记弱点'],
    use:'扫描装甲接缝，将薄弱处标入瞄准镜。',
    log:'铜甲出厂时，每块胸甲都由同一个焊工收尾。他总把名字刻在最后一道焊缝旁。'}
];
// Shared by the mesh builder, pilot collision and shoulder camera.
export function cargo(station){
  return (station?
    [[-6,34,4,3,2.4],[6,40,4,5,3.6],[8,21,4,3,2.5],[-13,24,4,7,3.6],[12,47,3,5,3]]:
    [[-7,29,5,4,3.4],[6,35,4,6,2.4],[9,18,5,3,3.6],[-14,20,4,4,2.5],[-10,49,5,3,2.8]]
  ).map(([x,z,w,d,h])=>({x,z,w,d,h}));
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
export const equipment=station=>station?furnace:devices;
export function yard(station){
  const nodes=equipment(station);
  const obstacles=[...cargo(station),...nodes.map(({x,z,w=2.3,d=1.85,h=3.65})=>({x,z,w,d,h})),
    ...[-1,1].map(side=>({x:15.8*side,z:10.5,w:10,d:14,h:16}))];
  return {obstacles,nodes,yaw:0,pitch:0,moved:false,keys:new Set(),stick:null,used:new Set(),work:0,near:null,operation:null,notice:null,hoist:0,
    high:false,height:0,ride:null,hang:0,cable:0,opener:null,approach:0,
    covers:Object.fromEntries(nodes.map(n=>[n.id,0])),travel:0,sprint:0,heading:0};
}
// Work time only advances in exploration. The pose, terminal and HUD sample
// the same interval, including after a pause or a long render frame.
export function deviceProgress(r){
  return r.operation?clamp((r.work-r.operation.start)/r.operation.node.duration,0,1):0;
}
export function useDevice(g){
  const r=g.roam,node=r.near;
  if(g.mode!=='explore'||r.operation||r.ride||r.opener||!node||!r.nodes.includes(node)||
    r.used.has(node.id)||dist(g.hero,node)>(node.reach??reach))return false;
  if(node.id==='dive'){
    r.used.add(node.id);
    engage(g,node.id);
    return true;
  }
  r.operation={node,start:r.work,facing:g.hero.facing};
  r.notice=null;
  g.emit('deviceStart',{node});
  return true;
}

function operate(g,moving){
  const r=g.roam,h=g.hero,{node}=r.operation;
  if(moving||r.near!==node){
    r.operation=null;
    r.notice={node,t:r.work,interrupted:true};
    g.emit('deviceCancel',{node});
    return;
  }
  const yaw=Math.atan2(node.x-h.x,h.z-node.z);
  h.facing=r.operation.facing+angleDelta(yaw,r.operation.facing)*ease(r.work-r.operation.start,0,280);
  if(deviceProgress(r)<1)return;
  r.operation=r.near=null;
  if(node.id==='zip'||node.id==='down'){
    g.emit('device',{node});
    boardLine(g,node);
    return;
  }
  r.used.add(node.id);r.notice={node,t:r.work};
  if(node.id==='cell')g.barrier=25;
  if(node.id==='scan')g.scanned=true;
  if(node.id==='lift'){
    r.hoist=1;
    r.obstacles.push(dropSite);
    for(const b of g.bots)b.due+=1500;
  }
  g.emit('device',{node});
  if(node.id==='turret')engage(g,node.id);
}

// Separate axes let a strafe slide along a container instead of sticking.
function move(h,obstacles,axis,amount){
  const other=axis==='x'?'z':'x';
  const size=axis==='x'?'w':'d',depth=axis==='x'?'d':'w';
  if(Math.abs(amount)<1e-9)return;
  h[axis]+=amount;
  for(const b of obstacles){
    const margin=b[size]/2+.88;
    if(Math.abs(h[axis]-b[axis])<margin&&Math.abs(h[other]-b[other])<b[depth]/2+.88-1e-7)
      h[axis]=b[axis]+(amount>0?-margin:margin);
  }
}

export function duty(id,seconds){
  const cycle=seconds*Math.PI/5;
  if(id===0){
    const x=-2.9+2.7*Math.sin(cycle);
    return {x,z:1.45+1.35*Math.cos(cycle),yaw:Math.atan2(2*Math.cos(cycle),-Math.sin(cycle)),task:'patrol'};
  }
  if(id===1)return {x:-3.5+1.45*Math.cos(cycle),z:-4+.74*Math.sin(cycle),yaw:-2.13+.3*Math.sin(cycle*2),
    y:.86+.4*Math.sin(seconds*1.81),task:'survey'};
  if(id===2){
    const u=seconds%12;
    const carry=ease(u,.1,1)*(1-ease(u,5.5,6.4));
    const grip=1-ease(u,6.4,6.78)+ease(u,11.62,12);
    const z=-4.45+5.45*(ease(u,1,5.5)-ease(u,7,11.4));
    return {x:3.8,z,yaw:Math.PI*(ease(u,6.4,7.3)-ease(u,11,12)),task:'haul',
      grip,carry,crateY:1.24*carry,crateZ:-3.07+5.45*(ease(u,1,5.5)-ease(u,8.35,9.95))};
  }
  return {x:.7*Math.sin(cycle),z:-2.8,yaw:Math.PI+.32*Math.cos(cycle),
    y:.46+.23*Math.sin(seconds*1.6),task:'siphon'};
}

// Sample the walk-to-run blend at the midpoint of each simulation step.
function advancePilot(h,r,ms,yaw){
  if(Math.abs(angleDelta(yaw,r.heading))>2.1)r.travel=r.sprint=0;
  r.heading=yaw;
  const sprinting=r.stick?.sprint??(r.keys.has('ShiftLeft')||r.keys.has('ShiftRight'));
  const boost=clamp(r.sprint+(sprinting?ms:-ms)/440,0,1);
  const {walk,run,sprint}=pilotPace;
  const base=walk+(run-walk)*ease(r.travel+ms*.5,1500,2500);
  const pace=(base+(sprint-base)*ease((r.sprint+boost)*.5))*(r.stick?.throttle??1);
  const x=h.x,z=h.z;
  const obstacles=r.high?[]:r.obstacles;
  move(h,obstacles,'x',Math.sin(yaw)*pace*ms*.001);
  move(h,obstacles,'z',-Math.cos(yaw)*pace*ms*.001);
  if(r.high)confinePlatform(h);
  h.x=clamp(h.x,-16.7,16.7);h.z=clamp(h.z,-6.3,55);
  const moving=Math.hypot(h.x-x,h.z-z)>ms*.00001;
  if(moving){
    r.moved=true;
    r.travel=Math.min(2500,r.travel+ms);
    r.sprint=boost;
  }else r.travel=r.sprint=0;
  const facing=moving?Math.atan2(h.x-x,z-h.z):yaw;
  h.facing+=angleDelta(facing,h.facing)*(1-Math.exp(-ms*.016));
}

function steer(h,r,ms){
  const k=r.keys;
  const f=r.stick?.forward??(+k.has('KeyW')-k.has('KeyS'));
  const s=r.stick?.side??(+k.has('KeyD')-k.has('KeyA'));
  if(f||s)advancePilot(h,r,ms,r.yaw+Math.atan2(s,f));
  else r.travel=r.sprint=0;
  return f||s;
}

export function clearStation(g){
  const r=g.roam,h=g.hero;
  // Offer a sightline, never a path: the pilot stays at the final hit.
  releaseMovement(r);
  Object.assign(r,{clearedAt:g.time,
    yaw:Math.atan2(cartStop.x-h.x,h.z-cartStop.z),pitch:0,eye:null,
    travel:0,sprint:0,near:null,notice:null,operation:null,opener:null,
    moved:true,nodes:[],high:false,height:0});
  h.kickX=h.kickZ=0;
  // Stop at the edge of the molten channels and deck. Use the same
  // sliding collision as freight so a diagonal return never snaps sideways.
  const edge=g.station?4.05:6.4;
  r.obstacles.push(cartStop,...[-1,1].map(side=>({
    x:side*(edge+.88+7),z:LINE-.88-8,w:14,d:16,h:0
  })));
  g.enter('cleared');
}

export function freeWalk(g,ms){
  steer(g.hero,g.roam,ms);
}

export function byCart(g){
  return g.mode==='cleared'&&dist(g.hero,cartStop)<=cartStop.reach;
}

export function explore(g,ms){
  const h=g.hero,r=g.roam;
  r.work+=ms;
  for(const b of g.bots){
    b.job=duty(b.id,r.work*.001);
    b.position.x=b.job.x;b.position.z=b.job.z;
  }
  if(r.ride){
    rideLine(g);
    if(r.ride)return;
  }
  const moving=steer(h,r,ms);
  r.near=r.nodes.find(n=>!r.used.has(n.id)&&dist(h,n)<=(n.reach??reach));
  if(r.operation)operate(g,moving);
  if(r.notice&&r.work-r.notice.t>(r.notice.interrupted?850:2200))r.notice=null;
  if(r.ride||g.mode!=='explore'||r.high)return;
  // Start opening a little before E is in range. Reversals, cancellations
  // and a pause all keep the same mechanical travel rather than snapping.
  for(const n of r.nodes){
    const opening=!r.used.has(n.id)&&dist(h,n)<(r.covers[n.id]?5.95:5.55);
    r.covers[n.id]=clamp(r.covers[n.id]+ms/(opening?510:-820),0,1);
  }
  // Rewind an interrupted load instead of teleporting it back to the hook.
  if(r.hoist<1){
    const lifting=r.operation?.node.id==='lift';
    r.hoist=Math.max(r.hoist-ms/700,lifting?deviceProgress(r):0);
  }
  if(h.z>LINE+1e-7)return;
  engage(g);
}

function engage(g,opener=null){
  const r=g.roam;
  r.opener=opener;
  r.entry={...g.hero};releaseMovement(r);r.near=null;r.notice=null;
  g.enter('alert');
  if(opener)g.emit('openerStart',{opener});
}

export function rally(g,spawn,landing){
  const r=g.roam,ms=g.time-g.since;
  const dive=r.opener==='dive',shot=r.opener==='turret';
  const duration=dive?DIVE.end:ALERT_MS,u=ms/duration;
  r.approach=Math.min(1,u);
  const h=g.hero;
  if(dive)divePath(g,ms,spawn(3),landing);
  else{
    const k=ease(u,.1,1);
    h.x=r.entry.x+(landing.x-r.entry.x)*k+(shot?4.24*Math.sin(k*Math.PI):0);
    h.z=r.entry.z+(landing.z-r.entry.z)*k;
    h.facing=r.entry.facing+angleDelta(0,r.entry.facing)*k;
    if(shot)r.height=3.76*ease(u,0,.29)*(1-ease(u,.49,1));
    for(const b of g.bots){
      const p=spawn(b.id);
      b.position.x=b.job.x+(p.x-b.job.x)*k;
      b.position.z=b.job.z+(p.z-b.job.z)*k;
    }
  }
  if(u<1)return;
  for(const b of g.bots){Object.assign(b.position,spawn(b.id));delete b.job;}
  Object.assign(h,landing);
  r.height=0;r.high=false;
  g.time=ms-duration;
  if(shot)openerImpact(g);
  g.enter('battle');g.plan();
}
