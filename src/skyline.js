import {bridgeWindows,servicePanels,storageSkin} from './port-cladding.js';
import {freightRun} from './motion.js';
import {arrayDish,commuters,orbitalDock} from './harbor.js';
import {bake,box,armor,pivot,tube,glow,ring,dome,panel,sector} from './geometry.js';

const dark=0x14202b,trim=0xb08247,iron=0x364c5d,cyan=-0x60c5dc,amber=-0xffad55;
const half=Math.PI/2,ivory=0xcac5af,black=0x0a1722,plate=0x516472;

function mast(city,x,h,z,length){
  tube(city,iron,x,h+length/2,z,.043,.15,length,7);
  box(city,-0xff5925,x,h+length,z,.19,.27,.19);
  glow(city,0xff5113,x,h+length,z,1.9,1.9,.63);
}

// Staggered command decks hang from one off-centre service spine.
function exchange(city,x,z,h,glass,panels){
  // The spine must stop inside the projecting decks. Coincident front
  // faces used to alternate at the subpixel edges during the title drift.
  armor(city,dark,x,h-12,z,6.2,17,6.23,0,.68,1);
  const floor=x<0?15:0;
  box(city,dark,x-6,(h-18+floor)/2,z,5,h-18-floor,6);
  box(city,iron,x-3,h-18,z,13,1.3,6);
  const near=x<0;
  for(let i=0;i<5;i++){
    const y=h-3.4*i,w=7+i*1.22,dx=x-i*.48;
    armor(city,iron,dx,y-1.65,z,w,3.27,7,0,.91,1);
    const side=dx+w*.5;
    box(city,black,dx,y-.95,z,w+.24,1.25,7.13);
    box(city,dark,dx,y-.23,z,w+.72,.37,7.68);
    box(city,trim,dx,y-.103,z,w+.78,.12,7.76);
    box(city,plate,dx,y-1.47,z,w+.38,.17,7.39);
    glass.strip(dx,y-1.29,z,w+.3,i);
    // Compression struts and heat exchangers beneath each overhang.
    const count=5+i;
    for(let j=0;j<=count;j++){
      const u=dx+(j/count-.5)*(w+.33);
      box(city,j%3?iron:plate,u,y-.93,z+3.61,.084,1.12,.19,-.08);
      if(j===count)continue;
      const mid=u+(w+.33)*.5/count;
      box(city,dark,mid,y-1.55,z+3.61,.83,.16,.29);
      box(city,j%3===0?trim:iron,mid,y-1.52,z+3.78,.59,.078,.089);
    }
    for(const sideZ of [-3.37,-1.67,0,1.67,3.37]){
      box(city,iron,side+.17,y-.94,z+sideZ,.18,1,.112);
      box(city,black,side-.36,y-2.28,z+sideZ,.56,1.07,.39,0,0,.47);
      box(city,i%2===0?ivory:plate,side-.09,y-2.18,z+sideZ,.22,1.42,.26,0,0,.44);
    }
    for(let k=0;k<4;k++)box(city,black,side-.15,y-1.89-k*.24,z,.14,.112,5.89);
    const face=dx+.084*w;
    box(city,black,face,y-2.31,z+3.51,w*.61,1.17,.12);
    if(near&&i%2===1){
      const width=w*.49;
      armor(city,dark,face,y-2.31,z+3.71,width+.56,1.29,.72);
      panels.face(face,y-2.31,z+4.09,width,1.08,i===1?0:2);
      for(const s of [-1,1]){
        box(city,iron,face,y-2.31+s*.57,z+4.11,width+.21,.082,.18);
        box(city,trim,face+s*width*.37,y-1.74,z+4.23,.69,.1,.16);
      }
    }else{
      for(let j=0;j<5;j++)box(city,j===0?plate:iron,face,y-1.87-j*.217,z+3.64,w*.59,.089,.23,-.36);
      for(let j=-2;j<=2;j++)box(city,black,face+j*.147*w,y-2.28,z+3.76,.08,1.19,.14);
    }
    if(near){
      const w2=side+.31,deck=i===2||i===4;
      for(const k of [-1,1]){
        box(city,black,side-.17,y-1.57,z+k*3.46,.57,.16,.36);
        box(city,cyan,side+.154,y-1.54,z+k*3.46,.073,.085,.21);
        const py=y-2.43+k*.085;
        tube(city,trim,side-.75,py,z+3.8,.054,.054,1.51,8,0,0,half);
        tube(city,trim,side,py,z+3.52,.054,.054,.63,8,half);
        for(const off of [0,.69,1.42])tube(city,dark,side-off,py,z+3.8,.079,.079,.091,8,0,0,half);
      }
      if(deck){
        box(city,iron,w2,y-2.94,z,1.73,.17,7.76);
        box(city,dark,w2+.84,y-3.05,z,.22,.25,7.88);
        for(let j=0;j<=9;j++){
          const gz=z-3.8+j*.84;
          box(city,iron,w2+.82,y-2.5,gz,.073,.91,.07);
          if(j%3===0)box(city,amber,w2+.974,y-3,gz,.08,.091,.52);
        }
        for(const lift of [.34,.89]){
          box(city,trim,w2+.82,y-2.94+lift,z,.061,.052,7.64);
          box(city,trim,w2,y-2.94+lift,z+3.78,1.67,.052,.058);
        }
      }
      // End caps under the window overhang, with an inset maintenance rail.
      for(let j=0;j<6;j++){
        const dx=side-.46-j*1.03;
        box(city,iron,dx,y-.24,z+3.88,.96,.21,.15);
        box(city,j===0?amber:plate,dx,y-.27,z+3.97,.63,.068,.065);
      }
    }
    for(const j of [-1,1]){
      const px=face+j*.297*w;
      armor(city,i%2===1?ivory:plate,px,y-2.27,z+3.79,.46,1.33,.45,-.13*j,.86,1);
      box(city,black,px,y-2.25,z+4.02,.21,.59,.07);
      box(city,i%2===0?amber:iron,px,y-2.08,z+4.07,.12,.16,.05);
    }
    box(city,iron,dx,y-3.03,z+3.61,w*.87,.21,.46);
    for(let j=0;j<3;j++){
      box(city,black,dx+(j-1)*w*.24,y-3.07,z+3.85,w*.22,.15,.11);
      box(city,j===2?trim:plate,dx+(j-1)*w*.24,y-3.06,z+3.93,w*.2,.075,.04);
    }
  }
  const shaft=x-2.5;
  armor(city,dark,shaft,h-8,z+3.79,1.7,21,1.4);
  for(const s of [-1,1]){
    tube(city,s===1?plate:trim,shaft+s*.82,h-7.86,z+4.28,.155,.155,19.6,12);
    for(let j=0;j<8;j++){
      tube(city,dark,shaft+s*.82,h+1.21-j*2.4,z+4.28,.2,.2,.21,12);
      box(city,iron,shaft+s*.28,h+.56-j*2.42,z+4.57,.33,2.3,.31);
    }
  }
  box(city,black,shaft,h-6,z+4.62,.39,15.7,.29);
  for(let j=0;j<5;j++){
    const y=h+.35-j*3.15;
    box(city,j===3?cyan:amber,shaft,y,z+4.82,.096,2.55,.16);
    box(city,trim,shaft,y-1.5,z+4.84,.64,.15,.2);
    if(near)for(const s of [-1,1]){
      const r=shaft+.44*s;
      box(city,plate,r,y,z+4.77,.21,2.76,.17);
      box(city,black,r,y,z+4.866,.125,1.86,.055);
      for(let k=-2;k<=2;k++)box(city,k===1?trim:iron,r,y+k*.32,z+4.9,.158,.118,.091);
      box(city,dark,r,y-1.52,z+4.79,.55,.34,.21);
      box(city,trim,r,y-1.53,z+4.92,.38,.086,.13);
    }
  }
  armor(city,plate,shaft,h+2.12,z+3.83,1.98,.62,1.82);
  for(let j=0;j<5;j++){
    const px=x-2+j*.88;
    box(city,iron,px,h+.32,z+2.1,.76,.78,1.3);
    for(let k=0;k<3;k++)box(city,dark,px,h+.11+k*.19,z+2.77,.59,.104,.095);
    tube(city,j%2?plate:trim,px,h+.89,z+1.77,.19,.23,.44,12);
  }
  armor(city,iron,x+1.96,h+.78,z-1,1.4,1.56,2.73);
  for(let j=0;j<4;j++)box(city,black,x+1.96,h+.42+j*.24,z+.37,.94,.13,.084);
  mast(city,shaft,h+2.4,z+3.8,5);
  mast(city,x+1.89,h+1.43,z-1,2.73);
  for(let j=0;j<7;j++)box(city,plate,x+j*.51,h+.32,z+3.63,.045,.71,.065);
  box(city,trim,x+1.53,h+.68,z+3.63,3.14,.062,.069);
}

