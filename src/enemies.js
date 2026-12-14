import {pivot,armor,box,tube,ring,shard,crystal,panel,dome,bake,glow,shadow} from './geometry.js';

const pi=Math.PI,S=[-1,1],dark=0x17191d,steel=0x535659,brass=0xa78a55;
function axle(g,x,y,z,r){
  tube(g,dark,x,y,z,r,r,r*2.2,24,0,0,pi/2);
  for(const s of S){
    tube(g,steel,x+s*r*1.1,y,z,r*.82,r*.82,.025,24,0,0,pi/2);
    tube(g,brass,x+s*r*1.24,y,z,r*.48,r*.48,.025,24,0,0,pi/2);
    tube(g,dark,x+s*r*1.32,y,z,r*.2,r*.2,.03,12,0,0,pi/2);
  }
}
function bolt(g,x,y,z,c=brass,r=.023){tube(g,c,x,y,z,r,r,.026,8,pi/2);}
function pipe(g,c,a,b,r=.033){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],h=Math.hypot(dx,dy,dz);
  const n=pivot(g,...a);n.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
  // Cylinders follow their local Y axis.
  n.rotation.set(Math.atan2(dz,Math.hypot(dx,dy)),0,-Math.atan2(dx,dy));
  tube(n,c,0,0,0,r,r,h,16);
}
function digits(g,x,y,z,c,scale=1){
  for(let j=0;j<3;j++){
    const f=pivot(g,x+(j-1)*.094*scale,y,z);
    armor(f,c,0,-.065*scale,.015,.079*scale,.17*scale,.105*scale,-(j-1)*.14);
    armor(f,steel,0,-.18*scale,.065,.071*scale,.12*scale,.09*scale,0,1,.6,-.5);
  }
  armor(g,c,x-.17*scale,y+.015,z+.045,.115*scale,.19*scale,.12*scale,-.48,1,.7);
}
function lamp(g,x,y,z,r,color){
  tube(g,dark,x,y,z,r*1.16,r*1.16,.12,32,pi/2);
  tube(g,brass,x,y,z+.055,r,r,.06,32,pi/2);
  dome(g,-color,x,y,z+.1,r*1.68,r*1.68,.12);
  ring(g,brass,x,y,z+.16,r*.89,.022);
  for(const s of S)box(g,brass,x+s*r*.34,y,z+.179,.022,r*1.65,.03);
  box(g,brass,x,y,z+.184,r*1.8,.024,.03);
}
function seams(g,x,y,z,w,h,c){
  for(const s of S){
    box(g,dark,x+s*w*.43,y,z,.012,h*.72,.016);
    for(const dy of [-.36,.36])bolt(g,x+s*w*.34,y+dy*h,z+.008,c,.012);
  }
  for(let i=0;i<3;i++)box(g,dark,x+(i-1)*w*.16,y-h*.33,z,.04,.009,.017);
}
function industrial(parent,heavy){
  const root=pivot(parent),bodyRestY=1.82,body=pivot(root,0,bodyRestY,0),arms=[],legs=[];
  const paint=heavy?0xc18a28:0x85402c,trim=heavy?0xdaa94c:0xa48051;
  const light=heavy?0xffd879:0xffb542;
  const crown=pivot(body),width=heavy?1.08:1;
  shadow(root,2.8,1.8);
  dome(body,dark,0,.04,0,1.28*width,.97,.77);
  armor(body,paint,0,.12,.06,1.1*width,.68,.63,0,1,.75);
  tube(body,dark,0,-.45,0,.33,.41,.36,24);
  tube(body,steel,0,-.54,0,.34,.34,.16,24);
  armor(body,dark,0,-.66,0,.72,.32,.48);
  if(heavy){
    armor(body,trim,0,.18,.36,.89,.43,.15,0,1,.8);
    armor(body,dark,0,.14,.46,.69,.29,.08);
    for(let i=0;i<4;i++)box(body,-light,-.2+i*.134,.14,.511,.07,.19,.025,0,0,-.14);
    pipe(body,brass,[-.48,.39,.48],[.45,.39,.48],.048);
    for(const s of S)pipe(body,brass,[s*.45,.39,.48],[s*.52,-.07,.32],.047);
    tube(body,trim,0,-.44,.31,.21,.21,.75,28,0,0,pi/2);
    for(let k=0;k<7;k++)tube(body,dark,-.22+k*.072,-.44,.31,.215,.215,.025,24,0,0,pi/2);
    // Ore hopper and exposed side hydraulic rods.
    armor(body,dark,0,.28,-.5,1.14,.84,.52);
    for(const s of S)box(body,trim,s*.58,.25,-.61,.082,.88,.61);
    box(body,trim,0,.72,-.62,1.32,.12,.7);
    for(let i=0;i<7;i++)crystal(body,i%2?0x4d4540:0xe8ae35,(i-3)*.15,.64,-.67+(i%2)*.17,.34,.22+(i%3)*.09,.31,(i-3)*.14);
  }else{
    lamp(body,0,.08,.43,.32,light);
    for(const s of S){
      pipe(body,brass,[s*.27,-.27,.39],[s*.43,-.36,.47],.052);
      pipe(body,brass,[s*.43,-.36,.47],[s*.25,-.55,.48],.052);
      for(let j=0;j<4;j++)box(body,dark,s*.39,.3-j*.1,.41,.16,.027,.035);
      tube(body,dark,s*.4,.57,-.3,.13,.13,1.03,24);
      for(const h of [.25,.85,1.09])tube(body,brass,s*.4,h,-.3,.15,.15,.044,24);
      tube(body,dark,s*.4,1.13,-.3,.105,.105,.03,24);
    }
    pipe(body,brass,[-.33,.93,-.18],[-.73,1.15,-.07],.035);
    pipe(body,brass,[-.73,1.15,-.07],[-.93,1.08,.09],.035);
    const lantern=pivot(body,-.93,.77,.09);
    tube(lantern,brass,0,.02,0,.15,.15,.34,20);
    tube(lantern,-light,0,.02,0,.115,.115,.29,20);
    for(let i=0;i<6;i++){const a=i*pi/3;box(lantern,brass,Math.sin(a)*.13,.02,Math.cos(a)*.13,.018,.35,.018);}
    dome(lantern,brass,0,.21,0,.35,.12,.35);glow(lantern,light,0,0,0,.45,.5,.36);
  }
  const head=pivot(body,0,.68,.015);
  dome(head,dark,0,0,0,.57,.44,.5);
  dome(head,paint,0,.18,-.02,.69,.38,.6);
  armor(head,trim,0,.14,.035,.69,.075,.61,0,.8,1);
  if(heavy){
    armor(head,dark,0,-.016,.253,.43,.23,.085);
    for(const s of S)armor(head,-light,s*.094,-.02,.309,.047,.139,.025);
    lamp(head,.05,.47,.03,.145,light);
    pipe(head,dark,[.05,.23,-.04],[.05,.4,-.04],.055);
  }else{
    for(const s of S){
      tube(head,brass,s*.152,.014,.238,.1,.1,.085,24,pi/2);
      dome(head,-light,s*.152,.014,.288,.135,.158,.052);
    }
    armor(head,steel,0,-.146,.202,.36,.075,.12);
    for(let k=0;k<5;k++)box(head,dark,(k-2)*.051,-.147,.267,.023,.043,.02);
  }
  for(const s of S){
    for(const x of [.34,.49])for(const y of [-.16,.33])bolt(body,x*s,y,.394,trim);
    const arm=pivot(body,s*.65*width,.25,0);arms.push(arm);
    axle(arm,0,0,0,.21);
    dome(arm,paint,s*.12,.045,0,.77,.58,.72);
    armor(arm,paint,s*.19,-.015,.28,.68,.4,.17,s*.2,1,.88);
    for(let j=0;j<4;j++)box(arm,dark,s*.2,-.03-j*.035,.383,.28,.012,.015,0,0,s*.2);
    armor(arm,trim,s*.2,-.22,.22,.7,.07,.25,s*.2);
    for(let j=0;j<4;j++)bolt(arm,s*(-.04+j*.13),-.07,.392,trim);
    for(const dz of [-.085,.085]){
      pipe(arm,dark,[s*.1,-.16,dz],[s*.13,-.58,dz+.05],.085);
      pipe(arm,steel,[s*.13,-.26,dz+.035],[s*.14,-.57,dz+.09],.045);
    }
    axle(arm,s*.14,-.61,.09,.145);
    if(heavy&&s===1){
      for(const dx of [-.15,0,.15]){
        pipe(arm,dark,[s*.14+dx,-.56,.12],[s*.14+dx,-1,.22],.063);
        pipe(arm,steel,[s*.14+dx,-.6,.12],[s*.14+dx,-.92,.2],.036);
      }
      tube(arm,paint,.14,-1.03,.19,.33,.38,.32,32,-.18);
      for(let j=0;j<8;j++)bolt(arm,.14+Math.cos(j*pi/4)*.28,-1.02,.22+Math.sin(j*pi/4)*.28,trim,.024);
      for(let j=0;j<7;j++){
        const r=.32-j*.044;
        tube(arm,j%2?steel:brass,.14,-1.23-j*.088,.23+j*.017,r,r-.04,.12,32,-.18);
      }
      shard(arm,steel,.14,-1.81,.34,.1,.17,.1,pi,-.18,12);
    }else{
      armor(arm,paint,s*.15,-.94,.16,.39,.49,.43,s*.06,1,.82);
      seams(arm,s*.15,-.94,.385,.32,.36,trim);
      for(const y of [-.73,-1.13])tube(arm,trim,s*.15,y,.15,.24,.24,.075,24,-.13);
      for(const dx of [-.12,.12])bolt(arm,s*.15+dx,-.88,.389,trim);
      digits(arm,s*.15,-1.28,.17,dark,1.2);
    }
    const leg=pivot(root,s*.28,1.26,0);legs.push(leg);
    axle(leg,0,0,0,.21);
    armor(leg,paint,s*.11,-.17,.03,.42,.35,.43,-s*.19,1,.78);
    pipe(leg,steel,[s*.07,-.16,.02],[s*.13,-.53,.1],.074);
    pipe(leg,brass,[-s*.075,-.18,.08],[-s*.02,-.47,.18],.043);
    axle(leg,s*.14,-.56,.07,.19);
    armor(leg,paint,s*.14,-.83,.08,.49,.44,.47,-s*.08,1,.9);
    seams(leg,s*.14,-.83,.322,.41,.32,trim);
    for(const y of [-.66,-1.01])armor(leg,trim,s*.14,y,.327,.49,.06,.06,-s*.08);
    for(const x of [-.02,.29])bolt(leg,s*x,-.75,.329,trim);
    armor(leg,dark,s*.17,-1.12,.12,.61,.22,.74,0,.7,1);
    armor(leg,steel,s*.17,-1.09,.32,.57,.18,.42,0,.76,1);
    for(let j=0;j<3;j++)box(leg,dark,s*.17+(j-1)*.14,-1.075,.549,.025,.12,.025);
  }
  root.scale.set(.96,1.04,1.02);bake(root);
  return {root,body,arms,legs,crown,head,bodyRestY,headHeight:heavy?3.27:3.2};
}

