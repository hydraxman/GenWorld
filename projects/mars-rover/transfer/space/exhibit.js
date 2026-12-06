import { systems, sample, flight, distance } from './orbits.js';

const $=id=>document.getElementById(id), all=s=>[...document.querySelectorAll(s)];
const rover=new URLSearchParams(location.search).get('rover');
if(['perseverance','zhurong','curiosity','mer','fleet'].includes(rover)){
  $('back').href=`../../?rover=${rover}`;$('flat').href=`../?rover=${rover}`;
}
function failure(error){
  window.__sceneError=error;window.__sceneReady=false;console.error(error);
  const msg=$('loading'),link=$('flat').cloneNode(true);link.removeAttribute('id');
  document.querySelectorAll('main button,main input').forEach(el=>el.disabled=true);
  msg.hidden=false;msg.setAttribute('role','alert');
  msg.replaceChildren('三维画面或影像未能载入。可刷新重试，或打开',link,'。');
}

async function boot(){
  const T=window.THREE, canvas=$('sky'), stage=$('stage');
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.autoClear=false;
  const loader=new T.TextureLoader();
  const [sunMap,earthMap,marsMap,skyMap]=await Promise.all(['sun','earth','mars','galaxy'].map(async name=>{
    const url=new URL(`./maps/${name}.webp`,import.meta.url);
    const tex=await loader.loadAsync(url.href).catch(cause=>{throw new Error(`Cannot load ${url.pathname}`,{cause})});
    if(name!=='sun')tex.wrapS=T.RepeatWrapping;
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(6,renderer.capabilities.getMaxAnisotropy());return tex;
  }));
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const xyz=(p,out=V())=>out.set(p[0],p[2],-p[1]); // Ecliptic +Z is Three's up axis.
  const scene=new T.Scene(), skyScene=new T.Scene(), skyCamera=new T.PerspectiveCamera(62,1,.1,40);
  const sky=new T.Mesh(new T.SphereGeometry(12,64,36),new T.MeshBasicMaterial({
    map:skyMap,color:0xa7acbd,side:T.BackSide,depthWrite:false,depthTest:false,toneMapped:false}));
  sky.rotation.set(.29,-.83,-.32);skyScene.add(sky);
  const camera=new T.OrthographicCamera(-2,2,1.3,-1.3,.02,100);
  const controls=new window.OrbitControls(camera,canvas);
  controls.enablePan=false;controls.minZoom=.5;controls.maxZoom=20;controls.rotateSpeed=.65;controls.zoomSpeed=.9;
  const radius={sun:.165,earth:.108,mars:.079,ship:.082}, sphere=new T.SphereGeometry(1,72,48);
  function globe(name,material){
    const mesh=new T.Mesh(sphere,material);mesh.name=name;mesh.scale.setScalar(radius[name]);scene.add(mesh);return mesh;
  }
  // A single observed solar disc is not a longitude/latitude texture. Project
  // its image onto the visible hemisphere, preserving the photographed limb.
  const discFraction=.401; // Measured limb radius as a fraction of SDO frame width.
  const sunMaterial=new T.ShaderMaterial({uniforms:{disk:{value:sunMap},limb:{value:discFraction}},
      vertexShader:`varying vec3 N; void main(){N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform sampler2D disk;uniform float limb;varying vec3 N;void main(){
        gl_FragColor=vec4(texture2D(disk,vec2(.5)+limb*normalize(N).xy).rgb,1.);
        #include <colorspace_fragment>
      }`});
  const sun=globe('sun',sunMaterial);
  const corona=new T.Sprite(new T.SpriteMaterial({map:sunMap,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
  corona.scale.setScalar(radius.sun/discFraction);scene.add(corona);
  const earth=globe('earth',new T.MeshStandardMaterial({map:earthMap,roughness:.88}));
  const mars=globe('mars',new T.MeshStandardMaterial({map:marsMap,roughness:1}));
  earth.rotation.set(0,1.0,-.409,'ZXY');mars.rotation.set(0,-1.4,-.44,'ZXY');
  scene.add(new T.AmbientLight(0xc8d6e8,.32),new T.PointLight(0xfff3de,5.2,0,2));
  const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=256;
  const ctx=glowCanvas.getContext('2d'),g=ctx.createRadialGradient(128,128,0,128,128,128);
  [[0,.50],[.29,.41],[.37,.23],[.48,.085],[.67,.028],[1,0]].forEach(([s,a])=>g.addColorStop(s,`rgba(255,110,57,${a})`));
  ctx.fillStyle=g;ctx.fillRect(0,0,256,256);
  const glowMap=new T.CanvasTexture(glowCanvas);glowMap.colorSpace=T.SRGBColorSpace;
  const halo=new T.Sprite(new T.SpriteMaterial({map:glowMap,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
  halo.scale.setScalar(.89);scene.add(halo);
  function atmosphere(body,color,size){
    const shell=new T.Mesh(sphere,new T.ShaderMaterial({
      side:T.BackSide,transparent:true,depthWrite:false,uniforms:{tint:{value:new T.Color(color)}},
      vertexShader:`varying vec3 N;varying vec3 W;varying vec3 VN;void main(){
        W=(modelMatrix*vec4(position,1.)).xyz;N=mat3(modelMatrix)*normal;VN=normalMatrix*normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,
      fragmentShader:`varying vec3 N;varying vec3 W;varying vec3 VN;uniform vec3 tint;void main(){
        float rim=pow(1.-abs(normalize(VN).z),2.4);
        float day=smoothstep(-.24,.73,dot(normalize(N),normalize(-W)));
        gl_FragColor=vec4(tint,rim*(.11+.62*day));
        #include <colorspace_fragment>
      }`}));
    shell.scale.setScalar(size);body.add(shell);
  }
  atmosphere(earth,0x81c9ff,1.04);atmosphere(mars,0xf7aa79,1.023);
  // Futuristic Earth–Mars transfer spacecraft (nose along +Z to match lookAt velocity).
  const ship=new T.Group();ship.name='ship';scene.add(ship);
  const shipBody=new T.Group();ship.add(shipBody);
  const hullWhite=new T.MeshStandardMaterial({color:0xf0f3f7,metalness:.28,roughness:.32,emissive:0x1b2430,emissiveIntensity:.45});
  const hullDark=new T.MeshStandardMaterial({color:0x232a35,metalness:.62,roughness:.4,emissive:0x0c1018,emissiveIntensity:.35});
  const goldFoil=new T.MeshStandardMaterial({color:0xe5b24c,metalness:.82,roughness:.28,emissive:0x4a310a,emissiveIntensity:.4});
  const titanium=new T.MeshStandardMaterial({color:0x9aa8b8,metalness:.78,roughness:.3,emissive:0x161d26,emissiveIntensity:.35});
  const wingBlue=new T.MeshStandardMaterial({color:0x1f4f8a,metalness:.42,roughness:.24,emissive:0x0d284d,emissiveIntensity:.55});
  const glowCyan=new T.MeshBasicMaterial({color:0x8be9ff,toneMapped:false});
  const plumeMat=new T.MeshBasicMaterial({color:0x7ee3ff,transparent:true,opacity:.72,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
  const plumeCoreMat=new T.MeshBasicMaterial({color:0xfff0b8,transparent:true,opacity:.88,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
  const addPart=(geo,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0,parent=shipBody)=>{
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);parent.add(m);return m;
  };
  // Forward crew capsule & heat-shield collar (+Z nose)
  addPart(new T.CylinderGeometry(.0038,.0105,.018,20),hullWhite,0,0,.040,Math.PI/2);
  addPart(new T.CylinderGeometry(.0105,.0115,.006,20),hullDark,0,0,.028,Math.PI/2);
  addPart(new T.TorusGeometry(.0052,.001,8,20),goldFoil,0,0,.049);
  addPart(new T.BoxGeometry(.009,.0022,.004),glowCyan,0,.0052,.038);
  // Central truss spine & pressurized core
  addPart(new T.CylinderGeometry(.0055,.0055,.068,14),titanium,0,0,-.006,Math.PI/2);
  // Futuristic artificial-gravity habitation ring around mid-body
  const habRing=new T.Group();habRing.position.z=.012;shipBody.add(habRing);
  addPart(new T.TorusGeometry(.022,.0034,12,36),hullWhite,0,0,0,0,0,0,habRing);
  addPart(new T.TorusGeometry(.022,.0037,8,36),goldFoil,0,0,0,0,0,0,habRing).scale.set(1,1,.32);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2;
    addPart(new T.CylinderGeometry(.0016,.0016,.042,8),titanium,0,0,0,0,0,a,habRing);
  }
  // Twin gold cryo propellant tanks
  for(const s of [-1,1]){
    addPart(new T.CylinderGeometry(.0062,.0062,.024,16),goldFoil,s*.0092,-.002,-.018,Math.PI/2);
    addPart(new T.SphereGeometry(.0062,14,10),goldFoil,s*.0092,-.002,-.006);
    addPart(new T.SphereGeometry(.0062,14,10),goldFoil,s*.0092,-.002,-.030);
  }
  // High-gain deep-space dish antenna
  addPart(new T.CylinderGeometry(.001,.001,.013,8),titanium,0,.011,-.015);
  addPart(new T.CylinderGeometry(.009,.002,.0032,18),hullWhite,0,.018,-.015,-.35);
  addPart(new T.SphereGeometry(.0016,10,8),goldFoil,0,.020,-.016);
  // Twin sleek solar / thermal radiator wings with gold spars
  for(const s of [-1,1]){
    addPart(new T.BoxGeometry(.056,.0018,.0024),goldFoil,s*.036,0,-.016);
    addPart(new T.BoxGeometry(.048,.0012,.015),wingBlue,s*.037,0,-.016);
    addPart(new T.BoxGeometry(.012,.0012,.010),wingBlue,s*.064,0,-.016,0,s*.22,0);
    for(const dx of [.022,.037,.052])addPart(new T.BoxGeometry(.0012,.0018,.0155),titanium,s*dx,0,-.016);
  }
  // Aft engine cluster & glowing plasma plume (-Z tail)
  addPart(new T.CylinderGeometry(.008,.010,.010,16),hullDark,0,0,-.040,Math.PI/2);
  for(const [ex,ey] of [[0,.0042],[-.004,-.0028],[.004,-.0028]]){
    addPart(new T.CylinderGeometry(.0022,.0038,.0065,12),titanium,ex,ey,-.048,Math.PI/2);
  }
  const plume=new T.Group();plume.position.z=-.052;shipBody.add(plume);
  addPart(new T.ConeGeometry(.0085,.036,16,1,true),plumeMat,0,0,-.018,-Math.PI/2,0,0,plume);
  addPart(new T.ConeGeometry(.0042,.022,12,1,true),plumeCoreMat,0,0,-.011,-Math.PI/2,0,0,plume);
  // Keep ship readable at orbital distance while crisp in close-up.
  shipBody.scale.setScalar(1.35);
  const colors={earth:0x78bdd7,mars:0xd18c70,ship:0xffcd75};
  function line(points,color,dashed,opacity=1){
    const options={color,transparent:opacity<1,opacity,toneMapped:false,depthWrite:false};
    const mat=dashed?new T.LineDashedMaterial({...options,dashSize:.031,gapSize:.022}):new T.LineBasicMaterial(options);
    const obj=new T.Line(new T.BufferGeometry().setFromPoints(points),mat);if(dashed)obj.computeLineDistances();return obj;
  }
  function orbitThread(body,color){
    const path=new T.Curve();path.getPoint=(t,v=V())=>xyz(sample(body,t*2*Math.PI),v);
    return new T.Mesh(new T.TubeGeometry(path,320,.0038,5,true),new T.MeshBasicMaterial({color,toneMapped:false}));
  }
  const paths=new T.Group(),apsis=new T.Group();scene.add(paths,apsis);
  const burn=new T.Group(),burnTip=V(),up=V(0,1,0);
  const arrowMaterial=new T.MeshBasicMaterial({color:0xffe59e,toneMapped:false});
  const shaft=new T.Mesh(new T.CylinderGeometry(.006,.006,.19,10),arrowMaterial);shaft.position.y=.095;
  const arrowhead=new T.Mesh(new T.ConeGeometry(.023,.055,12),arrowMaterial);arrowhead.position.y=.213;
  burn.add(shaft,arrowhead);scene.add(burn);
  function empty(group){for(const o of [...group.children]){o.geometry.dispose();o.material.dispose();group.remove(o)}}
  const steps=300,facesPerStep=30;let flown;
  let model='elliptic',measure='mars',showApsides=true,look='wide',frac=0,playing=false,move=null;
  let halfH=1.3,width=1,height=1,frame=0,previous=0,ready=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const current=()=>systems[model],world={sun,earth,mars,ship};
  const apsisP=[V(),V()],endP=V(),direction=V(),focus=V(),wide=V(.43,.78,-1.03).normalize();
  function pathsForModel(){
    const s=current();empty(paths);
    paths.add(orbitThread(s.earth,colors.earth),orbitThread(s.mars,colors.mars));
    // Equal time per segment, so drawRange tracks the ship rather than arc length.
    const route=new T.Curve();route.getPointAt=route.getPoint=(t,v=V())=>xyz(flight(s,t).ship.p,v);
    route.getTangentAt=route.getTangent;
    const tube=new T.TubeGeometry(route,steps,.0048,5,false),dashes=tube.clone();
    dashes.setIndex(Array.from(tube.index.array).filter((_,i)=>Math.floor(i/facesPerStep)%5<3));
    paths.add(new T.Mesh(dashes,new T.MeshBasicMaterial({color:colors.ship,toneMapped:false})));
    flown=new T.Mesh(tube,new T.MeshBasicMaterial({color:0xffe3a8,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
    paths.add(flown);endP.copy(route.getPoint(1));
    const arrival=new T.Mesh(new T.TorusGeometry(.024,.003,6,28),new T.MeshBasicMaterial({color:colors.ship}));arrival.position.copy(endP);arrival.rotation.x=Math.PI/2;paths.add(arrival);
  }
  function apsisForPlanet(){
    empty(apsis);const o=current()[measure],color=colors[measure];
    xyz(sample(o,0),apsisP[0]);xyz(sample(o,Math.PI),apsisP[1]);
    apsis.add(line(apsisP,color,true,.54));
    for(const p of apsisP){
      const m=new T.Mesh(new T.OctahedronGeometry(.018),new T.MeshBasicMaterial({color,toneMapped:false}));m.position.copy(p);apsis.add(m);
    }
  }
  const names={sun:'太阳 · 焦点',earth:'地球',mars:'火星',ship:'飞船',q:'近日点',Q:'远日点',meet:'会合点',burn:'变速方向'};
  const pins=Object.fromEntries(Object.entries(names).map(([id,text])=>{
    const el=document.createElement('span');el.className='pin '+(id==='q'||id==='Q'||id==='meet'?'minor':id);el.textContent=text;
    $('pins').append(el);return [id,el];
  }));
  const pressed=(sel,key,value)=>all(sel).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[key]===value)));
  function measureRead(){
    const o=current()[measure],q=o.a*(1-o.e),Q=o.a*(1+o.e),name=names[measure];
    $('q').value=q.toFixed(3)+' AU';$('Q').value=Q.toFixed(3)+' AU';
    $('qBar').style.width=`${q/1.72*100}%`;$('QBar').style.width=`${Q/1.72*100}%`;
    document.querySelector('.distances').style.setProperty('--measure',`var(--${measure})`);
    $('measureText').textContent=o.e===0?'圆轨道上每一处到太阳的距离都一样，没有近日点与远日点之分。切回「行星椭圆」就能看出真实差距。':
      `${name}轨道偏心率 ${o.e.toFixed(4)}，太阳偏在椭圆的一个焦点上，近、远日点相差约 ${Math.round((Q-q)*14959.787).toLocaleString('zh-CN')} 万公里。${measure==='earth'?'地球轨道偏心率很小，肉眼看几乎是个圆。':'点击「黄道俯视」能更清楚地看出太阳并不在正中心。'}`;
    for(const [id,title,value] of [['q','近日点',q],['Q','远日点',Q]]){
      const label=document.createElement('span');label.textContent=name+title;
      const range=document.createElement('small');range.textContent=`${value.toFixed(3)} AU`;
      pins[id].replaceChildren(label,range);
    }
    $('apsides').disabled=!o.e;$('apsides').setAttribute('aria-pressed',String(showApsides&&!!o.e));
    apsis.visible=showApsides&&!!o.e;
    pressed('[data-measure]','measure',measure);pressed('[data-model]','model',model);
  }
  let phaseKey='';
  function readFlight(k){
    const s=current(),phase=frac===0?'launch':frac>=1?'arrival':'coast',ideal=model==='ideal';
    if(phaseKey!==model+phase){
      phaseKey=model+phase;
      const explanations=ideal?{
      launch:`沿地球公转切线加速 ${s.dv1.toFixed(2)} km/s。方向不偏、能量全用来抬高远日点，在两条圆轨道间最省燃料。`,
      coast:`发动机熄火，飞船像抛出的石子一样在太阳引力下自由滑行。越往外飞越慢，单程约 ${Math.round(s.days)} 天，是用时间换燃料。`,
      arrival:`抵达外圈时飞船比火星慢，再顺着公转方向加速 ${s.dv2.toFixed(2)} km/s，才能稳稳并入火星的绕日速度。`,
    }:{
      launch:`顺着地球公转方向加速约 ${s.dv1.toFixed(2)} km/s（黄箭头方向），把转移椭圆的远端抬到火星轨道，同时提前瞄准火星几个月后的位置。`,
      coast:`关掉主发动机，靠太阳引力滑行约 ${Math.round(s.days)} 天。离太阳越远速度越慢，两颗行星也在各自的椭圆轨道上快慢不均地前进。`,
      arrival:`飞船在火星穿过黄道面的交点与它相遇。因为火星轨道有倾角且速度更快，需要再变速约 ${s.dv2.toFixed(2)} km/s 才能匹配它的绕日速度。`,
      };
      $('stageText').textContent=explanations[phase];pressed('[data-step]','step',phase);
      $('vLabel').textContent=phase==='arrival'?'匹配前日心速度':'转移弧日心速度';
    }
    $('timeRead').value=`${Math.round(k.day)} / ${Math.round(s.days)} 天`;$('time').value=Math.round(frac*1000);
    $('time').setAttribute('aria-valuetext',`飞行第 ${Math.round(k.day)} 天`);
    $('gap').textContent=distance(k.ship.p,k.mars.p).toFixed(2)+' AU';
    $('velocity').textContent=Math.hypot(...k.ship.v).toFixed(2)+' km/s';
    $('play').textContent=playing?'暂停飞行':frac===1?'重新播放':'播放飞行';$('play').setAttribute('aria-pressed',String(playing));
  }
  function position(){
    const k=flight(current(),frac);
    xyz(k.earth.p,earth.position);xyz(k.mars.p,mars.position);xyz(k.ship.p,ship.position);
    ship.lookAt(direction.copy(ship.position).add(xyz(k.ship.v).normalize()));
    const close=!!world[look];
    for(const [id,o] of Object.entries(world))o.visible=!close||look===id;
    halo.visible=corona.visible=sun.visible;paths.visible=!close;
    apsis.visible=!close&&showApsides&&model==='elliptic';
    const burning=frac<.04||frac>.96;
    plume.scale.setScalar(burning?1.45:.55);
    plumeMat.opacity=burning?.88:.42;
    plumeCoreMat.opacity=burning?.95:.55;
    if(look!=='ship'){
      ship.visible=!close&&ship.position.distanceTo(earth.position)>radius.earth*.95 && ship.position.distanceTo(mars.position)>radius.mars*.95;
    }
    burn.visible=!world[look]&&(frac===0||frac===1);
    if(burn.visible){
      const depart=frac===0,a=depart?k.ship.v:k.mars.v,b=depart?k.earth.v:k.ship.v;
      xyz(a.map((v,i)=>v-b[i]),direction).normalize();
      burn.quaternion.setFromUnitVectors(up,direction);
      burn.position.copy(ship.position).addScaledVector(direction,depart?radius.earth+.012:radius.mars+.012);
      burnTip.copy(burn.position).addScaledVector(direction,.24);
    }
    flown.geometry.setDrawRange(0,Math.floor(frac*steps)*facesPerStep);return k;
  }
  function invalidate(){if(ready&&!frame&&!document.hidden)frame=requestAnimationFrame(draw)}
  function chooseLook(id,animate=true){
    look=id;const body=world[id];
    const target=body?body.position.clone():V();
    const dir=id==='top'?V(0,1,.0001):id==='wide'?wide.clone():id==='sun'?V(.6,.38,-.9).normalize()
      :target.clone().negate().normalize().applyAxisAngle(V(0,1,0),-.62).add(V(0,.47,0)).normalize();
    const zoom=id==='top'?halfH/Math.max(1.85,1.90*height/width):body?halfH/(radius[id]*1.70):1;
    const goal=target.clone().addScaledVector(dir,6);
    if(animate&&!reduced){
      move={a:camera.position.clone(),b:goal,t0:controls.target.clone(),t1:target,z0:camera.zoom,z1:zoom,start:performance.now()};
    }else{move=null;controls.target.copy(target);camera.position.copy(goal);camera.zoom=zoom;camera.updateProjectionMatrix();controls.update()}
    pressed('[data-look]','look',look);
    $('lensHelp').textContent=body?'点“立体全景”返回':id==='top'?'垂直黄道 · 正交投影':'拖动旋转 · 滚轮缩放';
    $('legend').hidden=!!body;$('objectSource').hidden=!body;$('apsides').hidden=!!body;
    $('objectSource').textContent=({sun:'SDO/AIA · 极紫外日面，30.4 nm',earth:'Blue Marble · 陆地、海洋、冰与云',mars:'Viking · USGS 全球彩色拼图',ship:'概念深空飞船 · 环形居住舱 + 太阳翼 + 电推尾焰'})[id]||'';
    $('scale').textContent=body?'背景：WISE 红外全天图':'轨道距离同比例 · 天体已放大';
    invalidate();
  }
  const proj=V();
  function labels(){
    const close=!!world[look],placed=[];
    function place(id,p,pad=5,low=false,on=true){
      const el=pins[id];proj.copy(p).project(camera);
      if(!on||Math.abs(proj.x)>1||Math.abs(proj.y)>.98||Math.abs(proj.z)>1){el.hidden=true;return}
      el.hidden=false;const w=el.offsetWidth,h=el.offsetHeight;
      const x=(proj.x*.5+.5)*width,y=(-proj.y*.5+.5)*height;
      const sides=low?[[4,pad+2],[5,-pad-h],[-w-4,pad+2]]:[[pad+3,-h*.5],[-pad-w-3,-h*.5],[3,pad+2]];
      let found=false;
      for(const [dx,dy] of sides){
        const l=Math.max(5,Math.min(width-w-5,x+dx)),t=y+dy;
        if(t<43||t+h>height-32||placed.some(b=>l<b[0]+b[2]+2&&l+w>b[0]-2&&t<b[1]+b[3]+2&&t+h>b[1]-2))continue;
        placed.push([l,t,w,h]);el.style.transform=`translate(${l.toFixed(1)}px,${t.toFixed(1)}px)`;found=true;break;
      }
      el.hidden=!found;
    }
    const scale=height*camera.zoom/(2*halfH);
    for(const [id,o] of Object.entries(world))place(id,o.position,id==='ship'&&!close?10:scale*radius[id],false,o.visible&&(!close||look===id));
    place('burn',burnTip,5,false,burn.visible);
    place('q',apsisP[0],6,true,apsis.visible&&!close);place('Q',apsisP[1],6,true,apsis.visible&&!close);
    place('meet',endP,6,true,!close&&frac<.88);
  }
  function draw(now){
    frame=0;if(!ready)return;
    const dt=previous?Math.min((now-previous)/1000,.15):0;previous=now;
    if(playing){frac=Math.min(1,frac+dt/28);if(frac===1)playing=false}
    if(world[look])focus.copy(world[look].position);
    const k=position();
    if(world[look]&&!move){
      focus.subVectors(world[look].position,focus);camera.position.add(focus);controls.target.add(focus);
    }
    if(move){
      const p=Math.min(1,(now-move.start)/520),t=1-(1-p)**3;
      controls.target.lerpVectors(move.t0,move.t1,t);camera.position.lerpVectors(move.a,move.b,t);
      camera.zoom=T.MathUtils.lerp(move.z0,move.z1,t);camera.updateProjectionMatrix();
      if(p===1)move=null;
    }
    controls.update();camera.updateMatrixWorld();skyCamera.quaternion.copy(camera.quaternion);
    renderer.clear();renderer.render(skyScene,skyCamera);renderer.clearDepth();renderer.render(scene,camera);
    labels();readFlight(k);
    if(playing||move)invalidate();else previous=0;
  }
  function resize(){
    width=stage.clientWidth;height=stage.clientHeight;if(!width||!height)return;
    const aspect=width/height;halfH=Math.max(1.16,1.90/aspect);
    camera.left=-halfH*aspect;camera.right=halfH*aspect;camera.top=halfH;camera.bottom=-halfH;
    skyCamera.aspect=aspect;skyCamera.updateProjectionMatrix();camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75,Math.sqrt(2200000/(width*height))));renderer.setSize(width,height,false);
    if(look==='wide'||look==='top')chooseLook(look,false);else invalidate();
  }
  function selectMeasure(id){measure=id;apsisForPlanet();measureRead();invalidate()}
  function jump(f){
    playing=false;previous=0;move=null;frac=f;
    if(world[look]){position();chooseLook(look,false)}invalidate();
  }
  all('[data-model]').forEach(b=>b.onclick=()=>{
    playing=false;model=b.dataset.model;pathsForModel();apsisForPlanet();measureRead();position();chooseLook(look,false);
  });
  all('[data-look]').forEach(b=>b.onclick=()=>{
    playing=false;if(['earth','mars'].includes(b.dataset.look))selectMeasure(b.dataset.look);
    if(b.dataset.look==='ship')position();
    chooseLook(b.dataset.look);
  });
  all('[data-measure]').forEach(b=>b.onclick=()=>selectMeasure(b.dataset.measure));
  all('[data-step]').forEach(b=>b.onclick=()=>jump({launch:0,coast:.55,arrival:1}[b.dataset.step]));
  $('time').oninput=e=>jump(e.target.valueAsNumber/1000);
  $('play').onclick=()=>{if(!playing&&frac>=1)frac=0;playing=!playing;move=null;previous=0;invalidate()};
  $('apsides').onclick=()=>{showApsides=!showApsides;measureRead();invalidate()};
  controls.addEventListener('change',()=>{
    if(!move&&look==='top'&&direction.copy(camera.position).sub(controls.target).normalize().y<.9999){
      look='wide';pressed('[data-look]','look',look);$('lensHelp').textContent='拖动旋转 · 滚轮缩放';
    }
    invalidate();
  });
  controls.addEventListener('start',()=>{move=null});
  let down;const ray=new T.Raycaster();
  canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
  canvas.addEventListener('pointerup',e=>{
    if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return;
    const box=canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((e.clientX-box.left)/width*2-1,1-(e.clientY-box.top)/height*2),camera);
    const hit=ray.intersectObjects(Object.values(world).filter(o=>o.visible),true)[0];
    if(hit){
      let obj=hit.object;while(obj.parent&&!world[obj.name])obj=obj.parent;
      const id=obj.name;if(!world[id])return;
      playing=false;if(id==='earth'||id==='mars')selectMeasure(id);chooseLook(id);
    }
  });
  canvas.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','Home'].includes(e.key))return;
    e.preventDefault();move=null;
    if(e.key==='Home'){chooseLook('wide');return}
    if(['+','-'].includes(e.key)){camera.zoom=T.MathUtils.clamp(camera.zoom*(e.key==='+'?1.16:1/1.16),.5,20);camera.updateProjectionMatrix()}
    else{
      const s=new T.Spherical().setFromVector3(direction.copy(camera.position).sub(controls.target));
      if(e.key==='ArrowLeft')s.theta-=.14;if(e.key==='ArrowRight')s.theta+=.14;
      if(e.key==='ArrowUp')s.phi-=.12;if(e.key==='ArrowDown')s.phi+=.12;
      s.makeSafe();camera.position.copy(controls.target).add(direction.setFromSpherical(s));
    }
    controls.update();invalidate();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){playing=false;previous=0;cancelAnimationFrame(frame);frame=0}else invalidate();
  });
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();playing=false;ready=false;failure(new Error('WebGL context lost'))});
  pathsForModel();apsisForPlanet();measureRead();position();ready=true;resize();
  new ResizeObserver(resize).observe(stage);
  $('loading').hidden=true;$('time').disabled=$('play').disabled=false;draw(performance.now());window.__sceneReady=true;
}
boot().catch(failure);
