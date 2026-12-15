import * as T from 'three';

// The facades use one strip of window bays and one wrap for the storage
// drum. Paint seams, runs and lamp rows live in mipmaps, not subpixel boxes.
function surface(w,h,draw){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  const g=c.getContext('2d');
  let seed=12812;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  draw(g,rand);
  const texture=new T.CanvasTexture(c);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

function glass(){
  const map=surface(1024,512,(g,rand)=>{
    for(let i=0;i<8;i++){
      const y=i*64;
      for(let j=0;j<20;j++){
        const x=j*51.2,w=46;
        const warm=i===0||rand()<.19;
        g.fillStyle='#081521';g.fillRect(x,y,52,64);
        const grad=g.createLinearGradient(x,y,x+5,y+58);
        const lit=rand()>.25;
        grad.addColorStop(0,'#132438');
        grad.addColorStop(.36,lit?(warm?'#faac61':'#7eafbf'):'#315367');
        grad.addColorStop(.78,lit?(warm?'#63483c':'#345872'):'#1b3a4c');
        grad.addColorStop(1,'#0d202e');
        g.fillStyle=grad;g.fillRect(x+3,y+4,w,55);
        if(lit){
          g.fillStyle=warm?'#ffe6bc':'#c8f3ff';
          g.fillRect(x+4,y+13,w-2,rand()*4+3);
          if(rand()>.4)g.fillRect(x+4,y+24,w-2,2);
        }
        for(let n=0;n<4;n++){
          g.fillStyle='#13202caa';const height=7+rand()*19;
          g.fillRect(x+4+rand()*32,y+55-height,rand()*10,height);
        }
        if(lit){
          // A recessed operations desk, consoles and ceiling reflections.
          g.fillStyle='#131f2b';g.fillRect(x+4,y+43,44,4);
          for(let k=0;k<3;k++){
            const dy=31+rand()*7;
            g.fillStyle='#0a161f';g.fillRect(x+6+k*14,y+dy,12,8);
            g.fillStyle=rand()>.3?'#65c7d89e':'#f8cb927a';g.fillRect(x+7+k*14,y+dy+1,9,4);
          }
          g.fillStyle='#f2feff21';
          g.beginPath();g.moveTo(x+3,y+5);g.lineTo(x+28,y+5);
          g.lineTo(x+14,y+49);g.lineTo(x+3,y+49);g.fill();
        }
        g.fillStyle='#8daebd88';g.fillRect(x+1,y+3,1.6,53);
        g.fillStyle='#152638';g.fillRect(x+3,y+46,45,3);
      }
    }
  });
  return new T.MeshBasicMaterial({map});
}

// Baked occlusion, inspection hatches and runoff streaks for projecting
// service pods. Use a single filtered sheet even on the faceted tower.
export function servicePanels(city){
  const pos=[],uv=[];
  function face(x,y,z,w,h,row){
    for(const [u,v] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){
      pos.push(x+(u-.5)*w,y+(v-.5)*h,z);
      uv.push(.004+.992*u,(3-row+.012+.976*v)/4);
    }
  }
  const map=surface(1024,1024,(c,rand)=>{
    for(let i=0;i<4;i++){
      c.save();c.translate(0,256*i);
      const paint=['#c8c3b0','#475a67','#a2693a','#293d4b'][i];
      const edge=c.createLinearGradient(0,0,0,256);
      edge.addColorStop(0,'#09131a');edge.addColorStop(.26,paint);
      edge.addColorStop(.82,paint);edge.addColorStop(1,'#142230');
      c.fillStyle=edge;c.fillRect(0,0,1024,256);
      for(const x of [5,185,812,1013]){
        c.fillStyle='#071524';c.fillRect(x,0,6,256);
        c.fillStyle='#fff7cc77';c.fillRect(x+6,0,3,256);
        for(const y of [33,128,217]){
          c.fillStyle='#0b1a26';c.fillRect(x+(x>512?-19:14),y,10,11);
        }
      }
      for(const x of [46,852]){
        c.fillStyle='#091420';c.fillRect(x,52,121,146);
        for(let j=0;j<8;j++){
          c.fillStyle='#4a5c67';c.fillRect(x+5,62+j*16,109,8);
          c.fillStyle='#a6aca588';c.fillRect(x+5,62+j*16,109,2);
        }
      }
      const ink=i?'#c5c2ae':'#263542';
      c.fillStyle=ink;c.font='900 123px Arial';
      c.fillText(['OPS','04','B–2','AUX'][i],245,174);
      for(let j=0;j<5;j++){
        c.fillStyle=ink;
        c.fillRect(588,92+j*18,j===0?181:48+rand()*128,j===0?9:5);
      }
      for(let j=0;j<1250;j++){
        c.fillStyle=rand()>.33?'#02050812':'#fffadd17';
        c.fillRect(rand()*1024,rand()*256,1+rand()*8,3+rand()*82);
      }
      c.restore();
    }
  });
  return {face,finish(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({map,metalness:.36,roughness:.56}));
    mesh.name='Maintenance skins';city.add(mesh);
  }};
}

