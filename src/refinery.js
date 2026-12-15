import * as T from 'three';
import {armor,box,glow,ring,tube,pivot} from './geometry.js';

const steel=0x41505b,alloy=0x829297,black=0x111c26,brass=0xad743c;
const half=Math.PI/2;

// Painted identifiers sit on the actual steel, not on the HUD. One atlas
// and one draw for the two faces of the gantries and the rail stencils.
function markings(parent,forge){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#ddd7c6';
  ctx.font='900 200px Arial';
  ctx.fillText(forge?'F–02':'C–01',4,190,500);
  ctx.font='bold 46px Arial';
  ctx.fillText(forge?'SMELTING   /   HOT':'EXTRACTION   /   01',12,249,492);
  for(let i=0;i<13;i++){
    ctx.beginPath();
    ctx.moveTo(i*42,402);ctx.lineTo(i*42+20,402);
    ctx.lineTo(i*42-44,510);ctx.lineTo(i*42-64,510);
    ctx.fill();
  }
  ctx.fillRect(0,279,512,5);
  ctx.fillRect(0,303,512,14);
  ctx.fillStyle='#0006';ctx.globalCompositeOperation='destination-out';
  for(let i=0;i<3200;i++)ctx.fillRect((i*163.19)%512,(i*43.71)%512,1+(i%6),1.5);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const material=new T.MeshBasicMaterial({map,transparent:true,opacity:.67,depthWrite:false});
  const labels=new T.InstancedMesh(new T.PlaneGeometry(),material,6);
  const stamp=new T.Object3D();
  let index=0;
  for(const s of [-1,1]){
    for(const [x,y,z,size,rx,ry] of [[7.67,6.4,-10.06,2.1,0,0],[12.77,6.82,2.7,3.2,0,-s*half],[3.23,.024,6.95,1.8,-half,0]]){
      stamp.position.set(x*s,y,z);stamp.scale.setScalar(size);
      stamp.rotation.set(rx,ry,0);stamp.updateMatrix();
      labels.setMatrixAt(index++,stamp.matrix);
    }
  }
  parent.add(labels);
}

export function refinery(base,forge){
  const light=forge?0xff7a24:0x75ddff,paint=forge?0x9a4229:0x24516a;
  const fans=[];
  markings(base,forge);
  // A recessed receiving lock seen down the departure tube. It lies
  // beyond the track seam, never between the camera and the destination.
  box(base,black,0,4,-44,20,15,.8);
  for(const r of [6.1,5,2.8]){
    ring(base,steel,0,3.65,-43+r*.18,r,.32,0,0,32);
    ring(base,r===5?-light:brass,0,3.65,-42.61+r*.18,r-.24,.056,0,0,32);
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    armor(base,i%2?steel:black,Math.sin(a)*3.68,3.65+Math.cos(a)*3.68,-41.6,1.48,3.1,.51,-a+.41);
    box(base,-light,Math.sin(a)*2,3.65+Math.cos(a)*2,-41.26,.12,.85,.07,0,0,-a);
  }
  glow(base,light,0,3.5,-40,14,14,.38);
  for(const s of [-1,1]){
    // The service bays frame the tunnel but stay outside the combat lanes.
    const x=s*7.67;
    armor(base,black,x,5.4,-11,3.2,11.6,1.6,0,.76,1);
    armor(base,paint,x,6.5,-10.27,2.66,3.43,.38);
    for(const h of [4.65,8.33,10.23]){
      box(base,steel,x,h,-10.23,3.4,.24,1.18);
      box(base,-light,x,h-.13,-9.65,2.94,.068,.14);
    }
    for(let i=0;i<6;i++)box(base,alloy,x,8.62+i*.21,-10.1,2.47,.08,.31,.44);
    for(let i=0;i<3;i++){
      const px=s*(9.38+i*.48);
      tube(base,i===1?brass:steel,px,5.4,-10.8,.205,.205,12+i,12);
      for(let j=0;j<4;j++)tube(base,black,px,2.35+j*2.72,-10.8,.24,.24,.17,10);
    }
    // Rotating vanes, non-rotating bearing and radial casing.
    const ax=s*9.8;
    const fan=pivot(base,ax,2.6,-5.92);fans.push(fan);
    tube(base,black,ax,2.6,-6.08,1.06,1.06,.08,24,half);
    ring(base,alloy,ax,2.6,-5.97,1.15,.106);
    ring(base,-light,ax,2.6,-5.91,.984,.027);
    tube(base,brass,ax,2.6,-5.84,.19,.33,.32,12,half);
    for(let j=0;j<10;j++){
      const a=j*Math.PI/5;
      box(fan,steel,.6*Math.sin(a),.6*Math.cos(a),0,.25,.64,.058,0,.42,-a+.2);
      tube(base,black,ax+1.15*Math.sin(a),2.6+1.15*Math.cos(a),-5.84,.046,.046,.075,6,half);
    }
    // The outer wall is stacked in offset blocks. Plinths, piping and
    // sawtooth heat sinks catch grazing light even viewed across the rails.
    for(let i=0;i<4;i++){
      const z=12.9-i*10.2;
      armor(base,black,s*14.95,6.35,z,4.06,13.8,8.28,0,.87,1);
      armor(base,i%2?paint:steel,s*13.07,7,z,.55,5.36,5.62);
      for(const side of [-1,1]){
        const pz=z+side*3.49;
        tube(base,brass,s*13.24,6.15,pz,.32,.32,12.2,12);
        for(let j=0;j<5;j++)tube(base,steel,s*13.24,1.43+j*2.36,pz,.41,.41,.32,12);
        box(base,-light,s*12.89,6.76,pz,.06,2.7,.07);
      }
      for(let j=0;j<8;j++){
        box(base,steel,s*12.96,1.34+j*.32,z,.51,.135,5.55,0,0,s*.46);
        box(base,-(j%3===0?0xffb264:light),s*12.94,11.1,z-2.8+j*.81,.18,.58,.61);
      }
      box(base,alloy,s*13.35,10.18,z,2.22,.28,8.5);
      box(base,-light,s*12.39,10,z,.12,.081,5.83);
      for(let k=0;k<3;k++)tube(base,k===1?brass:steel,s*13.7,13.3+k*.54,z,.21,.21,10.2,12,half);
    }
    // Inlaid drain strips and alternating loading-limit chevrons.
    for(let i=0;i<8;i++){
      const z=9.6-i*2.4;
      box(base,black,s*5.18,.018,z,.09,.026,2.34);
      box(base,brass,s*4.95,.015,z,.05,.013,2.23);
      for(let n=0;n<3;n++)box(base,0xe0b15a,s*4.76,.017,z+n*.22,.19,.014,.078,0,s*.54);
      box(base,-light,s*1.34,.018,z,.046,.015,.43);
      box(base,0x132430,s*2.12,.014,z-.91,1.51,.017,.092);
    }
  }
  return (t,reduced)=>{
    for(const [i,fan] of fans.entries())fan.rotation.z=reduced?0:t*(i?-1.25:1.71);
  };
}
