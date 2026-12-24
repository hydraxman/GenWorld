import {amber,ice,linen,mint,mix,smooth,tau} from './optics.js';
import {teams} from './mission.js';
import {plateBounds} from './printer.js';

export const morningStart=38;
export const extraSeconds=8;
export const morningCues=[
  [morningStart,3,'dawn','agent','好好睡吧，我来搞定。',4],
  [41,3,'preheat','agent','两只支架一起打，省一次预热。',4],
  [43.5,3,'print','agent','趁它打印，再算一遍相机的视野。',4],
  [46.5,3,'measure','student','早！我来量量孔距。',4],
];

const clock='<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12"/><path d="M16 8v8l6 3M8 3 3 8m21-5 5 5"/></svg>';

function memory(layer,label,value){
  const stack=[0,1,2].map(i=>`<path d="M2 ${7+i*8}l14-5 14 5-14 5z" fill="currentColor" opacity="${i===layer?1:.28}"/>`).join('');
  return `<svg class="layers" viewBox="0 0 32 30" aria-hidden="true">${stack}</svg><b>${label}</b><span>${value}</span>`;
}

export const handoffs={
  brief:memory(0,'我的原则','留好原图，拿证据说话'),
  design:memory(1,'项目记忆','支架孔距 32.0 mm'),
  dawn:`${clock}<div><b>AgentKnight 定时任务</b><span>每天 06:00　检查打印队列</span></div>`,
  preheat:'<b>工单已核准</b><span>现场有人值守</span>',
  print:'<span>低谷电价 · 低价算力 · 低碳时段</span>',
  measure:memory(2,'临时记忆','仿真完成 · 两件支架待验收'),
};

// All times are positions in a film. There is no scheduler, network or device connection.
export function morning(o,images){
  const {c,pose,layer,still,wash,light,flare,dot,rule,text,arc,signal,motes,ring,brackets}=o;
  function plate(id,x=0,y=0){
    const [left,top]=plateBounds[id];
    c.drawImage(images[id],left+x,top+y);
  }
  function dawn(t){
    const enter=1-smooth(36.92,39.18,t),p=smooth(38,41,t),toLamp=smooth(39.93,41.56,t);
    still('dusk',788-42*p,231+58*p,1850);
    light(1320,396-60*p,713,'#ff955f',.45+.26*p,.4);
    const z=1.066+1.5*enter**2+1.02*toLamp**2;
    const x=Math.min(367*z-5,345+378*enter+356*toLamp);
    const y=Math.max(906-242*z,663-233*enter+90*toLamp);
    pose(x,y,z);c.translate(-367,-658);
    c.drawImage(images.dorm,0,0,1600,900);
    light(1326,388,493,'#ffbb7c',.14+.21*p,.56);
    light(301,432,211,'#ff8941',.38+.39*toLamp);
    light(367,658,176,amber,.22+.13*Math.cos((t-38)*5),.56);
    motes(t,304,88,1202,657,.34,.22,59);
    c.restore();
    const q=smooth(39.63,41.19,t);
    if(q>0&&q<1)signal([x+81,y-28,829,482,578,120,1016,183],q,amber,.86);
  }

  function squads(t,printing){
    const strength=smooth(40.79,41.76,t)*(1-smooth(45.57,46.53,t));
    pose(29,4,1.01,0,strength);
    light(183,437,164,'#ffa858',.21);
    still('chief',183,432+8*Math.sin(t*3),202);
    for(const [row,index] of [2,5].entries()){
      const [id,,,,,,tone]=teams[index],y=311+245*row;
      signal([246,433,324,433,298,y,379,y],(t-41)*.87+row*.38,tone);
      still(id,395,y+4*Math.sin(t*4.4+row),134);
      const job=row?(printing?'模拟视野':'核对图纸'):(printing?'打印两件':'预热喷头');
      text(row?'验证队':'制造队',471,y-17,21,tone,'left',true);
      text(job,471,y+18,24,linen);
      const link=row?[594,y+12,708,656,730,853,1391,689]:[591,y+8,718,361,797,435,883,435];
      signal(link,t*.83-row*.17,tone,.82);
    }
    c.restore();
  }

  // Register the right-hand print and the caliper view on the same circular opening.
  function mountView(t){
    const push=smooth(42.15,45.83,t),match=smooth(45.63,47.27,t);
    const size=.63+.61*push;
    return {
      x:mix(1021+112*size,793,match),
      y:mix(422+(1110-719-315*push)*size,353,match),
      scale:size*(1+1.18*match)
    };
  }
  function thermal(t){
    const heat=smooth(41.22,43.47,t),progress=smooth(43.5,46.03,t),lift=smooth(46.03,46.41,t);
    const print=t>=43.5,view=mountView(t),arrive=1-smooth(40.37,42.24,t);
    c.save();c.globalAlpha*=.55;
    c.drawImage(images.rack,790,0,526,995,1206+66*arrive,-49,571,1078);
    c.restore();
    wash(1103,0,1492,0,'#051322','#0a172fb0','#070f2100');
    wash(0,900,0,690,'#030b19dd','#02081200');
    light(1088,613,693,ice,.28);
    if(print){
      for(let i=0;i<6;i++){
        const a=(t*1.38+i*.24)%1;
        light(1435,623-87*i,31,mint,1-a);
      }
    }
    squads(t,print);
    pose(view.x-244*arrive,view.y+78*arrive,view.scale+.4*arrive);
    c.translate(-672,-1110);
    light(551,1260,449,'#429aa1',.39,.29);
    plate('forge');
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
      plate('mount');c.restore();
    }
    const rail=c.createLinearGradient(0,y-184,0,y-152);
    rail.addColorStop(0,'#d2e2ee');rail.addColorStop(.18,'#688297');
    rail.addColorStop(.55,'#35455b');rail.addColorStop(1,'#9db3c4');
    c.fillStyle=rail;c.fillRect(282,y-184,557,32);
    rule([291,y-166,831,y-166],'#13212f',.94,6);
    const wire=[428,145,174,153,243,y-542,x,y-244];
    arc(wire,'#202137',.96,14);arc(wire,amber,.93,8);
    plate('head',x-560,y-722);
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
    const view=mountView(t),dive=smooth(48.04,49.5,t);
    const scale=view.scale*.355+.032*smooth(47,48.2,t)+4.38*dive*dive;
    const x=mix(view.x,749,dive),y=view.y+64*dive;
    light(844,461,754,'#5587bd',.32*(1-dive));
    pose(x,y,scale);c.translate(-610,-443);
    plate('measure');
    c.save();c.globalAlpha*=smooth(46.82,47.46,t)*(1-smooth(47.97,48.56,t));
    brackets(878,526,237,157,mint,t);
    rule([897,439,963,344,963,291],mint,.9,2);
    text('孔距  32.0 mm',963,257,26,mint,'center',true);
    c.restore();c.restore();
    motes(t,224,116,1269,647,.34,.52);
  }
  return t=>{
    if(t<41.22)layer(smooth(36.92,37.94,t)*(1-smooth(40.36,41.22,t)),()=>dawn(t));
    if(t>40.36&&t<47.06)layer(smooth(40.36,41.22,t)*(1-smooth(46.12,47.06,t)),()=>thermal(t));
    if(t>46.11)layer(smooth(46.11,46.94,t)*(1-smooth(48.8,49.51,t)),()=>measure(t));
  };
}
