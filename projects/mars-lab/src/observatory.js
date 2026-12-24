import {eccentricAnomaly,transfer} from '../../mars-rover/transfer-math.js';
import {teams,stages} from './mission.js';
import {simulation} from './station.js';
import {optics,tau,amber,ice,mint,linen,limit,mix,smooth,point} from './optics.js';
import {expedition} from './expedition.js';
import {extraSeconds,morning} from './morning.js';

const route=[597,636,670,136,1091,-5,1380,298];
const pathNames=['悬架图','复拍策略','试件清单','功耗表','控制固件','测试报告'];
const paths=[
  [800,308,668,237,571,245,413,245],[800,308,932,237,1029,245,1187,245],
  [800,308,594,294,582,467,413,467],[800,308,1006,294,1018,467,1187,467],
  [800,308,493,357,687,689,413,689],[800,308,1107,357,913,689,1187,689]
];

export function observatory(canvas,images){
  const o=optics(canvas,images);
  const {c,resize,pose,still,fill,wash,light,flare,dot,ring,rule,text,arc,signal,stream,scan,sky,motes,floor,brackets,compose}=o;
  const {surface,launch}=expedition(o,images);
  const shift=morning(o,images);
  function craft(x,y,angle){
    pose(x,y,1,angle);
    const gold=c.createLinearGradient(0,-12,0,12);
    gold.addColorStop(0,'#ffffdc');gold.addColorStop(.42,'#f8bc59');gold.addColorStop(1,'#72390e');
    for(const s of [-1,1]){
      c.fillStyle='#bea672';c.fillRect(-2,10*s,4,12*s);
      for(let j=0;j<3;j++){
        const py=s*(18+j*13);
        c.fillStyle='#c4d1cb';c.fillRect(-13,py,26,12*s);
        c.fillStyle=j%2?'#204275':'#264e7f';c.fillRect(-12,py+s,24,10*s);
        for(let i=0;i<7;i++)rule([-9+3*i,py+s,-9+3*i,py+11*s],'#a0bbee',.56,.52);
        rule([-11,py+6*s,11,py+6*s],ice,.39,.6);
      }
    }
    c.fillStyle=gold;c.fillRect(-18,-11,29,22);
    c.fillStyle='#e3e9ea';c.fillRect(-19,-12,6,24);c.fillRect(8,-8,8,16);
    c.fillStyle='#6d879f';c.fillRect(-24,-6,6,12);
    for(let k=0;k<4;k++)rule([-10+k*4,-9,-10+k*4,9],'#633b18',.7,.9);
    c.beginPath();c.ellipse(14,0,11,15,0,-tau/4,tau/4);c.fillStyle='#fff7e1';c.fill();
    rule([15,0,33,0],linen,1,1.2);dot(33,0,1.7,linen);
    flare(-25,0,19,amber,.95);c.restore();
  }
  function transferView(t){
    const ending=t>=76,entry=ending?1-smooth(76,79.9,t):0;
    const push=ending?0:smooth(4.45,7.97,t),p=ending?0:limit(t/7.1);
    const q=.072+.928*eccentricAnomaly(Math.PI*p,transfer.e)/Math.PI;
    sky(t);
    const zoom=1+.023*Math.sin(p*Math.PI)+.62*push+.31*entry;
    pose(1257+126*push+23*entry,457+145*push+40*entry,zoom);
    c.translate(-1257,-457);
    const a=ending?0:t;
    light(1062,218,575,'#f97a36',.55);
    arc([122,918,642,431,1080,511,1642,623],'#afcafd',.22);
    arc([700,955,1015,513,1399,352,1702,308],'#afcafd',.18);
    arc([303,976,422,635,728,552,1264,661],ice,.10);
    still('mars',1288,485,897,1,-.051+.015*a);
    const sx=1288-448.5*Math.cos(.79),sy=485-448.5*Math.sin(.79);
    flare(sx,sy,99+5*Math.sin(a*3),amber,.85);
    light(sx-17,sy-10,242,'#ffac74',.42,.28);
    const trail=ending?0:smooth(4.09,5.47,t);
    c.globalAlpha=ending?smooth(79.39,80,t):1-trail;
    light(552,679,185,'#438fee',.58);
    still('earth',553,678,193,1,.042-.023*a);
    flare(606,598,36,ice,.55);
    c.globalAlpha=ending?smooth(79.39,80,t):1;
    c.setLineDash([2.5,7]);arc(route,'#ffe9cc',.81,1.55,1,q);c.setLineDash([]);
    arc(route,amber,.13,9,q,.47*trail);arc(route,'#ff9351',1,2.25,q,.47*trail);
    arc(route,'#fff1c7',.9,1.7,q,Math.max(0,q-.09));
    const [x,y]=point(route,q),[u,v]=point(route,q+.001);
    const bearing=Math.atan2(v-y,u-x);
    ring(1380,298,11,11,linen,.92,1.35);dot(1380,298,3.8,linen);
    const wave=(a*.64)%1;ring(1380,298,12+wave*25,12+wave*25,linen,.65*(1-wave));
    for(let j=0;j<28;j++){
      const phase=(.037*j+a*.41)%1,d=phase*.112;
      if(d>q)continue;
      const [xx,yy]=point(route,q-d);
      dot(xx+Math.sin(j*46)*phase*8,yy+Math.sin(j*23)*phase*8,1.6*(1-phase),'#ffb55c',1-phase);
    }
    craft(x,y,bearing);
    c.restore();
    if(!ending){
      const label=1-smooth(3.6,4.35,t);
      c.save();c.globalAlpha=label;
      rule([656,159,722,159,764,199],linen,.54);
      text('霍曼转移轨道',641,158,21,linen,'right');
      text(`约 ${Math.round(transfer.flightDays)} 天`,641,190,18,'#f9bd91','right');
      c.restore();
    }
    wash(5,0,760,0,'#03081185','#070e173c','#040c1700');
    if(ending)light(1040,400,740,amber,entry*.36,.12);
  }

  function observer(t){
    const pull=1-(1-limit((t-8)/1.85))**4;
    sky(t,.31);
    const z=mix(2.44,1.02,pull)-.019*(t-9);
    pose(mix(1150,1325,pull),mix(323,111,pull),z);
    c.translate(-1025,-126);
    c.drawImage(images.observer,0,0);
    light(915,339,216,ice,.21);
    light(1010,134,275,amber,.26);
    c.fillStyle='#91e4ff12';c.beginPath();c.moveTo(924,311);c.lineTo(942,369);
    c.lineTo(1080,110);c.lineTo(1014,88);c.fill();
    signal([925,325,960,277,984,202,1049,94],t*.64,ice,.62);
    flare(920,326,41,ice,.84);
    c.restore();
    wash(288,0,903,0,'#050e18d1','#071222a8','#0b152600');
    wash(0,900,0,691,'#07102170','#0b152600');
    motes(t,500,125,1000,710,.56,.43);
  }
  function reference(t){
    sky(t,.27);light(1140,482,661,'#398fcb',.45);
    const wide=smooth(13.37,14.04,t);
    pose(1086,414,1.3-.35*smooth(12,15.9,t));c.translate(-807,-526);
    c.globalAlpha=1-wide;c.drawImage(images.lens,0,0);
    for(const [x,y] of [[556,529],[883,583]]){
      flare(x,y,54,ice,.75);
      ring(x,y,62,62,ice,.6,1.6,t*2,t*2+4.1);
    }
    c.restore();
    if(wide){
      c.save();c.globalAlpha=wide;
      floor(1097,713,329,t);
      still('rover',1087,401,1778-71*(t-13.37));
      scan(116+615*smooth(13.8,15.4,t),655,1566,ice,1-smooth(15.07,15.4,t));
      c.restore();
    }
    wash(310,0,725,0,'#060d1abe','#07152b50','#07142600');
    motes(t,554,73,1025,760,.63);
  }

  function formation(t){
    sky(t,.36);
    const form=smooth(17.32,18.51,t),issue=smooth(21.31,21.91,t),assist=smooth(23.83,24.37,t);
    const y=mix(382,274,form);
    const pulse=(1-((t*2)%1))**3;
    light(800,408,548,'#2c7892',.6);
    c.save();c.globalAlpha=1-.77*form;
    stream([-80,775,348,666,307,266,796,y+79],t,mint,81);
    stream([1680,72,1164,118,1350,483,800,y+79],t,amber,82);
    c.restore();
    for(let i=0;i<4;i++){
      const r=mix(240+i*27,178+i*39,form)+pulse*1.6;
      const a=t*(i%2?.36:-.56)+i*.4;
      ring(800,y+58,r,r*(1-.46*form),ice,.15,.9);
      ring(800,y+58,r,r*(1-.46*form),i%2?mint:amber,.56,1.36,a,a+1.49);
    }
    for(let i=0;i<48;i++){
      const p=limit((t-16)*1.3-i*.008),a=tau*i/48+t*.13;
      const r=265+71*(i%3)+323*(1-p)**3;
      const xx=800+Math.cos(a)*r*1.46,yy=371+Math.sin(a)*r*.77;
      light(xx,yy,13,teams[i%6][6],.85*(1-form));
      dot(xx,yy,1.8,linen,(1-form)*.88);
    }
    if(form){
      for(let i=0;i<6;i++){
        const color=teams[i][6],p=paths[i];
        const active=i===5?1:1-.76*issue+.37*assist;
        c.save();c.globalAlpha=form*active;
        const tone=i===5&&issue>.4&&assist<.5?amber:color;
        signal(p,(t-17.63)*.78-i*.076,tone);
        const x=p[6],a=p[7];
        if(t>19)signal([x,a,x+(i%2?-84:84),a,598+i*67,590,800,596],t*.76-i*.1,tone,.73);
        c.restore();
      }
      const lift=17*assist;
      c.save();c.globalAlpha=form;
      floor(800,680-lift,186,t);
      still('team',800,548-lift+Math.sin(t*2)*3,509);
      scan(445+207*((t*.43)%1)-lift,585,1015,ice,.42);
      c.restore();
    }
    const size=mix(516,274,form)*(1+.01*Math.sin(2.6*t));
    const bob=y+6*Math.sin(2.7*t);
    light(800,y,size*.93,'#ffe59a',.27);
    still('chief',800,bob,size);
    flare(800,bob+.155*size,size*.17,mint,.61+pulse*.25);
    if(form){
      c.save();c.globalAlpha=form;
      text('骑兵团长',800,403,19,'#ffe1a1','center',true);
      for(const [i,[id,name,,,,,color]] of teams.entries()){
        const side=i%2?1:-1,row=Math.floor(i/2),x=800+side*(444+(row===1?50:0)),y=234+row*222;
        const arrive=smooth(17.55+.132*i,18.42+.12*i,t);
        const focus=i===5?1:1-.46*issue+.33*assist;
        const alert=i===5?issue*(1-assist):0;
        const tone=alert>.45?amber:color;
        c.save();c.globalAlpha*=arrive*focus;
        c.translate(x+side*212*(1-arrive),y);
        if(alert){light(0,0,239,amber,.34);brackets(0,2,396,169,amber,t)}
        floor(0,53,139,t+.3*i,tone);
        const positions=[[-119,-48],[-44,-61],[119,-48],[-151,10],[-79,-3],[79,-3],[151,10]];
        for(let j=0;j<7;j++){
          const [u,v]=positions[j];
          const appear=smooth(17.9+i*.08+j*.052,18.46+i*.08+j*.052,t);
          still(id,u*appear,v+4*Math.sin(t*2+j),j<3?61:79,appear*(j<3?.55:.86),0,side===1);
        }
        still(id,0,2+3*Math.cos(t*2.2+i),133,1,0,side===1);
        text(name,-8,104,23,linen,'right',true);
        text(alert>.5?'缺少复测':pathNames[i],10,104,19,tone);
        c.restore();
      }
      if(assist){
        for(let j=0;j<8;j++){
          const p=smooth(23.8+j*.056,24.44+j*.056,t);
          const x=800+(j-3.5)*54;
          signal([x,760,x,786,1070,736,1125,696],t*1.18+.125*j,amber,.48*p);
          still('code',x,733+(1-p)*150,60,p);
        }
      }
      text((assist>.5?'AgentKnight  ·  56 名智能体':'AgentKnight  ·  多智能体协作')+'  ·  推演',800,823,18,'#cbdae1','center');
      c.restore();
    }
    motes(t,60,150,1480,639,.52,.87);
  }

  function trace(field,f,x,y,w,h,tone){
    const values=[];
    for(let i=0;i<=100;i++){
      const n=Math.min(f,i/100);
      values.push(x+w*n,y-h*simulation('chassis',n)[field]/50);
      if(n===f)break;
    }
    for(let j=0;j<=4;j++)rule([x,y-h*j/4,x+w,y-h*j/4],ice,.2);
    rule(values,tone,.95,2.5);
    const end=values.slice(-2);light(...end,24,tone);dot(...end,3.7,linen);
  }
  function bench(shot,t,a){
    const p=a/(shot.end-shot.at),stage=shot.stage;
    sky(t,.38);light(1090,440,548,'#407e9e',.42);
    const focus=1084+18*Math.sin(t*.8);
    if(stage===0){
      pose(focus,444,.855-.076*p);c.translate(-800,-565);
      c.drawImage(images.room,0,0);
      for(const [j,[x,y]] of [[820,533],[1310,474],[1131,620]].entries())
        signal([910,278,902,398,x,348,x,y],t*.79+j*.33,mint,.94);
      flare(582,404,72,ice,.86);flare(910,278,55,amber,.69);c.restore();
    }else if(stage===1){
      floor(focus,729,333,t);
      const z=1-.085*p;
      pose(focus,433,z);c.translate(-800,-517);
      c.drawImage(images.exploded,0,0);
      for(const [i,[x,y]] of [[867,855],[995,766],[1100,692],[506,683]].entries()){
        const k=smooth(.12,.71,a-i*.1);
        rule([x,y-138*k,x,y+19],mint,.53*k,1.1);
        ring(x,y,47,42,mint,.95*k,1.2,t+i,t+i+4.6);
        light(x,y,47,ice,.42*k);
      }
      rule([437,362,437,285,638,285],mint,.68);
      text('CAD',444,266,18,mint);
      scan(160+p*730,284,1316,ice,.87);
      c.restore();
    }else if(stage===2){
      const z=.83-.109*p;
      pose(focus,447,z,.038-.093*p);c.translate(-800,-527);
      light(800,481,646,mint,.33);
      for(let j=0;j<14;j++){
        const sign=j%2?1:-1,y=288+Math.floor(j/2)*83;
        signal([800,y,800+sign*600,y,800+sign*514,y+147,800+sign*1060,y+183],t*.83+j*.097,mint,.42);
      }
      c.drawImage(images.circuit,0,0);
      for(let j=0;j<5;j++){
        const n=((t*.63+j*.2)%1);
        flare(mix(488,870,n),mix(436,169,n),27,mint,.87);
      }
      flare(830,532,132,amber,.52);c.restore();
    }else if(stage===3){
      pose(focus,424,.79-.073*p);c.translate(-800,-556);
      c.drawImage(images.radio,0,0);
      signal([745,534,739,313,1150,430,1167,514],a*.92,mint);
      signal([745,534,560,613,311,492,337,691],a*.92+.32,amber);
      flare(745,534,110,mint,.89);brackets(751,515,198,91,mint,t);
      rule([746,466,746,217,820,143,1020,143],mint,.77,1.3);
      text('ESP32',839,112,30,mint,'left',true);c.restore();
    }else if(stage===5){
      still('test',1080,276,1170+48*p);
      wash(520,0,862,0,'#050e1a','#050e1ab1','#050e1a00');
      wash(0,537,0,414,'#050e1a','#050e1a00');
      const f=.1+.78*p,X=700,W=750;
      const slip=simulation('chassis',f).slip;
      text('Lab Space',X,576,25,linen,'left',true);
      text(`轮滑率  ${slip.toFixed(1)}%`,X+W,576,22,slip>=30?amber:mint,'right');
      trace('slip',f,X,763,W,144,slip>=30?amber:mint);
      brackets(1032,411,156,155,linen,t);scan(193+271*p,716,1438,mint);
    }else if(stage===6){
      const target=smooth(.62,1.32,a);
      still('rack',804,428,1630,1-target);
      still('basin',579,272,2290,target);
      wash(374,0,1030,0,'#040b16','#040b16ed','#040b16a0','#050d1800');
      wash(0,0,0,367,'#090d1cda','#080d1b00');
      if(target<1){
        for(let j=0;j<9;j++)signal([1160,131+j*73,952,150+j*73,1015,405,778,402],t+j*.062,mint,1-target);
      }
      if(target){
        c.save();c.globalAlpha=target;
        brackets(1103,463,561,327,mint,t);
        scan(300+310*smooth(.86,2.46,a),763,1500,ice);
        text('GPU   /   视觉模型与基准算法',827,242,21,linen);c.restore();
      }
    }else if(stage===7){
      const resume=smooth(47.8,48.62,t);
      const x=1212,y=245;
      light(x,y,263,'#457aaa',.54);
      still('earth',x,y,274,.55+.43*resume,t*.048);
      still('radio',1046,602,828);
      fill('#020814',.55*(1-resume));
      const route=[1023,569,864,414,921,249,1110,259];
      if(t<48){
        c.setLineDash([3,10]);arc(route,amber,.6,1.5);c.setLineDash([]);
        const cut=smooth(46,46.76,t);
        arc(route,amber,1-cut,2,.51-.48*cut);arc(route,amber,1-cut,2,1,.55+.41*cut);
        flare(...point(route,.53),112,amber,1-cut);
      }else{
        signal(route,t*.67,ice,resume);signal(route,t*.67+.5,ice,resume);
        light(1023,569,85,mint,.7);
      }
    }else if(stage===8){
      const scale=1.06+.068*p;
      pose(1021,475,scale);c.translate(-805,-491);
      c.drawImage(images.test,0,0);
      c.restore();fill('#111634',.42);
      wash(255,0,1150,0,'#040c17','#050e1cdb','#040e1c00');
      const f=.36+.33*p, slip=simulation('chassis',f).slip;
      const x=1021+(739-805)*scale,y=475+(646-491)*scale;
      brackets(x,y,246,245,slip>=30?amber:mint,t);
      signal([x,y-106,788,339,954,145,1080,145],t*.8,amber);
      text(`轮滑率   ${slip.toFixed(1)}%`,1100,145,23,linen);
      light(x,y,160,amber,.26);
    }else{
      const built=smooth(.27,1.91,a);
      const x=1092,y=433,z=.95-.09*p;
      floor(x,740,309,t);
      const h=814*built+38;
      c.save();c.beginPath();c.rect(500,h,1100,900-h);c.clip();
      still('assembly',x,y-27,1260);c.restore();
      c.save();c.beginPath();c.rect(500,0,1100,h);c.clip();
      still('survey',x,y,1600*z);c.restore();
      scan(h,595,1589,ice,1-smooth(1.66,2.11,a));
      flare(x+87*z,y-302*z,54,ice,built);
      if(built===1)text('G37  ·  科研构型',x,835,18,'#d3e3ed','center');
    }
    motes(t,488,69,1040,770,.58,.65);
    if(stage!==7||t>=48){
      const end=[[891,520],[833,586],[789,446],[862,544],[876,704],[707,668],[823,487],[838,555],[811,634],[799,608]][stage];
      stages[stage][6].forEach((i,j)=>{
        const k=smooth(0,.47,a-j*.076);
        const x=186+j*103;
        signal([x,643,x+72,755-j*31,end[0]-124,619+j*69,...end],a*.63+j*.22,teams[i][6],.88*k);
        still(teams[i][0],x,586+(1-k)*18,115,k);
      });
    }
  }
  function paint(shot,time,reduce){
    const chapter=shot.chapter;
    const t=chapter>3||shot.stage>4?time-extraSeconds:time;
    const scene=shot.stage===4?(shot.id==='print'?'preheat':shot.id):
      ['transfer',shot.id,'formation',shot.stage===9?'surface':'step'+shot.stage,'surface',shot.id==='arrival'?'arrival':'launch'][chapter];
    compose(scene,time,shot.at,()=>{
      if(chapter===0||shot.id==='arrival')transferView(t);
      else if(shot.id==='observer')observer(t);
      else if(shot.id==='reference')reference(t);
      else if(chapter===2)formation(t);
      else if(shot.stage===4)shift(shot,time);
      else if(chapter===3)bench(shot,t,time-shot.at);
      else if(chapter===4)surface(t);
      else launch(t);
    },reduce);
  }
  return {paint,resize};
}