function reservoir(city,x,z,h,r,shared=false){
  const near=r===4.1;
  if(near)storageSkin(city,x,h,z,r);
  else tube(city,0x456576,x,h-9,z,r,r,18,32);
  const support=x>0?23:x;
  if(!shared){
    const floor=x>0?15:0;
    tube(city,dark,support,(h-18+floor)/2,z,2.5,3.4,h-18-floor,12);
  }
  box(city,iron,(x+support)/2,h-18,z,Math.abs(x-support)+2*r,1.4,2*r);
  if(support!==x)box(city,iron,x+4,h-22,z,1,11,1,0,0,.79);
  dome(city,iron,x,h,z,2*r,r*1.07,2*r);
  if(near){
    // Jacket flanges with a perimeter catwalk, ladder cage and vent banks.
    for(const d of [.08,3.32,7.34,10.58,14.11]){
      const y=h-d;
      tube(city,dark,x,y,z,r+.18,r+.18,.36,48);
      tube(city,d<1||d>5?iron:trim,x,y+.16,z,r+.25,r+.25,.128,48);
      tube(city,plate,x,y-.19,z,r+.24,r+.24,.083,48);
      if(d===.08||d===10.58)tube(city,cyan,x,y-.29,z,r+.07,r+.07,.071,48);
    }
    for(const d of [.55,7.45]){
      const y=h-d;
      for(const [rise,t,c] of [[0,.11,iron],[.46,.036,dark],[.83,.053,trim]]){
        ring(city,c,x,y+rise,z,r+.91,t,half,0,64);
      }
      sector(city,iron,x,y,z,[[r+.08,.015],[r+.83,.015],[r+.97,-.073],[r+.97,-.17],[r+.08,-.17]],0,Math.PI*2,56,-half);
      for(let i=0;i<28;i++){
        const a=i*Math.PI/14,dx=Math.sin(a),dz=Math.cos(a);
        box(city,dark,x+dx*(r+.91),y+.4,z+dz*(r+.91),.076,.82,.08,0,a);
        if(i%2===0){
          box(city,iron,x+dx*(r+.45),y-.54,z+dz*(r+.45),.18,1.28,.17,.78,a);
          box(city,black,x+dx*(r+.9),y-.08,z+dz*(r+.9),.55,.31,.31,0,a);
          box(city,amber,x+dx*(r+1.08),y-.09,z+dz*(r+1.08),.32,.083,.074,0,a);
        }
      }
    }
    for(let j=0;j<18;j++){
      const a=j*Math.PI/9,dx=Math.sin(a),dz=Math.cos(a);
      // Raised crown panels end at a recessed service channel.
      sector(city,j%4?ivory:plate,x,h-2.08,z,
        [[r+.016,1.04],[r+.212,1.04],[r+.32,.89],[r+.32,-.83],[r+.205,-.99],[r+.016,-.99]],
        a-half,.316,4,-half);
      for(const [d,w,b,c] of [[1.46,.67,.21,black],[2.63,.44,.14,trim],[3.32,.35,.49,iron]]){
        box(city,c,x+dx*(r+.334),h-d,z+dz*(r+.334),w,b,.084,0,a);
      }
      if(j>0&&j<9)continue;
      if([15,16,17].includes(j))continue;
      const k=j===0||j===14;
      const radius=r+(k?.45:.15);
      const X=x+dx*radius,Z=z+dz*radius;
      tube(city,k?trim:plate,X,h-8.61,Z,k?.224:.113,k?.224:.113,15.37,12);
      for(const y of [1.24,2.87,4.65,6.07,9.34,12.47,14.7]){
        const rr=k?.28:.154;
        tube(city,dark,X,h-y,Z,rr,rr,.24,12);
        if(k)tube(city,plate,X,h-y+.076,Z,rr+.025,rr+.025,.092,12);
      }
      if(k){
        for(const s of [-1,1])tube(city,iron,X+s*dz*.37,h-8.5,Z-s*dx*.37,.081,.081,14.4,10);
        armor(city,plate,X,h-6.91,Z,1.19,.91,.7,0,.88,1,0,a);
      }
    }
    for(const s of [-1,1])tube(city,trim,x+s*.34,h-4.35,z+r+.82,.051,.051,7.76,8);
    for(let j=0;j<21;j++)tube(city,plate,x,h-.74-j*.331,z+r+.815,.047,.047,.68,8,0,0,half);
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3;
      const X=x+Math.sin(a)*2.55,Z=z+Math.cos(a)*2.55;
      tube(city,iron,X,h+1.79,Z,.45,.62,.88,18);
      tube(city,dark,X,h+2.28,Z,.48,.48,.25,18);
      tube(city,trim,X,h+2.43,Z,.36,.36,.13,18);
    }
  }else{
    for(let i=0;i<6;i++){
      const y=h-i*3.5;
      tube(city,i===1?trim:dark,x,y,z,r+.34,r+.34,.56,28);
      if(i===0||i===3)tube(city,cyan,x,y-.42,z,r+.04,r+.04,.095,28);
    }
    for(let j=0;j<18;j++){
      const a=j*Math.PI/9,dx=x+(r+.14)*Math.sin(a),dz=z+(r+.14)*Math.cos(a);
      tube(city,j%3?iron:trim,dx,h-9,dz,.093,.093,18,8);
      for(const y of [h-2,h-8.1,h-13.2])tube(city,dark,dx,y,dz,.154,.154,.28,8);
      if(j%3)continue;
      armor(city,0xbabbb2,dx,h-5.96,dz,.54,1.56,.37,0,.91,.79,0,a);
      box(city,dark,dx+.205*Math.sin(a),h-5.96,dz+.205*Math.cos(a),.25,.95,.078,0,a);
    }
  }
  tube(city,dark,x,h+.5*r,z,1.4,1.6,1,12);
  mast(city,x,h+.5*r,z,3);
}

