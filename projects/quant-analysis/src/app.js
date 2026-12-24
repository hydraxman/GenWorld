import {
  solveCFLP,
  solveAutoLP,
  solveMaxFlowSteps,
  evalFireStations,
  computeOneSidedZTest,
  computeHistogram,
  computeSimpleOLS,
} from './solvers.js';
import {
  OPTIMIZATION_PROBLEMS,
  STATISTICS_PROBLEMS,
  CODE_MODULES,
} from './content.js';
import {
  renderCFLPMapSVG,
  render2DLPSVG,
  renderMaxFlowSVG,
  renderHistogramSVG,
  renderZTestSVG,
  renderOLSRegSVG,
  renderSupermarketSVG,
} from './charts.js';
import {
  CONCEPT_NODES,
  CONCEPT_EDGES,
  renderConceptGraphSVG,
  renderBridgeStatInferenceSVG,
  renderBridgeDualitySVG,
  renderBridgeReportFlowSVG,
  renderProbStat11SVG,
  renderProbStat12SVG,
  renderProbStat32SVG,
} from './diagrams.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

const INLINE_SVG_MAP = {
  'stat-1-1': renderProbStat11SVG,
  'stat-1-2': renderProbStat12SVG,
  'stat-3-2': renderProbStat32SVG,
};

let DATA = null;

// ---------------------------------------------------------------------------
// 1. Master 12-Node Interactive Concept Graph + 3 Core Concept Bridges
// ---------------------------------------------------------------------------
function setupConceptGraph() {
  const byId = Object.fromEntries(CONCEPT_NODES.map(n => [n.id, n]));
  let activeId = 'bridge';

  function render() {
    $('#concept-graph-wrap').innerHTML = renderConceptGraphSVG(activeId);
    $$('[data-cg-focus]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cgFocus === activeId)));

    const cur = byId[activeId];
    const ups = CONCEPT_EDGES.filter(e => e.to === activeId).map(e => `${byId[e.from].title}（${e.label}）`);
    const dns = CONCEPT_EDGES.filter(e => e.from === activeId).map(e => `${byId[e.to].title}（${e.label}）`);

    $('#concept-inspector').innerHTML = `
      <div class="ci-col">
        <span class="ci-tag ci-up">上游前提</span>
        <div class="ci-val">${ups.length ? esc(ups.join(' · ')) : '课程起点概念'}</div>
      </div>
      <div class="ci-col ci-main">
        <span class="ci-tag ci-cur">${esc(cur.ref)}</span>
        <div class="ci-val"><strong>${esc(cur.title)}</strong>：<code>${esc(cur.formula)}</code></div>
      </div>
      <div class="ci-col">
        <span class="ci-tag ci-dn">下游延展</span>
        <div class="ci-val">${dns.length ? esc(dns.join(' · ')) : '最终工程决策落点'} · <a href="${cur.target}">跳转对应实验 ↗</a></div>
      </div>
    `;

    $$('[data-cg-node]', $('#concept-graph-wrap')).forEach(g => {
      const activate = () => { activeId = g.dataset.cgNode; render(); };
      g.addEventListener('click', activate);
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); } });
    });
  }

  $$('[data-cg-focus]').forEach(b => b.addEventListener('click', () => { activeId = b.dataset.cgFocus; render(); }));
  render();

  $('#bridge-stat-svg').innerHTML = renderBridgeStatInferenceSVG();
  $('#bridge-dual-svg').innerHTML = renderBridgeDualitySVG();
  $('#bridge-report-svg').innerHTML = renderBridgeReportFlowSVG();
}

