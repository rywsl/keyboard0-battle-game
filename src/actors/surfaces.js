import * as T from 'three';
import {shadeMetal} from '../grounding.js';

// Hard-surface sheets are authored in the same axes as the character turnaround.
// Each rigid island is attached to one bone, so neither paint nor hinges stretch.
export const sides = [-1, 1];
export const paint = (hex, metal=.38, rough=.32, energy=0) =>
  ({color:new T.Color(hex), metal, rough, energy});
export const steel=paint(0x8e98a6,.84,.28), iron=paint(0x424857,.74,.36),
  seal=paint(0x141520,.23,.54), black=paint(0x252636,.61,.38);

const alloy=new T.MeshPhysicalMaterial({vertexColors:true,clearcoat:.32,clearcoatRoughness:.26});
// Every rig shares one program, not the uniforms: a wreck must never
// punch holes in another actor or inherit the Regent's brace light.
function coat(material){
  const brace={value:0},burn={value:new T.Vector2()},breach={value:new T.Vector4()};
  const thermal={value:new T.Vector2()};
  material.customProgramCacheKey=()=> 'articulated-metal-v6';
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{brace,burn,breach,thermal});
    shadeMetal(shader,true);
    shader.vertexShader='attribute vec3 alloy; varying vec3 spec; varying vec3 rest;\n'+
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n spec=alloy;rest=position;');
    shader.fragmentShader=/* glsl */`
      uniform float brace;
      uniform vec2 burn;
      uniform vec2 thermal;
      uniform vec4 breach;
      varying vec3 spec;
      varying vec3 rest;
      float grit(vec3 p) {
        p=fract(p*vec3(.1031,.1030,.0973));
        p+=dot(p,p.yxz+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float mottling(vec3 p){
        vec3 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        vec3 a=vec3(1,0,0),b=a.zxy,c=a.yzx;
        return mix(mix(mix(grit(i),grit(i+a),f.x),mix(grit(i+b),grit(i+a+b),f.x),f.y),
          mix(mix(grit(i+c),grit(i+c+a),f.x),mix(grit(i+c+b),grit(i+a+b+c),f.x),f.y),f.z);
      }
      `+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        vec3 k=fract(floor(rest*vec3(430.,1260.,430.))*vec3(.147,.173,.093));
        k+=dot(k,k.yzx+43.7);
        float footprint=length(fwidth(rest));
        float grain=(fract((k.x+k.y)*k.z)-.5)*(1.-smoothstep(.0006,.0025,footprint));
        float soil=mix(mottling(rest*19.),.5,smoothstep(.02,.06,footprint))*.56
                  +mix(mottling(rest*95.),.5,smoothstep(.004,.014,footprint))*.44;
        float abrasion=smoothstep(.66,.91,soil+.12*grain)*smoothstep(.28,.45,spec.x);
        roughnessFactor=clamp(spec.y+.075*grain+.12*(soil-.36)-.07*abrasion,.23,.76);
        diffuseColor.rgb*=.94+.09*soil+.045*grain;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.32,.30),abrasion*.22);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=spec.x;')
      .replace('#include <emissivemap_fragment>', `
        totalEmissiveRadiance=diffuseColor.rgb*max(0.,spec.z);
        if(spec.z<0.){
          float phase=length(rest.xy)*8.5-thermal.x*5.8;
          float flow=smoothstep(-.65,1.,sin(phase+.52*sin(phase*1.74)));
          totalEmissiveRadiance=vec3(.31,.021,.001)+thermal.y*
            mix(vec3(1.28,.13,.012),vec3(4.3,1.51,.12),flow);
        }`)
      .replace('#include <opaque_fragment>',`
        if(brace>0.){
          float rim=1.-abs(dot(normal,normalize(vViewPosition)));
          outgoingLight+=vec3(1.,.48,.048)*brace*(.09+2.5*rim*rim*rim);
        }
        if(burn.x>0.||burn.y>0.){
          // Expand from the moving chest in world space; let corrosion
          // follow each rigid plate instead of swimming with the camera.
          vec3 wp=cameraPosition-vViewPosition*mat3(viewMatrix);
          float radius=length(wp-breach.xyz)*breach.w;
          float crust=mottling(rest*5.4)*.25+soil*.13;
          float gap=radius+crust-.19-burn.x;
          if(burn.x>0.&&gap<0.)discard;
          float edge=1.-smoothstep(.0,.068,max(0.,gap));
          float charred=1.-smoothstep(.02,.16,gap);
          float ember=step(.0001,burn.x)*edge;
          outgoingLight*=1.-charred*.86;
          outgoingLight+=vec3(5.1,.65,.025)*ember+vec3(2.9,2.7,1.1)*pow(ember,6.);
          outgoingLight+=vec3(5.8,1.7,.33)*burn.y*(.09+exp(-5.2*radius));
        }
        #include <opaque_fragment>`);
  };
  return {brace,burn,breach,thermal};
}
coat(alloy);

