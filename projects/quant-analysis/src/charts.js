/**
 * Pure zero-dependency SVG chart & interactive diagram renderers.
 * Crisp typography, tabular numerals, and GenWorld + Tsinghua purple visual system.
 */
import { normPDF, PROBLEM_42_ARCS, FIRE_TIME_MATRIX } from './solvers.js';

const C = {
  purple: '#660874',
  green:  '#235c45',
  teal:   '#1b7a61',
  navy:   '#1e4976',
  amber:  '#b45309',
  red:    '#b42318',
  ink:    '#1c2d29',
  muted:  '#5c6d65',
  line:   '#d8dcd0',
  soft:   '#efeee6',
};

const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

// ---------------------------------------------------------------------------
// 1. Interactive Report CFLP Geographic Network Map (5 Hubs x 10 Provinces)
// ---------------------------------------------------------------------------
export function renderCFLPMapSVG(regionsRows, cflpCfg, sol) {
  const W = 560, H = 370;
  const lonMin = 104.5, lonMax = 124.2, latMin = 20.8, latMax = 43.2;
  const px = lon => 46 + ((lon - lonMin) / (lonMax - lonMin)) * (W - 76);
  const py = lat => H - 38 - ((lat - latMin) / (latMax - latMin)) * (H - 68);

  const hubToReg = { 北京: '北京', 上海: '上海', 广州: '广东', 武汉: '湖北', 重庆: '重庆' };
  const byName = Object.fromEntries(regionsRows.map(r => [r[0], { name: r[0], tier: r[1], demand: r[6], lon: r[7], lat: r[8] }]));

  const maxFlow = Math.max(...regionsRows.map(r => r[6]), 1);
  let grid = '';
  for (let lon = 106; lon <= 122; lon += 4) {
    const x = px(lon).toFixed(1);
    grid += `<line x1="${x}" y1="24" x2="${x}" y2="${H - 36}" stroke="${C.line}" stroke-dasharray="3 4" />`;
    grid += `<text x="${x}" y="${H - 18}" text-anchor="middle" fill="${C.muted}" font-size="10">${lon}°E</text>`;
  }
  for (let lat = 24; lat <= 40; lat += 4) {
    const y = py(lat).toFixed(1);
    grid += `<line x1="44" y1="${y}" x2="${W - 24}" y2="${y}" stroke="${C.line}" stroke-dasharray="3 4" />`;
    grid += `<text x="38" y="${+y + 3}" text-anchor="end" fill="${C.muted}" font-size="10">${lat}°N</text>`;
  }

  let flows = '';
  if (sol.feasible) {
    for (let i = 0; i < cflpCfg.hubs.length; i++) {
      if (!sol.y[i]) continue;
      const hReg = byName[hubToReg[cflpCfg.hubs[i]]];
      const hx = px(hReg.lon), hy = py(hReg.lat);
      for (let j = 0; j < cflpCfg.regions.length; j++) {
        const vol = sol.x[i][j];
        if (vol < 0.05) continue;
        const tReg = byName[cflpCfg.regions[j]];
        if (tReg.name === hReg.name) continue;
        const tx = px(tReg.lon), ty = py(tReg.lat);
        const mx = (hx + tx) / 2, my = (hy + ty) / 2 - 12;
        const sw = (1.3 + 3.2 * (vol / maxFlow)).toFixed(2);
        const isChongqing = cflpCfg.hubs[i] === '重庆';
        const col = isChongqing ? C.purple : C.teal;
        flows += `<path d="M${hx.toFixed(1)},${hy.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-opacity="0.78" marker-end="url(#cflp-arrow)" />`;
        flows += `<rect x="${(mx - 17).toFixed(1)}" y="${(my - 8).toFixed(1)}" width="34" height="15" rx="3" fill="#fcfcf8" fill-opacity="0.92" />`;
        flows += `<text x="${mx.toFixed(1)}" y="${(my + 3).toFixed(1)}" text-anchor="middle" fill="${col}" font-size="9.5" font-weight="700">${vol.toFixed(0)}</text>`;
      }
    }
  }

  const selSet = new Set(sol.feasible ? sol.selectedHubs.map(h => hubToReg[h]) : []);
  const candSet = new Set(cflpCfg.hubs.map(h => hubToReg[h]));
  const labelShift = { 北京: [-10, -14], 天津: [20, 14], 上海: [22, -10], 江苏: [-16, -12], 浙江: [22, 12], 广东: [0, 19], 福建: [20, 6], 湖北: [-18, -13], 重庆: [-12, 18], 内蒙古: [0, -13] };

  let nodes = '';
  for (const r of Object.values(byName)) {
    const x = px(r.lon), y = py(r.lat);
    const [dx, dy] = labelShift[r.name] || [0, -12];
    if (selSet.has(r.name)) {
      const hubName = Object.keys(hubToReg).find(k => hubToReg[k] === r.name);
      const isNew5 = hubName === '重庆';
      const fill = isNew5 ? C.purple : C.red;
      nodes += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="10.5" fill="${fill}" fill-opacity="0.16" />`;
      nodes += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6.5" fill="${fill}" stroke="#fcfcf8" stroke-width="1.8" />`;
      nodes += `<text x="${(x + dx).toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="middle" fill="${fill}" font-size="11.5" font-weight="700">${esc(hubName)}${isNew5 ? '★' : ''}</text>`;
    } else if (candSet.has(r.name)) {
      nodes += `<rect x="${(x - 5.5).toFixed(1)}" y="${(y - 5.5).toFixed(1)}" width="11" height="11" rx="2" fill="#e2e6dc" stroke="${C.muted}" stroke-width="1.4" />`;
      nodes += `<text x="${(x + dx).toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="middle" fill="${C.muted}" font-size="11" font-weight="600">${esc(r.name)}(备选)</text>`;
    } else {
      nodes += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="${C.navy}" stroke="#fcfcf8" stroke-width="1.4" />`;
      nodes += `<text x="${(x + dx).toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="middle" fill="${C.ink}" font-size="10.5" font-weight="600">${esc(r.name)}</text>`;
    }
  }

  return `<svg viewBox="0 0 ${W} ${H}" class="lab-svg" role="img" aria-label="10 省市区域智能物流枢纽最优选址与干线流向图">
    <defs>
      <marker id="cflp-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
        <path d="M0,1.5 L9,5 L0,8.5 z" fill="${C.teal}" />
      </marker>
    </defs>
    <rect x="0" y="0" width="${W}" height="${H}" fill="#fcfcf8" rx="6" />
    ${grid}${flows}${nodes}
    <g transform="translate(54, 16)" font-size="10" fill="${C.muted}">
      <circle cx="0" cy="0" r="4.5" fill="${C.red}" /><text x="9" y="3.5">入选枢纽</text>
      <rect x="86" y="-4" width="8.5" height="8.5" rx="1.5" fill="#e2e6dc" stroke="${C.muted}" /><text x="99" y="3.5">暂缓备选枢纽</text>
      <circle cx="184" cy="0" r="4" fill="${C.navy}" /><text x="193" y="3.5">需求省市（线标：万吨/年）</text>
    </g>
  </svg>`;
}

