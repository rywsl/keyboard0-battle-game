import {angleDelta,ease} from './motion.js';

export const PORT=48, LINE=8.4, ALERT_MS=1150;
export const devices=[
  {id:'cell',x:-12,z:39,name:'晶矿充能',result:'护盾 +25',code:'01',
    use:'引出晶簇里的余电，为机甲撑起护盾。',
    logs:['撤离那晚，矿工把最后一块电池拆了下来。直到今天，这条栈桥的灯还亮着。',
      '炉温最高的那一夜，冷却泵停了。值班员把自己的护盾接进了供电网。']},
  {id:'lift',x:13,z:27,name:'转运吊机',result:'敌方首轮攻击延迟 1.5 秒',code:'02',
    use:'将矿箱吊到巡逻线上，拖慢守卫出击。',
    logs:['听见三短一长，千万别落钩。那不是钢索在响，是井下还有人敲着吊笼。',
      '封井后的第七天，空吊笼又升了上来。底板上多了一行新刻的字：收到了。']},
  {id:'scan',x:-7,z:16,name:'弱点扫描',result:'首次暴击伤害 +30',code:'03',
    use:'扫描装甲接缝，将薄弱处标入瞄准镜。',
    logs:['铜甲出厂时，每块胸甲都由同一个焊工收尾。他总把名字刻在最后一道焊缝旁。',
      '熔冠的热谱里藏着一道冷线。老焊工只看了一眼，就认出了自己的笔迹。']}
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
export function yard(station){
  const obstacles=[...cargo(station),...devices.map(({x,z})=>({x,z,w:1.6,d:1.6,h:2.4})),
    ...[-1,1].map(side=>({x:15.8*side,z:10.5,w:10,d:14,h:16}))];
  return {obstacles,yaw:0,pitch:0,moved:false,keys:new Set(),used:new Set(),work:0,near:null,notice:null};
}
export function useDevice(g){
  const r=g.roam;
  if(g.mode!=='explore'||!r.near)return false;
  const node=r.near;
  r.near=null;
  if(r.used.has(node.id)||dist(g.hero,node)>3.85)return false;
  r.used.add(node.id);r.notice={node,t:r.work};
  if(node.id==='cell')g.barrier=25;
  if(node.id==='scan')g.scanned=true;
  if(node.id==='lift'){
    r.liftStart=r.work;
    for(const b of g.bots)b.due+=1500;
  }
  g.emit('device',{node});
  return true;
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
    const z=-4.45+5.45*(ease(u,1,5.5)-ease(u,7,11.4));
    return {x:3.8,z,yaw:Math.PI*(ease(u,6.3,7.3)-ease(u,11,12)),task:'haul',carry,crateZ:-3.07+5.45*(ease(u,1,5.5)-ease(u,8.35,9.95))};
  }
  return {x:.7*Math.sin(cycle),z:-2.8,yaw:Math.PI+.32*Math.cos(cycle),
    y:.46+.23*Math.sin(seconds*1.6),task:'siphon'};
}

export function explore(g,ms){
  const h=g.hero,r=g.roam,k=r.keys;
  r.work+=ms;
  const f=+k.has('KeyW')-k.has('KeyS'),s=+k.has('KeyD')-k.has('KeyA');
  if(f||s){
    const yaw=r.yaw+Math.atan2(s,f);
    const pace=k.has('ShiftLeft')||k.has('ShiftRight')?8.4:4.4;
    const x=h.x,z=h.z;
    move(h,r.obstacles,'x',Math.sin(yaw)*pace*ms*.001);
    move(h,r.obstacles,'z',-Math.cos(yaw)*pace*ms*.001);
    h.x=clamp(h.x,-16.7,16.7);h.z=Math.min(55,h.z);
    h.facing+=angleDelta(yaw,h.facing)*(1-Math.exp(-ms*.016));
    if(Math.hypot(x-h.x,z-h.z)>.0001)r.moved=true;
  }
  r.near=devices.find(n=>!r.used.has(n.id)&&dist(h,n)<=3.85);
  if(r.notice&&r.work-r.notice.t>2200)r.notice=null;
  for(const b of g.bots){
    b.job=duty(b.id,r.work*.001);
    b.position.x=b.job.x;b.position.z=b.job.z;
  }
  if(h.z>LINE+1e-7)return;
  r.entry={...h};r.keys.clear();r.near=null;r.notice=null;
  g.enter('alert');
}

export function rally(g,spawn,landing){
  const r=g.roam,u=(g.time-g.since)/ALERT_MS;
  const k=ease(u,.1,1),h=g.hero;
  h.x=r.entry.x+(landing.x-r.entry.x)*k;
  h.z=r.entry.z+(landing.z-r.entry.z)*k;
  h.facing=r.entry.facing+angleDelta(0,r.entry.facing)*k;
  for(const b of g.bots){
    const p=spawn(b.id);
    b.position.x=b.job.x+(p.x-b.job.x)*k;
    b.position.z=b.job.z+(p.z-b.job.z)*k;
  }
  if(u<1)return;
  for(const b of g.bots){Object.assign(b.position,spawn(b.id));delete b.job;}
  Object.assign(h,landing);
  g.time=g.time-g.since-ALERT_MS;
  g.enter('battle');g.plan();
}
