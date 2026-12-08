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

function solids(object){
  const result=[];
  object.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const g=mesh.geometry, pos=g.attributes.position, index=g.index, triangles=[];
    g.computeBoundingBox();
    const v=i=>new T.Vector3().fromBufferAttribute(pos,index?index.getX(i):i);
    for(let i=0;i<(index?.count??pos.count);i+=3)triangles.push(new T.Triangle(v(i),v(i+1),v(i+2)));
    result.push({mesh,triangles,box:g.boundingBox});
  });
  return result;
}

test('sand pickup never drives the cutting lip through the tray or through the receiving bin front',()=>{
  const rig=make();rig.setVariant('g37');base(rig,'grab',0);
  const skin=solids(rig.vehicle.getObjectByName('024 • scoop'));
  const pad=rig.root.getObjectByName('Sample pad').children[0],bin=rig.binSeat.parent;
  const boxes=[pad,...rig.root.getObjectByName('Undisturbed gravel').children.filter(o=>o.geometry?.type==='BoxGeometry'),
    ...bin.children.filter(o=>o.isMesh&&o.geometry.type==='BoxGeometry')];
  const mat=new T.Matrix4(),tri=new T.Triangle(),a=new T.Box3(),b=new T.Box3();
  for(let i=0;i<=400;i++){
    rig.seek(i/400);rig.root.updateMatrixWorld(true);
    for(const fixed of boxes){
      fixed.geometry.computeBoundingBox();b.copy(fixed.geometry.boundingBox).expandByScalar(-.0001);
      for(const s of skin){
        mat.copy(fixed.matrixWorld).invert().multiply(s.mesh.matrixWorld);
        if(!a.copy(s.box).applyMatrix4(mat).intersectsBox(b))continue;
        for(const t of s.triangles){
          tri.a.copy(t.a).applyMatrix4(mat);tri.b.copy(t.b).applyMatrix4(mat);tri.c.copy(t.c).applyMatrix4(mat);
          assert.ok(!b.intersectsTriangle(tri),`bucket crosses ${fixed===pad?'source pad':'skip panel'} at ${i/400}`);
        }
        rig.seek(.28);rig.root.updateMatrixWorld(true);
        const lowest=new T.Box3().setFromObject(rig.vehicle.getObjectByName('024 • scoop'),true).min.y;
        const clearance=lowest-new T.Box3().setFromObject(pad,true).max.y;
        assert.ok(clearance>=0&&clearance<.004,'the blade must skim the bed rather than hovering above it');
      }
    }
  }
});

test('individual gravel grains enter through the mouth and stay outside the solid bucket skin on pickup and pouring',()=>{
  const rig=make();rig.setVariant('g37');base(rig,'grab',0);
  const bucket=rig.vehicle.getObjectByName('024 • scoop'),grains=rig.sample.children[1].children;
  const skin=[...solids(bucket),...solids(rig.binSeat.parent),...solids(rig.root.getObjectByName('Sample pad').children[0])];
  const q=new T.Vector3(),near=new T.Vector3(),inv=new T.Matrix4();
  const points=grains.map(g=>{g.geometry.computeBoundingSphere();return {mesh:g,r:g.geometry.boundingSphere.radius*Math.max(g.scale.x,g.scale.y,g.scale.z),p:new T.Vector3()}});
  for(let i=0;i<=400;i++){
    rig.seek(i/400);rig.root.updateMatrixWorld(true);
    for(const g of points)g.mesh.getWorldPosition(g.p);
    for(const s of skin){
      inv.copy(s.mesh.matrixWorld).invert();
      for(const g of points){
        q.copy(g.p).applyMatrix4(inv);
        if(s.box.distanceToPoint(q)>=g.r)continue;
        for(const t of s.triangles){
          t.closestPointToPoint(q,near);
          assert.ok(near.distanceTo(q)>=g.r-.0002,`sand intersects ${s.mesh.name||s.mesh.geometry.type} at ${i/400}`);
        }
      }
    }
  }
  const ahead=t=>{rig.seek(t);return grains.filter(g=>bucket.worldToLocal(world(g)).z>rig.scoopEdge.position.z).length};
  assert.equal(ahead(.18),grains.length,'start with the lip in front of the grains');
  const entering=ahead(.27);assert.ok(entering>0&&entering<grains.length,'some grains enter before others');
  assert.equal(ahead(.48),0,'carry the gravel behind the cutting edge');
  const leaving=ahead(.875);assert.ok(leaving>0&&leaving<grains.length,'grains leave in succession');
  const snapshot=grains.map(world);rig.seek(1);rig.seek(.875);
  grains.forEach((g,i)=>assert.ok(world(g).distanceTo(snapshot[i])<1e-8,'scrubbing must not change the path'));
  rig.seek(1);const stored=grains.map(world);base(rig,'dump',0);
  grains.forEach((g,i)=>assert.ok(world(g).distanceTo(stored[i])<1e-8,'the next trial starts with the same gravel in the skip'));
  rig.seek(1);rig.root.updateMatrixWorld(true);
  const receiverFloor=new T.Box3().setFromObject(rig.receiverSeat.parent.children[0],true).max.y;
  for(const g of grains)assert.ok(new T.Box3().setFromObject(g,true).min.y>=receiverFloor-.0002,'gravel must settle on the receiver, not inside its plastic base');
});
