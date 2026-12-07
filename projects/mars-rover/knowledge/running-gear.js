import {wheelR, wheelSupport} from './course.js';

const PZ=.025, FZ=.208,FY=-.082,BZ=-.1475,BY=-.030,D=.1105,Y=-.052,X=.174, TRACK=.237;
const tau=Math.PI*2;
function rim(h,spin,s,passive,w){
  const {T,m,mesh,geom,axle,ring,inst,bg,cg}=h, r=wheelR;
  const profile=[[.058,-w],[.079,-w],[.085,-w+.002],[r,-w+.006],[r,w-.006],[.085,w-.002],[.079,w],[.058,w],[.058,-w]];
  const g=geom(`tyre${w}`,()=>{const t=new T.LatheGeometry(profile.map(([r,a])=>new T.Vector2(r,a)),96);t.rotateZ(-Math.PI/2);return t});
  const tyre=mesh(spin,g,m.tyre);tyre.name='Rubber running band';
  const strips=passive?3:5;
  inst(spin,bg((2*w-.009)/strips*.90,.0025,.0067),m.tread,56*strips,(o,i)=>{
    const row=i%strips, a=tau*(Math.floor(i/strips)+(row%2)*.5)/56;
    o.position.set(-w+.0045+(row+.5)*(2*w-.009)/strips,.0867*Math.cos(a),.0867*Math.sin(a));
    o.rotation.x=a;o.rotation.y=row%2?.17:-.17;
  });
  ring(spin,m.rim,.0575,.0035,s*(w-.002),0,0);
  for(const band of [-1,1])ring(spin,m.tyre,.078,.0017,band*w,0,0);
  if(passive)inst(spin,bg(.007,.050,.006),m.rim,14,(o,i)=>{
    const a=tau*i/14;o.position.set(s*(w-.006),.038*Math.cos(a),.038*Math.sin(a));o.rotation.x=a+s*.16;
  });
  else{
    const web=new T.Shape();web.absarc(0,0,.059,0,tau,false);
    for(let i=0;i<8;i++){
      const a=i*tau/8,hole=new T.Path();
      for(const [j,[r,da]] of [[.023,.04],[.051,.15],[.051,.60],[.028,.45]].entries()){
        hole[j?'lineTo':'moveTo'](r*Math.cos(a+da),r*Math.sin(a+da));
      }
      hole.closePath();web.holes.push(hole);
    }
    h.plate(spin,m.rim,web,.006,s*(w-.007),0,0,'x',.0013);
    const face=mesh(spin,new T.RingGeometry(.0057,.0185,40),m.collar,s*(w+.006),0,0);face.rotation.y=s*Math.PI/2;
  }
  axle(spin,m.rim,.019,2*w,0,0,0,28);
  axle(spin,passive?m.anod:m.satin,passive?.009:.016,.009,s*w,0,0);
  axle(spin,m.steel,.005,.012,s*w,0,0,6);
  if(!passive)inst(spin,cg(.0023,.0023,.003,6),m.anod,4,(o,i)=>{
    const a=tau*i/4;o.position.set(s*(w+.005),.011*Math.cos(a),.011*Math.sin(a));o.rotation.z=Math.PI/2;
  });
  return tyre;
}

