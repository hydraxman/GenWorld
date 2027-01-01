/**
 * Zero-dependency exact numerical solvers for the Quantitative Analysis Lab.
 * All algorithms mirror the verified SciPy / HiGHS Python solutions to < 1e-3 precision.
 */

// ---------------------------------------------------------------------------
// 1. Exact Minimum-Cost Flow (Successive Shortest Path / SPFA) for CFLP
// ---------------------------------------------------------------------------
function solveTransportMinCost(supply, demand, costMat, allowedMat) {
  const m = supply.length;
  const n = demand.length;
  const totalDemand = demand.reduce((a, b) => a + b, 0);
  const totalSupply = supply.reduce((a, b) => a + b, 0);
  if (totalSupply + 1e-7 < totalDemand) return null;

  // Graph nodes: 0 = S, 1..m = hubs, m+1..m+n = regions, m+n+1 = T
  const N = m + n + 2;
  const S = 0;
  const T = N - 1;
  const adj = Array.from({ length: N }, () => []);

  function addEdge(u, v, cap, cost, meta = null) {
    const fwd = { to: v, rev: adj[v].length, cap, flow: 0, cost, meta };
    const bwd = { to: u, rev: adj[u].length, cap: 0, flow: 0, cost: -cost, meta: null };
    adj[u].push(fwd);
    adj[v].push(bwd);
  }

  for (let i = 0; i < m; i++) {
    if (supply[i] > 1e-9) addEdge(S, 1 + i, supply[i], 0);
  }
  const flowEdges = [];
  for (let i = 0; i < m; i++) {
    if (supply[i] <= 1e-9) continue;
    for (let j = 0; j < n; j++) {
      if (allowedMat[i][j]) {
        const idx = adj[1 + i].length;
        addEdge(1 + i, 1 + m + j, Math.min(supply[i], demand[j]), costMat[i][j], { i, j });
        flowEdges.push({ i, j, edge: adj[1 + i][idx] });
      }
    }
  }
  for (let j = 0; j < n; j++) {
    addEdge(1 + m + j, T, demand[j], 0);
  }

  let pushed = 0;
  let totalCost = 0;
  const EPS = 1e-9;

  while (pushed + 1e-6 < totalDemand) {
    const dist = new Float64Array(N).fill(Infinity);
    const parentV = new Int32Array(N).fill(-1);
    const parentE = new Int32Array(N).fill(-1);
    const inQ = new Uint8Array(N);
    const queue = [S];
    dist[S] = 0;
    inQ[S] = 1;

    for (let head = 0; head < queue.length; head++) {
      const u = queue[head];
      inQ[u] = 0;
      const edges = adj[u];
      for (let ei = 0; ei < edges.length; ei++) {
        const e = edges[ei];
        if (e.cap - e.flow > EPS && dist[u] + e.cost < dist[e.to] - 1e-9) {
          dist[e.to] = dist[u] + e.cost;
          parentV[e.to] = u;
          parentE[e.to] = ei;
          if (!inQ[e.to]) {
            inQ[e.to] = 1;
            queue.push(e.to);
          }
        }
      }
    }
    if (parentV[T] === -1) return null; // Infeasible under radius/capacity constraints

    let delta = totalDemand - pushed;
    for (let v = T; v !== S; v = parentV[v]) {
      const e = adj[parentV[v]][parentE[v]];
      delta = Math.min(delta, e.cap - e.flow);
    }
    for (let v = T; v !== S; v = parentV[v]) {
      const u = parentV[v];
      const e = adj[u][parentE[v]];
      e.flow += delta;
      adj[v][e.rev].flow -= delta;
    }
    pushed += delta;
    totalCost += delta * dist[T];
  }

  const x = Array.from({ length: m }, () => new Array(n).fill(0));
  for (const { i, j, edge } of flowEdges) {
    x[i][j] = edge.flow;
  }
  return { varCost: totalCost, x };
}

/**
 * Exact solver for the 5-hub Capacitated Facility Location Problem (MILP).
 * Enumerates all 2^5 - 1 = 31 hub combinations and solves exact continuous transport for each.
 */