// ---------------------------------------------------------------------------
// 2. Interactive CFLP Report Sandbox
// ---------------------------------------------------------------------------
function setupCFLPSandbox() {
  const cfg = DATA.report.cflp;
  const regionsRows = DATA.datasets.regions_2023.rows;
  const scaleEl = $('#cflp-scale');
  const radiusEl = $('#cflp-radius');

  function update() {
    const scale = parseFloat(scaleEl.value);
    const radius = parseFloat(radiusEl.value);
    const sol = solveCFLP(cfg, scale, radius);
    const pct = Number((scale * 100).toFixed(2));
    $('#cflp-scale-val').textContent = `${pct}%（${sol.totalDemand.toFixed(1)} 万吨/年）`;
    $('#cflp-radius-val').textContent = `${radius.toLocaleString()} km`;

    if (!sol.feasible) {
      $('#cflp-readout').innerHTML = `
        <div class="readout-cell"><span class="readout-k">状态</span><span class="readout-v warn">半径过严 · 不可行</span></div>
        <div class="readout-cell"><span class="readout-k">总需求</span><span class="readout-v">${sol.totalDemand.toFixed(1)} 万吨</span></div>
        <div class="readout-cell"><span class="readout-k">受阻约束</span><span class="readout-v">部分省市 &gt; ${radius} km</span></div>
        <div class="readout-cell"><span class="readout-k">恢复建议</span><span class="readout-v">放宽 Rₘₐₓ ≥ 1100 km</span></div>
      `;
      $('#cflp-map').innerHTML = renderCFLPMapSVG(regionsRows, cfg, sol);
      $('#cflp-bars').innerHTML = '<p class="prose">放宽服务半径即可恢复全网覆盖。</p>';
      $('#cflp-insight').innerHTML = '<strong>不可行：</strong>内蒙古等节点超出最大半径限制。';
      return;
    }

    const { 4: four, 5: five } = sol.byCount;
    $('#cflp-readout').innerHTML = `
      <div class="readout-cell"><span class="readout-k">入选枢纽 (${sol.selectedHubs.length} 座)</span><span class="readout-v accent">${esc(sol.selectedHubs.join(' · '))}</span></div>
      <div class="readout-cell"><span class="readout-k">年度总成本</span><span class="readout-v">${(sol.totalCost / 10000).toFixed(3)} 亿元</span></div>
      <div class="readout-cell"><span class="readout-k">固定 / 变动</span><span class="readout-v">${(sol.fixedCost / 10000).toFixed(2)} / ${(sol.varCost / 10000).toFixed(2)} 亿</span></div>
      <div class="readout-cell"><span class="readout-k">平均干线运距</span><span class="readout-v good">${sol.avgDistKm.toFixed(1)} km</span></div>
    `;

    $('#cflp-map').innerHTML = renderCFLPMapSVG(regionsRows, cfg, sol);

    $('#cflp-bars').innerHTML = cfg.hubs.map((hub, i) => {
      const open = sol.y[i] === 1;
      const pctUse = open ? (sol.utilization[i] * 100) : 0;
      const full = pctUse >= 100 - 1e-7;
      const col = !open ? '#cbd5e1' : (full ? '#b42318' : (hub === '重庆' ? '#660874' : '#235c45'));
      return `
        <div>
          <div class="hub-bar-head">
            <span><strong>${esc(hub)}</strong> ${open ? (full ? '· 满载' : '· 启用') : '· 暂缓'}</span>
            <span class="num">${sol.loads[i].toFixed(1)} / ${cfg.U_hub[i]} 万吨 (${pctUse.toFixed(1)}%)</span>
          </div>
          <div class="hub-track"><div class="hub-fill" style="width:${Math.min(100, pctUse).toFixed(1)}%;background:${col}"></div></div>
        </div>
      `;
    }).join('');

    if (!four) {
      $('#cflp-insight').textContent = `当前半径 ${radius} km，四站方案均不可行。武汉至重庆为 925.2 km，重庆订单须在当地处理。`;
    } else {
      const delta = five.totalCost - four.totalCost;
      const change = (1 - five.avgDistKm / four.avgDistKm) * 100;
      const result = Math.abs(delta) < 0.005 ? '两方案年成本相差不到 0.01 万元'
        : `${delta < 0 ? '五站' : '四站'}每年少花 ${Math.abs(delta).toFixed(2)} 万元`;
      $('#cflp-insight').innerHTML = `<strong>相同货量下，${result}。</strong>从最佳四站改到五站，平均运距由 ${four.avgDistKm.toFixed(2)} 降至 ${five.avgDistKm.toFixed(2)} km，缩短 ${change.toFixed(2)}%。`;
    }
  }

  scaleEl.addEventListener('input', update);
  radiusEl.addEventListener('input', update);
  $$('[data-cflp-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [s, r] = btn.dataset.cflpPreset.split(',');
      scaleEl.value = s; radiusEl.value = r; update();
    });
  });

  const rows = DATA.report.comparison.scenarios;
  $('#report-table-wrap').innerHTML = `
    <table class="academic">
      <caption>半径 1,500 km 时，相同货量下的年成本（万元）与平均运距（km）</caption>
      <thead><tr><th>货量增长</th><th class="num">最佳四站</th><th class="num">五站</th><th class="num">五站减四站</th><th class="num">四站均距</th><th class="num">五站均距</th></tr></thead>
      <tbody>
        ${rows.map(s => `
          <tr>
            <td>${Math.abs(s.delta) < 1e-6 ? '持平点 ≈ 2.35%' : `${Math.round(s.growth * 100)}%`}</td>
            <td class="num">${s.four.total.toFixed(2)}</td>
            <td class="num">${s.five.total.toFixed(2)}</td>
            <td class="num"><strong>${s.delta.toFixed(2)}</strong></td>
            <td class="num">${s.four.km.toFixed(2)}</td>
            <td class="num">${s.five.km.toFixed(2)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
  update();
}

