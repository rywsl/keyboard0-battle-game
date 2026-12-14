// Use playwright-cli run-code --filename tests/layout.js.
async page=>{
  const errors=[],violations=[];
  page.on('pageerror',e=>errors.push(e.message));
  const screen=async name=>page.screenshot({path:'output/'+name+'.png'});
  const collision=async label=>{
    const hits=await page.locator('main').evaluate(root=>{
      const names=['.stage','.armor','.prompt button:not([hidden])','.tools button:not([hidden])','.tag','.label:not(:empty)','.crown:not([hidden])','.key:not([hidden])','.action','.prompt strong','.prompt small'];
      const list=[...root.querySelectorAll(names.join())].map(el=>({el,r:el.getBoundingClientRect(),n:el.className+' '+el.textContent.slice(0,16)})).filter(a=>a.r.width&&a.r.height);
      const hits=[];
      for(const [i,a] of list.entries()){
        if(a.r.right>innerWidth+.5||a.r.bottom>innerHeight+.5||a.r.left<-.5||a.r.top<-.5)hits.push('clipped '+a.n);
        for(const b of list.slice(i+1)){
          if(a.el.contains(b.el)||b.el.contains(a.el))continue;
          if(Math.min(a.r.right,b.r.right)-Math.max(a.r.left,b.r.left)>1&&Math.min(a.r.bottom,b.r.bottom)-Math.max(a.r.top,b.r.top)>1)hits.push([a.n,b.n]);
        }
      }
      return {hits,overflow:document.body.scrollWidth>innerWidth};
    });
    if(hits.hits.length||hits.overflow)violations.push([label,hits]);
  };
  for(const [w,h] of [[1366,768],[1024,700],[736,540],[571,415],[320,500],[390,820],[667,375],[1920,1080]]){
    await page.setViewportSize({width:w,height:h});
    await page.reload();
    await page.waitForTimeout(300);
    await collision(w+' idle');
    if(w===1366||w===320)await screen('verify-idle-'+w);
    await page.keyboard.press('e');
    await page.waitForTimeout(700);
    await collision(w+' energy');
    await page.keyboard.press('Escape');
    await collision(w+' paused');
    await page.reload();
    await page.locator('[data-boss]').click();
    await page.keyboard.press('v');
    await page.waitForTimeout(630);
    await collision(w+' boss');
    if(w===1366||w===320)await screen('verify-boss-'+w);
  }
  return {errors,violations};
}
