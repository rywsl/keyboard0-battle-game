import {pivot,armor,box,tube,ring,shard,bake,glow,shadow} from './geometry.js';

const sides=[-1,1], pi=Math.PI;
const white=0xecf6ff, silver=0x9cacbf, navy=0x182343, black=0x0a1223, blue=0x2154ba,
  cyan=-0x59faff, ice=-0xeaffff, gold=0xffb647;

function joint(g,x,y,z,r){
  tube(g,black,x,y,z,r,r,r*2.25,12,0,0,pi/2);
  for(const s of sides){
    tube(g,silver,x+s*r*1.13,y,z,r*.77,r*.77,.032,10,0,0,pi/2);
    tube(g,navy,x+s*r*1.18,y,z,r*.42,r*.42,.044,8,0,0,pi/2);
  }
}

function wing(body,s){
  const g=pivot(body,.34*s,.38,.17);
  joint(g,0,0,0,.13);
  armor(g,navy,s*.30,.065,0,.72,.21,.21,s*.26);
  armor(g,silver,s*.30,.094,.09,.52,.115,.09,s*.26);
  for(let k=0;k<3;k++){
    const root=pivot(g,s*(.47+.115*k),.20-.26*k,.045-.085*k);
    root.rotation.z=s*(.66-.18*k);
    const len=1.04+.09*k;
    armor(root,navy,0,-len*.28,0,.31,len*.70,.19,0,1,.76);
    armor(root,k===0?blue:silver,0,-len*.19,.065,.30,len*.58,.15,0,1,.65);
    armor(root,white,s*.045,-len*.30,.123,.225,len*.67,.08,0,.94,.44);
    armor(root,blue,-s*.072,-len*.44,.1,.095,len*.59,.062,0,.9,.34);
    shard(root,blue,0,-len*.5,0,.21,len*.70,.19,pi);
    shard(root,cyan,-s*.02,-len*.59,.045,.128,len*.62,.112,pi);
    shard(root,ice,-s*.019,-len*.62,.075,.052,len*.51,.06,pi);
    box(root,navy,s*.016,-.148,.17,.215,.014,.014);
    tube(root,black,0,-.04,.185,.032,.032,.026,6,pi/2);
  }
  armor(g,blue,.51*s,.23,.12,.40,.25,.22,s*.3);
  armor(g,white,.53*s,.16,.205,.33,.18,.11,s*.27);
  box(g,cyan,.51*s,.185,.269,.17,.027,.018,0,0,s*.27);
  return g;
}

