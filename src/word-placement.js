// Try the projected head first. When there is no room above it, choose the
// closest free side or lower row instead of clamping two words to the ceiling.
export function seatWord(x,y,w,h,width,height,top,occupied,edge=6){
  const clamp=(a,lo,hi)=>Math.max(lo,Math.min(hi,a));
  const inset=w/2+edge;
  const anchor=clamp(x,inset,width-inset);
  const baseline=clamp(y-6,top+h,height-6);
  const xs=[anchor],ys=[baseline];
  for(const r of occupied){
    const dx=(w+r.w)/2+7;
    xs.push(r.x-dx,r.x+dx);
    ys.push(r.bottom-r.h-7,r.bottom+h+7);
  }
  let best,score=Infinity;
  for(const cx of xs)for(const bottom of ys){
    if(cx<inset||cx>width-inset||bottom<top+h||bottom>height-6)continue;
    if(occupied.some(r=>Math.abs(cx-r.x)<(w+r.w)/2+5&&bottom-h<r.bottom+5&&bottom>r.bottom-r.h-5))continue;
    const cost=Math.abs(cx-anchor)+Math.abs(bottom-baseline)*(bottom>baseline?1.5:.7);
    if(cost<score){score=cost;best={x:cx,bottom,w,h};}
  }
  return best??{x:anchor,bottom:baseline,w,h};
}
