import {atFraction,transfer} from '../../mars-rover/transfer-math.js';
import {createWorld} from './world.js';
import {instruments,teams,stages} from './mission.js';
import {station} from './station.js';
import {beginShow} from './show.js';

const $=id=>document.getElementById(id);
const all=selector=>[...document.querySelectorAll(selector)];
const glyph=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const arrow=glyph('M4 12h16m-7-7 7 7-7 7'),back=glyph('M20 12H4m7-7-7 7 7 7');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=x=>Math.max(0,Math.min(x,1));
const pad=n=>String(n).padStart(2,'0');
const names=['地火航线','一人实验室','智能体骑兵团','十阶段研制','地面科学站','点火升空'];
const sections=all('main>section');
const currentTab=(selector,index)=>all(selector).forEach((el,i)=>{
  if(i===index)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
});
const makeButton=(text,id)=>`<button data-go="${id}">${text}</button>`;
const goLabel=(id,text)=>$(id).innerHTML=text+arrow;
const nav=document.querySelector('nav');
$('heroMars').src=ASSETS.mars;$('heroEarth').src=ASSETS.earth;$('commander').src=ASSETS.chief;
nav.innerHTML=names.map(makeButton).join('');
$('steps').innerHTML=names.map((n,i)=>`<button data-go="${i}" aria-label="${n}"></button>`).join('');
$('next').innerHTML=arrow;$('prev').innerHTML=$('backStage').innerHTML=back;
all('.go').forEach(el=>el.insertAdjacentHTML('beforeend',arrow));
let chapter=-1;
function modal(html){
  $('panel').innerHTML=html;$('modal').showModal();$('modal').scrollTop=0;
}
$('info').onclick=()=>modal($('about').innerHTML);
$('close').onclick=()=>$('modal').close();
$('modal').onclick=e=>{if(e.target===$('modal')&&!e.target.matches(':hover'))e.target.close()};

// The art-directed cover and the orbital plot deliberately share only the flight clock.
const days=transfer.flightDays, lead=transfer.lead*180/Math.PI;
let playing=false, plotting=false, fraction=.39, pathFrame, lastTime;
const path=$('arc'),pathLength=path.getTotalLength();
const trace=Array.from({length:180},(_,i)=>{
  const point=path.getPointAtLength(pathLength*i/180);
  return `${point.x.toFixed(2)},${point.y.toFixed(2)}`;
});
const pi=Math.PI;
$('lead').textContent=lead.toFixed(1)+'°';
function flightTime(f) {
  fraction=clamp(f);
  const v=atFraction(fraction);
  const q=Math.acos(Math.max(-1,Math.min(1,(v.ship.x/transfer.a)+transfer.e)))/pi;
  const p=path.getPointAtLength(q*pathLength);
  const probe=$('probe');
  probe.style.left=p.x/10+'%';probe.style.top=p.y/7+'%';
  const dir=path.getPointAtLength(q*pathLength+1),prev=path.getPointAtLength(q*pathLength-1);
  probe.style.transform=`translate(-50%,-50%) rotate(${Math.atan2(dir.y-prev.y,dir.x-prev.x)}rad)`;
  // Clip by path geometry, not screen-space dash lengths, on non-uniformly scaled viewports.
  $('traveled').setAttribute('d',q>0?`M${trace.slice(0,Math.ceil(q*180)).join(' L')} L${p.x},${p.y}`:'M175 511');
  $('progress').value=Math.round(fraction*1000);
  $('progress').style.setProperty('--pos',fraction*100+'%');
  $('progress').setAttribute('aria-valuetext',`第 ${Math.round(v.day)} 天`);
  $('days').innerHTML=`<b>${String(Math.round(v.day)).padStart(3,'0')}</b> / ${Math.round(days)} 天`;
  if(plotting)plot(v);
}
function plot(state){
  const canvas=$('chart'),w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const pixel=Math.min(2,devicePixelRatio);
  canvas.width=w*pixel;canvas.height=h*pixel;
  const c=canvas.getContext('2d');c.scale(pixel,pixel);
  const k=Math.min(w*.255,h*.245),cx=w*.5,cy=h*.49;
  const project=p=>[cx-k*p.x,cy-k*p.y];
  c.lineWidth=1.3;
  for(const radius of [transfer.r1,transfer.r2]){
    c.beginPath();c.arc(cx,cy,radius*k,0,2*pi);c.strokeStyle='#687889aa';c.stroke();
  }
  function transferPath(f,color) {
    c.beginPath();
    for(let i=0;i<=130;i++)c.lineTo(...project(atFraction(f*i/130).ship));
    c.strokeStyle=color;c.stroke();
  }
  c.setLineDash([4,5]);transferPath(1,'#ffe2bd');c.setLineDash([]);c.lineWidth=2.4;transferPath(fraction,'#ff7e49');
  function dot(pos,r,color,name,ox,oy){
    const [x,y]=project(pos);c.beginPath();c.arc(x,y,r,0,pi*2);c.fillStyle=color;c.fill();
    c.font='bold 13px "Microsoft YaHei",sans-serif';c.fillStyle='#f7ecd7';
    c.textAlign='center';c.fillText(name,x+ox,y+oy);
  }
  dot({x:0,y:0},10,'#ffd790','太阳',0,30);
  dot(state.earth,7,'#75d3ff','地球',0,24);
  dot(state.mars,8,'#ed6031','火星',0,state.mars.y>1.3?-12:-17);
  dot(state.ship,4,'#fff',fraction===1?'交会':'探测器',state.ship.x<0?-39:39,3);
  c.fillStyle='#bdd1da';c.fillText(`日心距离 ${state.radius.toFixed(3)} AU    ·    速度 ${state.speed.toFixed(1)} km/s`,cx,h-9);
}
function play(on){
  playing=on;cancelAnimationFrame(pathFrame);
  $('play').ariaLabel=$('play').title=on?'暂停推演':'播放转移推演';
  $('play').innerHTML=on?glyph('M9 6v12M15 6v12'):glyph('M8 5l11 7-11 7z');
  if(on){
    if(fraction>=1)flightTime(0);
    lastTime=performance.now();
    const step=t=>{
      flightTime(fraction+Math.min(t-lastTime,90)/15500);lastTime=t;
      if(fraction<1)pathFrame=requestAnimationFrame(step);else play(false);
    };
    pathFrame=requestAnimationFrame(step);
  }
}
function changePlot(on){
  plotting=on;document.querySelector('.orbital').hidden=!on;
  document.querySelector('.skybox').hidden=document.querySelector('.manifest').hidden=on;
  flightTime(fraction);
}
$('play').onclick=()=>play(!playing);
$('progress').oninput=e=>{play(false);flightTime(e.target.value/1000)};
$('plotBtn').onclick=()=>{changePlot(true);play(true)};
$('posterBtn').onclick=()=>changePlot(false);
new ResizeObserver(()=>{if(plotting)plot(atFraction(fraction))}).observe($('chart'));

