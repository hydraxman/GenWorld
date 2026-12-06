import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
test('wheel envelope sees the leading edge and the outer tread, not just the axle footprint', () => {
  const body = page.match(/  function wheelSupport\([\s\S]+?\n  }/);
  assert.ok(body, 'contact sampler missing');
  const support = vm.runInNewContext(`(${body[0].trim()})`);
  assert.equal(support(0, 0, 0, 0.25, 0.1, () => 1), 1.25);
  const ledge = (x,z) => x > .06 && z > .1 ? .12 : 0;
  const y = support(0, 0, 0, .25, .1, ledge);
  assert.ok(y > .315 && y <= .37, `expected wheel to start climbing: ${y}`);
});
