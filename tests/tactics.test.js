import test from 'node:test';
import assert from 'node:assert/strict';
import {Combat} from '../src/combat.js';

const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const type=(g,s)=>{for(const c of s)assert.ok(g.input(c));};
const events=(g,t)=>g.events.filter(e=>e.type===t);
function encounter(station=0,roll=0){
  const g=new Combat(()=>.31,()=>roll);
  g.start(station);
  return g;
}

test('pursuit accelerates per role, not during a released attack or knockback',()=>{
  for(const id of [0,1,2,3]){
    const g=encounter(id===3?1:0);
    // A clear lane, with no allied separation impulse or early armoured move.
    const b=g.bots.find(b=>b.id===id);
    g.bots=[b];b.due=3000;
    const speed=t=>{
      g.step(t-g.time);
      const before={...b.position};
      g.step(10);
      return dist(before,b.position)*100;
    };
    const first=speed(380),later=speed(1400),full=speed(1900);
    assert.ok(first<later&&later<=full+1e-6,b.role);
    const before=b.pursuit;
    b.kickX=-6;g.step(60);
    assert.ok(b.pursuit<before);
    g.step(2800-g.time);
    assert.equal(b.pursuit,0);
  }
});

test('one draw per swing; facing, flank and space change the actual response',()=>{
  for(const [key,roll,action] of [['',0,'招架'],['p',.3,'闪避'],['p',.96,'招架']]){
    const g=encounter();let draws=0;
    g.roll=()=>{draws++;return roll;};
    type(g,key);g.step(1800);
    for(let i=0;i<12;i++){g.plan();assert.equal(g.slot.action,action);}
    type(g,key?'ro':'pro');
    assert.equal(g.inFlight.action,action);
    g.step(200);
    assert.equal(draws,1);
    assert.equal(g.life,100);
  }
});

test('a side escape spends one syllable, leaves the attack on the old line and produces no hit or counter',()=>{
  const g=encounter(),[attacker,,owner]=g.bots;
  type(g,'p');g.step(1800);
  const at={x:g.hero.x,z:g.hero.z};
  type(g,'ro');assert.deepEqual(attacker.attack.miss,at);
  g.step(85);
  const mid={...g.hero};
  assert.ok(dist(at,mid)>.9&&dist(at,mid)<2.6);
  g.pause();g.step(2500);assert.deepEqual(g.hero,mid);g.pause();
  g.step(115);
  assert.equal(events(g,'enemyContact')[0].evaded,true);
  assert.equal(events(g,'evade').length,1);
  assert.ok(dist(g.hero,at)>2.5&&dist(g.hero,attacker.position)>3);
  assert.equal(g.life,100);assert.equal(g.expected,'t');assert.equal(g.lock,owner);
  g.step(220);
  for(const name of ['counter','parry','hit'])assert.equal(events(g,name).length,0);
  type(g,'tect');g.step(250);
  assert.equal(events(g,'hit').length,1);assert.equal(events(g,'hit')[0].bot,owner);
  assert.equal(owner.hp,148);assert.equal(attacker.hp,230);
  assert.equal(g.completed,1);
});

test('a redirected beat can evade, but walking, incomplete letters and errors cannot',()=>{
  for(const part of ['p','pr','prx','pro']){
    const g=encounter();
    type(g,'p');g.step(1660);
    for(const c of part.slice(1))g.input(c);
    g.step(340);
    assert.equal(g.life,part==='pro'?100:85);
    assert.equal(events(g,'evade').length,part==='pro'?1:0);
    assert.equal(events(g,'enemySwing').length,1);
    assert.equal(events(g,'enemyContact').length,1);
    if(part==='pro')assert.equal(events(g,'redirect')[0].action,'闪避');
  }
});