function hoist(city,x,z,h){
  for(const s of [-1,1]){
    const dx=x+s*4;
    armor(city,dark,dx,h-15,z,2.7,30,4,0,.6,1);
    for(const k of [-1,1]){
      box(city,plate,dx+k*.87,h-14,z+2.01,.22,27,.39);
      box(city,trim,dx+k*.87,h-11,z+2.26,.11,18,.14);
    }
    for(let j=0;j<6;j++){
      const y=h-3.31-j*4.1;
      box(city,black,dx,y,z+2,.98,3.77,.31);
      box(city,j===1?cyan:amber,dx,y,z+2.19,.19,2.72,.16);
      box(city,iron,dx,y+1.63,z+2.22,2.42,.42,.57);
      box(city,j%2?plate:ivory,dx+s*.95,y-.3,z+2.36,.62,2.43,.34);
    }
    armor(city,iron,dx,h,z,2.71,1.63,3.8,0,.71,.98);
    mast(city,dx,h,z,3.6+s*1.25);
  }
  box(city,dark,x+6,(h-28)/2,z,4,h-28,4);
  for(const y of [h-2,h-16,h-28]){
    box(city,dark,x,y,z,12,1.85,5.1);
    for(const s of [-1,1])box(city,iron,x,y+s*.91,z,12.66,.34,5.84);
    for(let j=-5;j<=5;j++){
      box(city,j%3?iron:trim,x+j,y,z+2.69,.18,1.95,.22,0,0,j%2?.54:-.54);
      box(city,plate,x+j,y+1.5,z+2.84,.081,.93,.12);
      if(j%2)box(city,amber,x+j,y-.91,z+2.97,.76,.14,.14);
    }
    box(city,trim,x,y+1.95,z+2.84,11.04,.11,.14);
  }
  const ropes=pivot(city,x,h-3,z),load=pivot(city,x,h-10,z);
  load.name='Cargo cradle';load.userData.satin=true;
  armor(city,plate,x,h-3.24,z,5.14,1.12,3.3);
  armor(load,0x9b5e32,0,-1.65,0,4.24,3.04,3.31,0,1,1);
  box(load,dark,0,-1.65,1.68,3.73,2.37,.15);
  for(let j=-4;j<=4;j++)box(load,j%3?trim:iron,j*.4,-1.65,1.79,.26,2.23,.14);
  for(const s of [-1,1]){
    for(const k of [-1,1]){
      tube(ropes,dark,s*1.43,-.5,k*1.22,.078,.078,1,7);
      tube(load,plate,s*1.43,.24,k*1.22,.17,.18,.86,10);
    }
    box(load,black,s*1.69,-1.46,1.92,.25,2.73,.18);
    box(load,ivory,s*1.69,-.61,2.06,.29,.79,.12);
    box(load,iron,0,-1.54+s*1.55,0,4.49,.34,3.94);
    box(load,amber,s*1.61,.02,2.02,.69,.17,.15);
    tube(load,trim,s*1.43,.3,0,.36,.36,3.13,12,half);
  }
  return t=>{
    const drop=5.9+2.32*Math.sin(t*.61+x);
    ropes.scale.y=drop;
    load.position.y=h-3-drop;
  };
}