// ---------------------------------------------------------------------------
// 2. Optimization Lab O1: 2D Feasible Region & Movable Iso-Profit Line
// ---------------------------------------------------------------------------
export function render2DLPSVG(mode, zSlider) {
  const W = 520, H = 310;
  const pad = { l: 48, r: 22, t: 22, b: 38 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  if (mode === 'p12') {
    // 4x1 + 2x2 <= 120, 3x1 + 3x2 <= 110, max 25x1 + 20x2 (z in 200..900, z*=850)
    const xMax = 38, yMax = 44;
    const sx = x => pad.l + (x / xMax) * pw;
    const sy = y => pad.t + ph - (y / yMax) * ph;
    const poly = [[0, 0], [30, 0], [70 / 3, 40 / 3], [0, 110 / 3]].map(([x, y]) => `${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(' ');
    const zLineX1 = Math.max(0, (zSlider - 20 * yMax) / 25), zLineY1 = zSlider / 20;
    const zLineX2 = zSlider / 25, zLineY2 = 0;

    let ticks = '';
    for (let x = 0; x <= 35; x += 5) ticks += `<line x1="${sx(x)}" y1="${pad.t}" x2="${sx(x)}" y2="${sy(0)}" stroke="${C.line}" stroke-dasharray="3 4"/><text x="${sx(x)}" y="${H - 16}" text-anchor="middle" font-size="10" fill="${C.muted}">${x}</text>`;
    for (let y = 0; y <= 40; y += 10) ticks += `<line x1="${pad.l}" y1="${sy(y)}" x2="${W - pad.r}" y2="${sy(y)}" stroke="${C.line}" stroke-dasharray="3 4"/><text x="${pad.l - 8}" y="${sy(y) + 3}" text-anchor="end" font-size="10" fill="${C.muted}">${y}</text>`;

    return `<svg viewBox="0 0 ${W} ${H}" class="lab-svg" role="img" aria-label="题 1.2 可行域与可拖动等利润线">
      <rect width="${W}" height="${H}" fill="#fcfcf8" rx="6"/>
      ${ticks}
      <polygon points="${poly}" fill="${C.green}" fill-opacity="0.13" stroke="${C.green}" stroke-width="1.2"/>
      <line x1="${sx((120 - 2 * yMax) / 4)}" y1="${sy(yMax)}" x2="${sx(30)}" y2="${sy(0)}" stroke="${C.navy}" stroke-width="1.8"/>
      <line x1="${sx(0)}" y1="${sy(110 / 3)}" x2="${sx(110 / 3)}" y2="${sy(0)}" stroke="${C.teal}" stroke-width="1.8"/>
      <line x1="${sx(zLineX1)}" y1="${sy(Math.min(zLineY1, yMax))}" x2="${sx(Math.min(zLineX2, xMax))}" y2="${sy(zLineY2)}" stroke="${C.purple}" stroke-width="2.2" stroke-dasharray="6 4"/>
      <circle cx="${sx(70 / 3)}" cy="${sy(40 / 3)}" r="5.5" fill="${C.red}" stroke="#fff" stroke-width="1.5"/>
      <rect x="${sx(24) - 4.5}" y="${sy(12) - 4.5}" width="9" height="9" fill="${C.purple}" stroke="#fff" stroke-width="1.4"/>
      <text x="${sx(70 / 3) + 8}" y="${sy(40 / 3) - 6}" font-size="10.5" font-weight="700" fill="${C.red}">LP (23.33, 13.33) z*=850</text>
      <text x="${sx(24) + 8}" y="${sy(12) + 12}" font-size="10" font-weight="700" fill="${C.purple}">IP (24, 12) z=840</text>
      <text x="${W / 2}" y="${H - 3}" text-anchor="middle" font-size="10.5" fill="${C.ink}">甲产品 x₁（件）</text>
      <text x="14" y="${H / 2}" text-anchor="middle" font-size="10.5" fill="${C.ink}" transform="rotate(-90 14 ${H / 2})">乙产品 x₂（件）</text>
    </svg>`;
  }

  // p21c: x1 + x2 <= 4, 2x1 + 3x2 <= 12 (redundant), 3x1 + 7x2 <= 18, max 3x1 + 5x2 (z*=15)
  const xMax = 5.5, yMax = 4.2;
  const sx = x => pad.l + (x / xMax) * pw;
  const sy = y => pad.t + ph - (y / yMax) * ph;
  const poly = [[0, 0], [4, 0], [2.5, 1.5], [0, 18 / 7]].map(([x, y]) => `${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(' ');
  let ticks = '';
  for (let x = 0; x <= 5; x += 1) ticks += `<line x1="${sx(x)}" y1="${pad.t}" x2="${sx(x)}" y2="${sy(0)}" stroke="${C.line}" stroke-dasharray="3 4"/><text x="${sx(x)}" y="${H - 16}" text-anchor="middle" font-size="10" fill="${C.muted}">${x}</text>`;
  for (let y = 0; y <= 4; y += 1) ticks += `<line x1="${pad.l}" y1="${sy(y)}" x2="${W - pad.r}" y2="${sy(y)}" stroke="${C.line}" stroke-dasharray="3 4"/><text x="${pad.l - 8}" y="${sy(y) + 3}" text-anchor="end" font-size="10" fill="${C.muted}">${y}</text>`;

  return `<svg viewBox="0 0 ${W} ${H}" class="lab-svg" role="img" aria-label="题 2.1(c) 可行域、冗余约束与等目标线">
    <rect width="${W}" height="${H}" fill="#fcfcf8" rx="6"/>
    ${ticks}
    <polygon points="${poly}" fill="${C.navy}" fill-opacity="0.13" stroke="${C.navy}" stroke-width="1.2"/>
    <line x1="${sx(0)}" y1="${sy(4)}" x2="${sx(4)}" y2="${sy(0)}" stroke="${C.navy}" stroke-width="1.8"/>
    <line x1="${sx(0)}" y1="${sy(4)}" x2="${sx(5.5)}" y2="${sy((12 - 11) / 3)}" stroke="${C.muted}" stroke-width="1.5" stroke-dasharray="4 4"/>
    <line x1="${sx(0)}" y1="${sy(18 / 7)}" x2="${sx(5.5)}" y2="${sy((18 - 16.5) / 7)}" stroke="${C.teal}" stroke-width="1.8"/>
    <line x1="${sx(0)}" y1="${sy(zSlider / 5)}" x2="${sx(Math.min(zSlider / 3, xMax))}" y2="${sy(Math.max(0, (zSlider - 3 * xMax) / 5))}" stroke="${C.purple}" stroke-width="2.2" stroke-dasharray="6 4"/>
    <circle cx="${sx(2.5)}" cy="${sy(1.5)}" r="5.5" fill="${C.red}" stroke="#fff" stroke-width="1.5"/>
    <text x="${sx(2.5) + 8}" y="${sy(1.5) - 6}" font-size="10.5" font-weight="700" fill="${C.red}">最优顶点 B(2.5, 1.5) z*=15</text>
    <text x="${sx(3.4)}" y="${sy(1.95)}" font-size="9.5" fill="${C.muted}">2x₁+3x₂=12（冗余）</text>
    <text x="${W / 2}" y="${H - 3}" text-anchor="middle" font-size="10.5" fill="${C.ink}">x₁</text>
    <text x="14" y="${H / 2}" text-anchor="middle" font-size="10.5" fill="${C.ink}" transform="rotate(-90 14 ${H / 2})">x₂</text>
  </svg>`;
}

// ---------------------------------------------------------------------------
// 3. Optimization Lab O3: Problem 4.2 Max Flow Stepper & Unique Min-Cut SVG
// ---------------------------------------------------------------------------
export function renderMaxFlowSVG(snapshot, isFinal) {
  const W = 560, H = 310;
  const pos = {
    v0: [48, 160], v1: [162, 62], v2: [142, 250], v3: [215, 152],
    v4: [370, 62], v5: [262, 272], v6: [406, 232], v7: [512, 118],
  };
  const activeKeys = new Set((snapshot.path || []).map(p => p.key));
  let arcsSvg = '';
  for (const a of PROBLEM_42_ARCS) {
    const key = `${a.u}->${a.v}`;
    const f = snapshot.flows[key];
    const [x1, y1] = pos[a.u], [x2, y2] = pos[a.v];
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len;
    const sx = x1 + ux * 16, sy = y1 + uy * 16;
    const ex = x2 - ux * 18, ey = y2 - uy * 18;
    const isActive = activeKeys.has(key);
    const isSat = f === a.cap;
    const isCutArc = isFinal && a.u === 'v0';
    const col = isActive ? C.purple : (isCutArc ? C.red : (isSat ? C.navy : '#7d8e86'));
    const sw = isActive ? 3.2 : (isCutArc ? 2.6 : (isSat ? 2.0 : 1.3));
    arcsSvg += `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${col}" stroke-width="${sw}" marker-end="url(#mf-${isActive ? 'p' : (isCutArc ? 'r' : 'g')})"/>`;
    const mx = (sx + ex) / 2 - uy * 10, my = (sy + ey) / 2 + ux * 10;
    arcsSvg += `<rect x="${(mx - 17).toFixed(1)}" y="${(my - 7).toFixed(1)}" width="34" height="14" rx="3" fill="#fcfcf8" fill-opacity="0.92"/>`;
    arcsSvg += `<text x="${mx.toFixed(1)}" y="${(my + 3).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="${isActive || isSat ? '700' : '500'}" fill="${col}">${a.cap}(${f})</text>`;
  }

  let cutSvg = '';
  if (isFinal) {
    cutSvg = `<path d="M98,28 Q114,158 96,286" fill="none" stroke="${C.red}" stroke-width="2.2" stroke-dasharray="6 4"/>
      <text x="108" y="34" font-size="10.5" font-weight="700" fill="${C.red}">唯一最小割 S={v₀}，容量=25</text>`;
  }

  let nodesSvg = '';
  for (const [id, [x, y]] of Object.entries(pos)) {
    const fill = id === 'v0' ? C.red : (id === 'v7' ? C.purple : C.navy);
    const lbl = id === 'v0' ? 's' : (id === 'v7' ? 't' : id);
    nodesSvg += `<circle cx="${x}" cy="${y}" r="14" fill="${fill}" stroke="#fcfcf8" stroke-width="2"/>`;
    nodesSvg += `<text x="${x}" y="${y + 4}" text-anchor="middle" fill="#fff" font-size="11" font-weight="700">${lbl}</text>`;
  }

  return `<svg viewBox="0 0 ${W} ${H}" class="lab-svg" role="img" aria-label="题 4.2 网络最大流增广步骤图">
    <defs>
      <marker id="mf-g" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,1.5 L9,5 L0,8.5 z" fill="#7d8e86"/></marker>
      <marker id="mf-p" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0,1.5 L9,5 L0,8.5 z" fill="${C.purple}"/></marker>
      <marker id="mf-r" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0,1.5 L9,5 L0,8.5 z" fill="${C.red}"/></marker>
    </defs>
    <rect width="${W}" height="${H}" fill="#fcfcf8" rx="6"/>
    ${arcsSvg}${cutSvg}${nodesSvg}
  </svg>`;
}

// ---------------------------------------------------------------------------
// 4. Statistics Lab S1: Dynamic Histogram + Normal Overlay (Problem 2.1)
// ---------------------------------------------------------------------------
export function renderHistogramSVG(bins, binWidth, mean = 50.67, sd = 4.6058) {
  const W = 520, H = 290;
  const pad = { l: 42, r: 20, t: 24, b: 36 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
  const xMin = bins[0].lo, xMax = bins.at(-1).hi;
  const yMax = Math.max(...bins.map(b => b.count), 10) * 1.18;
  const sx = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
  const sy = y => pad.t + ph - (y / yMax) * ph;

  let grid = '';
  const step = Math.max(5, Math.ceil(yMax / 5 / 5) * 5);
  for (let y = 0; y <= yMax; y += step) {
    grid += `<line x1="${pad.l}" y1="${sy(y)}" x2="${W - pad.r}" y2="${sy(y)}" stroke="${C.line}" stroke-dasharray="3 4"/>`;
    grid += `<text x="${pad.l - 7}" y="${sy(y) + 3}" text-anchor="end" font-size="10" fill="${C.muted}">${y}</text>`;
  }

  let bars = '';
  for (const b of bins) {
    const x1 = sx(b.lo) + 1.5, x2 = sx(b.hi) - 1.5;
    const y = sy(b.count), h = sy(0) - y;
    bars += `<rect x="${x1.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(2, x2 - x1).toFixed(1)}" height="${h.toFixed(1)}" fill="${C.navy}" fill-opacity="0.78" rx="2"/>`;
    bars += `<text x="${((x1 + x2) / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${C.ink}">${b.count}</text>`;
    bars += `<text x="${sx(b.lo).toFixed(1)}" y="${H - 16}" text-anchor="middle" font-size="9.5" fill="${C.muted}">${b.lo}</text>`;
  }
  bars += `<text x="${sx(xMax).toFixed(1)}" y="${H - 16}" text-anchor="middle" font-size="9.5" fill="${C.muted}">${xMax}</text>`;

  // Normal curve scaled by n * binWidth
  const pts = [];
  for (let i = 0; i <= 80; i++) {
    const x = xMin + (i / 80) * (xMax - xMin);
    const y = normPDF(x, mean, sd) * 100 * binWidth;
    pts.push(`${sx(x).toFixed(1)},${sy(y).toFixed(1)}`);
  }

  return `<svg viewBox="0 0 ${W} ${H}" class="lab-svg" role="img" aria-label="题 2.1 动态组距频数直方图与正态拟合曲线">
    <rect width="${W}" height="${H}" fill="#fcfcf8" rx="6"/>
    ${grid}${bars}
    <polyline points="${pts.join(' ')}" fill="none" stroke="${C.red}" stroke-width="2.2"/>
    <line x1="${sx(50)}" y1="${pad.t}" x2="${sx(50)}" y2="${sy(0)}" stroke="${C.teal}" stroke-width="1.5" stroke-dasharray="4 3"/>
    <line x1="${sx(mean)}" y1="${pad.t}" x2="${sx(mean)}" y2="${sy(0)}" stroke="${C.purple}" stroke-width="1.6" stroke-dasharray="6 3"/>
    <text x="${sx(50) - 4}" y="${pad.t + 11}" text-anchor="end" font-size="9.5" fill="${C.teal}" font-weight="600">标称 50g</text>
    <text x="${sx(mean) + 4}" y="${pad.t + 11}" font-size="9.5" fill="${C.purple}" font-weight="600">均值 50.67g</text>
    <text x="${W / 2}" y="${H - 2}" text-anchor="middle" font-size="10" fill="${C.ink}">食品重量（g，当前组距 d = ${binWidth} g）</text>
  </svg>`;
}

// ---------------------------------------------------------------------------
// 5. Statistics Lab S2: Interactive One-Sided Z-Test Curve (Problem 3.3)
// ---------------------------------------------------------------------------
export function renderZTestSVG(zt, alpha) {
  const W = 520, H = 270;
  const pad = { l: 38, r: 18, t: 24, b: 36 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
  const zMin = -3.4, zMax = 3.8, yMax = 0.44;
  const sx = z => pad.l + ((z - zMin) / (zMax - zMin)) * pw;
  const sy = y => pad.t + ph - (y / yMax) * ph;

  const curvePts = [];
  const rejPts = [`${sx(Math.min(zt.zCrit, zMax)).toFixed(1)},${sy(0).toFixed(1)}`];
  for (let i = 0; i <= 120; i++) {
    const z = zMin + (i / 120) * (zMax - zMin);
    const y = normPDF(z, 0, 1);
    curvePts.push(`${sx(z).toFixed(1)},${sy(y).toFixed(1)}`);
    if (z >= zt.zCrit) rejPts.push(`${sx(z).toFixed(1)},${sy(y).toFixed(1)}`);
  }
  rejPts.push(`${sx(zMax).toFixed(1)},${sy(0).toFixed(1)}`);

  let ticks = '';
  for (let z = -3; z <= 3; z += 1) {
    ticks += `<line x1="${sx(z)}" y1="${sy(0)}" x2="${sx(z)}" y2="${sy(0) + 5}" stroke="${C.muted}"/>`;
    ticks += `<text x="${sx(z)}" y="${H - 16}" text-anchor="middle" font-size="10" fill="${C.muted}">${z}</text>`;
  }

  return `<svg viewBox="0 0 ${W} ${H}" class="lab-svg" role="img" aria-label="题 3.3 右侧 Z 检验分布与拒绝域">
    <rect width="${W}" height="${H}" fill="#fcfcf8" rx="6"/>
    <line x1="${pad.l}" y1="${sy(0)}" x2="${W - pad.r}" y2="${sy(0)}" stroke="${C.muted}"/>
    ${ticks}
    <polygon points="${rejPts.join(' ')}" fill="${C.red}" fill-opacity="0.28"/>
    <polyline points="${curvePts.join(' ')}" fill="none" stroke="${C.navy}" stroke-width="2"/>
    <line x1="${sx(zt.zCrit)}" y1="${pad.t + 6}" x2="${sx(zt.zCrit)}" y2="${sy(0)}" stroke="${C.red}" stroke-width="1.6" stroke-dasharray="5 3"/>
    <line x1="${sx(zt.z)}" y1="${pad.t + 6}" x2="${sx(zt.z)}" y2="${sy(0)}" stroke="${C.purple}" stroke-width="2.3"/>
    <text x="${sx(zt.zCrit) - 5}" y="${pad.t + 16}" text-anchor="end" font-size="10" font-weight="700" fill="${C.red}">临界值 Z=${zt.zCrit.toFixed(3)} (α=${alpha.toFixed(3)})</text>
    <text x="${Math.min(sx(zt.z) + 5, W - 125)}" y="${pad.t + 34}" font-size="10" font-weight="700" fill="${C.purple}">观测 Z=${zt.z.toFixed(3)}</text>
    <text x="${W / 2}" y="${H - 2}" text-anchor="middle" font-size="10" fill="${C.ink}">标准正态检验统计量 Z（单侧 p = ${zt.pValue.toFixed(4)}）</text>
  </svg>`;
}

// ---------------------------------------------------------------------------
// 6. Statistics Lab S3: Live OLS Scatter + CI & PI Prediction Band (Prob 4.1)
// ---------------------------------------------------------------------------
export function renderOLSRegSVG(regionsRows, ols) {
  const W = 540, H = 315;
  const pad = { l: 50, r: 22, t: 22, b: 38 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
  const xMin = 6, xMax = 22.5, yMin = 0, yMax = 10.5; // 万元
  const sx = xw => pad.l + ((xw - xMin) / (xMax - xMin)) * pw;
  const sy = yw => pad.t + ph - ((yw - yMin) / (yMax - yMin)) * ph;

  const tCrit = 2.306004135204166;
  const ciUp = [], ciLo = [], piUp = [], piLo = [];
  for (let i = 0; i <= 50; i++) {
    const x = (xMin + (i / 50) * (xMax - xMin)) * 10000;
    const yh = ols.intercept + ols.slope * x;
    const h = 1 / ols.n + ((x - ols.xBar) ** 2) / ols.Sxx;
    const dc = tCrit * ols.se * Math.sqrt(h);
    const dp = tCrit * ols.se * Math.sqrt(1 + h);
    ciUp.push(`${sx(x / 10000).toFixed(1)},${sy(Math.min(yMax, (yh + dc) / 10000)).toFixed(1)}`);
    ciLo.unshift(`${sx(x / 10000).toFixed(1)},${sy(Math.max(yMin, (yh - dc) / 10000)).toFixed(1)}`);
    piUp.push(`${sx(x / 10000).toFixed(1)},${sy(Math.min(yMax, (yh + dp) / 10000)).toFixed(1)}`);
    piLo.unshift(`${sx(x / 10000).toFixed(1)},${sy(Math.max(yMin, (yh - dp) / 10000)).toFixed(1)}`);
  }

  let grid = '';
  for (let x = 6; x <= 22; x += 2) {
    grid += `<line x1="${sx(x)}" y1="${pad.t}" x2="${sx(x)}" y2="${sy(0)}" stroke="${C.line}" stroke-dasharray="3 4"/>`;
    grid += `<text x="${sx(x)}" y="${H - 16}" text-anchor="middle" font-size="9.5" fill="${C.muted}">${x}</text>`;
  }
  for (let y = 0; y <= 10; y += 2) {
    grid += `<line x1="${pad.l}" y1="${sy(y)}" x2="${W - pad.r}" y2="${sy(y)}" stroke="${C.line}" stroke-dasharray="3 4"/>`;
    grid += `<text x="${pad.l - 7}" y="${sy(y) + 3}" text-anchor="end" font-size="9.5" fill="${C.muted}">${y}</text>`;
  }

  const labelOffsets = {
    北京: [0, 14], 上海: [-6, -9], 浙江: [0, -9], 江苏: [0, 14],
    福建: [0, 14], 天津: [0, -9], 广东: [0, -9], 内蒙古: [24, 3],
    湖北: [10, 15], 重庆: [-14, -9],
  };
  let pts = '';
  for (const r of regionsRows) {
    const x = sx(r[3] / 10000), y = sy(r[4] / 10000);
    pts += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.3" fill="${C.navy}" stroke="#fff" stroke-width="1.2"/>`;
    const [dx, dy] = labelOffsets[r[0]] || [0, -8];
    pts += `<text x="${(x + dx).toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="middle" font-size="9.5" fill="${C.ink}">${esc(r[0])}</text>`;
  }

  const x0w = ols.x0 / 10000, y0w = ols.yHat0 / 10000;
  const lineStart = `${sx(xMin).toFixed(1)},${sy((ols.intercept + ols.slope * xMin * 10000) / 10000).toFixed(1)}`;
  const lineEnd = `${sx(xMax).toFixed(1)},${sy((ols.intercept + ols.slope * xMax * 10000) / 10000).toFixed(1)}`;

  return `<svg viewBox="0 0 ${W} ${H}" class="lab-svg" role="img" aria-label="题 4.1 10 地区人均 GDP 与人均可支配收入交互回归预测图">
    <rect width="${W}" height="${H}" fill="#fcfcf8" rx="6"/>
    ${grid}
    <polygon points="${piUp.join(' ')} ${piLo.join(' ')}" fill="${C.navy}" fill-opacity="0.10"/>
    <polygon points="${ciUp.join(' ')} ${ciLo.join(' ')}" fill="${C.purple}" fill-opacity="0.18"/>
    <line x1="${lineStart.split(',')[0]}" y1="${lineStart.split(',')[1]}" x2="${lineEnd.split(',')[0]}" y2="${lineEnd.split(',')[1]}" stroke="${C.purple}" stroke-width="2"/>
    ${pts}
    <line x1="${sx(x0w)}" y1="${sy(Math.max(yMin, ols.pi[0] / 10000))}" x2="${sx(x0w)}" y2="${sy(Math.min(yMax, ols.pi[1] / 10000))}" stroke="${C.red}" stroke-width="1.6" stroke-dasharray="3 2"/>
    <line x1="${sx(x0w)}" y1="${sy(Math.max(yMin, ols.ci[0] / 10000))}" x2="${sx(x0w)}" y2="${sy(Math.min(yMax, ols.ci[1] / 10000))}" stroke="${C.red}" stroke-width="3.6"/>
    <circle cx="${sx(x0w)}" cy="${sy(y0w)}" r="5.5" fill="${C.red}" stroke="#fff" stroke-width="1.5"/>
    <text x="${W / 2}" y="${H - 2}" text-anchor="middle" font-size="10" fill="${C.ink}">人均 GDP（万元）</text>
    <text x="14" y="${H / 2}" text-anchor="middle" font-size="10" fill="${C.ink}" transform="rotate(-90 14 ${H / 2})">人均可支配收入（万元）</text>
  </svg>`;
}

// ---------------------------------------------------------------------------
// 7. Statistics Lab S4: Supermarket Two-Way Interaction Plot (Problem 5.2)
// ---------------------------------------------------------------------------
export function renderSupermarketSVG(cellMeans, activeLocIdx) {
  const W = 520, H = 285;
  const pad = { l: 46, r: 22, t: 24, b: 38 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
  const comps = ['0 个竞争者', '1 个竞争者', '2 个竞争者', '3 个以上'];
  const locs = [
    { name: '市内居民小区', col: C.purple },
    { name: '写字楼', col: C.navy },
    { name: '郊区', col: C.teal },
  ];
  const sx = j => pad.l + (j / 3) * pw;
  const sy = v => pad.t + ph - ((v - 15) / (58 - 15)) * ph;

  let grid = '';
  for (let v = 20; v <= 55; v += 5) {
    grid += `<line x1="${pad.l}" y1="${sy(v)}" x2="${W - pad.r}" y2="${sy(v)}" stroke="${C.line}" stroke-dasharray="3 4"/>`;
    grid += `<text x="${pad.l - 7}" y="${sy(v) + 3}" text-anchor="end" font-size="9.5" fill="${C.muted}">${v}</text>`;
  }
  comps.forEach((lbl, j) => {
    grid += `<text x="${sx(j)}" y="${H - 14}" text-anchor="middle" font-size="10" fill="${C.ink}">${lbl}</text>`;
  });

  let lines = '';
  locs.forEach((loc, i) => {
    const dim = activeLocIdx !== -1 && activeLocIdx !== i;
    const op = dim ? 0.22 : 1;
    const sw = activeLocIdx === i ? 3.2 : 2.3;
    const pts = cellMeans[i].map((v, j) => `${sx(j).toFixed(1)},${sy(v).toFixed(1)}`).join(' ');
    lines += `<polyline points="${pts}" fill="none" stroke="${loc.col}" stroke-width="${sw}" stroke-opacity="${op}"/>`;
    cellMeans[i].forEach((v, j) => {
      const x = sx(j), y = sy(v);
      lines += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${activeLocIdx === i ? 5.2 : 4.2}" fill="${loc.col}" fill-opacity="${op}" stroke="#fff" stroke-width="1.2"/>`;
      if (!dim) {
        const dy = (i === 1 && (j === 0 || j === 2)) || (i === 0 && j === 3) ? 14 : -8;
        lines += `<text x="${x.toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${loc.col}">${v.toFixed(1)}</text>`;
      }
    });
  });

  return `<svg viewBox="0 0 ${W} ${H}" class="lab-svg" role="img" aria-label="题 5.2 超市位置与竞争者数量交互效应折线图">
    <rect width="${W}" height="${H}" fill="#fcfcf8" rx="6"/>
    ${grid}${lines}
    <text x="14" y="${H / 2}" text-anchor="middle" font-size="10" fill="${C.ink}" transform="rotate(-90 14 ${H / 2})">月均销售额（万元）</text>
  </svg>`;
}
