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
  KNOWLEDGE_NODES,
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

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

let DATA = null;

// ---------------------------------------------------------------------------
// 1. Pathway overview cards
// ---------------------------------------------------------------------------
function renderPathway() {
  $('#pathway-grid').innerHTML = KNOWLEDGE_NODES.map(node => `
    <a class="pathway-item" href="${node.target}">
      <span class="pathway-stage">${esc(node.stage)}</span>
      <h3>${esc(node.title)}</h3>
      <span class="pathway-methods">${esc(node.methods)}</span>
      <p class="pathway-summary">${esc(node.summary)}</p>
      <span class="pathway-link">对应章节：${esc(node.links)}</span>
    </a>
  `).join('');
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
    const pct = Math.round(scale * 100);
    $('#cflp-scale-val').textContent = `${pct}%（总需求 ${sol.totalDemand.toFixed(1)} 万吨/年）`;
    $('#cflp-radius-val').textContent = `${radius.toLocaleString()} km`;

    if (!sol.feasible) {
      $('#cflp-readout').innerHTML = `
        <div class="readout-cell"><span class="readout-k">求解状态</span><span class="readout-v warn">当前约束不可行</span></div>
        <div class="readout-cell"><span class="readout-k">需求总量</span><span class="readout-v">${sol.totalDemand.toFixed(1)} 万吨</span></div>
        <div class="readout-cell"><span class="readout-k">约束原因</span><span class="readout-v">部分省市超出 ${radius} km</span></div>
        <div class="readout-cell"><span class="readout-k">建议操作</span><span class="readout-v">放宽 Rₘₐₓ 至 ≥ 1100 km</span></div>
      `;
      $('#cflp-map').innerHTML = renderCFLPMapSVG(regionsRows, cfg, sol);
      $('#cflp-bars').innerHTML = '<p class="prose">当前最大服务半径过小，内蒙古或偏远需求区无法被任何候选枢纽覆盖，请调大 Rₘₐₓ。</p>';
      $('#cflp-insight').innerHTML = '<strong>不可行诊断：</strong>在过严的半径限制下出现断供节点，增大服务半径即可恢复全局可行。';
      return;
    }

    const gapText = Math.abs(scale - 1.0) < 1e-6 && radius >= 1100
      ? `（LP 松弛 6.765 亿 · 整性间隙 15.0%）`
      : '';
    const hasCQ = sol.selectedHubs.includes('重庆');

    $('#cflp-readout').innerHTML = `
      <div class="readout-cell"><span class="readout-k">入选枢纽 (${sol.selectedHubs.length} 座)</span><span class="readout-v accent">${esc(sol.selectedHubs.join(' · '))}</span></div>
      <div class="readout-cell"><span class="readout-k">系统年度总成本</span><span class="readout-v">${(sol.totalCost / 10000).toFixed(3)} 亿元</span></div>
      <div class="readout-cell"><span class="readout-k">固定投资 / 变动运杂费</span><span class="readout-v">${(sol.fixedCost / 10000).toFixed(2)} / ${(sol.varCost / 10000).toFixed(2)} 亿</span></div>
      <div class="readout-cell"><span class="readout-k">加权平均干线运距</span><span class="readout-v good">${sol.avgDistKm.toFixed(1)} km</span></div>
    `;

    $('#cflp-map').innerHTML = renderCFLPMapSVG(regionsRows, cfg, sol);

    $('#cflp-bars').innerHTML = cfg.hubs.map((hub, i) => {
      const open = sol.y[i] === 1;
      const pctUse = open ? (sol.utilization[i] * 100) : 0;
      const col = !open ? '#cbd5e1' : (pctUse > 98 ? '#b42318' : (hub === '重庆' ? '#660874' : '#235c45'));
      return `
        <div>
          <div class="hub-bar-head">
            <span><strong>${esc(hub)}</strong> ${open ? (pctUse > 98 ? '· 满载瓶颈' : '· 已启用') : '· 暂缓建设'}</span>
            <span class="num">${sol.loads[i].toFixed(1)} / ${cfg.U_hub[i]} 万吨 (${pctUse.toFixed(1)}%)</span>
          </div>
          <div class="hub-track"><div class="hub-fill" style="width:${Math.min(100, pctUse).toFixed(1)}%;background:${col}"></div></div>
        </div>
      `;
    }).join('');

    $('#cflp-insight').innerHTML = hasCQ
      ? `<strong>结构跃迁已触发：</strong>需求达到基准的 ${pct}% 时，模型自动启用<strong>重庆第 5 枢纽</strong>，虽然年化固定投资增加 0.39 亿元，但全网平均干线运距压低至 <strong>${sol.avgDistKm.toFixed(1)} km</strong>，有效缓解华中与长三角枢纽压力。`
      : `<strong>四枢纽精益网络：</strong>当前需求水平（${pct}%）下暂缓重庆枢纽可节省 3,900 万元/年固定投资，由武汉辐射重庆与福建余量${gapText}。把需求滑块推至 <strong>115%</strong> 即可观察第 5 枢纽跃迁。`;
  }

  scaleEl.addEventListener('input', update);
  radiusEl.addEventListener('input', update);
  $$('[data-cflp-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [s, r] = btn.dataset.cflpPreset.split(',');
      scaleEl.value = s;
      radiusEl.value = r;
      update();
    });
  });

  // Render static 12-scenario sensitivity table from verified Python report results
  const rows = cfg.sensitivity.filter(s => s.radius === 1100 || s.radius === 1500);
  $('#report-table-wrap').innerHTML = `
    <table class="academic">
      <caption>表 3-1  需求增长与服务半径典型情景精确 MILP 对比表（与 Python HiGHS 校验一致）</caption>
      <thead><tr><th>需求情景</th><th class="num">服务半径</th><th>最优枢纽组合</th><th class="num">年化固定费(万元)</th><th class="num">变动成本(万元)</th><th class="num">年度总成本(万元)</th><th class="num">平均运距(km)</th></tr></thead>
      <tbody>
        ${rows.map(s => `
          <tr>
            <td>${Math.round(s.scale * 100)}% ${s.scale === 1 ? '（基准）' : (s.scale === 1.15 ? '（中期 +15%）' : '（远期 +30%）')}</td>
            <td class="num">${s.radius} km</td>
            <td><strong>${esc(s.hubs)}</strong> (${s.n_hubs}座)</td>
            <td class="num">${s.fixed.toLocaleString()}</td>
            <td class="num">${s.var.toLocaleString()}</td>
            <td class="num"><strong>${s.total.toLocaleString()}</strong></td>
            <td class="num">${s.avg_dist_km.toFixed(1)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;

  update();
}