let engine,scene,loadId=0,failed=false;
function clearWorld(){++loadId;engine?.clear();scene=null}
async function showWorld(host,id,configure,poster=id){
  const request=++loadId;
  const el=$(host);
  const staticView=()=>{
    const img=new Image();img.src=ASSETS[poster];img.alt='静态模型预览';el.replaceChildren(img);
    const tools=el.parentElement.querySelector('.view-tools');if(tools)tools.hidden=true;
    el.dataset.static='true';
    if(id==='rover')$('explode').hidden=true;
  };
  scene=null;
  staticView();
  if(failed)return;
  try{
    engine??=createWorld();
    if(!engine){failed=true;return}
    await engine.ready;
    if(request!==loadId)return;
    scene=engine.show(id,el);
    delete el.dataset.static;
    const tools=el.parentElement.querySelector('.view-tools');if(tools)tools.hidden=false;
    if(id==='rover'&&host==='labWorld')$('explode').hidden=false;
    configure?.(scene);
    engine.draw();
  }catch(error){
    console.error('3D 载入失败，改用模型预览',error);
    if(request===loadId){failed=true;clearWorld();staticView()}
  }
}
for(const tools of all('.view-tools')){
  const actions=[
    ['向左旋转','M4 11a8 8 0 1 1 2 7M4 4v7h7',()=>engine.turn(-.55)],
    ['缩小','M5 12h14',()=>engine.zoom(1.18)],['放大','M5 12h14M12 5v14',()=>engine.zoom(.84)],
    ['复位视角','M4 10V4h6M14 4h6v6M4 14v6h6M14 20h6v-6M10 12h4',()=>engine.reset()]
  ];
  for(const [name,d,act] of actions){
    const b=document.createElement('button');b.title=b.ariaLabel=name;b.innerHTML=glyph(d);b.onclick=act;tools.append(b);
  }
  tools.hidden=true;
}
let viewing=false,exploded=false;
function labView(ref){
  viewing=ref;exploded=false;
  $('labTitle').innerHTML=ref?'拆解祝融号。':'望向火星。';
  $('devices').innerHTML=(ref?[['太阳翼'],['导航相机'],['主动悬架'],['定向天线']]:instruments)
    .map(([s],i)=>`<button data-device="${i}">${s}</button>`).join('');
  goLabel('inspect',ref?'召集骑兵团':'研究祝融号');
  const link=document.querySelector('#lab .link');
  link.textContent=ref?'返回实验室':'召集骑兵团';
  link.onclick=()=>ref?labView(false):go(2);
  $('explode').hidden=true;$('explode').textContent='分解结构';
  setDevice(0);showWorld('labWorld',ref?'rover':'room');
}
function setDevice(i){
  const ref=[
    '沙尘遮住四片太阳翼，剩下的电够走多远？',
    '两台相机从不同角度观察地形，帮助火星车分辨石块和阴影。',
    '六轮和摇臂分担载荷。遇到碎石坡，哪只轮子会先离地？',
    '地面发来观测目标。车上先保存原始影像，等通信恢复再回传。'
  ];
  $('labBody').textContent=viewing?ref[i]:instruments[i][1];
  $('labNote').textContent=viewing?'祝融号 · 三维教学重建':instruments[i][2];
  all('#devices button').forEach((b,n)=>b.setAttribute('aria-pressed',i===n));
  if(scene&&chapter===1){
    engine.reset();
    if(viewing&&scene.rig?.views){
      const part=scene.rig.views[[0,2,1,4][i]];
      const target=part.object.getWorldPosition(scene.rig.model.position.clone()).toArray();
      scene.at=target;scene.view=target.map((t,k)=>t+part.offset[k]*1.5);
    }else if(!viewing&&!scene.rig){
      scene.at=[[-2.8,.8,.65],[3.45,1.2,-2.4],[.1,.7,-1.4],[3.52,.98,1.2]][i];
      scene.view=[[1,3.4,7.4],[5.6,3,5.4],[1.6,3.6,4.1],[6.5,3.6,6]][i];
    }
    engine.draw();
  }
}
$('devices').onclick=e=>{if(e.target.dataset.device!==undefined)setDevice(+e.target.dataset.device)};
$('inspect').onclick=()=>viewing?go(2):labView(true);
$('explode').onclick=()=>{
  if(!scene?.rig?.applyExplode)return;
  exploded=!exploded;
  scene.rig.applyExplode(+exploded);scene.rig.afterContact();
  scene.at=[0,.92,0];scene.view=exploded?[4.5,3.3,5.5]:[3.9,2.85,4.6];
  engine.reset();$('explode').textContent=exploded?'合拢结构':'分解结构';
};

