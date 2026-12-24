import {amber,ice,linen,mint,mix,smooth,tau} from './optics.js';
import {teams} from './mission.js';

export const morningStart=38;
export const extraSeconds=8;
export const morningCues=[
  [morningStart,3,'dawn','dawn','我还在睡，|实验室先醒了。',4],
  [41,3,'preheat','workshop','两只相机支架，|只预热一次。',4],
  [43.5,3,'print','workshop','一队打印支架，|另一队跑仿真。',4],
  [46.5,3,'measure','measure','早上八点，|我来量孔距。',4],
];

const clock='<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12"/><path d="M16 8v8l6 3M8 3 3 8m21-5 5 5"/></svg>';
const conditions='<div><b>低谷电价 · 低价算力 · 低碳时段</b><span>昨晚我已核准工单　现场有人值守</span></div>';

function memory(layer,label,value){
  const stack=[0,1,2].map(i=>`<path d="M2 ${7+i*8}l14-5 14 5-14 5z" fill="currentColor" opacity="${i===layer?1:.28}"/>`).join('');
  return `<svg class="layers" viewBox="0 0 32 30" aria-hidden="true">${stack}</svg><b>${label}</b><span>${value}</span>`;
}

export const handoffs={
  brief:memory(0,'我的原则','先看证据，再下结论'),
  design:memory(1,'项目记忆','支架孔距 32.0 mm'),
  dawn:`${clock}<div><b>AgentKnight 定时任务</b><span>每天 06:00　检查打印队列</span></div>`,
  preheat:conditions,
  print:conditions,
  measure:memory(2,'临时记忆','仿真完成 · 两件支架待验收'),
};

