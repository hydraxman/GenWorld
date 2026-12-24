import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { cameraMount, printer } from '../src/printer.js';

const v=(...args)=>new T.Vector3(...args), pi=Math.PI;
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const room=new RoomEnvironment(), generator=new T.PMREMGenerator(renderer);
const env=generator.fromScene(room,.03);
room.dispose();generator.dispose();
const photos={};
window.loadPlates=async sources=>Promise.all(Object.entries(sources).map(async ([id,url])=>{
  const img=new Image();
  img.src=url;await img.decode();photos[id]=img;
}));
function add(parent,thing,x=0,y=0,z=0){
  thing.position.set(x,y,z);
  if(thing.isMesh)thing.castShadow=thing.receiveShadow=true;
  parent.add(thing);return thing;
}
const group=(p,...xyz)=>add(p,new T.Group(),...xyz);
const surface=(color,roughness=.61,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const glow=color=>new T.MeshBasicMaterial({color,toneMapped:false});
function shape(p,geo,mat,...pos){
  return add(p,new T.Mesh(geo,mat.isMaterial?mat:surface(mat)),...pos);
}
const box=(p,m,x,y,z,w,h,d,r=.01)=>shape(p,new RoundedBoxGeometry(w,h,d,4,r),m,x,y,z);
const tube=(p,m,x,y,z,r,h,r2=r)=>shape(p,new T.CylinderGeometry(r2,r,h,48),m,x,y,z);
function ball(p,m,x,y,z,w,h,d){
  const mesh=shape(p,new T.SphereGeometry(1,48,24),m,x,y,z);
  mesh.scale.set(w,h,d);return mesh;
}
function path(p,m,points,r){
  const line=new T.CatmullRomCurve3(points.map(q=>v(...q)));
  return shape(p,new T.TubeGeometry(line,Math.max(28,points.length*2),r,8,false),m);
}
function paint(w,h,draw){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'));
  const texture=new T.CanvasTexture(canvas);
  texture.anisotropy=8;texture.colorSpace=T.SRGBColorSpace;
  return texture;
}
function panel(p,tex,x,y,z,w,h){
  const mesh=shape(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,toneMapped:false}),x,y,z);
  mesh.castShadow=false;return mesh;
}
function shadow(parent,x,y,z,w,d,opacity=.6){
  const texture=paint(128,128,g=>{
    const fade=g.createRadialGradient(64,64,3,64,64,64);
    fade.addColorStop(0,'#060711');fade.addColorStop(1,'#06071100');
    g.fillStyle=fade;g.fillRect(0,0,128,128);
  });
  const plane=shape(parent,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({
    map:texture,transparent:true,depthWrite:false,opacity,
  }),x,y,z);
  plane.rotation.x=-pi/2;plane.castShadow=false;
}
function fabric(color){
  const mat=surface(color,.9),size=1024;
  const data=new Uint8Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x%4)/4,w=(y%6)/6;
    data[y*size+x]=109+45*Math.cos(u*2*pi)+33*Math.sin(w*2*pi)+((x*11+y*13)%23);
  }
  const bump=new T.DataTexture(data,size,size,T.RedFormat);
  bump.magFilter=T.LinearFilter;bump.minFilter=T.LinearMipmapLinearFilter;
  bump.generateMipmaps=bump.needsUpdate=true;
  mat.bumpMap=bump;mat.bumpScale=.0014;
  return mat;
}

function blanket(p){
  const geo=new T.PlaneGeometry(1,1,158,112),points=geo.attributes.position;
  const at=(u,s)=>{
    const x=.61+u*2.65+.058*Math.sin(4*s+8*u)+.035*Math.sin(9*s+7*u);
    const z=.12+1.27*s;
    const puff=.47*Math.exp(-((s-.04)**2)*2.6)*(1-.43*u);
    const tuck=Math.max(0,(Math.abs(s)-.74)/.26)**1.6;
    const fold=.118*Math.exp(-((u-.042)**2)*216)-.076*Math.exp(-((u-.13)**2)*252);
    const crease=.041*Math.sin(23*u+5*s)+.024*Math.sin(17*s+5*u)+.016*Math.cos(32*s+31*u);
    return [x,1.115+puff+fold+crease-.38*tuck-.18*u**8,z];
  };
  for(let i=0;i<points.count;i++)points.setXYZ(i,...at(.5+points.getX(i),-2*points.getY(i)));
  geo.computeVertexNormals();
  const quilt=fabric(0x176379);quilt.side=T.DoubleSide;
  quilt.map=paint(2048,1536,g=>{
    g.fillStyle='#d0d8df';g.fillRect(0,0,2048,1536);
    for(let i=0;i<13;i++){
      g.fillStyle='#f0f0f0';g.fillRect(131+164*i,0,3,1536);
      g.fillStyle='#6f909d';g.fillRect(135+164*i,0,4,1536);
    }
    for(let j=0;j<15;j++)g.fillRect(0,112*j,2048,2);
    g.fillStyle='#f2ffff';g.fillRect(56,0,52,1536);
  });
  shape(p,geo,quilt);
  for(const [u,r,m] of [[.002,.026,0x97d4d5],[.024,.011,0xffae68],[.104,.009,0x92c3c6]]){
    path(p,m,Array.from({length:80},(_,i)=>at(u,2*i/79-1)),r);
  }
  path(p,0x0c354a,Array.from({length:99},(_,i)=>at(i/98,1)),.021);
}

