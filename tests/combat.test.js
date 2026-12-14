import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Combat,PHASES} from '../src/combat.js';
import words from '../src/lexicon.json' with {type:'json'};

function playWord(g,miss=false){
  const word=g.living[0].word;
  for(let i=0;i<word.length;i++){
    g.step(Math.max(0,g.readyAt-g.time));
    if(i===1&&miss){g.input('z'===word[i]?'q':'z');g.step(245);}
    assert.ok(g.input(word[i]));
    assert.equal(g.slot,null);
  }
}

test('approval file matches original and the spoken word pool is complete',()=>{
  const file=readFileSync('reference/interaction-v1.html');
  assert.equal(createHash('sha256').update(file).digest('hex'),'882c5e9aaaf9a0090ff86f96f496e5516351c41681dad3d340512f44d8e3751b');
  for(const [word,page] of Object.entries(words)){
    assert.match(word,/^[a-z]{5,7}$/);
    assert.ok(page>=16&&page<=144);
    for(const suffix of ['', 'Crit'])assert.ok(existsSync('assets/voice/'+word+suffix+'.wav'),word+suffix);
  }
});

test('one input per lit key, early input has no effect, error consumes a new slot',()=>{
  const g=new Combat();
  for(const c of 'abilityx')g.input(c);
  assert.equal(g.at,1);
  assert.ok(g.perfect);
  g.step(414);assert.equal(g.slot,null);
  g.step(1);assert.equal(g.slot.action,'展翼');
  assert.equal(g.input('e'),false);
  assert.equal(g.lock.word,'ability');
  assert.equal(g.at,1);assert.equal(g.perfect,false);
  g.step(244);assert.equal(g.input('b'),false);
  g.step(1);assert.equal(g.input('b'),true);
  g.step(350);assert.equal(g.slot.action,'斩击');
  g.input('i');g.step(379);assert.equal(g.slot,null);
  g.step(1);g.input('l');g.step(295);assert.ok(g.slot);
});

test('independent enemy attacks, pause and cross-target block',()=>{
  const g=new Combat();
  g.input('p');g.step(180);g.pause();g.step(40000);g.pause();
  assert.equal(g.time,180);assert.equal(g.slot,null);
  g.step(2970);
  assert.equal(g.slot.danger.id,0);
  g.input('r');assert.equal(g.lock.id,2);
  g.step(1150);assert.equal(g.life,100);
  g.step(2600);assert.equal(g.life,88);
  g.step(40000);assert.equal(g.mode,'dead');
  g.start();assert.equal(g.life,100);
});

test('normal word, critical, uniqueness through replacements',()=>{
  const g=new Combat(()=>.35);
  g.start();
  playWord(g,true);
  assert.equal(g.events.at(-1).damage,58);
  assert.equal(new Set(g.living.map(b=>b.word[0])).size,3);
  assert.equal(g.perfect,true);
  while(g.living.length)playWord(g);
  assert.equal(g.completed,4);
  g.step(1049);g.depart();assert.equal(g.mode,'return');
  g.step(1);assert.equal(g.mode,'won');
  g.depart();g.step(1850);
  assert.equal(g.station,1);assert.equal(g.life,100);
});

test('boss uses HP transitions and repeat attacks, no hard word quota',()=>{
  for(const misses of [false,true]){
    const g=new Combat(()=>.65);g.start(1);
    const phase=new Set();
    while(g.mode==='battle'&&g.completed<25){
      const bot=g.bots[0];
      phase.add(bot.pattern.name);
      playWord(g,misses&&g.completed%2===0);
      assert.equal(bot.hp?bot.pattern:null,bot.hp?PHASES[bot.hp>702?0:bot.hp>324?1:2]:null);
    }
    assert.equal(g.mode,'return');
    assert.equal(phase.size,3);
    assert.ok(g.completed>=8);
    g.step(1100);g.depart();g.step(1850);assert.equal(g.station,0);
  }
  const g=new Combat();g.start(1);
  const b=g.bots[0];
  b.hp=340;playWord(g);
  assert.equal(b.pattern.count,3);
  g.step(b.due-g.time);
  const before=g.life;
  g.step(1240);assert.equal(g.life,before-12);
});
