import * as T from 'three';
import {pivot,box,tube,armor,ring,glow} from './geometry.js';
import {mineral} from './mineral.js';
import {devices,deviceProgress} from './exploration.js';
import {ease} from './motion.js';

const ink=0x162431,blue=0x26405a,bronze=0xb98048,ivory=0xdedacb,steel=0x73818b;
const half=Math.PI/2,sides=[-1,1];
const colors={cell:0x5febff,lift:0xffae50,scan:0x70ffcf};

// Service plates are printed on both sides of the housing, below the hinges.
function plates(base){
  const c=document.createElement('canvas');
  c.width=512;c.height=768;
  const ctx=c.getContext('2d'),pos=[],uv=[];
  for(const [i,n] of devices.entries()){
    ctx.save();ctx.translate(0,i*256);
    ctx.fillStyle='#0b1721';ctx.fillRect(0,0,512,256);
    ctx.fillStyle='#e4dcc6';ctx.font='bold 130px Arial';ctx.fillText(n.code,21,143);
    ctx.font='bold 41px Arial';ctx.fillText(['ION CELL','HOIST','SPECTRA'][i],201,77,293);
    ctx.fillStyle='#a4b5bf';ctx.font='28px monospace';ctx.fillText('CL / P-'+n.code,204,125);
    ctx.fillStyle='#c88c51';ctx.fillRect(21,167,465,6);
    for(let j=0;j<28;j++)ctx.fillRect(22+j*17,190,j%5===0?9:4,32);
    ctx.restore();
    for(const s of sides)for(const [x,y] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){
      pos.push(n.x+(x-.5)*.94*s,1.23+y*.47,n.z+.698*s);
      uv.push(x,1-(i+1-y)/3);
    }
  }
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({map,metalness:.27,roughness:.58}));
  mesh.receiveShadow=true;base.add(mesh);
}

function foundation(g,tint){
  for(const [y,rt,rb,h,color] of [[.11,1.12,1.26,.22,ink],[.26,.87,1.08,.12,steel],
    [.39,.84,.86,.16,blue],[.53,.62,.84,.15,bronze],[1.19,.55,.55,1.25,ink],
    [1.84,.84,.63,.24,steel],[2,.82,.85,.12,ink],[2.11,.71,.83,.12,blue],[2.2,.48,.64,.08,bronze]]){
    tube(g,color,0,y,0,rt,rb,h,16);
  }
  for(let i=0;i<12;i++){
    const a=Math.PI*i/6,x=Math.sin(a),z=Math.cos(a);
    box(g,blue,.78*x,.3,.78*z,.26,.26,.48,0,a);
    tube(g,steel,1.1*x,.23,1.1*z,.046,.046,.062,6);
    tube(g,i%2?bronze:steel,.478*x,1.12,.478*z,.12,.12,1.26,10);
  }
  for(const s of sides){
    armor(g,blue,s*.68,1.22,0,.46,1.52,.92,-s*.089,.92,.66);
    armor(g,ivory,s*.78,1.34,0,.31,1.18,.99,-s*.089,1,.42);
    armor(g,ink,0,1.42,s*.563,1.33,.81,.25);
    box(g,bronze,0,1.45,s*.68,1.04,.56,.03);
    for(let i=0;i<4;i++)box(g,steel,0,.65+i*.092,s*.58,.81,.047,.11);
    for(const j of sides){
      box(g,-tint,s*.66,1.41,j*.518,.034,.46,.038);
      tube(g,ink,s*.57,1.47,j*.69,.043,.043,.046,6,half);
    }
  }
  ring(g,-tint,0,2.09,0,.782,.021,half);
  ring(g,-tint,0,.37,0,.86,.023,half);
}

// Opposed lock petals swing out before the spindle rises. The pivot stays
// on the brass spindle, rather than scaling down the device after activation.
function shutters(g,tint){
  return sides.map(s=>{
    const arm=pivot(g,s*.69,2.01,0);
    arm.name='Housing lock';
    armor(arm,blue,0,.59,0,.42,1.46,.84,.1*s,.77,1.1);
    armor(arm,ivory,s*.12,.75,0,.36,1.18,.9,.1*s,.92,1.06);
    armor(arm,bronze,s*.06,1.25,0,.31,.2,.82,.1*s);
    box(arm,-tint,-s*.23,.69,0,.068,.92,.32);
    for(const k of sides){
      tube(arm,ink,0,0,k*.45,.25,.25,.2,16,half);
      tube(arm,bronze,0,0,k*.576,.17,.17,.08,16,half);
      tube(arm,steel,0,0,k*.628,.103,.103,.043,8,half);
      box(arm,ink,s*.036,.71,k*.46,.12,.76,.03,0,0,s*.1);
      box(arm,-tint,0,.87,k*.485,.039,.36,.021,0,0,s*.1);
    }
    return arm;
  });
}

function cell(g){
  const gem=mineral(g);
  gem.scale.set(.92,1.36,.92);gem.rotation.z=-.08;
  tube(g,bronze,0,-.61,0,.21,.12,.13,12);
  ring(g,-colors.cell,0,-.56,0,.224,.022,half);
  return (t,open,drive,charge,reduced)=>{
    gem.material.uniforms.power.value=charge;
    gem.material.uniforms.time.value=t;
    g.rotation.y=reduced?0:.42*t+open*.65+drive*1.48;
    g.position.y=2.73+.47*open+(reduced?0:open*.066*Math.sin(t*2.6)+.13*drive);
  };
}