function carrier(bridge){
  const train=pivot(bridge);
  train.name='Ore express';train.userData.satin=true;
  const cab=[[-2.96,.54],[3.03,.54],[2.89,1.11],[1.26,2.24],[-2.57,2.24],[-2.96,1.8]];
  panel(train,ivory,cab,0,0,0,2.27);
  // The windscreen sits on the sloped nose, not on two coincident panes.
  box(train,black,2.02,1.76,0,.081,1.51,2.24,0,0,.965);
  box(train,0x29607a,2.06,1.81,0,.06,1.21,1.99,0,0,.965);
  box(train,iron,2.09,1.86,0,.065,1.39,.08,0,0,.965);
  box(train,dark,2.97,.82,0,.15,.34,2.22);
  armor(train,iron,-.89,2.29,0,3.27,.32,1.85);
  for(let j=0;j<6;j++)box(train,black,-2.12+.34*j,2.44,0,.23,.073,1.45);
  for(let i=0;i<5;i++){
    const x=-i*6.1;
    box(train,dark,x,.44,0,5.97,.3,2.21);
    if(i){
      box(train,iron,x+3.05,.57,0,.54,.3,.69);
      box(train,black,x,2.12,0,5.37,.22,2.13);
      armor(train,i%2?0x9e5828:iron,x,1.34,0,5.74,1.67,2.26,0,1,.9);
      for(let j=-2;j<=2;j++)box(train,plate,x+j,2.24,0,.26,.1,2.03);
    }
    for(const s of [-1,1]){
      for(const k of [-1,1]){
        const ax=x+k*1.97;
        tube(train,black,ax,.28,s*.83,.31,.31,.47,12,half);
        tube(train,plate,ax,.28,s*1.09,.193,.193,.11,12,half);
        box(train,iron,ax,.43,s*1.17,1.4,.19,.18);
        box(train,trim,ax,.42,s*1.29,.41,.11,.09);
      }
      if(!i){
        box(train,dark,-.15,.67,s*1.15,5.55,.21,.09);
        box(train,trim,-.22,.94,s*1.16,5.33,.3,.09);
        for(let j=0;j<5;j++)box(train,black,-2.36+j*.19,.95,s*1.22,.1,.31,.06,0,0,-.4);
        box(train,amber,.42,.93,s*1.23,2.39,.08,.07);
        panel(train,black,[[-2.61,1.22],[2.37,1.22],[1.16,2.11],[-2.31,2.11],[-2.61,1.88]],0,0,s*1.16,.07);
        panel(train,0x265576,[[.19,1.37],[1.97,1.37],[1.1,1.98],[.19,1.98]],0,0,s*1.22,.04);
        box(train,cyan,.65,1.92,s*1.25,.78,.078,.055);
        for(let j=0;j<4;j++)box(train,plate,-1.84,1.38+j*.184,s*1.23,1.19,.094,.12,-s*.24);
        for(let j=0;j<2;j++){
          box(train,0x24506b,-.88+j*.51,1.65,s*1.22,.42,.69,.08);
          box(train,cyan,-.88+j*.51,1.91,s*1.29,.34,.09,.07);
        }
        box(train,-0xfff8c4,2.89,.88,s*.88,.4,.16,.37);
        glow(train,0xffeeb1,3.11,.89,s*.88,3.2,1.4,.8);
      }else{
        box(train,dark,x,1.29,s*1.15,5.41,1.31,.094);
        for(let k=-4;k<=4;k++){
          const door=Math.abs(k)<2;
          box(train,door?plate:i%2?0xb36830:0x36566a,x+k*.534,1.32,s*1.22,.47,1.16,.09);
          if(door&&k)box(train,black,x+k*.37,1.32,s*1.29,.076,1.04,.084);
        }
        for(const k of [-1,1]){
          box(train,iron,x,1.31+k*.68,s*1.23,5.72,.16,.15);
          box(train,ivory,x+k*2.51,1.31,s*1.26,.13,1.52,.11);
          box(train,k===1?cyan:amber,x+1.87*k,1.98,s*1.34,.94,.073,.08);
          box(train,trim,x+k*.39,1.25,s*1.36,.36,.13,.09);
        }
      }
    }
  }
  box(train,-0xff2c0a,-27.28,.78,0,.22,.26,1.83);
  return train;
}

