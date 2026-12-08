import {hardware} from './knowledge/hardware.js';
import {fixtures,drivePose,heightAt,clamp,smooth} from './knowledge/course.js?trials=3';
import {runningGear} from './knowledge/running-gear.js';
import {platform} from './knowledge/platform.js';
import {sampler} from './knowledge/sampler.js?trials=3';

export async function loadPlatformMaterials(T,maxAnisotropy=4){
  const loader=new T.TextureLoader();
  const [blanket,hub,hubNormal]=await Promise.all(['blanket-normal.jpg','school-hub.png','school-hub-normal.png'].map(f=>loader.loadAsync(new URL(`./materials/${f}`,import.meta.url).href)));
  hub.colorSpace=T.SRGBColorSpace;
  blanket.wrapS=blanket.wrapT=T.RepeatWrapping;blanket.anisotropy=Math.min(8,maxAnisotropy);
  return {blanket,hub,hubNormal};
}

const stages={
  overview:[0],grab:[0,.22,.35,.72,.82,.99],chassis:[0,.18,.39,.57,.79],
  avoid:[0,.15,.25,.48,.77],dump:[0,.12,.41,.72],bus:[0,.12,.82],
};
const durations={overview:1,grab:8.8,chassis:10,avoid:14,dump:5.4,bus:2.4};
const scoopStops=[0,.18,.35,.51,.82,.995];
export function buildICenterRover(T,maps){
  const h=hardware(T,maps),root=h.group(null,'Course workbench'),vehicle=h.group(root,'Teaching rover');
  const hull=h.group(vehicle,'Differentially supported hull'),terrain=fixtures(h,root);
  const drive=runningGear(h,vehicle,hull),body=platform(h,hull),arm=sampler(h,hull,root);
  const stagesView={
    overview:{pos:[.94,.72,1.12],target:[0,.194,.075]},
    grab:{pos:[.95,.79,1.00],target:[0,.207,.12]},dump:{pos:[.88,.68,-.91],target:[0,.19,-.12]},
    chassis:{pos:[1.06,.53,.88],target:[0,.169,.035]},avoid:{pos:[2.56,2.52,.38],target:[-.16,.045,0]},
    bus:{pos:[.69,.67,.67],target:[0,.20,.02]},
  };
  let mode='overview',variant='g9',frac=0,e=0,cmd=null,block=true;
  const state={};
  function apply(){
    const pose=drivePose(mode,frac,block),moving=mode==='chassis'||mode==='avoid';
    vehicle.position.set(pose.x,0,pose.z);vehicle.rotation.y=pose.yaw;
    terrain.ramp.visible=mode==='chassis';terrain.tall.visible=mode==='avoid'&&block;
    terrain.approach.visible=mode==='avoid';terrain.bypassLine.visible=block;
    terrain.beam.visible=terrain.tall.visible&&pose.range!==null;
    if(terrain.beam.visible){
      terrain.beam.position.set(pose.x+.29*Math.sin(pose.yaw),.154,pose.z+.29*Math.cos(pose.yaw));
      terrain.beam.rotation.y=pose.yaw;terrain.beam.scale.z=pose.range;
    }
    body.tray.position.y=.025+.112*e;
    body.board.position.y=.011+.095*e;
    const gear=drive.solve(mode,pose,pose.travel, e,mode==='bus'?cmd:null,smooth(.10,.82,frac));
    arm.update(mode,frac,cmd,e);
    const stops=variant==='g37'&&mode==='grab'?scoopStops:stages[mode];
    const phase=stops.filter(p=>frac>=p).length-1;
    const wheel=drive.wheels[mode==='chassis'?(phase<2?3:phase===2?4:5):0];
    const byId={'001':drive.wheels[0].spin,'011':drive.wheels[0].turn,'022':arm.arm,'024':arm.toolSeat,'031':arm.binSeat};
    const anchor=mode==='grab'?(frac<.82?(variant==='g37'&&frac<.35?arm.edge:arm.toolSeat):variant==='g37'?arm.firstGrain:arm.payload):mode==='dump'?(frac<.42?arm.binSeat:arm.payload):
      mode==='chassis'?wheel.seat:mode==='avoid'&&block&&frac<.29?terrain.tall:mode==='avoid'?drive.wheels[3].turn:
      mode==='bus'?byId[cmd]||body.board:drive.wheels[4].seat;
    Object.assign(state,{mode,variant,phase,stops,progress:frac,explode:e,block,anchor,cmd,moving,...gear,range:pose.range??null,offset:pose.x,travel:pose.travel});
    return state;
  }
  function setMode(id,device=null){
    if(!Object.hasOwn(stages,id))throw Error(`Unknown course lesson: ${id}`);
    mode=id;cmd=device;frac=0;e=0;return apply();
  }
  function seek(t){frac=clamp(t);return apply()}
  function setVariant(v){if(v!=='g9'&&v!=='g37')throw Error('Unknown course vehicle');variant=v;arm.setVariant(v);body.setId(v);frac=0;e=0;return apply()}
  function setExplode(n){e=clamp(n);return apply()}
  function setObstacle(on){block=!!on;return seek(0)}
  setVariant(variant);
  return {root,vehicle,state,setMode,seek,setVariant,setExplode,setObstacle,cut(on){body.cut(on);arm.cut(on)},update:dt=>seek(frac+dt/durations[mode]),cameraViews:stagesView,
    wheels:drive.wheels,joints:arm.joints,scoopEdge:arm.edge,get sample(){return arm.payload},get toolSeat(){return arm.toolSeat},get binSeat(){return arm.binSeat},
    get obstacle(){return terrain.tall},rampMesh:terrain.slab,receiverSeat:arm.receiverSeat,heightAt:(x,z)=>heightAt(mode,x,z),stages};
}
