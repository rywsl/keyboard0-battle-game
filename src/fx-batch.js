import * as T from 'three';

// One draw per effect family. Transparent meshes are depth-tested against
// armour and scenery, but never rendered into velocity, AO or shadow maps.
export function batch(parent,count,attributes,uniforms,vertexShader,fragmentShader,
  {segments=1,rows=1,additive=true}={}){
  const geometry=new T.InstancedBufferGeometry();
  const plane=new T.PlaneGeometry(1,1,segments,rows);
  geometry.index=plane.index;
  geometry.setAttribute('position',plane.attributes.position);
  geometry.setAttribute('uv',plane.attributes.uv);
  geometry.instanceCount=count;
  for(const [name,attr] of Object.entries(attributes))geometry.setAttribute(name,attr);
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
    side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,
    blending:additive?T.AdditiveBlending:T.NormalBlending});
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;
  parent.add(mesh);
  return mesh;
}
