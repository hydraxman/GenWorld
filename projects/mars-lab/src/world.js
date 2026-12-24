import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildZhurongRig } from '../../mars-rover/zhurong.js';
import { buildICenterRover } from '../../mars-rover/icenter-rover.js';
import { createSecondGateModel } from '../../tsinghua-campus/src/second-gate.js';
import { buildTerrain } from 'mars-surface';
import {printer} from './printer.js';
import {finish,deckFinish,instrumentation,etchedBoard,martianRange,contactShadows,plume} from './materials.js';

const V = (x,y,z)=>new T.Vector3(x,y,z);
const pi=Math.PI, ivory=0xe1e6dc, ink=0x172636, orange=0xff6526, blue=0x70dfff;
const mats=new Map();
function paint(c,glow=false) {
  const key=c+':'+glow;
  if(!mats.has(key))mats.set(key,glow?new T.MeshBasicMaterial({color:c,toneMapped:false}):
    new T.MeshStandardMaterial({color:c,...finish('alloy'),roughness:.51,metalness:.35}));
  return mats.get(key);
}
function add(p,obj,x=0,y=0,z=0) {
  p.add(obj);obj.position.set(x,y,z);
  if(obj.isMesh)obj.castShadow=obj.receiveShadow=true;
  return obj;
}
const group=(p,...xyz)=>add(p,new T.Group(),...xyz);
const cube=new T.BoxGeometry(), ballg=new T.SphereGeometry(1,24,16);
function block(p,c,x,y,z,w,h,d,r=0) {
  const o=add(p,new T.Mesh(r?new RoundedBoxGeometry(w,h,d,2,r):cube,c.isMaterial?c:paint(c)),x,y,z);
  if(!r)o.scale.set(w,h,d);
  return o;
}
function orb(p,c,x,y,z,r) {
  const o=add(p,new T.Mesh(ballg,c.isMaterial?c:paint(c)),x,y,z);
  o.scale.setScalar(r);
  return o;
}
function tube(p,c,x,y,z,r,h,top=r) {
  return add(p,new T.Mesh(new T.CylinderGeometry(top,r,h,24),c.isMaterial?c:paint(c)),x,y,z);
}
function beam(p,c,a,b,r) {
  const start=V(...a),end=V(...b),dir=end.clone().sub(start);
  const o=tube(p,c,...start.lerp(end,.5).toArray(),r,dir.length());
  o.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());return o;
}
const lit=c=>paint(c,true);
function light(scene,sky,ground,key,position,power,span=4,fill=0xa7c8ff){
  scene.add(new T.HemisphereLight(sky,ground,.85));
  const sun=add(scene,new T.DirectionalLight(key,power),...position);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-span,right:span,bottom:-span,top:span,near:.1,far:100});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.002*span;sun.shadow.bias=-.0003;
  add(scene,new T.DirectionalLight(fill,1.35),-3,3,-4);
}
const metal=0x708ba0;
function bench(p,x,z,w){
  const t=group(p,x,0,z);
  block(t,0xb9a58b,0,1,0,w,.115,1.27,.04);
  block(t,ink,0,.872,0,w-.08,.16,1.18);
  for(const s of [-1,1])for(const k of [-1,1])block(t,metal,s*(w/2-.15),.44,k*.47,.09,.88,.09);
  block(t,lit(blue),0,.88,.6,w-.22,.027,.025);
  return t;
}
function monitor(p,x,y,z,w,asset){
  const h=w*.56;
  block(p,ink,x,y,z,w+.08,h+.075,.10,.033);
  const g=new T.PlaneGeometry(w,h);
  const map=asset.isTexture?asset:instrumentation(asset);
  map.colorSpace=T.SRGBColorSpace;
  add(p,new T.Mesh(g,new T.MeshBasicMaterial({map,toneMapped:false})),x,y,z+.056);
}
function room(scene,maps) {
  light(scene,0xb6d6fc,0x395470,0xffdbb4,[6,8,2],2.15,8);
  add(scene,new T.PointLight(0x73deff,38,8),-1.2,2.45,-2.85);
  add(scene,new T.PointLight(0xff8238,16,4.2),4,1.5,1.4);
  const p=group(scene,0,-1,0);
  block(p,ink,0,-.24,0,11.5,.45,7.6,.09);
  const deck=add(p,new T.Mesh(new T.PlaneGeometry(11.2,7.3),deckFinish()),0,.035,0);
  deck.rotation.x=-pi/2;
  for(const x of [-5.62,5.62])block(p,metal,x,.012,0,.1,.09,7.42);
  for(const z of [-3.66,3.66])block(p,metal,0,.012,z,11.3,.09,.1);
  for(let i=-10;i<=10;i++)block(p,lit(i%4?0x658192:0xffb478),i*.48,.04,3.45,.16,.014,.026);
  for(const x of [-2.25,2.25])block(p,0x81aeae,x,.04,1.05,.024,.012,3.54);
  for(let x=-5;x<=5;x++){
    block(p,0x203043,x,2.48,-3.54,.97,4.95,.25);
    block(p,lit(0xffdda6),x,4.8,-3.38,.85,.05,.05);
  }
  for(const x of [-5.42,5.42])block(p,metal,x,2.47,-3.5,.22,5,.5);
  for(let i=0;i<3;i++)block(p,ink,-5.52,2.45,-2.9+1.25*i,.15,4.92,1.23);
  for(let i=-5;i<=5;i++)for(const y of [.28,4.47])block(p,0x354b61,i,y,-3.38,.72,.023,.08);
  monitor(p,-.1,3,-3.35,5.68,maps.wall);
  monitor(p,-4.13,3.13,-3.34,2.1,maps.mars);
  for(const s of [-1,1])block(p,lit(blue),s*3,3,-3.29,.04,3.25,.05);
  // Two GPU cabinets, exposed rack handles and individually lit boards.
  for(let i=0;i<2;i++){
    const rack=group(p,3.75+i*1.06,0,-2.6);
    block(rack,0x182433,0,2,0,.99,4,1,.05);
    for(let j=0;j<9;j++){
      const h=.41+j*.39;block(rack,0x435167,0,h,.52,.88,.31,.12,.022);
      for(let k=0;k<2;k++){
        const x=.25*k-.26;
        tube(rack,0x111e2e,x,h,.61,.107,.075).rotation.x=pi/2;
        tube(rack,metal,x,h,.65,.035,.01).rotation.x=pi/2;
        for(let j=-1;j<2;j++)block(rack,metal,x,h+j*.045,.66,.191,.007,.003);
      }
      block(rack,lit(j%3?blue:orange),.285,h,.59,.18,.044,.04);
      block(rack,ink,.285,h-.071,.595,.18,.041,.04);
    }
  }
  const stand=group(p,-3.66,0,-.33);
  for(const [x,z] of [[-.6,.45],[.59,.39],[0,-.55]])beam(stand,metal,[x,0,z],[0,1.68,0],.053);
  const scope=group(stand,0,1.71,0);scope.rotation.x=-1.10;
  tube(scope,ivory,0,0,0,.24,1.44,.34);
  tube(scope,ink,0,.75,0,.37,.21);
  tube(scope,lit(blue),0,.87,0,.30,.04);
  tube(scope,ink,0,-.86,0,.10,.3);
  tube(scope,orange,0,-.54,0,.29,.1);
  for(const y of [-.65,-.25,.08,.51,.63])tube(scope,ink,0,y,0,.305+y*.065,.034);
  tube(scope,0x12455e,0,.88,0,.26,.04);
  tube(scope,metal,.33,.09,0,.052,.55);
  const person=group(p,-3.60,0,1.12);
  const hair=new T.MeshStandardMaterial({color:0x30202a,roughness:.54});
  const skin=new T.MeshStandardMaterial({color:0xeca670,roughness:.64});
  const jersey=new T.MeshStandardMaterial({color:0xeee5d9,roughness:.8});
  for(const s of [-1,1]){
    block(person,ink,.155*s,.555,0,.265,.85,.31,.048);
    block(person,0xe1ded5,s*.155,.126,-.068,.3,.19,.47,.06);
    block(person,ink,s*.155,.058,-.068,.31,.046,.48,.02);
    beam(person,jersey,[s*.27,1.42,0],[s*.39,1.1,-.25],.13);
    orb(person,jersey,s*.39,1.1,-.25,.13);
    beam(person,jersey,[s*.39,1.1,-.25],[s*.22,1.43,-.46],.114);
    beam(person,orange,[s*.25,1.36,-.42],[s*.22,1.43,-.46],.118);
    orb(person,skin,s*.2,1.48,-.49,.107);
  }
  block(person,jersey,0,1.2,0,.66,.77,.44,.14);
  orb(person,jersey,0,1.405,.13,.34).scale.set(.372,.218,.226);
  orb(person,orange,0,1.517,.124,.31).scale.set(.334,.098,.214);
  const head=group(person,0,1.817,-.155);head.rotation.x=-.17;
  block(head,skin,0,0,0,.567,.564,.513,.182);
  block(head,hair,0,.143,.046,.619,.379,.538,.167);
  block(head,hair,0,.051,.14,.581,.415,.312,.14);
  for(const side of [-1,1]){
    orb(head,skin,side*.282,-.046,0,.059);
    orb(head,ink,side*.114,-.015,-.25,.027).scale.y=.04;
  }
  for(let j=-2;j<=2;j++){
    const lock=orb(head,hair,j*.103,.196+.04*Math.sin(2*j),-.116,.107);
    lock.scale.set(.112,.14,.187);lock.rotation.z=-.26;
  }
  const mid=bench(p,.05,.60,3.9);
  const desk=bench(p,3.78,1.35,2.44);
  const left=bench(p,-.62,-1.96,3.9);
  const rig=buildICenterRover(T,maps);rig.setVariant('g37');
  add(mid,rig.root,0,1.07,0);rig.root.scale.setScalar(2.45);rig.root.rotation.y=-1.12;
  add(desk,printer().rig,.36,1.08,0);
  const solder=group(desk,-.82,1.14,0);
  block(solder,0x1a755a,0,0,0,.53,.08,.62);
  block(solder,ink,0,.06,0,.22,.08,.32);
  for(const x of [-.146,.146])for(let i=-4;i<=4;i++)block(solder,0xffbc52,x,.066,i*.052,.03,.043,.026);
  block(solder,metal,0,.115,.02,.16,.05,.13);
  beam(solder,metal,[.08,.145,0],[-.02,.335,-.054],.016);
  beam(solder,orange,[-.02,.335,-.054],[-.17,.64,-.13],.052);
  for(const y of [.35,.39,.43])tube(solder,ink,-.022-(y-.35)*.5,y,-.063,.056,.018).rotation.z=.48;
  const cable=new T.CatmullRomCurve3([V(-.17,.64,-.13),V(-.36,.7,-.21),V(-.45,.18,-.25),V(-.29,-.18,-.62)]);
  add(solder,new T.Mesh(new T.TubeGeometry(cable,28,.014,6,false),paint(ink)));
  for(const x of [-1,.58]){
    monitor(left,x,1.7,0,1.36,x<0?'scope':'bus');block(left,metal,x,1.29,0,.11,.55,.11);
    block(left,ink,x,1.08,.35,.74,.07,.24);
    for(let k=-3;k<=3;k++)block(left,metal,x+.09*k,1.12,.35,.073,.008,.16);
  }
  for(let i=-5;i<=5;i++)block(p,lit(0x80cef6),i,-.16,3.81,.62,.034,.02);
  return {view:[7.25,6.25,13.8],at:[0,.62,0],fov:38};
}

