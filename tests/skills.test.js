import test from 'node:test';
import assert from 'node:assert/strict';
import {Combat,PHASES} from '../src/combat.js';

// Measure contacts on the game clock with enough test HP to survive 10 cycles.
// Exclude the grace period, but include recoil, windup and all intra-combo gaps.
function measure(g,period,damage){
  g.life=10000;
  const first=Math.min(...g.living.map(b=>b.due));
  // Sample at 5 ms to land exactly on scaled deadlines such as 3125.
  const until=first+10*period-1;
  for(let t=0;t<until;t+=5)g.step(Math.min(5,until-t));
  assert.equal(10000-g.life,10*damage);
  const contacts=g.events.filter(e=>e.type==='enemyContact');
  for(const [i,{attack:a,t}] of contacts.entries()){
    assert.equal(a.contact,t);
    assert.ok(a.start<a.swing&&a.contact-a.swing===270);
    if(i)assert.ok(t-contacts[i-1].t>=430,'overlapping parry windows');
  }
  g.step(1);
  assert.equal(g.events.at(-1).type,'damage');
  return contacts;
}

test('outpost attack frequency is 2/3 for every guard, pair and trio with unchanged damage',()=>{
  for(const ids of [[0],[1],[2],[0,1],[1,2],[0,2],[0,1,2]]){
    const g=new Combat();g.start();
    for(const b of g.bots)if(!ids.includes(b.id))b.hp=0;
    g.spaceGuards();
    const hits=measure(g,[0,3000,4500,6075][ids.length],30*ids.length);
    if(ids.length===3){
      assert.deepEqual(hits.slice(0,7).map(e=>[e.t,e.attack.move,e.attack.pattern.damage]),[
        [2000,'thrust',15],[3125,'thrust',15],[4025,'pulse',10],[4715,'pulse',10],
        [5405,'pulse',10],[6050,'quake',30],[8075,'thrust',15]]);
    }
    const openers=hits.filter(e=>!e.attack.strike).map(e=>e.bot.id);
    assert.deepEqual(openers,Array(10).fill(ids).flat());
    for(const id of ids)assert.equal(hits.filter(e=>e.bot.id===id).length,10*[2,3,1][id]);
  }
});

test('boss combos sustain 20, 25 and 30 DPS with independent contacts',()=>{
  for(const [i,hp] of [1380,897,414].entries()){
    const g=new Combat();g.start(1);
    const b=g.bots[0];b.hp=hp;g.phase(b);
    assert.equal(b.pattern,PHASES[i]);
    const hits=measure(g,[1500,1200,1500][i],[30,30,45][i]);
    assert.equal(hits.length,10*(i+1));
    assert.deepEqual(hits.slice(0,i+1).map(e=>e.attack.move),
      [['rift'],['wing','wing'],['surge','surge','rupture']][i]);
  }
});

test('a parry stops only its own hit, not the second thrust or the next guard',()=>{
  const g=new Combat();g.start();
  g.step(1800);
  for(const c of 'pro')g.input(c);
  g.step(1325);
  assert.equal(g.life,85);
  g.step(900);
  assert.deepEqual(g.events.filter(e=>e.type==='enemyContact').map(e=>[e.bot.id,e.blocked,e.t]),
    [[0,true,2000],[0,false,3125],[1,false,4025]]);
  assert.equal(g.life,75);
  assert.equal(g.lock.word,'protect');
});

test('late inputs still parry each overload hit when there is no time to clear the arc',()=>{
  const g=new Combat();g.start(1);
  const b=g.bots[0];b.hp=414;g.phase(b);
  for(const part of ['vic','to','ry']){
    g.step(b.due-g.time-60);
    for(const c of part)assert.ok(g.input(c));
    g.step(170);
  }
  for(const type of ['enemySwing','enemyContact','parry','counter'])
    assert.equal(g.events.filter(e=>e.type===type).length,3);
  assert.equal(g.life,100);
  assert.equal(g.completed,1);
  assert.equal(b.hp,414-82-3*18);
});

test('threshold during a swing resolves the old move once, then opens the new combo at hit one',()=>{
  const g=new Combat();g.start(1);
  const b=g.bots[0];
  g.step(1850);b.hp=800;g.phase(b);
  g.step(150);
  assert.equal(g.life,70);
  g.step(b.due-g.time);
  assert.equal(g.life,55);
  const moves=g.events.filter(e=>e.type==='enemyContact').map(e=>[e.attack.move,e.attack.strike]);
  assert.deepEqual(moves,[['rift',0],['wing',0]]);
});

test('no damage during the opening grace period, then lethal without inputs in both stations',()=>{
  for(const station of [0,1]){
    const g=new Combat();g.start(station);g.step(1999);
    assert.equal(g.life,100);
    g.step(1);assert.equal(g.life,station?70:85);
    const lethal=station?6500:8075;
    g.step(lethal-g.time-1);
    assert.equal(g.mode,'battle');
    g.step(1);
    assert.equal(g.mode,'dead');
    assert.equal(g.time,lethal);
  }
});