export function viaduct(city,local=false,height=9.65){
  // Keep the whole overhead track clear of the transfer cables at z=18.
  const bridge=pivot(city,0,local?height:28.8,local?14:-19);
  bridge.rotation.y=local?0:.083;
  box(bridge,dark,0,-.65,0,116,.62,3.85);
  for(const s of [-1,1]){
    if(!local){
      armor(bridge,iron,52*s,-5,0,15,17,9);
      for(const k of [-1,1]){
        box(bridge,dark,52*s,-15,k*7,4,12,2.7,-k*.75);
        box(bridge,iron,52*s,-27,k*11.1,4.3,20,3.4);
        box(bridge,trim,49.74*s,-26.8,k*11.1,.28,19,2.2);
      }
    }
    box(bridge,dark,52*s,1.7,0,15.5,4.2,4);
    box(bridge,trim,52*s,4,0,15.7,.48,5);
    if(!local)box(bridge,iron,s*21,-7,0,2.6,14.4,3.2);
    for(const d of [-1,1])box(bridge,iron,s*21+d*3,-4,0,.68,9,1.72,0,0,-d*.83);
    box(bridge,iron,0,-.16,s*.8,100,.22,.18);
    box(bridge,plate,0,-.062,s*.8,100,.056,.23);
    box(bridge,dark,0,-1.74,s*1.7,95,.26,.32);
    box(bridge,trim,0,-1.73,s*1.88,95,.089,.064);
    box(bridge,iron,0,-.31,s*1.94,95,.25,.27);
    box(bridge,plate,0,-.15,s*1.91,95,.09,.13);
    box(bridge,black,0,-.94,s*1.94,95,.15,.16);
    for(let i=-7;i<=7;i++){
      const x=i*5.4;
      box(bridge,iron,x,-.58,s*1.97,5.29,.34,.19);
      box(bridge,dark,x,-.59,s*2.08,3.07,.23,.11);
      box(bridge,amber,x,-.58,s*2.16,1.36,.089,.061);
      for(const k of [-1,1]){
        box(bridge,plate,x+k*1.8,-.62,s*2.04,.17,.73,.26,0,0,.25*k);
        box(bridge,trim,x+k*2.21,-.57,s*2.07,.49,.24,.12);
      }
    }
  }
  for(let j=-25;j<=25;j++){
    box(bridge,iron,j*1.8,-1.24,1.7,.13,2.04,.14,0,0,j%2?1:-1);
    box(bridge,iron,j*1.8,-.29,0,.24,.16,3.44);
    if(j%3===0)box(bridge,iron,j*1.8,-1.68,0,.42,.47,3.73);
  }
  const train=carrier(bridge);
  return t=>{
    const run=freightRun(t);
    train.visible=run.visible;
    train.rotation.y=run.direction===1?0:Math.PI;
    train.position.x=run.x;
  };
}