// Fictional observation package, kept off the original teaching rig and its trials.
function instrumentRover(rig,maps){
  const chassis=rig.vehicle.getObjectByName('Differentially supported hull');
  const deck=group(chassis,0,.20,-.06);
  const gold=new T.MeshStandardMaterial({color:0xe19b39,metalness:.68,roughness:.38,
    normalMap:maps.blanket,normalScale:new T.Vector2(.59,-.59)});
  const panel=new T.MeshStandardMaterial({color:0x688cb8,map:maps.cells,normalMap:maps.cellNormal,roughness:.35,metalness:.36});
  block(deck,ink,0,.019,0,.352,.018,.324,.008);
  block(deck,gold,0,.04,0,.333,.035,.314,.006);
  block(deck,ivory,0,.064,0,.345,.015,.322,.005);
  const mast=group(deck,.019,.071,.087);
  tube(mast,ink,0,.014,0,.039,.028);
  tube(mast,ivory,0,.086,0,.016,.145);
  for(const y of [.03,.06,.135,.154])tube(mast,gold,0,y,0,.019,.012);
  const head=group(mast,0,.175,0);head.rotation.y=-.52;
  block(head,ivory,0,0,0,.181,.073,.065,.009);
  block(head,ink,0,0,.032,.165,.055,.007,.005);
  for(const s of [-1,1]){
    const x=.052*s;
    tube(head,metal,x,0,.04,.025,.025).rotation.x=pi/2;
    tube(head,ink,x,0,.055,.021,.015).rotation.x=pi/2;
    tube(head,0x136294,x,0,.063,.015,.003).rotation.x=pi/2;
    tube(head,lit(0x8de3f4),x-.005,.005,.065,.0022,.001).rotation.x=pi/2;
    block(deck,gold,s*.164,-.044,0,.013,.088,.292,.004);
    for(let j=0;j<7;j++)block(deck,ink,s*.172,-.042,-.124+.014*j,.005,.048,.007);
    block(deck,0xc9d2cb,s*.173,-.04,.069,.005,.052,.134,.001);
    for(const z of [.096,.112])block(deck,orange,s*.176,-.04,z,.002,.052,.009);
    const wing=group(deck,s*.168,.068,-.034);
    wing.rotation.z=s*.25;
    block(wing,metal,s*.124,0,0,.246,.013,.265,.007);
    for(let j=0;j<2;j++)for(let k=0;k<3;k++)
      block(wing,panel,s*(.063+.12*j),.007,(k-1)*.086,.116,.005,.082);
    for(const z of [-.093,.093])beam(wing,ink,[0,-.067,z],[.14*s,-.009,z],.005);
    for(const z of [-.143,.143])tube(deck,metal,s*.153,-.032,z,.005,.20);
    for(const z of [.009,.044])block(deck,lit(blue),s*.158,-.164,z,.008,.007,.022);
  }
  block(head,lit(orange),0,-.002,.037,.019,.009,.003);
  const dish=group(deck,-.086,.067,-.084);
  tube(dish,metal,0,.042,0,.009,.09);
  const bowl=group(dish,0,.105,0);bowl.rotation.z=1.1;bowl.rotation.x=.46;
  const shell=add(bowl,new T.Mesh(new T.SphereGeometry(.113,34,15,0,2*pi,pi-.68,.68),paint(ivory).clone()),0,.112,0);
  shell.material.side=T.DoubleSide;
  for(let j=0;j<3;j++)beam(bowl,metal,[.068*Math.cos(j*2*pi/3),.025,.068*Math.sin(j*2*pi/3)],[0,.067,0],.0016);
  tube(bowl,gold,0,.063,0,.007,.021);
  tube(deck,ink,.126,.156,-.117,.002,.18);
  tube(deck,lit(orange),.126,.244,-.117,.003,.009);
}

