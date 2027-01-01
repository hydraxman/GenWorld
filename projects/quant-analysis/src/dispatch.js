import { solveCFLP } from './solvers.js';

const $ = id => document.getElementById(id);
const fmt = (x, digits = 2) => x.toLocaleString('zh-CN', {
  minimumFractionDigits: digits, maximumFractionDigits: digits,
});
const chapters = [
  ['读地图', '重庆要不要多开一座仓？', '你管一家快递公司。先看看十个地区的货量。上海人均收入高，广东人多。咱们假设，大家的总收入越高，包裹就越多。'],
  ['选站点', '多开一站，反而更省？', '从广州送货去重庆要跑 1,208.1 公里。多开一座仓，路费少了，租金也来了。试着选出全年最省钱的开法，每条线最多跑 1,500 公里。'],
  ['算回本', '再多送多少货，开仓才不亏？', '重庆的货改在本地发，每吨省 39.43 元。新站每年要花 3,900 万元。拖动滑块，让省下的钱刚好够付这笔开销。'],
  ['迎旺季', '今年要多送 15% 的货', '上海站已经满负荷了。试着打开重庆站，看看地图上哪条线消失了。哪个站少干了活？选好最省钱的开法，再算一遍账。'],
  ['限距离', '一趟最多只能跑 900 公里', '货量回到原来的水平。武汉到重庆要跑 925.2 公里，超了 25.2 公里。哪怕货没变多，也得想办法把它送到。'],
  ['自由推演', '换成你的生意，怎么开仓？', '自己定货量和最远能跑的距离。试试把上限调到 925 公里，再多放宽 1 公里。只差这么一点，武汉就能接手重庆的货。'],
];
const layers = {
  2: ['地区 GDP', '亿元'], 3: ['人均 GDP', '元'], 4: ['人均可支配收入', '元'],
  5: ['推算人口', '万人'], 6: ['模拟货量', '万吨/年'],
};
const codes = ['BJ','SH','TJ','JS','ZJ','GD','FJ','HB','CQ','NM'];
const hubRows = [0, 1, 5, 7, 8];
const offsets = [[-14,-27],[23,5],[25,2],[-23,-21],[23,31],[-25,32],[25,14],[-12,58],[-27,10],[-36,55]];
const cleared = new Set();
const fourStations = 15; // Bits in dataset order: 北京、上海、广州、武汉、重庆.
const allStations = 31;
let cfg, rows, paths, points, plans, optimum, score, demand;
let stage, selected, mask, frame = -1, timer;
let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;

async function load(name) {
  const res = await fetch(`data/${name}.json`);
  if (!res.ok) throw Error(`${name}: HTTP ${res.status}`);
  return res.json();
}

function start(n, scene) {
  stage = n;
  selected = scene?.region ?? (n ? 8 : 1);
  mask = scene?.mask ?? (n === 1 ? 7 : fourStations);
  $('title').textContent = scene?.title ?? chapters[n][1];
  $('story').textContent = scene?.story ?? chapters[n][2];
  $('growth').max = n === 2 ? 6 : 30;
  $('growth').value = scene?.growth ?? (n === 3 ? 15 : 0);
  $('radius').value = n === 4 ? 900 : 1500;
  $('layer').value = scene?.layer ?? (n ? 6 : 4);
  $('controls').hidden = !n || !!scene;
  $('switches').hidden = n === 2;
  $('volume').hidden = ![2,5].includes(n);
  $('distance').hidden = n !== 5;
  $('actions').hidden = !n || !!scene;
  $('guess').hidden = !!n || !!scene;
  $('check').textContent = n === 2 ? '核对答案' : '检查我的开法';
  $('hint').textContent = n === 2 ? '看怎么算' : '看看最省的开法';
  $('prev').disabled = !n;
  $('player').hidden = !scene;
  document.querySelector('.move').hidden = !!scene;
  $('tour').textContent = scene ? '我来试试' : '看故事 · 84 秒';
  refresh();
}