function knight(parent,boss){
  const root=pivot(parent),bodyRestY=2.05,body=pivot(root,0,bodyRestY,0),arms=[],legs=[];
  const crown=pivot(body,0,.39,-.24),head=pivot(body,0,.73,.02);
  const paint=boss?0x5d2925:0x37313f,trim=boss?0xa77549:0x817467;
  const violet=boss?0xc34d28:0x673f85,energy=boss?0xffa627:0x54edbf;
  shadow(root,boss?3.5:2.4,1.8);
  armor(body,dark,0,-.09,0,.65,.83,.43,0,1,.63);
  armor(body,paint,0,.18,.02,.98,.51,.56,0,1,.58);
  for(const s of S){
    armor(body,dark,s*.28,.13,.295,.23,.21,.045,-s*.43);
    for(let j=0;j<3;j++)box(body,steel,s*.29,.15-j*.035,.325,.12,.009,.018,0,0,-s*.22);
    pipe(body,brass,[s*.22,-.2,.2],[s*.17,-.46,.26],.022);
  }
  panel(body,trim,[[-.46,.33],[-.31,.36],[0,.17],[.31,.36],[.46,.33],[.3,.23],[0,.055],[-.3,.23]],0,0,.34,.065);
  crystal(body,trim,0,.15,.37,.38,.43,.12,pi);
  crystal(body,-energy,0,.105,.43,.23,.32,.07,pi);
  for(let j=0;j<4;j++)armor(body,steel,0,-.16-j*.09,.12,.39-j*.035,.08,.35);
  armor(body,dark,0,-.57,0,.54,.24,.37);
  for(const s of S){
    armor(body,paint,s*.25,-.59,.09,.24,.57,.22,-s*.29,1,.35);
    panel(body,trim,[[0,.05],[.11,0],[.04,-.54],[-.09,-.34]],s*.22,-.5,.25,.045,0,0,-s*.22);
    armor(body,paint,s*.13,-.69,-.21,.22,.58,.19,-s*.18,1,.24);
  }
  panel(body,trim,[[-.16,.01],[0,-.1],[.16,.01],[.11,-.42],[0,-.51],[-.11,-.42]],0,-.43,.29,.065);
  panel(head,paint,[[0,.22],[.21,.07],[.17,-.17],[0,-.26],[-.17,-.17],[-.21,.07]],0,0,.02,.32);
  panel(head,trim,[[-.23,.08],[-.1,.04],[0,-.04],[.1,.04],[.23,.08],[.13,-.08],[0,-.14],[-.13,-.08]],0,0,.21,.05);
  for(const s of S){
    armor(head,-energy,s*.085,-.035,.249,.167,.025,.018,s*.4);
    shard(head,trim,s*.13,.15,-.04,.13,.48,.16,-s*.73);
    shard(head,violet,s*.24,.23,-.07,.12,.4,.11,-s*.71);
    armor(head,dark,s*.17,-.06,.02,.11,.27,.26,-s*.23);
    const arm=pivot(body,s*.48,.3,0);arms.push(arm);
    axle(arm,0,0,0,.14);
    const outline=[[-.26,.2],[.2,.31],[.49,.03],[.43,-.18],[.08,-.12],[-.22,-.04]].map(([x,y])=>[s*x,y]);
    panel(arm,trim,outline,s*.13,.07,.03,.38,0,0,-s*.14);
    panel(arm,paint,outline.map(([x,y])=>[x*.87,y*.81]),s*.13,.083,.249,.12,0,0,-s*.14);
    seams(arm,s*.18,.12,.318,.48,.17,trim);
    for(let j=0;j<3;j++)armor(arm,paint,s*(.22+j*.065),-.05-j*.12,.015,.45-j*.052,.23,.38,-s*.28,1,.71);
    if(s===1){
      for(let j=0;j<5;j++){
        const c=pivot(arm,s*(.05+j*.1),.17,-.05-j*.035);c.rotation.z=-s*(.18+j*.19);
        crystal(c,j%2?trim:violet,0,0,0,.2,.35+(j%3)*.12,.22);
        crystal(c,-(j===2?energy:boss?0xff7e22:0xab58e8),0,.03,.035,.1,.25+(j%3)*.09,.1);
      }
      crystal(arm,-energy,.32,.45,-.12,.25,.61,.2,-.28);
    }
    pipe(arm,dark,[0,-.14,0],[s*.075,-.55,.045],.096);
    pipe(arm,trim,[s*.07,-.25,.07],[s*.09,-.54,.09],.035);
    axle(arm,s*.08,-.58,.05,.117);
    armor(arm,paint,s*.1,-.82,.07,.22,.42,.27,-s*.1,1,.61);
    seams(arm,s*.1,-.8,.212,.17,.28,trim);
    armor(arm,trim,s*.11,-.98,.1,.24,.07,.28,-s*.1);
    crystal(arm,violet,s*.13,-.77,.19,.16,.32,.14,-s*.18);
    crystal(arm,-(boss?0xff6828:0xa855e8),s*.14,-.74,.23,.065,.22,.055,-s*.18);
    digits(arm,s*.11,-1.12,.1,dark,.92);
    const leg=pivot(root,s*.195,1.47,0);legs.push(leg);
    axle(leg,0,-.07,0,.145);
    armor(leg,paint,s*.05,-.32,.02,.31,.58,.34,-s*.12,1,.64);
    seams(leg,s*.05,-.3,.194,.24,.4,trim);
    armor(leg,trim,s*.14,-.22,.15,.11,.4,.1,-s*.2,1,.35);
    pipe(leg,dark,[s*.03,-.37,-.01],[s*.06,-.64,.03],.077);
    axle(leg,s*.08,-.67,.04,.12);
    panel(leg,trim,[[-.14,.12],[.08,.21],[.2,.02],[.1,-.18],[-.11,-.12]],s*.09,-.66,.21,.09);
    armor(leg,paint,s*.1,-.665,.269,.22,.21,.045,-s*.14,1,.6);
    armor(leg,paint,s*.1,-1,.02,.3,.57,.36,-s*.09,1,.56);
    seams(leg,s*.09,-1,.202,.21,.38,trim);
    armor(leg,trim,s*.16,-1.07,.187,.1,.41,.057,-s*.15,1,.4);
    crystal(leg,-energy,s*.07,-1.11,.213,.045,.24,.034,-s*.08);
    armor(leg,dark,s*.15,-1.34,.1,.4,.22,.64,0,.66,1);
    armor(leg,trim,s*.15,-1.32,.26,.36,.17,.35,0,.57,1);
  }
  // A ragged left shoulder mantle, like the approved crystal knight.
  const cape=pivot(arms[0],-.12,.23,-.26);
  panel(cape,violet,[[.15,0],[-.32,.06],[-.49,-.49],[-.63,-1.2],[-.5,-1.09],[-.54,-1.49],[-.31,-1.31],[-.2,-1.62],[-.02,-1.42],[.07,-.85]],0,0,0,.032,.13,-.19,-.04);
  for(let j=0;j<3;j++)panel(cape,paint,[[0,.02],[-.13,-.04],[-.28,-.68],[-.19,-.53],[-.2,-.84],[-.08,-.62]],-.1-j*.085,-.17-j*.22,.024,.015,.1,0,-.1);
  if(boss){
    // Angular radiant blades fan from the back. They share the crown's pose.
    for(const s of S)for(let j=0;j<6;j++){
      const ray=pivot(crown);ray.rotation.z=s*(.36+j*.31);
      panel(ray,paint,[[-.12,.27],[-.23,1.1],[-.1,1.78],[.18,1.07],[.12,.35]],0,0,0,.16);
      panel(ray,-0xff8321,[[-.09,.78],[-.1,1.12],[-.1,1.78],[.12,1.1]],0,0,.1,.025);
      panel(ray,-0xffd16c,[[-.04,1.04],[-.1,1.78],[.07,1.15]],0,0,.125,.013);
    }
    root.scale.set(1.2,1.2,1.18);
  }else root.scale.set(1,1.06,1);
  bake(root);return {root,body,head,arms,legs,crown,cape,bodyRestY,headHeight:boss?4.8:3.62};
}
export function foe(parent,id){return id===1||id===3?knight(parent,id===3):industrial(parent,id===2);}