function winch(g){
  // Twin orange cable drums and the locking bridge on the hoist controller.
  for(const s of sides){
    tube(g,ink,s*.26,0,0,.37,.37,.42,16,0,0,half);
    for(let i=0;i<5;i++)ring(g,bronze,s*(.115+i*.07),0,0,.36,.042,0,half,16);
    tube(g,blue,s*.48,0,0,.46,.46,.076,12,0,0,half);
    for(const k of sides){
      box(g,-colors.lift,s*.27,0,.4*k,.27,.062,.04);
      box(g,ivory,s*.48,.31*k,0,.11,.18,.24);
    }
  }
  tube(g,steel,0,0,0,.19,.19,1.22,16,0,0,half);
  return (t,open,drive,charge,reduced,u)=>{
    g.position.y=2.64+.34*open;
    g.rotation.x=reduced?0:open*.42+Math.PI*4*ease(u,.14,.96);
  };
}

function scanner(g){
  tube(g,ink,0,0,0,.54,.49,.52,24,half);
  ring(g,ivory,0,0,.25,.47,.078);
  ring(g,bronze,0,0,-.26,.48,.055);
  for(const s of sides){
    ring(g,-colors.scan,0,0,s*.315,.35,.025);
    tube(g,blue,0,0,s*.29,.29,.35,.14,16,half);
    tube(g,-colors.scan,0,0,s*.366,.15,.16,.05,16,half);
    for(let i=-1;i<=1;i++)box(g,steel,i*.18,s*.51,0,.108,.086,.46);
  }
  return (t,open,drive,charge,reduced)=>{
    g.position.y=2.73+.36*open;
    g.rotation.y=reduced?0:open*(.29*Math.sin(t*1.56)-.4*drive);
    g.rotation.x=reduced?0:drive*.25*Math.sin(t*6.4);
  };
}

function sparks(parent){
  const count=64,attributes=new T.BufferGeometry(),p=new Float32Array(count*3);
  attributes.setAttribute('position',new T.BufferAttribute(p,3));
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{power:{value:0}},
    vertexShader:`
      uniform float power;
      varying float a;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(39./max(1.,-mv.z),1.,7.);
        a=power*smoothstep(2.18,2.62,position.y)*(1.-smoothstep(3.39,4.3,position.y));
      }`,
    fragmentShader:`
      varying float a;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.13,1.45,2.,a*(1.-smoothstep(.03,.5,r)));
      }`});
  const points=new T.Points(attributes,m);points.frustumCulled=false;parent.add(points);
  return (t,open,drive,reduced)=>{
    points.visible=!reduced&&open>.01;
    if(!points.visible)return;
    m.uniforms.power.value=.44*open+drive;
    for(let i=0;i<count;i++){
      const u=(t*(.39+.04*(i%7))+i*.618)%1,a=i*2.4+u*2+.5*t;
      const radius=(.24+.066*(i%6)+.42*drive)*(.66+Math.sin(u*3)*.56);
      p[3*i]=radius*Math.sin(a);p[3*i+1]=2.2+2.1*u;p[3*i+2]=radius*Math.cos(a);
    }
    attributes.attributes.position.needsUpdate=true;
  };
}

export function terminals(base){
  plates(base);
  const stops=devices.map(n=>{
    const g=pivot(base,n.x,0,n.z);
    g.name='Terminal '+n.id;
    const color=colors[n.id];
    foundation(g,color);
    const locks=shutters(g,color),hub=pivot(g);
    hub.name='Spindle';
    for(const part of [g,hub,...locks]){
      part.userData.satin=true;part.userData.propShadow=true;
    }
    if(n.id!=='cell'){
      // A nested shaft carries the drum and gimbal as the locks part.
      tube(g,ink,0,2.33,0,.24,.32,.36,16);
      tube(g,bronze,0,2.51,0,.25,.25,.09,16);
      tube(g,steel,0,2.65,0,.13,.13,.35,12);
    }else{
      tube(g,ink,0,2.246,0,.41,.46,.065,16);
      ring(g,-color,0,2.29,0,.312,.023,half);
    }
    const actuate=({cell,scan:scanner,lift:winch})[n.id](hub);
    const aura=glow(g,color,0,3,.42,3.6);
    const motes=n.id==='cell'?sparks(g):null;
    return {locks,hub,actuate,aura,motes};
  });
  const anchor=new T.Vector3();
  return (r,t,reduced)=>{
    let activeHub=null;
    for(const [i,n] of devices.entries()){
      const {locks,hub,actuate,aura,motes}=stops[i];
      const active=r?.operation?.node===n;
      const open=ease(r?.covers[n.id]??0);
      const used=r?.used.has(n.id);
      const u=active?deviceProgress(r):used?1:0;
      const drive=ease(u,.05,.4)*(1-ease(u,.74,1));
      const charge=(used?.06:.22)+.38*open+.32*drive;
      for(const [j,s] of sides.entries()){
        locks[j].rotation.z=-s*ease(open,.03*j,.87+.08*j)*.7;
      }
      const time=reduced?0:t;
      actuate(time,ease(open,.16,1),drive,charge,reduced,n.id==='lift'?r?.hoist??0:u);
      aura.position.y=hub.position.y;
      aura.material.opacity=charge*(reduced?.24:.48+.043*Math.sin(time*2));
      motes?.(time,open,drive,reduced);
      if(active||r?.near===n)activeHub=hub.getWorldPosition(anchor);
    }
    return activeHub;
  };
}
