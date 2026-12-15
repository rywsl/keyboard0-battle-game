import test from 'node:test';
import assert from 'node:assert/strict';
import {viewInput} from '../src/view-input.js';
import {Combat} from '../src/combat.js';

// Pointer lock takes effect before the corresponding DOM event is delivered.
// Exercise a quick resume and immediate native loss in both walking modes.
for(const mode of ['explore','cleared'])test(mode+': queued lock events do not swallow or repeat pause',async t=>{
  const doc=globalThis.document=new EventTarget();
  t.after(()=>{delete globalThis.document;});
  const field=new EventTarget(),game=new Combat();
  game.enter(mode);
  const view=viewInput(field,game,()=>game.pause());
  const notify=()=>doc.dispatchEvent(new Event('pointerlockchange'));
  doc.exitPointerLock=()=>{doc.pointerLockElement=null;};
  field.requestPointerLock=async()=>{doc.pointerLockElement=field;};
  view.capture();notify();
  game.pause();view.release();
  // Resume before the old unlock notification reaches the page.
  let grant;
  field.requestPointerLock=()=>new Promise(resolve=>{
    grant=()=>{doc.pointerLockElement=field;resolve();};
  });
  game.pause();view.capture();notify();
  assert.equal(game.mode,mode);
  grant();await Promise.resolve();
  // Lose the new lock before the browser delivers either change event.
  doc.exitPointerLock();notify();notify();
  assert.equal(game.mode,'paused');
});