function sleepingStudent(p){
  const ink=surface(0x24191d,.4),complexion=surface(0xe2a16c,.66),shirt=fabric(0xf4ebdf);
  box(p,shirt,.72,1.195,.17,.89,.264,.65,.125);
  const pillow=box(p,fabric(0xe8decf),-.023,1.131,.215,1.25,.274,1.81,.14);
  pillow.rotation.y=-.105;
  shadow(p,-.016,1.272,.29,1.18,1.45,.77);
  const face=group(p,.035,1.548,.268);
  face.rotation.set(-.49,-.065,1.24);
  box(face,complexion,0,0,0,.75,.769,.739,.204);
  box(face,ink,0,.305,-.049,.842,.362,.839,.164);
  box(face,ink,0,.052,-.261,.824,.607,.343,.13);
  for(const s of [-1,1]){
    box(face,ink,.354*s,.133,.085,.112,.312,.298,.053);
    ball(face,complexion,.363*s,-.033,.02,.083,.112,.073);
    const x=.154*s;
    path(face,0x412125,[[x-.075,-.043,.359],[x,-.079,.372],[x+.074,-.041,.36]],.015);
    path(face,0x613829,[[x-.054,.032,.363],[x,.048,.371],[x+.061,.035,.365]],.012);
  }
  for(const [x,y,a] of [[-.266,.216,-.13],[-.105,.213,-.21],[.053,.235,-.36],[.23,.248,-.42]])
    box(face,ink,x,y,.301,.24,.227,.195,.092).rotation.z=a;
  ball(face,complexion,0,-.125,.367,.046,.04,.028);
  path(face,0x884634,[[-.043,-.207,.363],[0,-.215,.366],[.048,-.206,.362]],.009);
  const limb=group(p,.46,1.245,.738);
  box(limb,shirt,.094,.005,0,.374,.203,.282,.098);
  box(limb,0xf1803a,.011,.005,0,.055,.247,.313,.021);
  box(limb,complexion,-.155,.011,0,.232,.19,.203,.084);
  ball(limb,complexion,-.145,.047,.065,.072,.067,.067);
  blanket(p);
}