export function solveCFLP({ hubs, F_hub, U_hub, proc_cost, demand_base, dist_mat, freightRate = 0.045 }, demandScale = 1.0, maxRadius = 1500, selectedMask = null) {
  const m = hubs.length;
  const n = demand_base.length;
  const D = demand_base.map(d => d * demandScale);
  const costMat = Array.from({ length: m }, (_, i) =>
    Array.from({ length: n }, (_, j) => Math.round((proc_cost[i] + freightRate * dist_mat[i][j]) * 100) / 100)
  );
  const allowedMat = Array.from({ length: m }, (_, i) =>
    Array.from({ length: n }, (_, j) => dist_mat[i][j] <= maxRadius + 1e-9)
  );

  let best = null;
  const byCount = {};
  const totalDemand = D.reduce((a, b) => a + b, 0);

  for (let mask = 1; mask < (1 << m); mask++) {
    if (selectedMask !== null && mask !== selectedMask) continue;
    const y = Array.from({ length: m }, (_, i) => (mask >> i) & 1);
    const supply = y.map((open, i) => (open ? U_hub[i] : 0));
    const fixedCost = y.reduce((acc, open, i) => acc + open * F_hub[i], 0);
    const count = y.reduce((sum, open) => sum + open, 0);
    if (byCount[count] && fixedCost >= byCount[count].totalCost) continue;
    const sub = solveTransportMinCost(supply, D, costMat, allowedMat);
    if (!sub) continue;
    const totalCost = fixedCost + sub.varCost;
    if (!byCount[count] || totalCost < byCount[count].totalCost - 1e-6) {
      let weightedDist = 0;
      const loads = new Array(m).fill(0);
      for (let i = 0; i < m; i++) {
        for (let j = 0; j < n; j++) {
          loads[i] += sub.x[i][j];
          weightedDist += sub.x[i][j] * dist_mat[i][j];
        }
      }
      byCount[count] = {
        feasible: true,
        y,
        selectedHubs: hubs.filter((_, i) => y[i] === 1),
        fixedCost,
        varCost: sub.varCost,
        totalCost,
        x: sub.x,
        loads,
        utilization: loads.map((ld, i) => (U_hub[i] > 0 ? ld / U_hub[i] : 0)),
        avgDistKm: totalDemand > 0 ? weightedDist / totalDemand : 0,
        totalDemand,
      };
      if (!best || totalCost < best.totalCost - 1e-6) best = byCount[count];
    }
  }

  if (!best) return { feasible: false, totalDemand };
  return { ...best, byCount };
}

// ---------------------------------------------------------------------------
// 2. Exact 3-Variable LP Solver for Problem 2.2 (Southeast Auto Parts A, B, C)
// ---------------------------------------------------------------------------
export function solveAutoLP(c3 = 30, cap1 = 2400, cap2 = 2400) {
  // max 50 x1 + 40 x2 + c3 x3  s.t. x1 + 2 x2 + 3 x3 <= cap1, 3 x1 + x2 + 4 x3 <= cap2, x >= 0
  // Enumerate all feasible basic solutions (C(5,2) = 10 bases) for exact optimality & shadow prices.
  const c = [50, 40, c3];
  const A = [
    [1, 2, 3, 1, 0],
    [3, 1, 4, 0, 1],
  ];
  const b = [cap1, cap2];
  let best = { z: -Infinity, x: [0, 0, 0], basis: [3, 4], y: [0, 0] };

  for (let i = 0; i < 5; i++) {
    for (let j = i + 1; j < 5; j++) {
      const a00 = A[0][i], a01 = A[0][j];
      const a10 = A[1][i], a11 = A[1][j];
      const det = a00 * a11 - a01 * a10;
      if (Math.abs(det) < 1e-12) continue;
      const v0 = (b[0] * a11 - a01 * b[1]) / det;
      const v1 = (a00 * b[1] - b[0] * a10) / det;
      if (v0 < -1e-9 || v1 < -1e-9) continue;
      const full = [0, 0, 0, 0, 0];
      full[i] = Math.max(0, v0);
      full[j] = Math.max(0, v1);
      const z = c[0] * full[0] + c[1] * full[1] + c[2] * full[2];
      if (z > best.z + 1e-9) {
        // Compute dual y = c_B B^-1
        const cb0 = i < 3 ? c[i] : 0;
        const cb1 = j < 3 ? c[j] : 0;
        const y0 = (cb0 * a11 - cb1 * a10) / det;
        const y1 = (-cb0 * a01 + cb1 * a00) / det;
        best = { z, x: full.slice(0, 3), slack: full.slice(3), basis: [i, j], y: [y0, y1] };
      }
    }
  }
  const reducedCostC = c3 - (3 * best.y[0] + 4 * best.y[1]);
  return { ...best, reducedCostC, breakEvenC3: 90 };
}

