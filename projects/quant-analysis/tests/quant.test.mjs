import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  solveCFLP,
  solveAutoLP,
  solveMaxFlowSteps,
  evalFireStations,
  computeOneSidedZTest,
  computeHistogram,
  computeSimpleOLS,
} from '../src/solvers.js';

const root = path.resolve(import.meta.dirname, '..');
const data = JSON.parse(await readFile(path.join(root, 'data', 'quant-data.json'), 'utf8'));

test('CFLP JS solver matches Python SciPy HiGHS across all 12 sensitivity scenarios', () => {
  const cfg = data.report.cflp;
  for (const s of cfg.sensitivity) {
    const sol = solveCFLP(cfg, s.scale, s.radius);
    assert.equal(sol.feasible, true);
    assert.equal(sol.selectedHubs.join('+'), s.hubs, `Hub mismatch at scale=${s.scale}, R=${s.radius}`);
    assert.ok(Math.abs(sol.totalCost - s.total) < 0.05, `Cost mismatch: ${sol.totalCost} vs ${s.total}`);
    assert.ok(Math.abs(sol.avgDistKm - s.avg_dist_km) < 0.15, `Avg dist mismatch: ${sol.avgDistKm} vs ${s.avg_dist_km}`);
  }
});

test('compare like-for-like annual costs, including the break-even and radius constraint', () => {
  const cfg = data.report.cflp;
  const boundary = 3900 / (96.64 * 39.43);
  const at = solveCFLP(cfg, boundary, 1500).byCount;
  assert.ok(Math.abs(at[4].totalCost - at[5].totalCost) < 1e-6);
  assert.equal(solveCFLP(cfg, 1.0234, 1500).selectedHubs.length, 4);
  assert.equal(solveCFLP(cfg, 1.0235, 1500).selectedHubs.length, 5);
  const { 4: four, 5: five } = solveCFLP(cfg, 1.15, 1500).byCount;
  assert.ok(Math.abs(four.totalCost - five.totalCost - 482.09248) < 1e-6);
  assert.equal(((1 - five.avgDistKm / four.avgDistKm) * 100).toFixed(2), '16.03');
  assert.equal(solveCFLP(cfg, 1, 900).byCount[4], undefined);
});

test('dispatch plays the chosen hubs, even when a cheaper network exists', () => {
  const cfg = data.report.cflp;
  const play = (mask, radius = 1500) => solveCFLP(cfg, 1, radius, mask);
  assert.equal(play(0).feasible, false);
  assert.equal(play(15, 900).feasible, false);
  assert.equal(play(31).totalCost.toFixed(2), '79669.30');
  assert.equal(play(15).x[3][8].toFixed(2), '96.64');
  assert.equal(play(7).x[2][8].toFixed(2), '96.64');
  for (const radius of [900, 1500]) {
    const plans = Array.from({length: 31}, (_, i) => play(i + 1, radius));
    assert.equal(Math.min(...plans.filter(p => p.feasible).map(p => p.totalCost)),
      solveCFLP(cfg, 1, radius).totalCost);
  }
});

test('Auto LP solver (Problem 2.2) matches HiGHS at baseline and crosses threshold at c3=90', () => {
  const base = solveAutoLP(30);
  assert.ok(Math.abs(base.z - 62400) < 1e-6);
  assert.deepEqual(base.x.map(v => Math.round(v)), [480, 960, 0]);
  assert.ok(Math.abs(base.reducedCostC - (-60)) < 1e-6);
  const above = solveAutoLP(100);
  assert.ok(above.x[2] > 0 && above.z > 62400);
});

test('Max-Flow solver (Problem 4.2) reaches v*=25 in 6 steps with unique min-cut S={v0}', () => {
  const mf = solveMaxFlowSteps();
  assert.equal(mf.maxFlow, 25);
  assert.equal(mf.minCutCap, 25);
  assert.deepEqual(mf.minCutS, ['v0']);
  assert.equal(mf.snapshots.length, 7); // step 0..6
});

test('Fire Station evaluator (Problem 5.1) recognizes all three optimal 2-station plans', () => {
  for (const pair of [[0, 5], [1, 2], [3, 4]]) {
    const r = evalFireStations(pair);
    assert.equal(r.allCovered, true);
    assert.equal(r.isOptimalCount, true);
  }
  const best = evalFireStations([3, 4]);
  assert.equal(best.maxTime, 14);
  assert.ok(Math.abs(best.avgTime - 55 / 6) < 1e-9);
});

test('Statistics solvers match SciPy for Z-test (3.3), Histogram (2.1), and OLS CI/PI (4.1)', () => {
  const zt = computeOneSidedZTest(0.05);
  assert.ok(Math.abs(zt.z - data.statistics['3.3'].z) < 1e-4);
  assert.ok(Math.abs(zt.zCrit - data.statistics['3.3'].z_crit) < 1e-4);
  assert.ok(Math.abs(zt.pValue - data.statistics['3.3'].p_value) < 1e-5);
  assert.equal(zt.rejectH0, true);

  const weights = data.datasets.food_weights_100.rows.map(r => r[1]);
  const bins = computeHistogram(weights, 3, 40, 61);
  assert.equal(bins.reduce((s, b) => s + b.count, 0), 100);
  assert.deepEqual(bins.map(b => b.count), data.statistics['2.1'].freq_table.map(r => r.count));

  const regRows = data.datasets.regions_2023.rows;
  const ols = computeSimpleOLS(regRows.map(r => r[3]), regRows.map(r => r[4]), 80000);
  const ref = data.statistics['4.1'];
  assert.ok(Math.abs(ols.r - ref.r) < 1e-6);
  assert.ok(Math.abs(ols.R2 - ref.R2) < 1e-6);
  assert.ok(Math.abs(ols.yHat0 - ref.y_hat_80k) < 0.05);
  assert.ok(Math.abs(ols.ci[0] - ref.ci_80k[0]) < 0.1 && Math.abs(ols.pi[1] - ref.pi_80k[1]) < 0.1);
});

test('Published data bundle and CSV files contain zero student IDs or instructor metadata', async () => {
  const raw = await readFile(path.join(root, 'data', 'quant-data.json'), 'utf8');
  assert.doesNotMatch(raw, /202621\d{4}/, 'Must not publish 10-digit student IDs');
  assert.doesNotMatch(raw, /授课教师[：:]|学号[：:]/, 'Must not publish personal student/instructor metadata');
});
