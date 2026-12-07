import { buildICenterRover, loadPlatformMaterials } from '../icenter-rover.js';

const $ = id => document.getElementById(id);

const MODE_INFO = {
  grab: {
    tag: 'GRAB & INVERSE KINEMATICS · 联动演示中',
    title: '抓取与装料：从按键微操到一键逆解',
    g9: '第 9 组「旺仔号」用圆弧夹爪 + 梯形卡口滑轨（上 6mm / 下 10mm）配三连杆夹取小方块，再抬升到 120mm 多孔斜板上方释放，经斜板滑入车尾料斗。团队还写了三套 3-DOF 逆运动学（解析/牛顿雅可比/二分法）实现一键抓取。',
    g37: '第 37 组面向松散砂砾：V1 加长臂配小挖勺导致舵机力矩超限，V2 回归原长臂 + 宽深尖化挖掘机大铲，铲尖削尖降阻、容积翻倍，挖完直接向后倾倒入背斗。',
    specs: [
      ['执行舵机', '021 旋转 · 022/023 俯仰 · 024 夹爪/铲斗'],
      ['常见踩坑', '臂太长力矩过载 / 夹爪变形漏料'],
    ],
  },
  chassis: {
    tag: 'ALL-TERRAIN CHASSIS · 3 锥齿轮差速演示中',
    title: '全地形底盘：摆臂 + 三锥齿轮左右减振',
    g9: '前后 4 个主动总线电机（001–004）负责驱动，4 个转向舵机（011–014）协同转向，中间 2 个从动轮辅助支撑。左右摇臂由车底 3 个啮合锥齿轮联动：一侧爬坡抬起，另一侧压低，车身倾角减半。',
    g37: '与 NASA 摇臂-转向架原理同源：纯机械差速保证六轮持续贴地。装车红线：主动轮顶丝必须对准 D 型电机轴平面，转向舵机先标定 1500 us 中位再装螺钉。',
    specs: [
      ['驱动 / 转向', '4 主动轮 + 2 从动轮 · 4 独立转向舵机'],
      ['装车红线', 'D 型轴顶丝防脱落 · 定期紧固底盘螺丝'],
    ],
  },
  dump: {
    tag: 'DISCHARGE MECHANISM · 翻斗卸料演示中',
    title: '倾倒卸料：克服 3D 打印件静摩擦角',
    g9: '第 9 组车尾料斗由单轴舵机（031）驱动向后翻转，小方块沿 125mm 带护栏尾板滑入收集盒。教训：落料斜板过长易飞溅，且原翻斗单次卸料后需手动维护。',
    g37: '课程 9.20 与第 37 组都曾尝试“斜坡+电动门”，却因 PLA 与沙砾静摩擦角过大卡死。最终版用架空“桌子”避开电池与电路板，靠机械臂伸入背斗底凹槽推举 >90° 彻底卸沙并可自动复位。',
    specs: [
      ['核心难点', 'PLA 表面粗糙导致沙砾静摩擦角过大'],
      ['解法关键', '架空避让电路 + >90° 主动翻转可复位'],
    ],
  },
  bus: {
    tag: 'ESP32 + SINGLE-BUS · 电控与视觉拓展',
    title: '电控总线：一根线串联全车电机与舵机',
    g9: '12V 电池经稳压模块降到 8.4V 供电，ESP32 运行 MicroPython，把串口 Rx/Tx 合并为 115200bps 单总线。第 9 组还接入 MaixCAM Pro 与 Flask/WebSocket 网页，通过 UART2 探索远程图传遥控。',
    g37: '所有总线设备同时收到指令，仅 ID 匹配者动作。安全红线：严禁带电接线、总线严禁连成环状；装好机械臂后务必先通电池再插 USB，否则 360° 舵机会乱转。',
    specs: [
      ['供电与主控', '12V → 8.4V 稳压 · ESP32 (MicroPython)'],
      ['协议格式', '#idPpwmTtime! · 255 仅用于单接改 ID'],
    ],
  },
};

