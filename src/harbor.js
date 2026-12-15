import * as T from 'three';
import {armor,box,pivot,ring,sector,tube} from './geometry.js';

// All moving assemblies are driven from the same absolute harbour clock.
// No incremental state: frame 181 of the reel can be resumed directly.
const night=0x101d29,black=0x09121d,navy=0x263c51,blue=0x435a6c,steel=0x687985;
const pearl=0xc1beaa,copper=0xb37a43,ice=-0x72daf0,amber=-0xffa85c;
const pi=Math.PI,half=pi/2,tau=2*pi;
function link(g,c,a,b,r){
  const [x,y,z]=b.map((v,i)=>v-a[i]);
  tube(g,c,a[0]+x/2,a[1]+y/2,a[2]+z/2,r,r,Math.hypot(x,y,z),7,
    Math.atan2(Math.hypot(x,z),y),Math.atan2(x,z));
}

// A stepped parabolic reflector. The narrow radial seams reveal the dark
// substrate rather than sharing depth with a second set of bright faces.
export function arrayDish(city,x,z,h){
  tube(city,night,x,h/2-1,z,1.45,2.7,h+2,12);
  for(const [d,r] of [[-11,2.1],[-8,2.8],[-4,2.18],[-1,2.68]]){
    tube(city,blue,x,h+d,z,r,r-.68,1.1,16);
    tube(city,copper,x,h+d+.6,z,r+.06,r+.06,.18,24);
    tube(city,night,x,h+d+.88,z,r-.17,r-.23,.38,24);
  }
  for(let i=0;i<12;i++){
    const a=i*tau/12,dx=Math.sin(a),dz=Math.cos(a);
    box(city,i%3?navy:pearl,x+1.66*dx,h-5.1,z+1.66*dz,.68,7.5,.44,0,a);
    if(i%3===0)box(city,amber,x+1.91*dx,h-5.5,z+1.91*dz,.17,2.48,.07,0,a);
    box(city,i%4?ice:blue,x+2.49*dx,h-.14,z+2.49*dz,1.02,.16,.1,0,a);
  }
  const yoke=pivot(city,x,h,z);
  yoke.name='Azimuth drive';
  yoke.userData.satin=true;
  tube(yoke,navy,0,.32,0,2.27,2.4,.51,24);
  tube(yoke,steel,0,.7,0,1.98,2.02,.24,24);
  for(const s of [-1,1]){
    armor(yoke,pearl,1.4*s,1.91,-.73,.74,3.06,1.46,0,.76,1,.38);
    tube(yoke,night,1.41*s,3.12,-1.22,.83,.83,.93,20,0,0,half);
    tube(yoke,copper,1.91*s,3.12,-1.22,.57,.57,.18,20,0,0,half);
    link(yoke,steel,[s*1.39,.86,.54],[s*1.35,2.97,-1.15],.12);
  }
  const dish=pivot(yoke,0,3.66,-.29);
  dish.name='Receiver petals';
  tube(dish,night,0,0,-.71,1.6,.94,1.14,24,half);
  tube(dish,navy,0,0,.04,.84,1.57,.46,24,half);
  tube(dish,copper,0,0,.31,.46,.62,.18,16,half);
  for(const [r,d,t,c] of [[.94,.23,.11,steel],[2.57,.42,.078,night],[4.13,1.12,.105,night],
    [5.34,1.98,.18,night],[5.4,2.1,.08,copper],[5.3,2.25,.052,pearl]]){
    ring(dish,c,0,0,d,r,t,0,0,72);
  }
  const parabola=r=>.16+.071*r*r;
  for(let i=0;i<18;i++){
    const a=i*tau/18,dx=Math.cos(a),dy=Math.sin(a);
    for(const [j,r,b] of [[0,.84,2.56],[1,2.59,4.1],[2,4.14,5.31]]){
      const z0=parabola(r),z1=parabola(b);
      const color=j===2&&i%6===0?copper:[0x9eacaf,0xb6bdb4,0x758c9b,0x95a6af][(i+3*j)%4];
      sector(dish,color,0,0,0,[[r,z0],[b-.05,z1],[b,z1-.055],[b,z1-.18],[r,z0-.18]],a,.337,4);
    }
    const c=Math.cos(a+.17453),s=Math.sin(a+.17453);
    link(dish,navy,[.86*c,.86*s,-.51],[4.15*c,4.15*s,1.15],.095);
    link(dish,steel,[4.15*c,4.15*s,1.15],[5.3*c,5.3*s,2.04],.092);
    if(i%6===0){
      const end=[.24*dx,.24*dy,4.22];
      for(const offset of [-.19,.19]){
        const X=Math.cos(a+offset),Y=Math.sin(a+offset);
        link(dish,night,[4.98*X,4.98*Y,1.89],end,.065);
      }
      link(dish,copper,[5.16*dx,5.16*dy,2.05],end,.094);
      box(dish,navy,5.26*dx,5.26*dy,2.26,.57,.57,.37,0,0,a);
    }
  }
  for(const [d,r,h,c] of [[3.77,.38,.69,night],[3.5,.51,.19,copper],[4.18,.5,.24,blue],[4.42,.35,.25,pearl],[4.6,.19,.13,ice]]){
    tube(dish,c,0,0,d,r,r,h,16,half);
  }
  return t=>{
    yoke.rotation.y=.62+.59*Math.sin(t*.31);
    dish.rotation.x=-.51+.089*Math.sin(t*.33);
  };
}