test('finishing syllable dodge defers one hit and one heal; never reuses it for another defense',()=>{
  const g=encounter(1,.995),b=g.bots[0];
  b.word='flight';g.life=50;g.step(1800);
  type(g,'flight');g.step(200);
  assert.equal(events(g,'evade').length,1);
  assert.equal(g.life,50);assert.equal(g.completed,0);assert.equal(g.executed,1);
  assert.equal(g.input('v'),false);assert.equal(b.hp,1380);
  g.step(120);
  assert.equal(g.previous.action,'终结斩');assert.equal(g.executed,1);
  g.step(g.inFlight.hitAt-g.time-1);
  assert.equal(g.life,50);assert.equal(events(g,'hit').length,0);
  g.step(1);assert.equal(g.life,60);assert.equal(g.completed,1);
  assert.equal(b.hp,1298);assert.equal(events(g,'word').length,1);
});

test('hits transfer momentum over multiple ticks; successive hits chase instead of resetting to spawn',()=>{
  const g=encounter(),b=g.bots[0],start={...g.hero};
  type(g,'a');g.step(168);
  const contact={...b.position};
  g.step(55);
  const first=dist(contact,b.position);
  assert.ok(first>.16);
  g.step(65);assert.ok(dist(contact,b.position)>first+.09);
  type(g,'bility');g.step(950);
  assert.ok(dist(start,g.hero)>3&&dist(contact,b.position)>2);
  assert.equal(events(g,'hit').length,4);
  assert.ok(Math.hypot(b.kickX,b.kickZ)>2);
});

test('rift armor absorbs displacement, not damage; the committed slash survives a phase transition',()=>{
  const g=encounter(1),b=g.bots[0];
  g.step(1120);assert.ok(b.armored);
  b.hp=901;type(g,'vic');g.step(170);
  assert.equal(b.hp,889);assert.equal(events(g,'hit')[0].armored,true);
  assert.equal(Math.hypot(b.kickX,b.kickZ),0);
  assert.equal(b.attack.move,'rift');assert.equal(b.pattern.moves[0],'wing');
  g.step(710);
  assert.equal(events(g,'enemyContact')[0].attack.move,'rift');
  assert.equal(g.life,70);assert.ok(!b.armored);
  g.step(200);type(g,'to');g.step(150);
  assert.ok(Math.hypot(b.kickX,b.kickZ)>0);
});

test('armor holds across the entire overload string; a trapped pilot braces, a lethal cut still wins',()=>{
  const g=encounter(1),b=g.bots[0];
  b.hp=414;g.phase(b);
  for(const t of [10,520,610,850,1040,1270,1480]){
    g.step(t-g.time);assert.equal(b.armored,true);
  }
  g.step(10);assert.equal(b.armored,false);
  assert.deepEqual(events(g,'enemyContact').map(e=>e.attack.move),['surge','surge','rupture']);
  const corner=encounter(1),boss=corner.bots[0];
  corner.step(1800);
  Object.assign(corner.hero,{x:4.05,z:3.65});
  Object.assign(boss.position,{x:2,z:1.6});
  type(corner,'vic');assert.equal(corner.inFlight.action,'招架');
  corner.step(200);assert.equal(corner.life,100);assert.ok(boss.blocked);
  const kill=encounter(1),target=kill.bots[0];
  kill.step(1150);target.hp=1;target.word='flight';
  type(kill,'flight');kill.step(200);
  assert.equal(target.hp,0);assert.ok(!target.armored);assert.ok(kill.cinematic);
  kill.step(1500);assert.equal(events(kill,'enemyContact').length,0);
});

test('movement is independent of render rate, bounded, and resets on retry',()=>{
  for(const station of [0,1]){
    const a=encounter(station),b=encounter(station);
    const spawn={...a.hero};
    type(a,a.bots[0].word);type(b,b.bots[0].word);
    a.step(10000);
    for(let i=0;i<1000;i++){
      b.step(10);
      for(const p of [b.hero,...b.living.map(bot=>bot.position)]){
        assert.ok(Math.abs(p.x)<=(station?4.05:5.65)&&p.z>=-5.35&&p.z<=3.65);
      }
    }
    assert.deepEqual(a.hero,b.hero);
    assert.deepEqual(a.bots.map(b=>b.position),b.bots.map(b=>b.position));
    assert.equal(a.mode,'dead');
    a.start();assert.deepEqual(a.hero,spawn);
  }
});
