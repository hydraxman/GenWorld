import {clamp,smooth} from './course.js';

// Local section [forward, up], relative to the wrist shaft; the last point is the cutting edge.
const inside=[[-.023,-.011],[-.028,-.028],[-.027,-.044],[-.022,-.057],[-.014,-.066],[-.002,-.0725],[.016,-.075],[.047,-.076],[.074,-.077],[.091,-.078]];
const outside=[[-.027,-.009],[-.033,-.027],[-.032,-.045],[-.027,-.060],[-.017,-.0705],[-.004,-.077],[.016,-.0797],[.047,-.0803],[.074,-.0807],[.091,-.0793]];
const lip=inside.at(-1)[0], dig=.065, trayTop=.012, gap=.0015, release=.82;
function floor(z){
  for(let i=5;i<inside.length;i++){
    const [a,y]=inside[i-1],[b,h]=inside[i];
    if(z<=b)return y+(h-y)*clamp((z-a)/(b-a));
  }
  return inside.at(-1)[1];
}
export function makeScoop(h,tip){
  const {group,m,plate,shape,axle,bolt}=h;
  const bucket=group(tip,'024 • scoop'),seat=group(bucket,'Granule contact',0,-.068,.031);
  const half=z=>.052+.013*clamp((z+.023)/(lip+.023));
  function skin(name,section,w,x){
    const o=plate(bucket,m.lemon,shape(section),w,x,0,0,'x',.00045);
    const a=o.geometry.attributes.position;
    for(let i=0;i<a.count;i++)a.setX(i,(a.getX(i)+x)*half(a.getZ(i))/.060-x);
    o.geometry.computeVertexNormals();o.name=name;return o;
  }
  skin('Curved pan and tapered cutting lip',[...inside,...outside.slice().reverse()],.120,0);
  let nearCheek;
  for(const s of [-1,1]){
    const cheek=skin('Printed scoop cheek',[
      ...outside.slice(1),[.082,-.071],[.061,-.053],[.035,-.036],[.008,-.020],[-.013,-.012],[-.025,-.014],
    ],.0036,s*.060);
    if(s>0)nearCheek=cheek;
    plate(bucket,m.lemon,shape([[-.030,-.050],[-.009,-.038],[.012,-.006],[.010,.007],[.004,.012],[-.006,.012],[-.013,.003],[-.018,-.015]],[[0,0,.006]]),.005,s*.031,0,0,'x',.0007);
    axle(bucket,m.satin,.008,.004,s*.0345,0,0);
    bolt(bucket,s*.037,0,0,'x',s,.005);
  }
  axle(bucket,m.anod,.0057,.070,0,0,0);
  const cutMat=m.lemon.clone();cutMat.transparent=true;cutMat.opacity=.24;cutMat.depthWrite=false;
  return {bucket,seat,cutMat,nearCheek,edge:group(bucket,'Cutting edge',0,inside.at(-1)[1],lip)};
}