// ---------------------------------------------------------------------------
// 3. Optimization Interactive Labs (O1 - O4) + Full 10-Problem Directory
// ---------------------------------------------------------------------------
function setupOptimizationLabs() {
  // Tab switching
  const tabs = $$('[data-opt-tab]');
  const panels = $$('[data-opt-panel]');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.setAttribute('aria-selected', String(t === tab)));
      panels.forEach(p => { p.hidden = p.dataset.optPanel !== tab.dataset.optTab; });
    });
  });

  // O1: 2D LP
  let o1Mode = 'p12';
  const zSlider = $('#o1-z-slider');
  const zVal = $('#o1-z-val');
  function renderO1() {
    const z = parseFloat(zSlider.value);
    zVal.textContent = o1Mode === 'p12' ? `${z} 元` : `${z.toFixed(1)}`;
    $('#o1-svg').innerHTML = render2DLPSVG(o1Mode, z);
    if (o1Mode === 'p12') {
      const status = z < 850 ? '等利润线穿过可行域内部，利润还可继续增大。' : (z === 850 ? '恰好切过连续最优顶点 (70/3, 40/3)，达到 LP 最大利润 850 元！' : '超出可行域（不可行），现有元器件库存无法达到该利润。');
      $('#o1-desc').innerHTML = `
        <div class="formula-block">max z = 25x₁ + 20x₂
s.t. 4x₁ + 2x₂ ≤ 120 （元器件 A）
     3x₁ + 3x₂ ≤ 110 （元器件 B）</div>
        <div class="insight-box"><strong>当前状态（z = ${z} 元）：</strong>${status}<br>若要求成品为整数件，可行域内最近的最优整数格点为 <strong>(24, 12)</strong>，最大利润 <strong>840 元</strong>。</div>
      `;
    } else {
      const status = z < 15 ? '等目标线穿过可行域，可继续沿梯度 (3, 5) 平移。' : (Math.abs(z - 15) < 0.01 ? '精准切过唯一最优顶点 B(2.5, 1.5)，达到 z* = 15！' : '已越出可行域边界，无可行解。');
      $('#o1-desc').innerHTML = `
        <div class="formula-block">max z = 3x₁ + 5x₂
s.t. x₁ + x₂ ≤ 4   （紧约束）
     2x₁ + 3x₂ ≤ 12（冗余约束）
     3x₁ + 7x₂ ≤ 18（紧约束）</div>
        <div class="insight-box"><strong>当前状态（z = ${z.toFixed(1)}）：</strong>${status}<br>注意虚线约束 2x₁ + 3x₂ = 12 完全位于有效可行域外侧，删去后最优解保持不变。</div>
      `;
    }
  }
  $('#o1-mode-12').addEventListener('click', () => {
    o1Mode = 'p12';
    $('#o1-mode-12').setAttribute('aria-pressed', 'true');
    $('#o1-mode-21c').setAttribute('aria-pressed', 'false');
    zSlider.min = '200'; zSlider.max = '900'; zSlider.step = '10'; zSlider.value = '850';
    renderO1();
  });
  $('#o1-mode-21c').addEventListener('click', () => {
    o1Mode = 'p21c';
    $('#o1-mode-12').setAttribute('aria-pressed', 'false');
    $('#o1-mode-21c').setAttribute('aria-pressed', 'true');
    zSlider.min = '4'; zSlider.max = '18'; zSlider.step = '0.5'; zSlider.value = '15';
    renderO1();
  });
  zSlider.addEventListener('input', renderO1);
  renderO1();

  // O2: Auto LP sensitivity
  const c3Slider = $('#o2-c3-slider');
  function renderO2() {
    const c3 = parseFloat(c3Slider.value);
    $('#o2-c3-val').textContent = `${c3} 元/件`;
    const sol = solveAutoLP(c3);
    const entered = sol.x[2] > 1e-6;
    $('#o2-readout').innerHTML = `
      <div class="readout-cell"><span class="readout-k">零部件 A 产量</span><span class="readout-v">${sol.x[0].toFixed(0)} 件</span></div>
      <div class="readout-cell"><span class="readout-k">零部件 B 产量</span><span class="readout-v">${sol.x[1].toFixed(0)} 件</span></div>
      <div class="readout-cell"><span class="readout-k">零部件 C 产量</span><span class="readout-v ${entered ? 'accent' : ''}">${sol.x[2].toFixed(0)} 件</span></div>
      <div class="readout-cell"><span class="readout-k">企业每周最大利润</span><span class="readout-v good">${sol.z.toLocaleString('zh-CN', { maximumFractionDigits: 0 })} 元</span></div>
    `;
    $('#o2-insight').innerHTML = entered
      ? `<strong>零部件 C 已进入最优基！</strong>当 c₃ = ${c3} 元 > 90 元/件时，生产零部件 C 的边际收益超过其占用机器甲/乙的机会成本，最优方案切换为 <strong>(A=${sol.x[0].toFixed(0)}, B=${sol.x[1].toFixed(0)}, C=${sol.x[2].toFixed(0)})</strong>，周利润跃升至 <strong>${sol.z.toLocaleString('zh-CN', { maximumFractionDigits: 0 })} 元</strong>。`
      : `<strong>零部件 C 暂不生产（检验数 σ₃ = ${(c3 - 90).toFixed(0)} 元 ≤ 0）：</strong>机器甲、乙影子价格分别为 14 元/分与 12 元/分，1 件 C 的隐含工时成本为 3×14 + 4×12 = <strong>90 元</strong>。请把滑块向右拖过 90 元观察最优基突变。`;
  }
  c3Slider.addEventListener('input', renderO2);
  $$('[data-o2-c3]').forEach(b => b.addEventListener('click', () => { c3Slider.value = b.dataset.o2C3; renderO2(); }));
  renderO2();

  // O3: Max Flow Stepper
  const mf = solveMaxFlowSteps();
  let mfIdx = 0;
  function renderO3() {
    const snap = mf.snapshots[mfIdx];
    const isFinal = mfIdx === mf.snapshots.length - 1;
    $('#o3-step-label').textContent = `第 ${mfIdx} / ${mf.snapshots.length - 1} 步 · ${snap.label} · 总流量 v = ${snap.total}`;
    $('#o3-svg').innerHTML = renderMaxFlowSVG(snap, isFinal);
    $('#o3-prev').disabled = mfIdx === 0;
    $('#o3-next').disabled = isFinal;

    const rowsHtml = mf.snapshots.map((s, idx) => {
      const pText = idx === 0 ? '图 3-2 初始可行流 f⁽⁰⁾' : s.path.map(seg => `${seg.from}→${seg.to}`).join(' → ');
      const activeStyle = idx === mfIdx ? 'style="background:#f3e9f5;font-weight:700;color:#660874"' : '';
      return `<tr ${activeStyle}><td>步 ${idx}</td><td>${esc(pText)}</td><td class="num">${idx === 0 ? '—' : '+' + s.delta}</td><td class="num">${s.total}</td></tr>`;
    }).join('');
    $('#o3-log').innerHTML = `
      <table class="academic">
        <caption>Edmonds-Karp 6 步增广路日志</caption>
        <thead><tr><th>步骤</th><th>增广路径</th><th class="num">增量 δ</th><th class="num">总流 v</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div class="insight-box">${isFinal
        ? '<strong>已达最大流 v* = 25：</strong>源点 v₀ 全部 3 条出弧饱和，残余网络无法从 v₀ 扩展，唯一最小割为 S = {v₀}，割容量 = 10 + 7 + 8 = 25。'
        : '点击「下一步增广」观察残余网络中的最短可增广链与瓶颈增量 δ 如何一步步推高总流量。'}</div>
    `;
  }
  $('#o3-prev').addEventListener('click', () => { if (mfIdx > 0) { mfIdx--; renderO3(); } });
  $('#o3-next').addEventListener('click', () => { if (mfIdx < mf.snapshots.length - 1) { mfIdx++; renderO3(); } });
  $('#o3-reset').addEventListener('click', () => { mfIdx = 0; renderO3(); });
  $('#o3-final').addEventListener('click', () => { mfIdx = mf.snapshots.length - 1; renderO3(); });
  renderO3();

  // O4: Fire Stations Interactive Selector
  let chosen = new Set([3, 4]);
  function renderO4() {
    const res = evalFireStations([...chosen]);
    $('#o4-districts').innerHTML = Array.from({ length: 6 }, (_, i) => {
      const built = chosen.has(i);
      const t = res.responseTimes[i];
      const cov = res.covered[i];
      return `
        <button type="button" class="district-btn ${!cov ? 'uncovered' : ''}" data-dist="${i}" aria-pressed="${built}">
          <strong>第 ${i + 1} 行政区 ${built ? '· 已建站' : ''}</strong>
          <span>${Number.isFinite(t) ? `最近响应：${t} 分钟（${cov ? '达标 ≤15' : '超时 >15'}）` : '尚未被任何消防站覆盖'}</span>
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

    const statusText = !res.allCovered ? '未全覆盖（不可行）' : (res.isOptimalCount ? '全局最少 2 站最优解！' : `可行，但多建了 ${res.count - 2} 座`);
    $('#o4-readout').innerHTML = `
      <div class="readout-cell"><span class="readout-k">已建消防站数</span><span class="readout-v accent">${res.count} 座</span></div>
      <div class="readout-cell"><span class="readout-k">15 分钟覆盖评估</span><span class="readout-v ${res.isOptimalCount ? 'good' : (!res.allCovered ? 'warn' : '')}">${statusText}</span></div>
      <div class="readout-cell"><span class="readout-k">全市最差响应时间</span><span class="readout-v">${Number.isFinite(res.maxTime) ? res.maxTime + ' 分钟' : '—'}</span></div>
      <div class="readout-cell"><span class="readout-k">全市平均响应时间</span><span class="readout-v">${Number.isFinite(res.avgTime) ? res.avgTime.toFixed(2) + ' 分钟' : '—'}</span></div>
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

  // Render full 10 optimization problems with chapter filter
  renderProblemDirectory(OPTIMIZATION_PROBLEMS, '#opt-filters', '#opt-problems');
}

// ---------------------------------------------------------------------------
// 4. Statistics Interactive Labs (S1 - S4) + Full 11-Problem Directory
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

  // S1: Dynamic Histogram
  const weights = DATA.datasets.food_weights_100.rows.map(r => r[1]);
  function renderS1(w) {
    $$('[data-s1-w]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.s1W) === w)));
    const bins = computeHistogram(weights, w, 40, 61);
    $('#s1-svg').innerHTML = renderHistogramSVG(bins, w);
    $('#s1-table').innerHTML = `
      <table class="academic">
        <caption>题 2.1 动态频数分布表（n = 100，组距 d = ${w} g）</caption>
        <thead><tr><th>重量分组(g)</th><th class="num">组中值</th><th class="num">频数</th><th class="num">频率</th><th class="num">累积频率</th></tr></thead>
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

  // S2: Z-Test
  const alphaSlider = $('#s2-alpha-slider');
  function renderS2() {
    const alpha = parseFloat(alphaSlider.value);
    $('#s2-alpha-val').textContent = `α = ${alpha.toFixed(3)}`;
    const zt = computeOneSidedZTest(alpha);
    $('#s2-svg').innerHTML = renderZTestSVG(zt, alpha);
    $('#s2-readout').innerHTML = `
      <div class="readout-cell"><span class="readout-k">观测统计量 Z</span><span class="readout-v accent">${zt.z.toFixed(4)}</span></div>
      <div class="readout-cell"><span class="readout-k">右侧临界值 Zₐ</span><span class="readout-v">${zt.zCrit.toFixed(4)}</span></div>
      <div class="readout-cell"><span class="readout-k">单侧 p 值</span><span class="readout-v">${zt.pValue.toFixed(5)}</span></div>
      <div class="readout-cell"><span class="readout-k">假设检验结论</span><span class="readout-v ${zt.rejectH0 ? 'good' : 'warn'}">${zt.rejectH0 ? '拒绝 H₀（显著提升）' : '不拒绝 H₀'}</span></div>
    `;
    $('#s2-insight').innerHTML = zt.rejectH0
      ? `<strong>检验成立：</strong>因为 Z = ${zt.z.toFixed(4)} ≥ Zₐ = ${zt.zCrit.toFixed(4)}（等价于 p = 0.00164 ≤ α = ${alpha.toFixed(3)}），落入右侧拒绝域，统计证据支持改进工艺显著提高了纤维平均强度。`
      : `<strong>结论反转：</strong>当把显著性门槛收严至 α = ${alpha.toFixed(3)} < p (0.00164) 时，临界值右移至 ${zt.zCrit.toFixed(4)}，观测值不再落入拒绝域。`;
  }
  alphaSlider.addEventListener('input', renderS2);
  $$('[data-s2-a]').forEach(b => b.addEventListener('click', () => { alphaSlider.value = b.dataset.s2A; renderS2(); }));
  renderS2();

  // S3: OLS predictor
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
      <div class="readout-cell"><span class="readout-k">预测区域属性</span><span class="readout-v ${isExtrap ? 'warn' : 'good'}">${isExtrap ? '样本外推（区间变宽）' : '样本内插（精度较高）'}</span></div>
      <div class="readout-cell"><span class="readout-k">95% 均值置信区间 (CI)</span><span class="readout-v">[${Math.round(ols.ci[0]).toLocaleString()}, ${Math.round(ols.ci[1]).toLocaleString()}]</span></div>
      <div class="readout-cell"><span class="readout-k">95% 个别预测区间 (PI)</span><span class="readout-v">[${Math.round(ols.pi[0]).toLocaleString()}, ${Math.round(ols.pi[1]).toLocaleString()}]</span></div>
    `;
    $('#s3-insight').innerHTML = `<strong>回归方程：</strong>ŷ = −2991.32 + 0.4321x（r = 0.9266, R² = 85.86%, F = 48.59）。注意均值置信带（深紫）在样本均值 x̄ = 13.19 万元处最窄，向两端外推呈喇叭口扩张；个别值预测带（浅蓝）因包含单点随机扰动项，恒比置信区间更宽。`;
  }
  x0Slider.addEventListener('input', renderS3);
  $$('[data-s3-x]').forEach(b => b.addEventListener('click', () => { x0Slider.value = b.dataset.s3X; renderS3(); }));
  renderS3();

  // S4: Supermarket Two-Way ANOVA
  const s52 = DATA.statistics['5.2'];
  function renderS4(locIdx) {
    $$('[data-s4-loc]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.s4Loc) === locIdx)));
    $('#s4-svg').innerHTML = renderSupermarketSVG(s52.cell_means, locIdx);
    const locs = ['市内居民小区', '写字楼', '郊区'];
    $('#s4-table').innerHTML = `
      <table class="academic">
        <caption>题 5.2 各组合月均销售额（万元）与 ANOVA 检验</caption>
        <thead><tr><th>超市位置</th><th class="num">0 竞争者</th><th class="num">1 竞争者</th><th class="num">2 竞争者</th><th class="num">3+ 竞争者</th><th class="num">行均值</th></tr></thead>
        <tbody>
          ${locs.map((nm, i) => `
            <tr ${locIdx === i ? 'style="background:#f3e9f5;font-weight:700"' : ''}>
              <td>${nm}</td>
              ${s52.cell_means[i].map(v => `<td class="num">${v.toFixed(2)}</td>`).join('')}
              <td class="num"><strong>${s52.location.means[i].toFixed(2)}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      <div class="insight-box">
        <strong>三项 F 检验全部显著（α = 0.05）：</strong>
        位置 F = ${s52.location.F.toFixed(2)} (p &lt; 10⁻⁷)，竞争者 F = ${s52.competitor.F.toFixed(2)} (p &lt; 10⁻⁴)，<strong>交互效应 F = ${s52.interaction.F.toFixed(2)} (p = 0.0161)</strong>。市内小区与写字楼在 2 家竞争者时商圈集聚达到峰值，郊区几乎无集聚效应。
      </div>
    `;
  }
  $$('[data-s4-loc]').forEach(b => b.addEventListener('click', () => renderS4(Number(b.dataset.s4Loc))));
  renderS4(-1);

  renderProblemDirectory(STATISTICS_PROBLEMS, '#stat-filters', '#stat-problems');
}

// ---------------------------------------------------------------------------
// 5. Problem Directory Renderer with Chapter Filter & Lightbox Hook
// ---------------------------------------------------------------------------
function renderProblemDirectory(problems, filterSel, listSel) {
  const chapters = ['全部章节', ...new Set(problems.map(p => p.chapter))];
  const filterEl = $(filterSel);
  const listEl = $(listSel);

  filterEl.innerHTML = chapters.map((ch, idx) =>
    `<button type="button" class="btn btn-sm" data-ch="${esc(ch)}" aria-pressed="${idx === 0}">${esc(ch)}</button>`
  ).join('');

  listEl.innerHTML = problems.map(p => `
    <article class="problem-entry" data-chapter="${esc(p.chapter)}">
      <div class="problem-header">
        <div class="problem-title-wrap">
          <span class="problem-code">${esc(p.code)}</span>
          <h4>${esc(p.title)}</h4>
        </div>
        <span class="problem-chap">${esc(p.chapter)}</span>
      </div>
      <div class="problem-body ${p.figure ? '' : 'text-only'}">
        <div>
          <p class="prose" style="margin-bottom:8px">${esc(p.background)}</p>
          <div class="formula-block">${esc(p.model.join('\n'))}</div>
          <p class="prose" style="margin-bottom:6px"><strong>精确解与结论：</strong>${esc(p.answer)}</p>
          <div class="insight-box"><strong>方法与管理解读：</strong>${esc(p.insight)}</div>
        </div>
        ${p.figure ? `
          <div style="display:flex;flex-direction:column;gap:12px">
            <figure class="fig-thumb" data-zoom="${p.figure}" data-cap="${esc(p.figureCaption)}">
              <img src="${p.figure}" alt="${esc(p.figureCaption)}" loading="lazy">
              <figcaption>${esc(p.figureCaption)}（点击放大）</figcaption>
            </figure>
            ${p.figure2 ? `
              <figure class="fig-thumb" data-zoom="${p.figure2}" data-cap="${esc(p.figure2Caption)}">
                <img src="${p.figure2}" alt="${esc(p.figure2Caption)}" loading="lazy">
                <figcaption>${esc(p.figure2Caption)}（点击放大）</figcaption>
              </figure>
            ` : ''}
          </div>
        ` : ''}
      </div>
    </article>
  `).join('');

  $$('button', filterEl).forEach(btn => {
    btn.addEventListener('click', () => {
      $$('button', filterEl).forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      const target = btn.dataset.ch;
      $$('.problem-entry', listEl).forEach(el => {
        el.hidden = target !== '全部章节' && el.dataset.chapter !== target;
      });
    });
  });
}

// ---------------------------------------------------------------------------
// 6. Source Code Inspector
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
      <p class="prose" style="margin-bottom:6px"><strong>${esc(mod.title)}：</strong>${esc(mod.role)}</p>
      <div class="code-tags">${mod.highlights.map(h => `<span class="tag-pill">${esc(h)}</span>`).join('')}</div>
    `;
    $('#code-filename').textContent = `${id}  ·  ${DATA.sources[id].split('\n').length} lines`;
    $('#code-viewer').textContent = DATA.sources[id];
  }

  $$('[data-code-id]', tabsEl).forEach(b => b.addEventListener('click', () => renderCode(b.dataset.codeId)));
  $('#copy-code-btn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(DATA.sources[activeId]);
      $('#copy-code-btn').textContent = '已复制到剪贴板';
      setTimeout(() => { $('#copy-code-btn').textContent = '复制源码'; }, 1800);
    } catch {
      $('#copy-code-btn').textContent = '请手动选中复制';
    }
  });
  renderCode(activeId);
}

// ---------------------------------------------------------------------------
// 7. Open Raw Data Center
// ---------------------------------------------------------------------------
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
    $('#data-source').textContent = `来源：${ds.source} · 共 ${ds.rows.length} 行 × ${ds.columns.length} 列`;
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
    ` : '<p class="prose">未找到匹配该关键字的数据行。</p>';
  }

  $$('[data-ds-key]', tabsEl).forEach(b => b.addEventListener('click', () => { activeKey = b.dataset.dsKey; renderTable(); }));
  $('#data-search').addEventListener('input', e => { query = e.target.value; renderTable(); });
  renderTable();

  $('#ref-list').innerHTML = DATA.meta.references.map(r => `<li>${esc(r)}</li>`).join('');
}

// ---------------------------------------------------------------------------
// 8. Lightbox & Sticky Active Nav Tracking
// ---------------------------------------------------------------------------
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

  // Active nav highlight on scroll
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

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
async function init() {
  try {
    const resp = await fetch('data/quant-data.json');
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    DATA = await resp.json();
    renderPathway();
    setupCFLPSandbox();
    setupOptimizationLabs();
    setupStatisticsLabs();
    setupCodeInspector();
    setupDataCenter();
    setupLightboxAndNav();
    window.__sceneReady = true;
    window.__quantStats = {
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
