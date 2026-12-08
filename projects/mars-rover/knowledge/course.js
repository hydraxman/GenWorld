const profile=[[-.225,0],[-.145,.021],[-.064,.066],[.055,.066],[.147,.028],[.226,0]];
const xMin=.125,xMax=.345;
export const wheelR=.088;
export const clamp=t=>Math.max(0,Math.min(1,t));
export function smooth(a,b,t){const p=clamp((t-a)/(b-a));return p*p*(3-2*p)}
export function heightAt(mode,x,z){
  if(mode!=='chassis'||x<xMin||x>xMax||z<=profile[0][0]||z>=profile.at(-1)[0])return 0;
  for(let i=1;i<profile.length;i++)if(z<=profile[i][0]){
    const [a,y]=profile[i-1],[b,h]=profile[i];return y+(h-y)*(z-a)/(b-a);
  }
  return 0;
}
export function wheelSupport(mode,x,z,yaw,w){
  if(mode!=='chassis'||z<-.32||z>.32||x<.02||x>.45)return wheelR;
  const s=Math.sin(yaw),c=Math.cos(yaw);let hub=wheelR;
  for(const u of [-w,0,w])for(let i=-16;i<=16;i++){
    const v=wheelR*i/17;
    hub=Math.max(hub,heightAt(mode,x+c*u+s*v,z-s*u+c*v)+Math.sqrt(wheelR**2-v*v));
  }
  return hub;
}
function lane(z){
  const blend=t=>{t=clamp(t);return t**3*(10+t*(-15+6*t))};
  return -.58*(blend((z+2.10)/1.71)-blend((z-.48)/1.71));
}
const travel=[0];
for(let i=1;i<=200;i++){
  const z=-2.46+i*4.92/200;travel.push(travel.at(-1)+Math.hypot(4.92/200,lane(z)-lane(z-4.92/200)));
}
const span=.109,depth=.120,cut=.027,nose=.29,stopRange=1.69;
const footprint=[[-span+cut,-depth],[span-cut,-depth],[span,-depth+cut],[span,depth-cut],[span-cut,depth],[-span+cut,depth],[-span,depth-cut],[-span,-depth+cut]];
function ahead(x,z,yaw,block){
  if(!block)return null;
  const sx=Math.sin(yaw),sz=Math.cos(yaw),ox=x+nose*sx,oz=z+nose*sz;let hit=Infinity;
  for(let i=0;i<footprint.length;i++){
    const [ax,az]=footprint[i],[bx,bz]=footprint[(i+1)%footprint.length];
    const dx=bx-ax,dz=bz-az,det=sx*dz-sz*dx;if(Math.abs(det)<1e-10)continue;
    const t=((ax-ox)*dz-(az-oz)*dx)/det,u=((ax-ox)*sz-(az-oz)*sx)/det;
    if(t>=0&&u>=0&&u<=1)hit=Math.min(hit,t);
  }
  return Number.isFinite(hit)?hit:null;
}
const straightRange=ahead(0,-2.46,0,true);
export function drivePose(mode,t,block=true){
  if(mode==='chassis')return {x:0,z:-.68+1.36*t,yaw:0,k:0,travel:1.36*t};
  if(mode!=='avoid')return {x:0,z:0,yaw:0,k:0,travel:0};
  const detected=block?straightRange:null;
  if(detected===null)return {x:0,z:-2.46+4.92*t,yaw:0,k:0,travel:4.92*t,range:null};
  const brakingAt=-2.46+Math.max(0,detected-stopRange);
  const z=t<.15?-2.46+(brakingAt+2.46)*smooth(0,.15,t):t<.24?brakingAt:brakingAt+(2.46-brakingAt)*smooth(.24,1,t);
  const d=.002,l=lane(z),l0=lane(z-d),l1=lane(z+d),slope=(l1-l0)/(2*d);
  const yaw=Math.atan(slope),along=(z+2.46)*200/4.92,j=Math.min(199,Math.max(0,Math.floor(along)));
  return {x:l,z,yaw,k:(l0+l1-2*l)/(d*d*(1+slope*slope)**1.5),
    travel:travel[j]+(travel[j+1]-travel[j])*(along-j),range:ahead(l,z,yaw,block)};
}
export function fixtures(h,p){
  const {m,group,shape,plate,box}=h;
  const ramp=group(p,'Low traverse block');
  const slab=plate(ramp,m.stone,shape(profile),xMax-xMin,(xMin+xMax)/2,0,0,'x',0);
  const tall=group(p,'Bypass block'),tr=plate(tall,m.stone,shape(footprint),.201,0,0,0,'y',.002);
  tr.position.y=.101;
  for(const s of [-1,1]){
    box(ramp,m.strip,.003,.006,.113,s>0?xMax:xMin,.060,-.005);
    box(tall,m.strip,.175,.010,.002,0,.166,s*.121);
    box(tall,m.strip,.002,.010,.171,s*.110,.166,0);
  }
  function marks(parent,l,offset){
    for(const z of [-l,l])for(let i=0;i<10;i++)
      box(parent,i%2?m.strip:m.lip,.055,.001,.025,offset+(i-4.5)*.056,.0006,z);
  }
  marks(ramp,.68,0);
  const approach=group(p,'Bypass trace');
  marks(approach,2.46,0);
  const centre=new h.T.Line(new h.T.BufferGeometry().setFromPoints([h.V(0,.0013,-2.46),h.V(0,.0013,2.46)]),new h.T.LineDashedMaterial({color:0x849a96,dashSize:.043,gapSize:.041}));
  centre.computeLineDistances();approach.add(centre);
  const pts=Array.from({length:84},(_,i)=>{const s=drivePose('avoid',i/83);return h.V(s.x,.0015,s.z)});
  const path=new h.T.Line(new h.T.BufferGeometry().setFromPoints(pts),new h.T.LineDashedMaterial({color:0xb8a98b,dashSize:.029,gapSize:.026}));
  path.computeLineDistances();approach.add(path);
  const beam=new h.T.Line(new h.T.BufferGeometry().setFromPoints([h.V(),h.V(0,0,1)]),new h.T.LineBasicMaterial({color:0xe9a64c,toneMapped:false}));
  p.add(beam);
  return {ramp,slab,tall,approach,bypassLine:path,beam};
}