// --- 1. 3D INTERACTIVE WORKBENCH ---
const canvas = $('roverCanvas');
const stage = $('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 50);
camera.position.set(1.38, 1.05, 1.58);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 0.55;
controls.maxDistance = 3.6;
controls.maxPolarAngle = Math.PI * 0.49;
controls.target.set(0, 0.48, 0.08);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.72;
pmrem.dispose();

const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
keyLight.position.set(2.4, 3.6, 2.2);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight, new THREE.HemisphereLight(0xaec4d8, 0x3b2a20, 0.75));

// Subtle studio turntable floor
const floor = new THREE.Mesh(
  new THREE.CylinderGeometry(1.15, 1.18, 0.03, 48),
  new THREE.MeshStandardMaterial({ color: 0x241c17, roughness: 0.85, metalness: 0.15 }),
);
floor.position.y = -0.015;
floor.receiveShadow = true;
scene.add(floor);
const grid = new THREE.PolarGridHelper(1.1, 12, 4, 48, 0x5c493d, 0x352922);
grid.position.y = 0.002;
scene.add(grid);

let rig = null;
let activeVariant = 'g9';
let activeMode = 'grab';
let camAnim = null;

function flyTo(viewKey) {
  if (!rig) return;
  const v = rig.cameraViews[viewKey] || rig.cameraViews.overview;
  camAnim = {
    fromP: camera.position.clone(),
    toP: new THREE.Vector3(...v.pos),
    fromT: controls.target.clone(),
    toT: new THREE.Vector3(...v.target),
    t: 0,
  };
}

function renderCallout() {
  const info = MODE_INFO[activeMode] || MODE_INFO.grab;
  const body = activeVariant === 'g9' ? info.g9 : info.g37;
  $('calloutCard').innerHTML = `
    <span class="tag">${info.tag}</span>
    <h3>${info.title}</h3>
    <p>${body}</p>
    <div class="callout-specs">
      ${info.specs.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}
    </div>`;
  document.querySelectorAll('.action-btn').forEach(b =>
    b.setAttribute('aria-pressed', String(b.dataset.mode === activeMode)));
  $('stageMode').textContent = '当前演示：' + info.title.split('：')[0];
}

function selectMode(mode, busId = null) {
  activeMode = mode === 'bus' ? 'bus' : mode;
  if (rig) rig.setMode(mode, busId);
  flyTo(mode === 'bus' ? 'bus' : mode);
  renderCallout();
}

document.querySelectorAll('[data-variant]').forEach(btn => {
  btn.onclick = () => {
    activeVariant = btn.dataset.variant;
    document.querySelectorAll('[data-variant]').forEach(b =>
      b.setAttribute('aria-pressed', String(b === btn)));
    if (rig) rig.setVariant(activeVariant);
    renderCallout();
  };
});

document.querySelectorAll('.action-btn').forEach(btn => {
  btn.onclick = () => selectMode(btn.dataset.mode, btn.dataset.mode === 'bus' ? '022' : null);
});

$('btnResetCam').onclick = () => flyTo('overview');

const slider = $('explodeSlider');
function setExplodePct(pct) {
  const v = Math.max(0, Math.min(100, Math.round(pct)));
  slider.value = v;
  $('explodeOut').textContent = v + '%';
  if (rig) rig.setExplode(v / 100);
}
slider.oninput = e => setExplodePct(e.target.valueAsNumber);
$('btnExplodeToggle').onclick = () => setExplodePct(slider.valueAsNumber > 5 ? 0 : 100);
canvas.addEventListener('pointerdown', () => { camAnim = null; });

function onResize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(onResize).observe(stage);
onResize();

