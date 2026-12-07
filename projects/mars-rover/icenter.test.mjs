import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildICenterRover} from './icenter-rover.js';

const make=()=>buildICenterRover(T,{blanket:new T.Texture(),cells:new T.Texture()});
const world=o=>o.getWorldPosition(new T.Vector3());
const base=(rig,mode,t)=>{rig.setMode(mode);rig.seek(t);rig.root.updateMatrixWorld(true)};
function tyreGaps(rig,w) {
  const pos=w.tyre.geometry.attributes.position,p=new T.Vector3(),m=w.tyre.matrixWorld;
  let low=Infinity;
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(m);
    low=Math.min(low,p.y-rig.heightAt(p.x,p.z));
  }
  return low;
}

test('all six tyres contact the bench and keep their bearings through a unilateral traverse and reassembly',()=>{
  const rig=make();assert.ok(rig.wheels,'wheel carrier and tyre must share a mounted axle');
  for(const variant of ['g9','g37']){
    rig.setVariant(variant);base(rig,'chassis',0);
    const peaks=[0,0,0,0,0,0];
    for(let k=0;k<=40;k++){
      rig.seek(k/40);rig.root.updateMatrixWorld(true);
      rig.wheels.forEach((w,i)=>{
        const gap=tyreGaps(rig,w);
        assert.ok(gap>=-.001 && gap<.0022,`${variant}/${w.key} gap=${gap} at ${k}`);
        assert.ok(world(w.pin).distanceTo(world(w.seat))<1e-6,`detached ${w.key}`);
        peaks[i]=Math.max(peaks[i],world(w.seat).y);
      });
    }
    assert.equal(peaks.filter(h=>h>.13).length,3,'only the three wheels on the ramp side should climb');
    rig.setExplode(1);rig.setExplode(0);rig.root.updateMatrixWorld(true);
    for(const w of rig.wheels)assert.ok(Math.abs(tyreGaps(rig,w))<.0022);
  }
});

test('the bypass stops before the tall obstacle, clears it with the whole vehicle, then rejoins its lane',()=>{
  const rig=make();assert.equal(typeof rig.seek,'function');
  base(rig,'avoid',0);const start=rig.vehicle.position.clone(),o=rig.obstacle;
  assert.ok(o?.visible);rig.seek(.16);const stop=rig.vehicle.position.clone();rig.seek(.22);
  assert.ok(stop.distanceTo(rig.vehicle.position)<.001,'vehicle halted while checking the obstacle');
  let maxX=0; const box=new T.Box3(),solid=new T.Box3().setFromObject(o);
  for(let k=0;k<=80;k++){
    rig.seek(k/80);rig.root.updateMatrixWorld(true);maxX=Math.max(maxX,Math.abs(rig.vehicle.position.x-start.x));
    box.setFromObject(rig.vehicle,true);
    assert.ok(!solid.intersectsBox(box),`obstacle body overlap at ${k}`);
  }
  assert.ok(maxX>.47);assert.ok(Math.abs(rig.vehicle.position.x-start.x)<.001);
  assert.ok(rig.vehicle.position.z-start.z>1.5);
  let angles=rig.wheels.map(w=>w.turn.rotation.y);
  for(let i=0;i<=420;i++){
    rig.seek(i/420);
    rig.wheels.forEach((w,j)=>{const a=w.turn.rotation.y;assert.ok(Math.abs(a)<.46 && Math.abs(a-angles[j])<.09,`fork travel at ${i}: ${a}`);angles[j]=a});
  }
  rig.setObstacle(false);rig.seek(.53);assert.equal(rig.vehicle.position.x,0);assert.equal(rig.obstacle.visible,false);
});

test('gravel clears the scoop without teleporting and the dump crank stays engaged at fixed length',()=>{
  const rig=make();rig.setVariant('g37');base(rig,'grab',.82);
  const pebble=rig.sample.children[1].children.at(-1),before=world(pebble);
  rig.seek(.820001);assert.ok(world(pebble).distanceTo(before)<.0001,'loose payload flipped at release');
  base(rig,'dump',0);
  const crank=rig.vehicle.getObjectByName('Rigid dump crank'),pin=rig.vehicle.getObjectByName('Slot pin'),slot=rig.vehicle.getObjectByName('Guide underneath');
  assert.ok(crank && pin && slot);
  const length=world(crank).distanceTo(world(pin)),zs=[];
  for(let i=0;i<=40;i++){
    rig.seek(i/40);const v=slot.worldToLocal(world(pin));zs.push(v.z);
    assert.ok(Math.abs(world(crank).distanceTo(world(pin))-length)<.00001);
    assert.ok(Math.abs(v.x)<.0001&&Math.abs(v.y)<.0001&&Math.abs(v.z)<.041,'pin stays between the slot rails');
  }
  assert.ok(Math.max(...zs)-Math.min(...zs)>.02,'pin travels along the slot');
});

test('the same sample travels from the source into each tool, into its bin, and down into the receiver',()=>{
  const rig=make();assert.equal(typeof rig.seek,'function');
  for(const v of ['g9','g37']){
    rig.setVariant(v);base(rig,'grab',0);const sample=rig.sample,source=world(sample);
    rig.seek(.08);assert.ok(world(sample).distanceTo(source)<1e-6);
    rig.seek(.48);assert.equal(rig.sample,sample);assert.ok(world(sample).distanceTo(world(rig.toolSeat))<.001);
    assert.ok(world(sample).y>source.y+.10,'object lifts with tool, not by visibility swap');
    rig.seek(1);assert.ok(world(sample).distanceTo(world(rig.binSeat))<.002);
    base(rig,'dump',0);assert.ok(world(sample).distanceTo(world(rig.binSeat))<.002);
    rig.seek(1);assert.ok(world(sample).distanceTo(world(rig.receiverSeat))<.002);
    assert.ok(world(sample).y<source.y+.02);
  }
});