// ---------------------------------------------------------------------------
// 3. Edmonds-Karp Step-by-Step Max Flow & Min Cut for Problem 4.2
// ---------------------------------------------------------------------------
export const PROBLEM_42_ARCS = [
  { u: 'v0', v: 'v1', cap: 10, init: 3 },
  { u: 'v0', v: 'v3', cap: 7, init: 4 },
  { u: 'v0', v: 'v2', cap: 8, init: 3 },
  { u: 'v1', v: 'v4', cap: 5, init: 2 },
  { u: 'v1', v: 'v3', cap: 6, init: 1 },
  { u: 'v2', v: 'v3', cap: 5, init: 0 },
  { u: 'v2', v: 'v5', cap: 4, init: 3 },
  { u: 'v3', v: 'v4', cap: 6, init: 4 },
  { u: 'v3', v: 'v7', cap: 5, init: 1 },
  { u: 'v3', v: 'v6', cap: 7, init: 0 },
  { u: 'v3', v: 'v5', cap: 4, init: 0 },
  { u: 'v4', v: 'v7', cap: 6, init: 3 },
  { u: 'v4', v: 'v6', cap: 7, init: 3 },
  { u: 'v5', v: 'v7', cap: 6, init: 2 },
  { u: 'v5', v: 'v6', cap: 4, init: 1 },
  { u: 'v6', v: 'v7', cap: 13, init: 4 },
];

export function solveMaxFlowSteps(arcs = PROBLEM_42_ARCS) {
  const flow = Object.fromEntries(arcs.map(a => [`${a.u}->${a.v}`, a.init]));
  const initTotal = arcs.filter(a => a.u === 'v0').reduce((s, a) => s + a.init, 0);
  const snapshots = [{ step: 0, label: '初始可行流 f⁽⁰⁾', delta: 0, total: initTotal, path: [], flows: { ...flow } }];

  let step = 0;
  while (true) {
    const q = ['v0'];
    const parent = { v0: null };
    while (q.length && !('v7' in parent)) {
      const u = q.shift();
      for (const a of arcs) {
        const key = `${a.u}->${a.v}`;
        if (a.u === u && !(a.v in parent) && a.cap - flow[key] > 0) {
          parent[a.v] = { prev: u, dir: '+', key, res: a.cap - flow[key] };
          q.push(a.v);
        }
        if (a.v === u && !(a.u in parent) && flow[key] > 0) {
          parent[a.u] = { prev: u, dir: '-', key, res: flow[key] };
          q.push(a.u);
        }
      }
    }
    if (!('v7' in parent)) break;
    let delta = Infinity;
    const path = [];
    for (let cur = 'v7'; parent[cur]; cur = parent[cur].prev) {
      delta = Math.min(delta, parent[cur].res);
      path.push({ from: parent[cur].prev, to: cur, dir: parent[cur].dir, key: parent[cur].key });
    }
    path.reverse();
    for (const seg of path) {
      flow[seg.key] += seg.dir === '+' ? delta : -delta;
    }
    step += 1;
    const total = arcs.filter(a => a.u === 'v0').reduce((s, a) => s + flow[`${a.u}->${a.v}`], 0);
    snapshots.push({
      step,
      label: `第 ${step} 步增广（+${delta}）`,
      delta,
      total,
      path,
      flows: { ...flow },
    });
  }

  // Reachable set S in final residual graph
  const S = new Set(['v0']);
  const q = ['v0'];
  while (q.length) {
    const u = q.shift();
    for (const a of arcs) {
      const key = `${a.u}->${a.v}`;
      if (a.u === u && !S.has(a.v) && a.cap - flow[key] > 0) { S.add(a.v); q.push(a.v); }
      if (a.v === u && !S.has(a.u) && flow[key] > 0) { S.add(a.u); q.push(a.u); }
    }
  }
  const minCutArcs = arcs.filter(a => S.has(a.u) && !S.has(a.v));
  const minCutCap = minCutArcs.reduce((s, a) => s + a.cap, 0);
  return { maxFlow: snapshots.at(-1).total, minCutS: [...S], minCutCap, minCutArcs, snapshots };
}

// ---------------------------------------------------------------------------
// 4. Fire Station Set Covering Evaluator (Problem 5.1)
// ---------------------------------------------------------------------------
export const FIRE_TIME_MATRIX = [
  [0, 15, 16, 18, 14, 21],
  [15, 0, 17, 13, 20, 18],
  [16, 17, 0, 16, 14, 15],
  [18, 13, 16, 0, 18, 14],
  [14, 20, 14, 18, 0, 22],
  [21, 18, 15, 14, 22, 0],
];