// Rectangular wraparound observation windows on the command decks.
export function bridgeWindows(city){
  const uv=[],positions=[];
  function panel(x,y,z,w,d,row){
    for(const [u,v] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){
      positions.push(x+w*u,y+.78*v,z+d*u);
      uv.push(u,(7-row+.02+.96*v)/8);
    }
  }
  return {
    strip(x,y,z,w,i){
      panel(x-w/2,y,z+3.592,w,0,i);
      panel(x+w/2,y,z+3.592,0,-7.16,i+2);
    },
    finish(){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.computeVertexNormals();
      const mesh=new T.Mesh(g,glass());
      mesh.name='Bridge glazing';
      city.add(mesh);
    }
  };
}

function drumFinish(){
  const map=surface(2048,1536,(c,rand)=>{
    const panel=2048/18;
    c.fillStyle='#17232e';c.fillRect(0,0,2048,1536);
    for(let i=0;i<18;i++){
      const x=i*panel;
      for(const [y,h] of [[0,274],[274,360],[634,270],[904,305],[1209,327]]){
        const grad=c.createLinearGradient(x,y,x,y+h);
        const painted=i>=5&&i<=10&&y===274;
        const band=painted?'#c6c4ad':rand()>.4?'#485d6b':'#324c60';
        grad.addColorStop(0,'#1c3443');grad.addColorStop(.17,band);
        grad.addColorStop(.86,band);grad.addColorStop(1,painted?'#9b9785':'#233446');
        c.fillStyle=grad;c.fillRect(x+1,y+2,panel-2,h-4);
        c.fillStyle='#ccd8ce66';c.fillRect(x+1,y+5,2,h-11);
        for(const off of [6,panel-10])for(let j=11;j<h-8;j+=27){
          c.fillStyle='#0e1822aa';c.fillRect(x+off,y+j,4,5);
          c.fillStyle='#d8c6a699';c.fillRect(x+off,y+j+4,4,2);
        }
      }
      for(const y of [111,762,1288]){
        c.fillStyle='#192b38';c.fillRect(x+21,y,panel-42,81);
        for(let j=0;j<8;j++){
          c.fillStyle='#53626b';c.fillRect(x+25,y+9*j+4,panel-50,4);
          c.fillStyle='#8e9b98';c.fillRect(x+25,y+9*j+4,panel-50,1);
        }
      }
    }
    const text=(str,x,y,size,color)=>{
      c.fillStyle=color;c.font='900 '+size+'px "Arial",sans-serif';c.fillText(str,x,y);
    };
    text('07',726,537,194,'#26394a');
    text('HELIOS   /   CRYO',750,568,22,'#394d57');
    for(let i=0;i<5;i++){
      c.fillStyle='#9c5322';c.beginPath();
      const x=618+i*16;
      c.moveTo(x,446);c.lineTo(x+9,446);c.lineTo(x+31,405);c.lineTo(x+22,405);c.fill();
    }
    for(let i=0;i<3;i++)text('▲',1031,410+i*63,56,'#904621');
    for(let i=0;i<29;i++){
      c.fillStyle='#d6d4ba';c.fillRect(1205,390+8*i,i%5?13:27,3);
    }
    for(let i=0;i<4600;i++){
      const x=rand()*2048,y=rand()*1536;
      c.fillStyle=rand()>.3?'#02081113':'#fbead513';
      c.fillRect(x,y,rand()*7,3+rand()*132);
      if(i%4===0){
        c.fillStyle='#4c291328';c.fillRect(x,Math.round(y/300)*300,rand()*8,rand()*151);
      }
    }
    for(let i=0;i<9400;i++){
      c.fillStyle=rand()>.45?'#0a1a265e':'#faebc23e';
      c.fillRect(rand()*2048,rand()*1536,rand()*7,rand()*4);
    }
  });
  return new T.MeshStandardMaterial({map,roughness:.54,metalness:.45});
}

export function storageSkin(parent,x,h,z,r){
  const geo=new T.CylinderGeometry(r,r,18,72,1,true,-Math.PI);
  const vessel=new T.Mesh(geo,drumFinish());
  vessel.name='Cryogenic vessel';
  vessel.position.set(x,h-9,z);
  parent.add(vessel);
}