// All times are positions in a film. There is no scheduler, network or device connection.
export function morning(o,images){
  const {c,pose,still,wash,light,flare,dot,rule,text,arc,signal,sky,motes,ring,brackets}=o;
  function dawn(t){
    const p=smooth(38,41,t),pulse=smooth(38.35,38.95,t);
    sky(t,.41);
    pose(1094,462,.797+.047*p);
    c.translate(-1278,-642);
    c.drawImage(images.dorm,0,0);
    light(2033,445,675,'#ffac6e',.12+.23*p,.65);
    light(768,745,218,'#ff9856',.24);
    light(778,868,148,amber,.14+.18*pulse);
    c.restore();
    wash(105,0,837,0,'#050d1af9','#050d1aec','#050d1a63','#050d1a00');
    wash(0,900,0,674,'#06101dc7','#08111b00');
    const origin=1094-523*(.797+.047*p);
    const stage=smooth(38.28,38.89,t);
    c.save();c.globalAlpha=stage;
    signal([origin,685,origin-41,787,151,699,151,579],(t-38.28)*.59,amber,.83);
    for(const s of [0,.5]){
      const q=(s+(t-38)*.64)%1;
      ring(origin,650,76+q*57,36+q*48,'#ffb16e',(1-q)**2*.53,1.35);
    }
    c.restore();
    motes(t,577,40,956,712,.36,.27);
  }

  function squads(t,printing){
    const strength=smooth(41,41.43,t);
    c.save();c.globalAlpha=strength;
    light(194,571,164,'#ffa858',.18);
    still('chief',194,570+3*Math.sin(t*4),160);
    for(const [row,index] of [2,5].entries()){
      const [id,,,,,,tone]=teams[index],y=493+148*row;
      signal([246,568,324,568,298,y,379,y],(t-41)*.87+row*.38,tone);
      still(id,417,y+2*Math.sin(t*4.4+row),105);
      const job=row?(printing?'GPU 视野仿真':'核对图纸版本'):(printing?'自动打印 × 2':'喷头自动预热');
      text(row?'验证队':'制造队',479,y-15,20,tone,'left',true);
      text(job,479,y+18,23,linen);
      const link=row?[632,y+12,708,656,730,853,1391,689]:[638,y+8,718,484,797,435,883,435];
      signal(link,t*.83-row*.17,tone,.82);
    }
    c.restore();
  }

  function thermal(t){
    const heat=smooth(41.22,43.47,t),progress=smooth(43.5,46.03,t),lift=smooth(46.03,46.41,t);
    const push=smooth(42.82,45.27,t);
    const print=t>=43.5,scale=.63+.42*push;
    sky(t,.46);
    c.save();c.globalAlpha=.57;
    c.drawImage(images.rack,790,0,526,995,1256,-49,571,1078);
    c.restore();
    wash(1186,0,1544,0,'#051322','#0a172fb0','#070f2100');
    wash(0,900,0,690,'#030b19dd','#02081200');
    light(1088,613,693,ice,.28);
    if(print){
      for(let i=0;i<6;i++){
        const a=(t*1.38+i*.24)%1;
        light(1435,623-87*i,31,mint,1-a);
      }
    }
    squads(t,print);
    pose(1117,445,scale);
    c.translate(-560,-719-281*push);
    light(551,1260,449,'#429aa1',.39,.29);
    c.drawImage(images.forge,0,0);
    c.save();
    c.beginPath();c.rect(380,83,355,300);c.clip();
    ring(560,263,162,162,'#ff9546',.49,4,-1.54-progress*3.2,-.44-progress*3.2);
    c.restore();
    const layer=1223-182*progress;
    const sweep=Math.cos((t-43.5)*tau*2.19);
    const span=112+71*(1-smooth(.22,1,progress));
    const x=mix(549,560-span*sweep,smooth(42.96,43.5,t));
    const y=mix(874,layer, smooth(42.66,43.5,t))-157*lift;
    if(progress>0){
      for(const center of [448,672]){
        c.beginPath();c.ellipse(center,1224,118,18,0,0,tau);c.fillStyle='#0a0d195c';c.fill();
      }
      c.save();c.beginPath();c.rect(324,layer,473,1225-layer);c.clip();
      c.drawImage(images.mount,0,0);c.restore();
    }
    const rail=c.createLinearGradient(0,y-184,0,y-152);
    rail.addColorStop(0,'#d2e2ee');rail.addColorStop(.18,'#688297');
    rail.addColorStop(.55,'#35455b');rail.addColorStop(1,'#9db3c4');
    c.fillStyle=rail;c.fillRect(282,y-184,557,32);
    rule([291,y-166,831,y-166],'#13212f',.94,6);
    const wire=[428,145,174,153,243,y-542,x,y-244];
    arc(wire,'#202137',.96,14);arc(wire,amber,.93,8);
    c.drawImage(images.head,x-560,y-722);
    light(x,y-24,121,amber,.81*heat);
    light(x,y-11,39,'#fff6b4',.92*heat);
    light(x,1219,218,'#ff813c',.55*heat,.23);
    const offset=Math.abs(112-Math.abs(x-560));
    const onMaterial=offset<91-50*smooth(.45,1,progress)&&
      (offset>40||Math.hypot(layer-1109,offset)>40);
    if(print&&progress<1&&onMaterial){
      flare(x,y,51,amber,.89+.08*Math.cos(27*t));
      dot(x,y,3.2,'#fff8bc');
    }
    c.restore();
    motes(t,588,80,1008,728,.37,.48);
  }

  function measure(t){
    const p=smooth(46.5,49,t);
    sky(t,.29);
    light(992,428,699,'#5587bd',.45);
    light(1438,184,596,'#ffb269',.42);
    c.save();c.globalAlpha=.34;
    for(let i=0;i<17;i++){
      rule([657+i*55,144,657+i*55,777],ice,.22);
      if(i<12)rule([614,163+55*i,1556,163+55*i],ice,.22);
    }
    c.restore();
    pose(1111,441,.89+.05*p);
    c.translate(-704,-558);c.drawImage(images.measure,0,0);
    const q=smooth(46.82,47.46,t);
    c.save();c.globalAlpha=q;
    brackets(878,526,237,157,mint,t);
    rule([897,439,963,344,963,291],mint,.9,2);
    text('孔距  32.0 mm',963,257,26,mint,'center',true);
    c.restore();c.restore();
    still('drawing',178,650,104);
    still('print',288,650,104);
    still('code',398,650,104);
    signal([429,660,523,700,682,728,878,659],(t-46.5)*.65,mint,.88);
    motes(t,511,116,998,647,.34,.52);
  }
  return (shot,t)=>{
    if(shot.id==='dawn')dawn(t);
    else if(shot.id==='measure')measure(t);
    else thermal(t);
  };
}
