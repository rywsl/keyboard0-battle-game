import {bake,box,armor,pivot,tube,glow,ring} from './geometry.js';

export function skyline(parent){
  const city=pivot(parent),dark=0x14202b,trim=0x967252,iron=0x314456,cyan=-0x60c5dc,amber=-0xffad55;
  const spires=[[-38,-33,55,8],[-24,-45,39,6],[-13,-54,42,4],[-6,-86,46,7],[1,-77,39,6],[11,-69,50,6],[29,-54,45,10],[34,-20,59,9],[41,-41,49,8],[14,-19,38,5],[11,1,34,4],[-15,-12,50,6]];
  for(const [x,z,h,w] of spires){
    const y=h-9;
    armor(city,dark,x,y-9,z,w,29,w,0,.88,1);
    for(let i=0;i<3;i++){
      const a=(i-1)*.24*w;
      const top=h+(i===1?2:-1)+Math.sin(x+i)*1.4;
      const height=top-y+7;
      armor(city,i===1?iron:dark,x+a,top-height/2,z,.23*w,height,w*1.06,0,.42,1);
      if(i===1){
        tube(city,iron,x+a,top+1,z,.03,.14,4,6);
        box(city,-0xff5724,x+a,top+3,z,.16,.22,.16);
        glow(city,0xff5113,x+a,top+3,z,2.1,2.1,.7);
      }
      box(city,i===1?amber:cyan,x+a,top-3.5,z+.54*w,.06,2.2,.045);
    }
    for(let i=0;i<5;i++){
      const level=y+3-i*3.4;
      box(city,iron,x,level,z,w*1.13,.36,w*1.14);
      for(let j=0;j<9;j++){
        if(Math.sin(j*54+i*x)<-.47)continue;
        const light=i%3===0?amber:cyan;
        box(city,light,x+(j-4)*.105*w,level-.42,z+.54*w,w*.062,.21,.09);
        box(city,light,x-Math.sign(x)*.511*w,level-.42,z+(j-4)*.105*w,.08,.21,w*.062);
      }
    }
    for(const s of [-1,1]){
      box(city,trim,x+s*w*.44,y-2,z+.49*w,.15,14,.41);
      tube(city,iron,x+s*w*.48,y-3,z+.42*w,.15,.15,15,8);
    }
  }
  const gate=pivot(city,9,35,-36);gate.rotation.y=-.26;
  for(const [r,t,c] of [[10,.83,dark],[10,.16,trim],[9,.15,iron],[8.8,.046,cyan],[11,.21,iron],[11.3,.045,amber]])ring(gate,c,0,0,t<.2?.76:0,r,t,0,0,80);
  for(let i=0;i<40;i++){
    const a=i*Math.PI/20;
    const x=Math.sin(a),y=Math.cos(a);
    armor(gate,i%5?iron:trim,x*10,y*10,0,1.14,i%5?1.35:2.9,2,-a);
    box(gate,i%5?cyan:amber,x*10,y*10,1.02,.14,1.18,.03,0,0,-a);
  }
  const lift=pivot(city,0,0,0);
  for(let i=0;i<3;i++){
    const x=i*1.3,z=i*1.82,y=-i*.7;
    armor(lift,iron,x,y,z,1.4,.66,2.6,0,1,.45,0,1);
    for(const s of [-1,1]){
      box(lift,dark,x+.25*s,y,z+.4,.19,.24,1.73,0,.53);
      box(lift,cyan,x+.25*s-.5,y,z+1,.19,.16,.5,0,.53);
    }
  }
  bake(city);
  city.traverse(o=>{o.castShadow=o.receiveShadow=false});
  return t=>{
    gate.rotation.z=t*.038;
    lift.position.set(22*Math.sin(t*.105),36+.48*Math.sin(t*.4),-19-8*Math.cos(t*.105));
  };
}
