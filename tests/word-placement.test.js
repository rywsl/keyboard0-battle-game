import test from 'node:test';
import assert from 'node:assert/strict';
import {seatWord} from '../src/word-placement.js';

test('touch targets stay clear of landscape cutouts on either side',()=>{
  for(const x of [-10,0,840,920]){
    const seat=seatWord(x,220,66,81,844,330,9,[],56);
    assert.ok(seat.x>=89&&seat.x<=844-89);
  }
});

test('overhead words separate at the top edge of an execution close-up',()=>{
  for(const [width,height,w,h] of [[1280,720,151,90],[320,500,76,54],[667,375,112,58]]){
    for(const x of [0,width*.6,width]){
      const seats=[];
      for(let i=0;i<3;i++){
        const seat=seatWord(x+i*8,20+i*12,w,h,width,height,5,seats);
        assert.ok(seat.x>=w/2&&seat.x<=width-w/2&&seat.bottom>=h+5&&seat.bottom<=height);
        assert.ok(seats.every(r=>Math.abs(r.x-seat.x)>=w+5||Math.abs(seat.bottom-r.bottom)>=h+5));
        seats.push(seat);
      }
    }
  }
});
