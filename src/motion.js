// The final 800 ms insert ends on foot. Boarding has a separate clock
// which starts only after interacting with the parked cart.
export const RAIL={board:2200,ride:5000,brake:3100,length:48,z:4.25,floor:.43,seatZ:.36};
// Park one sleeper section beyond the combat bounds. Merge back onto
// the transfer path before the tunnel without moving the station portals.
export const cartStop={x:0,z:RAIL.z+2.4,w:2.22,d:2.78,h:2,reach:3.45};
export const INTRO_MS=1500;

// The simulation and the gait blend share exploration speeds (m/s).
// Enemy indices follow the station roster; pursuit timings are in seconds.
export const pilotPace={walk:5,run:6.5,sprint:8.4};
export function releaseMovement(r){
  r.keys.clear();
  r.stick=null;
}

// Input is measured in radii of the thumb pad. Leave a neutral zone for
// resting a thumb, a walking band for docking, and a distinct boost rim.
export function stickVector(x,y){
  const radius=Math.hypot(x,y);
  if(radius<=.14)return null;
  return {side:x/radius,forward:-y/radius,throttle:Math.min(1,(radius-.14)/.5),
    sprint:radius>=.91};
}
export const crewPaces=[
  {walk:2.3,run:4.65,hold:.32,full:.8},
  {walk:1.65,run:2.86,hold:.48,full:1.14},
  {walk:1.78,run:2.95,hold:.56,full:1.36},
  {walk:1.78,run:3.16,hold:.64,full:1.45}
];

// Real milliseconds since execution. Both the mixer and the rig use these
// same beats. Side vents blow first on the Regent, then its reactor.
export const guardWreck={duration:800,breach:145,blasts:[
  {at:42,side:0,size:1.22,level:1.03,rate:1.21}
]};
export const bossWreck={duration:1500,breach:405,blasts:[
  {at:44,side:-1,size:1.32,level:1.14,rate:1.1},
  {at:303,side:1,size:1.52,level:1.21,rate:.96},
  {at:607,side:0,size:2.17,level:1.79,rate:.73}
]};
export const sat=x=>Math.max(0,Math.min(1,x));
export function ease(x,a=0,b=1){
  const t=sat((x-a)/(b-a));
  return t*t*(3-2*t);
}
const bell=(x,a,b,c,d)=>ease(x,a,b)*(1-ease(x,c,d));
export const angleDelta=(to,from)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));

// Accelerate, hold speed through the tunnel, brake before the pilot stands.
// Integral of a trapezoidal speed curve, not a position jump at the portal.
export function railDistance(u){
  if(u>=.79)return RAIL.length;
  const t=sat(u/.79),r=.22;
  const x=t<r?t*t/(2*r):t>1-r?1-r-(1-t)**2/(2*r):t-r/2;
  return RAIL.length*x/(1-r);
}

export function railBeat(mode,elapsed){
  const board=mode==='return'?sat(elapsed/RAIL.board):1;
  const ride=mode==='depart'?sat(elapsed/RAIL.ride):0;
  const distance=railDistance(ride),arrival=distance>=RAIL.length/2;
  const seated=ease(board,.78,.99)*(1-ease(ride,.77,.85));
  const hop=ease(board,.45,.81),exit=ease(ride,.835,.978);
  const ascent=Math.sin(Math.PI*hop),descent=Math.sin(Math.PI*exit);
  return {
    board,ride,arrival,distance,offset:distance-(arrival?RAIL.length:0),
    z:cartStop.z+(RAIL.z-cartStop.z)*ease(ride,0,.27),
    approach:ease(board,.12,.5),hop,exit,seated,
    jump:ascent+descent, height:RAIL.floor*(hop-exit)+1.14*ascent+.93*descent,
    stow:ease(board,.17,.41)*(1-ease(ride,.863,.96)),
    fold:ease(board,.54,.88)*(1-ease(ride,.805,.915)),
    landing:bell(board,.74,.81,.81,.93)+bell(ride,.944,.977,.977,1),
    speed:bell(ride,0,.174,.616,.79),
    tunnel:bell(distance,14,20,30,38)
  };
}

// The lights and the horns share the spacing of each two-note signal (ms).
export const CUE_GAP={depart:290,phase:340};
export function signalCue(rail,age,reduced){
  const pulse=t=>bell(t,0,42,138,278);
  const travel=(rail?.ride??0)*RAIL.ride;
  const heat=bell(age,0,210,445,1310);
  const alarm=reduced?.4*heat:Math.max(pulse(age),pulse(age-CUE_GAP.phase),.23*heat);
  const send=reduced?0:Math.max(pulse(travel),pulse(travel-CUE_GAP.depart));
  const receive=ease(travel,RAIL.brake,RAIL.brake+120);
  const transit=bell(travel,0,70,3840,4390);
  return {heat,alarm,send,receive,transit};
}