// A fixed service cradle with a counter-rotating clamp ring and induction
// race. Keep the two tracks on separate radii, including their guide lights.
export function orbitalDock(parent){
  const g=pivot(parent,9,35,-36);
  g.name='Transfer cradle';g.rotation.y=-.26;
  for(const s of [-1,1]){
    armor(g,navy,s*9.09,-8.4,0,2.2,9.4,3.7,-s*.145,.6,1);
    armor(g,night,s*9.71,-4,0,1.78,4.03,4.6,-s*.31);
    box(g,copper,s*9.62,-4.6,2.35,.27,2.03,.18,0,0,-s*.31);
    box(g,blue,s*10.12,-5.9,1.9,4.4,.29,2.5);
    for(let k=0;k<6;k++)box(g,steel,s*(8.35+k*.71),-5.48,3.06,.071,.72,.084);
    box(g,copper,s*10.12,-5.14,3.06,3.79,.076,.086);
    for(let k=0;k<4;k++)box(g,k===1?amber:steel,s*(8.6+k*.94),-6.2,3.08,.69,.19,.19);
  }
  box(g,night,0,-13.04,0,23,1.14,5.25);
  for(const s of [-1,1]){
    box(g,blue,11.3*s,-17,0,1.4,11,3.7,0,0,s*.23);
    for(let j=0;j<9;j++){
      const x=s*(j+.5)*1.21;
      box(g,blue,x,-13.02,2.67,1.01,.58,.18);
      box(g,j%3===0?amber:night,x,-13.05,2.78,.71,.14,.1);
    }
  }
  const outer=pivot(g),inner=pivot(g);
  outer.name='Mooring locks';inner.name='Induction race';
  inner.userData.satin=true;
  const track=(group,c,r,d,w,z)=>sector(group,c,0,0,z,[[r,d],[r+w-.12,d],[r+w,d-.12],[r+w,-d],[r,-d]],0,tau,96);
  track(outer,night,9.54,1.04,1.38,0);
  track(inner,black,8.44,.71,.86,0);
  for(const [r,t,d,c] of [[11.22,.11,.31,steel],[10.82,.1,1.09,copper],[9.68,.1,1.06,steel],[9.43,.065,.87,amber]]){
    ring(outer,c,0,0,d,r,t,0,0,96);
  }
  for(const [r,t,d,c] of [[8.32,.082,.87,blue],[8.75,.068,.79,ice],[9.18,.12,.73,copper]]){
    ring(inner,c,0,0,d,r,t,0,0,96);
  }
  for(let i=0;i<32;i++){
    const a=i*tau/32,dx=Math.cos(a),dy=Math.sin(a);
    const shoe=(obj,c,r,d,w,h,l)=>box(obj,c,dx*r,dy*r,d,w,h,l,0,0,a);
    const clamp=i%4===0;
    sector(outer,clamp?navy:i%2?blue:0x354856,0,0,0,
      [[9.84,1.25],[10.62,1.25],[10.73,1.13],[10.73,.89],[9.84,.89]],a,.181,4);
    shoe(inner,i%2===0?steel:blue,8.82,.9,.56,1.34,.33);
    shoe(inner,night,8.87,1.09,.31,1.09,.08);
    shoe(inner,i%4?ice:amber,8.81,1.17,.12,i%4?.67:1.08,.11);
    if(clamp){
      armor(outer,pearl,dx*10.24,dy*10.24,.66,2.62,1.52,2.67,a,.84,1);
      shoe(outer,night,10.1,2.02,1.87,.68,.23);
      shoe(outer,copper,10.34,2.17,1.03,.43,.16);
      shoe(outer,amber,9.59,2.22,.28,.36,.11);
      for(const s of [-1,1])shoe(outer,navy,10.24+s*.99,2.02,.21,.84,.28);
    }else{
      shoe(outer,night,10.27,1.26,.61,1.17,.1);
      if(i%2){
        for(const k of [-.36,0,.36]){
          box(outer,steel,dx*10.3-dy*k,dy*10.3+dx*k,1.37,.54,.15,.14,0,0,a+.27);
        }
      }else{
        shoe(outer,ice,10.27,1.38,.19,1.02,.08);
        shoe(outer,pearl,11.13,.63,.52,1.35,.74);
      }
    }
  }
  return t=>{outer.rotation.z=.038*t;inner.rotation.z=-.093*t;};
}

