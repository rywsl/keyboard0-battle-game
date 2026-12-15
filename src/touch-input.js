import {byCart} from './exploration.js';
import {stickVector} from './motion.js';
import {isThreat} from './combat.js';

export function autoTarget(game){
  let nearest=null,attacker=null,range=Infinity;
  for(const bot of game.living){
    const d=Math.hypot(bot.position.x-game.hero.x,bot.position.z-game.hero.z);
    if(d<range){nearest=bot;range=d;}
    if(isThreat(bot,game.time)&&!bot.attack.miss&&
      (!attacker||bot.attack.contact<attacker.attack.contact))attacker=bot;
  }
  return attacker??nearest;
}

export function touchInput(field,game,{view,sync,interact,battleTap}){
  const pad=field.querySelector('.stick'),knob=pad.querySelector('i');
  let stick=null,look=null,tap=null;
  const walking=()=>game.walking&&!game.roam.ride;
  const active=()=>field.classList.contains('touch');
  if(matchMedia('(pointer: coarse)').matches)field.classList.add('touch');

  function steer(e){
    const x=(e.clientX-stick.x)/stick.radius,y=(e.clientY-stick.y)/stick.radius;
    if(!pad.classList.contains('held')){
      if(Math.hypot(x,y)*stick.radius<4)return;
      pad.classList.add('held');
    }
    const scale=stick.radius*.8/Math.max(1,Math.hypot(x,y));
    knob.style.transform='translate('+x*scale+'px,'+y*scale+'px)';
    const next=stickVector(x,y);
    game.roam.stick=next;
    pad.classList.toggle('boost',!!next?.sprint);
  }
  function center(){
    stick=null;
    game.roam.stick=null;
    knob.style.transform='';
    pad.classList.remove('held','boost');
  }
  function reset(){
    if(stick)center();
    look=tap=null;
  }
  field.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse')return;
    // A touch on a hybrid device can precede the start button's click.
    if(!active()){
      field.classList.add('touch');
      view.release();
    }
    if(e.target.closest('button'))return;
    const id=e.pointerId;
    if(game.mode==='battle'||e.target.closest('.waypoint.near')){
      if(tap)return;
      let commit;
      if(game.mode==='battle')commit=battleTap(e.clientX,e.clientY);
      else if(walking()&&!game.roam.operation){
        const target=byCart(game)?'cart':game.roam.near?.id;
        if(target)commit=()=>interact(target);
      }
      if(commit){
        tap={id,x:e.clientX,y:e.clientY,start:e.timeStamp,mode:game.mode,commit};
        field.setPointerCapture(id);
      }
      return;
    }
    if(!walking())return;
    // Only the first left-side contact owns movement. A second thumb
    // can look anywhere, even crossing back over this half of the glass.
    if(!stick&&e.clientX<field.clientWidth/2){
      pad.hidden=false;
      stick={id,x:e.clientX,y:e.clientY,radius:pad.offsetWidth/2};
      pad.style.transform='translate3d('+stick.x+'px,'+stick.y+'px,0)';
    }else{
      if(look)return;
      look={id,x:e.clientX,y:e.clientY};
    }
    field.setPointerCapture(id);
  });
  field.addEventListener('pointermove',e=>{
    if(e.pointerId===tap?.id&&moved(e))tap=null;
    if(!walking())return;
    if(e.pointerId===stick?.id)steer(e);
    if(e.pointerId===look?.id){
      view.turn(e.clientX-look.x,e.clientY-look.y);
      look.x=e.clientX;look.y=e.clientY;
    }
  });
  function moved(e){return Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>12;}
  function end(e){
    if(e.pointerId===tap?.id){
      const valid=e.type==='pointerup'&&!moved(e)&&e.timeStamp-tap.start<550;
      const {commit}=tap;
      tap=null;
      if(valid)commit();
    }
    if(e.pointerId===look?.id)look=null;
    if(e.pointerId===stick?.id){
      if(game.roam.stick&&game.roam.operation)sync();
      center();
    }
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(event,end);
  window.addEventListener('blur',reset);
  window.addEventListener('resize',reset);
  field.addEventListener('contextmenu',e=>{if(active())e.preventDefault();});

  function update(){
    if(!walking()&&(stick||look))reset();
    if(tap&&tap.mode!==game.mode)tap=null;
  }
  return {active,update};
}
