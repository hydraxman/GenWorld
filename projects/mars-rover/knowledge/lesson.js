import {drivePose} from './course.js?trials=3';

// The stage rail uses the very same breakpoints as the rig, including when seeking backwards.
const rails={overview:['整车'],grab:['对准','合拢','抬升','转运','落料','入斗'],
  chassis:['接近','前轮','中轮','后轮','落平'],avoid:['接近','停车','绕出','通过','归线'],
  dump:['承载','举升','出料','收回'],bus:['寻址','动作','保持']};
const anchorNames={overview:'中轮轴承',grab:'末端取样点',chassis:'轮轴',avoid:'转向轮',dump:'料斗',bus:'总线执行器'};
const devices={'001':'左前驱动轮','011':'左前转向节','022':'肩部舵机','024':'末端舵机','031':'翻斗舵机'};
export function lessonView(rig,onSeek){
  const $=id=>document.getElementById(id),ink=$('sketchInk'),ns='http://www.w3.org/2000/svg';
  const newEl=(type,attrs,parent=ink)=>{const o=document.createElementNS(ns,type);for(const [k,v] of Object.entries(attrs))o.setAttribute(k,v);parent.append(o);return o};
  const path=(color,width,dash)=>newEl('path',{fill:'none',stroke:color,'stroke-width':width,'stroke-linecap':'round','stroke-dasharray':dash||'none'});
  const teal='#83cebf',gold='#ecbc71',silver='#a7b3b1',muted='#5a6968';
  const txt=(x,y,text)=>{const el=newEl('text',{x,y});el.textContent=text;return el};
  const line=points=>points.map(([x,y],i)=>`${i?'L':'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  let prev='',previousPhase=-1,updateSketch=()=>{},buttons=[];
  function diagram(s){
    ink.replaceChildren();
    const vector=new window.THREE.Vector3();
    const wp=o=>o.getWorldPosition(vector).clone();
    newEl('path',{d:'M14 98H306',stroke:muted,'stroke-width':1});
    if(s.mode==='bus'&&['001','011'].includes(s.cmd)){
      const rolling=s.cmd==='001',w=rig.wheels[0];txt(14,15,rolling?'侧视 · 左前驱动轮':'俯视 · 左前转向节');
      const wheel=newEl('g',{});
      if(rolling){
        newEl('circle',{r:30,fill:'#20282a',stroke:teal,'stroke-width':3},wheel);
        for(let i=0;i<8;i++)newEl('path',{d:'M0 5V24',transform:`rotate(${i*45})`,stroke:silver,'stroke-width':2.8},wheel);
        newEl('circle',{cx:0,cy:-23,r:3.1,fill:gold},wheel);
      }else{
        const fixed=path(muted,2,'3 4');fixed.setAttribute('d','M141 23V89');
        newEl('rect',{x:-12,y:-27,width:24,height:54,rx:4,fill:'#293337',stroke:teal,'stroke-width':2.5},wheel);
        newEl('path',{d:'M0 18V-16m-4 5 4-5 4 5',fill:'none',stroke:gold,'stroke-width':2},wheel);
      }
      txt(14,113,rolling?'金色标记转过轮轴，转向节不转。':'轮胎改变朝向，车轮本身没有滚动。');
      return ()=>wheel.setAttribute('transform',`translate(141 56) rotate(${(rolling?w.spin.rotation.x:w.turn.rotation.y)*180/Math.PI})`);
    }
    if(s.mode==='avoid'){
      txt(14,15,'俯视 · 行进方向 →');const guide=path(muted,1,'4 4');
      guide.setAttribute('d',line(Array.from({length:75},(_,i)=>{const pose=drivePose('avoid',i/74,s.block);return [160+pose.z*56,48-pose.x*56]})));
      if(s.block)newEl('rect',{x:153.3,y:42,width:13.4,height:12,rx:1,fill:'#bbae98'});
      const car=newEl('g',{});newEl('rect',{x:-15,y:-13,width:30,height:26,rx:2,fill:teal},car);
      newEl('path',{d:'M4 -7L13 0 4 7',fill:'none',stroke:'#273336'},car);
      txt(14,113,s.block?'浅色块：高障碍　　虚线：绕行方向':'障碍已移开：沿原车道直行');
      return ()=>{const {x,z}=rig.vehicle.position;car.setAttribute('transform',`translate(${160+z*56} ${48-x*56}) rotate(${-rig.vehicle.rotation.y*180/Math.PI})`)};
    }
    if(['overview','chassis'].includes(s.mode)){
      txt(14,15,'侧视 · 后轮 / 中轮 / 前轮');
      const ground=path(muted,2),arms=path(silver,3);
      const tyres=rig.wheels.slice(3).map(()=>newEl('circle',{r:21.1,fill:'#1b2425',stroke:teal,'stroke-width':2}));
      const hubs=tyres.map(()=>newEl('circle',{r:3,fill:gold}));
      txt(14,113,'轮心随地面改变高度，摆臂仍连在车身上。');
      return ()=>{
        const W=rig.wheels.slice(3).map(w=>wp(w.spin));const z=rig.vehicle.position.z;
        const points=W.map(p=>[161+(p.z-z)*240,89-p.y*240]);
        const trace=[];for(let i=0;i<100;i++){const dz=(i-50)/82;trace.push([161+dz*240,89-240*rig.heightAt(.235,z+dz)])}
        ground.setAttribute('d',line(trace));
        const p=wp(rig.wheels[3].carrier.parent),q=wp(rig.wheels[4].carrier.parent);
        const ax=v=>[161+(v.z-z)*240,89-v.y*240];
        arms.setAttribute('d',line([points[0],ax(p),ax(q),points[1]])+' '+line([ax(q),points[2]]));
        points.forEach(([x,y],i)=>{for(const n of [tyres[i],hubs[i]]){n.setAttribute('cx',x);n.setAttribute('cy',y)}});
      };
    }
    txt(14,15,s.mode==='bus'?`指令去向 · ${devices[s.cmd]||'控制板'}`:'侧视 · 工具与物料');
    const scoop=s.mode==='grab'&&s.variant==='g37';
    const linkage=path(silver,3),joints=rig.joints.map(()=>newEl('circle',{r:3.3,fill:gold})),bed=path(teal,3),
      seat=newEl('path',{d:'M-5 -2L0 3 5 -2',stroke:teal,'stroke-width':2,fill:'none'}),
      object=newEl('rect',{width:7,height:7,rx:s.variant==='g9'?0:3,fill:gold});
    const grains=scoop?rig.sample.children[1].children.filter((_,i)=>i%5===0).map(g=>[g,newEl('circle',{r:1.55,fill:gold})]):[];
    if(scoop)object.setAttribute('display','none');
    txt(14,113,s.mode==='bus'?'每个地址只选择一个执行器。':scoop?'黄色颗粒：砂砾　　青线：斗底与铲口':'金色：样品　　青色：工具 / 接料位置');
    return ()=>{
      const xy=o=>{const p=wp(o);return [144+(p.z-rig.vehicle.position.z)*231,93-p.y*147]};
      const points=rig.joints.map(xy);linkage.setAttribute('d',line([...points,xy(rig.toolSeat)]));
      points.forEach(([x,y],i)=>{joints[i].setAttribute('cx',x);joints[i].setAttribute('cy',y)});
      const [x,y]=xy(rig.binSeat);bed.setAttribute('d',`M${x-13} ${y-1}v5h26v-5`);
      if(scoop){
        const [tx,ty]=xy(rig.toolSeat),[ex,ey]=xy(rig.scoopEdge);
        seat.setAttribute('d',line([xy(rig.joints.at(-1)),[tx-(ex-tx)*.58,ty-(ey-ty)*.58],[tx,ty+1],[ex,ey]]));
        for(const [g,c] of grains){const [x,y]=xy(g);c.setAttribute('cx',x);c.setAttribute('cy',y)}
      }else seat.setAttribute('transform',`translate(${xy(rig.toolSeat).join(' ')})`);
      const [u,v]=xy(s.mode==='bus'?rig.state.anchor:rig.sample);object.setAttribute('x',u-3.5);object.setAttribute('y',v-3.5);
    };
  }
  function read(s){
    const v=s.variant==='g9',p=s.phase;
    const tag=s.mode==='bus'?devices[s.cmd]:s.mode==='avoid'&&s.block&&p<=1?'高障碍':
      s.mode==='chassis'?['近侧前轮','近侧前轮','近侧中轮','近侧后轮','近侧后轮'][p]:
      s.mode==='grab'?(p>=4?'样品':v?'圆弧夹爪':'黄色铲斗'):s.mode==='dump'&&p>=2?'卸出的样品':anchorNames[s.mode];
    const names=!v&&s.mode==='grab'?['降斗','切入','卷斗','转运','倾卸','入斗']:s.mode==='avoid'&&!s.block?['起步','直行','直行','直行','到达']:rails[s.mode],key=[s.mode,s.variant,s.block,s.cmd,s.explode>0].join(':');
    if(key!==prev){
      prev=key;previousPhase=-1;updateSketch=diagram(s);
      $('lessonTitle').textContent=({overview:v?'旺仔号：一副底盘，两种轮子':'砂砾车：同一底盘，换了工具',grab:v?'顺着方块，看它走一遍':'砂砾从铲口到背斗',chassis:'哪只车轮先爬上斜面？',avoid:'同一个路口，有障碍才绕',dump:v?'打开料斗，看方块落在哪里':'推杆怎样抬起背斗？',bus:devices[s.cmd]||'总线点动'})[s.mode];
      $('phaseRail').replaceChildren();buttons=s.explode>0?[]:names.map((name,i)=>{
        const el=document.createElement('button');el.type='button';el.textContent=name;
        el.onclick=()=>onSeek(s.stops[i]);$('phaseRail').append(el);return el;
      });
    }
    if(previousPhase!==p){
      previousPhase=p;buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===p)));
      const grab=v?['开爪，对准取样盘上这枚方块。','拨杆转动，两根连杆沿滑轨拉拢白色夹爪。','方块随夹爪抬起，底下的取样盘已经空了。','转台把方块送到斜槽上方。','夹爪张开；方块先下落，再沿斜槽滑入料斗。','方块留在车上，可以单独演示翻斗卸料。']:
        ['铲口先降到砂堆前方，贴近盘面。','薄刃向前平推，遇到的颗粒依次从铲口进入。盘边的砂砾不动。','铲口朝上收斗，斗底托住砂砾，再抬臂。','保持斗口上仰，转到黄色背斗上方。','手腕翻转，前排砂砾先越过铲唇，后排跟着落入背斗。','砂砾留在背斗里，空铲抬离斗沿。'];
      const notes={
        overview:[v?'实物的白色开窗车厢、银色摆臂和中间窄辐条轮都能在这里找到。点取样或点车上的夹爪。':'灰色上臂接黄色前臂；宽铲和背斗的颜色与第 37 组比赛照片一致。'],
        grab,chassis:['两侧从平地出发。矮台只放在近侧轮迹上。','前轮沿斜面上升，另一侧仍在平面上。','中轮没有驱动电机，但仍通过轴承连在副摆臂上。','后轮过台，副摆臂绕铰点回转。','最后一轮下坡，两侧回到同一高度。'],
        avoid:s.block?['橙线是到挡块的测距示意。本课用预设绕行路线，不是原型的自动驾驶记录。','到停车线先停下。橙线一直连到挡块表面。','四角转向轮改变朝向，车绕向侧方。','车从障碍外侧通过，轮胎和车厢都要让开。','回到原车道。移开障碍重放，比较两条路线。']:Array(5).fill('同一场景没有挡块，不触发绕行，沿原车道通过。'),
        dump:['样品起初在斗里。','舵机带动料斗绕后轴转动。','样品离开斗底，进入车外接料盘。','动画收回空斗；不表示原型已通过连续卸料试验。'],
        bus:['指令只选择这一个地址。','观察被选中的执行器，其余部件保持原位。','动作结束。可在下方切换电机、转向节、关节或料斗。']};
      $('lessonExplain').textContent=s.explode>0?'拉开的是安装层，不是行驶姿态。合拢后再运行试验。':notes[s.mode][p];
    }
    $('stageMode').textContent=s.explode?'拆解视图':names[p];
    $('lessonMeter').textContent=s.mode==='chassis'?`轮心最高抬升 ${(s.raised*1000).toFixed(0)} mm　·　车体俯仰 ${(s.pitch*180/Math.PI).toFixed(1)}°（模型）`:
      s.mode==='avoid'?`前方测距 ${s.range===null?'—':s.range.toFixed(2)+' m'}　·　横向偏移 ${Math.abs(s.offset).toFixed(2)} m（示意）`:
      s.mode==='bus'?`选中 ${s.cmd}　·　仅驱动虚拟模型`:s.mode==='overview'?'前后四轮驱动　·　中间两轮从动':
      `${v?'方块':'砂砾'}位置：${s.mode==='grab'?['取样盘',v?'夹取处':'铲口','工具内','工具内','入料口','斗内'][p]:['斗内','斗内','出料口','接料盘'][p]}`;
    updateSketch();return tag;
  }
  return read;
}
