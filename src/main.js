import {Vector3} from 'three';
import {byCart,devices,deviceProgress,LINE} from './exploration.js';
import {cartStop} from './motion.js';
import {furnace,summit} from './forge-route.js';
import {Combat,isThreat,STATIONS} from './combat.js';
import {FlightConsole} from './flight-console.js';
import {TitleReel,nextFrame} from './title-reel.js';
import {viewInput} from './view-input.js';
import {autoTarget,touchInput} from './touch-input.js';
import {World} from './world.js';
import {Sound} from './sound.js';
import {groupsFor} from './syllables.js';
import {seatWord} from './word-placement.js';

const q=s=>document.querySelector(s);
const field=q('.field'), start=q('[data-start]'),
  volume=q('[data-volume]'),pause=q('[data-pause]'), next=q('.next'), cap=q('.key'),
  pace=q('.pace i'), title=q('.prompt strong'),detail=q('.prompt small'), outcome=q('.outcome');
const sound=new Sound(),game=new Combat();
game.preparePort();
let world,ready=false,startRequested=false;
const view=viewInput(field,game,toggle);
const touch=touchInput(field,game,{view,sync,interact,battleTap});
const nodes=new Map();
const hudBounds=[q('.stage'),q('.armor')];
const touchBounds=[...hudBounds,q('.tools'),q('.shield')];
const actionLabel=q('.action');
const text=(node,value)=>{const s=String(value);if(node.textContent!==s)node.textContent=s;};
const clamp=(x,min,max)=>Math.max(min,Math.min(x,max));
let last=performance.now(),lastHUD='',lastSlot=null,retryAt=0;
function place(el,x,y){
  el.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)';
}
function flash(el,frames,duration){
  el.getAnimations().forEach(a=>a.cancel());
  if(!world.reduced)el.animate(frames,{duration,easing:'ease-out'});
  else if(el===outcome||el===q('.damage'))el.animate([{opacity:1},{opacity:1}],duration);
}
function result(word,perfect){
  field.style.setProperty('--glow',perfect?'#ffe184':'#8cfaff');
  text(q('.outcome b'),word);text(q('.outcome span'),perfect?'零失误 · 暴击':'完成');
  flash(outcome,[{opacity:0,transform:'scale(.81)'},{opacity:1,transform:'none',offset:.15},{opacity:1,offset:.72},{opacity:0,transform:'translateY(-12px)'}],980);
}
function reset(){
  nodes.clear();
  q('.enemies').replaceChildren();
  field.removeAttribute('data-result');
  field.removeAttribute('data-action');
  field.removeAttribute('data-contact');
  for(const b of game.bots){
    const el=q('#enemy').content.firstElementChild.cloneNode(true);
    el.classList.toggle('boss',b.boss);
    q('.enemies').append(el);
    nodes.set(b,{el,tag:el.querySelector('.tag'),label:el.querySelector('.label'),meter:el.querySelector('.meter i')});
  }
  text(q('.stage b'),'0'+(game.station+1));
  text(q('.station'),STATIONS[game.station]);
  text(q('.stage small'),game.station?'FURNACE LINE':'CRYSTAL LINE');
  q('.crown').hidden=!game.station;
  lastHUD='';
}
function dispatch(){
  for(const e of game.events){
    if(e.type==='paused'||e.type==='won'||e.type==='dead')view.release();
    if(e.type==='reset')reset();
    // The combat clock freezes on the lethal hit, but the HUD keeps drawing.
    if(e.type==='dead')retryAt=performance.now()+1500;
    world.event(e,game);
    sound.event(e);
    if(e.type==='damage')flash(q('.wound'),[{opacity:1},{opacity:0}],375);
    if(e.type==='miss'){
      field.dataset.action='失误';
      flash(e.bot?nodes.get(e.bot).tag:title,[{translate:'-5px 0'},{translate:'5px 0'},{translate:'0 0'}],200);
    }
    if(e.type==='action'||e.type==='redirect'||e.type==='counter')field.dataset.action=e.action;
    if(e.type==='evade')field.dataset.contact='evade';
    if(e.type==='parry')field.dataset.contact='parry';
    if(e.type==='damage')field.dataset.contact='damage';
    if(e.type==='word'){
      field.dataset.result=e.perfect?'critical':'normal';
      result(e.word,e.perfect);
    }
    if((e.type==='word'||e.type==='openerImpact')&&e.bot.boss&&e.damage){
      const amount=q('.damage');
      if(e.opener!=='dive'){
        const [x,y]=world.screen(world.contact(e.bot));
        place(amount,x+world.width*.083,y);
      }
      text(amount,'−'+e.damage);
      flash(amount,[{opacity:1,marginTop:'0px'},{opacity:1,marginTop:'-22px',offset:.63},{opacity:0,marginTop:'-45px'}],565);
    }
  }
  game.events.length=0;
}
function updateStatus(){
  touch.update();
  const {mode,life,at,perfect,lock,slot,open,previous}=game;
  const waiting=mode==='dead'&&performance.now()<retryAt;
  const signature=[mode,waiting,game.barrier,game.scanned,at,perfect,life,lock?.word,open,slot?.action,slot?.danger?.id,game.executed,game.queue.length,!!game.cinematic,
    previous?.t,game.bots.map(b=>[b.hp,b.blocked,b.armored,b.stunnedUntil>game.time,!!b.attack?.miss,b.strike,isThreat(b,game.time)]).join()].join('|');
  if(signature===lastHUD)return;
  lastHUD=signature;
  Object.assign(field.dataset,{mode,open,typed:at,perfect,locked:lock?.word??'',
    queued:game.queue.length,executed:game.executed,cinematic:!!game.cinematic,completed:game.completed});
  const paused=mode==='paused';
  const roaming=game.walking||paused&&['explore','cleared'].includes(game.resumeMode);
  pause.hidden=mode!=='battle'&&!roaming&&!paused;
  q('.navigation').hidden=!game.walking&&mode!=='alert';
  q('.enemies').hidden=roaming||mode==='alert'||mode==='dead';
  q('.crown').hidden=!game.station||q('.enemies').hidden;
  text(q('.shield'),[game.barrier?'护盾 '+game.barrier:'',game.scanned?'攻击 +10%':''].filter(Boolean).join('　'));
  pause.setAttribute('aria-label',paused?'继续':'暂停');
  pause.querySelector('path').setAttribute('d',paused?'M7 4l12 8-12 8Z':'M8 5v14M16 5v14');
  q('.overlay').hidden=!paused&&mode!=='dead';
  text(q('.overlay'),paused?'暂停':'机体损毁');
  start.hidden=waiting||!['idle','intro','dead','won'].includes(mode);
  start.disabled=waiting||mode==='intro';
  text(start,mode==='won'?(touch.active()?'发车':game.station?'空格 · 再出发':'空格 · 下一站'):mode==='dead'?'重新挑战':'开始游戏');
  text(q('.armor b'),life);
  q('.armor div').setAttribute('aria-valuenow',life);
  q('.armor i').style.width=life+'%';
  q('.armor').classList.toggle('low',life<=30);
  if(game.station){
    const b=game.bots[0];
    text(q('.crown b'),b.hp+' / '+b.maxHP);
    text(q('.crown small'),!b.hp?'已击破':b.stunnedUntil>game.time?'震荡 · 眩晕':b.pattern.name);
    q('.crown-track').setAttribute('aria-valuenow',b.hp);
    q('.crown-track').setAttribute('aria-valuemax',b.maxHP);
    q('.crown-track i').style.width=q('.crown-track u').style.width=(b.hp/b.maxHP*100)+'%';
  }
  for(const [b,{el,tag,label,meter}] of nodes){
    el.hidden=!b.hp;
    if(!b.hp)continue;
    const chosen=lock===b,danger=isThreat(b,game.time);
    const hit=danger&&b.attack.pattern.count>1?' '+(b.attack.strike+1)+'/'+b.attack.pattern.count:'';
    const prefix=b.armored?'霸体 · ':'';
    text(label,b.blocked?(b.armored?'霸体 · 招架':'招架 · 破绽'):danger?prefix+b.attack.pattern.name+hit:
      b.attack?.miss?'闪避':chosen?'锁定':'');
    el.classList.toggle('armored',b.armored);
    el.classList.toggle('picked',chosen);
    el.classList.toggle('free',!!lock&&!chosen);
    el.classList.toggle('ready',danger);
    el.classList.toggle('failed',chosen&&!perfect);
    el.classList.toggle('miss',chosen&&!slot&&previous?.action==='失误');
    let offset=0;
    const chars=groupsFor(b.word).map((part,group)=>{
      const wrap=document.createElement('span');
      wrap.className='syllable part-'+group;
      if(chosen&&group<game.executed)wrap.classList.add('executed');
      else if(chosen&&group<game.typedGroups)wrap.classList.add('queued');
      for(const ch of part){
        const i=offset++,span=document.createElement('span');
        span.textContent=ch;
        span.className=!lock&&open&&!i?'initial':chosen&&i<at?'typed':chosen&&i===at?'current':'';
        wrap.append(span);
      }
      return wrap;
    });
    tag.replaceChildren(...chars);
    tag.setAttribute('aria-label',b.word+(chosen?'，已锁定，已输入 '+at+' 个字母':''));
    meter.style.width=(b.hp/b.maxHP*100)+'%';
  }
  next.hidden=!(lock&&slot);
  if(!next.hidden){
    text(cap,game.expected.toUpperCase());text(actionLabel,slot.action);
    if(lastSlot!==slot)flash(cap,[{transform:'scale(.8)'},{transform:'none'}],105);
  }
  lastSlot=slot;
  q('.prompt').classList.toggle('bad',!perfect);
  if(mode==='cleared'||mode==='return'){text(title,'战斗胜利');text(detail,game.completed+' 词');}
  else if(lock){
    text(title,'锁定 · '+lock.name);
    text(detail,game.queue.length?'蓄势 · '+game.queue.length+' 拍':
      slot?(perfect?'零失误':'本词无暴击'):'连击');
  }else{
    text(title,slot?game.living.length>1?'选择目标':'目标就绪':previous?.action==='失误'?'选择目标':'收剑');
    text(detail,slot?slot.danger?(slot.escape?'闪避 · ':'格挡 · ')+slot.danger.name:game.living.map(b=>b.word[0].toUpperCase()).join('  /  '):'蓄势');
  }
}
const nav=q('.navigation'),keys=q('.keys'),notice=q('.notice');
const dossier=q('.dossier');
let markerLimit,markerTop;
window.addEventListener('resize',()=>{markerLimit=markerTop=null;});
const progress=document.createElement('span');
progress.setAttribute('role','progressbar');
function showDevice(node){
  if(!node){
    if(dossier.hasAttribute('data-device')){
      dossier.removeAttribute('data-device');
      dossier.setAttribute('aria-hidden','true');
    }
    return;
  }
  if(dossier.dataset.device===node.id)return;
  dossier.dataset.device=node.id;
  text(q('.dossier small'),STATIONS[game.station]+'　/　设备 '+node.code);
  text(q('#device-title'),node.name);
  text(q('.purpose'),node.use);
  text(q('.dossier blockquote'),node.log);
  text(q('.benefit'),node.result);
  dossier.setAttribute('aria-hidden','false');
}
const markers=[{id:'line',x:0,z:LINE,name:'警戒区'},...devices,...furnace,...summit,{id:'cart',...cartStop}].map(node=>{
  const el=document.createElement('div');
  el.className='waypoint '+node.id;
  const label=document.createElement('span');
  el.append(label);nav.append(el);
  return {node,el,label};
});
const point=new Vector3();
function guideCart(el,label){
  const {camera,width:w,height:h}=world;
  const pilot=game.hero,near=byCart(game);
  const dx=cartStop.x-pilot.x,dz=cartStop.z-pilot.z;
  const distance=Math.ceil(Math.hypot(dx,dz));
  text(label,near?(touch.active()?'上车':'E　上车'):'矿车 · '+distance+' m');
  el.classList.toggle('near',near);
  el.hidden=false;
  point.set(cartStop.x,cartStop.h+.49,cartStop.z).project(camera);
  // Behind the lens perspective mirrors the sign. Use the pilot's
  // compass bearing instead, keeping the arrow on the correct edge.
  const edge=Math.abs(point.z)>1||Math.abs(point.x)>.83||Math.abs(point.y)>.76;
  if(edge){
    const angle=Math.atan2(dx,-dz)-game.roam.yaw;
    const x=Math.sin(angle),y=Math.cos(angle);
    const scale=Math.max(Math.abs(x),Math.abs(y));
    point.set(.81*x/scale,.65*y/scale,0);
    el.style.setProperty('--bearing',angle+'rad');
  }
  el.classList.toggle('offscreen',edge);
  const offset=near&&touch.active()?0:25;
  place(el,clamp((1+point.x)*w/2,80,w-80),clamp((1-point.y)*h/2-offset,108,h*.79));
}
function navigate(){
  const r=game.roam,h=game.hero;
  const alert=game.mode==='alert';
  const {camera,width:w,height}=world;
  keys.classList.toggle('gone',r.moved||alert);
  if(!r.moved){
    const [x,y]=world.screen(point.copy(world.hero.root.position).setY(1.69));
    place(keys,x,y);
  }
  const entry=r.opener==='dive'?'绞索斩':r.opener==='turret'?'震荡弹 · 发射':'警戒 · 接敌';
  text(notice,alert?entry:r.ride?(r.ride.down?'滑索下行':'滑索上行'):r.notice?.interrupted?'操作中断':r.notice?.node.result??'');
  showDevice(r.near);
  if(!r.operation&&progress.isConnected)progress.remove();
  const taken=[];
  for(const {node:n,el,label} of markers){
    if(n.id==='cart'){
      if(game.mode==='cleared')guideCart(el,label);
      else el.hidden=true;
      continue;
    }
    if(game.mode==='cleared'){el.hidden=true;continue;}
    const zone=n.id==='line',near=r.near===n;
    if(r.ride||(zone?r.high:!r.nodes.includes(n))){el.hidden=true;continue;}
    const beacon=near&&touch.active();
    if(beacon&&world.terminal)point.copy(world.terminal);
    else if(beacon)point.set(n.x,(n.y??0)+.12,n.z);
    else point.set(n.x,zone?4.45:n.y?n.y+3.36:4.83,n.z);
    point.project(camera);
    const extent=touch.active()&&w<height&&!near?1.7:1;
    const outside=Math.abs(point.z)>1||Math.abs(point.x)>extent||Math.abs(point.y)>.86;
    el.classList.toggle('near',near);
    el.hidden=alert||r.used.has(n.id)||!near&&(outside||!!r.near);
    if(near&&outside&&!beacon)point.set(0,-.51,0);
    if(el.hidden)continue;
    const active=r.operation?.node===n;
    label.hidden=active;
    if(active){
      const u=deviceProgress(r),percent=Math.floor(u*100);
      if(progress.parentNode!==el){
        progress.setAttribute('aria-label',n.name);
        el.append(progress);
      }
      text(progress,n.steps[u<.22?0:u<.72?1:2]+'　'+percent+'%');
      progress.setAttribute('aria-valuenow',percent);
      progress.style.setProperty('--progress',u);
    }else{
      const dist=Math.ceil(Math.hypot(h.x-n.x,h.z-n.z));
      text(label,(near&&!touch.active()?'E　':'')+n.name+(near?'':' · '+dist+' m'));
    }
    if(beacon){
      const x=clamp((1+point.x)*w/2,76,w-76),y=clamp((1-point.y)*height/2,115,height-48);
      dossier.classList.toggle('west',x>w*.55);
      place(el,x,y);
      continue;
    }
    const stacked=near&&w<=height;
    const margin=near?clamp(.023*Math.min(w,height),14,24)*5:70;
    const right=near&&!stacked?(markerLimit??=dossier.offsetLeft):w;
    const x=clamp((1+point.x)*w/2,margin,right-margin);
    let y=clamp((1-point.y)*height/2-(zone?0:26),Math.min(103,height*.19),height*.74);
    if(touch.active())y=Math.max(y,(markerTop??=q('.armor').getBoundingClientRect().bottom)+43);
    if(stacked)y=height*.77;
    for(let i=0;i<taken.length;i++){
      if(taken.some(([a,b])=>Math.abs(a-x)<137&&Math.abs(b-y)<54))y+=54;
    }
    if(y>height-48&&!near){el.hidden=true;continue;}
    taken.push([x,y]);place(el,x,y);
  }
}
function project(){
  if(game.mode==='idle'||game.mode==='intro')return;
  if(game.mode==='alert'&&game.roam.opener==='dive'&&game.roam.impacted){
    const [x,y]=world.screen(world.contact(game.bots[0],true));
    place(q('.damage'),x+world.width*.083,y);
  }
  if(!nav.hidden){navigate();return;}
  if(q('.enemies').hidden)return;
  const {width:w,height:h}=world;
  // On the compact layout the health bar moves above the enemy heads.
  const mobile=touch.active();
  const occupied=(mobile?touchBounds:hudBounds).map(el=>{
    const {left,bottom,width,height}=el.getBoundingClientRect();
    return {x:left+width/2,bottom,w:width,h:height};
  });
  if(game.mode==='battle')occupied.push(world.visorBounds());
  // The touch HUD has already resolved landscape cutouts via CSS env().
  const [stage,,tools]=occupied;
  const edge=mobile?Math.max(stage.x-stage.w/2,w-tools.x-tools.w/2):6;
  const top=mobile?tools.bottom-tools.h:5;
  const floor=game.station?q('.crown').getBoundingClientRect().bottom+8:top;
  const limit=mobile?Math.min(h,q('.prompt').getBoundingClientRect().top):h;
  for(const [b,{el}] of nodes){
    if(!b.hp)continue;
    const [x,y]=world.head(b);
    const seat=seatWord(x,y,el.offsetWidth,el.offsetHeight,w,limit,floor,occupied,edge);
    occupied.push(seat);
    place(el,seat.x,seat.bottom);
  }
  if(!next.hidden){
    const [x,y]=world.keyPosition(game);
    const key=cap.offsetHeight,below=key/2+9+actionLabel.offsetHeight;
    const seat=seatWord(x,y+below+6,Math.max(key,actionLabel.offsetWidth),key/2+below,
      w,mobile?limit:h-clamp(.15*h,62,146),floor,occupied,edge);
    place(next,seat.x,seat.bottom-below);
  }
  const r=game.previous;
  const ratio=game.open||!r?1:clamp((game.time-r.t)/r.duration,0,1);
  pace.style.transform='scaleX('+ratio+')';
}
function sync(){
  const t=performance.now();
  const delta=document.hidden?0:Math.max(0,t-last);
  last=t;
  game.step(delta);
  dispatch();
  return delta;
}
function draw(){
  // Match the reel on 60 Hz displays instead of immediately halving its
  // cadence. Keep the quiet title capped on high-refresh displays.
  if(document.hidden||game.mode==='idle'&&!world.snap&&performance.now()-last<(world.reduced?32:14)){
    requestAnimationFrame(draw);return;
  }
  const dt=sync();
  world.update(game,dt);
  updateStatus();
  project();
  requestAnimationFrame(draw);
}
function run(){
  // Request from the original trusted gesture, not the delayed replay
  // after a shader warm-up. The same applies to retries and rail travel.
  if(!startRequested)view.capture();
  sound.unlock();
  if(!ready){startRequested=true;return;}
  startRequested=false;
  if(game.mode==='won')game.depart();
  else if(game.mode==='dead'&&!start.disabled)game.start();
  else if(game.mode==='idle'){
    last=performance.now();
    game.start(0,{intro:!world.reduced,exploration:true});
  }
  dispatch();updateStatus();
}
function toggle(){
  if(!ready)return;
  if(game.mode==='paused')view.capture();
  sync();
  game.pause();dispatch();updateStatus();
}
function interact(target){
  sync();
  if(!game.walking||target&&target!==(byCart(game)?'cart':game.roam.near?.id))return;
  game.interact();dispatch();updateStatus();project();
}
function input(letter,valid){
  sound.unlock();
  sync();
  if(!valid||valid())game.input(letter);
  dispatch();updateStatus();project();
}
// Pick at finger-down, confirm at finger-up. The camera may move under
// the finger, but the tap must never transfer to another letter or word.
function battleTap(x,y){
  if(!game.open)return;
  const contains=(el,pad)=>{
    const b=el.getBoundingClientRect();
    return x>=b.left-pad&&x<=b.right+pad&&y>=b.top-pad&&y<=b.bottom+pad;
  };
  const {lock,at,completed}=game;
  let letter=game.expected;
  if(lock){
    if(next.hidden||!contains(next,8))return;
  }else{
    const living=game.living;
    const bot=living.find(b=>contains(nodes.get(b).el,5))??world.pickFoe(x,y,living)??autoTarget(game);
    if(!bot)return;
    letter=bot.word[0];
  }
  return ()=>input(letter,()=>game.lock===lock&&game.at===at&&game.completed===completed);
}
volume.onclick=()=>{
  sound.setEnabled(!sound.enabled);
  volume.setAttribute('aria-pressed',sound.enabled);
};
pause.onclick=toggle;
start.onclick=run;
document.addEventListener('keydown',e=>{
  if(e.isComposing||e.repeat||e.altKey||e.metaKey||e.ctrlKey)return;
  if(game.mode==='idle'&&(e.code==='Space'||e.key==='Enter')&&!e.target.closest('button')){
    e.preventDefault();run();return;
  }
  if(e.code==='Space'&&game.mode==='won'){e.preventDefault();run();return;}
  if(e.key==='Escape'){e.preventDefault();toggle();return;}
  if(game.walking){
    if(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','KeyE'].includes(e.code)){
      e.preventDefault();
      if(e.code==='KeyE'){interact();return;}
      sync();
      if(game.walking)game.roam.keys.add(e.code);
    }
    return;
  }
  if(!/^[a-zA-Z]$/.test(e.key)||!game.open)return;
  e.preventDefault();
  // The current word accepts pretyping. The simulation alone releases actions.
  input(e.key.toLowerCase());
});
document.addEventListener('keyup',e=>{
  // Even a tap shorter than one rendering frame must interrupt the operation.
  if(game.roam.operation&&game.roam.keys.has(e.code))sync();
  game.roam.keys.delete(e.code);
});
window.addEventListener('blur',()=>game.roam.keys.clear());
document.addEventListener('visibilitychange',()=>{
  sound.setHidden(document.hidden);
  if(document.hidden&&(game.mode==='battle'||game.walking))toggle();
  last=performance.now();
});
window.addEventListener('resize',()=>world?.resize());

async function boot(){
  const reel=new TitleReel(q('.poster'));
  reel.start();
  await nextFrame();
  const consolePanel=new FlightConsole(start);
  field.dataset.mode='idle';
  await nextFrame();
  await nextFrame();
  world=new World(q('canvas'));
  world.pipeline.grade.panel=consolePanel;
  consolePanel.resize();
  await world.pipeline.compileOpening();
  dispatch();
  world.update(game,0);
  await reel.reveal(world,game,field);
  // Avoid competing with the cover video and sky on cold connections.
  // An early start gesture still unlocks audio and starts loading directly.
  sound.prepare();
  ready=true;
  last=performance.now();
  updateStatus();
  if(startRequested)run();
  draw();
}
boot();