function windowSky(p){
  const view=paint(2048,1024,g=>{
    g.drawImage(photos.dusk,0,0,2048,1024);
    const tint=g.createLinearGradient(0,0,0,1024);
    tint.addColorStop(0,'#02172999');tint.addColorStop(.45,'#27517d38');
    tint.addColorStop(.87,'#ffb27183');tint.addColorStop(1,'#f9d091cd');
    g.fillStyle=tint;g.fillRect(0,0,2048,1024);
    for(let k=0;k<3;k++){
      g.fillStyle=['#57395566','#4434509c','#162838'][k];
      g.beginPath();g.moveTo(0,1024);
      for(let x=0;x<=2048;x++)g.lineTo(x,806+44*k+54*Math.sin(x/162+k)+16*Math.cos(x/49)+3*Math.sin(x*5));
      g.lineTo(2048,1024);g.fill();
    }
    for(let i=0;i<22;i++){
      const x=98*i,y=829+Math.sin(i*17)*54;
      g.fillStyle='#1a2638';g.fillRect(x,y,86,1024-y);
      for(let j=0;j<20;j++)if(Math.sin(j*i*34)>.59){
        g.fillStyle='#ffd997';g.fillRect(x+9+(j%4)*19,y+18+Math.floor(j/4)*25,9,9);
      }
    }
  });
  panel(p,view,1.385,2.59,-1.94,4.69,2.346);
  const trim=surface(0x273649,.57,.13);
  for(const x of [-1.02,.501,2.48,3.75]){
    box(p,trim,x,2.62,-1.78,.078,2.43,.187);
    box(p,0x82949e,x-.029,2.62,-1.68,.009,2.43,.014);
  }
  for(const y of [1.435,3.336])box(p,trim,1.4,y,-1.795,4.77,.076,.144);
  box(p,0x614638,1.4,1.376,-1.62,4.91,.112,.76,.02);
  box(p,glow(0xffbe7e),1.4,1.303,-1.485,4.6,.016,.04);
  for(let i=0;i<18;i++){
    const material=fabricBlue;
    const c=box(p,material,-1.343+.049*i,2.11,-1.43+.107*Math.sin(i*1.12),.142,3.18,.134,.056);
    c.rotation.z=.056*Math.sin(i*.12);
  }
  const art=paint(768,1024,g=>{
    g.fillStyle='#0c2844';g.fillRect(0,0,768,1024);
    g.drawImage(photos.mars,104,95,535,535);g.drawImage(photos.vehicle,-152,381,1096,617);
    g.strokeStyle='#e6c6a6';g.lineWidth=6;g.strokeRect(26,26,716,972);
    g.fillStyle='#fbdeb6';g.font='600 37px monospace';g.fillText('G37   /   MARS',62,948);
  });
  const poster=panel(p,art,-2,2.17,-1.61,.978,1.305);
  poster.material.color.setRGB(.27,.3,.38);
  poster.rotation.z=.038;
  for(const x of [-.675,2.86]){
    tube(p,0xa75532,x,1.535,-1.531,.093,.22,.126);
    for(let i=0;i<11;i++){
      const a=i*2.47,r=.12+.038*Math.cos(16*i);
      const leaf=ball(p,i%2?0x28614e:0x508959,x+r*Math.cos(a),1.703+.045*Math.sin(i),-1.531+r*Math.sin(a),.05,.147,.049);
      leaf.rotation.set(Math.sin(a),0,-Math.cos(a));
    }
  }
  const scope=group(p,2.142,1.433,-1.51);
  for(const x of [-.176,.176])path(scope,trim,[[x,0,.114],[0,.36,0]],.019);
  path(scope,trim,[[0,0,-.135],[0,.36,0]],.019);
  const barrel=group(scope,0,.416,0);
  barrel.rotation.z=-1.08;
  tube(barrel,0xb4bfca,0,0,0,.086,.643,.12);
  for(const [y,r,h,col] of [[.347,.13,.083,0x162a3b],[-.17,.106,.042,0xee7152],[-.39,.061,.163,0x182835]])
    tube(barrel,col,0,y,0,r,h);
}
const fabricBlue=fabric(0x233c56);

function dorm(p,final){
  const wood=surface(0x6c4b40,.65),walnut=surface(0x332538,.49);
  wood.map=paint(1024,1024,g=>{
    g.fillStyle='#d5bfb1';g.fillRect(0,0,1024,1024);
    for(let j=0;j<1000;j++){
      g.strokeStyle=j%3?'#40202038':'#f1e9ce44';g.beginPath();
      for(let i=0;i<65;i++)g.lineTo(16*i,j+Math.sin(i*.13+j*.01)*7+2*Math.sin(j*3));
      g.stroke();
    }
  });
  box(p,0x132a41,-3,1.52,-1.84,4,5,.23);
  box(p,0x26354a,1.3,.58,-1.84,5.46,1.6,.23);
  windowSky(p);
  box(p,walnut,1.257,.538,.091,4.25,.412,2.26,.068);
  box(p,wood,-.824,1.116,.09,.088,1.645,2.26,.037);
  for(let j=0;j<9;j++)box(p,0x4c3432,-.773,1.48,.96-j*.218,.025,.81,.028);
  box(p,0x9aafba,1.23,.899,.09,4.032,.364,2.152,.114);
  sleepingStudent(p);
  const table=group(p,-1.49,.8,.72);
  box(table,walnut,0,-.347,0,1.08,.76,.91,.052);
  box(table,wood,0,0,0,1.12,.102,.937,.037);
  box(table,wood,0,-.229,.441,1.023,.284,.053,.017);
  box(table,0xe59c60,0,-.189,.487,.217,.032,.086);
  shadow(table,-.118,.052,-.104,.91,.603);
  const lamp=group(table,-.15,.086,-.246);
  const nickel=surface(0xb09069,.25,.71);
  tube(lamp,walnut,0,0,0,.178,.058);
  tube(lamp,nickel,0,.291,0,.021,.566);
  tube(lamp,0xa85d35,0,.533,0,.285,.213,.179);
  tube(lamp,glow(0xffcd91),0,.426,0,.281,.019);
  ball(lamp,glow(0xffdeb0),0,.419,0,.092,.058,.092);
  if(final)add(lamp,new T.PointLight(0xff9340,1.7,3.1),0,.337,.083);
  const clock=group(table,.193,.184,.187);
  box(clock,0x1d2c3e,0,.01,0,.54,.271,.202,.045);
  box(clock,0x101d28,0,.013,.094,.504,.23,.023,.016);
  box(clock,0xd47f56,0,.148,0,.147,.022,.05,.01);
  const digits=paint(512,222,g=>{
    g.fillStyle='#091420';g.fillRect(0,0,512,222);
    g.textAlign='center';g.fillStyle='#ffc68e';g.font='bold 146px monospace';
    g.fillText('06:00',256,159);
  });
  panel(clock,digits,0,.012,.107,.481,.207);
  for(let i=0;i<3;i++){
    const book=group(table,-.31,.11+.05*i,.178);
    book.rotation.y=.25*Math.cos(i*4);
    box(book,[0x426785,0x893825,0x258d8b][i],0,0,0,.29,.05,.401);
    box(book,0xd8cbbb,0,0,.202,.271,.033,.008);
  }
}