let wave=0;
const orders=[
  ['天黑前，只够再拍一张','我想让车自己挑。AgentKnight，叫上大伙儿。','下达任务'],
  ['三队先动手','结构队给尺寸，电子队定引脚，科学队选观测目标。','查看进展'],
  ['等等，还有一种情况','天暗和打滑都测过。两件事碰在一起呢？','加派八人'],
  ['八个 Agent 来帮忙了','把明暗两种光照和两种路面搭配起来，每种各跑两次。其他队接着调车。','收回报告'],
  ['八组模拟记录都在这儿','我还得跟台架上的结果比一比，再定什么时候刹车。','查看研制过程']
];
const states=[
  ['待命','待命','待命','待命','待命','待命'],
  ['装配建模','标注目标','等待尺寸','核算功耗','等待引脚','等待基线'],
  ['图纸已交','候选图已交','备料中','引脚已交','联调中','缺交叉测试'],
  ['复核轮载','复核置信度','制造试件','压降复核','离线联调','增援复测'],
  ['装配体','候选图','试件清单','功耗表','板端回放','交叉报告']
];
function fleet(){
  $('strength').innerHTML=`AgentKnight · <b>${wave>=3?56:48}</b> 名智能体 · 协作推演`;
  const layers=[$('leftTeams'),$('rightTeams')];layers.forEach(l=>l.replaceChildren());
  let path='';
  for(const [i,[id,name,what,,,,color]] of teams.entries()){
    const node=document.createElement('button');
    node.className='team';node.style.setProperty('--tone',color);
    const count=i===5&&wave>=3?16:8;
    const active=wave>=2||wave===1&&[0,1,3].includes(i);
    node.toggleAttribute('data-ready',active);
    node.innerHTML=`<img src="${ASSETS[id]}" alt=""><div><strong>${name}</strong><small>${what}</small><em>${states[wave][i]}</em><span class="seats" aria-hidden="true">${Array.from({length:count},(_,j)=>`<i style="--i:${j}"></i>`).join('')}</span></div>`;
    node.onclick=()=>{
      const [,,,roles,out,handoff]=teams[i];
      modal(`<img src="${ASSETS[id]}" alt=""><h2>${name}</h2><p>${states[wave][i]} · 任务推演</p><h3>八个岗位</h3><p>${roles}</p><h3>交付 · ${out}</h3><p>${handoff}</p>`+
        (i===5&&wave>=3?'<h3>另派八个复核席位</h3><p>常光与弱光各分正常附着和低附着；每个组合由两个独立智能体复测，回传原始轨迹与冲突点。</p>':''));
    };
    const right=i%2;
    layers[right].append(node);
    const end=right?710:290,mid=right?646:354,y=83+Math.floor(i/2)*167;
    const d=`M500 72 C${mid} 72 ${mid} ${y} ${end} ${y}`;
    path+=`<path d="${d}"/>`;
    if(active)path+=`<path class="active" pathLength="100" d="${d}" style="stroke:${color};animation-delay:-${i*.22}s"/>`;
  }
  document.querySelector('.links').innerHTML=path;
  $('order').textContent=orders[wave][0];$('reply').textContent=orders[wave][1];
  goLabel('dispatch',orders[wave][2]);
  const skip=document.querySelector('#fleet .link');
  skip.textContent=wave===4?'重新调度':'查看研制过程';
  skip.onclick=()=>{if(wave===4){wave=0;fleet()}else go(3)};
}
$('dispatch').onclick=()=>{if(wave===4)go(3);else{wave++;fleet()}};