function campusScene(scene,maps) {
  light(scene,0xa9aec5,0x27344a,0xffbf83,[-19,11,6],2.35,23);
  scene.environmentIntensity=.24;
  const gate=createSecondGateModel();
  gate.traverse(o=>{
    if(o.material?.name.startsWith('second-gate:')&&o.material.metalness===0)
      Object.assign(o.material,finish('stone'));
  });
  add(scene,gate,-4,0,0);
  for(const x of [-9.3,1.3])add(scene,new T.PointLight(0xffc489,82,10),x,1.12,2.4);
  block(scene,0x1a2331,0,-.13,0,150,.25,70);
  for(let i=-18;i<=17;i++){
    block(scene,0x464958,i*1.1,.01,3,1.086,.035,6);
    for(const z of [-.8,2.8])block(scene,lit(0xffbb78),i*1.1,.05,z,.32,.035,.033);
  }
  const canopy=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),paint(0x273d37),280);
  const sprig=new T.Object3D();
  for(let j=0;j<280;j++){
    const i=Math.floor(j/14),x=i<10?-12-(i%5)*1.54:14+(i%5)*1.8;
    const z=-1.5-7*(Math.floor(i/5)%2),h=3+1.8*Math.sin(i*37+z)**2;
    if(j%14===0)tube(scene,0x35282b,x,h/2,z,.095,h);
    sprig.position.set(x+1.28*Math.sin(j*83),h+.9*Math.cos(j*48),z+1.2*Math.cos(j*27));
    sprig.scale.set(1.02,.87,.83);sprig.rotation.set(j*.56,j*.1,.44);
    sprig.updateMatrix();canopy.setMatrixAt(j,sprig.matrix);
  }
  scene.add(canopy);
  for(let i=-16;i<16;i++){
    const h=1.4+2.7*Math.sin(i*81)**2;
    block(scene,0x252b41,i*2.6,h/2,-15,2.5,h,4);
    for(let k=0;k<4;k++)block(scene,lit(k%2===0?0xc38e69:0xffcb93),i*2.6-.88+k*.5,h-.75,-12.99,.21,.36,.06);
  }
  block(scene,0x313949,7,.21,-6.8,5.8,.44,3.4);
  const rocket=group(scene,7,.5,-6.8);
  tube(rocket,ivory,0,5.98,0,.83,11.96);
  tube(rocket,ivory,0,12.50,0,.83,1.08,1);
  tube(rocket,ivory,0,13.98,0,1,1.88);
  for(let i=0;i<14;i++){
    const arc=n=>Math.sqrt(1-(n/14)**2);
    tube(rocket,ivory,0,14.92+(i+.5)*.16,0,arc(i),.16,arc(i+1));
  }
  for(const y of [.52,1.4,6.6,7.6,8.8,11.67])tube(rocket,y===8.8?orange:ink,0,y,0,.844,y===8.8?.47:.105);
  for(let i=0;i<9;i++)tube(rocket,metal,0,1.5+i*.082,0,.844,.02);
  for(const x of [-.51,.51])block(rocket,metal,x,5.65,.68,.036,5.7,.055);
  const livery=document.createElement('canvas');livery.width=160;livery.height=680;
  const label=livery.getContext('2d');
  label.fillStyle='#1b3546';label.textAlign='center';label.font='bold 119px sans-serif';
  Array.from('清华园').forEach((c,i)=>label.fillText(c,80,142+i*146));
  label.fillStyle='#bc451a';label.fillRect(30,516,100,16);
  label.font='bold 80px sans-serif';label.fillText('AK',80,632);
  const badge=new T.CanvasTexture(livery);badge.colorSpace=T.SRGBColorSpace;badge.anisotropy=4;
  const face=add(rocket,new T.Mesh(new T.CylinderGeometry(.846,.846,4.2,20,1,true,-.66,1.1),new T.MeshBasicMaterial({map:badge,transparent:true,toneMapped:false})),0,5.41,0);
  face.castShadow=false;
  for(const x of [-1.27,1.27]){
    tube(rocket,ivory,x,3.3,0,.53,6.6);
    tube(rocket,orange,x,7.25,0,.53,1.3,.045);
    tube(rocket,ink,x,.46,0,.55,.5);
    for(const y of [.96,1.06,5.98,6.36])tube(rocket,y>6?orange:metal,x,y,0,.545,.075);
    block(rocket,0xd8dcdb,x,3.52,.53,.08,4.37,.04);
    tube(rocket,0x373031,x,.14,0,.47,.31,.36);
  }
  for(let i=0;i<12;i++){
    block(scene,metal,10,i+.5,-7,.108,1,.1);
    block(scene,metal,11.35,i+.5,-7,.108,1,.1);
    beam(scene,metal,[10,i,-7],[11.35,i+1,-7],.054);
    beam(scene,metal,[11.35,i,-7],[10,i+1,-7],.054);
    block(scene,0x974832,10.67,i,-7,1.6,.15,1.3);
    block(scene,lit(i%3===0?0xff6640:0xffd799),10.08,i+.21,-6.29,.12,.08,.12);
    if(i%4===3)block(scene,0x8998a7,9.57,i+.14,-7,1.33,.19,.58);
  }
  const fire=group(rocket,0,0,0),jet=plume();
  for(const x of [-1.27,0,1.27]){
    const length=x?6.2:8.4;
    add(fire,new T.Sprite(jet),x,-length/2+.11,0).scale.set(x?3.4:4.8,length,1);
  }
  const lamp=add(scene,new T.PointLight(0xff7521,0,32),6,2,-5);
  const cloud=new T.SpriteMaterial({map:maps.vapor,color:0xffebd6,transparent:true,depthWrite:false,toneMapped:false});
  const smoke=Array.from({length:32},()=>add(scene,new T.Sprite(cloud),7,.4,-6.6));
  const core=add(rocket,new T.Sprite(new T.SpriteMaterial({color:0xff9f39,map:maps.vapor,blending:T.AdditiveBlending,transparent:true,depthWrite:false})),0,-1.3,.1);
  function lift(v){
    rocket.position.y=.5+v*v*48;
    core.visible=fire.visible=v>0;
    for(const [i,sprite] of fire.children.entries()){
      sprite.scale.y=(i===1?8.4:6.2)*(1+.055*Math.sin(v*193+i));
      sprite.position.y=-sprite.scale.y/2+.11;
    }
    core.scale.set(7,8+.67*Math.sin(v*173),1);
    lamp.intensity=1300*Math.sin(v*pi)**.65;
    cloud.opacity=.81*Math.min(1,v*11)*(1-v**2);
    smoke.forEach((o,i)=>{
      o.visible=v>0&&v<1;
      o.scale.setScalar(Math.min(1,v*4)*(3+5*(i%9)/9));
      o.position.set(7+Math.sin(i*4)*v*21, .55+v*(i%6), -6.2+Math.cos(i*15)*v*5);
    });
  }
  lift(0);
  return {view:[4,6.4,31],at:[.5,7,0],fov:35,lift,rocket,maxPhi:2.1};
}