// --- 2. INTERACTIVE KNOWLEDGE GRAPH ---
const KG_NODES = [
  { id: 'orbit', x: 120, y: 78, layer: 'L1 深空物理', title: '霍曼转移轨道', sub: '省燃料换时间', desc: '借地球 30 km/s 公转速度、头尾两次切向点火，决定了发射窗口（约 26 个月）与火星车严格的重量/体积包络。', mode: 'overview', link: '../transfer/space/' },
  { id: 'thermal', x: 120, y: 185, layer: 'L1 深空物理', title: '能源与热控', sub: 'MMRTG vs 相变窗', desc: '火星昼夜温差超 100°C。毅力/好奇靠钚-238 余热过夜；祝融号靠四翼光伏 + 正十一烷相变集热窗 + 气凝胶保温。', mode: 'overview', link: '../?rover=zhurong' },
  { id: 'rocker', x: 120, y: 292, layer: 'L1 深空物理', title: '全地形摇臂', sub: '被动差速 / 主动悬架', desc: '无弹簧连杆让六轮在崎岖岩面始终着地，机身倾角减半——这正是清华 iCenter 教学车底盘直接复现的核心机构。', mode: 'chassis' },
  { id: 'req', x: 410, y: 78, layer: 'L2 系统工程', title: '需求与质量屋', sub: 'QFD 权重对齐', desc: '从操控手与交付方需求派生效率、易用、防沙与尺寸指标，避免团队陷入“只争论无关指标”的陷阱。', mode: 'overview' },
  { id: 'n2', x: 410, y: 185, layer: 'L2 系统工程', title: '功能/逻辑架构', sub: '用例 · 活动 · N² 矩阵', desc: '把任务拆为 6 个功能单元，用 N² 矩阵厘清信息流、物质流与能量流，把端口接口先对齐再画零件。', mode: 'bus' },
  { id: 'trade', x: 410, y: 292, layer: 'L2 系统工程', title: '架构权衡与 V&V', sub: '失败件 → V2 闭环', desc: '用权重打分和悬空→落地→实挖四步测试验证假设，及时推翻静摩擦卡沙的斜坡门与力矩超限的长臂挖勺。', mode: 'dump' },
  { id: 'mech', x: 700, y: 78, layer: 'L3 教学实机', title: '3-DOF 臂与夹爪', sub: '逆解 + 梯形滑轨/大铲', desc: '第 9 组用圆弧夹爪与三套逆运动学实现一键抓取；第 37 组迭代出宽深尖化大铲与架空“桌子”翻斗。', mode: 'grab' },
  { id: 'bus', x: 700, y: 185, layer: 'L3 教学实机', title: 'ESP32 单总线', sub: '115200bps · #idPpwmTtime!', desc: '一根总线串联 4 电机与多舵机，通过 3 位 ID 寻址；配套 8.4V 稳压供电与防误转上电顺序规范。', mode: 'bus' },
  { id: 'vision', x: 700, y: 292, layer: 'L3 教学实机', title: '视觉与远程遥控', sub: 'MaixCAM + Web/UART2', desc: '第 9 组用 MaixCAM Pro 搭起局域网实时图传网页，经 UART2 向 ESP32 发指令，打通从近距手柄到远程操控。', mode: 'bus' },
];
const KG_EDGES = [
  ['orbit', 'req'], ['thermal', 'req'], ['rocker', 'n2'], ['rocker', 'trade'],
  ['req', 'n2'], ['n2', 'trade'], ['n2', 'bus'], ['n2', 'mech'],
  ['trade', 'mech'], ['bus', 'vision'], ['mech', 'bus'],
];

const kgEdgesEl = $('kgEdges');
const kgNodesEl = $('kgNodes');
const svgNS = 'http://www.w3.org/2000/svg';
const nodeMap = Object.fromEntries(KG_NODES.map(n => [n.id, n]));
const edgeEls = KG_EDGES.map(([a, b]) => {
  const na = nodeMap[a], nb = nodeMap[b];
  const path = document.createElementNS(svgNS, 'path');
  const mx = (na.x + nb.x) / 2;
  path.setAttribute('d', `M${na.x} ${na.y} C${mx} ${na.y} ${mx} ${nb.y} ${nb.x} ${nb.y}`);
  path.setAttribute('class', 'edge');
  kgEdgesEl.appendChild(path);
  return { a, b, el: path };
});