// ---------------------------------------------------------------------------
// 3. Optimization Labs (O1 - O4) + 10-Problem Visual Gallery
// ---------------------------------------------------------------------------
function setupOptimizationLabs() {
  const tabs = $$('[data-opt-tab]');
  const panels = $$('[data-opt-panel]');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.setAttribute('aria-selected', String(t === tab)));
      panels.forEach(p => { p.hidden = p.dataset.optPanel !== tab.dataset.optTab; });
    });
  });

  let o1Mode = 'p12';
  const zSlider = $('#o1-z-slider');
  const zVal = $('#o1-z-val');
  function renderO1() {
    const z = parseFloat(zSlider.value);
    zVal.textContent = o1Mode === 'p12' ? `${z} 元` : `${z.toFixed(1)}`;
    $('#o1-svg').innerHTML = render2DLPSVG(o1Mode, z);
    $('#o1-desc').innerHTML = o1Mode === 'p12'
      ? `<div class="formula-block">max z = 25x₁ + 20x₂\n4x₁ + 2x₂ ≤ 120 ｜ 3x₁ + 3x₂ ≤ 110</div><div class="insight-box"><strong>z = ${z} 元：</strong>${z < 850 ? '仍在可行域内部，可继续增大' : (z === 850 ? '切过 LP 最优顶点 (23.33, 13.33)' : '超出可行域不可行')} · 整数最优 (24, 12) = 840 元。</div>`
      : `<div class="formula-block">max z = 3x₁ + 5x₂\nx₁ + x₂ ≤ 4 ｜ 2x₁ + 3x₂ ≤ 12 (冗余) ｜ 3x₁ + 7x₂ ≤ 18</div><div class="insight-box"><strong>z = ${z.toFixed(1)}：</strong>${z < 15 ? '可沿梯度继续平移' : (Math.abs(z - 15) < 0.01 ? '切过唯一最优顶点 B(2.5, 1.5)' : '越出可行域')}。</div>`;
  }
  $('#o1-mode-12').addEventListener('click', () => {
    o1Mode = 'p12'; $('#o1-mode-12').setAttribute('aria-pressed', 'true'); $('#o1-mode-21c').setAttribute('aria-pressed', 'false');
    zSlider.min = '200'; zSlider.max = '900'; zSlider.step = '10'; zSlider.value = '850'; renderO1();
  });
  $('#o1-mode-21c').addEventListener('click', () => {
    o1Mode = 'p21c'; $('#o1-mode-12').setAttribute('aria-pressed', 'false'); $('#o1-mode-21c').setAttribute('aria-pressed', 'true');
    zSlider.min = '4'; zSlider.max = '18'; zSlider.step = '0.5'; zSlider.value = '15'; renderO1();
  });
  zSlider.addEventListener('input', renderO1);
  renderO1();

  const c3Slider = $('#o2-c3-slider');
  function renderO2() {
    const c3 = parseFloat(c3Slider.value);
    $('#o2-c3-val').textContent = `${c3} 元/件`;
    const sol = solveAutoLP(c3);
    const entered = sol.x[2] > 1e-6;
    $('#o2-readout').innerHTML = `
      <div class="readout-cell"><span class="readout-k">零件 A</span><span class="readout-v">${sol.x[0].toFixed(0)} 件</span></div>
      <div class="readout-cell"><span class="readout-k">零件 B</span><span class="readout-v">${sol.x[1].toFixed(0)} 件</span></div>
      <div class="readout-cell"><span class="readout-k">零件 C</span><span class="readout-v ${entered ? 'accent' : ''}">${sol.x[2].toFixed(0)} 件</span></div>
      <div class="readout-cell"><span class="readout-k">周最大利润</span><span class="readout-v good">${sol.z.toLocaleString('zh-CN', { maximumFractionDigits: 0 })} 元</span></div>
    `;
    $('#o2-insight').innerHTML = c3 === 90
      ? '<strong>有多个最优方案。</strong>每增加 1 件 C，少做 A、B 各 1 件，工时不变。C 做 0 至 480 件，周利润都是 62,400 元。上表只列其中一种。'
      : entered
      ? `<strong>C 入基：</strong>c₃ = ${c3} &gt; 90 元机会成本，最优基切换，利润升至 ${sol.z.toLocaleString('zh-CN', { maximumFractionDigits: 0 })} 元。`
      : `<strong>C 停产（检验数 ${(c3 - 90).toFixed(0)}）：</strong>影子价格 14/12 元/分 → 1 件 C 机会成本 = 90 元。`;
  }
  c3Slider.addEventListener('input', renderO2);
  $$('[data-o2-c3]').forEach(b => b.addEventListener('click', () => { c3Slider.value = b.dataset.o2C3; renderO2(); }));
  renderO2();

  const mf = solveMaxFlowSteps();
  let mfIdx = 0;
  function renderO3() {
    const snap = mf.snapshots[mfIdx];
    const isFinal = mfIdx === mf.snapshots.length - 1;
    $('#o3-step-label').textContent = `第 ${mfIdx} / ${mf.snapshots.length - 1} 步 · ${snap.label} · v = ${snap.total}`;
    $('#o3-svg').innerHTML = renderMaxFlowSVG(snap, isFinal);
    $('#o3-prev').disabled = mfIdx === 0;
    $('#o3-next').disabled = isFinal;
    const rowsHtml = mf.snapshots.map((s, idx) => {
      const pText = idx === 0 ? '初始可行流' : [s.path[0].from, ...s.path.map(seg => seg.to)].join(' → ');
      const activeStyle = idx === mfIdx ? 'style="background:#f3e9f5;font-weight:700;color:#660874"' : '';
      return `<tr ${activeStyle}><td>步 ${idx}</td><td>${esc(pText)}</td><td class="num">${idx === 0 ? '—' : '+' + s.delta}</td><td class="num">${s.total}</td></tr>`;
    }).join('');
    $('#o3-log').innerHTML = `
      <table class="academic">
        <thead><tr><th>步</th><th>增广路径</th><th class="num">δ</th><th class="num">v</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }
  $('#o3-prev').addEventListener('click', () => { if (mfIdx > 0) { mfIdx--; renderO3(); } });
  $('#o3-next').addEventListener('click', () => { if (mfIdx < mf.snapshots.length - 1) { mfIdx++; renderO3(); } });
  $('#o3-reset').addEventListener('click', () => { mfIdx = 0; renderO3(); });
  $('#o3-final').addEventListener('click', () => { mfIdx = mf.snapshots.length - 1; renderO3(); });
  renderO3();

  let chosen = new Set([3, 4]);
  function renderO4() {
    const res = evalFireStations([...chosen]);
    $('#o4-districts').innerHTML = Array.from({ length: 6 }, (_, i) => {
      const built = chosen.has(i);
      const t = res.responseTimes[i];
      const cov = res.covered[i];
      return `
        <button type="button" class="district-btn ${!cov ? 'uncovered' : ''}" data-dist="${i}" aria-pressed="${built}">
          <strong>${i + 1} 区 ${built ? '· 建站' : ''}</strong>
          <span>${Number.isFinite(t) ? `响应 ${t} 分 (${cov ? '≤15 ✓' : '>15 ✗'})` : '未覆盖'}</span>
        </button>
      `;
    }).join('');
    $$('[data-dist]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.dist);
        if (chosen.has(idx)) chosen.delete(idx); else chosen.add(idx);
        renderO4();
      });
    });
    const st = !res.allCovered ? '未全覆盖' : (res.isOptimalCount ? '2 站全局最优' : `可行 (+${res.count - 2} 冗余)`);
    $('#o4-readout').innerHTML = `
      <div class="readout-cell"><span class="readout-k">建站数</span><span class="readout-v accent">${res.count} 座</span></div>
      <div class="readout-cell"><span class="readout-k">15 分覆盖</span><span class="readout-v ${res.isOptimalCount ? 'good' : (!res.allCovered ? 'warn' : '')}">${st}</span></div>
      <div class="readout-cell"><span class="readout-k">最差响应</span><span class="readout-v">${Number.isFinite(res.maxTime) ? res.maxTime + ' 分' : '—'}</span></div>
      <div class="readout-cell"><span class="readout-k">平均响应</span><span class="readout-v">${Number.isFinite(res.avgTime) ? res.avgTime.toFixed(2) + ' 分' : '—'}</span></div>
    `;
  }
  $$('[data-fire-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const raw = btn.dataset.firePreset;
      chosen = new Set(raw ? raw.split(',').map(Number) : []);
      renderO4();
    });
  });
  renderO4();

  renderProblemGallery(OPTIMIZATION_PROBLEMS, '#opt-filters', '#opt-problems');
}

// ---------------------------------------------------------------------------
// 4. Statistics Labs (S1 - S4) + 11-Problem Visual Gallery
// ---------------------------------------------------------------------------
function setupStatisticsLabs() {
  const tabs = $$('[data-stat-tab]');
  const panels = $$('[data-stat-panel]');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.setAttribute('aria-selected', String(t === tab)));
      panels.forEach(p => { p.hidden = p.dataset.statPanel !== tab.dataset.statTab; });
    });
  });

  const weights = DATA.datasets.food_weights_100.rows.map(r => r[1]);
  function renderS1(w) {
    $$('[data-s1-w]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.s1W) === w)));
    const bins = computeHistogram(weights, w, 40, 61);
    $('#s1-svg').innerHTML = renderHistogramSVG(bins, w);
    $('#s1-table').innerHTML = `
      <table class="academic">
        <thead><tr><th>分组(g)</th><th class="num">组中值</th><th class="num">频数</th><th class="num">频率</th><th class="num">累积</th></tr></thead>
        <tbody>
          ${bins.map(b => `
            <tr>
              <td>[${b.lo}, ${b.hi}${b.isLast ? ']' : ')'}</td>
              <td class="num">${b.mid.toFixed(1)}</td>
              <td class="num"><strong>${b.count}</strong></td>
              <td class="num">${(b.relFreq * 100).toFixed(1)}%</td>
              <td class="num">${(b.cumFreq * 100).toFixed(1)}%</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }
  $$('[data-s1-w]').forEach(b => b.addEventListener('click', () => renderS1(Number(b.dataset.s1W))));
  renderS1(3);

  const alphaSlider = $('#s2-alpha-slider');
  function renderS2() {
    const alpha = parseFloat(alphaSlider.value);
    $('#s2-alpha-val').textContent = `α = ${alpha.toFixed(3)}`;
    const zt = computeOneSidedZTest(alpha);
    $('#s2-svg').innerHTML = renderZTestSVG(zt, alpha);
    $('#s2-readout').innerHTML = `
      <div class="readout-cell"><span class="readout-k">观测 Z</span><span class="readout-v accent">${zt.z.toFixed(4)}</span></div>
      <div class="readout-cell"><span class="readout-k">临界值 Zₐ</span><span class="readout-v">${zt.zCrit.toFixed(4)}</span></div>
      <div class="readout-cell"><span class="readout-k">单侧 p 值</span><span class="readout-v">${zt.pValue.toFixed(5)}</span></div>
      <div class="readout-cell"><span class="readout-k">判定</span><span class="readout-v ${zt.rejectH0 ? 'good' : 'warn'}">${zt.rejectH0 ? '拒绝 H₀' : '不拒绝 H₀'}</span></div>
    `;
    $('#s2-insight').innerHTML = zt.rejectH0
      ? `<strong>显著有效：</strong>Z ≥ Zₐ（p = 0.00164 ≤ α），落入右侧拒绝域。`
      : `<strong>结论反转：</strong>门槛 α = ${alpha.toFixed(3)} &lt; p，观测值未进拒绝域。`;
  }
  alphaSlider.addEventListener('input', renderS2);
  $$('[data-s2-a]').forEach(b => b.addEventListener('click', () => { alphaSlider.value = b.dataset.s2A; renderS2(); }));
  renderS2();

  const regRows = DATA.datasets.regions_2023.rows;
  const xs = regRows.map(r => r[3]), ys = regRows.map(r => r[4]);
  const x0Slider = $('#s3-x0-slider');
  function renderS3() {
    const x0 = parseFloat(x0Slider.value);
    $('#s3-x0-val').textContent = `${x0.toLocaleString()} 元`;
    const ols = computeSimpleOLS(xs, ys, x0);
    $('#s3-svg').innerHTML = renderOLSRegSVG(regRows, ols);
    const isExtrap = x0 < 93814.5 || x0 > 200342;
    $('#s3-readout').innerHTML = `
      <div class="readout-cell"><span class="readout-k">点预测 ŷ₀</span><span class="readout-v accent">${Math.round(ols.yHat0).toLocaleString()} 元</span></div>
      <div class="readout-cell"><span class="readout-k">位置属性</span><span class="readout-v ${isExtrap ? 'warn' : 'good'}">${isExtrap ? '样本外推' : '样本内插'}</span></div>
      <div class="readout-cell"><span class="readout-k">95% 均值 CI</span><span class="readout-v">[${Math.round(ols.ci[0]).toLocaleString()}, ${Math.round(ols.ci[1]).toLocaleString()}]</span></div>
      <div class="readout-cell"><span class="readout-k">95% 个别 PI</span><span class="readout-v">[${Math.round(ols.pi[0]).toLocaleString()}, ${Math.round(ols.pi[1]).toLocaleString()}]</span></div>
    `;
    $('#s3-insight').innerHTML = `<strong>ŷ = −2991.3 + 0.4321x</strong>（R² = 85.9%）；CI 在样本中心最窄、外推呈喇叭口扩张。`;
  }
  x0Slider.addEventListener('input', renderS3);
  $$('[data-s3-x]').forEach(b => b.addEventListener('click', () => { x0Slider.value = b.dataset.s3X; renderS3(); }));
  renderS3();

  const s52 = DATA.statistics['5.2'];
  function renderS4(locIdx) {
    $$('[data-s4-loc]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.s4Loc) === locIdx)));
    $('#s4-svg').innerHTML = renderSupermarketSVG(s52.cell_means, locIdx);
    const locs = ['市内小区', '写字楼', '郊区'];
    $('#s4-table').innerHTML = `
      <table class="academic">
        <thead><tr><th>位置</th><th class="num">0 竞争</th><th class="num">1 竞争</th><th class="num">2 竞争</th><th class="num">3+ 竞争</th><th class="num">均值</th></tr></thead>
        <tbody>
          ${locs.map((nm, i) => `
            <tr ${locIdx === i ? 'style="background:#f3e9f5;font-weight:700"' : ''}>
              <td>${nm}</td>
              ${s52.cell_means[i].map(v => `<td class="num">${v.toFixed(1)}</td>`).join('')}
              <td class="num"><strong>${s52.location.means[i].toFixed(1)}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      <div class="insight-box"><strong>交互项 p = 0.016。</strong>比较 2 家与 1 家竞争者两档，小区、写字楼和郊区分别相差 16.67、16.00、6.33 万元。不能据此推断因果。</div>
    `;
  }
  $$('[data-s4-loc]').forEach(b => b.addEventListener('click', () => renderS4(Number(b.dataset.s4Loc))));
  renderS4(-1);

  renderProblemGallery(STATISTICS_PROBLEMS, '#stat-filters', '#stat-problems');
}

// ---------------------------------------------------------------------------
// 5. Visual-First 2-Column Problem Gallery (Every Problem Has a Diagram!)
// ---------------------------------------------------------------------------
function renderProblemGallery(problems, filterSel, gridSel) {
  const chapters = ['全部', ...new Set(problems.map(p => p.chapter))];
  const filterEl = $(filterSel);
  const gridEl = $(gridSel);

  filterEl.innerHTML = chapters.map((ch, idx) =>
    `<button type="button" class="btn btn-sm" data-ch="${esc(ch)}" aria-pressed="${idx === 0}">${esc(ch)}</button>`
  ).join('');

  gridEl.innerHTML = problems.map(p => {
    const visualHtml = p.svgKey
      ? `<div class="vg-media">${INLINE_SVG_MAP[p.svgKey]()}</div>`
      : `<figure class="fig-thumb vg-media" data-zoom="${p.figure}" data-cap="${esc(p.code + ' ' + p.figureCaption)}">
          <img src="${p.figure}" alt="${esc(p.figureCaption)}" loading="lazy">
        </figure>`;
    const extraBtn = p.figure2
      ? `<button type="button" class="btn btn-sm" style="margin-top:8px" data-zoom="${p.figure2}" data-cap="${esc(p.code + ' ' + p.figure2Caption)}">查看配图 2：${esc(p.figure2Caption)} ↗</button>`
      : '';
    return `
      <article class="vg-card" data-chapter="${esc(p.chapter)}">
        <div class="vg-head">
          <span class="problem-code">${esc(p.code)}</span>
          <h4>${esc(p.title)}</h4>
        </div>
        ${visualHtml}
        <div class="vg-pills">${p.pills.map(t => `<span class="metric-pill">${esc(t)}</span>`).join('')}</div>
        <p class="vg-note">${esc(p.takeaway)}</p>
        ${extraBtn}
      </article>
    `;
  }).join('');

  $$('button', filterEl).forEach(btn => {
    btn.addEventListener('click', () => {
      $$('button', filterEl).forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      const target = btn.dataset.ch;
      $$('.vg-card', gridEl).forEach(el => {
        el.hidden = target !== '全部' && el.dataset.chapter !== target;
      });
    });
  });
}

// ---------------------------------------------------------------------------
// 6. Source Code Inspector & Raw Data Center
// ---------------------------------------------------------------------------
function setupCodeInspector() {
  const tabsEl = $('#code-tabs');
  let activeId = CODE_MODULES[0].id;
  tabsEl.innerHTML = CODE_MODULES.map((m, idx) =>
    `<button type="button" class="tab-btn" role="tab" aria-selected="${idx === 0}" data-code-id="${m.id}">${esc(m.id)}</button>`
  ).join('');

  function renderCode(id) {
    activeId = id;
    const mod = CODE_MODULES.find(m => m.id === id);
    $$('[data-code-id]', tabsEl).forEach(b => b.setAttribute('aria-selected', String(b.dataset.codeId === id)));
    $('#code-summary').innerHTML = `
      <div class="code-tags">${mod.highlights.map(h => `<span class="tag-pill">${esc(h)}</span>`).join('')}</div>
      <p class="prose" style="margin:8px 0 0">${esc(mod.role)}</p>
    `;
    $('#code-filename').textContent = `${id}  ·  ${DATA.sources[id].split('\n').length} lines`;
    $('#code-viewer').textContent = DATA.sources[id];
  }

  $$('[data-code-id]', tabsEl).forEach(b => b.addEventListener('click', () => renderCode(b.dataset.codeId)));
  $('#copy-code-btn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(DATA.sources[activeId]);
      $('#copy-code-btn').textContent = '已复制';
      setTimeout(() => { $('#copy-code-btn').textContent = '复制源码'; }, 1600);
    } catch {
      $('#copy-code-btn').textContent = '请手动复制';
    }
  });
  renderCode(activeId);
}

function setupDataCenter() {
  const keys = Object.keys(DATA.datasets);
  let activeKey = keys[0];
  let query = '';
  const tabsEl = $('#data-tabs');
  tabsEl.innerHTML = keys.map((k, idx) =>
    `<button type="button" class="tab-btn" role="tab" aria-selected="${idx === 0}" data-ds-key="${k}">${esc(DATA.datasets[k].title.split('（')[0])}</button>`
  ).join('');

  function renderTable() {
    const ds = DATA.datasets[activeKey];
    $$('[data-ds-key]', tabsEl).forEach(b => b.setAttribute('aria-selected', String(b.dataset.dsKey === activeKey)));
    $('#data-title').textContent = ds.title;
    $('#data-source').textContent = `${ds.source} · ${ds.rows.length} 行 × ${ds.columns.length} 列`;
    $('#download-csv').href = `data/${activeKey}.csv`;
    $('#download-csv').setAttribute('download', `${activeKey}.csv`);

    const q = query.trim().toLowerCase();
    const filtered = q ? ds.rows.filter(r => r.some(cell => String(cell).toLowerCase().includes(q))) : ds.rows;
    const shown = filtered.slice(0, 100);
    $('#data-table-wrap').innerHTML = shown.length ? `
      <table class="academic">
        <thead><tr>${ds.labels.map((l, ci) => `<th class="${typeof ds.rows[0]?.[ci] === 'number' ? 'num' : ''}">${esc(l)}</th>`).join('')}</tr></thead>
        <tbody>
          ${shown.map(r => `<tr>${r.map(v => `<td class="${typeof v === 'number' ? 'num' : ''}">${esc(v)}</td>`).join('')}</tr>`).join('')}
        </tbody>
      </table>
    ` : '<p class="prose">未找到匹配行。</p>';
  }

  $$('[data-ds-key]', tabsEl).forEach(b => b.addEventListener('click', () => { activeKey = b.dataset.dsKey; renderTable(); }));
  $('#data-search').addEventListener('input', e => { query = e.target.value; renderTable(); });
  renderTable();
  $('#ref-list').innerHTML = DATA.meta.references.map(r => `<li>${esc(r)}</li>`).join('');
}

function setupLightboxAndNav() {
  const dlg = $('#fig-lightbox');
  const img = $('#lightbox-img');
  const cap = $('#lightbox-cap');
  document.addEventListener('click', e => {
    const thumb = e.target.closest('[data-zoom]');
    if (!thumb) return;
    img.src = thumb.dataset.zoom;
    img.alt = thumb.dataset.cap || '高清图表';
    cap.textContent = thumb.dataset.cap || '';
    dlg.showModal();
  });
  $('#lightbox-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

  const navLinks = $$('.section-nav a');
  const sections = navLinks.map(a => $(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      const visible = entries.filter(en => en.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      navLinks.forEach(a => a.setAttribute('aria-current', a.getAttribute('href') === `#${visible.target.id}` ? 'location' : 'false'));
    }, { rootMargin: '-25% 0px -60% 0px' });
    sections.forEach(s => io.observe(s));
  }
}

async function init() {
  try {
    const resp = await fetch('data/quant-data.json');
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    DATA = await resp.json();
    setupConceptGraph();
    setupCFLPSandbox();
    setupOptimizationLabs();
    setupStatisticsLabs();
    setupCodeInspector();
    setupDataCenter();
    setupLightboxAndNav();
    window.__sceneReady = true;
    window.__quantStats = {
      conceptNodes: CONCEPT_NODES.length,
      optProblems: OPTIMIZATION_PROBLEMS.length,
      statProblems: STATISTICS_PROBLEMS.length,
      datasets: Object.keys(DATA.datasets).length,
      sources: Object.keys(DATA.sources).length,
    };
  } catch (err) {
    window.__sceneError = String(err);
    document.body.insertAdjacentHTML('afterbegin', `<div role="alert" style="padding:16px;background:#fdf2f2;color:#b42318">数据加载失败：${esc(err)}</div>`);
  }
}

init();