export function createWorld() {
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
  if(!gl)return null;
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.87;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.setClearColor(0,0);
  const generator=new T.PMREMGenerator(renderer);
  const roomLight=new RoomEnvironment();
  const env=generator.fromScene(roomLight,.04);
  roomLight.dispose();generator.dispose();
  const cache=new Map();
  const tex=new T.TextureLoader();
  const maps={};
  const ready=Promise.all(Object.entries({cells:'mer-cells.png',cellNormal:'mer-cells-normal.png',blanket:'blanket-normal.jpg',hub:'school-hub.png',hubNormal:'school-hub-normal.png',wall:'wall',mars:'mars',vapor:'vapor'}).map(async ([k,name])=>{
    if(!ASSETS[name]){
      const rgba=k==='hub'?[186,186,178,255]:[128,128,255,255];
      maps[k]=new T.DataTexture(new Uint8Array(rgba),1,1);
      maps[k].needsUpdate=true;
      return;
    }
    const map=await tex.loadAsync(ASSETS[name]);
    if(['cells','hub','wall','mars','vapor'].includes(k))map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;maps[k]=map;
  }));
  const cam=new T.PerspectiveCamera(36,1,.015,230);
  let active,container,angle=0,pitch=0,scale=1;
  const draw=()=>{
    if(!active||!container?.clientWidth||!container.clientHeight)return;
    const {view,at,fov,scene}=active, w=container.clientWidth,h=container.clientHeight;
    const aspect=w/h, ratio=Math.min(devicePixelRatio,1.6,1600/w,1100/h);
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio))
      renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
    cam.aspect=aspect;cam.fov=fov;
    const target=V(...at);
    const sph=new T.Spherical().setFromVector3(V(...view).sub(target));
    sph.theta+=angle;sph.phi=T.MathUtils.clamp(sph.phi+pitch,.22,active.maxPhi??1.54);
    sph.radius*=scale*Math.max(1,(active.minAspect??1.28)/aspect);
    cam.position.setFromSpherical(sph).add(target);
    cam.lookAt(target);cam.updateProjectionMatrix();renderer.render(scene,cam);
  };
  function make(id){
    const scene=new T.Scene();scene.environment=env.texture;scene.environmentIntensity=.53;
    if(id==='room')return {scene,...room(scene,maps),minAspect:1.44};
    if(id==='gate')return {scene,...campusScene(scene,maps),minAspect:1.24};
    if(id==='rover'||id==='surface'||id==='team'||id==='survey') {
      const mars=id==='surface', ref=id==='rover';
      const rig=ref?buildZhurongRig(T,maps):buildICenterRover(T,maps);
      scene.add(rig.root);
      if(!ref){
        rig.setVariant('g37');
        etchedBoard(rig.root.getObjectByName('ESP32 and regulator'));
      }
      if(id==='survey'||mars){
        contactShadows(rig);
        scene.environmentIntensity=.38;
        light(scene,0xffe5d2,0x9b4226,0xffdbab,[2,2.4,-3],4.4,1.22,0xffb990);
      }
      if(id==='survey'){
        instrumentRover(rig,maps);
        const plane=new T.Mesh(new T.PlaneGeometry(3.5,3.5),new T.ShadowMaterial({opacity:.68}));
        plane.rotation.x=-pi/2;plane.receiveShadow=true;scene.add(plane);
        return {scene,rig,view:[-1.48,.51,.89],at:[0,.296,.04],fov:32};
      }
      if(mars){
        martianRange(scene,buildTerrain(scene));
        scene.fog=new T.FogExp2(0xd5936d,.069);
        return {scene,rig,view:[1.03,.46,.97],at:[0,.21,0],fov:35,minAspect:1.16};
      }
      light(scene,0xe5f3ff,0x436274,0xffedcf,[3,6,4],2.85,ref?3:1);
      const grid=new T.GridHelper(ref?10:2.4,28,0x79b0ba,0x5e8696);
      grid.material.opacity=.16;grid.material.transparent=true;grid.position.y=-.006;scene.add(grid);
      const contact=new T.Mesh(new T.PlaneGeometry(ref?7:2,ref?7:2),new T.ShadowMaterial({opacity:.54}));
      contact.rotation.x=-pi/2;contact.position.y=-.003;contact.receiveShadow=true;scene.add(contact);
      return {scene,rig,view:ref?[3.9,2.85,4.6]:[.94,.69,1.12],at:ref?[0,.83,0]:[0,.205,.06],fov:ref?36:31,minAspect:1.18};
    }
    throw new Error(`Unknown Mars lab model: ${id}`);
  }
  function reset(){angle=pitch=0;scale=1}
  const watcher=new ResizeObserver(draw);
  let last;
  canvas.addEventListener('pointerdown',e=>{last=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)});
  canvas.addEventListener('pointermove',e=>{
    if(!last)return;
    angle-=(e.clientX-last[0])*.009;pitch+=(e.clientY-last[1])*.006;pitch=T.MathUtils.clamp(pitch,-.8,.8);
    last=[e.clientX,e.clientY];draw();
  });
  canvas.addEventListener('lostpointercapture',()=>last=null);
  return {
    ready,canvas,draw,
    show(id,host){
      watcher.disconnect();
      if(!cache.has(id))cache.set(id,make(id));
      const original=cache.get(id);
      active={...original,view:original.view.slice(),at:original.at.slice()};
      if(id==='rover'){active.rig.applyExplode(0);active.rig.afterContact()}
      if(id==='gate')active.lift(0);
      container=host;host.replaceChildren(canvas);reset();
      watcher.observe(host);draw();return active;
    },
    clear(){watcher.disconnect();container=null;active=null;canvas.remove()},
    turn(n){angle+=n;draw()},
    zoom(n){scale=T.MathUtils.clamp(scale*n,.48,1.8);draw()},
    reset(){reset();draw()}
  };
}
