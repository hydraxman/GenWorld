import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { existsSync } from 'node:fs';

test('each suspension fork stays on its settled hub, but wheels detach in the exploded view', async () => {
  assert.ok(existsSync(new URL('./zhurong.js', import.meta.url)), 'missing articulated Zhurong reconstruction');
  const { buildZhurongRig } = await import('./zhurong.js');
  const rig = buildZhurongRig(T, { cells: new T.Texture(), cellNormal: new T.Texture(), blanket: new T.Texture() });
  assert.equal(rig.wheelUnits.length, 6);
  rig.root.updateMatrixWorld(true);
  const wheelBounds = new T.Box3();
  for (const [i,w] of rig.wheelUnits.entries()) {
    wheelBounds.setFromObject(w.spinPivot);
    assert.ok(Math.abs(wheelBounds.max.y-w.steerPivot.position.y-w.radius)<.006, 'contact envelope fits the tread');
    w.steerPivot.position.y += .03 * i;
    w.steerPivot.rotation.y = .38;
  }
  rig.updateSpecial(.1, 1, true);
  rig.afterContact();
  const dist = w => w.axleSocket.getWorldPosition(new T.Vector3()).distanceTo(w.axlePin.getWorldPosition(new T.Vector3()));
  assert.ok(rig.wheelUnits.every(w => dist(w)<.0001), 'links follow elevation, steering and active chassis lift');
  rig.applyExplode(1); rig.afterContact();
  assert.ok(rig.wheelUnits.every(w => dist(w)>.24), 'separation shows wheel-to-fork interfaces');
  rig.applyExplode(0); rig.afterContact();
  assert.ok(rig.wheelUnits.every(w => dist(w)<.0001), 'reassembly reseats all axles');
});

test('raising a middle hub displaces its shared middle/rear bogie, not the other side', async () => {
  const { buildZhurongRig } = await import('./zhurong.js');
  const rig=buildZhurongRig(T,{cells:new T.Texture(),cellNormal:new T.Texture(),blanket:new T.Texture()});
  const [left,right]=[-1,1].map(s=>rig.model.getObjectByName(`Rear bogie ${s}`));
  assert.ok(left && right, 'missing shared bogies');
  const orig=[left.position.y,right.position.y];
  rig.wheelUnits.find(w=>w.side===1 && w.row==='M').steerPivot.position.y+=.10;
  rig.afterContact();
  assert.equal(left.position.y,orig[0]);
  assert.ok(Math.abs(right.position.y-orig[1]-.05)<.0001);
});
