import test from 'node:test';
import assert from 'node:assert/strict';
import {freightRun} from '../src/motion.js';

test('freight crosses in both directions with empty track between services',()=>{
  const train=freightRun(4),back=freightRun(18);
  assert.equal(train.x,0);
  assert.equal(train.direction,1);
  assert.equal(back.direction,-1);
  assert.equal(Math.abs(back.x),0);
  assert.equal(freightRun(11).visible,false);
  assert.equal(freightRun(27).visible,false);
  for(const t of [2,18,33]){
    const a=freightRun(t),b=freightRun(t+.25);
    assert.ok(a.visible&&b.visible);
    assert.equal(b.x-a.x,a.direction*3);
    assert.deepEqual(freightRun(t+32),a);
  }
});
