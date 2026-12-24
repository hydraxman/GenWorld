/**
 * High-density visual concept diagrams (zero-dependency inline SVG).
 * Designed to replace prose with direct visual connections between concepts.
 */

const C = {
  purple: '#660874',
  purpleBg: '#f3e9f5',
  green: '#235c45',
  greenBg: '#e4efe9',
  navy: '#1e4976',
  navyBg: '#e7eef6',
  amber: '#b45309',
  amberBg: '#fdf3e3',
  red: '#b42318',
  ink: '#1c2d29',
  muted: '#586a62',
  line: '#cbd2c7',
};

const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

// ---------------------------------------------------------------------------
// 1. Master 12-Node Interactive Course Concept Graph
// ---------------------------------------------------------------------------
export const CONCEPT_NODES = [
  // Statistical inference column (left)
  { id: 'scale',   x: 115, y: 78,  domain: 'stat', title: '数据计量尺度', sub: '定类·定序·定距·定比', ref: '统计 1.1–1.2', formula: '尺度决定可用统计量与模型', target: '#statistics' },
  { id: 'dist',    x: 115, y: 186, domain: 'stat', title: '分布与正态检验', sub: '直方图 · 箱线图 · SW 检验', ref: '统计 2.1–2.2', formula: 'W 检验 p ≥ 0.05 → 参数法前提', target: '#statistics' },
  { id: 'ci',      x: 115, y: 294, domain: 'stat', title: '参数估计 CI', sub: '均值 t · 方差 χ² · 比例 Z', ref: '统计 3.1–3.2', formula: 'x̄ ± t·s/√n ｜ 方差决定公平性', target: '#statistics' },
  { id: 'test',    x: 115, y: 402, domain: 'stat', title: '假设检验 Z / p', sub: 'H₀/H₁ · 拒绝域 · α 权衡', ref: '统计 3.3', formula: 'Z = 2.94 > 1.645 (p = 0.0016)', target: '#statistics' },

  // Statistical modeling & bridge column (center)
  { id: 'anova',   x: 375, y: 112, domain: 'stat', title: '方差分析 ANOVA', sub: '单因素梯度 · 双因素交互', ref: '统计 5.1–5.2 · 报告 2.2', formula: 'F = MSB/MSW · 交互效应 p = 0.016', target: '#statistics' },
  { id: 'ols',     x: 375, y: 238, domain: 'stat', title: '最小二乘回归 OLS', sub: '相关 r · 判定 R² · CI/PI · VIF', ref: '统计 4.1–4.2 · 报告 2.2', formula: 'ŷ = −2991 + 0.432x (R² = 85.9%)', target: '#statistics' },
  { id: 'bridge',  x: 375, y: 372, domain: 'bridge', title: '需求参数预测 Dⱼ', sub: '统计规律 → 优化输入桥', ref: '课程报告 第 2→3 章', formula: '10 省市年需求 2,047.3 万吨/年', target: '#report' },

  // Operations research column (right-mid & far-right)
  { id: 'lp',      x: 645, y: 88,  domain: 'opt', title: '线性规划 LP', sub: '可行域 · 单纯形 · 紧约束', ref: '优化 1.1–2.1', formula: 'max cᵀx  s.t. Ax ≤ b, x ≥ 0', target: '#optimization' },
  { id: 'dual',    x: 645, y: 206, domain: 'opt', title: '对偶与影子价格', sub: '边际价值 y* · 检验数阈值', ref: '优化 1.1 · 2.2', formula: '机会成本 = 90 元 → 零件 C 阈值', target: '#optimization' },
  { id: 'net',     x: 645, y: 324, domain: 'opt', title: '网络流与最小割', sub: '最短路 · MST · 最大流', ref: '优化 4.1–4.2', formula: '最大流 v* = 最小割 c(S,T) = 25', target: '#optimization' },
  { id: 'ip',      x: 895, y: 152, domain: 'opt', title: '整数规划 & 对偶间隙', sub: '0-1 覆盖 · 分支定界 · Δ', ref: '优化 5.1 · 6.1–6.2', formula: 'w_IP(48) < z_LP(48.4) < z_IP(50)', target: '#optimization' },
  { id: 'cflp',    x: 895, y: 332, domain: 'bridge', title: 'CFLP 枢纽选址决策', sub: '固定投资 + 容量 + 半径 MILP', ref: '优化 5.2 · 课程报告 Ch.3', formula: '4 枢纽(7.96亿) → +15% 跃迁 5 枢纽', target: '#report' },
];

