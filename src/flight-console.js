import * as T from 'three';

// A separate orthographic layer in the HDR grade pass. Only the actual glass
// samples the already-rendered city; no separate camera render or full-frame blur.
const glass=/* glsl */`
  varying vec2 st;
  uniform sampler2D sceneColor,ink;
  uniform vec2 resolution,hotspot;
  uniform float clock,hover,press;
  void main(){
    vec2 uv=gl_FragCoord.xy/resolution;
    vec3 behind=vec3(0.);
    for(int i=0;i<6;i++){
      float a=float(i)*2.39996;
      vec2 p=vec2(cos(a),sin(a))*sqrt(float(i)+.5)*.00042;
      behind+=texture2D(sceneColor,uv+p*vec2(resolution.y/resolution.x,1.)).rgb;
    }
    vec3 frost=behind/6.;
    vec3 gold=vec3(1.85,1.01,.33),ice=vec3(.44,1.5,1.8);
    vec2 d=(st-hotspot)*vec2(4.5,1.);
    float flare=exp(-1.7*dot(d,d))*hover;
    float beam=fract(clock*.22)*1.6-.3;
    float scan=exp(-220.*pow(abs(st.x+.07*st.y-beam),2.));
    float top=smoothstep(.84,1.,st.y);
    vec3 c=mix(vec3(.017,.069,.097),frost,.84);
    c+=vec3(.009,.024,.029)*st.y*st.y+ice*(flare*.048+.016*top+scan*(.008+.032*hover));
    c+=gold*(.009+.017*hover)*exp(-12.*st.x);
    c*=.965+.035*sin(st.y*196.);
    c*=.91-.7*exp(-10.*pow(abs(st.x-.5),1.75));
    vec4 glyph=texture2D(ink,st);
    c=mix(c,glyph.rgb*(2.45+hover*.65),glyph.a);
    c+=press*.34*ice;
    gl_FragColor=vec4(c,1.);
  }`;

