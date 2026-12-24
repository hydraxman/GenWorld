const fields=[
  ['power','电池余量','%',0,100],['slope','坡度','°',-90,90],
  ['slip','轮滑率','%',0,100],['contrast','光谱对比度','%',0,100]
];
const trials={grab:['铲砂取样',8.8],chassis:['越障爬坡',10],avoid:['停车绕障',14]};
export function simulation(mode,f){
  const hump=Math.exp(-((f-.53)**2)/.014);
  const slip=(mode==='chassis'?36:6)*hump+4+2*Math.sin(38*f);
  return {
    power:92-9*f,
    slope:(mode==='chassis'?18:2)*Math.sin(Math.PI*2*(f-.24))*hump,
    slip,contrast:11+Math.sin(f*24)*3+Math.exp(-((f-.74)**2)/.002)*37
  };
}
function valid(m){
  return fields.every(([k,,,lo,hi])=>Number.isFinite(m?.[k])&&m[k]>=lo&&m[k]<=hi);
}
export function station($,scene,draw){
  let mode='grab',index=3,f=.26,running=false,disconnected=false,history=[];
  let frame,client,unsubscribe,active=false,lastFrame=0,remote=false,epoch=0,buffered=0;
  let cycling=false,advance;
  const canvas=$('scope');
  const status=text=>$('signalHint').textContent=text;
  function graph(){
    const W=canvas.clientWidth,H=canvas.clientHeight;
    if(!active||!W||!H)return;
    const pixel=Math.min(2,devicePixelRatio);
    canvas.width=W*pixel;canvas.height=H*pixel;
    const c=canvas.getContext('2d');c.scale(pixel,pixel);
    const [k,name,unit,lo,hi]=fields[index],pts=history.map(p=>p[k]);
    c.font='12px "Microsoft YaHei",sans-serif';c.fillStyle='#bbcfd9';
    c.fillText(name+' / '+unit,0,15);
    c.textAlign='right';c.fillText(remote?`${history.length} 个采样点`:'试验回放',W,15);
    for(let j=0;j<=3;j++){
      const y=29+(H-38)*j/3;
      c.fillStyle='#8d9daf';c.fillText(Math.round(hi-(hi-lo)*j/3),28,y+4);
      c.fillStyle='#6f9cbe44';c.fillRect(38,y,W-38,1);
    }
    if(!pts.length)return;
    const y=v=>29+(H-38)*(hi-v)/(hi-lo);
    const span=Math.max(pts.length-1,1);
    const x=i=>40+(W-48)*(pts.length===1?1:i/span);
    c.beginPath();pts.forEach((v,i)=>c.lineTo(x(i),y(v)));
    c.lineWidth=2;c.strokeStyle='#83e3d4';c.stroke();
    if(!remote){
      c.beginPath();c.moveTo(x(f*span),24);c.lineTo(x(f*span),H-6);
      c.strokeStyle='#ffa577';c.lineWidth=1;c.stroke();
    }
    const at=remote?span:Math.round(f*span);
    c.fillStyle='#ff7846';c.beginPath();c.arc(x(at),y(pts[at]??pts[0]),4,0,Math.PI*2);c.fill();
  }
  new ResizeObserver(graph).observe(canvas);
  $('signals').innerHTML=fields.map(([,name],i)=>`<button data-line="${i}">${name}<b>—</b></button>`).join('');
  function showPoint(){
    const p=remote?history.at(-1):history[Math.round(f*(history.length-1))];
    Array.from($('signals').children).forEach((el,i)=>{
      const [k,,unit]=fields[i];
      el.classList.toggle('active',index===i);
      el.setAttribute('aria-pressed',index===i);
      el.querySelector('b').textContent=p?(Math.round(p[k]*10)/10).toFixed(1)+unit:'—';
    });
    graph();
    const finding=(title,text)=>{$('finding').textContent=title;$('decision').textContent=text};
    if(remote){
      const risk=p?.slip>=30||p?.power<20;
      finding(p?'空间采样 · rover-01':'等待空间采样',!p?'未收到有效读数。':risk?'轮滑或余电越过演示阈值，建议人工复核。':p.contrast>=35?'光谱异常候选，需异角复拍与原始数据佐证。':'当前读数未触发演示阈值。');
      return;
    }
    const high=history.slice(0,Math.round(f*100)+1).findIndex(record=>record.contrast>=35);
    if(disconnected)finding('失联 · 本地停车',`已缓存 ${buffered} 条停车记录。重连后只补数据。`);
    else if(p.slip>=30)finding('车轮打滑','对照地形和轮速，检查影像有没有偏移。');
    else if(high>=0)finding('光谱异常 · 第 '+(high+1)+' 帧','对比度超过 35%。保留原帧，换角度复拍，交给人复核。');
    else finding('寻找异常岩层','地面选定目标，火星车筛出值得复拍的区域。');
  }
  function pause(){
    running=false;cancelAnimationFrame(frame);
    $('trial').textContent=f>=1?'重新试验':f>0?'继续试验':'运行试验';
  }
  function seek(){
    const rig=scene()?.rig;
    if(rig?.seek){rig.seek(f);draw()}
    showPoint();
  }
  function setup(view){
    const {rig}=view;rig.setMode(mode);rig.seek(f);
    if(mode==='avoid'){view.view=[3.1,3.28,.69];view.at=[0,.05,0];view.fov=53}
    else if(mode==='chassis'){view.view=[1.68,.65,.54];view.at=[0,.13,0];view.fov=41}
    else{view.view=[1.05,.56,.94];view.at=[0,.19,.1];view.fov=34}
  }
  function prepare(){
    pause();disconnected=false;buffered=0;f=0;index=mode==='grab'?3:2;
    history=Array.from({length:101},(_,i)=>simulation(mode,i/100));
    $('stationState').textContent='Lab Space · 模拟遥测';
    $('trial').disabled=false;$('trial').textContent='运行试验';
    $('outage').disabled=false;$('outage').textContent='模拟失联';
    $('source').textContent='接入空间数据';
    status('');
    for(const b of $('trials').children){b.disabled=false;b.setAttribute('aria-pressed',b.dataset.mode===mode)}
    if(scene()?.rig)setup(scene());
    seek();
  }
  function animate(now){
    if(!running)return;
    if(now-lastFrame>1000/24){
      f=Math.min(1,f+(now-lastFrame)/(trials[mode][1]*1000));
      lastFrame=now;seek();
    }
    if(f<1)frame=requestAnimationFrame(animate);
    else{
      pause();
      if(cycling)advance=setTimeout(()=>{
        const ids=Object.keys(trials);
        mode=ids[(ids.indexOf(mode)+1)%ids.length];
        prepare();run();
      },1200);
    }
  }
  function run(){
    if(f>=1)f=0;
    running=true;lastFrame=performance.now();$('trial').textContent='暂停试验';frame=requestAnimationFrame(animate);
  }
  function manual(){cycling=false;clearTimeout(advance)}
  $('twin').addEventListener('click',manual,true);
  document.addEventListener('visibilitychange',()=>{lastFrame=performance.now()});
  $('trial').onclick=()=>running?pause():run();
  $('trials').onclick=e=>{if(e.target.dataset.mode){mode=e.target.dataset.mode;prepare()}};
  $('signals').onclick=e=>{const b=e.target.closest('button');if(b){index=+b.dataset.line;showPoint()}};
  $('outage').onclick=()=>{
    pause();disconnected=!disconnected;
    if(disconnected)buffered=1;
    $('trial').disabled=disconnected;
    $('outage').textContent=disconnected?'恢复链路':'模拟失联';
    status(disconnected?'地面链路中断 · 本地安全策略接管':`补回 ${buffered} 条停车记录 · 等待人工继续`);
    showPoint();
  };
  function disconnect(){
    ++epoch;unsubscribe?.();unsubscribe=null;client?.dispose();client=null;remote=false;
  }
  $('source').onclick=async()=>{
    if(remote){disconnect();prepare();return}
    if(!window.LabSpace?.connect||window.parent===window){
      status('本地预览没有空间连接。请在 Lab Space 托管页中接入。');return;
    }
    pause();remote=true;const id=++epoch;history=[];showPoint();
    $('source').textContent='返回模拟';
    $('stationState').textContent='Lab Space · 空间数据（模型示意）';
    $('outage').disabled=$('trial').disabled=true;
    for(const b of $('trials').children)b.disabled=true;
    const points=new Map();
    const append=point=>{
      if(id!==epoch||point?.series!=='rover-01'||!valid(point.metrics))return false;
      const time=Date.parse(point.ts);
      if(!Number.isFinite(time))return false;
      points.set(point.id??point.ts,{time,m:point.metrics});
      if(points.size>120){
        const first=[...points.entries()].sort((a,b)=>a[1].time-b[1].time)[0];points.delete(first[0]);
      }
      return true;
    };
    const render=()=>{
      history=[...points.values()].sort((a,b)=>a.time-b.time).map(p=>p.m);
      status(history.length?`当前空间 · ${history.length} 条有效采样`:'未收到 rover-01 的完整数据。');
      showPoint();
    };
    status('正在连接当前空间…');
    try{
      client=window.LabSpace.connect({transport:'bridge'});
      const {points:rows}=await client.query({series:'rover-01',range:'24h',bucket:'raw',limit:120});
      if(id!==epoch)return;
      rows.forEach(append);render();
      unsubscribe=client.subscribe(point=>{
        if(id!==epoch)return;
        if(append(point))render();else status('数据与遥测定义不符，保留上次有效读数。');
      },{series:'rover-01',onError:()=>{if(id===epoch)status('空间订阅中断，请返回模拟后重连。')},
        onLagged:()=>{if(id===epoch)status('订阅有缺失，请重新接入。')}});
    }catch(e){if(id===epoch){status('空间读取失败：'+e.message);client?.dispose();client=null}}
  };
  return {
    setup,
    enter(auto=false){
      active=true;prepare();cycling=auto;
      if(auto)advance=setTimeout(run,1200);
    },
    leave(){active=false;manual();pause();disconnect()}
  };
}
