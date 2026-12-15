import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Combat,PHASES} from '../src/combat.js';
import {RAIL} from '../src/motion.js';
import {byCart} from '../src/exploration.js';
import {GROUPS,groupsFor} from '../src/syllables.js';
import words from '../src/lexicon.json' with {type:'json'};

function until(g,p,max=12000){for(let i=0;!p()&&i<max;i+=10)g.step(10);assert.ok(p(),'condition timed out '+g.time);}
function rideToNext(g){
  until(g,()=>g.mode==='cleared');
  g.roam.keys.add('KeyW');
  until(g,()=>byCart(g),3200);
  assert.ok(g.interact());
  assert.equal(g.mode,'return');
  until(g,()=>g.mode==='won');
  g.depart();g.step(RAIL.ride);
}
function playWord(g,miss=false){
  until(g,()=>g.open);
  const word=g.living[0].word,completed=g.completed;
  for(let i=0;i<word.length;i++){
    if(i===1&&miss){const at=g.at;assert.equal(g.input('z'===word[i]?'q':'z'),false);assert.equal(g.at,at);}
    assert.ok(g.input(word[i]));
  }
  until(g,()=>g.completed>completed||g.mode==='dead');
  assert.notEqual(g.mode,'dead');
  return g.events.filter(e=>e.type==='word').at(-1);
}