export const CONCEPT_EDGES = [
  { from: 'scale',  to: 'dist',   label: '决定图表与指标', type: 'flow' },
  { from: 'dist',   to: 'ci',     label: '正态前提',       type: 'flow' },
  { from: 'dist',   to: 'anova',  label: '正态前提',       type: 'flow' },
  { from: 'dist',   to: 'ols',    label: '残差前提',       type: 'flow' },
  { from: 'ci',     to: 'test',   label: '区间↔检验等价',  type: 'dual' },
  { from: 'test',   to: 'ols',    label: 'F/t 显著性',     type: 'flow' },
  { from: 'anova',  to: 'bridge', label: '梯度分化证明',   type: 'bridge' },
  { from: 'ols',    to: 'bridge', label: '外推需求规模',   type: 'bridge' },
  { from: 'lp',     to: 'dual',   label: '强对偶 z*=w*',   type: 'dual' },
  { from: 'lp',     to: 'ip',     label: '加整数约束',     type: 'flow' },
  { from: 'dual',   to: 'ip',     label: '对偶间隙 Δ>0',   type: 'dual' },
  { from: 'lp',     to: 'net',    label: '全幺模特例',     type: 'flow' },
  { from: 'bridge', to: 'cflp',   label: '输送需求 Dⱼ',    type: 'bridge' },
  { from: 'net',    to: 'cflp',   label: '干线流向网络',   type: 'flow' },
  { from: 'ip',     to: 'cflp',   label: '0-1 选址 + 产能', type: 'flow' },
];