export class FlightConsole {
  constructor(button){
    this.scene=new T.Scene();
    this.cam=new T.OrthographicCamera();
    this.cam.position.z=500;
    this.deck=new T.Group();
    this.scene.add(this.deck);
    const canvas=document.createElement('canvas');
    canvas.width=1024;canvas.height=208;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff5dc';ctx.textAlign='center';
    ctx.font='400 66px "Microsoft YaHei",sans-serif';ctx.letterSpacing='21px';
    ctx.fillText(button.textContent,525,125);
    ctx.strokeStyle=ctx.fillStyle='#ffce87';ctx.lineWidth=3;
    const shape=(...p)=>{ctx.beginPath();for(let i=0;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);ctx.stroke();};
    for(const x of [210,814]){
      shape(x-21,104,x,83,x+21,104,x,125,x-21,104);
      shape(x-7,104,x,92,x+7,104,x,116,x-7,104);ctx.fill();
      const d=Math.sign(x-512);
      shape(x+d*26,104,x+d*100,104);
    }
    const ink=new T.CanvasTexture(canvas);ink.colorSpace=T.SRGBColorSpace;
    this.u={sceneColor:{value:null},ink:{value:ink},resolution:{value:new T.Vector2()},
      clock:{value:0},hover:{value:0},press:{value:0},hotspot:{value:new T.Vector2(.5,.5)}};
    // Only the two tips retract. The corners define the final rectangle;
    // its height, inscription and horizontal rails never stretch.
    const half=2.12;
    const outline=[[-2.46,0],[-half,-.42],[0,-.42],[half,-.42],[2.46,0],[half,.42],[0,.42],[-half,.42]];
    // Before WebGL is ready the button is composited over the film. Project
    // the very same mesh and ink onto the 5:1 hit area, including the bevel.
    const clip=(sx,sy)=>{
      const pts=outline.map(([x,y])=>{
        const shift=y===0?(Math.sign(x)*half-x)*sx*20:0;
        return 'calc('+(50+x*sx*20)+'% + '+shift+'% * var(--fold)) '+(50-y*sy*100)+'%';
      });
      return [...pts,pts[0]].join(',');
    };
    const facePath=clip(1,1);
    button.style.setProperty('--rim','polygon(evenodd,'+clip(1.02,1.07)+','+facePath+')');
    button.style.setProperty('--screen','polygon('+facePath+')');
    // Compensate for the brighter, slightly heavier HDR glyph in the
    // game. Do not modify the source canvas of the WebGL texture.
    const mark=canvas.cloneNode(),pen=mark.getContext('2d');
    for(const dx of [-1.2,0,1.2])pen.drawImage(canvas,dx,0);
    button.style.setProperty('--ink','url('+mark.toDataURL()+')');
    const add=(geo,mat,z)=>{
      const mesh=new T.Mesh(geo,mat);mesh.position.z=z;
      this.deck.add(mesh);return mesh;
    };
    const geometry=(rows)=>{
      const geo=new T.BufferGeometry(),indices=[];
      for(let j=0;j<rows-1;j++)for(let i=0;i<8;i++){
        const a=j*8+i,b=j*8+(i+1)%8;
        indices.push(a,b,a+8,a+8,b,b+8);
      }
      geo.setIndex(indices);
      geo.setAttribute('position',new T.BufferAttribute(new Float32Array(rows*24),3));
      return geo;
    };
    const frame=geometry(4),face=geometry(2);
    const uv=new T.BufferAttribute(new Float32Array(32),2);
    face.setAttribute('uv',uv);
    this.morph=t=>{
      const bevel=frame.attributes.position,screen=face.attributes.position;
      for(let i=0;i<8;i++){
        const [start,y]=outline[i];
        const x=y===0?T.MathUtils.lerp(start,Math.sign(start)*half,t):start;
        bevel.setXYZ(i,x*1.02,y*1.07,-.13);
        bevel.setXYZ(i+8,x*1.02,y*1.07,-.03);
        bevel.setXYZ(i+16,x*1.013,y*1.036,.012);
        bevel.setXYZ(i+24,x,y,0);
        screen.setXYZ(i,x,y,0);
        screen.setXYZ(i+8,0,0,0);
        uv.setXY(i,x/4.92+.5,y+.5);
        uv.setXY(i+8,.5,.5);
      }
      screen.needsUpdate=bevel.needsUpdate=uv.needsUpdate=true;
      frame.computeVertexNormals();
    };
    this.morph(0);
    const rim=new T.MeshStandardMaterial({color:0xb19968,metalness:.48,roughness:.32,side:T.DoubleSide});
    add(frame,rim,0);
    add(face,new T.ShaderMaterial({uniforms:this.u,fragmentShader:glass,vertexShader:`
      varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `}),0);
    this.studs=[];
    this.edge=new T.MeshBasicMaterial({color:0xe9c485});
    for(const sign of [-1,1]){
      const stud=add(new T.BoxGeometry(.056,.056,.052),this.edge,.02);
      stud.rotation.z=Math.PI/4;stud.position.x=sign*2.73;
      this.studs.push(stud);
    }
    const sun=new T.DirectionalLight(0xffedd4,4);
    sun.position.set(-1,2,2);
    this.scene.add(sun,new T.HemisphereLight(0xfce5ba,0x354f78,1.8));
    this.button=button;
    button.addEventListener('pointermove',e=>{
      const b=button.getBoundingClientRect();
      this.u.hotspot.value.set((e.clientX-b.left)/b.width,1-(e.clientY-b.top)/b.height);
    });
    button.addEventListener('pointerleave',()=>this.u.hotspot.value.set(.5,.5));
  }
  resize(){
    const b=this.button.getBoundingClientRect();
    const w=innerWidth,h=innerHeight;
    Object.assign(this.cam,{left:-w/2,right:w/2,top:h/2,bottom:-h/2});
    this.cam.updateProjectionMatrix();
    this.deck.position.set(b.left+b.width*.5-w*.5,h*.5-b.top-b.height*.5,0);
    this.size=b.width/5;
    this.deck.scale.setScalar(this.size);
  }
  update(ms,reduced){
    const u=this.u;
    if(!reduced)u.clock.value+=ms*.001;
    const k=reduced?1:1-Math.exp(-.014*ms);
    const hot=this.button.matches(':hover,:focus-visible')?1:0;
    // Zero-delta frames are the GPU primer and the actual handoff. Pick
    // up even a half-retracted edge instead of restarting from fully open.
    if(ms===0)u.hover.value=Number(getComputedStyle(this.button).getPropertyValue('--fold'))||0;
    else u.hover.value+=(hot-u.hover.value)*k;
    if(Math.abs(hot-u.hover.value)<.001)u.hover.value=hot;
    u.press.value+=((this.button.matches(':active')?1:0)-u.press.value)*k;
    const d=this.deck,tilt=u.hover.value;
    this.studs[1].position.x=2.73-.34*tilt;
    this.studs[0].position.x=-this.studs[1].position.x;
    d.scale.setScalar(this.size*(1-.038*u.press.value));
    if(this.previous==null||Math.abs(this.previous-tilt)>.0001){
      this.morph(tilt);
      this.previous=tilt;
    }
    this.edge.color.setRGB(1+.85*tilt,.65+tilt*.58,.27+.63*tilt);
  }
  render(renderer,source){
    const auto=renderer.autoClear;
    this.u.sceneColor.value=source.texture;
    this.u.resolution.value.set(source.width,source.height);
    renderer.autoClear=false;
    try{renderer.clearDepth();renderer.render(this.scene,this.cam);}
    finally{renderer.autoClear=auto;}
  }
}