export function enemyFinish(rig){
  const material=alloy.clone(),state=coat(material);
  const plates=[];
  rig.frame.traverse(o=>{
    if(o.material!==alloy)return;
    plates.push(o);o.material=material;
  });
  return {...state,occlude(enabled){
    if(material.userData.ablating===!enabled)return;
    material.userData.ablating=!enabled;
    for(const mesh of plates)mesh.castShadow=enabled;
  }};
}

const V=(a)=>new T.Vector3(...a);
const center=row=>row.reduce((v,p)=>v.add(p),new T.Vector3()).divideScalar(row.length);
const signed=(t,q)=>Math.sign(t)*Math.abs(t)**q;
const circle=(n,fn)=>Array.from({length:n},(_,i)=>fn(2*Math.PI*i/n,i));
const unitY=new T.Vector3(0,1,0);
const unitZ=new T.Vector3(0,0,1);

export function chassis(parent,name,scale,floor,reverse=false){
  const root=new T.Group();
  root.name=name; parent.add(root);
  const frame=new T.Group();
  root.add(frame);
  if(reverse)frame.rotation.y=Math.PI;
  const bones=[],parts=[];
  const rig={root,frame,bones,parts,scale};
  const base=new Surface(rig,frame,new T.Vector3(0,floor,0),1);
  rig.part=(...args)=>base.part(...args);
  rig.finish=()=>{
    for(const p of parts)p.flush();
    parts.length=0;
    root.updateMatrixWorld(true);
    rig.skeleton=new T.Skeleton(bones);
    return rig;
  };
  return rig;
}