export function gravelLoad(h,tool,cloud,source,resting,payload,root){
  const {T,m,V,mesh,group,box}=h,{bucket,seat}=tool;
  const samples=[],colours=[m.sand,0x92745a,0xd3be96,0x978c7a,0xa99984].map(c=>{
    if(typeof c!=='number')return c;const mat=m.sand.clone();mat.color.setHex(c);return mat;
  });
  let seed=37;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const pebble=new T.DodecahedronGeometry(1),outer=group(source,'Undisturbed gravel');
  for(const s of [-1,1])box(outer,m.gray,.003,.018,.213,s*.100,.013,0);
  box(outer,m.gray,.201,.018,.003,0,.013,.105);
  // A ragged fringe outside the tool's sweep remains in the tray.
  for(const [j,mat] of colours.entries())h.inst(outer,pebble,mat,28,(o,i)=>{
    const r=.0020+.0031*random(),l=i%3===0;
    const x=l?(j%2?1:-1)*(.075+.020*random()):.183*(random()-.5);
    const z=l?-.052+.148*random():.077+.023*random();
    o.position.set(x,trayTop+r,z);o.scale.set(r,r*.85,r);o.rotation.set(random(),random(),random());
  });
  for(let layer=0;layer<=1;layer++)for(let row=0;row<(layer?3:5);row++)for(let col=0;col<(layer?5:7);col++){
    const r=.0038+random()*.00125;
    const x=(col-(layer?2:3))*.012+(row%2-.5)*.004+(random()-.5)*.003;
    const z=.031+(row-(layer?1:2))*.012+layer*.0036+(random()-.5)*.0027;
    const upper=layer*.0098,slotY=floor(z)+r+.00075+upper;
    const o=mesh(cloud,pebble,colours[(row+col+layer)%colours.length]);o.name='Loose grain';
    o.scale.set(r*(.84+.16*random()),r*(.78+.22*random()),r);o.rotation.set(random(),random(),random());
    samples.push({o,x,z,r,upper,restZ:(z-seat.position.z)*Math.cos(dig)+(slotY-seat.position.y)*Math.sin(dig),
      slotY,bin:V(-x,.005+r+.00045+upper,.042-(z-.031)*.9)});
  }
  const local=V(),a=V(),b=V(),endPoint=V(),anchor=V(),rest=V(),inv=new T.Matrix4(),toolToRoot=new T.Matrix4(),binToRoot=new T.Matrix4();
  function bottom(pitch){return Math.min(...outside.map(([z,y])=>y*Math.cos(pitch)-z*Math.sin(pitch)))-.00065}
  function show(v){outer.visible=v}
  function dump(t,binSeat,receiverSeat){
    root.worldToLocal(binSeat.getWorldPosition(anchor));root.worldToLocal(receiverSeat.getWorldPosition(endPoint));
    payload.position.copy(anchor).lerp(endPoint,smooth(.41,.70,t));
    inv.copy(root.matrixWorld).invert();binToRoot.multiplyMatrices(inv,binSeat.parent.matrixWorld);
    for(const g of samples){
      const order=clamp((g.bin.z-.017)/.050),begin=.35+order*.03,leave=begin+.10+order*.025;
      a.copy(g.bin);a.z+=(-.017-1.6*g.r-a.z)*smooth(begin,leave,t);a.applyMatrix4(binToRoot);
      b.copy(endPoint);b.x+=g.bin.x;b.z+=g.bin.z-.042;b.y+=.008+g.r+g.upper+.00045-receiverSeat.position.y;
      const u=clamp((t-leave)/.16);
      g.o.position.set(a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u*u,a.z+(b.z-a.z)*u).sub(payload.position);
    }
  }
  function grab(t,hull,Z,pose,binSeat,keyed,ready){
    const point=hull.worldToLocal(resting.getWorldPosition(rest)),az=Math.atan2(point.x,point.z-Z);
    const d=Math.hypot(point.x,point.z-Z);
    const top=hull.worldToLocal(source.localToWorld(local.set(0,trayTop,0))).y;
    const minY=pitch=>top+gap-bottom(pitch)+seat.position.y*Math.cos(pitch)-seat.position.z*Math.sin(pitch);
    const feedR=d-.122,level=minY(dig);
    const k=keyed([[0,...ready],[.09,feedR,.012,az,dig,1],[.18,feedR,level,az,dig,1],
      [.35,d,level,az,dig,0],[.40,d,.010,az,-.34,0],[.51,.218,.232,az,-.36,0],
      [.72,.244,.273,Math.PI,-.25,0],[release,.257,.272,Math.PI,.54,0],[.955,.257,.272,Math.PI,.54,0],
      [.975,.247,.278,Math.PI,-.12,0],[1,.186,.268,Math.PI-.17,-.16,.92]],t);
    pose(k[0],Math.max(k[1],minY(k[3])),k[2],k[3],k[4]);
    bucket.updateWorldMatrix(true,false);binSeat.parent.updateWorldMatrix(true,false);
    inv.copy(root.matrixWorld).invert();toolToRoot.multiplyMatrices(inv,bucket.matrixWorld);binToRoot.multiplyMatrices(inv,binSeat.parent.matrixWorld);
    root.worldToLocal(resting.getWorldPosition(rest));root.worldToLocal(seat.getWorldPosition(anchor));
    root.worldToLocal(binSeat.getWorldPosition(endPoint));
    payload.position.copy(t<.35?rest:anchor);
    if(t<.35)payload.position.lerp(anchor,smooth(.30,.35,t));else payload.position.lerp(endPoint,smooth(release,.995,t));
    // Both endpoints are derived from the same bucket section. Seek order never
    // changes which grains were lifted or which side of the lip they exit from.
    for(const g of samples){
      const {x,z,r,upper}=g;
      if(t<.35){
        a.set(source.position.x+x,trayTop+r+.00045+upper,source.position.z+g.restZ);
        if(t>.18){
          const currentZ=z+(d-k[0])/Math.cos(dig),overLip=1-smooth(r*1.2,r*3.1,currentZ-lip);
          local.set(x,floor(currentZ)+r+.00075+upper,currentZ);
          local.applyMatrix4(toolToRoot);a.lerp(local,overLip);
        }
      }else if(t<release){
        a.set(x,g.slotY,z).applyMatrix4(toolToRoot);
      }else{
        const order=(.059-z)/.054,begin=release+order*.010,leave=begin+.040+order*.028;
        const u=smooth(begin,leave,t),forward=z+(lip+r*1.7+.001-z)*u;
        a.set(x,floor(forward)+r+.00075+upper*(1-u),forward).applyMatrix4(toolToRoot);
        b.copy(g.bin).applyMatrix4(binToRoot);
        const fall=clamp((t-leave)/.055);
        // The last grains land before the wrist retracts; don't follow a moving
        // bucket after landing. Gravity curves the vertical part of this short drop.
        a.set(a.x+(b.x-a.x)*fall,a.y+(b.y-a.y)*fall*fall,a.z+(b.z-a.z)*fall);
      }
      g.o.position.copy(a).sub(payload.position);
    }
  }
  return {show,dump,grab,firstOut:samples.reduce((a,b)=>a.z>b.z?a:b).o};
}