export function renderConceptGraphSVG(activeId = 'bridge') {
  const W = 1020, H = 468;
  const byId = Object.fromEntries(CONCEPT_NODES.map(n => [n.id, n]));
  const upstream = new Set(CONCEPT_EDGES.filter(e => e.to === activeId).map(e => e.from));
  const downstream = new Set(CONCEPT_EDGES.filter(e => e.from === activeId).map(e => e.to));

  const zones = `
    <rect x="14" y="16" width="220" height="436" rx="10" fill="#eef4f9" fill-opacity="0.58" stroke="#c8d8e6" stroke-dasharray="5 4"/>
    <text x="28" y="38" font-size="12" font-weight="700" fill="${C.navy}">统计推断层 · 发现规律</text>

    <rect x="252" y="16" width="246" height="436" rx="10" fill="#f5eef7" fill-opacity="0.62" stroke="#dcc6e3" stroke-dasharray="5 4"/>
    <text x="266" y="38" font-size="12" font-weight="700" fill="${C.purple}">建模与桥接层 · 预测转化</text>

    <rect x="516" y="16" width="490" height="436" rx="10" fill="#edf4f0" fill-opacity="0.65" stroke="#c2d6ca" stroke-dasharray="5 4"/>
    <text x="530" y="38" font-size="12" font-weight="700" fill="${C.green}">运筹优化层 · 约束决策</text>
  `;

  let edgesSvg = '';
  // Explicit quadratic Bézier control points for edges that skip an intermediate node
  const curveOverrides = {
    'anova->bridge': { sx: 461, sy: 124, cx: 500, cy: 242, ex: 461, ey: 360, lx: 472, ly: 242 },
    'lp->net':       { sx: 559, sy: 102, cx: 520, cy: 206, ex: 559, ey: 312, lx: 548, ly: 206 },
    'bridge->cflp':  { sx: 461, sy: 388, cx: 650, cy: 438, ex: 809, ey: 362, lx: 645, ly: 410 },
  };
  for (const e of CONCEPT_EDGES) {
    const a = byId[e.from], b = byId[e.to];
    const rel = e.from === activeId || e.to === activeId;
    const col = rel
      ? (e.to === activeId ? C.green : C.purple)
      : (e.type === 'bridge' ? '#9c6ba8' : '#9aa8a0');
    const sw = rel ? 2.6 : 1.35;
    const op = rel ? 1 : 0.65;
    const dash = e.type === 'dual' ? '5 3' : (e.type === 'bridge' ? '8 3' : '');
    const mk = rel ? (e.to === activeId ? 'cg-g' : 'cg-p') : 'cg-m';

    const ov = curveOverrides[`${e.from}->${e.to}`];
    let mx, my;
    if (ov) {
      edgesSvg += `<path d="M${ov.sx},${ov.sy} Q${ov.cx},${ov.cy} ${ov.ex},${ov.ey}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-opacity="${op}" ${dash ? `stroke-dasharray="${dash}"` : ''} marker-end="url(#${mk})"/>`;
      mx = ov.lx; my = ov.ly;
    } else {
      const dx = b.x - a.x, dy = b.y - a.y;
      const ang = Math.atan2(dy, dx);
      const sx = a.x + Math.cos(ang) * (Math.abs(Math.cos(ang)) > 0.55 ? 86 : 44);
      const sy = a.y + Math.sin(ang) * (Math.abs(Math.sin(ang)) > 0.55 ? 34 : 31);
      const ex = b.x - Math.cos(ang) * (Math.abs(Math.cos(ang)) > 0.55 ? 90 : 48);
      const ey = b.y - Math.sin(ang) * (Math.abs(Math.sin(ang)) > 0.55 ? 36 : 33);
      mx = (sx + ex) / 2; my = (sy + ey) / 2;
      edgesSvg += `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${col}" stroke-width="${sw}" stroke-opacity="${op}" ${dash ? `stroke-dasharray="${dash}"` : ''} marker-end="url(#${mk})"/>`;
    }
    if (rel || e.type === 'bridge') {
      const w = e.label.length * 9.5 + 10;
      edgesSvg += `<rect x="${(mx - w / 2).toFixed(1)}" y="${(my - 8).toFixed(1)}" width="${w.toFixed(1)}" height="16" rx="4" fill="#fcfcf8" fill-opacity="0.95" stroke="${rel ? col : '#dfe3db'}" stroke-width="0.8"/>`;
      edgesSvg += `<text x="${mx.toFixed(1)}" y="${(my + 3.2).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="${rel ? '700' : '500'}" fill="${rel ? col : C.muted}">${esc(e.label)}</text>`;
    }
  }

  let nodesSvg = '';
  for (const n of CONCEPT_NODES) {
    const isAct = n.id === activeId;
    const isUp = upstream.has(n.id);
    const isDn = downstream.has(n.id);
    const dim = activeId && !isAct && !isUp && !isDn;

    const fill = isAct
      ? C.purple
      : (isUp ? C.greenBg : (isDn ? C.purpleBg : '#fcfcf8'));
    const stroke = isAct
      ? C.purple
      : (isUp ? C.green : (isDn ? C.purple : (n.domain === 'stat' ? '#95b2cc' : (n.domain === 'bridge' ? '#b389bd' : '#8cb39f'))));
    const titleCol = isAct ? '#ffffff' : C.ink;
    const subCol = isAct ? '#f0daf5' : C.muted;
    const sw = isAct ? 2.4 : (isUp || isDn ? 1.8 : 1.2);

    nodesSvg += `
      <g class="cg-node" data-cg-node="${n.id}" role="button" tabindex="0" aria-label="${esc(n.title)}：${esc(n.sub)}" opacity="${dim ? '0.45' : '1'}" style="cursor:pointer">
        <rect x="${n.x - 86}" y="${n.y - 31}" width="172" height="62" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>
        <text x="${n.x}" y="${n.y - 6}" text-anchor="middle" font-size="12.5" font-weight="700" fill="${titleCol}">${esc(n.title)}</text>
        <text x="${n.x}" y="${n.y + 13}" text-anchor="middle" font-size="10" fill="${subCol}">${esc(n.sub)}</text>
      </g>
    `;
  }

  return `<svg viewBox="0 0 ${W} ${H}" class="lab-svg concept-svg" role="img" aria-label="定量分析全课程 12 节点概念关系总图谱">
    <defs>
      <marker id="cg-m" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,1.5 L9,5 L0,8.5 z" fill="#9aa8a0"/></marker>
      <marker id="cg-g" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0,1.5 L9,5 L0,8.5 z" fill="${C.green}"/></marker>
      <marker id="cg-p" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0,1.5 L9,5 L0,8.5 z" fill="${C.purple}"/></marker>
    </defs>
    <rect width="${W}" height="${H}" fill="#fcfcf8" rx="6"/>
    ${zones}${edgesSvg}${nodesSvg}
  </svg>`;
}

