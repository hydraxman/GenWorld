import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { cameraMount, plateBounds, printer } from '../src/printer.js';

const v=(...args)=>new T.Vector3(...args), pi=Math.PI;
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const room=new RoomEnvironment(), generator=new T.PMREMGenerator(renderer);
const env=generator.fromScene(room,.03);
room.dispose();generator.dispose();
function add(parent,thing,x=0,y=0,z=0){
  thing.position.set(x,y,z);
  if(thing.isMesh)thing.castShadow=thing.receiveShadow=true;
  parent.add(thing);return thing;
}
const group=(p,...xyz)=>add(p,new T.Group(),...xyz);
const surface=(color,roughness=.61,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
function shape(p,geo,mat,...pos){
  return add(p,new T.Mesh(geo,mat.isMaterial?mat:surface(mat)),...pos);
}
const box=(p,m,x,y,z,w,h,d,r=.01)=>shape(p,new RoundedBoxGeometry(w,h,d,4,r),m,x,y,z);
const tube=(p,m,x,y,z,r,h,r2=r)=>shape(p,new T.CylinderGeometry(r2,r,h,48),m,x,y,z);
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
  const scene=new T.Scene(),final=light==='final';
  scene.environment=env.texture;
  scene.environmentIntensity=.49;
  renderer.toneMappingExposure=.91;
  const key=add(scene,new T.DirectionalLight(final?0xffe2c3:0xffffff,3.34),
    ...(light==='grazing'?[-3,.63,.61]:[-3,4,4]));
  key.castShadow=true;key.shadow.mapSize.set(2048,2048);
  const extent=id==='measure'?.535:2.24;
  Object.assign(key.shadow.camera,{left:-extent,right:extent,bottom:-extent,top:extent,near:.05,far:24});
  key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.0013*extent;key.shadow.bias=-.0001;
  scene.add(new T.HemisphereLight(0xf2f8ff,0x4a3548,.69));
  add(scene,new T.DirectionalLight(0x85bdff,1.61),3,2,-4);
  let camera,target;
  if(id==='measure'){
    inspection(scene);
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
  const [x,y,w,h]=plateBounds[id];
  camera.setViewOffset(id==='measure'?1456:1120,id==='measure'?1120:1440,x,y,w,h);
  renderer.setSize(w,h,false);renderer.render(scene,camera);
  return renderer.domElement.toDataURL('image/webp',.955);
};