function progress() {
  document.querySelectorAll('nav button').forEach((button,i) => {
    button.setAttribute('aria-current', i === stage ? 'step' : 'false');
    button.classList.toggle('done', cleared.has(i));
    button.setAttribute('aria-label', chapters[i][0] + (cleared.has(i) ? '，已过关' : ''));
  });
  $('next').textContent = stage === 5 ? `回到开场 · 已过 ${cleared.size}/5 关` :
    `${cleared.has(stage) ? '下一步' : '跳到'} · ${chapters[stage+1][0]}`;
}

function calculate() {
  const scale = 1 + Number($('growth').value)/100;
  const radius = Number($('radius').value);
  demand = cfg.demand_base.map(v => v*scale);
  plans = Array.from({length: allStations}, (_,i) => ({
    mask: i+1, ...solveCFLP(cfg, scale, radius, i+1),
  }));
  optimum = plans.filter(p => p.feasible).sort((a,b) => a.totalCost-b.totalCost)[0];
  if (stage === 2) mask = optimum.mask;
  score = plans[mask-1];
  $('growthVal').textContent = `+${fmt(scale*100-100)}%`;
  $('radiusVal').textContent = `${fmt(radius,0)} 公里`;
  for (const button of $('hubs').children) {
    button.setAttribute('aria-pressed', Boolean(mask & (1 << button.dataset.hub)));
  }
}

function missedRegions(bits) {
  return cfg.regions.filter((_,j) => !cfg.hubs.some((_,i) =>
    (bits & (1<<i)) && cfg.dist_mat[i][j] <= Number($('radius').value)));
}

function reason(bits) {
  if (!bits) return '还没开站，点站名开一座仓';
  const missed = missedRegions(bits);
  if (missed.length) return `${missed.join('、')}收不到货`;
  const capacity = cfg.U_hub.reduce((s,v,i) => bits & (1<<i) ? s+v : s, 0);
  const shortage = demand.reduce((a,b) => a+b,0) - capacity;
  return shortage > 0 ? `还有 ${fmt(shortage)} 万吨没地方处理` : '能送到的站忙不过来';
}

function route(i, j, tons) {
  const [x,y] = points[hubRows[i]], [a,b] = points[j];
  const d = `M${x},${y} Q${(x+a)/2+(b-y)*.22},${(y+b)/2-(a-x)*.22} ${a},${b}`;
  const width = 1.7 + Math.sqrt(tons)/5;
  const label = `${cfg.hubs[i]} → ${cfg.regions[j]} · ${fmt(tons)} 万吨`;
  return `<g class="route ${selected===j?'focus':''}" data-region="${j}"><title>${label}</title>
    <path d="${d}" stroke="#102a2b" stroke-width="${width+3}" opacity=".65"/>
    <path d="${d}" stroke="currentColor" stroke-width="${width}"/>
    <circle r="5" fill="white" stroke="#143432" stroke-width="1.5">
      <animateMotion path="${d}" dur="${1.4+cfg.dist_mat[i][j]/300}s" repeatCount="indefinite"/>
    </circle></g>`;
}

function shipment() {
  const to = cfg.regions[selected];
  const from = cfg.hubs.flatMap((name,i) => {
    const tons = score.x[i][selected];
    if (tons < 1e-6) return [];
    const distance = cfg.dist_mat[i][selected];
    const price = Math.round((cfg.proc_cost[i] + distance * .045) * 100) / 100;
    return [{name, tons, distance, price}];
  });
  const details = from.map(({name, tons}) => `${name}发货 ${fmt(tons)} 万吨`).join(' ＋ ');
  const lines = from.map(({name, distance, price},i) =>
    `<text x="15" y="${56+29*i}">${name} · ${fmt(distance,1)} 公里 · ${fmt(price)} 元/吨</text>`).join('');
  return {
    details,
    label: `<g class="manifest" transform="translate(18 12)" pointer-events="none">
      <rect width="309" height="${42+29*from.length}" rx="6" fill="#082525" fill-opacity=".94"/>
      <text x="15" y="26">送到${to}的货</text>${lines}</g>`,
  };
}

function setMotion() {
  if (paused) $('map').pauseAnimations(); else $('map').unpauseAnimations();
  $('motion').textContent = paused ? '播放货流' : '暂停货流';
}

