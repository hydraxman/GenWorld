import {eccentricAnomaly,transfer} from '../../mars-rover/transfer-math.js';
import {teams} from './mission.js';
import {simulation} from './station.js';
import {optics,tau,amber,ice,mint,linen,limit,mix,smooth,point} from './optics.js';
import {expedition} from './expedition.js';
import {extraSeconds,morning} from './morning.js';

const route=[597,636,670,136,1091,-5,1380,298];
const jobs=['算轮载','选目标','比价','画电路','写固件','跑仿真'];
const bearings=[-2.29,-.85,Math.PI,0,2.28,.86];
const wing=[[-119,-48],[-44,-61],[119,-48],[-151,10],[-79,-3],[79,-3],[151,10]];

export function observatory(canvas,images){
  const o=optics(canvas,images);
  const {c,pose,layer,still,fill,wash,light,flare,dot,ring,rule,text,arc,signal,stream,scan,sky,motes,floor,brackets}=o;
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
  // The same disc that fills the opening frame recedes behind the observatory window.
  function planet(t){
    const pull=smooth(5.34,9.1,t),drift=smooth(3.6,6.43,t);
    const x=mix(1288-371*drift,1324,pull),y=mix(485-41*drift,119,pull);
    return {x,y,zoom:mix(1+.15*drift,.137,pull)};
  }
  function transferView(t){
    const ending=t>=75,entry=ending?1-smooth(75.25,79.89,t):0;
    const p=ending?0:limit(t/7.1),a=ending?0:t;
    const q=.072+.928*eccentricAnomaly(Math.PI*p,transfer.e)/Math.PI;
    const view=planet(a);
    pose(view.x+276*entry,view.y+94*entry,view.zoom+.31*entry);
    c.translate(-1288,-485);
    light(1062,218,575,'#f97a36',.55);
    arc([122,918,642,431,1080,511,1642,623],'#afcafd',.22);
    arc([700,955,1015,513,1399,352,1702,308],'#afcafd',.18);
    arc([303,976,422,635,728,552,1264,661],ice,.10);
    still('mars',1288,485,897,1,-.051+.015*a);
    const sx=1288-448.5*Math.cos(.79),sy=485-448.5*Math.sin(.79);
    flare(sx,sy,99+5*Math.sin(a*3),amber,.85);
    light(sx-17,sy-10,242,'#ffac74',.42,.28);
    const trail=ending?0:smooth(4.09,5.47,t);
    const orbit=ending?smooth(78.83,80,t):1-smooth(6.01,7.35,t);
    c.save();c.globalAlpha*=orbit*(1-trail);
    light(552,679,185,'#438fee',.58);
    still('earth',553,678,193,1,.042-.023*a);
    flare(606,598,36,ice,.55);
    c.restore();c.globalAlpha*=orbit;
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
    const label=ending?smooth(79.44,80,t):1-smooth(3.6,4.35,t);
    if(label){
      c.save();c.globalAlpha*=label;
      rule([656,159,722,159,764,199],linen,.54);
      text('霍曼转移轨道',641,158,21,linen,'right');
      text(`约 ${Math.round(transfer.flightDays)} 天`,641,190,18,'#f9bd91','right');
      c.restore();
    }
    if(ending||t<6.55)layer(1-smooth(4,6.55,a),()=>wash(5,0,760,0,'#03081185','#070e173c','#040c1700'));
    if(ending)light(1040,400,740,amber,entry*.36,.12);
  }

  function observer(t){
    const {x,y}=planet(t),pull=1-smooth(6.6,9.74,t),focus=smooth(10.29,12.12,t);
    const z=mix(1.035+.032*(10.6-t)+7.1*pull*pull,2.86,focus);
    // Anchor at the front glass of the Cycles plate. The sky moves independently.
    pose(mix(x-174*z,674,focus),mix(y+73*z,391,focus),z);
    c.translate(-1146,-193);
    c.drawImage(images.lookout,0,0,1600,900);
    light(1146,193,144,ice,.26,.81);
    light(560,378,62,'#ffad72',.19+.04*Math.sin(4*t));
    light(789,436,50,amber,.18);
    flare(1145,188,36+53*focus,ice,.64+.32*focus);
    c.restore();
    motes(t,28,119,1498,698,.35,.46,56);
  }
  function reference(t){
    // Register the 326 px stereo baseline on the macro to its 55 px counterpart
    // on the rover. Only the optics travel with it, not the macro's cropped deck.
    const wide=smooth(12.02,15.84,t),closeUp=(1-wide)**3;
    const z=.987+15.63*closeUp,scale=z*55/326;
    const lx=674-109*Math.sin(Math.PI*wide)+21*wide,ly=391-185*wide;
    const cx=lx+129*z,cy=ly+217*z;
    const close=smooth(.22,.47,scale);
    light(802,400,835,'#398fcb',.39);
    still('rover',cx,cy,1600*z);
    layer(smooth(.71,.94,wide),()=>{
      floor(cx,cy+301*z,338*z,t);
      scan(201+521*smooth(14.28,15.69,t),248,1432,ice,1-smooth(15.21,15.69,t));
    });
    if(close){
      pose(lx,ly,scale,0,close);
      c.translate(-556,-529);
      c.beginPath();c.moveTo(492,340);c.lineTo(1125,340);c.lineTo(1125,518);
      c.lineTo(1087,614);c.lineTo(1025,664);c.lineTo(492,575);c.clip();
      c.drawImage(images.lens,0,0);
      flare(883,583,53,ice,.69);
      c.restore();
    }
    flare(lx,ly,25+117*closeUp,ice,.8);
    motes(t,290,95,1194,693,.52);
  }

  function formation(t,projected){
    const form=smooth(17.32,18.51,t),issue=smooth(21.31,21.91,t),assist=smooth(23.83,24.37,t);
    const y=mix(382,274,form);
    const pulse=(1-((t*2)%1))**3;
    light(800,408,548,'#2c7892',.6);
    if(!projected){
      c.save();c.globalAlpha*=1-.82*form;
      stream([-80,775,348,666,307,266,796,y+79],t,mint,81);
      stream([1680,72,1164,118,1350,483,800,y+79],t,amber,82);
      c.restore();
    }
    for(let i=0;i<4;i++){
      const r=mix(240+i*27,178+i*39,form)+pulse*1.6;
      const a=t*(i%2?.36:-.56)+i*.4;
      ring(800,y+58,r,r*(1-.46*form),ice,.15,.9);
      ring(800,y+58,r,r*(1-.46*form),i%2?mint:amber,.56,1.36,a,a+1.49);
    }
    if(form<1)for(let i=0;i<48;i++){
      const p=limit((t-16)*1.3-i*.008),a=tau*i/48+t*.13;
      const r=265+71*(i%3)+323*(1-p)**3;
      const xx=800+Math.cos(a)*r*1.46,yy=371+Math.sin(a)*r*.77;
      light(xx,yy,13,teams[i%6][6],.85*(1-form));
      dot(xx,yy,1.8,linen,(1-form)*.88);
    }
    if(form){
      const lift=17*assist;
      c.save();c.globalAlpha*=form;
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
      c.save();c.globalAlpha*=form;
      if(!projected)text('骑兵团长',800,403,19,'#ffe1a1','center',true);
      for(const [i,[id,name,,,,,color]] of teams.entries()){
        const angle=bearings[i]+.158*Math.sin((t-19.8)*.87);
        const side=i%2?1:-1,depth=Math.sin(angle);
        const x=800+562*Math.cos(angle),y=414+296*depth;
        const arrive=smooth(17.55+.132*i,18.42+.12*i,t);
        const focus=i===5?1:1-.46*issue+.33*assist;
        const alert=i===5?issue*(1-assist):0;
        const tone=alert>.45?amber:color;
        signal([800,318,800+side*232,264,x-side*116,y,x,y],(t-17.63)*.78-i*.076,tone,.86*arrive*focus);
        if(t>19&&!projected)signal([x,y,x-side*93,y+47,598+i*67,590,800,596],t*.76-i*.1,tone,.47*focus);
        pose(x+side*212*(1-arrive),y,.91+.134*depth+.13*alert,0,arrive*focus);
        if(alert)light(0,0,239,amber,.5*alert);
        floor(0,53,139,t+.3*i,tone);
        for(const [j,[u,v]] of wing.entries()){
          const appear=smooth(17.9+i*.08+j*.052,18.46+i*.08+j*.052,t);
          still(id,u*appear,v+7*Math.sin(t*2+j+i),j<3?67:83,appear*(j<3?.63:.9),0,side===1);
        }
        still(id,0,2+6*Math.cos(t*2.2+i),142,1,0,side===1);
        if(!projected){
          text(name,-8,96,23,linen,'right',true);
          text(alert>.5?'漏测':jobs[i],10,96,21,tone);
        }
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
      if(!projected)text(assist>.5?'AgentKnight  ·  56 名智能体':'AgentKnight  ·  协作推演',800,75,21,'#e7ecec','center');
      c.restore();
    }
    if(!projected)motes(t,60,150,1480,639,.52,.87);
  }

  function trace(f,x,y,w,h,tone){
    const values=[];
    for(let i=0;i<=100;i++){
      const n=Math.min(f,i/100);
      values.push(x+w*n,y-h*simulation('chassis',n).slip/50);
      if(n===f)break;
    }
    for(let j=0;j<=4;j++)rule([x,y-h*j/4,x+w,y-h*j/4],ice,.2);
    rule(values,tone,.95,2.5);
    const end=values.slice(-2);light(...end,24,tone);dot(...end,3.7,linen);
  }
  function workshop(t){
    const pull=smooth(24.92,27.5,t),table=smooth(27.34,29.87,t);
    const z=.97+3.04*(1-pull)**2+1.36*table;
    const cx=800+z*(800-mix(933,736,pull)),cy=427+z*(515-mix(311,538,pull)-29*table);
    const room=smooth(24.96,25.87,t)*(1-smooth(28.34,29.5,t));
    if(t>24.92&&t<29.5){
      pose(cx,cy,z,0,room);
      c.translate(-800,-515);
      c.drawImage(images.room,0,0);
      c.fillStyle='#081426';
      c.beginPath();c.moveTo(719,190);c.lineTo(1150,219);
      c.lineTo(1132,438);c.lineTo(720,395);c.fill();
      for(const [j,[x,y]] of [[820,533],[1310,474],[1131,620]].entries())
        signal([910,278,902,398,x,348,x,y],t*.79+j*.33,mint,.94);
      flare(582,404,72,ice,.86);flare(910,278,55,amber,.69);
      c.restore();
    }
    // The assembly is a projection on the back wall, not a separate title screen.
    if(t<29.5){
      const arrive=smooth(15.33,16.84,t),spread=smooth(16.86,19.64,t);
      const retreat=smooth(24.82,25.93,t);
      const follow=smooth(20.62,22.48,t)*(1-smooth(23.2,24.82,t));
      const x=mix(800+21*Math.sin(.56*t)-67*follow,cx+131*z,retreat);
      const y=mix(404-37*(1-arrive)-22*follow,cy-203*z,retreat);
      const size=mix(.36+.72*arrive-.17*spread+.038*follow,.256*z,retreat);
      pose(x,y,size,mix(.018*Math.sin(t*.7),.079,retreat),arrive*(1-smooth(28.34,29.5,t)));
      c.translate(-800,-426);
      formation(t,retreat>.42);
      c.restore();
    }
    if(t<27.85)return;
    const dive=smooth(30.23,32.76,t),install=smooth(33.34,35.97,t);
    const labX=808+102*Math.sin((t-28)*.65),labY=426+18*Math.cos((t-28)*.88);
    light(labX,labY,725,'#407e9e',.36*smooth(27.85,28.82,t));
    if(t<32.43){
      const lift=smooth(27.85,29.8,t);
      const alpha=smooth(28.03,29.43,t)*(1-smooth(31.05,32.43,t));
      layer(alpha,()=>floor(labX,739,353,t));
      pose(mix(cx-31*z,labX,lift),mix(cy+39*z,labY,lift),
        mix(.32,1.016,lift)+1.13*dive,.05-.075*lift+.084*dive,alpha);
      c.translate(-800,-517);
      c.drawImage(images.exploded,0,0);
      for(const [i,[x,y]] of [[867,855],[995,766],[1100,692],[506,683]].entries()){
        const k=smooth(29,29.69,t-i*.1);
        rule([x,y-138*k,x,y+19],mint,.53*k,1.1);
        ring(x,y,47,42,mint,.95*k,1.2,t+i,t+i+4.6);
        light(x,y,47,ice,.42*k);
      }
      scan(160+720*smooth(28.71,31.32,t),284,1316,ice,.78);
      c.restore();
    }
    // Follow the controller down to the same point on the physical chassis.
    const ledX=labX-32,ledY=labY+9,night=smooth(36.37,38,t);
    if(t>33.34){
      const size=1.05+.42*(1-install)+.38*night;
      pose(ledX,ledY,size,0,smooth(33.54,35.23,t));
      c.translate(-745,-534);
      c.drawImage(images.radio,0,0);
      signal([745,534,739,313,1150,430,1167,514],t*.92,mint);
      signal([745,534,560,613,311,492,337,691],t*.92+.32,amber);
      flare(745,534,88,ice,.89);
      c.restore();
    }
    if(t>30.54&&t<35.39){
      const a=smooth(30.54,32.02,t)*(1-smooth(34.79,35.39,t));
      pose(ledX,ledY,.14+.658*dive-.715*install,.31-.44*dive+.58*install,a);
      c.translate(-745,-502);
      for(let j=0;j<5;j++){
        const y=340+j*75;
        signal([800,y,200,y,212,y+147,-193,y+183],t*.83+j*.097,mint,.42);
      }
      c.drawImage(images.circuit,0,0);
      for(let j=0;j<5;j++){
        const n=((t*.63+j*.2)%1);
        flare(mix(488,870,n),mix(436,169,n),27,mint,.87);
      }
      flare(830,532,132,amber,.52);
      c.restore();
    }
    for(const [i,id] of [0,3,2,4].entries()){
      const a=smooth(27.86+i*.74,29.45+i*.74,t)*(1-smooth(32.1+i*1.42,33.47+i*1.42,t));
      if(!a)continue;
      const spin=1.23+i*1.63+(t-32)*.27;
      const x=labX+548*Math.cos(spin),y=labY+239*Math.sin(spin);
      const [sprite,,,,,,color]=teams[id];
      signal([x,y,x-54,y+70,ledX-82,ledY+165,ledX,ledY],t*.72+i*.26,color,.68*a);
      still(sprite,x,y,124+36*Math.sin(spin),a);
    }
    motes(t,90,90,1470,722,.42,.53);
  }

  function trial(t,retest){
    const entry=1-smooth(retest?58.5:48.36,retest?60.23:50.55,t);
    const pan=smooth(retest?60:50,retest?62.52:52.38,t);
    const z=1.055+1.22*entry+.38*pan;
    const x=749-192*pan,y=645-265*entry-92*pan;
    pose(x,y,z);c.translate(-739,-646);
    c.drawImage(images.test,0,0);
    c.restore();
    if(retest)fill('#131635',.37+.18*pan);
    wash(0,150,570,300,'#070f1eeb','#07112299','#0b172000');
    const f=retest?mix(.33,.74,smooth(58.85,62.19,t)):mix(.17,.77,smooth(49,51.32,t));
    const slip=simulation('chassis',f).slip,tone=slip>=30?amber:mint;
    layer((1-entry)*(1-pan),()=>{
      brackets(x,y,237*z,211*z,tone,t);
      signal([x-81,y-87,533,327,489,291,375,291],t*.77,tone);
      text(retest?'弱光复测':'Lab Space',136,241,26,linen,'left',true);
      text(`轮滑率  ${slip.toFixed(1)}%`,136,290,24,tone);
      trace(f,136,464,302,139,tone);
      if(retest){
        for(let i=0;i<8;i++)still('code',154+i*43,540+9*Math.sin(t*4+i*.8),57);
      }
    });
  }
  function tests(t){
    if(t<52.41)layer(smooth(48.23,49.13,t)*(1-smooth(51.18,52.41,t)),()=>trial(t,false));
    if(t>50.92&&t<54.55){
      const target=smooth(50.92,53.87,t),z=1.2+.62*target;
      const x=mix(1367,801,target),y=575-137*target;
      layer(smooth(50.92,52.18,t)*(1-smooth(53.55,54.55,t)),()=>{
        pose(x,y,z);c.translate(-1155,-583);
        c.drawImage(images.basin,0,0);c.restore();
        wash(0,0,0,421,'#100c1af7','#231d2993','#170c1300');
        brackets(x,y,424*z,231*z,mint,t);
        scan(y-151+321*smooth(51.72,53.73,t),x-348,x+348,ice);
        text('模型 A   岩层',612,184,26,linen,'center',true);
        text('模型 B   阴影',988,184,26,linen,'center',true);
      });
    }
    if(t>53.46&&t<59.83){
      const resume=smooth(55.8,56.62,t),cut=smooth(53.94,54.65,t);
      const x=1190-26*(t-54),y=221+11*Math.cos(t*1.5);
      layer(smooth(53.46,54.46,t)*(1-smooth(58.41,59.83,t)),()=>{
        light(x,y,420,'#457aaa',.54);
        still('earth',x,y,352,.85-.49*cut+.61*resume,t*.048);
        const base=512+39*(t-54);
        still('radio',base,524,1013+28*(t-54));
        fill('#020814',.48*(cut-resume));
        const path=[base-30,526,base-166,273,x-269,119,x-112,y+26];
        c.setLineDash([3,10]);arc(path,amber,.58*(1-resume),1.5);c.setLineDash([]);
        arc(path,amber,1-cut,2,.51-.48*cut);arc(path,amber,1-cut,2,1,.55+.41*cut);
        flare(...point(path,.53),112,amber,1-cut);
        signal(path,t*.67,ice,resume);signal(path,t*.67+.5,ice,resume);
        light(base-30,526,85,mint,.7*resume);
      });
    }
    if(t>58.45&&t<62.87)layer(smooth(58.45,59.64,t)*(1-smooth(61.55,62.87,t)),()=>trial(t,true));
    if(t>61.5){
      const built=smooth(62.31,64.52,t),a=smooth(61.5,63,t);
      const x=817+150*(1-a),y=405+86*(1-a);
      const z=1.14-.28*smooth(61.78,66,t);
      layer(a,()=>{
        floor(x,736,342,t);
        const h=845*built+29;
        c.save();c.beginPath();c.rect(0,h,1600,900-h);c.clip();
        still('assembly',x,y-21,1290*z);c.restore();
        c.save();c.beginPath();c.rect(0,0,1600,h);c.clip();
        still('survey',x,y,1600*z);c.restore();
        scan(h,171,1454,ice,1-smooth(64.15,64.45,t));
        flare(x+87*z,y-302*z,54,ice,built);
      });
    }
  }
  // Picture time is independent of subtitle changes. Adjacent sets share a live
  // backdrop and overlap at the telescope glass, monitor, PCB and camera mount.
  function paint(t){
    sky(t*80/(80+extraSeconds),.13);
    if(t<12.24)layer(1-smooth(11.16,12.24,t),()=>transferView(t));
    if(t>6.65&&t<12.45)layer(smooth(6.65,7.54,t)*(1-smooth(11.73,12.45,t)),()=>observer(t));
    if(t>11.65&&t<16.57)layer(smooth(11.65,12.42,t)*(1-smooth(15.33,16.57,t)),()=>reference(t));
    if(t>15.33&&t<38.25)layer(1-smooth(37.04,38.25,t),()=>workshop(t));
    if(t>48.23&&t<66)tests(t);
    if(t>36.92&&t<49.51)shift(t);
    const scoreTime=t-extraSeconds;
    if(t>=66&&t<76.51)layer(1-smooth(75.18,76.51,t),()=>surface(scoreTime));
    if(t>75.14&&t<84.57)layer(1-smooth(83.46,84.57,t),()=>launch(scoreTime));
    if(t>83.26)layer(smooth(83.26,84.76,t),()=>transferView(scoreTime));
    o.finishTurn(t);
  }
  return {paint,resize:o.resize,turn:o.turn};
}
