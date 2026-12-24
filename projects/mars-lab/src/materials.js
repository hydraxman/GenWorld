import * as T from 'three';

function randomStream(seed){
  return ()=>((seed=seed*16807%2147483647)/2147483647);
}

const surfaces=new Map();
// Separate the colour of the finish from the way the light catches it.
export function finish(kind){
  if(surfaces.has(kind))return surfaces.get(kind);
  const n=384, random=randomStream(3904), brushed=kind==='alloy', dust=kind==='regolith';
  const color=new Uint8Array(n*n*4),height=new Uint8Array(n*n*4);
  const line=Array.from({length:n},()=>random()-.5);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const a=x*Math.PI*2/n,b=y*Math.PI*2/n;
    const ridge=Math.sin(b*12+1.2*Math.sin(a*3)+Math.cos(2*b+a));
    const speck=random()-.5;
    const grain=brushed ? .34*line[y]+.14*speck : dust ? .16*ridge+.62*speck+.08*Math.sin(4*a+3*b) : speck*.18;
    const i=(y*n+x)*4;
    const base=dust?177:brushed?218:232;
    const v=Math.min(255,base+grain*141);
    color.set([v,v,v,255],i);
    const h=128+grain*221;
    height.set([h,h,h,255],i);
  }
  const texture=(pixels,r)=>{
    const t=new T.DataTexture(pixels,n,n);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(r,r);
    t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
    t.anisotropy=4;t.needsUpdate=true;
    return t;
  };
  const r=dust?91:brushed?1:2;
  const map=texture(color,r),bumpMap=texture(height,r);
  const result={map,bumpMap,bumpScale:dust?.009:brushed?.0015:.008,roughnessMap:map};
  surfaces.set(kind,result);
  return result;
}

export function deckFinish(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const g=canvas.getContext('2d');
  g.fillStyle='#323f4c';g.fillRect(0,0,512,512);
  g.strokeStyle='#101e2a';g.lineWidth=6;g.strokeRect(4,4,504,504);
  g.strokeStyle='#607080';g.lineWidth=2;g.strokeRect(9,9,494,494);
  g.fillStyle='#111e29';
  for(const x of [28,484])for(const y of [28,484]){
    g.beginPath();g.arc(x,y,7,0,Math.PI*2);g.fill();
    g.fillStyle='#738394';g.fillRect(x-4,y-1,8,2);g.fillStyle='#111e29';
  }
  for(let i=0;i<12;i++)g.fillRect(144+19*i,28,12,5);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.set(11,7);map.anisotropy=4;
  return new T.MeshStandardMaterial({...finish('alloy'),map,metalness:.42,roughness:.49});
}

export function instrumentation(mode){
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#041729';ctx.fillRect(0,0,640,360);
  ctx.strokeStyle='#15415a';ctx.lineWidth=1;
  for(let x=10;x<640;x+=24){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,360);ctx.stroke()}
  for(let y=10;y<360;y+=24){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(640,y);ctx.stroke()}
  ctx.fillStyle='#c0fff9';ctx.font='bold 21px sans-serif';
  ctx.fillText(mode==='scope'?'SURFACE   /   SPECTRA':'ESP32   /   BUS',22,37);
  for(let k=0;k<4;k++){
    ctx.lineWidth=3;ctx.strokeStyle=['#71e9de','#82bbf8','#ff9952','#d0e8de'][k];
    ctx.beginPath();
    for(let x=20;x<619;x++){
      const v=mode==='scope'?9*Math.sin(x/17+k)+26*Math.exp(-((x-230-k*46)**2)/630):Math.sign(Math.sin(x/(7+k*4)))*15;
      ctx.lineTo(x,100+65*k-v);
    }
    ctx.stroke();
  }
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}