export function player(parent){
  const root=pivot(parent),body=pivot(root,0,2.02,0),wings=[],arms=[],legs=[];
  shadow(root,2.5,1.46);
  armor(body,black,0,-.08,0,.79,.82,.45,0,.99,.68);
  armor(body,white,0,.23,0,.93,.45,.47,0,1,.71);
  armor(body,blue,0,.08,.24,.46,.63,.22,0,.91,.68);
  armor(body,navy,0,.18,.35,.32,.49,.12,0,1,.67);
  armor(body,cyan,0,.19,.418,.145,.30,.06,0,1,.62);
  armor(body,ice,0,.23,.456,.057,.16,.012);
  glow(body,0x0ccfff,0,.19,.48,.72);
  for(let i=0;i<3;i++)box(body,navy,0,-.057-i*.056,.35,.2,.024,.035);
  armor(body,blue,0,-.38,.14,.36,.42,.32,0,1,.54);
  tube(body,black,0,.49,0,.126,.16,.21);
  const head=pivot(body,0,.695,-.04);
  armor(head,navy,0,0,0,.41,.41,.39,0,1,.7);
  armor(head,white,0,.03,.05,.412,.32,.36,0,1,.89);
  armor(head,blue,0,.134,.02,.13,.22,.44);
  armor(head,navy,0,-.073,.165,.27,.13,.14);
  box(head,cyan,0,.045,-.204,.33,.044,.023);
  for(const s of sides){
    shard(head,silver,.129*s,.029,0,.124,.43,.11,-s*.53);
    shard(head,white,.175*s,.072,.01,.074,.382,.09,-s*.52);
    armor(head,blue,s*.193,-.037,.015,.08,.21,.26,s*.2);
    box(head,cyan,s*.19,.023,.141,.042,.098,.016);
    armor(body,white,s*.22,.167,.249,.17,.48,.16,-s*.19,1,.66);
    armor(body,silver,s*.18,-.15,.177,.145,.24,.14,s*.33);
    wings.push(wing(body,s));
    const arm=pivot(body,s*.474,.292,0);
    arms.push(arm);
    joint(arm,0,0,0,.147);
    armor(arm,white,s*.048,-.01,-.025,.38,.31,.39,s*.22,.8,1);
    armor(arm,blue,s*.07,.065,-.025,.332,.15,.38,s*.22);
    tube(arm,navy,0,-.245,0,.12,.105,.35,8);
    joint(arm,0,-.414,0,.1);
    armor(arm,white,s*.044,-.61,-.044,.252,.38,.28,s*.18,1,.7,.22);
    armor(arm,blue,s*.049,-.696,.048,.19,.19,.129,0,.84,1);
    armor(arm,black,s*.068,-.876,-.084,.183,.21,.22);
    for(let k=0;k<3;k++)box(arm,0x51607b,s*.13,-.814-k*.052,-.139,.093,.033,.13);
    const leg=pivot(root,s*.185,1.59,0);
    legs.push(leg);
    joint(leg,0,-.07,0,.16);
    armor(leg,white,s*.048,-.37,0,.34,.56,.38,s*.163,1,.74);
    armor(leg,silver,s*.081,-.39,.165,.19,.38,.06,s*.14);
    armor(leg,white,s*.164,-.14,.047,.226,.395,.48,s*.285,1,.8);
    armor(leg,blue,s*.223,-.15,.268,.118,.254,.06,s*.27);
    joint(leg,s*.104,-.682,0,.14);
    armor(leg,navy,s*.128,-.97,0,.256,.49,.3,s*.12);
    armor(leg,white,s*.134,-.991,-.027,.347,.57,.39,s*.12,1,.66);
    armor(leg,blue,s*.148,-1.109,.133,.158,.389,.133,s*.12,.84,.64);
    armor(leg,cyan,s*.144,-1.073,.209,.036,.21,.02,s*.12);
    armor(leg,navy,s*.167,-1.316,0,.24,.237,.25);
    armor(leg,blue,s*.17,-1.442,-.079,.342,.239,.552,0,.69,1);
    armor(leg,white,s*.17,-1.388,.069,.28,.17,.225);
    box(leg,black,s*.17,-1.541,-.084,.335,.082,.541);
  }
  const blade=pivot(arms[1],.07,-.85,-.12);
  tube(blade,navy,0,.012,0,.056,.056,.68);
  for(let i=0;i<6;i++)tube(blade,silver,0,-.23+i*.09,0,.058,.058,.012);
  armor(blade,blue,0,.326,0,.57,.124,.16);
  armor(blade,white,0,.347,0,.21,.225,.18,pi/4);
  box(blade,cyan,0,.347,.098,.095,.095,.025,0,0,pi/4);
  armor(blade,blue,0,1.064,0,.193,1.425,.119,0,.53,1);
  armor(blade,white,0,1.082,.047,.161,1.426,.059,0,.49,1);
  for(const s of sides)armor(blade,cyan,s*.077,1.092,.05,.041,1.414,.055,s*.032,1,.94);
  box(blade,ice,0,1.086,.089,.037,1.28,.012);
  shard(blade,cyan,0,1.733,.026,.121,.318,.109);
  const tip=pivot(blade,0,2.045,0);
  glow(blade,0x29eaff,0,1.74,.1,.41);
  bake(root);
  return {root,body,arms,wings,legs,head,blade,tip};
}

const styles=[
  {paint:0xb5552c,light:0xe3a35a,iron:0x41252a,led:0xffb747},
  {paint:0x63539a,light:0xd39867,iron:0x251d45,led:0x50ffcd},
  {paint:0xec9918,light:0xffcc42,iron:0x292938,led:0xffffb9},
  {paint:0x822c2d,light:0xec8036,iron:0x2d192a,led:0xff4d16}
];