function inspection(p){
  const part=cameraMount();p.add(part);
  const block=surface(0x263b4b,.41,.44),steel=surface(0xddded9,.31,.74);
  const ruler=group(p,0,.047,.097);
  ruler.rotation.x=-.68;
  box(ruler,block,.192,.119,0,.77,.062,.015);
  box(ruler,steel,.192,.119,.01,.768,.061,.006);
  for(let i=0;i<=99;i++){
    const h=i%10===0?.03:i%5===0?.02:.012;
    box(ruler,0x142431,-.129+i*.0068,.149-h/2,.014,.001,h,.001,.0001);
  }
  for(const side of [-1,1]){
    const x=.124*side;
    box(ruler,steel,x,.073,0,.035,.145,.024,.003);
    box(ruler,steel,x+.017*side,.149,0,.07,.126,.028,.004);
    tube(ruler,steel,x,-.005,0,.009,.03,.016);
  }
  box(ruler,block,.145,.116,.023,.146,.09,.045,.008);
  box(ruler,0xa9cdbd,.145,.119,.046,.115,.055,.002,.004);
  box(ruler,0xef753d,.173,.078,.043,.024,.009,.005);
  const digits=paint(512,232,g=>{
    g.fillStyle='#a1c2b7';g.fillRect(0,0,512,232);g.font='bold 147px monospace';
    g.fillStyle='#112529';g.textAlign='center';g.fillText('32.0',251,162);
  });
  panel(ruler,digits,.145,.119,.048,.115,.053);
  const backdrop=shape(p,new T.PlaneGeometry(3,3),new T.ShadowMaterial({opacity:.52}),0,-.003,0);
  backdrop.rotation.x=-pi/2;backdrop.receiveShadow=true;backdrop.castShadow=false;
}

window.plate=(id,light)=>{
  const scene=new T.Scene(),final=light==='final',night=id==='dorm';
  scene.environment=env.texture;
  scene.environmentIntensity=final&&night?.067:.49;
  renderer.toneMappingExposure=night&&final?.77:.91;
  const key=add(scene,new T.DirectionalLight(final?(night?0xffd799:0xffe2c3):0xffffff,final&&night?2.13:3.34),
    ...(light==='grazing'?[-3,.63,.61]:night&&final?[2.75,2.7,-2.21]:[-3,4,4]));
  key.castShadow=true;key.shadow.mapSize.set(2048,2048);
  const extent=night?4:id==='measure'?.535:2.24;
  Object.assign(key.shadow.camera,{left:-extent,right:extent,bottom:-extent,top:extent,near:.05,far:24});
  key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.0013*extent;key.shadow.bias=-.0001;
  scene.add(new T.HemisphereLight(night&&final?0x658ece:0xf2f8ff,0x4a3548,night&&final?.84:.69));
  add(scene,new T.DirectionalLight(0x85bdff,night&&final?1.3:1.61),...(night?[-2,3,2]:[3,2,-4]));
  let camera,w=1120,h=1440,target;
  if(night){
    w=2240;h=1260;dorm(scene,final);
    camera=new T.PerspectiveCamera(30,w/h,.02,60);camera.position.set(1.88,2.69,6.62);target=v(-.62,1.59,0);
  }else if(id==='measure'){
    w=1456;h=1120;inspection(scene);
    camera=new T.OrthographicCamera(-.475,.475,.3654,-.3654,.01,20);
    camera.position.set(-.385,.597,1.087);target=v(.056,.139,0);
  }else{
    const {rig,head,rail,cable,mounts}=printer();
    rail.visible=cable.visible=false;
    if(id==='forge'){scene.add(rig);mounts.forEach(m=>m.visible=false);head.visible=false}
    else if(id==='head'){head.position.set(0,1.22,0);scene.add(head)}
    else for(const part of mounts)scene.add(part);
    camera=new T.OrthographicCamera(-1.12,1.12,1.44,-1.44,.01,40);
    camera.position.set(0,1.22+8*Math.tan(pi/15),8);target=v(0,1.22,0);
  }
  camera.lookAt(target);
  renderer.setSize(w,h,false);renderer.render(scene,camera);
  return renderer.domElement.toDataURL('image/webp',.955);
};
