import {smooth,clamp} from './course.js';

const pi=Math.PI, L1=.182,L2=.179, S=.104, Z=.18;
const ease=(a,b,t)=>a+(b-a)*t;
function keyed(keys,t){
  const i=keys.findIndex(k=>k[0]>=t);if(i<1)return keys[i===0?0:keys.length-1].slice(1);
  const a=keys[i-1],b=keys[i],k=smooth(a[0],b[0],t);return a.slice(1).map((v,j)=>ease(v,b[j+1],k));
}
export function sampler(h,hull,root){
  const {T,V,m,group,box,plate,mesh,cyl,axle,wire,shape,chamfer,bolt,rod}=h;
  const deck=group(hull,'Payload mounts'),arm=group(hull,'Arm yaw joint',0,S,Z),yaw=group(arm,'021 • turret');
  arm.userData.lesson='grab';
  cyl(arm,m.gasket,.034,.037,.022,0,-.014,0);
  box(arm,m.satin,.076,.013,.067,0,-.031,0);
  const j1=group(yaw,'022 • shoulder'),j2=group(j1,'023 • elbow',0,L1,0),tip=group(j2,'Tool wrist',0,L2,0);
  function linkPlate(p,len,width,mat){
    const outline=[[-.017,-.014],[.017,-.014],[.024,.007],[.018,len*.35],[.021,len-.010],[.015,len+.015],[-.014,len+.015],[-.023,len-.007],[-.014,len*.54],[-.023,.006]];
    for(const s of [-1,1]){
      plate(p,mat,shape(outline,[[0,len*.40,.004],[0,len*.61,.0035]]),.006,s*width,0,0,'x',.0013);
      for(const y of [0,len])bolt(p,s*(width+.004),y,0,'x',s,.008);
    }
    box(p,mat,width*2,.011,.028,0,len*.66,0);
  }
  linkPlate(j1,L1,.026,m.gray);const fore9=group(j2,'Ivory forearm'),fore37=group(j2,'Yellow forearm');
  linkPlate(fore9,L2,.021,m.white);linkPlate(fore37,L2,.021,m.lemon);
  for(const [p,w] of [[yaw,.075],[j2,.062],[tip,.055]]){
    box(p,m.black,w-.017,.035,.036);box(p,m.blue,.012,.036,.038,(w-.028)/2,0,0);
    axle(p,m.satin,.013,w,0,0,0);axle(p,m.gasket,.008,w+.002,0,0,0);
  }
  wire(j1,m.cable,.0026,[[-.024,.003,.012],[-.035,.037,.026],[-.037,.091,.012],[-.034,.137,-.004],[-.027,.163,-.009]]);
  wire(j2,m.cable,.0023,[[-.018,0,.018],[-.034,.018,.037],[-.032,.073,.018],[-.028,.137,.005],[-.024,.161,.008]]);
  const g9=group(tip,'024 • opposing jaws'),g37=group(tip,'024 • scoop');
  const tool9=group(g9,'Cube contact',0,-.071,.015),tool37=group(g37,'Granule contact',0,-.068,.031);
  box(g9,m.white,.134,.016,.031,0,-.021,-.015);
  box(g9,m.satin,.143,.005,.009,0,-.016,-.024);
  const crank=group(g9,'Gripper crank',0,-.018,.001);box(crank,m.brass,.042,.005,.009);cyl(crank,m.anod,.006,.006,.007);
  const jaws=[];
  for(const s of [-1,1]){
    const jaw=group(g9,'Sliding jaw '+s,0,-.071,.015);
    const out=[];
    for(const [r,reverse] of [[.031,false],[.022,true]])for(let k=0;k<=20;k++){
      const a=(-.47+.94*(reverse?20-k:k)/20)*pi;out.push([s*r*Math.cos(a),r*Math.sin(a)]);
    }
    plate(jaw,m.white,shape(out),.032,0,0,0,'y',.0009);
    box(jaw,m.white,.012,.049,.024,s*.031,.023,-.001);
    box(jaw,m.lip,.024,.014,.039,s*.042,.049,-.015);
    const push=box(g9,m.satin,.006,.004,1);
    jaws.push({s,jaw,push});
  }
  function grip(open){
    const a=1.48-1.42*open,dx=.019*Math.cos(a),dz=.019*Math.sin(a);
    const travel=dx+Math.sqrt(.044**2-dz*dz)-.0415;
    crank.rotation.y=-a;
    for(const {s,jaw,push} of jaws){
      jaw.position.x=s*travel;
      const A=V(s*dx,-.015,.001+s*dz),B=V(s*(travel+.0415),-.015,.001);
      push.position.copy(A).lerp(B,.5);push.scale.z=A.distanceTo(B);
      push.quaternion.setFromUnitVectors(V(0,0,1),B.sub(A).normalize());
    }
  }
  for(const s of [-1,1]){
    plate(g37,m.lemon,shape([[-.020,-.082],[.075,-.082],[.080,-.075],[.029,-.035],[-.008,-.007],[-.023,-.012]]),.004,s*.056,0,0,'x');
    bolt(g37,s*.059,-.019,-.005,'x',s,.004);
  }
  box(g37,m.lemon,.114,.006,.101,0,-.082,.029);
  box(g37,m.lemon,.113,.067,.006,0,-.050,-.020);
  plate(g37,m.lemon,shape([[-.057,0],[.057,0],[.055,-.015],[-.055,-.015]]),.0025,0,-.082,.079,'y',.0004);
  const d9=group(deck,'Chute and tipping pocket'),d37=group(deck,'Table and gravel skip');
  for(const [d,top] of [[d9,.139],[d37,.182]]){
    for(const s of [-1,1])for(const z of [-.187,-.065]){
      box(d,m.lip,.012,top-.034,.012,s*.103,(top+.034)/2,z);
      bolt(d,s*.103,top+.004,z,'y',1,.0045);
    }
    box(d,m.white,.225,.009,.147,0,top,-.132);
  }
  for(const s of [-1,1]){
    const st=shape(chamfer(.020,.100,.003),[.012,.025,.038].map(y=>[0,y,.003]));
    plate(d9,m.white,st,.005,s*.083,.120,-.043,'x');bolt(d9,s*.087,.157,-.043,'x',s,.004);
  }
  const chute=group(d9,'Adjustable chute',0,.169,-.066);chute.rotation.x=-.30;
  plate(chute,m.white,shape([[-.087,-.062],[.087,-.062],[.050,.075],[-.050,.075]]),.005,0,0,0,'y');
  for(const s of [-1,1]){
    const edge=box(chute,m.lip,.004,.019,.137,s*.068,.010,0);edge.rotation.y=s*.255;
  }
  const bins={},seats={};
  for(const [v,d,mat,w] of [['g9',d9,m.white,.178],['g37',d37,m.lemon,.233]]){
    const bin=group(d,'Rear tipping bed',0,v==='g9'?.144:.187,-.205);bins[v]=bin;
    box(bin,mat,w,.006,.131,0,.002,.050);
    if(v==='g37')box(bin,mat,w,.048,.005,0,.026,.114);
    else for(const s of [-1,1])box(bin,mat,.035,.038,.004,s*(w/2-.017),.020,.114);
    for(const s of [-1,1]){
      plate(bin,mat,shape([[-.016,.005],[.116,.005],[.116,.051],[.093,.052],[-.016,.030]]),.004,s*(w/2),0,0,'x',.001);
      axle(d,m.satin,.006,.022,s*(w/2+.006),bin.position.y,-.205);
    }
    seats[v]=group(bin,'Stored sample',0,.025,.042);bin.userData.lesson='dump';
  }
  const tail=group(d9,'Tail chute',0,.101,-.253);tail.rotation.x=-.64;
  box(tail,m.white,.172,.005,.120);
  for(const s of [-1,1])box(tail,m.lip,.005,.024,.120,s*.084,.012,0);
  const motor=group(d37,'Slotted arm servo',0,.147,-.175);
  box(motor,m.black,.046,.039,.032);axle(motor,m.satin,.011,.052,0,0,0);
  const armLength=.078,lift=group(motor,'Rigid dump crank'),slot=group(bins.g37,'Guide underneath',0,-.016,.081);
  box(lift,m.red,.009,.010,armLength,0,0,armLength/2);
  const pin=group(lift,'Slot pin',0,0,armLength);axle(pin,m.satin,.004,.026,0,0,0);
  for(const x of [-.013,.013])box(slot,m.gray,.004,.012,.076,x,0,0);
  const camera=group(d9,'Camera module',-.143,.148,.018);
  plate(camera,m.green,shape(chamfer(.025,.043,.003)),.004);box(camera,m.black,.019,.018,.009,0,.004,.006);
  const lens=cyl(camera,m.lens,.007,.008,.011,0,.004,.016);lens.rotation.x=pi/2;
  wire(d9,m.cable,.0024,[[-.143,.164,.014],[-.152,.178,-.002],[-.129,.176,-.022],[-.123,.110,-.015]]);
  const payload=group(root,'Transported sample'),cube=plate(payload,m.cube,shape(chamfer(.030,.030,.0018)),.030,0,0,0,'y',.0007);
  const gravel=group(payload,'Tracked gravel cluster');
  for(let i=0;i<11;i++){const a=i*2.399,r=.0053*Math.sqrt(i);const o=mesh(gravel,new T.DodecahedronGeometry(.009+(i%3)*.0015),m.sand,r*Math.cos(a),.002*(i%3),r*Math.sin(a));o.rotation.set(a,.9*a,.42*a)}
  const receiver=group(root,'Collection tray',0,0,-.41);
  box(receiver,m.gray,.218,.008,.16,0,.004,0);
  for(const s of [-1,1]){box(receiver,m.satin,.004,.026,.16,s*.108,.014,0);box(receiver,m.satin,.216,.026,.004,0,.014,s*.078)}
  const receiverSeat=group(receiver,'Delivered',0,.025,.023), source=group(root,'Sample pad',.024,0,.446);
  box(source,m.gray,.142,.012,.134,0,.006,0);const resting=group(source,'Source contact',0,.028,0);
  let variant='g9',toolSeat=tool9,binSeat=seats.g9;
  function setVariant(v){
    variant=v;const first=v==='g9';g9.visible=d9.visible=cube.visible=fore9.visible=first;
    g37.visible=d37.visible=gravel.visible=fore37.visible=!first;toolSeat=first?tool9:tool37;binSeat=seats[v];
    resting.position.y=first?.028:.023;receiverSeat.position.y=first?.024:.019;
  }
  function pose(r,y,a,pitch,open){
    const off=toolSeat.position;
    const dr=r-off.z*Math.cos(pitch)-off.y*Math.sin(pitch),dy=y-S-off.y*Math.cos(pitch)+off.z*Math.sin(pitch);
    const d=Math.min(L1+L2-.00001,Math.max(Math.abs(L1-L2)+.00001,Math.hypot(dr,dy)));
    const ac=x=>Math.acos(Math.max(-1,Math.min(1,x)));
    const shoulder=Math.atan2(dr,dy)-ac((L1*L1+d*d-L2*L2)/(2*L1*d));
    const elbow=ac((d*d-L1*L1-L2*L2)/(2*L1*L2));
    yaw.rotation.y=a;j1.rotation.x=shoulder;j2.rotation.x=elbow;tip.rotation.x=pitch-shoulder-elbow;grip(open);
  }
  const pa=V(),pb=V(),pc=V(),tmp=V();
  const rotation=(yaw,pitch)=>new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,0,'YXZ'));
  const identity=new T.Quaternion();
  function dock(o){o.getWorldPosition(pa);payload.position.copy(root.worldToLocal(pa))}
  function update(mode,t,cmd,explosion){
    const is9=variant==='g9',bin=bins[variant],binAngle=is9?.88:1.04;
    deck.position.y=.218*explosion;arm.position.y=S+.085*explosion;
    d9.position.x=explosion*.076;d37.position.x=explosion*.076;
    bins.g9.rotation.x=bins.g37.rotation.x=0;payload.quaternion.identity();
    const shown=mode==='grab'||mode==='dump';
    payload.visible=shown&&explosion===0;source.visible=mode==='grab';receiver.visible=mode==='dump';
    const ready=[.224,.022,.100,0,.92];
    if(mode==='grab'){
      const point=hull.worldToLocal(resting.getWorldPosition(tmp)),d=Math.hypot(point.x,point.z-Z),az=Math.atan2(point.x,point.z-Z);
      const liftPitch=is9?0:-.27,releaseR=is9?.218:.274,releaseY=is9?.222:.264,releasePitch=is9?0:.38;
      const gripRotation=rotation(az,is9?0:-.08).invert(),pourRotation=rotation(pi,releasePitch);
      const k=keyed([[0,...ready],[.22,d-(is9?0:.029),point.y+(is9?0:.009),az,is9?0:-.16,1],
        [.32,d,point.y,az,is9?0:-.08,0],[.35,d,point.y,az,is9?0:-.08,0],
        [.49,.218,.226,az,liftPitch,0],[.72,releaseR,releaseY+.010,pi,liftPitch,0],
        [.79,releaseR,releaseY,pi,releasePitch,0],[is9?.85:.90,releaseR,releaseY,pi,releasePitch,1],
        [.96,.201,.234,pi,.02,.95],[1,.188,.225,pi-.18,.02,.95]],t);
      pose(...k);
      if(t<.32)dock(resting);
      else if(t<=.82){dock(toolSeat);payload.quaternion.copy(rotation(k[2],k[3])).multiply(gripRotation)}
      else {
        pa.set(0,releaseY,Z-releaseR);
        if(!is9)pa.add(tmp.set(0,0,.094*smooth(.82,.90,t)).applyQuaternion(pourRotation));
        hull.localToWorld(pa);binSeat.getWorldPosition(pc);
        if(is9){
          chute.localToWorld(pb.set(0,.020,.034));const u=clamp((t-.82)/.17);
          if(u<.34)pa.lerp(pb,(u/.34)**2);else pa.copy(pb).lerp(pc,smooth(.34,1,u));
        }else pa.lerp(pc,clamp((t-.90)/.09)**2);
        payload.position.copy(root.worldToLocal(pa));
        payload.quaternion.copy(pourRotation).multiply(gripRotation).slerp(identity,smooth(is9?.82:.90,.99,t));
      }
    }else{
      pose(...ready);
      if(mode==='bus'&&cmd==='022')j1.rotation.x-=.40*smooth(.10,.82,t);
      if(mode==='bus'&&cmd==='024'){if(is9)grip(1-smooth(.10,.82,t));else tip.rotation.x-=.62*smooth(.10,.82,t)}
      if(mode==='dump'||(mode==='bus'&&cmd==='031')){
        const angle=binAngle*smooth(.06,.43,t)*(1-smooth(.70,1,t));
        bin.rotation.x=-angle;
        if(t<=.41)dock(binSeat);
        else{
          pa.copy(binSeat.position);pa.z=ease(pa.z,-.027,smooth(.41,.50,t));bin.localToWorld(pa);
          hull.localToWorld(pb.set(0,is9?.085:.129,-.298));receiverSeat.getWorldPosition(pc);
          const k=clamp((t-.50)/.21);
          if(k<.48)pa.lerp(pb,smooth(0,.48,k));else pa.copy(pb).lerp(pc,((k-.48)/.52)**1.4);
          payload.position.copy(root.worldToLocal(pa));
        }
      }
    }
    // Intersect a fixed-radius crank circle with the rotating bed's guide line.
    const a=bins.g37.worldToLocal(motor.getWorldPosition(pa)),dy=slot.position.y-a.y;
    pb.set(0,slot.position.y,a.z+Math.sqrt(armLength**2-dy**2));bins.g37.localToWorld(pb);
    lift.quaternion.setFromUnitVectors(V(0,0,1),motor.worldToLocal(pb).normalize());
  }
  return {arm,deck,joints:[j1,j2,tip],boardCamera:camera,payload,source,receiver,receiverSeat,setVariant,update,
    get toolSeat(){return toolSeat},get binSeat(){return binSeat}};
}