// Commitment spans a whole phrase; limb and blade beats run independently.
// It never represents a heading or an accumulated camera rotation.
export function actionBeat(a,phrase,t,cinematic){
  const age=a?t-a.t:1e6,duration=a?.duration||300;
  const execution=cinematic?sat((t-cinematic.t)/(cinematic.end-cinematic.t)):0;
  const u=cinematic?.bot===a?.bot&&cinematic?
    .56+.44*ease(execution,0,.73):sat(age/duration);
  const block=a?.action==='招架',counter=a?.action==='招架反击';
  const name=a?.action;
  const chase=name==='凌空追斩'||name==='空中穿刺',dive=name==='俯冲终斩',switching=name==='换侧斜斩';
  const rising=name==='上挑'||name==='腾空斩',spinning=name==='回旋斩'||name==='凌空追斩';
  const sidestep=name==='侧闪斩'||switching,dash=name==='展翼突进'||name==='展翼突刺';
  const evade=a?.action==='闪避';
  const finish=!!a?.finish&&!block&&!evade,thrust=name==='破绽突刺'||name==='展翼突刺'||name==='空中穿刺';
  const side=a?.escape?.side??(a?.index%2?1:-1)*(phrase?.side??1);
  const pulse=Math.sin(Math.PI*u),cut=evade?0:bell(u,.16,.56,.56,1);
  const anticipation=evade?0:Math.sin(Math.PI*sat(u/.26))*.32;
  const life=phrase?t-phrase.t:0;
  // The user may need more than a second to spell a syllable. Stay on
  // the chosen shoulder while waiting; only release after a whole word.
  const partial=a?.finish===false;
  const hold=partial?ease(age,duration,duration+490):0;
  const linger=cinematic||partial?1:1-ease(age,duration,duration+530);
  const carry=phrase?.carry??0;
  const engage=(carry+(1-carry)*ease(life,0,510))*linger;
  const flightAge=phrase?.lift==null?-1:t-phrase.lift;
  // A leg changes lead through the arc, never by snapping to the new
  // strike side on a syllable boundary.
  const bank=evade?side:-(phrase?.side??1)*Math.cos(Math.PI*ease(flightAge,115,565));
  const slip=evade?bell(u,0,.23,.53,1):0;
  // A new aerial beat sustains lift. Without another syllable, coast
  // down instead of leaving the pilot hovering indefinitely.
  const coast=1-ease(age,duration+60,duration+390);
  const flight=chase?coast*(1-ease(execution,0,.65)):dive?1-ease(u,.16,.67):evade?.42*slip:flightAge<0?0:bell(flightAge,0,240,355,720)*(block?.17:1)*(1-ease(execution,0,.6));
  // The servo first draws the vanes in, then drives a downstroke before
  // contact (u=.56). A flight can coast across syllables without re-igniting.
  const power=block?0:evade||dash||counter||dive||chase?1:rising||sidestep?.83:finish?.68:spinning?.5:.42;
  const draw=power*bell(u,0,.135,.135,.32);
  const stroke=power*(bell(u,.135,.36,.36,.63)-.52*bell(u,.38,.68,.68,1));
  const boost=power*bell(u,.12,.29,.43,.85);
  const drive=evade?Math.max(slip*.8,1-ease(u,0,.34)):block?0:Math.max(boost,flight*.37);
  const swing=block||thrust||evade?0:side*(ease(u,.18,.77)*2-1)*pulse;
  const altitude=flight*(dive?1.86:chase?1.44+.59*pulse:rising?1.62:dash?1.28:.99);
  return {age,u,side,chase,dive,switching,altitude,life,evade,slip,engage,hold,action:a?.action,variation:phrase?.variation??0,execution,pulse,cut,anticipation,block,counter,rising,
    spinning,sidestep,dash,finish,thrust,swing,flight,bank,draw,stroke,drive,release:0,
    flourish:cinematic?ease(execution,.23,.86):0};
}

// A level, two-rail viaduct. Both ends run into enclosed receiving bays.
// Only reset a consist once the tail has disappeared inside a bay.
export function freightRun(seconds){
  const t=seconds%32,reverse=t>=14;
  const elapsed=reverse?t-14:t;
  const direction=reverse?-1:1;
  return {direction,x:direction*(-48+elapsed*12),visible:elapsed<10};
}