// ---------------------------------------------------------------------------
// 2. Three Visual Concept Bridge Diagrams (Replacing Prose Explanations)
// ---------------------------------------------------------------------------
export function renderBridgeStatInferenceSVG() {
  return `<svg viewBox="0 0 420 220" class="lab-svg" role="img" aria-label="总体参数与样本统计量推断闭环图">
    <rect width="420" height="220" fill="#fcfcf8" rx="6"/>
    <defs>
      <marker id="b1-a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0,1.5 L9,5 L0,8.5 z" fill="${C.navy}"/></marker>
      <marker id="b1-p" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M0,1.5 L9,5 L0,8.5 z" fill="${C.purple}"/></marker>
    </defs>
    <rect x="22" y="26" width="142" height="72" rx="8" fill="${C.navyBg}" stroke="${C.navy}" stroke-width="1.5"/>
    <text x="93" y="52" text-anchor="middle" font-size="13" font-weight="700" fill="${C.navy}">未知总体参数</text>
    <text x="93" y="74" text-anchor="middle" font-size="11" fill="${C.ink}">均值 μ · 方差 σ² · 比例 π</text>
    <text x="93" y="90" text-anchor="middle" font-size="9.5" fill="${C.muted}">固定常数 · 不可穷举</text>

    <rect x="256" y="26" width="142" height="72" rx="8" fill="${C.greenBg}" stroke="${C.green}" stroke-width="1.5"/>
    <text x="327" y="52" text-anchor="middle" font-size="13" font-weight="700" fill="${C.green}">样本统计量</text>
    <text x="327" y="74" text-anchor="middle" font-size="11" fill="${C.ink}">均值 x̄ · 标准差 s · 比例 p</text>
    <text x="327" y="90" text-anchor="middle" font-size="9.5" fill="${C.muted}">随机变量 · 如题 1.2 的 800元</text>

    <path d="M168,54 Q210,36 250,54" fill="none" stroke="${C.navy}" stroke-width="1.8" marker-end="url(#b1-a)"/>
    <text x="210" y="37" text-anchor="middle" font-size="10" font-weight="700" fill="${C.navy}">随机抽样</text>

    <rect x="115" y="138" width="190" height="62" rx="8" fill="${C.purpleBg}" stroke="${C.purple}" stroke-width="1.5"/>
    <text x="210" y="162" text-anchor="middle" font-size="12.5" font-weight="700" fill="${C.purple}">统计推断引擎（t / χ² / Z）</text>
    <text x="210" y="182" text-anchor="middle" font-size="10.5" fill="${C.ink}">置信区间 CI（范围） ⇄ 假设检验 p（真伪）</text>

    <path d="M327,100 Q320,152 308,162" fill="none" stroke="${C.purple}" stroke-width="1.8" marker-end="url(#b1-p)"/>
    <path d="M112,162 Q92,150 93,104" fill="none" stroke="${C.purple}" stroke-width="1.8" marker-end="url(#b1-p)"/>
    <text x="48" y="144" text-anchor="middle" font-size="10" font-weight="700" fill="${C.purple}">反推总体</text>
  </svg>`;
}