export function runningGear(h,vehicle,hull){
  const {m,group,box,plate,shape,axle,bolt,V,cyl,wire,rod,chamfer}=h,wheels=[],sides=[];
  const midpoint=group(hull,'Differential carrier');
  axle(midpoint,m.satin,.013,2*X+.018,0,0,0);
  for(const z of [-.032,.032])box(midpoint,m.alloy,.091,.010,.009,0,.030,z);
  for(const x of [-.042,.042])box(midpoint,m.satin,.008,.063,.071,x,0,0);
  function gear(x,y,rz){
    const q=group(midpoint,'Bevel gear',x,y,0);q.rotation.z=rz;
    cyl(q,m.brass,.014,.025,.015);
    h.inst(q,h.bg(.005,.010,.0065),m.brass,16,(o,i)=>{
      const a=i*tau/16;o.position.set(.022*Math.cos(a),-.004,.022*Math.sin(a));o.rotation.y=-a;
    });return q;
  }
  const gears=[gear(-.020,0,-Math.PI/2),gear(.020,0,Math.PI/2),gear(0,.020,0)];
  for(const s of [-1,1]){
    const main=group(vehicle,'Primary rocker '+s), bogie=group(main,'Trailing bogie',0,BY,BZ);
    const mainShape=shape([[BZ-.012,BY-.013],[BZ+.014,BY-.018],[-.012,-.012],[.035,.001],
      [FZ-.006,FY+.061],[FZ+.019,FY+.069],[FZ+.018,FY+.093],[FZ-.015,FY+.092],
      [.017,.025],[-.016,.025],[BZ-.015,BY+.013]],[[0,0,.009],[BZ,BY,.006]]);
    plate(main,m.satin,mainShape,.012,0,0,0,'x');
    const bGeo=shape([[-D-.018,Y+.070],[-.08,.007],[-.004,-.012],[D-.008,Y-.011],
      [D+.016,Y-.010],[D+.017,Y+.014],[.003,.015],[-.075,.035],[-D-.018,Y+.094]],[[0,0,.007],[D,Y,.006]]);
    plate(bogie,m.alloy,bGeo,.012,0,0,0,'x');
    axle(main,m.anod,.020,.023,0,0,0);bolt(main,s*.012,0,0,'x',s,.008);
    axle(bogie,m.steel,.015,.022,0,0,0);bolt(bogie,s*.014,0,0,'x',s,.006);
    const units=[];
    for(const [row,mount,z,y] of [['f',main,FZ,FY],['m',bogie,D,Y],['b',bogie,-D,Y]]){
      const passive=row==='m',w=passive?.018:.032;
      const carrier=group(mount,`Upright ${row}${s}`,0,y,z),turn=group(carrier,'Steering fork');
      turn.userData.lesson='chassis';
      const cx=passive?.050:TRACK-X;
      // The bogie carries a real fixed stub axle at the centre idler.
      if(passive){axle(turn,m.steel,.009,cx+.008,s*cx/2,0,0);axle(turn,m.anod,.014,.014,s*.014,0,0)}
      else{
        box(carrier,m.black,.031,.027,.049,s*.006,.083,0);
        box(carrier,m.red,.033,.009,.051,s*.006,.097,0);
        cyl(carrier,m.satin,.012,.014,.015,s*.008,.063,0);
        for(const z of [-.019,.019])bolt(carrier,s*.014,.102,z,'y',1,.003);
        plate(turn,m.satin,shape(chamfer(.031,.074,.004)),.006,s*.006,.033,0,'x');
        box(turn,m.alloy,.034,.007,.034,s*.018,.060,0);
        axle(turn,m.satin,.018,.036,s*.014,0,0);
        axle(turn,m.anod,.010,.037,s*.040,0,0);
        wire(carrier,m.cable,.0027,[[0,.087,-.023],[-s*.016,.089,-.045],[-s*.023,.069,-.052],[-s*.022,.055,-.038]]);
      }
      const pin=group(turn,'Axle shoulder',s*(cx-w),0,0);
      axle(turn,m.steel,.006,cx+w,s*(cx+w)/2,0,0);
      const spin=group(turn,'Rolling hub',s*cx,0,0),seat=group(spin,'Inboard bearing race',-s*w,0,0);
      const tyre=rim(h,spin,s,passive,w);
      const unit={key:row+(s<0?'l':'r'),s,row,carrier,turn,spin,seat,pin,tyre,w,x:s*(X+cx)};
      wheels.push(unit);units.push(unit);
    }
    sides.push({s,main,bogie,units});
    for(const z of [-.13,.14])rod(hull,m.alloy,.008,V(s*.151,.011,z),V(s*.151,.037,z));
  }
  function solve(mode,pose,travel,explode,cmd,pulse){
    const cs=Math.cos(pose.yaw),sn=Math.sin(pose.yaw);
    function height(w,z,steer){return wheelSupport(mode,pose.x+cs*w.x+sn*z,pose.z-sn*w.x+cs*z,pose.yaw+steer,w.w)}
    const pitch=(dy,dz,h)=>Math.asin(Math.max(-.99,Math.min(.99,h/Math.hypot(dy,dz))))-Math.atan2(dy,dz);
    for(const side of sides){
      const {s,main,bogie,units:[F,M,R]}=side;
      let a=0,b=0,H=0;
      const steerF=Math.atan2(pose.k*(PZ+FZ),1-pose.k*F.x),steerR=Math.atan2(pose.k*(PZ+BZ-D),1-pose.k*R.x);
      for(let it=0;it<10;it++){
        const zB=PZ+BZ*Math.cos(a)-BY*Math.sin(a);
        const f=height(F,PZ+FZ*Math.cos(a)-FY*Math.sin(a),steerF);
        const mid=height(M,zB+D*Math.cos(b)-Y*Math.sin(b),0),rear=height(R,zB-D*Math.cos(b)-Y*Math.sin(b),steerR);
        b=Math.asin(Math.max(-.98,Math.min(.98,(mid-rear)/(2*D))));
        const hb=(mid+rear)/2-Y*Math.cos(b);
        a=pitch(FY-BY,FZ-BZ,f-hb);H=f-FY*Math.cos(a)-FZ*Math.sin(a);
      }
      main.position.set(s*(X+explode*.090),H,PZ);main.rotation.x=-a;bogie.rotation.x=a-b;
      side.H=H;side.a=a;side.b=b;
      for(const w of side.units){
        w.carrier.rotation.x=w===F?a:b;
        w.turn.rotation.y=w===F?steerF:w===R?steerR:0;
        if(cmd==='011'&&w.key==='fl')w.turn.rotation.y=.35*pulse;
        // For each path station, the inside/outside wheels have different rolling distances.
        w.spin.rotation.x=(travel+(cmd==='001'&&w.key==='fl'?pulse*.24:0)-pose.yaw*w.x)/wheelR;
      }
    }
    const [l,r]=sides;
    hull.rotation.order='ZXY';hull.rotation.x=-(l.a+r.a)*.5;hull.rotation.z=Math.atan2(r.H-l.H,2*X);
    hull.position.set(0,(l.H+r.H)/2,PZ);
    gears[0].rotation.y=(l.a-r.a)*.5;gears[1].rotation.y=gears[0].rotation.y;gears[2].rotation.y=l.a-r.a;
    return {pitch:(l.a+r.a)*.5,roll:hull.rotation.z,raised:Math.max(...wheels.map(w=>w.spin.getWorldPosition(tmp).y-wheelR))};
  }
  const tmp=V();
  return {wheels,solve,gears:midpoint};
}