function drawMap(values) {
  const [name,unit] = layers[$('layer').value];
  const lo = Math.min(...values), hi = Math.max(...values);
  $('legend').innerHTML = `${fmt(lo,0)}<i></i>${fmt(hi,0)} ${unit}`;
  codes.forEach((code,j) => {
    const v = (values[j]-lo)/(hi-lo);
    $(`area-${code}`).style.fill = `rgb(${30+123*v} ${96+139*v} ${91+107*v})`;
  });
  let parts = `<path d="${paths[codes[selected]]}" fill="none" stroke="#ffecb6" stroke-width="2.8" pointer-events="none"/>`;
  const shipping = stage && score?.feasible;
  const shipmentInfo = shipping ? shipment() : null;
  const missed = stage && !shipping ? missedRegions(mask) : [];
  if (shipping) {
    score.x.forEach((flows,i) => flows.forEach((tons,j) => {
      if (tons > 1e-6 && hubRows[i] !== j) parts += route(i,j,tons);
    }));
  }
  if (stage && +$('radius').value < cfg.dist_mat[3][8]) {
    parts += `<path d="M397 350L225 376" stroke="#ff906f" stroke-width="3" stroke-dasharray="7 6"/>
      <text x="196" y="312" class="blocked">武汉线超出 ${fmt(cfg.dist_mat[3][8]-$('radius').value,1)} 公里</text>`;
  }
  points.forEach(([x,y],j) => {
    const [dx,dy] = offsets[j], hub = hubRows.indexOf(j);
    const open = stage && hub>=0 && (mask & (1<<hub));
    const compare = !stage && (j === 1 || j === 5);
    const label = open && rows[j][0] !== cfg.hubs[hub] ? `${cfg.hubs[hub]}站` : rows[j][0];
    parts += `<g data-region="${j}" transform="translate(${x},${y})">
      <title>${rows[j][0]} · ${fmt(values[j])} ${unit}</title>
      ${selected===j?'<circle r="21" fill="none" stroke="#ffecb6" stroke-width="2.5"/>':''}
      ${open?'<use href="#warehouse" x="-15" y="-15" width="30" height="30"/>':
        `<circle r="7" fill="${missed.includes(rows[j][0])?'#ff906f':'white'}" stroke="#102a2b" stroke-width="3"/>`}
      ${compare ? `<path d="${j===1?'M10 -5l33 -45h105':'M-10 1l-36 14h-121'}" fill="none" stroke="#fff0ce" stroke-width="1.6"/>
        <text class="place" x="${j===1?47:-50}" y="${j===1?-60:5}" text-anchor="${j===1?'start':'end'}">${label}</text>
        <text class="amount" x="${j===1?47:-50}" y="${j===1?-20:46}" text-anchor="${j===1?'start':'end'}">${fmt(values[j], +$('layer').value===6?2:0)}</text>` :
        `<text x="${dx}" y="${dy}" text-anchor="${dx<0?'end':'start'}">${label}</text>`}
      </g>`;
  });
  parts += `<g class="key" transform="translate(548,525)" pointer-events="none">
    <rect x="-12" y="-24" width="211" height="98" rx="6" fill="#0e2a2b" opacity=".93"/>
    <rect x="0" y="-10" width="20" height="13" fill="#274644"/><text x="31">未纳入的地区</text>
    ${stage ? `<use href="#warehouse" x="-1" y="13" width="20" height="20"/><text x="31" y="29">开着的分拨站</text>
      <path d="M0 54H20" stroke="#ffcf74" stroke-width="4"/><text x="31" y="59">跨区送货路线</text>` :
    '<circle cx="10" cy="23" r="5" fill="white"/><text x="31" y="29">收货地点</text><text y="59">颜色越亮，数值越大</text>'}
  </g>`;
  $('overlay').innerHTML = parts + (shipmentInfo?.label ?? '');
  $('motion').hidden = !shipping;
  setMotion();
  $('info').innerHTML = `<strong>${name} ${fmt(values[selected], unit === '元' ? 0 : 2)} ${unit}</strong><br>` +
    (stage ? (shipmentInfo?.details ?? '当前方案送不齐货') :
      `人口约 ${fmt(rows[selected][5],0)} 万人 · 年货量 ${fmt(demand[selected])} 万吨`);
}

function bar(pct) {
  return `<i><em style="width:${Math.min(100,pct)}%"></em></i>`;
}

