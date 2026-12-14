import {decode,compare} from './render.js';

const $=s=>document.querySelector(s);
const all=$('.all'),volume=$('#volume'),status=$('#status'),copy=$('#copy');
const versions=[
  ['原版','游戏当前版本','游戏当前版本','#b6c7da'],
  ['A','刃风','破风 · 短促擦刃','#7ce6f5'],
  ['B','破甲','低频 · 重甲切削','#f6ba82'],
  ['C','电弧','放电 · 能量刃','#bcacff']
];
const pulse=['游戏当前版本','锐脉冲','低频重束','高压电弧'];
const tabs=[],rows=[],sets=[],choices=[];
let scene=0,ctx,master,active,frame;

function choose(){
  const list=TAKES.flatMap((t,i)=>choices[i]==null?[]:[t.title+' '+versions[choices[i]][0]]);
  $('#choices').textContent=list.length?list.join('  /  '):'点亮星标，记录每个动作的偏好';
  copy.disabled=!list.length;
  copy.textContent='复制偏好';
  rows.forEach(({star},i)=>star.setAttribute('aria-pressed',choices[scene]===i));
}

copy.onclick=async()=>{
  try{
    await navigator.clipboard.writeText($('#choices').textContent);
    copy.textContent='已复制';
  }catch{
    const range=document.createRange();
    range.selectNodeContents($('#choices'));
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    copy.textContent='请手动复制';
  }
};

function draw(i,position=-1){
  const {canvas}=rows[i],buffer=sets[scene]?.[i];
  if(!buffer)return;
  const g=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight;
  const ratio=Math.min(devicePixelRatio,2),step=w<240?2:3;
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  }
  // Cache only the waveform columns. The playhead never has to rescan PCM.
  if(rows[i].buffer!==buffer||rows[i].width!==w){
    const l=buffer.getChannelData(0),r=buffer.getChannelData(1),bars=[];
    for(let x=0;x<w;x+=step){
      let peak=0;
      const end=Math.min(l.length,Math.floor((x+step)*l.length/w));
      for(let j=Math.floor(x*l.length/w);j<end;j++)peak=Math.max(peak,Math.abs(l[j]),Math.abs(r[j]));
      bars.push(Math.sqrt(peak/.7));
    }
    Object.assign(rows[i],{buffer,width:w,bars});
  }
  g.setTransform(ratio,0,0,ratio,0,0);
  g.clearRect(0,0,w,h);
  g.globalAlpha=1;
  g.fillStyle='#91b8cd44';
  for(const t of TAKES[scene].marks)g.fillRect(w*t/TAKES[scene].length,0,1,h);
  g.fillStyle=versions[i][3];
  for(let x=0;x<w;x+=step){
    const height=Math.max(1,h*rows[i].bars[x/step]);
    g.globalAlpha=x/w<=position?1:position<0?.76:.36;
    g.fillRect(x,(h-height)/2,step-1,height);
  }
  if(position>=0){
    g.globalAlpha=1;g.fillStyle='white';g.fillRect(w*position,0,2,h);
  }
}
window.onresize=()=>rows.forEach((_,i)=>draw(i));

function idle(){
  rows.forEach(({el,play},i)=>{
    el.classList.remove('live');
    play.setAttribute('aria-label','试听 '+versions[i][0]);
    draw(i);
  });
  all.classList.remove('playing');
  all.querySelector('span').textContent='依次试听';
  status.textContent='原版 → A → B → C   ·   '+(TAKES[scene].length/1000).toFixed(2)+' s';
}

function stop(){
  if(!active)return;
  cancelAnimationFrame(frame);
  const t=ctx.currentTime;
  active.gain.gain.setTargetAtTime(0,t,.002);
  for(const {source} of active.sequence)source.stop(t+.012);
  active=null;
  idle();
}

function listen(indices){
  stop();
  if(!ctx){
    ctx=new AudioContext();
    master=ctx.createGain();
    master.gain.value=volume.value/100;
    master.connect(ctx.destination);
  }
  const gain=ctx.createGain();
  gain.connect(master);
  let at=ctx.currentTime+.016;
  const sequence=indices.map(i=>{
    const source=ctx.createBufferSource();
    source.buffer=sets[scene][i];
    source.connect(gain);
    const start=at,end=at+source.buffer.duration;
    source.start(start);
    at=end+.32;
    return {i,source,start,end};
  });
  active={gain,sequence};
  sequence.at(-1).source.onended=()=>{
    gain.disconnect();
    if(active?.gain===gain){
      active=null;
      cancelAnimationFrame(frame);
      idle();
    }
  };
  all.classList.add('playing');
  all.querySelector('span').textContent='停止';
  let shown=-1;
  function animate(){
    const now=ctx.currentTime;
    const current=sequence.findLast(s=>s.start<=now)??sequence[0];
    const {i,start,end}=current;
    if(shown!==i){
      if(shown!==-1){
        rows[shown].el.classList.remove('live');
        rows[shown].play.setAttribute('aria-label','试听 '+versions[shown][0]);
        draw(shown);
      }
      rows[i].el.classList.add('live');
      rows[i].play.setAttribute('aria-label','停止 '+versions[i][0]);
      status.textContent=TAKES[scene].title+'  /  '+versions[i][0];
      shown=i;
    }
    draw(i,Math.max(0,Math.min(1,(now-start)/(end-start))));
    frame=requestAnimationFrame(animate);
  }
  animate();
  ctx.resume().catch(()=>{
    if(active?.gain===gain){
      stop();
      status.textContent='播放受限，请允许此页播放声音';
    }
  });
}

volume.oninput=()=>{
  $('output').value=volume.value+'%';
  if(master)master.gain.setTargetAtTime(volume.value/100,ctx.currentTime,.008);
};
all.onclick=()=>active?stop():listen([0,1,2,3]);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
window.addEventListener('pagehide',stop);
window.onkeydown=e=>{if(e.key==='Escape')stop();};

function show(n){
  stop();
  scene=n;
  tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',i===scene));
  rows.forEach(({el},i)=>{
    el.querySelector('small').textContent=TAKES[n].events[0].attack?.move==='pulse'?pulse[i]:versions[i][2];
  });
  choose();
  idle();
}
async function init(){
  TAKES.forEach(({title},i)=>{
    const tab=document.createElement('button');
    tab.textContent=title;tab.disabled=true;
    tab.onclick=()=>show(i);
    $('nav').append(tab);tabs.push(tab);
  });
  versions.forEach(([id,name,,color],i)=>{
    const el=$('#row').content.firstElementChild.cloneNode(true);
    el.style.setProperty('--color',color);
    el.querySelector('strong').innerHTML=i?'<b>'+id+'</b>'+name:id;
    const play=el.querySelector('.play'),star=el.querySelector('.star');
    play.onclick=()=>el.classList.contains('live')?stop():listen([i]);
    star.disabled=true;
    star.setAttribute('aria-label','偏好 '+id);
    star.onclick=()=>{
      choices[scene]=choices[scene]===i?null:i;
      choose();
    };
    $('#list').append(el);
    rows.push({el,play,star,canvas:el.querySelector('canvas')});
  });
  const banks=await decode(BANKS);
  for(const take of TAKES)sets.push(await compare(take,banks));
  show(0);
  for(const el of document.querySelectorAll('button:not(#copy)'))el.disabled=false;
}
init().catch(err=>{
  console.error(err);
  status.textContent='无法准备音效，请使用支持 Web Audio 的浏览器';
});
