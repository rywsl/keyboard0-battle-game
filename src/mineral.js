import * as T from 'three';

// A broken hexagonal prism with split facets and an internal light seam.
// The cut coordinates are local: extracting or turning a crystal cannot drag
// its veins across the surface. No scene-color copy or refraction pass.
function cut(){
  const points=[],edges=[],tau=Math.PI*2;
  const ring=(y,r,tilt)=>Array.from({length:6},(_,i)=>{
    const a=i*tau/6+.23;
    return [r*Math.cos(a),y+tilt*Math.sin(a),r*Math.sin(a)];
  });
  const tiers=[ring(-.49,.028,0),ring(-.28,.42,.036),ring(.24,.48,.085),ring(.35,.35,.073),ring(.5,.018,0)];
  function triangle(a,b,c){
    points.push(...a,...b,...c);
    edges.push(1,0,0,0,1,0,0,0,1);
  }
  for(let n=1;n<tiers.length;n++){
    const a=tiers[n-1],b=tiers[n];
    for(let i=0;i<6;i++){
      const j=(i+1)%6;
      triangle(a[i],b[i],a[j]);triangle(b[i],b[j],a[j]);
    }
  }
  for(let i=1;i<5;i++){
    triangle(tiers[0][0],tiers[0][i],tiers[0][i+1]);
    triangle(tiers[4][0],tiers[4][i+1],tiers[4][i]);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('edge',new T.Float32BufferAttribute(edges,3));
  g.computeVertexNormals();
  return g;
}
const prism=cut();
export function mineral(parent,hot=false){
  const uniforms={time:{value:0},power:{value:.15},tint:{value:new T.Color(hot?0xff6520:0x31d9ff)}};
  const material=new T.ShaderMaterial({uniforms,
    vertexShader:`
      attribute vec3 edge;
      varying vec3 p,N,V,bary;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        V=-mv.xyz;N=normalMatrix*normal;p=position;bary=edge;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 p,N,V,bary;
      uniform float power,time;
      uniform vec3 tint;
      void main(){
        vec3 n=normalize(N),v=normalize(V);
        float f=1.-abs(dot(n,v));
        float facet=dot(n,normalize(vec3(-.6,.74,.3)))*.5+.5;
        float fracture=p.y*13.+p.x*4.+p.z*7.+.35*sin(p.x*15.+p.z*18.);
        float lines=1.-smoothstep(.025,.045+fwidth(fracture),abs(sin(fracture)));
        vec3 side=smoothstep(vec3(0.),1.25*fwidth(bary)+.0001,bary);
        float bevel=1.-min(min(side.x,side.y),side.z);
        float pulse=exp(-abs(p.y+.58-1.16*fract(time*.32)) * 16.);
        float interior=.55+.4*sin(fracture*.51)+.18*cos(19.*p.z-7.*p.y);
        vec3 light=tint*(.16+facet*.93+power*(interior*.47+.48*pulse));
        light+=mix(tint,vec3(1.),.55)*(.07*lines+.32*bevel+1.7*f*f*f+pow(facet,18.));
        gl_FragColor=vec4(light*(.27+.73*power),1.);
      }`});
  const mesh=new T.Mesh(prism,material);
  parent.add(mesh);
  return mesh;
}