const nodeEls = {};
for (const n of KG_NODES) {
  const g = document.createElementNS(svgNS, 'g');
  g.setAttribute('class', 'knode');
  g.setAttribute('tabindex', '0');
  g.setAttribute('role', 'button');
  g.setAttribute('aria-label', n.title);
  const r = document.createElementNS(svgNS, 'rect');
  r.setAttribute('x', n.x - 86); r.setAttribute('y', n.y - 26); r.setAttribute('width', 172); r.setAttribute('height', 52);
  const t1 = document.createElementNS(svgNS, 'text');
  t1.setAttribute('x', n.x); t1.setAttribute('y', n.y - 3); t1.setAttribute('text-anchor', 'middle'); t1.textContent = n.title;
  const t2 = document.createElementNS(svgNS, 'text');
  t2.setAttribute('x', n.x); t2.setAttribute('y', n.y + 15); t2.setAttribute('text-anchor', 'middle'); t2.setAttribute('class', 'sub'); t2.textContent = n.sub;
  g.append(r, t1, t2);
  g.onclick = () => selectKgNode(n.id);
  g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectKgNode(n.id); } };
  kgNodesEl.appendChild(g);
  nodeEls[n.id] = g;
}

function selectKgNode(id) {
  const n = nodeMap[id];
  const neighbors = new Set();
  for (const e of edgeEls) {
    const hot = e.a === id || e.b === id;
    e.el.classList.toggle('hot', hot);
    if (hot) neighbors.add(e.a === id ? e.b : e.a);
  }
  for (const [nid, el] of Object.entries(nodeEls)) {
    el.classList.toggle('active', nid === id);
    el.classList.toggle('linked', neighbors.has(nid));
  }
  const detail = $('kgDetail');
  detail.innerHTML = `
    <span class="layer-badge">${n.layer}</span>
    <h3>${n.title}</h3>
    <p>${n.desc}</p>
    <div style="font-size:12px;color:var(--mute);margin-top:4px;">关联知识点（点击跳转）：</div>
    <div class="rel-chips" id="kgRelChips"></div>
    <div style="margin-top:auto;padding-top:10px;display:flex;gap:8px;flex-wrap:wrap;">
      <button type="button" class="btn-mini" id="kgDrive3d">在上方 3D 车演示此模块 ↑</button>
      ${n.link ? `<a class="btn-mini" style="text-decoration:none;" href="${n.link}">进入关联展区 →</a>` : ''}
    </div>`;
  const chips = $('kgRelChips');
  for (const nb of neighbors) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = nodeMap[nb].title;
    b.onclick = () => selectKgNode(nb);
    chips.appendChild(b);
  }
  $('kgDrive3d').onclick = () => {
    selectMode(n.mode === 'overview' ? 'grab' : n.mode);
    stage.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
}
selectKgNode('mech');

