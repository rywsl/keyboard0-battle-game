// Travel down the center line in the shipped game, turn at the scan station,
// then carry both the scan readout and its increased damage into a real fight.
async page=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const assert=(ok,why)=>{if(!ok)throw Error(why);};
  await page.setViewportSize({width:1280,height:720});
  await page.goto('http://127.0.0.1:5187/');
  await page.locator('[data-start]').click();
  const mode=state=>page.locator('.field[data-mode="'+state+'"]').waitFor({timeout:10000});
  await mode('explore');
  const travel=async(key,until)=>{
    await page.keyboard.down(key);
    try{await until();}finally{await page.keyboard.up(key);}
  };
  await travel('w',()=>page.waitForFunction(()=>/警戒区 · [89] m/.test(document.querySelector('.waypoint.line').textContent),null,{timeout:8500}));
  await travel('a',()=>page.locator('.scan.near').waitFor({timeout:1800}));
  assert((await page.locator('.benefit').textContent()).includes('本场攻击伤害 +10%'),'scan dossier');
  await page.keyboard.press('e');
  await page.getByRole('progressbar',{name:'弱点扫描'}).waitFor();
  await page.waitForTimeout(810);
  await page.screenshot({path:'output/playwright/scan.png'});
  const bonus=page.locator('.armor .shield').getByText('攻击 +10%');
  await bonus.waitFor({timeout:2000});
  await travel('w',()=>mode('alert'));
  await mode('battle');
  await page.keyboard.type('ability',{delay:49});
  await page.locator('.field[data-completed="1"]').waitFor({timeout:3000});
  const health=await page.locator('.bot .meter i').first().evaluate(el=>parseFloat(el.style.width));
  assert(Math.abs(health-140/230*100)<.02,'unexpected health '+health);
  assert(await bonus.isVisible(),'scan bonus consumed by a critical hit');
  await page.screenshot({path:'output/playwright/scan-battle.png'});
  assert(errors.length===0,errors.join('; '));
  return {health,bonus:await bonus.textContent(),errors};
}
