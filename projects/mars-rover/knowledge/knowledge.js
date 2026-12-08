import {buildICenterRover,loadPlatformMaterials} from '../icenter-rover.js?trials=3';
import {knowledgeLinks} from './links.js';
import {lessonView} from './lesson.js?trials=3';

const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)];
const stage=$('stage'),canvas=$('roverCanvas'),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const press=(s,key,val)=>all(s).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[key]===val)));
let startDemo=null;
function jumpToStage(){stage.scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'})}
const selectTopic=knowledgeLinks((...args)=>{if(startDemo)startDemo(...args);else jumpToStage()});
function fail(error){
  window.__sceneReady=false;window.__sceneError=error;console.error(error);
  $('stageStatus').hidden=false;$('stageStatus').setAttribute('role','alert');$('stageStatus').textContent='三维模型未能载入。可刷新重试；下方图谱和案例图仍可阅读。';
  document.querySelectorAll('.workbench button,.workbench input,.lesson-link').forEach(el=>el.disabled=true);
}
async function boot(){
  const T=window.THREE, V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  let renderer=null;
  try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})}
  catch(error){
    console.warn('Course viewer: WebGL unavailable; using the live mechanism diagram.',error);
    stage.classList.add('diagram-only');stage.insertBefore($('mechanismSketch'),$('pointerLine'));
    $('stageHint').textContent='此浏览器使用二维机构图';$('btnResetCam').disabled=true;
    for(const id of ['cutaway','btnExplodeToggle','explodeSlider'])$(id).disabled=true;
  }
  if(renderer){
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  }
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.025,35),controls=new window.OrbitControls(camera,canvas);
  controls.enablePan=false;controls.enableDamping=false;controls.minDistance=.36;controls.maxDistance=16;
  controls.maxPolarAngle=Math.PI*.489;
  if(renderer){
    const env=new window.RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer);
    scene.environment=pmrem.fromScene(env,.04).texture;scene.environmentIntensity=.65;pmrem.dispose();env.dispose();
  }
  const key=new T.DirectionalLight(0xffeed9,1.90);key.position.set(-1.8,3.5,2.3);key.castShadow=true;
  key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-2.6,right:2.6,top:2.8,bottom:-2.8,near:.1,far:10});
  key.shadow.normalBias=.0011;key.shadow.bias=-.00015;key.shadow.camera.updateProjectionMatrix();
  const edge=new T.DirectionalLight(0xc8dfee,1.1);edge.position.set(1.8,2.0,-2.1);
  scene.add(key,edge,new T.HemisphereLight(0xe4eff1,0x645040,.39));
  const rig=buildICenterRover(T,renderer?await loadPlatformMaterials(T,renderer.capabilities.getMaxAnisotropy()):{blanket:null});
  scene.add(rig.root);
  const grainCanvas=document.createElement('canvas');grainCanvas.width=grainCanvas.height=128;
  const brush=grainCanvas.getContext('2d'),img=brush.createImageData(128,128);let seed=412;
  for(let i=0;i<img.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const v=133+(seed>>>26);
    img.data[i]=v;img.data[i+1]=v+2;img.data[i+2]=v;img.data[i+3]=255}
  brush.putImageData(img,0,0);const grain=new T.CanvasTexture(grainCanvas);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(28,64);grain.colorSpace=T.SRGBColorSpace;
  const ground=new T.Mesh(new T.BoxGeometry(3.0,.045,6.20),new T.MeshStandardMaterial({map:grain,color:0x535f5b,roughness:.86,metalness:.08}));
  ground.position.set(-.19,-.0225,0);ground.receiveShadow=true;scene.add(ground);
  // Floor graduations run beside the specimen rather than through the wheels.
  const ticks=[];
  for(let i=-29;i<=29;i++){
    const z=i*.10;for(const x of [-1.12,.76]){ticks.push(x,.0006,z,x+(i%5===0?.077:.036),.0006,z)}
  }
  const tg=new T.BufferGeometry();tg.setAttribute('position',new T.Float32BufferAttribute(ticks,3));
  scene.add(new T.LineSegments(tg,new T.LineBasicMaterial({color:0x91968a})));
  const shades=document.createElement('canvas');shades.width=shades.height=64;
  const c=shades.getContext('2d'),g=c.createRadialGradient(32,32,1,32,32,32);
  g.addColorStop(0,'rgba(19,22,22,.95)');g.addColorStop(.38,'rgba(19,22,22,.60)');g.addColorStop(1,'rgba(19,22,22,0)');c.fillStyle=g;c.fillRect(0,0,64,64);
  const stain=new T.MeshBasicMaterial({map:new T.CanvasTexture(shades),transparent:true,opacity:.61,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const patches=rig.wheels.map(w=>{const p=new T.Mesh(new T.PlaneGeometry(w.w*3.35,.062),stain);
    p.rotation.x=-Math.PI/2;scene.add(p);return p});
  let playing=false,frame=0,last=0,motion=null,width=1,height=1,inView=true,dirtyPose=true,closeDrive=false;
  const tmp=V(),lastFocus=V(),zero=V(),ray=new T.Raycaster(),clock=$('lessonSeek');
  const read=lessonView(rig,u=>seek(u));
  function invalidate(){if(!frame&&inView&&!document.hidden)frame=requestAnimationFrame(draw)}
  const focusOffset=()=>closeDrive&&rig.state.moving?rig.vehicle.position:zero;
  function view(id,immediate=false){
    const v=rig.cameraViews[id],narrow=Math.max(1,1.35/camera.aspect);
    const trg=V(...v.target),delta=V(...v.pos).sub(trg),fp=focusOffset();
    if(['avoid','chassis'].includes(id)&&!closeDrive){
      // Frame the road, not the current wheelbase. Forward motion and the
      // clearance to the obstacle must remain visible from a stationary camera.
      const bypass=id==='avoid';trg.set(bypass?-.20:0,bypass?.14:.18,.035);
      delta.set(...(bypass?[1.0,1.65,-.70]:[1.45,.78,.56])).normalize();
      const right=V().crossVectors(camera.up,delta).normalize(),up=V().crossVectors(delta,right);
      const tan=Math.tan(T.MathUtils.degToRad(camera.fov*.5));let fit=1;
      for(const x of (bypass?[-.88,.32]:[-.31,.37]))for(const z of (bypass?[-2.75,2.95]:[-.99,1.15]))for(const y of [0,.46]){
        const q=V(x,y,z).sub(trg);
        fit=Math.max(fit,q.dot(delta)+Math.max(Math.abs(q.dot(right))/(tan*camera.aspect*.94),Math.abs(q.dot(up))/(tan*.82)));
      }
      delta.multiplyScalar(fit);
    }else if(closeDrive&&rig.state.moving){trg.set(0,.17,.04);delta.set(1.02,.45,.54).multiplyScalar(narrow)}
    else if(id==='grab'&&rig.state.variant==='g37'){trg.set(0,.222,.12);delta.set(1,.63,.36).multiplyScalar(narrow)}
    else delta.multiplyScalar(narrow*(rig.state.explode?1.22:1));
    if(immediate||reduced){motion=null;controls.target.copy(trg).add(fp);camera.position.copy(controls.target).add(delta);controls.update()}
    else motion={a:camera.position.clone().sub(fp),b:trg.clone().add(delta),src:controls.target.clone().sub(fp),dst:trg,at:performance.now()};
    lastFocus.copy(fp);
    invalidate();
  }
  function controlsUI(){
    const s=rig.state;
    press('[data-variant]','variant',s.variant);press('[data-mode]','mode',s.mode);
    $('grabName').textContent=s.variant==='g37'?'铲砂装车':'夹取方块';
    $('cutaway').textContent=s.mode==='grab'&&s.variant==='g37'?'透视斗壁':'透视车厢';
    $('driveLens').hidden=!s.moving||!renderer;$('driveLens').setAttribute('aria-pressed',String(closeDrive));$('driveLens').textContent=closeDrive?'看全程':'跟车近看';
    $('stageHint').textContent=s.moving?`${s.mode==='chassis'?'越障爬坡':'停车绕障'}　·　已行驶 ${s.travel.toFixed(2)} m`:
      renderer?'拖动旋转 · 点部件观察':'二维机构图';
    $('explodeSlider').value=Math.round(s.explode*100);$('explodeOut').value=`${Math.round(s.explode*100)}%`;
    $('btnExplodeToggle').setAttribute('aria-pressed',String(s.explode>0));$('btnExplodeToggle').textContent=s.explode?'合拢':'分层拆解';
    $('switchBlock').hidden=s.mode!=='avoid';$('switchBlock').textContent=s.block?'移开障碍':'放回障碍';
    $('lessonPlay').textContent=s.mode==='overview'?'演示取样':playing?'暂停':s.progress>=1?'重播':'播放';
    $('lessonPlay').setAttribute('aria-pressed',String(playing));
    clock.disabled=s.mode==='overview';clock.value=Math.round(s.progress*100);
    clock.setAttribute('aria-valuetext',`${clock.value}%`);
  }
  function choose(mode,device,scroll=false){
    closeDrive=false;rig.setMode(mode,mode==='bus'?(device||'022'):null);playing=!reduced&&mode!=='overview';dirtyPose=true;last=0;
    selectTopic(mode);view(mode);controlsUI();if(scroll)jumpToStage();
  }
  startDemo=choose;
  function seek(t){playing=false;rig.seek(t);dirtyPose=true;controlsUI();invalidate()}
  function zoomOutForInspection(e){
    if(e>0&&rig.state.mode!=='overview'){closeDrive=false;rig.setMode('overview');selectTopic('overview')}
    playing=false;const old=rig.state.explode;rig.setExplode(e);dirtyPose=true;controlsUI();
    if((!old)!==(!e))view('overview');invalidate();
  }
  all('[data-variant]').forEach(b=>b.onclick=()=>{
    const s=rig.state,mode=s.mode,cmd=s.cmd;rig.setVariant(b.dataset.variant);choose(mode,cmd);
  });
  all('[data-mode]').forEach(b=>b.onclick=()=>choose(b.dataset.mode));all('[data-demo]').forEach(b=>b.onclick=()=>{
    rig.setVariant(b.dataset.team);choose(b.dataset.demo,null,true);
  });
  $('lessonPlay').onclick=()=>{
    if(rig.state.mode==='overview'){choose('grab');if(reduced){playing=true;controlsUI();invalidate()}return}
    if(!playing&&rig.state.progress===1)rig.seek(0);
    playing=!playing;last=0;dirtyPose=true;controlsUI();invalidate();
  };
  $('switchBlock').onclick=()=>{rig.setObstacle(!rig.state.block);choose('avoid')};
  clock.oninput=e=>seek(e.target.valueAsNumber/100);
  $('explodeSlider').oninput=e=>zoomOutForInspection(e.target.valueAsNumber/100);
  $('btnExplodeToggle').onclick=()=>zoomOutForInspection(rig.state.explode?0:1);
  $('cutaway').onclick=()=>{
    const on=$('cutaway').getAttribute('aria-pressed')!=='true';
    $('cutaway').setAttribute('aria-pressed',String(on));rig.cut(on);invalidate();
  };
  $('btnResetCam').onclick=()=>view(rig.state.mode);
  $('driveLens').onclick=()=>{closeDrive=!closeDrive;view(rig.state.mode);controlsUI()};
  controls.addEventListener('change',invalidate);controls.addEventListener('start',()=>{motion=null});
  let down;
  canvas.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);
  canvas.addEventListener('pointerup',e=>{
    if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
    const r=canvas.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-r.left)*2/width-1,1-(e.clientY-r.top)*2/height),camera);
    for(const hit of ray.intersectObject(rig.vehicle,true)){
      let action=null,visible=true;for(let p=hit.object;p;p=p.parent){if(!p.visible){visible=false;break}action??=p.userData.lesson}
      if(!visible)continue;if(action)choose(action);break;
    }
  });
  canvas.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return;e.preventDefault();motion=null;
    if(e.key==='Home')return view(rig.state.mode);
    const sph=new T.Spherical().setFromVector3(tmp.copy(camera.position).sub(controls.target));
    sph.theta+=({ArrowLeft:-.13,ArrowRight:.13}[e.key]||0);sph.phi+=({ArrowUp:-.10,ArrowDown:.10}[e.key]||0);
    sph.phi=Math.min(sph.phi,controls.maxPolarAngle);sph.makeSafe();camera.position.copy(controls.target).add(tmp.setFromSpherical(sph));controls.update();invalidate();
  });
  function resize(){width=stage.clientWidth;height=stage.clientHeight;if(!width||!height)return;
    camera.aspect=width/height;camera.updateProjectionMatrix();
    if(renderer){renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.7,Math.sqrt(1500000/(width*height))));renderer.setSize(width,height,false)}
    $('pointerLine').setAttribute('viewBox',`0 0 ${width} ${height}`);view(rig.state.mode,true);
  }
  const tag=$('partTag'),leader=$('pointerLine'),line=leader.querySelector('path'),dot=leader.querySelector('circle');let tagText='';
  function draw(now){
    frame=0;const dt=last?Math.min(.10,(now-last)/1000):0;last=now;
    if(playing){rig.update(dt);dirtyPose=true;if(rig.state.progress>=1)playing=false;controlsUI()}
    const s=rig.state,fp=focusOffset();
    if(motion){
      const t=Math.min(1,(now-motion.at)/430),u=1-(1-t)**3;
      controls.target.lerpVectors(motion.src,motion.dst,u).add(fp);camera.position.lerpVectors(motion.a,motion.b,u).add(fp);
      if(t>=1)motion=null;
    }else{tmp.subVectors(fp,lastFocus);controls.target.add(tmp);camera.position.add(tmp)}
    lastFocus.copy(fp);controls.update();camera.updateMatrixWorld();
    if(dirtyPose){
      rig.wheels.forEach((w,i)=>{const a=w.spin.getWorldPosition(tmp),p=patches[i];
        p.position.set(a.x,rig.heightAt(a.x,a.z)+.0008,a.z);p.rotation.z=-(rig.vehicle.rotation.y+w.turn.rotation.y);
        p.visible=s.mode!=='chassis'||p.position.y<=.001||p.position.y>=.066});
      tagText=read(s);dirtyPose=false;
    }
    renderer?.render(scene,camera);
    s.anchor.getWorldPosition(tmp).project(camera);
    const ax=(tmp.x*.5+.5)*width,ay=(-tmp.y*.5+.5)*height;
    const show=!!renderer&&!s.explode&&tmp.z<1&&tmp.z>-1&&ax>7&&ax<width-7&&ay>50&&ay<height-34;
    tag.hidden=!show;leader.style.visibility=show?'visible':'hidden';
    if(show){
      tag.textContent=tagText;const w=tag.offsetWidth,h=tag.offsetHeight,side=ax>width*.55?-1:1;
      const x=Math.max(5,Math.min(width-w-5,side>0?ax+30:ax-30-w)),y=Math.max(49,Math.min(height-h-29,ay-30));
      tag.style.transform=`translate(${Math.round(x)}px,${Math.round(y)}px)`;
      dot.setAttribute('cx',ax);dot.setAttribute('cy',ay);const ex=side>0?x:x+w;
      line.setAttribute('d',`M${ax} ${ay} L${ex-side*7} ${y+h/2} H${ex}`);
    }
    if(playing||motion)invalidate();else last=0;
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();playing=false;inView=false;fail(new Error('WebGL context lost'))});
  document.addEventListener('visibilitychange',()=>{last=0;if(!document.hidden)invalidate()});
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;last=0;if(inView)invalidate()}).observe(stage);
  const query=new URLSearchParams(location.search),requested=query.get('demo');
  if(query.get('team')==='g37')rig.setVariant('g37');
  const first=['grab','avoid','chassis','dump','bus','overview'].includes(requested)?requested:'chassis';
  choose(first);new ResizeObserver(resize).observe(stage);resize();controlsUI();$('stageStatus').hidden=true;draw(performance.now());
  window.__courseRenderMode=renderer?'3d':'diagram';window.__sceneReady=true;
}
boot().catch(fail);