class Surface {
  constructor(rig,node,origin,side){
    this.rig=rig;this.node=node;this.origin=origin;this.side=side;
    this.positions=[];this.colors=[];this.spec=[];this.normals=[];this.indices=[];
  }
  part(name,x,y,z,side=this.side){
    const p=new T.Vector3(side*x,y,z),b=new T.Bone();
    b.name=name+(side===-1?'.L':arguments.length===5||this.origin.x!==0?'.R':'');
    b.position.copy(p).sub(this.origin).multiplyScalar(this.rig.scale);
    b.position.y*=-1;
    this.node.add(b);
    this.rig.bones.push(b);
    const part=new Surface(this.rig,b,p,side);
    this.rig.parts.push(part);
    return part;
  }
  bilateral(draw){
    const s=this.side;
    for(const side of sides){this.side=side;draw(this,side);}
    this.side=s;
  }
  // Lengthen the shaft between bearings in bind space, carrying the distal
  // joint along. No scale on bones, so the downstream parts stay rigid.
  extend(child,from,to,extra){
    const span=to-from,scale=this.rig.scale;
    const offset=y=>Math.max(0,Math.min(1,(this.origin.y-y/scale-from)/span))*extra*scale;
    for(let i=1;i<this.positions.length;i+=3){
      const y=this.positions[i],t=this.origin.y-y/scale;
      this.positions[i]-=offset(y);
      if(t>from&&t<to){
        const n=this.normals;
        n[i]/=1+extra/span;
        const length=Math.hypot(n[i-1],n[i],n[i+1]);
        n[i-1]/=length;n[i]/=length;n[i+1]/=length;
      }
    }
    child.position.y-=offset(child.position.y);
  }
  flush(){
    if(!this.positions.length)return;
    const g=new T.BufferGeometry();
    for(const [name,data] of Object.entries({position:this.positions,color:this.colors,normal:this.normals,alloy:this.spec}))
      g.setAttribute(name,new T.Float32BufferAttribute(data,3));
    g.setIndex(this.indices);
    g.computeBoundingSphere();
    const mesh=new T.Mesh(g,alloy);
    mesh.name=this.node.name+'.plates';
    mesh.castShadow=mesh.receiveShadow=true;
    this.node.add(mesh);
    this.positions=this.colors=this.normals=this.spec=this.indices=null;
  }
  vertex(p,n,m,shade){
    this.positions.push((p.x*this.side-this.origin.x)*this.rig.scale,(this.origin.y-p.y)*this.rig.scale,(p.z-this.origin.z)*this.rig.scale);
    this.normals.push(n.x*this.side,-n.y,n.z);
    this.colors.push(m.color.r*shade,m.color.g*shade,m.color.b*shade);
    this.spec.push(m.metal,m.rough,m.energy);
    return this.positions.length/3-1;
  }
  // Loft corresponding contours. Smooth around rolled sections, retaining
  // sharp transitions between courses and hard facets at panel boundaries.
  loft(m,rows,soft=false,tones=[]){
    const n=rows[0].length,axis=center(rows.at(-1)).sub(center(rows[0]));
    const first=rows[0];
    const normal=first.reduce((v,p,i)=>v.add(p.clone().cross(first[(i+1)%n])),new T.Vector3());
    if(normal.dot(axis)<0)for(const row of rows)row.reverse();
    const tri=(a,b,c)=>this.side===1?this.indices.push(a,c,b):this.indices.push(a,b,c);
    for(const end of [0,rows.length-1]){
      const row=rows[end],c=center(row);
      const d=new T.Vector3().subVectors(row[1],row[0]).cross(row[2].clone().sub(row[0])).normalize();
      if(!d.lengthSq())d.copy(axis).normalize();
      if(d.dot(axis)*(end?1:-1)<0)d.negate();
      const tint=tones[end]??1;
      const start=this.vertex(c,d,m,tint);
      for(const pt of row)this.vertex(pt,d,m,tint);
      for(let i=0;i<n;i++){
        const a=start+1+i,b=start+1+(i+1)%n;
        if(end)tri(start,a,b);else tri(start,b,a);
      }
    }
    const courses=rows.slice(1).map((b,k)=>rows[k].map((p,i)=>{
      const j=(i+1)%n;
      return b[j].clone().sub(p).cross(b[i].clone().sub(rows[k][j])).normalize();
    }));
    const smoothNormal=(k,i)=>{
      const normal=new T.Vector3();
      for(const row of [k-1,k])if(courses[row]){
        normal.add(courses[row][i]).add(courses[row][(i+n-1)%n]);
      }
      return normal.normalize();
    };
    for(let k=1;k<rows.length;k++){
      const a=rows[k-1],b=rows[k];
      const normals=courses[k-1];
      const shade=tones[k-1]??1,tone=tones[k]??1;
      if(soft){
        const start=this.positions.length/3;
        for(let i=0;i<n;i++){
          this.vertex(a[i],smoothNormal(k-1,i),m,shade);
          this.vertex(b[i],smoothNormal(k,i),m,tone);
          const u=start+2*i,v=start+2*((i+1)%n);
          tri(u,v,v+1);tri(u,v+1,u+1);
        }
      }else for(let i=0;i<n;i++){
        const j=(i+1)%n,norm=normals[i],u=this.vertex(a[i],norm,m,shade);
        this.vertex(a[j],norm,m,shade);this.vertex(b[j],norm,m,tone);this.vertex(b[i],norm,m,tone);
        tri(u,u+1,u+2);tri(u,u+2,u+3);
      }
    }
  }
  // [height from top, lateral centre, depth, lateral radius, depth radius]
  hull(m,sections,power=.62,count=12,smooth=false){
    const rows=sections.map(([y,x,z,w,d])=>circle(count,a=>new T.Vector3(
      x+w*signed(Math.cos(a),power),y,z+d*signed(Math.sin(a),power))));
    this.loft(m,rows,smooth,sections.map((r,i)=>r[5]??(i===0||i===rows.length-1?.73:1)));
  }
  // Raised pressed plate, with a directional extrusion into its carrier.
  plate(m,points,into=3,rise=1.2,thickness=null){
    const delta=typeof into==='number'?new T.Vector3(0,0,into):V(into);
    const crown=delta.clone().normalize().multiplyScalar(-rise);
    const rim=points.map(V),mid=center(rim);
    const chamfer=Math.min(.24,Math.max(.035,1.2/rim[0].distanceTo(mid)));
    const row=(t,f)=>rim.map((p,i)=>p.clone().lerp(mid,t).addScaledVector(delta,f*(thickness?.[i]??1)));
    this.loft(m,[row(.09,1),row(0,.74),row(0,.13),row(chamfer,0),
      row(.74,0).map(v=>v.add(crown))],false,[.43,.65,.76,1.09,1]);
  }
  rod(m,from,to,r,end=r,n=12){
    const a=V(from),b=V(to),dir=b.clone().sub(a).normalize();
    const u=dir.clone().cross(Math.abs(dir.y)<.94?unitY:unitZ).normalize(),v=dir.clone().cross(u);
    const ring=(p,size)=>circle(n,t=>p.clone().addScaledVector(u,size*Math.sin(t)).addScaledVector(v,size*Math.cos(t)));
    this.loft(m,[ring(a,r),ring(b,end)],n>=10);
  }
  pipe(m,path,r,n=8){
    const curve=new T.CatmullRomCurve3(path.map(V)),steps=(path.length-1)*3;
    const {normals,binormals}=curve.computeFrenetFrames(steps,false);
    this.loft(m,curve.getSpacedPoints(steps).map((p,i)=>circle(n,a=>
      p.clone().addScaledVector(normals[i],Math.sin(a)*r).addScaledVector(binormals[i],Math.cos(a)*r))),true);
  }
  hinge(x,y,z,r,trim=steel){
    const disc=(m,start,end,size)=>this.rod(m,[x+start*r,y,z],[x+end*r,y,z],size*r,size*r,20);
    disc(seal,-1,1,1);disc(iron,.9,1.16,.87);disc(trim,1.15,1.24,.71);
    disc(black,1.23,1.26,.57);disc(steel,1.25,1.31,.35);
    this.rod(seal,[x+1.3*r,y,z],[x+1.35*r,y,z],r*.16,r*.16,6);
  }
  rivet(x,y,z,r=1.6,back=false){
    const dz=back?1:-1;
    this.rod(iron,[x,y,z-dz*r],[x,y,z+dz*.45],r,r*.84,8);
    this.rod(seal,[x,y,z+dz*.45],[x,y,z+dz*.55],r*.45,r*.45,6);
  }
}