export function etchedBoard(board){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=960;
  const g=canvas.getContext('2d');
  g.fillStyle='#0c4e46';g.fillRect(0,0,768,960);
  g.lineJoin='round';
  for(const s of [-1,1]){
    const x=379+256*s;
    for(let j=0;j<14;j++){
      const y=144+j*52;
      for(let k=-1;k<=1;k++){
        g.lineWidth=k?2:4;g.strokeStyle=k?'#387465':'#8aa875';
        g.beginPath();g.moveTo(x,y+9*k);g.lineTo(x-s*(37+3*j),y+9*k);
        g.lineTo(395+s*120,212+j*39+k*6);g.lineTo(395,212+j*39+k*6);g.stroke();
      }
      g.fillStyle='#dbad66';g.beginPath();g.arc(x-s*36,y,6,0,Math.PI*2);g.fill();
      g.fillStyle='#dbdfbd';g.font='17px monospace';g.fillText(String(j+1),x-83*s-10,y+5);
    }
  }
  g.strokeStyle='#8aa9a1';g.lineWidth=2;
  g.strokeRect(200,194,350,560);g.strokeRect(193,187,364,574);
  for(let i=0;i<9;i++){
    g.beginPath();g.moveTo(245+i*26,277);g.lineTo(245+i*26,87+i*5);g.lineTo(274+i*26,59+i*5);g.lineTo(546,59+i*5);g.stroke();
  }
  g.fillStyle='#d4dfd5';g.font='bold 27px monospace';g.fillText('AK  /  G37',290,905);
  function face(map,x,y,z,w,h){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,metalness:.22,roughness:.57}));
    mesh.rotation.x=-Math.PI/2;mesh.position.set(x,y,z);board.add(mesh);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  }
  face(new T.CanvasTexture(canvas),0,.0131,0,.099,.125);
  const cover=document.createElement('canvas');cover.width=300;cover.height=352;
  const c=cover.getContext('2d');
  c.fillStyle='#c4c9c6';c.fillRect(0,0,300,352);
  c.fillStyle='#313b40';c.textAlign='center';c.font='bold 60px sans-serif';c.fillText('ESP32',150,173);
  c.fillRect(44,204,212,4);c.font='24px monospace';c.fillText('G37    /    01',150,246);
  c.fillRect(28,28,16,16);
  face(new T.CanvasTexture(cover),-.004,.02456,.009,.0278,.0328);
}