export function foe(parent,id){
  const {paint,light,iron,led}=styles[id];
  const boss=id===3,elf=id===1,heavy=id===2;
  const root=pivot(parent),body=pivot(root,0,1.71,0),arms=[],legs=[];
  const width=heavy?1.19:elf?.74:1;
  const crown=pivot(body,0,.35,-.3);
  shadow(root,2.9,1.68);
  armor(body,iron,0,-.216,0,.827*width,.868,.622);
  armor(body,paint,0,.142,0,1.208*width,.859,.71,0,1,.63);
  armor(body,iron,0,.134,.29,1.08*width,.663,.33,0,1,.56);
  armor(body,light,0,.21,.398,1.17*width,.27,.125,0,1,.73);
  if(elf||boss){
    armor(body,iron,0,.108,.469,.49,.49,.127,pi/4);
    armor(body,-led,0,.112,.541,.278,.278,.055,pi/4);
    armor(body,-0xfff6ca,0,.112,.571,.141,.141,.014,pi/4);
  }else{
    for(let k=0;k<3;k++){
      const r=.373-.062*k;
      tube(body,[iron,light,-led][k],0,.12,.46+.044*k,r,r,.091,12,pi/2);
    }
    for(const s of sides)box(body,iron,.109*s,.12,.62,.023,.46,.028);
    box(body,iron,0,.12,.621,.51,.028,.028);
  }
  glow(body,led,0,.13,.66,1.07,1,.67);
  armor(body,black,0,.694,.037,.658,.5,.541,0,.85,1);
  armor(body,paint,0,.815,.016,.71,.273,.589,0,.72,1);
  armor(body,iron,0,.683,.308,.544,.197,.11);
  for(const s of sides){
    armor(body,-led,s*.116,.69,.367,.169,.081,.042,s*(boss?.32:.12));
    armor(body,light,s*.281,.59,.24,.102,.251,.168,-s*.28);
    if(elf||boss){
      shard(body,light,s*.16,.843,0,.168,.56,.184,-s*.66);
      shard(body,-led,s*.15,.85,.08,.067,.48,.08,-s*.66);
    }else if(!heavy){
      tube(body,iron,s*.459,.736,-.294,.136,.136,.79);
      for(let i=0;i<3;i++)tube(body,light,s*.459,.795+i*.141,-.294,.163,.163,.05);
    }else{
      tube(body,iron,s*.422,.575,-.076,.204,.193,.71,8);
      tube(body,light,s*.422,.872,-.076,.219,.219,.093,8);
    }
    const arm=pivot(body,s*width*.677,.258,0);
    arms.push(arm);
    joint(arm,0,0,0,.212);
    armor(arm,paint,s*.153,.019,0,elf?.526:.743,.539,.751,s*.254,.86,1);
    armor(arm,light,s*.176,-.103,.04,elf?.575:.785,.118,.785,s*.254);
    if(heavy){
      for(let j=0;j<3;j++)box(arm,iron,s*(.032+.15*j),-.1+.035*j,.444,.067,.112,.025,0,0,-.44);
    }
    for(const side of sides)tube(arm,iron,s*(.14+.17*side),.109,.361,.038,.038,.048,8,pi/2);
    if(elf||boss){
      for(let i=0;i<3;i++){
        shard(arm,[paint,light,iron][i],s*(.04+i*.128),.171,-.066,.294,.688-i*.072,.281,-s*(.35+.4*i));
        shard(arm,-led,s*(.04+i*.128),.194,.014,.165,.533-i*.071,.121,-s*(.35+.4*i));
      }
    }
    tube(arm,iron,.134*s,-.486,0,.179,.192,.648,8);
    joint(arm,s*.142,-.64,.033,.159);
    if(heavy&&s===1){
      tube(arm,light,.139,-.883,.142,.307,.405,.469,10,-.251);
      for(let i=0;i<5;i++){
        const r=.341-i*.062;
        tube(arm,i%2?iron:silver,.142,-1.157-i*.14,.241+i*.059,r,r-.061,.19,10,-.39);
      }
    }else{
      armor(arm,paint,.15*s,-.892,.116,elf?.283:.479,.641,.557,s*.109,1,.79,-.26);
      for(let j=0;j<2;j++)tube(arm,j?light:iron,.16*s,-.796-j*.29,.143,elf?.189:.283,elf?.189:.283,.078,10,-.24);
      armor(arm,iron,.178*s,-1.252,.216,.385,.29,.354);
      for(let j=0;j<3;j++)shard(arm,elf?light:silver,.178*s+.113*(j-1),-1.279,.33,.118,.313,.156,pi,-.276);
    }
    const leg=pivot(root,.256*s,1.252,0);
    legs.push(leg);
    armor(leg,iron,s*.078,-.278,0,.371,.57,.364,s*.276);
    armor(leg,paint,s*.19,-.136,.041,.257,.473,.557,s*.329);
    joint(leg,s*.142,-.494,0,.167);
    armor(leg,paint,s*.192,-.789,.021,elf?.336:.515,.58,.549,s*.151,1,.83);
    armor(leg,iron,s*.162,-.577,.259,.348,.289,.201);
    armor(leg,light,s*.162,-.551,.346,.261,.086,.09);
    armor(leg,iron,s*.234,-1.101,.111,elf?.461:.605,.269,.853,0,.77,1);
    armor(leg,paint,s*.234,-1.061,.256,elf?.44:.593,.172,.6,0,.68,1);
  }
  if(boss){
    crown.scale.set(1.14,.7,.97);
    for(const s of sides){
      armor(body,0x9e3e23,s*.21,-.31,.32,.248,.467,.18,-s*.38,1,.49);
      shard(body,-0xff941c,s*.127,.86,.16,.115,.37,.157,-s*.34);
      armor(body,iron,s*.244,.743,.364,.216,.09,.11,s*.38);
      armor(body,-0xffd06c,s*.125,.671,.399,.163,.031,.017,s*.32);
      for(let j=0;j<3;j++)box(body,-led,s*.352,-.194-j*.062,.291,.131,.018,.087,0,0,s*.26);
    }
    ring(crown,light,0,0,0,1.145,.059);
    ring(crown,-led,0,0,0,1.051,.029);
    for(let i=-6;i<=6;i++){
      const blade=pivot(crown);
      blade.rotation.z=i*.335;
      const h=i%2===0?1.45:1.13;
      shard(blade,iron,0,.78,0,.746,h,.32);
      shard(blade,paint,0,.841,.089,.647,h-.034,.245);
      shard(blade,-0xff8d21,0,.921,.184,.308,h-.14,.163);
      shard(blade,-0xffdf77,0,.964,.233,.121,h-.235,.085);
    }
  }
  root.scale.setScalar([1.013,1.085,1.116,1.235][id]);
  bake(root);
  return {root,body,arms,legs,crown};
}

export function cart(parent){
  const g=pivot(parent);
  armor(g,navy,0,.656,0,2.18,.725,1.83,0,1,.79);
  for(const s of sides){
    box(g,silver,0,1.021,.873*s,2.28,.092,.159);
    box(g,silver,s*1.074,1.021,0,.132,.092,1.79);
    box(g,navy,0,.31,.69*s,1.98,.166,.232);
    for(const t of sides){
      tube(g,black,s*.825,.193,t*.547,.214,.214,.22,14,0,0,pi/2);
      tube(g,silver,s*.95,.193,t*.547,.124,.124,.078,12,0,0,pi/2);
    }
    for(let i=0;i<4;i++)box(g,gold,s*(.478+i*.126),.774,.934,.067,.204,.038,0,0,-.44);
  }
  armor(g,blue,0,.752,.915,.39,.39,.113,pi/4);
  armor(g,cyan,0,.752,.981,.223,.223,.029,pi/4);
  shadow(g,3.2,2.58);
  return bake(g);
}