test('frozen approval and all 186 voice files are preserved',()=>{
  const file=readFileSync('reference/interaction-v1.html');
  assert.equal(createHash('sha256').update(file).digest('hex'),'882c5e9aaaf9a0090ff86f96f496e5516351c41681dad3d340512f44d8e3751b');
  for(const [word,page] of Object.entries(words)){
    assert.match(word,/^[a-z]{5,7}$/);assert.ok(page>=16&&page<=144);
    for(const suffix of ['', 'Crit'])assert.ok(existsSync('assets/voice/'+word+suffix+'.wav'));
  }
});
test('explicit spelling aligned groups cover the complete current word pool',()=>{
  assert.deepEqual(Object.keys(GROUPS).sort(),Object.keys(words).sort());
  for(const word of Object.keys(words)){assert.equal(groupsFor(word).join(''),word);assert.ok(groupsFor(word).every(s=>s.length));}
  assert.deepEqual(groupsFor('ability'),['a','bi','li','ty']);
  for(const word of ['flight','blade','search','guard'])assert.deepEqual(groupsFor(word),[word]);
  assert.throws(()=>groupsFor('unlisted'));
});
test('only completing a syllable triggers an action, each letter still advances',()=>{
  const g=new Combat();g.start();
  g.input('a');assert.equal(g.executed,1);assert.equal(g.at,1);
  g.input('b');assert.equal(g.queue.length,0);assert.equal(g.at,2);
  g.input('i');assert.equal(g.queue.length,1);assert.equal(g.at,3);
  g.step(299);assert.equal(g.executed,1);
  g.step(1);assert.equal(g.executed,2);
});
test('whole word rapid input queues groups with paced 200-500ms actions',()=>{
  const g=new Combat();g.start();
  for(const c of 'abilityxenergy')g.input(c);
  assert.equal(g.at,7);assert.equal(g.queue.length,3);assert.ok(g.perfect);
  assert.equal(g.lock.word,'ability');assert.equal(g.completed,0);
  g.step(1800);
  const actions=g.events.filter(e=>e.type==='action');
  assert.equal(actions.length,4);
  for(let i=1;i<actions.length;i++){const gap=actions[i].t-actions[i-1].t;assert.ok(gap>=200&&gap<=500,gap);}
  assert.equal(g.completed,1);assert.equal(g.bots[0].hp,148);
  assert.equal(g.events.filter(e=>e.type==='word').length,1);
});
test('monosyllabic word is one action and stays locked until physical contact',()=>{
  const g=new Combat();g.start();g.bots[0].word='flight';
  for(const c of 'fligh')g.input(c);
  assert.equal(g.events.filter(e=>e.type==='action').length,0);
  assert.equal(g.bots[0].hp,230);g.input('t');
  assert.equal(g.events.filter(e=>e.type==='action').length,1);
  assert.equal(g.lock.word,'flight');assert.equal(g.open,false);
  g.step(167);assert.equal(g.completed,0);
  g.step(1);assert.equal(g.completed,1);
  assert.equal(g.bots[0].hp,148);
});
test('errors preserve letter and queued work and remove this word critical',()=>{
  const g=new Combat();g.start();const e=playWord(g,true);
  assert.equal(e.perfect,false);assert.equal(e.damage,54);
  assert.equal(g.bots[0].hp,176);assert.equal(g.perfect,true);
});
test('scan applies to all contacts for the station, independent of syllables, accuracy or counters',()=>{
  for(const station of [0,1]){
    const g=new Combat();g.start(station);g.scanned=true;
    for(const b of g.bots)b.due=Infinity;
    const target=g.bots[0];
    target.word='ability';
    assert.equal(playWord(g).damage,90);
    assert.deepEqual(g.events.filter(e=>e.type==='hit').map(e=>e.damage),[10,10,10,60]);
    target.word='flight';
    assert.equal(playWord(g,true).damage,59);
    target.hp=target.maxHP;
    g.lock=target;
    g.hit({bot:target,counter:true,finish:true,word:'flight'});
    assert.equal(g.events.filter(e=>e.type==='word').at(-1).damage,110);
    assert.ok(g.scanned);
    g.reset(1-station);assert.equal(g.scanned,false);assert.equal(g.scanCarry,0);
  }
});
test('a complete word restores 10 HP once, regardless of mistakes or station, capped at 100',()=>{
  for(const station of [0,1]){
    for(const miss of [false,true]){
      const g=new Combat();g.start(station);g.life=85;
      const result=playWord(g,miss);
      assert.equal(result.perfect,!miss);
      assert.equal(result.healed,10);
      assert.equal(g.life,95);
      g.step(300);
      assert.equal(g.life,95);
      assert.equal(playWord(g).healed,5);
      assert.equal(g.life,100);
    }
  }
});
test('no healing on pretyping, on nonfinal hits or before the last strike lands',()=>{
  const g=new Combat();g.start();g.life=60;
  for(const c of 'ability')g.input(c);
  assert.equal(g.life,60);
  until(g,()=>g.inFlight?.finish);
  g.step(g.inFlight.hitAt-g.time-1);
  assert.equal(g.life,60);assert.equal(g.completed,0);
  g.step(1);
  assert.equal(g.life,70);assert.equal(g.completed,1);
});
test('a kill and a buffered follow-up heal once each, not during slow motion',()=>{
  const g=new Combat();g.start();g.life=40;g.bots[0].hp=1;
  playWord(g);
  assert.equal(g.life,50);
  for(const c of 'energy')assert.ok(g.input(c));
  g.step(600);
  assert.ok(g.cinematic);assert.equal(g.life,50);
  until(g,()=>g.completed===2);
  assert.equal(g.life,60);
});
test('partial spellings, errors and paused input do not restore life',()=>{
  const g=new Combat();g.start();g.life=35;
  for(const c of 'abilitx')g.input(c);
  g.step(1050);assert.equal(g.life,35);
  g.pause();assert.equal(g.input('y'),false);g.step(600);assert.equal(g.life,35);
  g.pause();assert.ok(g.input('y'));
  assert.equal(g.input('y'),false);
  until(g,()=>g.completed===1);
  assert.equal(g.life,45);
});
test('partial syllable cannot block an autonomous attack',()=>{
  const g=new Combat();g.start();g.step(1800);
  g.input('p');g.input('r');assert.equal(g.executed,0);
  g.step(200);assert.equal(g.life,85);assert.equal(g.lock.id,2);
});
test('enemy windup and contact run without keyboard input',()=>{
  const g=new Combat();g.start();g.step(1190);
  assert.equal(g.bots[0].attack.contacted,false);
  assert.equal(g.events.filter(e=>e.type==='windup').length,1);
  g.step(809);assert.equal(g.life,100);
  g.step(1);assert.equal(g.life,85);
  assert.equal(g.events.filter(e=>e.type==='enemyContact').length,1);
  g.step(50000);assert.equal(g.mode,'dead');
});
test('parry preserves enemy swing and resolves only at contact, then counters',()=>{
  const g=new Combat();g.start();g.step(1800);
  const due=g.bots[0].due,id=g.bots[0].attack.id;
  for(const c of 'protect')g.input(c);
  assert.equal(g.previous.action,'招架');assert.equal(g.bots[0].blocked,false);
  assert.equal(g.bots[0].due,due);assert.equal(g.bots[0].attack.id,id);
  g.step(199);assert.equal(g.events.filter(e=>e.type==='parry').length,0);
  g.step(1);assert.equal(g.life,100);assert.equal(g.bots[0].attack.contacted,true);
  assert.equal(g.events.filter(e=>e.type==='parry').length,1);
  assert.equal(g.events.filter(e=>e.type==='counter').length,1);
  assert.equal(g.bots[0].exposedUntil,3700);
  g.step(110);assert.ok(g.events.some(e=>e.type==='hit'&&e.counter));
});
test('queued syllables are reinterpreted as parries when a threat appears',()=>{
  const g=new Combat();g.start();g.step(1500);
  for(const c of 'ability')g.input(c);
  assert.equal(g.previous.action,'踏步斩');
  g.step(300);assert.equal(g.previous.action,'招架');
  assert.equal(g.bots[0].attack.contacted,false);
  g.step(200);assert.equal(g.life,100);
});
test('the swing redirects an unspent strike, counters the attacker and keeps the word on its owner',()=>{
  const g=new Combat(undefined,()=>.99);g.start();
  const [attacker,,owner]=g.bots;
  g.step(1700); // telegraphed, 30 ms before the actual swing
  for(const c of 'pro')g.input(c);
  assert.equal(g.previous.action,'踏步斩');
  g.step(29);assert.equal(g.inFlight.bot,owner);
  g.step(1);
  assert.equal(g.previous.action,'招架');assert.equal(g.slot.danger,attacker);
  assert.equal(g.lock,owner);assert.equal(g.expected,'t');
  assert.equal(g.executed,1);assert.equal(g.queue.length,0);
  g.step(270);
  assert.equal(g.life,100);assert.equal(owner.hp,230);assert.equal(attacker.hp,230);
  assert.equal(g.events.find(e=>e.type==='counter').bot,attacker);
  g.step(110);
  assert.equal(g.lock,owner);assert.equal(owner.hp,230);assert.equal(attacker.hp,194);
  for(const c of 'tect')g.input(c);
  until(g,()=>g.completed===1);
  assert.deepEqual(g.events.filter(e=>e.type==='hit').map(e=>e.bot),[attacker,owner]);
  assert.equal(owner.hp,166);assert.equal(attacker.word,'ability');
  assert.notEqual(owner.word,'protect');
});
test('a queued syllable can guard during recovery; a spent beat cannot be reused',()=>{
  for(const buffered of [false,true]){
    const g=new Combat();g.start();g.step(1510);
    for(const c of buffered?'ability':'a')g.input(c);
    g.step(219);assert.equal(g.bots[0].hp,221);
    g.step(1);
    assert.equal(g.executed,buffered?2:1);
    if(buffered){
      assert.equal(g.inFlight.action,'招架');
      assert.equal(g.queue.length,2);
    }
    g.step(270);assert.equal(g.life,buffered?100:85);
  }
});
test('a last-beat cross-target riposte kills the attacker but settles and rotates the original word',()=>{
  const g=new Combat();g.start();g.life=50;
  const [attacker,,owner]=g.bots;
  attacker.hp=1;owner.word='flight';g.step(1800);
  for(const c of 'flight')g.input(c);
  g.step(309);
  assert.equal(g.lock,owner);assert.equal(g.life,50);
  g.step(1);
  assert.equal(g.cinematic.bot,attacker);assert.equal(attacker.hp,0);
  assert.equal(owner.hp,230);assert.notEqual(owner.word,'flight');
  assert.equal(g.completed,1);assert.equal(g.life,60);assert.equal(g.lock,null);
  assert.ok(g.input(owner.word[0]));assert.equal(g.lock,owner);
});
test('pause freezes enemy timers, current input, queue and cinematic',()=>{
  const g=new Combat();g.start();for(const c of 'ability')g.input(c);g.step(100);
  const time=g.time,queue=g.queue.length;g.pause();g.step(30000);g.input('x');
  assert.equal(g.time,time);assert.equal(g.queue.length,queue);assert.equal(g.at,7);
  g.pause();g.step(1300);assert.equal(g.completed,1);
});
test('ordinary next word input is ignored while the current word executes',()=>{
  const g=new Combat();g.start();for(const c of 'ability')g.input(c);
  const n=g.bots[1].word;
  for(const c of n)assert.equal(g.input(c),false);
  assert.equal(g.lock.id,0);assert.equal(g.perfect,true);
  until(g,()=>g.completed===1);assert.equal(g.open,false);
  assert.equal(g.input('e'),false);g.step(200);assert.ok(g.open);
});
test('execution permits exactly the next word queue and waits for cinematic end',()=>{
  const g=new Combat();g.start();g.bots[0].hp=1;playWord(g);
  assert.ok(g.cinematic);assert.ok(g.open);
  const num=g.events.filter(e=>e.type==='action').length;
  for(const c of 'energy')assert.ok(g.input(c));
  assert.equal(g.queue.length,3);assert.equal(g.executed,0);assert.equal(g.open,false);
  g.step(500);assert.ok(g.cinematic);assert.equal(g.events.filter(e=>e.type==='action').length,num);
  g.step(310);assert.equal(g.cinematic,null);assert.ok(g.executed>0);
});
test('three tactical roles, unique initials and ordinary enemies take 2-3 perfect words',()=>{
  const g=new Combat(()=>.35,()=>.35);g.start();
  assert.deepEqual(g.bots.map(b=>b.role),['flank','suppress','heavy']);
  for(const bot of [...g.bots]){
    let n=0;
    while(bot.hp&&g.mode==='battle'){playWord(g);n++;assert.equal(new Set(g.living.map(b=>b.word[0])).size,g.living.length);}
    assert.ok(n>=2&&n<=3,n);
  }
  rideToNext(g);
  assert.equal(g.station,1);assert.equal(g.life,100);
});
test('flanker circles behind a pilot facing the heavy while suppression stays ranged',()=>{
  const g=new Combat();g.start();g.input('p');
  const [flank,ranged,heavy]=g.bots.map(b=>b.position),h=g.hero;
  const start={...flank};
  g.step(10);assert.deepEqual(flank,start);
  g.step(1590);
  const front=(flank.x-h.x)*Math.sin(h.facing)-(flank.z-h.z)*Math.cos(h.facing);
  assert.ok(front<-1.5);
  assert.ok(Math.hypot(ranged.x-h.x,ranged.z-h.z)>4.7);
  assert.ok(heavy.x<3.4);
  assert.ok(h.x>-3);
});
test('boss switches by health and keeps already committed attacks intact',()=>{
  const g=new Combat();g.start(1);g.step(1400);
  const a=g.bots[0].attack;
  assert.ok(a);g.bots[0].hp=880;g.phase(g.bots[0]);
  assert.equal(g.bots[0].pattern,PHASES[1]);assert.equal(g.bots[0].attack,a);assert.equal(a.pattern,PHASES[0]);
  g.bots[0].hp=410;g.phase(g.bots[0]);assert.equal(g.bots[0].pattern,PHASES[2]);
});
test('boss sustains long battle and complete station loop survives',()=>{
  const g=new Combat(()=>.65,()=>.65);g.start(1);const phases=new Set();
  while(g.mode==='battle'&&g.living.length&&g.completed<30){phases.add(g.bots[0].pattern);playWord(g);}
  assert.ok(g.cinematic);assert.equal(phases.size,3);assert.ok(g.completed>=12);
  rideToNext(g);assert.equal(g.station,0);
});
test('large time steps have the same contacts and actions as small steps',()=>{
  const a=new Combat(()=>.4),b=new Combat(()=>.4);
  a.start();b.start();for(const c of 'ability'){a.input(c);b.input(c);}
  a.step(10000);for(let i=0;i<1000;i++)b.step(10);
  const take=g=>[g.time,g.life,g.completed,g.bots.map(b=>[b.hp,b.due]),g.events.map(e=>[e.type,e.t])];
  assert.deepEqual(take(a),take(b));
});
test('death discards queued attacks and retry resets all combat state',()=>{
  const g=new Combat();g.start();g.step(1990);g.life=1;g.input('p');g.step(20);
  assert.equal(g.mode,'dead');assert.equal(g.queue.length,0);assert.equal(g.inFlight,null);
  const time=g.time;g.step(4000);assert.equal(g.time,time);
  g.start();assert.equal(g.life,100);assert.equal(g.lock,null);assert.equal(g.cinematic,null);
});