export function renderBridgeDualitySVG() {
  return `<svg viewBox="0 0 420 220" class="lab-svg" role="img" aria-label="线性规划强对偶与整数规划对偶间隙对比图">
    <rect width="420" height="220" fill="#fcfcf8" rx="6"/>
    <!-- Left: LP Strong Duality -->
    <rect x="16" y="20" width="184" height="184" rx="8" fill="${C.greenBg}" fill-opacity="0.65" stroke="${C.green}" stroke-width="1.2"/>
    <text x="108" y="42" text-anchor="middle" font-size="12.5" font-weight="700" fill="${C.green}">连续线性规划（强对偶）</text>
    <rect x="30" y="56" width="156" height="36" rx="5" fill="#fff" stroke="${C.green}"/>
    <text x="108" y="78" text-anchor="middle" font-size="11" font-weight="600" fill="${C.ink}">原问题 P：最优产量 x*</text>
    <text x="108" y="112" text-anchor="middle" font-size="12" font-weight="700" fill="${C.green}">z_LP* = w_LP*（零间隙）</text>
    <rect x="30" y="126" width="156" height="36" rx="5" fill="#fff" stroke="${C.green}"/>
    <text x="108" y="148" text-anchor="middle" font-size="11" font-weight="600" fill="${C.ink}">对偶 D：影子价格 y*</text>
    <text x="108" y="186" text-anchor="middle" font-size="10" fill="${C.muted}">例 2.2：14×3 + 12×4 = 90 阈值</text>

    <!-- Right: IP Duality Gap -->
    <rect x="218" y="20" width="186" height="184" rx="8" fill="${C.purpleBg}" fill-opacity="0.7" stroke="${C.purple}" stroke-width="1.2"/>
    <text x="311" y="42" text-anchor="middle" font-size="12.5" font-weight="700" fill="${C.purple}">整数规划（强对偶失效）</text>
    <!-- Number line -->
    <line x1="240" y1="112" x2="384" y2="112" stroke="${C.ink}" stroke-width="1.8"/>
    <circle cx="256" cy="112" r="5.5" fill="${C.navy}"/>
    <text x="256" y="96" text-anchor="middle" font-size="10.5" font-weight="700" fill="${C.navy}">w_IP*=48</text>
    <circle cx="308" cy="112" r="5" fill="${C.green}"/>
    <text x="308" y="136" text-anchor="middle" font-size="10" font-weight="700" fill="${C.green}">z_LP*=48.42</text>
    <circle cx="366" cy="112" r="5.5" fill="${C.red}"/>
    <text x="366" y="96" text-anchor="middle" font-size="10.5" font-weight="700" fill="${C.red}">z_IP*=50</text>
    <line x1="256" y1="68" x2="366" y2="68" stroke="${C.red}" stroke-width="1.6" stroke-dasharray="4 3"/>
    <text x="311" y="63" text-anchor="middle" font-size="10.5" font-weight="700" fill="${C.red}">对偶间隙 Δ = 2（题 6.1）</text>
    <text x="311" y="168" text-anchor="middle" font-size="10" fill="${C.ink}">报告 CFLP 整性间隙 = 15.0%</text>
    <text x="311" y="186" text-anchor="middle" font-size="10" fill="${C.muted}">不可对 LP 松弛简单取整</text>
  </svg>`;
}

export function renderBridgeReportFlowSVG() {
  return `<svg viewBox="0 0 420 220" class="lab-svg" role="img" aria-label="课程报告统计驱动优化闭环数据流图">
    <rect width="420" height="220" fill="#fcfcf8" rx="6"/>
    <defs>
      <marker id="b3-a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,1.5 L9,5 L0,8.5 z" fill="${C.purple}"/></marker>
    </defs>
    <rect x="16" y="22" width="114" height="72" rx="7" fill="${C.navyBg}" stroke="${C.navy}" stroke-width="1.3"/>
    <text x="73" y="45" text-anchor="middle" font-size="11.5" font-weight="700" fill="${C.navy}">10 省市数据</text>
    <text x="73" y="64" text-anchor="middle" font-size="10" fill="${C.ink}">GDP · 人均收入</text>
    <text x="73" y="80" text-anchor="middle" font-size="9.5" fill="${C.muted}">2023 统计公报</text>

    <rect x="154" y="22" width="114" height="72" rx="7" fill="${C.purpleBg}" stroke="${C.purple}" stroke-width="1.3"/>
    <text x="211" y="45" text-anchor="middle" font-size="11.5" font-weight="700" fill="${C.purple}">统计验证</text>
    <text x="211" y="64" text-anchor="middle" font-size="10" fill="${C.ink}">ANOVA p=0.018</text>
    <text x="211" y="80" text-anchor="middle" font-size="9.5" fill="${C.muted}">OLS R²=85.9%</text>

    <rect x="292" y="22" width="112" height="72" rx="7" fill="${C.amberBg}" stroke="${C.amber}" stroke-width="1.3"/>
    <text x="348" y="45" text-anchor="middle" font-size="11.5" font-weight="700" fill="${C.amber}">需求预测 Dⱼ</text>
    <text x="348" y="64" text-anchor="middle" font-size="10" fill="${C.ink}">2,047.3 万吨/年</text>
    <text x="348" y="80" text-anchor="middle" font-size="9.5" fill="${C.muted}">粤苏浙占 58.3%</text>

    <line x1="130" y1="58" x2="150" y2="58" stroke="${C.purple}" stroke-width="1.8" marker-end="url(#b3-a)"/>
    <line x1="268" y1="58" x2="288" y2="58" stroke="${C.purple}" stroke-width="1.8" marker-end="url(#b3-a)"/>
    <path d="M348,94 L348,116 L210,116 L210,128" fill="none" stroke="${C.purple}" stroke-width="1.8" marker-end="url(#b3-a)"/>

    <rect x="26" y="132" width="368" height="70" rx="8" fill="${C.greenBg}" stroke="${C.green}" stroke-width="1.5"/>
    <text x="210" y="155" text-anchor="middle" font-size="12.5" font-weight="700" fill="${C.green}">5 枢纽 × 10 省市 CFLP 混合整数规划（MILP）</text>
    <text x="210" y="175" text-anchor="middle" font-size="11" fill="${C.ink}">基准：京沪穗汉 4 枢纽（7.96 亿 · 244.8 km）</text>
    <text x="210" y="192" text-anchor="middle" font-size="10.5" font-weight="700" fill="${C.purple}">需求 +15% → 启用重庆第 5 枢纽（平均运距 −12.6%）</text>
  </svg>`;
}