// --- 3. INTERACTIVE N2 MATRIX + BUS PROTOCOL (DRIVES 3D ROVER!) ---
const units = ['手柄遥控', '底盘运动', '样品采集', '样品储存', '样品倾倒', '组装稳定'];
const n2Links = {
  '0-1': { label: '运动指令', mode: 'chassis', detail: 'PS2 左摇杆经 ESP32 单总线控制 4 电机与 4 转向舵机。' },
  '0-2': { label: '抓取指令', mode: 'grab', detail: '右摇杆微操或图形键一键逆解，驱动 021–024 机械臂与末端执行器。' },
  '0-4': { label: '倾倒指令', mode: 'dump', detail: 'Start/Select 触发车尾料斗/背斗舵机翻转卸料并复位。' },
  '1-2': { label: '到达信号', mode: 'chassis', detail: '底盘越障停靠在方块托盘或沙堆前，使目标进入机械臂工作空间。' },
  '2-3': { label: '物料输入', mode: 'grab', detail: '夹爪经斜板滑入料斗，或挖掘大铲直接倒入背斗。' },
  '3-4': { label: '待卸物料', mode: 'dump', detail: '背斗倾倒超过静摩擦角（>90°），彻底滑出砂砾或方块。' },
  '5-1': { label: '锥齿减振', mode: 'chassis', detail: '摆臂 + 3 锥齿轮维持六轮贴地，底盘固定电源与主控防震。' },
  '5-3': { label: '架空避让', mode: 'dump', detail: '第 37 组架空“桌子”为电池与 ESP32 留出安全空间，防止运动干涉。' },
};
const n2Grid = $('n2Grid');
const n2Btns = [];
for (let r = 0; r < 6; r++) {
  for (let c = 0; c < 6; c++) {
    if (r === c) {
      const d = document.createElement('div'); d.className = 'n2-cell diag'; d.textContent = units[r]; n2Grid.appendChild(d);
    } else if (n2Links[`${r}-${c}`]) {
      const info = n2Links[`${r}-${c}`];
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'n2-cell link'; b.textContent = info.label; b.setAttribute('aria-pressed', 'false');
      b.onclick = () => {
        n2Btns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        $('n2Readout').innerHTML = `<strong>${units[r]} → ${units[c]}（${info.label}）</strong><br>${info.detail}`;
        selectMode(info.mode);
      };
      n2Btns.push(b); n2Grid.appendChild(b);
    } else {
      const e = document.createElement('div'); e.className = 'n2-cell'; e.textContent = '·'; n2Grid.appendChild(e);
    }
  }
}

const busCmds = [
  { raw: '#001P2000T1000!', id: '001 · 左前电机', pwm: '2000 us 正转', time: '1000 ms', act: '001', meaning: '驱动左前轮总线电机正转（1500 停止，>1500 正转，<1500 反转）。上方 3D 车左轮已开始旋转。' },
  { raw: '#011P1800T0500!', id: '011 · 左前转向', pwm: '1800 us 转向', time: '0500 ms', act: '011', meaning: '控制左前转向舵机摆动；装车前必须先执行 #011P1500T0500! 标定中位。' },
  { raw: '#022P1900T0800!', id: '022 · 二级臂舵机', pwm: '1900 us 俯仰', time: '0800 ms', act: '022', meaning: '驱动 35 kg·cm 双轴舵机抬起机械臂，上方 3D 车二级臂正在联动摆动。' },
  { raw: '#024P1200T0400!', id: '024 · 末端夹爪', pwm: '1200 us 开合', time: '0400 ms', act: '024', meaning: '控制末端执行器双轴舵机经三连杆带动圆弧夹爪开合。' },
  { raw: '#031P2200T0900!', id: '031 · 料斗翻斗', pwm: '2200 us 倾倒', time: '0900 ms', act: '031', meaning: '驱动车尾料斗/背斗舵机翻转倾倒物料，上方 3D 车翻斗正在动作。' },
];
const busPresets = $('busPresets');
const busBtns = busCmds.map((cmd, idx) => {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = cmd.raw; b.setAttribute('aria-pressed', String(idx === 0));
  b.onclick = () => {
    busBtns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    $('busFrame').textContent = cmd.raw;
    $('busId').textContent = cmd.id;
    $('busPwm').textContent = cmd.pwm;
    $('busTime').textContent = cmd.time;
    $('busMeaning').textContent = cmd.meaning;
    selectMode('bus', cmd.act);
  };
  busPresets.appendChild(b);
  return b;
});

// Boot 3D rover
const maps = await loadPlatformMaterials(THREE, renderer.capabilities.getMaxAnisotropy());
rig = buildICenterRover(THREE, maps);
scene.add(rig.root);
rig.setVariant('g9');
rig.setMode('grab');
renderCallout();

let prev = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  if (rig) rig.update(dt, now * 0.001);
  if (camAnim) {
    camAnim.t = Math.min(1, camAnim.t + dt * 2.4);
    const e = 1 - Math.pow(1 - camAnim.t, 3);
    camera.position.lerpVectors(camAnim.fromP, camAnim.toP, e);
    controls.target.lerpVectors(camAnim.fromT, camAnim.toT, e);
    if (camAnim.t >= 1) camAnim = null;
  }
  controls.update();
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
window.__sceneReady = true;
