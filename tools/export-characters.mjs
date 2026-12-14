// Editable exchange copies, not runtime dependencies. The game keeps rigid
// meshes for its per-object velocity pass. GLB uses one joint per vertex.
import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {player} from '../src/actors/player.js';
import {foe,poseEnemy} from '../src/enemies.js';
import {posePilot} from '../src/actors/pose.js';

// The binary exporter only needs this browser interface to unwrap two Blobs.
globalThis.FileReader??=class {
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend();}
};
const files=['pilot','steam-guard','crystal-knight','ore-carrier','cinder-regent'];
await mkdir('output/models',{recursive:true});
for(const [index,name] of files.entries()){
  const scene=new T.Scene();
  const r=index===0?player(scene):foe(scene,index-1);
  const skin=bindArmor(r);
  const animations=clips(r,index===0);
  const glb=await new GLTFExporter().parseAsync(scene,{binary:true,animations,onlyVisible:false});
  const loaded=await new GLTFLoader().parseAsync(glb,'');
  const imported=[];
  loaded.scene.traverse(m=>{if(m.isSkinnedMesh)imported.push(m);});
  assert.ok(imported.length>0);
  assert.equal(imported.reduce((sum,m)=>sum+m.geometry.index.count,0),skin.geometry.index.count);
  assert.equal(loaded.animations.length,animations.length);
  for(const m of imported)assert.equal(m.skeleton.bones.length,r.bones.length);
  const mixer=new T.AnimationMixer(loaded.scene);
  for(const clip of loaded.animations){
    mixer.stopAllAction();mixer.clipAction(clip).play();
    mixer.update(.54*clip.duration);loaded.scene.updateMatrixWorld(true);
    for(const m of imported){
      m.skeleton.update();
      assert.ok(m.skeleton.boneMatrices.every(Number.isFinite));
      assert.ok(m.getVertexPosition(m.geometry.index.getX(0),new T.Vector3()).toArray().every(Number.isFinite));
    }
  }
  await writeFile('output/models/'+name+'.glb',new Uint8Array(glb));
  console.log(name,{joints:r.bones.length,triangles:skin.geometry.index.count/3,
    animations:loaded.animations.map(a=>a.name),bytes:glb.byteLength});
}

function bindArmor(r){
  const p=[],normal=[],color=[],joint=[],weight=[],buckets=new Map();
  r.root.updateMatrixWorld(true);
  for(const [i,bone] of r.bones.entries()){
    for(const child of [...bone.children]){
      if(!child.isMesh)continue;
      bone.remove(child);
      // This exchange pose carries the drawn sword, with the sheath empty.
      if(bone===r.stored)continue;
      const geom=child.geometry.clone().applyMatrix4(child.matrixWorld);
      const a=geom.attributes,start=p.length/3;
      for(let j=0;j<a.position.count;j++){
        p.push(a.position.getX(j),a.position.getY(j),a.position.getZ(j));
        normal.push(a.normal.getX(j),a.normal.getY(j),a.normal.getZ(j));
        color.push(a.color.getX(j),a.color.getY(j),a.color.getZ(j));
        joint.push(i,0,0,0);weight.push(1,0,0,0);
      }
      for(let j=0;j<geom.index.count;j+=3){
        const k=geom.index.getX(j),metalness=a.alloy.getX(k),roughness=a.alloy.getY(k),energy=a.alloy.getZ(k);
        const emissive=energy?new T.Color().fromBufferAttribute(a.color,k):new T.Color(0);
        const key=[metalness,roughness,energy,emissive.getHex()].join('-');
        if(!buckets.has(key)){
          const material=new T.MeshStandardMaterial({vertexColors:true,metalness,roughness,emissive,emissiveIntensity:energy});
          material.name='Alloy '+buckets.size;
          buckets.set(key,{material,indices:[]});
        }
        buckets.get(key).indices.push(start+k,start+geom.index.getX(j+1),start+geom.index.getX(j+2));
      }
      geom.dispose();
    }
  }
  const geometry=new T.BufferGeometry();
  for(const [key,array] of Object.entries({position:p,normal,color}))
    geometry.setAttribute(key,new T.Float32BufferAttribute(array,3));
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(joint,4));
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weight,4));
  const materials=[],indices=[];
  for(const group of buckets.values()){
    geometry.addGroup(indices.length,group.indices.length,materials.length);
    materials.push(group.material);
    for(const index of group.indices)indices.push(index);
  }
  geometry.setIndex(indices);
  const mesh=new T.SkinnedMesh(geometry,materials);
  mesh.name=r.root.name+' armor';
  r.root.add(mesh);
  mesh.bind(r.skeleton,new T.Matrix4());
  return mesh;
}

function clips(r,pilot){
  const sample=(mode,u)=>{
    const pulse=Math.sin(Math.PI*u),idle=mode==='Idle';
    if(pilot){
      const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
      posePilot(r,{idle:idle?Math.sin(Math.PI*2*u):0,pulse:idle?0:pulse,
        cut:idle?0:smooth((u-.2)/.42)*(1-smooth((u-.62)/.38)),side:1,
        anticipation:idle?0:Math.sin(Math.PI*Math.min(1,u/.28))*.22,
        block:mode==='Guard',dash:mode==='WingDash',finish:mode==='Finisher',
        counter:mode==='Counter',leap:0,recoil:0});
    }else poseEnemy(r,{clock:Math.PI*u,prep:idle?0:Math.min(1,u*2)*(1-Math.max(0,u-.6)*2.5),
      attack:idle?0:Math.sin(Math.PI*Math.max(0,(u-.4)/.6)),
      wobble:idle?Math.sin(2*Math.PI*u):0,recoil:0});
  };
  const result=[];
  for(const mode of pilot?['Idle','Guard','Counter','WingDash','Finisher']:['Idle','Strike']){
    const duration=mode==='Idle'?2:mode==='Strike'?1.2:.55;
    const times=Array.from({length:41},(_,i)=>i*duration/40);
    const data=r.bones.map(()=>[]),positions=[];
    for(const [i,t] of times.entries()){
      sample(mode,t/duration);
      r.bones.forEach((b,j)=>b.quaternion.toArray(data[j],i*4));
      r.pelvis.position.toArray(positions,i*3);
    }
    const tracks=r.bones.map((b,i)=>new T.QuaternionKeyframeTrack(b.uuid+'.quaternion',times,data[i]));
    tracks.push(new T.VectorKeyframeTrack(r.pelvis.uuid+'.position',times,positions));
    result.push(new T.AnimationClip(mode,duration,tracks).optimize());
  }
  sample('Idle',0);
  r.root.updateMatrixWorld(true);
  return result;
}
