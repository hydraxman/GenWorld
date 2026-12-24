export const tau=2*Math.PI, amber='#ff8246', ice='#84edff', mint='#85e2d2', linen='#fff4dd';
export const limit=n=>Math.min(1,Math.max(0,n));
export const mix=(a,b,p)=>a+(b-a)*p;
export function smooth(a,b,t){
  const p=limit((t-a)/(b-a));return p*p*(3-2*p);
}
export function point([x,y,a,b,u,v,w,h],t){
  const s=1-t;
  return [x*s*s*s+3*a*t*s*s+3*u*t*t*s+w*t*t*t,y*s*s*s+3*b*t*s*s+3*v*t*t*s+h*t*t*t];
}
function buffer(w,h){
  const el=document.createElement('canvas');el.width=w;el.height=h;return el;
}

// A fixed lens makes the plate coordinates, projected light and particle paths agree.
export function optics(canvas,images){
  const c=canvas.getContext('2d',{alpha:false});
  const frozen=buffer(1,1),glows=new Map();
  let seed=496,lastTime=-1,lastScene,fadeAt;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const dust=Array.from({length:170},()=>[rand(),rand(),rand(),rand()]);
  const field=buffer(2176,1224),g=field.getContext('2d',{alpha:false});
  g.drawImage(images.sky,0,0,field.width,field.height);
  for(let j=0;j<3300;j++){
    const x=rand()*field.width,y=rand()*field.height,size=.37+rand()**4*1.46;
    g.fillStyle=['#bcdcff','#fcf7de','#8eacdb','#fff4d6'][j%4];
    g.globalAlpha=.09+.58*rand();g.beginPath();g.arc(x,y,size,0,tau);g.fill();
  }
  function resize(maxWidth=2400){
    const w=Math.round(Math.min(maxWidth,canvas.clientWidth*devicePixelRatio)/16)*16;
    if(!w||w===canvas.width&&frozen.width===w)return;
    canvas.width=frozen.width=w;canvas.height=frozen.height=w*9/16;
    c.setTransform(canvas.width/1600,0,0,canvas.height/900,0,0);
    c.lineCap='round';c.lineJoin='round';lastTime=-1;
  }
  function pose(x,y,scale,angle=0){
    c.save();c.translate(x,y);
    if(angle)c.rotate(angle);
    c.scale(scale,scale);
  }
  function still(key,x,y,width,alpha=1,angle=0,flip=false){
    if(alpha<=0||width<=0)return;
    const img=images[key],h=(img.naturalHeight||img.height)*width/(img.naturalWidth||img.width);
    c.save();c.translate(x,y);
    if(angle)c.rotate(angle);
    if(flip)c.scale(-1,1);
    c.globalAlpha*=limit(alpha);c.drawImage(img,-width/2,-h/2,width,h);c.restore();
  }
  function fill(color,alpha=1){
    const value=c.globalAlpha;
    c.globalAlpha*=limit(alpha);c.fillStyle=color;c.fillRect(0,0,1600,900);c.globalAlpha=value;
  }
  function wash(x1,y1,x2,y2,...colors){
    const g=c.createLinearGradient(x1,y1,x2,y2);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));fill(g);
  }
  function light(x,y,r,color=ice,alpha=1,aspect=1){
    if(alpha<=0||r<=0)return;
    if(!glows.has(color)){
      const sheet=buffer(256,256),g=sheet.getContext('2d');
      const gradient=g.createRadialGradient(128,128,0,128,128,128);
      for(const [p,a] of [[0,'ff'],[.08,'bb'],[.25,'62'],[.5,'25'],[.75,'09'],[1,'00']])
        gradient.addColorStop(p,color+a);
      g.fillStyle=gradient;g.fillRect(0,0,256,256);glows.set(color,sheet);
    }
    c.save();if(r>30)c.globalCompositeOperation='lighter';c.globalAlpha*=limit(alpha);
    c.drawImage(glows.get(color),x-r,y-r*aspect,2*r,2*r*aspect);c.restore();
  }
  function flare(x,y,r,color=amber,strength=1){
    light(x,y,r,color,strength*.68);light(x,y,r*2,color,strength*.61,.017);
    light(x,y,r*.33,linen,strength);light(x,y,r*.105,'#fffefa',strength);
  }
  function dot(x,y,r,color,opacity=1){
    const alpha=c.globalAlpha;c.globalAlpha*=limit(opacity);
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();c.globalAlpha=alpha;
  }
  function ring(x,y,r,h,color,opacity,width=1,begin=0,end=tau,angle=0){
    const alpha=c.globalAlpha;c.globalAlpha*=limit(opacity);
    c.beginPath();c.ellipse(x,y,r,h,angle,begin,end);c.strokeStyle=color;c.lineWidth=width;c.stroke();
    c.globalAlpha=alpha;
  }
  function rule(coords,color,opacity=1,w=1){
    const alpha=c.globalAlpha;
    c.globalAlpha*=limit(opacity);c.lineWidth=w;c.strokeStyle=color;c.beginPath();
    for(let j=0;j<coords.length;j+=2)c.lineTo(coords[j],coords[j+1]);
    c.stroke();c.globalAlpha=alpha;
  }
  function text(s,x,y,size=19,color=linen,align='left',strong=false){
    c.save();c.fillStyle=color;c.textAlign=align;
    c.font=(strong?'900 ':'500 ')+size+'px '+(strong?'Orbit,Morning,':'')+'"Microsoft YaHei",sans-serif';
    c.textBaseline='middle';c.fillText(s,x,y);c.restore();
  }
  function arc(path,color,opacity=1,w=1,end=1,start=0){
    if(end<=start)return;
    const alpha=c.globalAlpha;
    c.strokeStyle=color;c.globalAlpha*=limit(opacity);c.lineWidth=w;
    c.beginPath();c.moveTo(...point(path,start));
    if(!start&&end===1)c.bezierCurveTo(...path.slice(2));
    else{
      const n=Math.ceil(100*(end-start));
      for(let i=1;i<=n;i++)c.lineTo(...point(path,mix(start,end,i/n)));
    }
    c.stroke();c.globalAlpha=alpha;
  }
  function signal(path,time,color=ice,strength=1){
    arc(path,color,strength*.34,1.1);
    const q=time-Math.floor(time),start=Math.max(0,q-.29);
    const g=c.createLinearGradient(...point(path,start),...point(path,q));
    g.addColorStop(0,color+'00');g.addColorStop(1,color);
    arc(path,g,.96*strength,2.4,q,start);
    const [x,y]=point(path,q);
    light(x,y,28,color,.68*strength);dot(x,y,2.2,linen,strength);
  }
  function stream(path,t,color,spread=55){
    const fade=c.createLinearGradient(path[0],path[1],path[6],path[7]);
    fade.addColorStop(0,color+'00');fade.addColorStop(.32,color);fade.addColorStop(.83,color);fade.addColorStop(1,color+'00');
    for(let j=-8;j<=8;j++){
      const a=j/8,r=1-a*a;
      const p=path.slice();
      p[3]+=spread*(a*2.7+.92*Math.sin(a*3.1+1.7*t));
      p[5]+=spread*(1.19*Math.cos(a*2.2+t*.95)-a*2);
      arc(p,fade,.05+.12*r,1);
      for(let k=0;k<5;k++){
        const q=(k*.2+(j+8)*.1153+t*(.24+.12*r))%1;
        const [x,y]=point(p,q),intensity=Math.sin(q*tau*.5)*r;
        dot(x,y,1.21,color,intensity);
        if(k===2)light(x,y,16,color,intensity*.6);
      }
    }
  }
  function scan(y,x1,x2,color=ice,intensity=1){
    const g=c.createLinearGradient(x1,y,x2,y);
    g.addColorStop(0,color+'00');g.addColorStop(.24,color+'bb');g.addColorStop(.5,linen);
    g.addColorStop(.76,color+'bb');g.addColorStop(1,color+'00');
    rule([x1,y,x2,y],g,intensity,1.6);
    light((x1+x2)/2,y,(x2-x1)*.58,color,intensity*.47,.046);
  }
  function sky(time,dim=.08){
    const a=tau*time/80;
    c.drawImage(field,-60+36*Math.sin(a),-34+23*Math.cos(a),1720,968);
    for(let i=0;i<dust.length;i++){
      const [x,y,z,v]=dust[i],p=.5+.5*Math.sin(a*(13+i%12)+v*tau);
      const u=x*1600+z*73*Math.sin(a*(i%3+1)),h=y*900+z*42*Math.cos(a*(i%3+1));
      if(i<44)light(u,h,8+z*17,i%6?ice:amber,.49*p);
      dot(u,h,.65+z,linen,.25+.7*p);
      if(i<44&&v>.87)light(u,h,20+z*33,ice,p*.48,.032);
    }
    if(dim)fill('#040c18',dim);
  }
  function motes(t,x,y,w,h,strength=.5,wind=1,count=90){
    for(let i=0;i<count;i++){
      const [u,v,z,q]=dust[i];
      const travel=(u+(t/12)*wind*(z+.08))%1;
      const xx=x+travel*w,yy=y+v*h+Math.sin(t*q+u*17)*15;
      const a=strength*(.23+.72*q)*Math.sin(Math.PI*travel);
      if(z>.94)light(xx,yy,10+8*u,linen,.35*a);
      else dot(xx,yy,.31+z*z*1.42,i%4?linen:ice,a);
    }
  }
  function floor(x,y,r,t,color=mint){
    light(x,y,r*1.45,color,.20,.33);
    for(let k=0;k<3;k++){
      const a=(k%2?1:-1)*(t*.55+k*2.6);
      ring(x,y,r*(1+.075*k),r*(.214+.015*k),color,.18-.04*k);
      ring(x,y,r*(1+.075*k),r*(.214+.015*k),color,.73,1.9,a,a+.93);
    }
  }
  function brackets(x,y,w,h,color,t){
    const e=.12*Math.min(w,h),d=2*Math.sin(t*3);
    for(const a of [-1,1])for(const b of [-1,1]){
      const X=x+(w/2+d)*a,Y=y+(h/2+d)*b;
      rule([X-a*e,Y,X,Y,X,Y-b*e],color,.95,2.2);
    }
  }
  function compose(scene,t,at,draw,reduce){
    const changed=lastScene!==scene;
    const fade=scene==='observer'?.67:scene==='surface'||scene==='launch'?.53:.31;
    if(changed&&lastTime>=0&&t>=lastTime&&t-lastTime<.2&&!reduce&&t-at<fade){
      frozen.getContext('2d').drawImage(canvas,0,0);
      fadeAt=at;
    }else if(changed||lastTime<0)fadeAt=null;
    c.save();draw();c.restore();
    if(fadeAt===at&&t-at<fade&&!reduce){
      const p=smooth(0,fade,t-at);
      const zoom=scene==='observer'?p*.18:p*.022;
      c.globalAlpha=1-p;
      c.drawImage(frozen,-800*zoom,-450*zoom,1600*(1+zoom),900*(1+zoom));c.globalAlpha=1;
    }
    lastTime=t;lastScene=scene;
  }
  return {c,resize,pose,still,fill,wash,light,flare,dot,ring,rule,text,arc,signal,stream,scan,sky,motes,floor,brackets,dust,compose};
}