let phaseIndex=0;
$('phaseRail').innerHTML=stages.map(([name],i)=>`<button data-index="${i}"><span>${pad(i+1)}</span>${name}</button>`).join('');
function phase(i){
  phaseIndex=i;
  const [,question,jobs,how,deliver,check,ids]=stages[i];
  currentTab('.rail button',i);
  $('lesson').innerHTML=`<h3>${question}</h3><div class="agents">${ids.map(k=>`<img alt="${teams[k][1]}" src="${ASSETS[teams[k][0]]}">`).join('')}<small>${ids.map(k=>teams[k][1].split('与')[0]).join(' × ')}</small></div><p>${jobs}${how}</p><p><b>交付</b>${deliver}</p>`;
  $('replayMorning').hidden=i!==4;
  $('hours').textContent=`第 ${i*10+1}–${i*10+10} 小时 · ${stages[i][0]}`;
  $('review').textContent=check;
  $('backStage').disabled=i===0;
  goLabel('nextStage',i===9?'打开科学站':'下一阶段');
  const id=['room','rover','team','team','room','room','surface','team','surface','survey'][i];
  const poster=['room','exploded','circuit','radio','printer','rack','dune','radio','test','survey'][i];
  $('stageTag').textContent=['观测与立题','祝融号 · 结构参考','主板与接口','样车执行机构','3D 打印 · 清晨接力推演','地面站','候选目标 · 模拟场景','车载接口联调','火星环境 · 模拟复测','G37 · 科研构型设想'][i];
  showWorld('stageWorld',id,view=>{
    if(i===1){view.rig.applyExplode(.45);view.rig.afterContact()}
    if(i===4){view.view=[2.82,2.11,5.48];view.at=[3.9,1.13,1.26];view.fov=39}
    if(i===2||i===3||i===7){
      view.rig.setMode('overview');view.rig.setExplode([0,0,.72,.32,1,0,0,.13][i]);
      view.view=i===2?[.35,1.42,.45]:i===3?[-1,.52,.81]:[.6,.66,-1.06];
    }
    if(id==='surface'){view.rig.setMode('grab');view.rig.seek(i===6?.19:.58)}
  },poster);
}
$('phaseRail').onclick=e=>{const btn=e.target.closest('button');if(btn)phase(+btn.dataset.index)};
$('backStage').onclick=()=>phase(phaseIndex-1);
$('nextStage').onclick=()=>phaseIndex===9?go(4):phase(phaseIndex+1);
const desk=station($,()=>scene,()=>engine?.draw());