// Cap the bare retaining walls with stepped work bays. The lower stratum
// follows the trench towards the far shaft, leaving open sky above it.
function rim(city,glass){
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const z=-29.4-10.6*i;
      const h=(s<0?[32,36,31,34,38,33]:[33,31,35,38,33,36])[i];
      const x=s*22.3;
      const profile=(i+s+1)%3;
      box(city,dark,x,29.8,z,7,2.15,10.47);
      for(const y of [21.7,26.5,30.8]){
        box(city,iron,s*19.21,y,z,2.7,.41,10.38);
        box(city,black,s*18.67,y-.54,z,1.98,.72,10.36);
        for(let j=-1;j<=1;j++)box(city,j===0&&i%2?amber:cyan,s*17.64,y-.47,z+3.3*j,.14,.16,2.49);
      }
      for(const k of [-1,1]){
        box(city,iron,s*18.96,25.37,z+k*4.57,2.11,11,.74);
        box(city,trim,s*17.84,27.17,z+k*4.57,.24,5.81,.27);
      }
      if(profile===0){
        for(const k of [-1,1]){
          const H=h+k;
          tube(city,plate,x,H-2.26,z+k*2.34,1.74,2.03,4.97,12);
          tube(city,dark,x,H+.28,z+k*2.34,1.83,1.91,.6,12);
          tube(city,trim,x,H+.67,z+k*2.34,1.68,1.68,.18,12);
          tube(city,iron,x,H+1.29,z+k*2.34,.86,1.11,1.1,12);
          box(city,amber,x,H+.26,z+k*2.34+1.89,1.29,.17,.1);
        }
      }else{
        const w=profile===1?5.3:4.1;
        box(city,iron,x,h-4,z,w,8,6.98);
        box(city,black,x,h-.31,z,w+.57,.64,7.52);
        glass.strip(x,h-1.56,z,w+.15,i);
        box(city,dark,x,h-1.69,z,w+.39,.2,7.47);
        box(city,profile===2?ivory:plate,x+s*1.57,h-2.55,z+3.64,1.06,5.91,.86);
        box(city,amber,x+s*1.57,h-1,z+4.11,.21,2.07,.1);
        for(let j=0;j<4;j++)box(city,black,x-s*.55,h-2.13-j*.44,z+3.56,2.24,.19,.22);
        box(city,plate,x,h+.54,z,2.46,1.29,3.86);
        tube(city,iron,x,h+1.65,z,.09,.19,4.31,6);
        box(city,-0xff562b,x,h+3.83,z,.28,.31,.28);
      }
    }
  }
  // A lit lintel around the distant rail bore.
  for(const y of [20.82,23.04]){
    box(city,dark,0,y,-60.5,31,.66,1.63);
    for(let k=-5;k<=5;k++){
      box(city,iron,k*2.61,y,-59.54,2.49,.49,.4);
      box(city,k%3?cyan:amber,k*2.61,y,-59.27,1.71,.13,.18);
      if(y<22)box(city,trim,k*2.61,21.82,-60.18,.27,3.28,.58,0,0,k%2?.89:-.89);
    }
  }
}

export function skyline(parent){
  const city=pivot(parent);
  const glass=bridgeWindows(city);
  const panels=servicePanels(city);
  exchange(city,-16,-10,42,glass,panels);
  reservoir(city,15,-12,38,4.1);
  reservoir(city,23,-15,35,2.65,true);
  const dish=arrayDish(city,-13,-45,41);
  const west=hoist(city,-34,-32,53);
  exchange(city,35,-38,47,glass,panels);
  rim(city,glass);
  glass.finish();
  panels.finish();
  reservoir(city,-27,-57,37,5);
  const east=hoist(city,9,-73,48);
  reservoir(city,-18,-68,33,3.4);
  const freight=viaduct(city);
  const dock=orbitalDock(city),fly=commuters(city);
  bake(city);
  city.traverse(o=>{o.castShadow=o.receiveShadow=false});
  return t=>{
    freight(t);west(t);east(t);
    dish(t);dock(t);fly(t);
  };
}