function sandstone(){
  const random=randomStream(8383);
  const n=512,grain=new Uint8ClampedArray(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const t=x*Math.PI*2/n;
    const f=(y+6*Math.sin(2*t)+1.4*Math.cos(11*t+.9)+2.1*Math.sin(t*5+y*.012))*.76;
    const seams=18*Math.sin(f)+8*Math.cos(f*3)+43*Math.sin(f*.139)+24*Math.cos(f*.31);
    const v=176+seams*.58+(random()-.5)*56;
    grain.set([v,v,v,255],4*(y*n+x));
  }
  const map=new T.DataTexture(new Uint8Array(grain.buffer),n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(16,1);
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

export function contactShadows(rig){
  const n=96,data=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const v=Math.max(0,1-((x/n-.5)**2+(y/n-.5)**2)*4);
    data.set([19,8,9,220*v*v],4*(y*n+x));
  }
  const map=new T.DataTexture(data,n,n);
  map.needsUpdate=true;map.magFilter=T.LinearFilter;
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
  const shadow=(parent,x,y,w,h)=>{
    const plane=new T.Mesh(new T.PlaneGeometry(w,h),mat);
    plane.position.set(x,y,0);plane.rotation.x=-Math.PI/2;parent.add(plane);
  };
  for(const w of rig.wheels)shadow(w.turn,w.spin.position.x,-.087,.144,.205);
  shadow(rig.vehicle,0,.0004,.69,.85);
}

export function plume(){
  const w=96,h=384,data=new Uint8ClampedArray(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const p=1-y/h,u=(x/w-.5)*2;
    const r=Math.abs(u+.05*p*Math.sin(27*p)) / (.47+.3*p+.05*Math.cos(31*p));
    const intensity=Math.exp(-4*r*r)*(1-p**1.4);
    data.set([255,90+258*intensity,28+250*intensity,Math.min(255,560*intensity)],4*(y*w+x));
  }
  const map=new T.DataTexture(new Uint8Array(data.buffer),w,h);
  map.colorSpace=T.SRGBColorSpace;map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  return new T.SpriteMaterial({map,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
}

export function martianRange(scene,terrain){
  const random=randomStream(9771),{terrainMesh,surfaceHeight}=terrain;
  const soil=terrainMesh.material;
  soil.map.dispose();soil.bumpMap.dispose();
  Object.assign(soil,finish('regolith'),{roughness:1,roughnessMap:null,bumpScale:.004});
  soil.color.set(0xa45230);
  // Scattered chips and an eroded rim outside the path of every teaching trial.
  const rock=new T.DodecahedronGeometry(1,0),p=rock.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    p.setXYZ(i,x*(1+.24*Math.sin(4*z)),y*.63+.07*Math.cos(x*6),z*(1-.2*y));
  }
  rock.computeVertexNormals();
  const gravel=new T.InstancedMesh(rock,new T.MeshStandardMaterial({color:0xfbebe1,roughness:.92}),2400);
  const o=new T.Object3D(),c=new T.Color();
  for(let i=0;i<gravel.count;i++){
    const angle=random()*2*Math.PI,r=.55+random()**2*6.8;
    let x=Math.cos(angle)*r,z=Math.sin(angle)*r;
    if(Math.abs(x)<.91&&Math.abs(z)<3.1)x+=x<0?-.93:.93;
    const k=(.003+random()**4*.045)*(.29+r*.73);
    o.position.set(x,surfaceHeight(x,z)+k*.085,z);
    o.scale.set(k*(.64+random()),k*(.32+random()*.64),k);
    o.rotation.set(.34*random(),random()*Math.PI,.26*random());
    o.updateMatrix();gravel.setMatrixAt(i,o.matrix);
    gravel.setColorAt(i,c.setHSL(.046+random()*.018,.45+random()*.26,.074+random()*.17));
  }
  gravel.castShadow=gravel.receiveShadow=true;scene.add(gravel);
  const strata=sandstone();
  for(let layer=0;layer<3;layer++){
    const g=new T.PlaneGeometry(1,1,420,22),v=g.attributes.position;
    for(let i=0;i<v.count;i++){
      const a=(.5+v.getX(i))*Math.PI*2,t=.5+v.getY(i);
      const d=6+layer*4+1.55*t+Math.sin(a*6)*.54+random()*.15+.075*Math.cos(9*t+a);
      const peaks=.33*Math.cos(5*a+layer)+.16*Math.sin(16*a)+.071*Math.sin(44*a+1.2);
      const h=(.74+layer*.65+peaks*1.18+random()*.081)*t**.85;
      v.setXYZ(i,d*Math.cos(a),h-.38,d*Math.sin(a));
    }
    g.computeVertexNormals();
    const wall=new T.Mesh(g,new T.MeshStandardMaterial({map:strata,color:[0x814027,0x995738,0xb67751][layer],roughness:1,side:T.DoubleSide}));
    scene.add(wall);
  }
  const atmosphere=new T.Mesh(new T.SphereGeometry(102,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 viewDir;void main(){viewDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 viewDir;
    void main(){
      vec3 n=normalize(viewDir);
      float haze=1.-smoothstep(0.,.52,n.y);
      float sun=max(0.,dot(n,normalize(vec3(-.74,.17,-.66))));
      vec3 sky=mix(vec3(.028,.016,.031),vec3(.91,.37,.18),haze*haze*haze);
      sky+=vec3(1.,.76,.52)*(.41*pow(sun,8.)+.75*pow(sun,135.)+3.*smoothstep(.99975,.99994,sun));
      gl_FragColor=vec4(sky,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }));
  scene.add(atmosphere);
}
