// Rows are observable relationships, not a claim that the prototype executed these lessons.
const topics=[
  ['orbit','地火转移','时间与推进剂','去火星的航线限制了可运载的质量。轨道馆可以比较真实偏心率和理想圆轨道。',null,'../transfer/space/'],
  ['thermal','能源与热控','供电与过夜','对照祝融号的太阳能集热窗与毅力号的同位素电源。教学车用的是台架电池。',null,'../?rover=zhurong'],
  ['rocker','全地形摇臂','轮胎怎样保持接触','矮台只垫一侧。看近侧三轮怎样依次抬起，另一侧仍在地面。','chassis'],
  ['req','任务与需求','方块，还是砂砾？','同一辆底盘，方块要防漏，砂砾要减少切入阻力。两组因此选择不同的末端工具。','grab'],
  ['n2','功能与接口','谁把什么交给谁','从取样盘到夹爪，再到料斗，是物料的传递；按钮到舵机则传递信息。','grab'],
  ['trade','方案与复验','倾倒后能否复位','看斗口、转轴与接料盘的位置。课程报告中的卡槽和干涉问题需要重复试验，不能靠一次动作证明。','dump'],
  ['mech','机械臂与末端','关节角与取样点','臂负责把工具送到位置；末端负责夹紧或兜住物料。这是两个动作。','grab'],
  ['bus','ESP32 总线','地址与执行器','同一条线上，地址 001 选择左前电机，011 选择左前转向舵机。','bus'],
  ['vision','感知与绕障','看到与行动是两回事','第 9 组报告记录了图传，未完成网页到车轮的整链控制。展台的停车、绕行是独立的教学工况。','avoid'],
];
const edges=[[0,3,'约束任务'],[1,3,'约束能量'],[2,4,'依赖接口'],[2,5,'检验贴地'],[3,4,'分配任务'],[4,5,'设计试验'],[3,6,'选择工具'],[4,7,'寻址执行器'],[5,8,'验证绕行'],[6,7,'控制关节'],[7,8,'接收指令']];
const matrix=[
  [0,1,'运动指令','chassis','手柄给出行驶指令，驱动和转向分别执行。'],
  [0,2,'抓取指令','grab','先把腕部移到目标上方，再让末端闭合。'],
  [0,4,'倾倒指令','dump','料斗接到指令后绕后轴转动。'],
  [1,2,'停靠位置','grab','底盘停在工作范围内，机械臂才够得到。'],
  [1,4,'避开障碍','avoid','本展台用移除挡块作对照：没挡块时不绕行。'],
  [2,3,'样品入斗','grab','同一个样品从末端送入车斗。'],
  [3,4,'卸出物料','dump','改变斗底倾角，观察物料何时离斗。'],
  [5,1,'承重支点','chassis','副摆臂的轴承支承中间从动轮。'],
  [5,3,'装配空间','dump','斗底与推杆需要为电池留出活动空间。'],
];
const commands=[
  ['001','2000','1000','左前驱动轮','电机转动，另外五轮不接收这条点动指令。'],
  ['011','1800','0500','左前转向节','舵机改变朝向，不替车轮提供驱动力。'],
  ['022','1900','0800','肩部舵机','观察肩关节，不是夹爪的开合。'],
  ['024','1200','0400','末端执行器','旺仔号驱动夹爪；砂砾车演示铲口转动。'],
  ['031','2200','0900','料斗舵机','观察后轴。以上时间和位置为指令示例，不向硬件发信号。']
];
export function knowledgeLinks(demo){
  const $=id=>document.getElementById(id),ns='http://www.w3.org/2000/svg';
  const make=(tag,attrs,parent)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);parent.append(e);return e};
  const loc=i=>[120+Math.floor(i/3)*290,76+i%3*104];
  const lines=edges.map(([a,b],j)=>{
    const [x,y]=loc(a),[v,w]=loc(b);
    const d=x===v?`M${x} ${y+26}V${w-26}`:y===w?`M${x+84} ${y}H${v-84}`:
      `M${x+84} ${y+8}H${x+131+j%3*13}Q${x+137+j%3*13} ${y+8} ${x+137+j%3*13} ${y+8+Math.sign(w-y)*6}V${w-8-Math.sign(w-y)*6}Q${x+137+j%3*13} ${w-8} ${x+143+j%3*13} ${w-8}H${v-84}`;
    return make('path',{class:'edge',d},$('kgEdges'));
  });
  const nodes=topics.map(([id,title,sub],i)=>{
    const [x,y]=loc(i),g=make('g',{class:'knode',role:'button',tabindex:0,'aria-label':title},$('kgNodes'));
    make('rect',{x:x-84,y:y-26,width:168,height:52,rx:6},g);
    for(const [text,dy,cl] of [[title,-2,'name'],[sub,15,'sub']])make('text',{x,y:y+dy,'text-anchor':'middle',class:cl},g).textContent=text;
    g.onclick=()=>select(i);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(i)}};return g;
  });
  function select(index){
    const topic=topics[index],chips=document.createElement('div');chips.className='rel-chips';
    const related=new Set();
    edges.forEach(([a,b,verb],i)=>{
      const on=a===index||b===index;lines[i].classList.toggle('hot',on);
      if(on){const j=a===index?b:a;related.add(j);const btn=document.createElement('button');btn.type='button';
        btn.textContent=`${verb} · ${topics[j][1]}`;btn.onclick=()=>select(j);chips.append(btn)}
    });
    nodes.forEach((g,i)=>{g.classList.toggle('active',i===index);g.classList.toggle('linked',related.has(i));g.setAttribute('aria-pressed',String(i===index))});
    const el=$('kgDetail');el.innerHTML=`<h3>${topic[1]}</h3><p>${topic[3]}</p>`;el.append(chips);
    const button=document.createElement(topic[5]?'a':'button');button.className='btn-mini';button.id='kgDrive3d';
    if(topic[5]){button.href=topic[5];button.textContent='到对应展区观察'}
    else {button.type='button';button.textContent='在试验台上看';button.onclick=()=>demo(topic[4],topic[4]==='bus'?'011':null,true)}
    el.append(button);
  }
  select(2);
  const units=['手柄遥控','底盘运动','样品采集','样品储存','样品倾倒','组装稳定'];
  for(let r=0;r<6;r++)for(let c=0;c<6;c++){
    const entry=matrix.find(m=>m[0]===r&&m[1]===c),el=document.createElement(entry?'button':'div');
    el.className='n2-cell '+(r===c?'diag':entry?'link':'');el.textContent=r===c?units[r]:entry?entry[2]:'·';
    if(entry){el.type='button';el.setAttribute('aria-label',`${units[r]}至${units[c]}：${entry[2]}`);
      el.onclick=()=>{$('n2Grid').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===el)));
        $('n2Readout').textContent=`${units[r]} → ${units[c]}：${entry[4]}`;demo(entry[3],null,true)}}
    $('n2Grid').append(el);
  }
  function setCommand(row,clicked){
    const [id,p,t,label,desc]=row;
    $('busFrame').textContent=`#${id}P${p}T${t}!`;$('busId').textContent=id+' · '+label;
    $('busPwm').textContent=`${p} μs`;$('busTime').textContent=`${Number(t)} ms`;$('busMeaning').textContent=desc;
    $('busPresets').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.device===id)));
    if(clicked)demo('bus',id,true);
  }
  for(const entry of commands){
    const el=document.createElement('button');el.type='button';el.dataset.device=entry[0];el.textContent=`#${entry[0]}　${entry[3]}`;
    el.onclick=()=>setCommand(entry,true);$('busPresets').append(el);
  }
  setCommand(commands[0],false);
  return mode=>select(({overview:2,grab:6,chassis:2,avoid:8,dump:5,bus:7})[mode]);
}