function breakEvenChart() {
  const four = plans[fourStations-1], five = plans[allStations-1];
  const diff = five.totalCost-four.totalCost;
  const y = amount => 63 - .46*amount;
  const x = g => 18 + 54*g;
  const cost = g => 3900 - 39.43*96.64*(1+g/100);
  return `<div class="bill">开重庆站，全年${diff>0?'多花':'省下'} <strong>${fmt(Math.abs(diff))}</strong> 万元</div>
    <div class="pair"><span>重庆一年收货</span><b>${fmt(demand[8])} 万吨</b></div>
    <div class="pair"><span>每年省下的运费和分拣费</span><b>${fmt(3900-diff)} 万元</b></div>
    <div class="pair"><span>每年新增的固定开销</span><b>3,900 万元</b></div>
    <svg viewBox="0 0 360 158" role="img" aria-label="横轴是货量增长率，直线和虚线相交时两种开法一样贵">
      <path stroke="#80988b" stroke-dasharray="4 4" d="M18 63H342"/>
      <path stroke="#195c48" stroke-width="3" d="M18 ${y(cost(0))}L342 ${y(cost(6))}"/>
      <path stroke="#a65118" d="M${x(+$('growth').value)} ${y(diff)}V135" stroke-dasharray="3 3"/>
      <circle cx="${x(+$('growth').value)}" cy="${y(diff)}" r="6" fill="#b45309" stroke="white" stroke-width="2"/>
      <g font-size="12" fill="#374940"><text x="160" y="29">虚线上方：开仓多花钱</text>
        <text x="288" y="56">打平</text><text x="18" y="106">虚线下方：开仓省钱</text>
        ${[0,1,2,3,4,5,6].map(g=>`<text text-anchor="middle" x="${x(g)}" y="151">${g}%</text>`).join('')}
      </g></svg>
    <small>地图显示更省钱的开法。四站一年花 ${fmt(four.totalCost)} 万元，五站花 ${fmt(five.totalCost)} 万元。</small>`;
}

function draw() {
  const k = +$('layer').value;
  const values = k === 6 ? demand : rows.map(row => row[k]);
  $('region').value = selected;
  drawMap(values);
  if (!stage) {
    $('chart').innerHTML = `<div class="pair"><b>${layers[k][0]}排名</b><small>单位：${layers[k][1]}</small></div>` +
      values.map((v,j) => ({v,j})).sort((a,b) => b.v-a.v).map(({v,j}) =>
        `<button class="bar" aria-pressed="${j===selected}" data-region="${j}"><span>${rows[j][0]}</span>${bar(100*v/Math.max(...values))}${fmt(v, k===6?2:0)}</button>`).join('');
  } else if (stage === 2) {
    $('chart').innerHTML = breakEvenChart();
  } else if (score?.feasible) {
    $('chart').innerHTML = `<div class="bill">一年花 <strong>${fmt(score.totalCost)}</strong> 万元</div>
      <div class="pair"><span>开站固定费</span><b>${fmt(score.fixedCost)} 万元</b></div>
      <div class="pair"><span>分拣费和运费</span><b>${fmt(score.varCost)} 万元</b></div>
      <div class="pair"><span>每吨货平均跑</span><b>${fmt(score.avgDistKm)} 公里</b></div>
      <div class="pair"><b>各站有多忙？</b><small>100% 就是满了</small></div>` +
      cfg.hubs.map((h,i) => `<div class="bar ${score.utilization[i]>.999999?'full':''}"><span>${h}</span>${bar(score.utilization[i]*100)}${score.y[i]?fmt(score.utilization[i]*100,1)+'%':'未开站'}</div>`).join('');
  } else {
    $('chart').innerHTML = `<div class="blocked"><strong>${reason(mask)}</strong>
      <p>${+$('radius').value<cfg.dist_mat[3][8] && !(mask&16) ? '武汉是离重庆最近的外地站，也超出了距离限制。试试打开重庆站。' : '增加一个站试试。翻开下面的账本，可以看到每个站能处理多少货、离各地有多远。'}</p></div>`;
  }
  if ($('ledger').open) ledger();
}