// A formation of winged commuters. The vector pods share one hinge per
// hull. Exhaust uses a tapered, depth-tested strip, not a line of sprites.
function wakes(group){
  const vertices=[],uv=[];
  for(const s of [-1,1]){
    const x=-1.49,z=s*.74;
    for(const [u,v] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){
      vertices.push(x-1.75*u,-.04+(v-.5)*(.38-.25*u),z);
      uv.push(u,v);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`varying vec2 st;
    void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;
    void main(){
      float edge=1.-smoothstep(.04,.5,abs(st.y-.5));
      gl_FragColor=vec4(.13,.64,1.,edge*(1.-st.x)*(1.-st.x)*.66);
    }`
  });
  const exhaust=new T.Mesh(geo,mat);
  group.add(exhaust);
}

export function commuters(city){
  const formation=pivot(city);
  formation.name='Express flight';
  const fleet=[];
  for(let i=0;i<3;i++){
    const hull=pivot(formation,-i*3.84,i*.81,i*1.9);
    hull.name='Cabin '+i;
    hull.userData.satin=true;
    const paint=i===1?copper:pearl;
    armor(hull,night,0,0,0,3.57,.56,1.15,0,.81,.99);
    armor(hull,paint,.18,-.09,0,3.43,.32,1.24,.038,1,.84);
    armor(hull,navy,-.57,.21,0,1.89,.45,1.03,-.054,.8,1);
    armor(hull,black,.65,.29,0,1.63,.49,.92,-.13,.44,1.04);
    armor(hull,0x39798b,.74,.32,0,1.4,.29,.95,-.14,.47,1);
    for(const s of [-1,1]){
      box(hull,steel,-.57,.02,s*.83,1.1,.13,1.1,0,-s*.56);
      armor(hull,paint,-.94,.16,s*1.24,.62,.66,.105,.62,.65,1);
      box(hull,ice,1.58,.027,s*.47,.42,.095,.24,0,s*.35);
      box(hull,navy,-.16,.18,s*.54,.72,.16,.1);
      box(hull,amber,-1.09,.26,s*1.21,.21,.075,.14);
    }
    const engine=pivot(hull,-.8,-.04,0);engine.userData.satin=true;
    for(const s of [-1,1]){
      tube(engine,blue,0,0,s*.74,.14,.24,1.28,10,0,0,-half);
      tube(engine,night,-.56,0,s*.74,.25,.23,.37,10,0,0,-half);
      tube(engine,ice,-.78,0,s*.74,.16,.21,.19,10,0,0,-half);
    }
    wakes(hull);
    fleet.push({hull,engine});
  }
  return t=>{
    const a=t*.138;
    formation.position.set(22*Math.sin(a)+2.8,36+.64*Math.sin(t*.4),-23-5*Math.cos(a));
    formation.rotation.y=-Math.atan2(5*Math.sin(a),22*Math.cos(a));
    fleet.forEach(({hull,engine},i)=>{
      hull.rotation.x=.14*Math.cos(a)+.054*Math.sin(1.4*t+i);
      hull.rotation.z=.068*Math.cos(.85*t+i);
      engine.rotation.z=.12+.105*Math.cos(1.27*t+i);
    });
  };
}