export function evalFireStations(selectedIndices) {
  const chosen = [...new Set(selectedIndices)].filter(i => i >= 0 && i < 6).sort((a, b) => a - b);
  const responseTimes = Array.from({ length: 6 }, (_, i) =>
    chosen.length ? Math.min(...chosen.map(j => FIRE_TIME_MATRIX[i][j])) : Infinity
  );
  const covered = responseTimes.map(t => t <= 15);
  const allCovered = covered.every(Boolean);
  const maxTime = chosen.length ? Math.max(...responseTimes) : Infinity;
  const avgTime = chosen.length ? responseTimes.reduce((a, b) => a + b, 0) / 6 : Infinity;
  return { chosen, count: chosen.length, responseTimes, covered, allCovered, maxTime, avgTime, isOptimalCount: allCovered && chosen.length === 2 };
}

// ---------------------------------------------------------------------------
// 5. Statistical Distributions & Exact Inference Helpers
// ---------------------------------------------------------------------------
function erf(x) {
  // Abramowitz & Stegun 7.1.26 (max error 1.5e-7)
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-ax * ax);
  return sign * y;
}

export function normCDF(z) {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

export function normPDF(x, mean = 0, sd = 1) {
  const z = (x - mean) / sd;
  return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
}

export function normPPF(p) {
  // Acklam's rational approximation (relative error < 1.15e-9)
  if (p <= 0 || p >= 1) throw new RangeError('p must be in (0, 1)');
  const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
  const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
  const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
  const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
  const pLow = 0.02425, pHigh = 1 - pLow;
  let q, r;
  if (p < pLow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p <= pHigh) {
    q = p - 0.5;
    r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  q = Math.sqrt(-2 * Math.log(1 - p));
  return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
}

export function computeOneSidedZTest(alpha = 0.05, xbar = 6.35, mu0 = 6.0, sigma = 1.19, n = 100) {
  const se = sigma / Math.sqrt(n);
  const z = (xbar - mu0) / se;
  const zCrit = normPPF(1 - alpha);
  const pValue = 1 - normCDF(z);
  return { z, zCrit, pValue, se, rejectH0: z >= zCrit };
}

export function computeHistogram(values, binWidth = 3, minEdge = 40, maxVal = 61) {
  const edges = [];
  for (let e = minEdge; e < maxVal; e += binWidth) edges.push(e);
  edges.push(edges.at(-1) + binWidth);
  const bins = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const lo = edges[i], hi = edges[i + 1];
    const isLast = i === edges.length - 2;
    const count = values.filter(v => (isLast ? v >= lo && v <= hi : v >= lo && v < hi)).length;
    bins.push({ lo, hi, mid: (lo + hi) / 2, isLast, count, relFreq: count / values.length });
  }
  let cum = 0;
  for (const b of bins) {
    cum += b.count;
    b.cumCount = cum;
    b.cumFreq = cum / values.length;
  }
  return bins;
}

/**
 * Exact Simple OLS + 95% CI & PI at arbitrary x0 (Problem 4.1, df = n - 2 = 8 -> t_0.025(8) = 2.306004135)
 */
export function computeSimpleOLS(xs, ys, x0 = 80000, tCrit = 2.306004135204166) {
  const n = xs.length;
  const xBar = xs.reduce((a, b) => a + b, 0) / n;
  const yBar = ys.reduce((a, b) => a + b, 0) / n;
  let Sxx = 0, Syy = 0, Sxy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - xBar, dy = ys[i] - yBar;
    Sxx += dx * dx;
    Syy += dy * dy;
    Sxy += dx * dy;
  }
  const slope = Sxy / Sxx;
  const intercept = yBar - slope * xBar;
  const r = Sxy / Math.sqrt(Sxx * Syy);
  const R2 = r * r;
  let SSE = 0;
  for (let i = 0; i < n; i++) {
    const e = ys[i] - (intercept + slope * xs[i]);
    SSE += e * e;
  }
  const SSR = Syy - SSE;
  const MSE = SSE / (n - 2);
  const se = Math.sqrt(MSE);
  const F = SSR / MSE;

  const yHat0 = intercept + slope * x0;
  const h0 = 1 / n + ((x0 - xBar) ** 2) / Sxx;
  const ciHalf = tCrit * se * Math.sqrt(h0);
  const piHalf = tCrit * se * Math.sqrt(1 + h0);
  return {
    n, xBar, yBar, Sxx, intercept, slope, r, R2, SST: Syy, SSR, SSE, se, F,
    x0, yHat0,
    ci: [yHat0 - ciHalf, yHat0 + ciHalf],
    pi: [yHat0 - piHalf, yHat0 + piHalf],
  };
}