function ledger() {
  function table(title, headers, lines) {
    return `<h3>${title}</h3><div class="scroll" tabindex="0"><table>
      <thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead>
      <tbody>${lines.map(line=>`<tr>${line.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>`;
  }
  const records = rows.map(([name,group,gdp,per,income,pop,tons],j) =>
    [name,group,fmt(gdp),fmt(per,1),fmt(income,0),fmt(pop),fmt(tons),fmt(demand[j])]);
  const sorted = [...plans].sort((a,b) => (a.totalCost ?? Infinity) - (b.totalCost ?? Infinity));
  $('tables').innerHTML = `
    <h3>第一笔账：大家一年会买多少东西？</h3>
    <p>题里没有快递订单。我们先用地区 GDP 除以人均 GDP 估算人口，再乘以人均可支配收入，算出当地居民一年的总收入。这里假设每 1 亿元收入对应 80 吨货。比如广东约有 62,432 亿元收入，折合 499.46 万吨货。</p>` +
    table('十地区的经济数据和模拟货量',['地区','分组','GDP / 亿元','人均 GDP / 元','人均收入 / 元','人口 / 万人','原货量 / 万吨','当前 / 万吨'], records) +
    `<p>换算公式：基准货量（万吨）＝ GDP（亿元）÷ 人均 GDP（元）× 人均收入（元）× 0.008。各地先保留两位小数，再乘以相同的增长倍数。</p>
    <p>十个地区里，人均 GDP 高的地方，人均收入通常也高。可建仓还要看有多少人买东西。想看这些数字的分布和回归分析，可以去<a href="index.html#report">定量分析实验室</a>。</p>
    <h3>第二笔账：开仓要花钱，多跑路也要花钱</h3>
    <p>运一吨货，每公里花 0.045 元，再加上出发站的分拣费。从武汉发到重庆，一吨花 14.50 ＋ 925.2 × 0.045 ≈ 56.13 元。在重庆本地发，一吨花 14.00 ＋ 60 × 0.045 ＝ 16.70 元。相差 39.43 元。</p>` +
    table('每个站能处理多少货，到各地有多远（公里）',['站点','固定费 / 万元','年容量 / 万吨','分拣费 / 元每吨',...cfg.regions],
      cfg.hubs.map((h,i)=>[h,cfg.F_hub[i],cfg.U_hub[i],cfg.proc_cost[i],...cfg.dist_mat[i]])) +
    (stage && score?.feasible ? table('你的发货单（万吨/年）',['发货站',...cfg.regions],
      score.x.map((r,i)=>[cfg.hubs[i],...r.map(v=>v>1e-6?fmt(v,3):'—')])) : '') +
    `<h3>最后算总账：哪种开法最便宜？</h3>
    <p>五个站各有开和关两种选择。去掉全关，还剩 2⁵ − 1 ＝ 31 种开法。每种开法都要送齐所有货，每条线最多跑 ${fmt(+$('radius').value,0)} 公里，每站的货不能超过容量。一地的货可以由两站分着送。</p>
    <p>电脑给每种开法找出最省钱的送法，再加上各站固定费。每吨费用先保留两位小数，全年总费用用未舍入的总数比较。</p>` +
    table(`共 ${sorted.filter(p=>p.feasible).length} 种能送齐所有货`,['开了哪些站','每年花费 / 万元','每吨平均运距 / 公里'],
      sorted.map(p=>[(stage && p.mask===mask?'<b>当前 · </b>':'')+cfg.hubs.filter((_,i)=>p.mask&(1<<i)).join('、'),
        p.feasible?fmt(p.totalCost):reason(p.mask),p.feasible?fmt(p.avgDistKm):'—'])) +
    `<p><a href="data/regions_2023.csv" download>下载十地区 CSV</a>　<a href="data/hub_distance_matrix.csv" download>下载站点和距离 CSV</a></p>`;
}

function refresh() {
  $('result').textContent = '';
  calculate();
  progress();
  draw();
}

function act(button) {
  let win = false;
  let feedback;
  if (!stage) {
    win = button.dataset.guess === '5';
    $('layer').value = 6;
    selected = +button.dataset.guess;
    feedback = `${win?'猜对了！':'是广东。'}广东人口约为上海的五倍。按每亿元收入折算 80 吨货，广东一年发 499.46 万吨，上海发 168.03 万吨。`;
  } else if (stage === 2) {
    const point = (3900/(39.43*96.64)-1)*100;
    win = button.id === 'check' && Math.abs(+$('growth').value-point)<=.05;
    feedback = win || button.id === 'hint'
      ? `${win?'过关！':''}3,900 ÷ 39.43 ≈ 98.91 万吨。重庆现在有 96.64 万吨，再多 2.27 万吨，约涨 ${fmt(point)}%，两种开法就差不多一样贵。`
      : plans[30].totalCost>plans[14].totalCost?'省下的钱还不够付开仓费，向右挪一点。':'已经有得赚了，往左调，找刚好打平的位置。';
  } else if (button.id === 'hint') {
    mask = optimum.mask;
    calculate();
    feedback = `已改成最省的开法：${optimum.selectedHubs.join('、')}。点“检查我的开法”看看原因。`;
  } else if (!score?.feasible) {
    feedback = '还有货没送到。先找到下面列出的问题，再调整站点。';
  } else {
    const loss = score.totalCost-optimum.totalCost;
    win = loss < 1e-6;
    const four = plans[14], five = plans[30];
    if (!win) {
      feedback = `能送齐！每年还可以少花 ${fmt(loss)} 万元。${optimum.selectedHubs.length>score.selectedHubs.length?'多开一座站，试试能省多少路费。':'试试换个开法，或翻开下面的账本比一比。'}`;
    } else if (!four.feasible) {
      feedback = '重庆站必须开。连最近的武汉站都太远了，再便宜也送不到。';
    } else {
      const addedCost = five.totalCost - four.totalCost;
      feedback = `加开重庆站后，一年${addedCost>0?'多花':'省下'} ${fmt(Math.abs(addedCost))} 万元，每吨货平均少跑 ${fmt((1-five.avgDistKm/four.avgDistKm)*100)}%。${stage===3?'重庆接走了武汉的货，上海站还是满的。':''}`;
    }
    if (win) feedback = (stage===5?'这是最省的开法。':'过关！') + feedback;
  }
  if (win && stage<5) cleared.add(stage);
  $('result').textContent = feedback;
  progress();
  draw();
}

const scenes = [
  {step:0, layer:4, region:1, title:'先看看，货都在哪儿？', story:'你接手了十地的快递生意。上海人均可支配收入 84,834 元，排第一。那它的包裹也最多吗？'},
  {step:0, layer:5, region:5, title:'别忘了数人头', story:'一个人买得多，和一群人买得多，是两回事。看地图，广东人口约为上海的五倍。把人均收入乘上人数，就得到大家的总收入。'},
  {step:0, layer:6, region:5, title:'广东要发的货接近上海的三倍', story:'假设每 1 亿元收入能带来 80 吨货。广东一年约 499 万吨，上海约 168 万吨。广东、江苏、浙江三地就占了全部货量的 58.33%。'},
  {step:1, mask:7, title:'三个站，也能把货送齐', story:'先开北京、上海、广州。重庆的货得从广州送，跑 1,208.1 公里。一年总共要花 84,392.34 万元。'},
  {step:1, title:'加开武汉，反而省了钱', story:'武汉到重庆只要 925.2 公里，还能帮满负荷的上海给福建送货。把 31 种开法都算一遍，四站最省。'},
  {step:2, title:'重庆自己发货呢？', story:'从武汉发，每吨花 56.13 元；本地发，只花 16.70 元。一吨省 39.43 元，乘以 96.64 万吨，还差 89.48 万元才够付新站的固定费。'},
  {step:2, growth:2.35, title:'再多 2.27 万吨就打平了', story:'一年要付 3,900 万元，每吨省 39.43 元。一除就知道，重庆一年有约 98.91 万吨货就够了。也就是比原来多约 2.35%。'},
  {step:3, title:'旺季来了，先不开重庆站', story:'现在各地的货都多了 15%。记住这笔账：四个站一年共花 88,812.16 万元。接下来，货量不变，只加一座仓。'},
  {step:3, mask:31, title:'多开重庆站，一年省 482.09 万元', story:'看地图，武汉到重庆这条线消失了。每吨货平均少跑了 16.03% 的路。武汉轻松了，上海依然满负荷。'},
  {step:4, title:'客户换了规矩', story:'货量回到原来的水平，可每条线最多只能跑 900 公里。武汉超出 25.2 公里，广州更远。原来的四个站送不齐了。'},
  {step:4, mask:31, title:'这次，重庆站非开不可', story:'先看能不能送到，再看值不值得开。能从武汉发货时，货量决定划不划算；限在 900 公里内，重庆就得自己发货。'},
];

function schedule() {
  $('pause').textContent = '暂停';
  timer = setTimeout(() => play(frame+1), 7600);
}

function play(i) {
  clearTimeout(timer);
  if (i === scenes.length) return enter(5);
  frame = i;
  start(scenes[i].step, scenes[i]);
  $('frame').textContent = `${i+1} / ${scenes.length}`;
  $('back').disabled = !i;
  $('forward').textContent = i === scenes.length-1 ? '自己试' : '下一幕';
  schedule();
}

function enter(n) {
  clearTimeout(timer);
  frame = -1;
  start(n);
}

function init(data, outlines) {
  cfg = data.report.cflp;
  rows = data.datasets.regions_2023.rows;
  paths = outlines;
  points = rows.map(r => [390+22*(r[7]-114),314-26*(r[8]-32)]);
  $('terrain').innerHTML = Object.entries(paths).map(([code,d]) => {
    const j = codes.indexOf(code);
    return `<path id="area-${code}" d="${d}" ${j<0?'':`data-region="${j}"`}/>`;
  }).join('');
  $('layer').innerHTML = Object.entries(layers).map(([k,[label]])=>`<option value="${k}">${label}</option>`).join('');
  $('region').innerHTML = cfg.regions.map((r,i)=>`<option value="${i}">${r}</option>`).join('');
  $('hubs').innerHTML = cfg.hubs.map((h,i)=>`<button data-hub="${i}">${h}</button>`).join('');
  $('hubs').onclick = e => {
    const button = e.target.closest('button');
    if (!button) return;
    mask ^= 1<<button.dataset.hub;
    selected = stage === 5 ? hubRows[button.dataset.hub] : 8;
    refresh();
  };
  $('layer').onchange = draw;
  $('tour').onclick = () => frame >= 0 ? enter(stage) : play(0);
  $('back').onclick = () => play(frame-1);
  $('forward').onclick = () => play(frame+1);
  $('pause').onclick = () => {
    if (timer === undefined) return schedule();
    clearTimeout(timer);
    timer = undefined;
    $('pause').textContent = '继续';
  };
  $('region').onchange = () => { selected = +$('region').value; draw(); };
  for (const id of ['chart','map']) $(id).onclick = e => {
    const area = e.target.closest('[data-region]');
    if (area) {
      selected = +area.dataset.region;
      draw();
      if (id==='chart') $(id).querySelector('[aria-pressed=true]').focus({preventScroll:true});
    }
  };
  $('growth').oninput = $('radius').oninput = refresh;
  document.querySelectorAll('[data-nudge]').forEach(button => {
    button.onclick = () => {
      $('growth').stepUp(Number(button.dataset.nudge));
      refresh();
    };
  });
  for (const id of ['actions','guess']) $(id).onclick = e => {
    if (e.target.matches('button')) act(e.target);
  };
  $('ledger').ontoggle = () => { if ($('ledger').open) ledger(); };
  const nav = document.querySelector('nav');
  nav.innerHTML = chapters.map(([name],i) => `<button data-step="${i}"><span>${i+1}</span>${name}</button>`).join('');
  nav.onclick = e => {
    const button = e.target.closest('button');
    if (button) enter(+button.dataset.step);
  };
  $('prev').onclick = () => {
    enter(stage-1);
    window.scrollTo(0,0);
  };
  $('next').onclick = () => {
    enter((stage+1)%chapters.length);
    window.scrollTo(0,0);
  };
  $('reset').onclick = () => { cleared.clear(); enter(0); };
  $('motion').onclick = () => { paused = !paused; setMotion(); };
  enter(0);
  $('loading').hidden = true;
  $('tour').disabled = $('reset').disabled = false;
  document.querySelector('main').hidden = false;
}

Promise.all([load('quant-data'),load('districts')]).then(args => init(...args)).catch(error => {
  $('loading').textContent = `地图加载失败，请刷新重试。${error.message}`;
  console.error(error);
});
