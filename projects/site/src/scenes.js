export const scenes = [
  {
    id: 'knowledge', title: '知识学院', english: 'THE KNOWLEDGE ATELIER',
    category: '知识 × 空间', description: '在十六层知识大楼里，探索软件工程、算法与数学，留下自己的学习足迹。',
    detail: '楼层探索 · 学习热力图 · 概念测评',
    source: 'scenes/knowledge/', number: '01',
  },
  {
    id: 'campus', title: '清华园', english: 'CAMPUS ATLAS',
    category: '地图 × 建筑', description: '从全校地图走近一栋建筑，在三维和平面之间，发现校园的空间关系。',
    detail: '650轮廓结构覆盖 · 紫荆1–23 · 16处实景配色',
    source: 'scenes/campus/', number: '02',
  },
  {
    id: 'courtyard', title: '庭院建筑', english: 'THE COURTYARD',
    category: '结构 × 光影', description: '旋转观察建筑、玻璃与水景，展开楼层，理解外观之下的空间结构。',
    detail: '视角切换 · 分层展开 · 模型导出',
    source: 'scenes/courtyard/', number: '03',
  },
  {
    id: 'wind-print', title: '风向印刷所', english: 'WIND PRINT STUDIO',
    category: '风场 × 生成艺术', description: '拨动 WIND 线条，拖动种下叶片，用一阵风的时间，印一张自己的海报。',
    detail: 'p5.js 交互 · 种子构图 · PNG 导出',
    source: 'scenes/wind-print/', number: '04',
  },
  {
    id: 'knowledge-atlas', title: '知序 · 知识形态', english: 'KNOWLEDGE ATLAS',
    category: '知识 × 多重视角', description: '把同一份知识看成星团、城市、地铁与流向，在九种交互中连接概念、项目和证据。',
    detail: '24个知识点 · 9种交互 · 论文灵感',
    source: 'scenes/knowledge-atlas/', number: '05',
  },
  {
    id: 'mars-rover', title: '火星车车队解剖台', english: 'MARS ROVER FLEET',
    category: '航天 × 工程与轨道', description: '拆开四型探测车看悬架，到清华教学车试验台看越障、绕行与装砂，也可以在日心轨道图上观察飞船与火星会合。',
    detail: '4 型车 + 机智号 · 二维原理图与三维地火轨道',
    source: 'scenes/mars-rover/', number: '06',
  },
  {
    id: 'microduck', title: '可爱鸭知识解剖台', english: 'XGO-DUCK · ONE-PERSON LAB',
    category: '具身智能 × 硬件教学', description: '从 XGO-Duck 双足机器人拆开左踝马达剖面与 V1.1 扩展板，在四层知识空间与防错工装中联动验证。',
    detail: '15自由度双足 · 马达剖面 · 电路线束联动',
    source: 'scenes/microduck/', number: '07',
  },
  {
    id: 'mars-lab', title: '一人清华火星 Agent 造车团', english: 'AGENTKNIGHT · ONE-PERSON MARS LAB',
    category: 'AgentKnight × 多智能体', description: '一个人，六支智能体小队，十个阶段。日落前只够再拍一张，火星车会选哪片岩层？',
    detail: 'V1 · 原版',
    source: 'scenes/mars-lab/', number: '08', standalone: true,
    alternate: { id: 'mars-lab-v2', title: 'V2 · 清晨接力', source: 'scenes/mars-lab/v2/', standalone: true },
  },
  {
    id: 'quant-analysis', title: '定量分析交互实验室', english: 'QUANTITATIVE ANALYSIS · THU MEM',
    category: '统计推断 × 运筹优化', description: '重庆的货从武汉发，还是在当地开仓？在地图上调度十地货物，算一算哪种方案省钱。',
    detail: '21 题精解',
    source: 'scenes/quant-analysis/', number: '09', standalone: true,
    alternate: { id: 'dispatch', title: '玩物流沙盘', source: 'scenes/quant-analysis/dispatch.html', standalone: true },
  },
];

export const destinations = scenes.flatMap(scene => scene.alternate ? [scene, scene.alternate] : [scene]);
