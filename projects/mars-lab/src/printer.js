import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Keep each plate in the same camera coordinates without decoding its transparent margins.
export const plateBounds={
  forge:[224,72,672,1304],head:[472,456,176,272],mount:[348,1038,424,190],measure:[300,254,1156,642]
};

const alloy=new T.MeshStandardMaterial({color:0x92a3b1,roughness:.29,metalness:.74});
const frame=new T.MeshStandardMaterial({color:0x243649,roughness:.38,metalness:.55});
const rubber=new T.MeshStandardMaterial({color:0x121d2b,roughness:.77});
const tangerine=new T.MeshStandardMaterial({color:0xff6827,roughness:.39,metalness:.16});
const brass=new T.MeshStandardMaterial({color:0xf5b360,roughness:.31,metalness:.73});
const indicator=new T.MeshBasicMaterial({color:0x81e7ff,toneMapped:false});

function add(p,geom,mat,x,y,z){
  const item=new T.Mesh(geom,mat);
  item.position.set(x,y,z);
  item.castShadow=item.receiveShadow=true;
  p.add(item);
  return item;
}
const box=(p,mat,x,y,z,w,h,d,r=.003)=>add(p,new RoundedBoxGeometry(w,h,d,2,r),mat,x,y,z);
const rod=(p,mat,x,y,z,r,h,top=r)=>add(p,new T.CylinderGeometry(top,r,h,48),mat,x,y,z);

export function cameraMount(){
  const part=new T.Group();
  const polymer=new T.MeshStandardMaterial({color:0xe7e8d9,roughness:.57});
  const data=new Uint8Array(256*4);
  for(let j=0;j<256;j++){
    const v=128+63*Math.sin(j*Math.PI/4);
    data.set([v,v,v,255],j*4);
  }
  const layers=new T.DataTexture(data,1,256);
  layers.wrapT=T.RepeatWrapping;layers.repeat.y=7;
  layers.magFilter=layers.minFilter=T.LinearFilter;layers.needsUpdate=true;
  polymer.bumpMap=layers;polymer.bumpScale=.00012;
  function plate(shape,holes,height){
    for(const [x,y,r] of holes){
      const hole=new T.Path();
      hole.absarc(x,y,r,0,Math.PI*2,true);
      shape.holes.push(hole);
    }
    const geometry=new T.ExtrudeGeometry(shape,{depth:height,bevelThickness:.003,bevelSize:.002,
      bevelSegments:2,curveSegments:28});
    return add(part,geometry,polymer,0,.003,0);
  }
  const base=new T.Shape();
  base.moveTo(-.16,-.16);base.lineTo(.16,-.16);base.lineTo(.19,-.13);
  base.lineTo(.19,.119);base.lineTo(.158,.155);base.lineTo(-.158,.155);
  base.lineTo(-.19,.119);base.lineTo(-.19,-.13);base.closePath();
  plate(base,[[-.124,-.09,.025],[.124,-.09,.025],[0,-.072,.041]],.033).rotation.x=-Math.PI/2;
  const front=new T.Shape();
  front.moveTo(-.158,.032);front.lineTo(-.132,.203);
  front.bezierCurveTo(-.11,.34,.11,.34,.132,.203);front.lineTo(.158,.032);front.closePath();
  plate(front,[[0,.178,.081],[-.088,.084,.018],[.088,.084,.018]],.052).position.z=-.123;
  for(const side of [-1,1]){
    const rib=new T.Shape();
    rib.moveTo(.033,.033);rib.lineTo(.033,.157);rib.lineTo(-.127,.033);rib.closePath();
    const mesh=plate(rib,[],.021);
    mesh.rotation.y=Math.PI/2;mesh.position.set(side*.118-.01,.003,-.044);
  }
  return part;
}

export function printer(){
  const rig=new T.Group(),head=new T.Group();
  for(const a of [-1,1])for(const b of [-1,1]){
    box(rig,alloy,.59*a,.91,.48*b,.078,1.82,.078,.008);
    box(rig,frame,.59*a,.91,.48*b+.039,.024,1.82,.002);
  }
  for(const y of [.09,1.83]){
    box(rig,frame,0,y,0,1.33,.18,1.12,.044);
    for(const x of [-.52,.52])rod(rig,alloy,x,y,.56,.019,.012).rotation.x=Math.PI/2;
  }
  box(rig,tangerine,0,.2,0,1.12,.033,.87,.012);
  box(rig,rubber,0,.219,0,1.035,.011,.791);
  for(const x of [-.45,.45])rod(rig,alloy,x,.99,-.36,.022,1.67);
  rod(rig,tangerine,0,2.17,0,.298,.19).rotation.x=Math.PI/2;
  for(const z of [-.1,.1])rod(rig,frame,0,2.17,z,.342,.021).rotation.x=Math.PI/2;
  rod(rig,alloy,0,2.17,.125,.106,.04).rotation.x=Math.PI/2;
  for(let i=0;i<12;i++){
    const a=Math.PI*i/6;
    box(rig,alloy,.22*Math.sin(a),2.17+.22*Math.cos(a),.123,.02,.18,.014).rotation.z=-a;
  }
  box(rig,indicator,.38,1.83,.575,.26,.048,.01);
  box(rig,indicator,0,1.731,.012,1.125,.009,.067);
  const rail=new T.Group();
  rig.add(rail);
  box(rail,alloy,0,1.215,-.107,1.2,.075,.08);
  box(rail,rubber,0,1.215,-.06,1.2,.028,.005);
  box(head,tangerine,0,.342,0,.34,.34,.26,.038);
  box(head,frame,0,.172,0,.284,.085,.22,.016);
  rod(head,alloy,0,.098,0,.063,.068);
  for(let j=0;j<3;j++)rod(head,frame,0,.088+.018*j,0,.08,.008);
  rod(head,brass,0,.035,0,.013,.07,.061);
  for(let i=0;i<6;i++)box(head,rubber,0,.32+.022*i,.131,.221,.01,.014);
  box(head,indicator,0,.254,.132,.073,.012,.008);
  for(const s of [-1,1])rod(head,alloy,.13*s,.254,.13,.013,.009).rotation.x=Math.PI/2;
  head.position.set(-.2,.84,.09);rig.add(head);
  const feed=new T.CatmullRomCurve3([new T.Vector3(-.03,2.37,.10),new T.Vector3(-.52,2.27,.19),
    new T.Vector3(-.67,1.78,.21),new T.Vector3(-.2,1.35,.09)]);
  const cable=add(rig,new T.TubeGeometry(feed,36,.012,8,false),tangerine,0,0,0);
  const mounts=[cameraMount()];
  mounts.push(mounts[0].clone());
  mounts.forEach((part,i)=>{part.position.set(i?.224:-.224,.226,.003);rig.add(part)});
  return {rig,head,cable,rail,mounts};
}