// ---------------------------------------------------------------------------
// 3. Dedicated Visual Diagrams for Pure-Concept Statistics Problems (1.1, 1.2, 3.2)
// ---------------------------------------------------------------------------
export function renderProbStat11SVG() {
  const levels = [
    { y: 158, w: 390, col: '#e7eef6', bd: C.navy,   lbl: '定类 Nominal',   ex: '性别（男/女）',             ops: '仅计数 / 众数' },
    { y: 114, w: 330, col: '#edf4f0', bd: C.green,  lbl: '定序 Ordinal',   ex: '五级文字满意度',             ops: '+ 排序 / 中位数' },
    { y: 70,  w: 270, col: '#fdf3e3', bd: C.amber,  lbl: '定距 Interval',  ex: '0–10 打分满意度',            ops: '+ 加减 / 均值标准差' },
    { y: 26,  w: 210, col: '#f3e9f5', bd: C.purple, lbl: '定比 Ratio',     ex: '年龄 · 汽车产量（绝对零点）', ops: '+ 乘除倍数运算' },
  ];
  return `<svg viewBox="0 0 430 206" class="lab-svg" role="img" aria-label="题 1.1 四级数据计量尺度信息阶梯图">
    <rect width="430" height="206" fill="#fcfcf8" rx="6"/>
    ${levels.map(l => `
      <rect x="20" y="${l.y}" width="${l.w}" height="36" rx="6" fill="${l.col}" stroke="${l.bd}" stroke-width="1.3"/>
      <text x="32" y="${l.y + 15}" font-size="11" font-weight="700" fill="${l.bd}">${l.lbl}</text>
      <text x="32" y="${l.y + 29}" font-size="10" fill="${C.ink}">${l.ex}</text>
      <text x="${20 + l.w - 10}" y="${l.y + 22}" text-anchor="end" font-size="9.5" font-weight="600" fill="${C.muted}">${l.ops}</text>
    `).join('')}
    <text x="412" y="48" text-anchor="end" font-size="9.5" font-weight="700" fill="${C.purple}">信息量 ↑</text>
  </svg>`;
}

