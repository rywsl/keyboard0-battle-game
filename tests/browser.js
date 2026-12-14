// Use playwright-cli run-code --filename tests/browser.js on the running game.
async page=>{
  const errors=[], timeline=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',event=>{if(event.type()==='error')errors.push(event.text())});
  page.on('requestfailed',req=>errors.push(new URL(req.url()).pathname+' '+req.failure()?.errorText));
  const assert=(ok,why)=>{if(!ok)throw Error(why)};
  const main=page.locator('.field'),key=k=>page.keyboard.press(k);
  const wait=ms=>page.waitForTimeout(ms);
  const screen=name=>page.screenshot({path:'output/'+name+'.png'});
  const state=()=>main.evaluate(f=>({
    ...f.dataset,station:f.querySelector('.station').textContent,
    words:[...f.querySelectorAll('.bot:not([hidden]) .tag')].map(n=>n.textContent),
    hp:+f.querySelector('.armor b').textContent,
    boss:+f.querySelector('.crown-track').getAttribute('aria-valuenow'),
    phase:f.querySelector('.crown small').textContent,
    voice:window.events.length
  }));
  const ready=()=>page.locator('.field[data-mode="battle"][data-open="true"]').waitFor({timeout:2600});
  const press=async ch=>{await ready();await key(ch)};
  const finish=async word=>{
    for(const letter of word)await press(letter);
    const s=await state();
    assert(!s.locked&&s.open==='false','incomplete '+word+' '+JSON.stringify(s));
    return s;
  };
  await page.setViewportSize({width:1280,height:720});
  await page.reload();
  await main.waitFor();
  await main.evaluate(()=>{
    window.events=[];
    const native=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      const id=new URL(this.src).pathname.split('/').pop();
      for(const name of ['playing','ended','error'])this.addEventListener(name,()=>window.events.push([id,name]),{once:true});
      return native.call(this);
    }
  });
  await wait(410);
  await screen('crystal');
  await page.locator('[data-listen]').click();
  await wait(2200);
  assert((await state()).voice===4,'audition');
  await page.locator('[data-start]').click();
  await page.keyboard.type('abilityx');
  let s=await state();
  assert(s.locked==='ability'&&s.typed==='1'&&s.perfect==='true'&&s.open==='false','early burst');
  await key('Escape');await wait(670);await key('b');
  s=await state();
  assert(s.mode==='paused'&&s.typed==='1','pause');
  await key('Escape');await press('p');
  s=await state();
  assert(s.locked==='ability'&&s.typed==='1'&&s.perfect==='false','lock on miss');
  await page.locator('.bot.ready').first().waitFor({timeout:4500});
  await press('b');
  assert((await state()).action==='格挡','guard');
  s=await finish('ility');
  assert(s.result==='normal'&&s.words.length===3&&new Set(s.words.map(x=>x[0])).size===3,'normal and next initials');
  for(let i=0;i<3;i++){
    s=await finish(s.words[0]);
    assert(s.result==='critical','critical');
  }
  await wait(1510);
  assert((await state()).mode==='won','cart');
  await screen('minecart');
  await key('Space');
  await wait(980);await screen('transit');
  await wait(1300);s=await state();
  assert(s.station==='赤焰熔炉'&&s.boss===1080&&s.hp===100,'next station');
  await screen('forge');
  const phases=new Set();
  while(s.mode==='battle'&&timeline.length<16){
    phases.add(s.phase);
    const word=s.words[0],previous=s.boss;
    if(!timeline.length){
      await press(word[0]);await press(word[1]);await ready();await wait(130);await screen('strike');
      s=await finish(word.slice(2));
      await wait(115);await screen('crit');
    }else s=await finish(word);
    assert(s.boss<previous,'missing damage '+word);
    timeline.push(s.boss);
  }
  assert(s.mode==='return'&&phases.size===3&&timeline.length>=8,'boss phase or defeat');
  await wait(1240);await key('Space');await wait(2120);
  s=await state();
  assert(s.station==='晶矿前哨'&&s.hp===100,'cart loop');
  const events=await main.evaluate(()=>window.events);
  const clips=events.filter(e=>e[1]==='ended').map(e=>e[0]);
  assert(clips.length===6+timeline.length&&events.length===clips.length*2,'playback '+JSON.stringify(events));
  assert(clips[2]==='ability.wav'&&clips[6]==='victoryCrit.wav','cue selection');
  assert(!errors.length,errors.join(', '));
  return {timeline,clips,errors,station:s.station};
}
