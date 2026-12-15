// Exercise the shipped port on the keyboard, without access to game internals.
async page=>{
  const errors=[],check=(ok,reason)=>{if(!ok)throw Error(reason);};
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:1280,height:720});
  await page.goto('http://127.0.0.1:5187/');
  await page.locator('[data-start]').click();
  const mode=state=>page.locator('.field[data-mode="'+state+'"]').waitFor({timeout:8000});
  await mode('explore');
  check(await page.locator('.bot:visible').count()===0,'word labels before alarm');
  check(await page.locator('.keys kbd').allTextContents().then(a=>a.join('')==='WASD'),'missing movement hint');
  await page.keyboard.press('e');
  check(!await page.locator('.shield').textContent(),'used distant equipment');
  await page.keyboard.down('Shift');await page.keyboard.down('a');await page.keyboard.down('w');
  await page.locator('.cell.near').waitFor({timeout:3600});
  for(const key of ['w','a','Shift'])await page.keyboard.up(key);
  await page.screenshot({path:'output/playwright/charge.png'});
  check(await page.locator('.keys.gone').count()===1,'hint did not fade');
  await page.keyboard.press('e');
  await page.locator('.shield').getByText('护盾 25').waitFor();
  check(!await page.locator('.cell').isVisible(),'spent terminal');
  await page.keyboard.press('Escape');await mode('paused');
  await page.keyboard.press('Escape');await mode('explore');
  const before=await page.locator('.line').getAttribute('style');
  await page.mouse.move(600,380);await page.mouse.down();await page.mouse.move(760,410,{steps:10});await page.mouse.up();
  await page.waitForTimeout(120);
  check(await page.locator('.line').getAttribute('style')!==before,'camera did not follow drag');
  await page.mouse.down();await page.mouse.move(600,380,{steps:10});await page.mouse.up();
  await page.keyboard.down('Shift');await page.keyboard.down('d');
  await page.waitForTimeout(1050);await page.keyboard.up('d');await page.keyboard.down('w');
  await mode('alert');
  await page.keyboard.press('a');
  await mode('battle');
  await page.keyboard.up('w');await page.keyboard.up('Shift');
  check(await page.locator('.field').getAttribute('data-typed')==='0','held movement leaked into combat');
  check(await page.locator('.bot:visible').count()===3,'missing tags');
  check(errors.length===0,errors.join('; '));
  return {terminal:true,drag:true,alert:true,errors};
}