export function renderProbStat12SVG() {
  return `<svg viewBox="0 0 430 200" class="lab-svg" role="img" aria-label="题 1.2 网购调查总体与样本概念对照图">
    <rect width="430" height="200" fill="#fcfcf8" rx="6"/>
    <circle cx="122" cy="100" r="76" fill="${C.navyBg}" stroke="${C.navy}" stroke-width="1.6" stroke-dasharray="5 3"/>
    <text x="122" y="50" text-anchor="middle" font-size="12" font-weight="700" fill="${C.navy}">研究总体</text>
    <text x="122" y="68" text-anchor="middle" font-size="10" fill="${C.ink}">全体网购消费者</text>
    <rect x="66" y="84" width="112" height="58" rx="6" fill="#fff" stroke="${C.navy}"/>
    <text x="122" y="103" text-anchor="middle" font-size="10.5" font-weight="700" fill="${C.navy}">关心参数（未知）</text>
    <text x="122" y="120" text-anchor="middle" font-size="10" fill="${C.ink}">月均花费 μ</text>
    <text x="122" y="134" text-anchor="middle" font-size="10" fill="${C.ink}">原因比例 π</text>

    <line x1="202" y1="92" x2="246" y2="92" stroke="${C.green}" stroke-width="2"/>
    <text x="224" y="84" text-anchor="middle" font-size="9.5" font-weight="700" fill="${C.green}">抽样调查</text>

    <rect x="250" y="36" width="160" height="128" rx="8" fill="${C.purpleBg}" stroke="${C.purple}" stroke-width="1.5"/>
    <text x="330" y="58" text-anchor="middle" font-size="12" font-weight="700" fill="${C.purple}">样本观测结果</text>
    <text x="330" y="86" text-anchor="middle" font-size="11" font-weight="700" fill="${C.ink}">x̄ = 800 元</text>
    <text x="330" y="103" text-anchor="middle" font-size="10" fill="${C.purple}">→ 属于「统计量」</text>
    <line x1="270" y1="118" x2="390" y2="118" stroke="#d8bedf"/>
    <text x="330" y="136" text-anchor="middle" font-size="10.5" font-weight="600" fill="${C.ink}">原因：“价格便宜”</text>
    <text x="330" y="152" text-anchor="middle" font-size="10" fill="${C.green}">→ 分类变量（定类）</text>
  </svg>`;
}

export function renderProbStat32SVG() {
  const sx = p => 48 + p * 340;
  return `<svg viewBox="0 0 430 190" class="lab-svg" role="img" aria-label="题 3.2 两组总体比例置信区间宽度对比图">
    <rect width="430" height="190" fill="#fcfcf8" rx="6"/>
    <!-- Axis 0 to 1 -->
    <line x1="48" y1="148" x2="388" y2="148" stroke="${C.muted}" stroke-width="1.2"/>
    ${[0, 0.2, 0.4, 0.6, 0.8, 1.0].map(v => `
      <line x1="${sx(v)}" y1="24" x2="${sx(v)}" y2="148" stroke="#e5e8df" stroke-dasharray="3 3"/>
      <text x="${sx(v)}" y="166" text-anchor="middle" font-size="10" fill="${C.muted}">${Math.round(v * 100)}%</text>
    `).join('')}

    <!-- (1) n=44, 99% CI [0.3159, 0.7041] -->
    <line x1="${sx(0.3159)}" y1="58" x2="${sx(0.7041)}" y2="58" stroke="${C.amber}" stroke-width="6" stroke-linecap="round"/>
    <circle cx="${sx(0.51)}" cy="58" r="5.5" fill="${C.red}" stroke="#fff" stroke-width="1.5"/>
    <text x="${sx(0.51)}" y="42" text-anchor="middle" font-size="10.5" font-weight="700" fill="${C.amber}">(1) n=44, 99% CI: [31.6%, 70.4%]（宽 38.8%）</text>

    <!-- (2) n=300, 95% CI [0.7765, 0.8635] -->
    <line x1="${sx(0.7765)}" y1="110" x2="${sx(0.8635)}" y2="110" stroke="${C.purple}" stroke-width="6" stroke-linecap="round"/>
    <circle cx="${sx(0.82)}" cy="110" r="5.5" fill="${C.purple}" stroke="#fff" stroke-width="1.5"/>
    <text x="${sx(0.70)}" y="95" text-anchor="middle" font-size="10.5" font-weight="700" fill="${C.purple}">(2) n=300, 95% CI: [77.7%, 86.4%]（宽 8.7%）</text>
    <text x="218" y="182" text-anchor="middle" font-size="10" fill="${C.ink}">样本量增至 6.8 倍 + 95% 置信度 → 估计精度提升 4.5 倍</text>
  </svg>`;
}