let countdown,launchFrame,flying=false,launched=false;
function aim(){
  const a=+$('phase').value/10,aimed=Math.abs(a-lead)<.06;
  $('phase').style.setProperty('--pos',a/90*100+'%');
  $('angle').textContent=a.toFixed(1)+'°';
  $('launchLine').textContent=aimed?'窗口已开启。约 259 天后，与火星相遇。':`等火星领先地球 ${lead.toFixed(1)}°。现在出发，到达交会点时还会错过 ${atFraction(1,a*pi/180).gap.toFixed(2)} 个天文单位。`;
  $('fire').disabled=!aimed;
}
function resetLaunch(){
  clearInterval(countdown);cancelAnimationFrame(launchFrame);
  flying=launched=false;
  $('phase').disabled=$('align').disabled=false;$('count').textContent='';goLabel('fire','模拟点火');
  document.querySelector('#launch h2').innerHTML='清华园，<br>准备升空。';
  if(scene?.lift){scene.lift(0);scene.at=[.5,7,0];scene.view=[4,6.4,31];engine.reset()}
  $('gateWorld').style.transform='';$('site').classList.remove('lit');
  aim();
}
$('phase').oninput=aim;
$('align').onclick=()=>{$('phase').value=Math.round(lead*10);aim()};
$('fire').onclick=()=>{
  if(launched){resetLaunch();return}
  if(flying||$('fire').disabled)return;
  flying=true;$('phase').disabled=$('fire').disabled=$('align').disabled=true;
  let n=3;$('count').textContent='03';
  function start(){
    clearInterval(countdown);
    $('count').textContent='点火';$('site').classList.add('lit');
    const since=performance.now();
    const tick=t=>{
      const v=clamp((t-since)/(reduced.matches?420:5500));
      if(scene?.lift){
        scene.lift(v);
        scene.at[1]=7+v*v*45;scene.view[1]=6.4+v*v*24;
        scene.at[0]=.5+v*6.5;
        engine.draw();
      }else $('count').textContent='模拟升空';
      if(v<1){launchFrame=requestAnimationFrame(tick);return}
      $('count').textContent='';document.querySelector('#launch h2').innerHTML='下一站，<br>火星。';$('launchLine').textContent='探测器从清华园升空，沿霍曼转移轨道飞向火星。';
      flying=false;launched=true;$('fire').disabled=false;goLabel('fire','再次推演');
    };
    launchFrame=requestAnimationFrame(tick);
  }
  countdown=setInterval(()=>{if(--n>0)$('count').textContent=pad(n);else start()},reduced.matches?320:850);
};
function leaveChapter(){
  if(chapter===4)desk.leave();
  if(chapter===5)resetLaunch();
  play(false);clearWorld();
  chapter=-1;
}
function go(i,reference=false){
  if(i===chapter||i<0||i>=names.length)return;
  leaveChapter();
  chapter=i;
  currentTab('nav button',i);currentTab('#steps button',i);
  sections.forEach((s,n)=>s.hidden=n!==i);
  $('position').textContent=`${pad(i+1)} / 06`;
  $('prev').disabled=i===0;$('next').disabled=i===5;
  switch(i){
    case 0:changePlot(false);break;
    case 1:labView(reference);break;
    case 2:fleet();showWorld('fleetWorld','team',v=>{
      v.rig.setMode('overview');v.view=[.94,.69,1.12];
    });break;
    case 3:phase(phaseIndex);break;
    case 4:desk.enter();showWorld('marsWorld','surface',v=>desk.setup(v));break;
    case 5:resetLaunch();showWorld('gateWorld','gate');break;
  }
  nav.querySelector('[aria-current]').scrollIntoView({block:'nearest',inline:'center'});
  window.scrollTo(0,0);
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-go]');if(btn)go(+btn.dataset.go);
});
$('prev').onclick=()=>go(chapter-1);$('next').onclick=()=>go(chapter+1);
document.addEventListener('keydown',e=>{
  if(chapter<0||$('modal').open||e.target.matches('input')||e.ctrlKey||e.altKey||e.metaKey)return;
  const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
  if(!d)return;
  e.preventDefault();
  if(chapter===3&&stages[phaseIndex+d])phase(phaseIndex+d);else go(chapter+d);
});
window.addEventListener('pagehide',()=>{desk.leave();play(false)});
window.addEventListener('pageshow',e=>{if(e.persisted&&chapter===4)desk.enter()});
beginShow($,{glyph,arrow},reduced,(shot,time)=>{
  if(shot.chapter===0)fraction=clamp(time/7);
  if(shot.chapter===2)wave=time<18?0:time<21.5?1:time<24?2:3;
  if(shot.chapter===3)phaseIndex=shot.stage;
  if(shot.chapter===5)$('phase').value=Math.round(lead*10);
  go(shot.chapter,shot.id==='reference');
},leaveChapter,()=>chapter===3?phaseIndex:null);
