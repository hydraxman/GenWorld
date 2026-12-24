import {transfer} from '../../mars-rover/transfer-math.js';
import {teams} from './mission.js';
import {simulation} from './station.js';
import {tau,amber,ice,mint,linen,limit,mix,smooth,point} from './optics.js';

export function expedition(o,images){
  const {c,pose,still,wash,light,flare,dot,rule,text,arc,signal,scan,motes,floor,brackets,dust}=o;
  function rover(x,y,size,p){
    pose(x,y,size);c.translate(-800,-450);
    if(p===0||p===1)c.drawImage(images.survey,0,0);
    else{
      const n=Math.round(p*36)%36;
      c.drawImage(images.survey,0,0,1600,513,0,0,1600,513);
      c.drawImage(images.wheels,n%6*1120,Math.floor(n/6)*388,1120,388,240,512,1120,388);
    }
    c.restore();
  }
  function surface(t){
    const reveal=smooth(58,59.12,t),age=Math.max(0,t-59.12);
    const roll=1-(1-limit(age/2.81))**1.45,reading=smooth(60.82,62.29,t);
    const focus=smooth(62,66.7,t),returning=smooth(66.32,68.66,t);
    const z=1.17-.085*roll+.086*focus+.16*returning;
    const ox=794+75*(1-roll)-25*focus-96*returning,oy=439+98*returning;
    // Keep the assembled rover in the same place as the test bench gives way to the twin.
    const x=mix(817,374+167*roll-54*focus,reveal)-176*returning;
    const y=mix(405,462+18*roll+6*focus,reveal)+205*returning;
    const size=mix(.86,.672+.064*roll+.052*focus,reveal)+.1*returning;
    if(reveal<1){
      floor(817,736,342,t);
    }
    c.save();c.globalAlpha*=reveal;
    still('basin',ox,oy,1600*z);
    light(164,75,547,'#ffd3a3',.57);
    for(let i=0;i<6;i++){
      const [u,v,q]=dust[i];
      still('vapor',u*1930-80-age*9,303+90*v,271+q*287,.14,v*tau+.04*age);
    }
    if(roll>0&&roll<1)for(let i=0;i<14;i++){
      const [u,v,q]=dust[i],a=(u+age*.61)%1;
      still('vapor',x-215-236*a,y+199-(55+v*79)*a,156+238*a,.46*(1-a)*(1-roll**4),q*tau-a);
    }
    wash(0,0,0,608,'#0a0f1bef','#201620b3','#1e141799','#31191100');
    c.restore();
    rover(x,y,size,roll);
    const eyeX=x+94*size,eyeY=y-298*size;
    const targetX=ox+355*z,targetY=oy+133*z;
    const phase=(t-60)/1.57;
    const beam=reading*(1-smooth(64.6,65.31,t));
    const scanY=targetY+76*Math.sin(phase*3.2);
    if(beam>0){
      c.save();c.globalAlpha*=beam;
      const fan=c.createLinearGradient(eyeX,eyeY,targetX,scanY);
      fan.addColorStop(0,'#67fbff15');fan.addColorStop(1,'#70fff568');
      c.beginPath();c.moveTo(eyeX,eyeY);
      c.lineTo(targetX+155,scanY);c.lineTo(targetX-155,scanY);c.closePath();
      c.fillStyle=fan;c.fill();
      rule([eyeX,eyeY,targetX+154,scanY],ice,.84);
      rule([eyeX,eyeY,targetX-154,scanY],ice,.82);
      for(let j=0;j<15;j++){
        const v=(t*1.8+j*.25)%1;
        dot(mix(eyeX,targetX+151*Math.sin(j*3.37),v),mix(eyeY,scanY,v),1.1,ice,Math.sin(v*Math.PI));
      }
      scan(scanY,targetX-216,targetX+216,mint,1);
      flare(eyeX,eyeY,67,ice);c.restore();
    }
    if(reading){
      c.save();c.globalAlpha*=reading*(1-smooth(66.68,67.67,t));
      brackets(targetX,targetY,397,232,linen,t);
      const f=.39+.35*smooth(60.4,62.98,t),contrast=simulation('grab',f).contrast;
      const clr=contrast>=35?'#ffd7a3':mint;
      if(t<65){
        text(`光谱对比度   ${contrast.toFixed(1)}%`,912,351,21,linen);
        const values=[];
        for(let j=0;j<=96;j++)values.push(912+j*4.5,437-simulation('grab',f*j/96).contrast*1.65);
        rule(values,clr,.98,2.3);dot(values.at(-2),values.at(-1),4,linen);
      }else{
        text('原图回传',912,345,22,linen);
        const a=smooth(65.09,65.66,t);
        signal([x-155,y-195,184,165,521,32,880,-16],(t-65)*.62,amber,a);
        flare(x-155,y-195,53,amber,.61*a);
      }
      const squad=smooth(61.8,62.6,t);
      if(squad){
        for(const [j,idx] of [1,5,4].entries()){
          const [id,,,,,,color]=teams[idx];
          const kx=182+j*88,ky=181;
          still(id,kx,ky,78,squad*.96);
          dot(kx,ky+42,3.5,color,squad);
        }
      }
      c.restore();
    }
    c.save();c.globalAlpha*=reveal;
    wash(0,900,0,687,'#140f19eb','#170e1468','#160d1000');c.restore();
    motes(t,0,346,1600,524,.67,2.35,154);
  }

  function searchlight(x,y,dx,dy,tone){
    const g=c.createLinearGradient(x,y,x+dx,y+dy);
    g.addColorStop(0,tone+'9c');g.addColorStop(.3,tone+'27');g.addColorStop(1,tone+'00');
    c.beginPath();c.moveTo(x-3,y);c.lineTo(x+dx-64,y+dy);
    c.lineTo(x+dx+64,y+dy);c.lineTo(x+3,y);c.closePath();
    c.fillStyle=g;c.fill();
  }
  function nozzle(x,y,r,h,t){
    const fire=c.createLinearGradient(0,y,0,y+h);
    fire.addColorStop(0,'#fff6d7');fire.addColorStop(.12,'#fff9e3');fire.addColorStop(.42,'#ffb250');
    fire.addColorStop(.72,'#fa6125a9');fire.addColorStop(1,'#fa442000');
    c.beginPath();
    for(const s of [-1,1])for(let j=0;j<=30;j++){
      const p=s<0?j/30:1-j/30;
      const spread=1+Math.sin(21*p+t*6)*.1+.11*Math.sin(84*p+38*t);
      c.lineTo(x+s*r*(1+1.24*p)*spread+Math.cos(41*p+t*26)*4*p,y+p*h);
    }
    c.fillStyle=fire;c.fill();
    light(x,y+h*.28,3.12*r,amber,.87,h/(r*3));
    light(x,y+h*.16,1.35*r,'#fff9db',1,h/(r*2));
  }
  function launch(t){
    const age=t-72,p=limit(age/4),blast=smooth(-.12,.12,age);
    const track=2150*Math.max(0,p-.19)**2;
    const atmosphere=1-smooth(.28,.94,p);
    const approach=1-smooth(67.14,72,t),rise=1-smooth(67.21,69.57,t);
    still('dusk',800,427+88*p-36*approach,1850,atmosphere*smooth(67.14,68.35,t));
    if(!blast&&rise<1){
      c.save();c.globalAlpha*=1-rise;
      wash(77,0,780,0,'#060d179e','#0f12205a','#13192a00');
      c.restore();
    }
    pose(800,450+123*approach+717*rise,1+.12*approach);c.translate(-800,-450);
    light(1103,537+track*.32,830,'#ff9553',.61*atmosphere,.51);
    if(track<690){
      c.save();c.translate(0,track);
      searchlight(428,762,370+58*Math.sin(t*.72),-648,'#9ed6ff');
      searchlight(1393,767,-302+84*Math.cos(t*.49),-690,'#ffd19a');
      searchlight(1095,761,104+97*Math.cos(t*.53),-623,'#bddafa');
      c.drawImage(images.pad,0,0);
      wash(0,900,0,470,'#08142ab8','#12152a26','#13081500');
      for(const x of [532,985])light(x,806,119,'#ffb267',.57);
      for(const x of [395,1117,1407])flare(x,771,20,amber,.66);
      flare(1351,382,30,'#fa6334',.78+.22*Math.cos(t*5));
      if(blast){
        light(1227,780,552,amber,.80*blast);
        light(1175,827,725,'#ffa040',.72*blast,.12);
        for(let j=0;j<22;j++){
          const [u,v,w,k]=dust[j];
          const f=limit((age-.36*u)/1.57);
          if(!f)continue;
          const sx=1226+(j%2?-1:1)*(21+624*f*w),sy=789-189*f*v;
          still('vapor',sx,sy,60+f*(260+303*u),.71,k*tau+f);
        }
      }
      c.restore();
    }
    const x=1226-196*smooth(.25,1,p),y=776-705*p*p-178*p**7;
    const s=1-.78*smooth(.16,1,p);
    if(blast){
      for(let j=0;j<17;j++){
        const [u,v,w,k]=dust[j];
        const f=(u+age*.43)%1;
        const dy=(77+823*f)*mix(1,.69,p);
        still('vapor',x+(v-.5)*266*f,y+dy,88+f*326,.36*f*blast,k*tau+f+w);
      }
    }
    pose(x,y,s,.041*smooth(0,.58,p));
    if(blast){
      c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=blast;
      for(const dx of [-49,49,0])nozzle(dx,-7,dx?15:25,(dx?331:520)*(1+.045*Math.sin(t*46)),t+dx);
      c.restore();
    }
    c.drawImage(images.ship,-1226,-776);
    c.restore();
    if(blast){
      flare(x,y+21*s,158*s,amber,blast);
      light(x,y+41*s,366*s,amber,.78*blast);
      for(let j=0;j<138;j++){
        const [u,v,w,k]=dust[j],f=(u+Math.max(0,age)*(.76+.52*k))%1;
        const xx=x+(w-.5)*(93+f*290)*s,yy=y+f*638;
        rule([xx,yy,xx+2*(w-.5),yy+13*v],'#ffb156',(1-f)*blast,1.65);
      }
      if(p<.49){
        const power=blast*(1-smooth(.09,.48,p));
        light(1240,767+track,475,amber,.68*power,.57);
        light(1210,844+track,427,linen,.54*power,.09);
        for(let i=0;i<86;i++){
          const [u,v,w]=dust[i],f=(u+age*.92)%1;
          const sx=1225+(w-.5)*(128+f*1070),sy=771+track-540*v*f*(1-f);
          dot(sx,sy,1.9,linen,(1-f)*power);
        }
      }
    }else if(rise<1){
      const lead=transfer.lead*360/tau;
      const a=limit((t-68)/1.82);
      const path=[153,480,249,404,392,462,497,402];
      arc(path,'#ffcb98',.52,1.2);
      arc(path,amber,.92,2,a);
      still('earth',153,480,35);still('mars',497,402,42);
      flare(...point(path,a),22,amber);
      const angle=mix(lead-1.9,lead,smooth(0,1,a));
      text(t<70.5?`火星领先地球   ${angle.toFixed(1)}°`:`发射窗口   ·   ${lead.toFixed(1)}°`,136,539,22,linen);
      for(const [i,[id,,,,,,color]] of teams.entries()){
        const ready=smooth(68.2+i*.26,68.7+i*.26,t);
        const kx=166+i*66,ky=638;
        still(id,kx,ky,60,.32+.68*ready);
        if(ready>.4)light(kx,ky+32,16,color,.65*ready);
        dot(kx,ky+32,3,color,.3+.7*ready);
      }
      motes(t,0,88,1600,790,.49,.28);
    }
    if(p>.75)light(x,y+225,550,'#f3ac6f',.63*smooth(.75,1,p),1.65);
    c.restore();
  }
  return {surface,launch};
}
