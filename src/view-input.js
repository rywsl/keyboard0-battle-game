// The lock belongs to the play session, not to a camera shot. Only the
// exploration camera consumes relative motion; no deltas survive a cut.
export function viewInput(field,game,toggle){
  const ownsMouse=()=>document.pointerLockElement===field;
  let wanted=false,held=false,pending=false;
  const failed=()=>{pending=false;};
  function capture(){
    if(field.classList?.contains('touch'))return;
    wanted=true;
    if(ownsMouse()||pending||!field.requestPointerLock)return;
    pending=true;
    try{
      // Some browsers return void and signal failure only via the event.
      // A grant can be lost again before pointerlockchange runs. Record
      // ownership at promise settlement as well as on the legacy event.
      field.requestPointerLock()?.then(()=>{if(ownsMouse()&&wanted)held=true;},failed);
    }catch{failed();}
  }
  function release(){
    // A quick resume can precede the queued change for this release.
    // Retire the old ownership now, not in that later notification.
    wanted=held=false;
    if(ownsMouse())document.exitPointerLock();
  }
  document.addEventListener('pointerlockerror',failed);
  document.addEventListener('pointerlockchange',()=>{
    pending=false;
    if(ownsMouse()){
      held=true;
      if(!wanted)release();
      return;
    }
    // Native Escape can be consumed by the browser, with no keydown.
    // Ignore releases requested by pause, defeat and station completion.
    const lost=held&&wanted;
    held=false;
    if(lost){
      wanted=false;
      if(game.walking||game.mode==='battle')toggle();
    }
  });
  function turn(dx,dy){
    if(!game.walking||game.roam.ride)return;
    const r=game.roam;
    r.yaw+=dx*.005;
    r.pitch=Math.max(-.6,Math.min(.76,r.pitch+dy*.003));
  }
  document.addEventListener('mousemove',e=>{if(ownsMouse())turn(e.movementX,e.movementY);});
  field.addEventListener('click',e=>{
    if(e.target.closest('button'))return;
    if(game.mode==='paused')toggle();
    // Escape during an uninterruptible shot releases the pointer too.
    // Wait for a new gesture, and don't reprompt after a denied request.
    else if(!wanted&&(game.walking||game.mode==='battle'))capture();
  });
  // An unsupported or denied lock leaves the cursor visible and the old
  // left-button drag usable. Never consume both pointermove and mousemove.
  field.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&!ownsMouse()&&game.walking&&e.button===0&&!e.target.closest('button')){
      field.setPointerCapture(e.pointerId);
    }
  });
  field.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse'&&!ownsMouse()&&field.hasPointerCapture(e.pointerId))turn(e.movementX,e.movementY);
  });
  return {capture,release,turn};
}
