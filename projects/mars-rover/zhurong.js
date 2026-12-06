// X across the axles, +Z toward the stereo head; dimensions in teaching-model metres.
export async function loadMaterials(T, maxAnisotropy) {
  const loader = new T.TextureLoader();
  const [cells, cellNormal, blanket] = await Promise.all(
    ['mer-cells.png','mer-cells-normal.png','blanket-normal.jpg'].map(
      file => loader.loadAsync(new URL(`./materials/${file}`, import.meta.url).href)));
  cells.colorSpace = T.SRGBColorSpace;
  for (const tex of [cells, cellNormal, blanket]) {
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = Math.min(8, maxAnisotropy);
  }
  return { cells, cellNormal, blanket };
}

export function buildZhurongRig(T, maps) {
  const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
  const up=V(0,1,0), tau=2*Math.PI;
  const mat = (color,metalness,roughness,other={}) => new T.MeshStandardMaterial({color,metalness,roughness,...other});
  const metal=mat(0xaca79a,.67,.4), satin=mat(0xe2daca,.50,.39), dark=mat(0x342f2c,.48,.48);
  const black=mat(0x201f20,.12,.65), ochre=mat(0xb18950,.54,.46), wire=mat(0x494039,.27,.62);
  const white=mat(0xe6e2d4,.18,.51), film=mat(0xb58b3e,.64,.42,{normalMap:maps.blanket,normalScale:new T.Vector2(.85,-.85)});
  const silverFilm=mat(0xd2cabc,.47,.47,{normalMap:maps.blanket,normalScale:new T.Vector2(.68,-.68)});
  const tread=mat(0x9c8d79,.59,.58), rimMat=mat(0xc1b3a0,.63,.43);
  const optics=mat(0x18292c,.39,.16), cellMat=mat(0xe1ddeb,.19,.43,{map:maps.cells,normalMap:maps.cellNormal,normalScale:new T.Vector2(.4,-.4),envMapIntensity:.54});
  const group=(parent,name,x=0,y=0,z=0)=>{const o=new T.Group();o.name=name;o.position.set(x,y,z);parent?.add(o);return o};
  const root=group(null,'ZhurongRoot'),model=group(root,'Zhurong');
  const cache=new Map();
  function geom(key,create){if(!cache.has(key))cache.set(key,create());return cache.get(key)}
  const boxG=(w,h,d)=>geom(`b${w}/${h}/${d}`,()=>new T.BoxGeometry(w,h,d));
  const cylG=(r,R,h,n=20)=>geom(`c${r}/${R}/${h}/${n}`,()=>new T.CylinderGeometry(r,R,h,n));
  const torG=(r,t,n=40)=>geom(`t${r}/${t}/${n}`,()=>new T.TorusGeometry(r,t,6,n));
  function mesh(parent,geometry,material,x=0,y=0,z=0){
    const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m;
  }
  const box=(p,m,w,h,d,x=0,y=0,z=0)=>mesh(p,boxG(w,h,d),m,x,y,z);
  const cyl=(p,m,r,R,h,x=0,y=0,z=0,n=20)=>mesh(p,cylG(r,R,h,n),m,x,y,z);
  function pinX(p,m,r,length,x,y,z,n){const o=cyl(p,m,r,r,length,x,y,z,n);o.rotation.z=Math.PI/2;return o}
  function ring(p,m,r,t,x,y,z,axis){const o=mesh(p,torG(r,t),m,x,y,z);if(axis==='x')o.rotation.y=Math.PI/2;if(axis==='y')o.rotation.x=-Math.PI/2;return o}
  const v0=V(),v1=V(),v2=V(),v3=V();
  function span(o,a,b){
    v0.subVectors(b,a);o.position.copy(a).addScaledVector(v0,.5);
    o.scale.y=v0.length();o.quaternion.setFromUnitVectors(up,v0.normalize());return o;
  }
  const link=(p,m,r,a,b)=>span(mesh(p,cylG(r,r,1,10),m),V(...a),V(...b));
  function cable(p,m,r,coords){
    const path=new T.CatmullRomCurve3(coords.map(c=>V(...c)));
    return mesh(p,new T.TubeGeometry(path,Math.max(8,coords.length*3),r,5,false),m);
  }
  function copies(p,g,m,count,pose){
    const im=new T.InstancedMesh(g,m,count),o=new T.Object3D();
    for(let i=0;i<count;i++){
      o.position.set(0,0,0);o.rotation.set(0,0,0);o.scale.set(1,1,1);pose(o,i);o.updateMatrix();im.setMatrixAt(i,o.matrix);
    }
    im.castShadow=im.receiveShadow=true;p.add(im);return im;
  }
  function plate(p,m,outline,h,x=0,y=0,z=0){
    const shape=new T.Shape(outline.map(([a,b])=>new T.Vector2(a,-b)));
    const geo=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:1});
    geo.rotateX(-Math.PI/2);return mesh(p,geo,m,x,y,z);
  }
  function bevelRect(w,d,c){return [[-w/2+c,-d/2],[w/2-c,-d/2],[w/2,-d/2+c],[w/2,d/2-c],[w/2-c,d/2],[-w/2+c,d/2],[-w/2,d/2-c],[-w/2,-d/2+c]]}
  const parts=[];
  function separate(obj,delta,start=0,end=1){parts.push({obj,base:obj.position.clone(),delta:V(...delta),start,end});return obj}
  const ramp=(e,lo,hi)=>{const t=Math.max(0,Math.min(1,(e-lo)/(hi-lo)));return t*t*(3-2*t)};
  const bodyY=.68, chassis=group(model,'Thermal bus',0,bodyY,0);
  const deck=separate(group(chassis,'Equipment deck',0,.203,0),[0,.44,0],.2,.85);

  // Convex, clipped strings leave a narrow substrate margin even along swept tips.
  function clip(poly,k,limit,sign){
    const out=[];
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length];
      const ia=sign*(a[k]-limit)>=0, ib=sign*(b[k]-limit)>=0;
      if(ia)out.push(a);
      if(ia!==ib){const u=(limit-a[k])/(b[k]-a[k]);out.push([a[0]+u*(b[0]-a[0]),a[1]+u*(b[1]-a[1])])}
    }
    return out;
  }
  function arraySurface(p,poly,height,dx=.22,dz=.24){
    const pos=[],uv=[],indices=[],xs=poly.map(a=>a[0]),zs=poly.map(a=>a[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
    for(let x=x0;x<x1;x+=dx)for(let z=z0;z<z1;z+=dz){
      let q=clip(poly,0,x+.002,1);q=clip(q,0,x+dx-.002,-1);q=clip(q,1,z+.003,1);q=clip(q,1,z+dz-.003,-1);
      if(q.length<3)continue;
      const offset=pos.length/3;
      const area=q.reduce((sum,a,i)=>sum+a[0]*q[(i+1)%q.length][1]-q[(i+1)%q.length][0]*a[1],0);
      if(Math.abs(area)<1e-9)continue;
      if(area>0)q.reverse(); // Upward triangles in XZ.
      for(const [a,b] of q){pos.push(a,height,b);uv.push((a-x0)/.34,(z1-b)/.22)}
      for(let k=1;k<q.length-1;k++)indices.push(offset,offset+k,offset+k+1);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
    return mesh(p,g,cellMat);
  }
  function scaledOutline(points,f){
    const c=points.reduce((v,[x,z])=>[v[0]+x/points.length,v[1]+z/points.length],[0,0]);
    return points.map(([x,z])=>[c[0]+(x-c[0])*f,c[1]+(z-c[1])*f]);
  }
  const shellPlan=bevelRect(.99,1.38,.09);
  plate(chassis,dark,scaledOutline(shellPlan,.97),.029,0,-.206,0);
  plate(chassis,film,shellPlan,.366,0,-.18,0);
  plate(chassis,metal,shellPlan,.020,0,.177,0);
  // The exposed upper equipment tray and its underside are schematic; daylight shows
  // through the joints between the deck and bus in the later disassembly stages.
  plate(chassis,black,scaledOutline(shellPlan,.94),.01,0,.184,0);
  for(const s of [-1,1]){
    const wall=group(chassis,'Blanket bay '+s,s*.501,0,0);
    for(const [i,z] of [-.43,0,.43].entries()){
      box(wall,i===1?silverFilm:film,.015,.285,.397,0,.006,z);
      box(wall,ochre,.019,.015,.391,s*.008,-.101,z);
      for(const y of [-.10,.105])for(const dz of [-.172,.172])pinX(wall,dark,.009,.012,s*.013,y,z+dz,8);
    }
    cable(wall,wire,.014,[[s*.012,-.12,-.54],[s*.038,-.13,-.32],[s*.034,-.12,.15],[s*.025,-.10,.48],[s*.008,-.03,.56]]);
    for(const z of [-.36,-.12,.18,.41])box(wall,satin,.018,.037,.024,s*.040,-.12,z);
  }
  plate(deck,satin,bevelRect(1.11,1.49,.165),.029);
  const wings=[];
  function wing(side,rear){
    const s=side,zc=rear?-.714:.005,baseX=rear?.32:.535;
    const p=separate(group(chassis,(rear?'Rear':'Side')+' solar leaf '+s,s*baseX,.239,zc),[s*(rear?.18:.46),.31,rear?-.47:.08],0,.64);
    p.rotation.z=s*(rear?.025:.055);
    const points=(rear
      ?[[-.21,-.015],[.208,-.015],[.423,-.56],[.432,-.78],[.345,-.907],[.20,-.961],[-.105,-.935],[-.192,-.842],[-.219,-.48]]
      :[[0,-.43],[.22,-.59],[.84,-.58],[1.055,-.43],[1.095,-.13],[1.065,.215],[.953,.43],[.775,.549],[.263,.576],[0,.40]]).map(([x,z])=>[s*x,z]);
    plate(p,ochre,points,.014,0,-.013,0);
    const border=scaledOutline(points,.973);
    plate(p,metal,border,.003,0,.001,0);
    arraySurface(p,scaledOutline(points,.957),.0045,.22,.22);
    for(const z of [-.15,.14]){
      const hinge=group(p,'Hinge',rear?s*z:s*.012,.008,rear?-.013:z);
      if(rear)hinge.rotation.y=s*Math.PI/2;
      box(hinge,dark,.092,.036,.092,0,-.021,0);
      const barrel=cyl(hinge,satin,.024,.024,.115);barrel.rotation.x=Math.PI/2;
      const ferrule=cyl(hinge,film,.027,.027,.060,0,0,.020);ferrule.rotation.x=Math.PI/2;
    }
    const leaf=(u,v,y)=>rear?[s*(v+.10*u),y,-u]:[s*u,y,v];
    cable(p,wire,.008,[[.02,.08],[.08,.03],[.17,-.01],[.23,-.04]].map(([u,v],i)=>leaf(u,v,[-.023,-.05,-.035,-.017][i])));
    for(const z of [-.12,.12])link(p,dark,.009,leaf(.08,z,-.023),leaf(.76,z,-.026));
    for(let i=0;i<3;i++){
      const a=.22+i*.28;
      link(p,ochre,.007,leaf(a,-.155,-.021),leaf(a+.08,.14,-.021));
      const [x,y,z]=leaf(a,.094,.005);ring(p,satin,.012,.0028,x,y,z,'y');
    }
    const paths=[[[.06,-.13],[.31,-.13],[.31,-.095],[.62,-.095],[.62,-.14],[.83,-.14]],
      [[.12,.14],[.32,.14],[.32,.11],[.49,.11],[.49,.158],[.81,.158]]];
    for(const route of paths)for(let i=1;i<route.length;i++)link(p,satin,.0027,leaf(...route[i-1],.008),leaf(...route[i],.008));
    const center=group(p,'Cell string inspection target',...leaf(.52,0,.01));
    wings.push({pivot:p,center,side:s});return p;
  }
  for(const side of [-1,1]){wing(side,false);wing(side,true)}

  const headBase=separate(group(chassis,'Navigation mast',.02,.232,.46),[.03,.65,.25],.12,.86);
  cyl(headBase,metal,.101,.123,.034,0,.019,0);
  cyl(headBase,white,.071,.084,.088,0,.075,0);
  cyl(headBase,silverFilm,.034,.041,.64,0,.423,0);
  cyl(headBase,ochre,.054,.057,.045,0,.143,0);
  for(const y of [.19,.42,.65,.735])cyl(headBase,satin,.044,.048,.014,0,y,0);
  cable(headBase,wire,.009,[[.032,.091,-.052],[.057,.18,-.033],[.048,.39,-.021],[.03,.61,-.035],[.057,.76,-.047]]);
  cable(headBase,silverFilm,.018,[[.01,.16,.01],[-.10,.23,.019],[-.078,.33,.046],[.083,.37,.050],[.095,.45,.031],[.028,.51,.022]]);
  for(const y of [.18,.34,.52,.69])box(headBase,film,.080,.036,.071,.002,y,0);
  const pan=group(headBase,'Azimuth yoke',0,.737,0);
  cyl(pan,satin,.056,.054,.058,0,.021,0);
  for(const s of [-1,1]){
    link(pan,metal,.020,[s*.030,.025,0],[s*.105,.110,0]);
    pinX(pan,dark,.033,.032,s*.107,.108,0);
  }
  const head=group(pan,'Stereo camera head',0,.121,0);
  plate(head,silverFilm,bevelRect(.432,.164,.027),.121,0,-.05,0);
  plate(head,white,bevelRect(.452,.172,.023),.019,0,.071,0);
  box(head,metal,.405,.014,.137,0,-.052,0);
  function lensPod(x,y,z,r){
    const mount=cyl(head,dark,r*1.23,r*1.39,.032,x,y,z);mount.rotation.x=Math.PI/2;
    const shade=cyl(head,black,r*1.09,r*1.02,.047,x,y,z+.028,28);shade.rotation.x=Math.PI/2;
    const glass=cyl(head,optics,r*.78,r*.78,.006,x,y,z+.054,28);glass.rotation.x=Math.PI/2;
    ring(head,metal,r*1.04,.003,x,y,z+.051);
  }
  for(const s of [-1,1])lensPod(s*.135,.005,.069,.028);
  // The flight self-portrait shows two recessed eyes and a low, pale brow,
  // not a third laser barrel or a tower on top of the head.
  box(head,ochre,.057,.043,.010,0,.034,.085);
  const centerEye=cyl(head,optics,.013,.013,.008,0,-.001,.088,16);centerEye.rotation.x=Math.PI/2;
  for(const s of [-1,1]){
    pinX(head,metal,.027,.017,s*.217,.008,-.008);
    cyl(head,satin,.009,.009,.052,s*.202,-.069,.048);
    cyl(head,satin,.027,.027,.007,s*.202,-.097,.048);
  }
  cable(pan,wire,.008,[[.058,0,-.038],[.10,.041,-.074],[.086,.121,-.086],[.06,.152,-.042]]);

  const dishMount=separate(group(chassis,'Directional antenna',0,.177,-.733),[-.18,.47,-.41],.10,.82);
  box(dishMount,film,.15,.072,.15,0,.009,0);
  for(const x of [-.038,.038])link(dishMount,metal,.017,[x,.024,0],[x,.237,-.073]);
  pinX(dishMount,dark,.037,.118,0,.245,-.074);
  box(dishMount,satin,.134,.106,.104,0,.27,-.079);
  pinX(dishMount,metal,.041,.153,0,.27,-.075);
  cyl(dishMount,white,.027,.034,.102,0,.358,-.08);
  const dish=group(dishMount,'Reflector',0,.401,-.08);
  dish.rotation.x=-.14;dish.rotation.z=-.07;
  const rb=.238,depth=.062,profile=[];
  for(let i=0;i<=12;i++){const r=.001+(rb-.001)*i/12;profile.push(new T.Vector2(r,depth*(r/rb)**2))}
  mesh(dish,new T.LatheGeometry(profile,56),mat(0xe7e4d7,.37,.44,{side:T.DoubleSide}));
  ring(dish,satin,rb,.005,0,depth,0,'y');
  for(let i=0;i<6;i++){
    const a=i*tau/6,x=Math.cos(a),z=Math.sin(a);
    link(dish,metal,.004,[x*.034,-.008,z*.034],[x*rb,depth-.005,z*rb]);
  }
  for(let i=0;i<3;i++){
    const a=i*tau/3;
    const from=V(.218*Math.cos(a),.052,.218*Math.sin(a)),to=V(.014*Math.cos(a),.206,.014*Math.sin(a));
    span(mesh(dish,boxG(i===0?.021:.010,1,.005),satin),from,to);
  }
  box(dish,satin,.041,.018,.033,0,.207,0);
  cyl(dish,white,.012,.018,.042,0,.18,0,16);
  const radar=separate(group(chassis,'Front antenna assembly',0,.067,.64),[0,.065,.42],.26,.86);
  for(const s of [-1,1]){
    box(radar,silverFilm,.12,.103,.077,s*.387,.077,0);
    const mount=group(radar,'Rod mount',s*.405,.08,.016);
    link(mount,ochre,.015,[0,0,0],[s*.058,.088,.077]);
    link(mount,metal,.007,[s*.058,.088,.077],[s*.161,.31,.29]);
    link(mount,ochre,.008,[s*.161,.31,.29],[s*.171,.34,.31]);
    link(mount,metal,.0045,[s*.171,.34,.31],[s*.275,.59,.54]);
  }
  const deckField=bevelRect(1.07,1.44,.168);
  arraySurface(deck,deckField,.031,.20,.23);
  const glaze=mat(0x1a181b,.49,.21);
  const windowCenters=[-.32,.22];
  for(const z of windowCenters){
    const p=group(deck,'Thermal collector window',-.005,.037,z);
    cyl(p,satin,.262,.271,.009,0,.005,0,56);
    cyl(p,glaze,.249,.251,.008,0,.011,0,56);
    ring(p,ochre,.256,.006,0,.015,0,'y');
    box(p,metal,.489,.002,.004,0,.018,0);box(p,dark,.003,.002,.49,0,.018,0);
    for(const s of [-1,1])cyl(p,ochre,.009,.012,.012,s*.084,.020,-.150,16);
    copies(p,cylG(.005,.005,.004,6),dark,16,(o,i)=>{
      const a=i*tau/16;o.position.set(.259*Math.cos(a),.013,.259*Math.sin(a));
    });
  }
  // The MarSCoDe team's figs. 2/4 locate the pointing mirror on a separate
  // forward optical head, not between the two navigation cameras.
  const spec=separate(group(chassis,'MarSCoDe optical head',.376,.209,.755),[.30,.25,.36],.27,.95);
  box(spec,silverFilm,.186,.205,.18,0,-.032,0);
  const flag=group(spec,'Flight marking',0,-.02,.091);
  box(flag,mat(0xbb3027,.08,.57),.106,.070,.002);
  const starMaterial=mat(0xf5d557,.04,.55);
  function star(x,y,r,rot){
    const shape=new T.Shape();
    for(let k=0;k<10;k++){
      const a=Math.PI/2+rot+k*Math.PI/5,l=k%2?r*.382:r;
      shape[k?'lineTo':'moveTo'](Math.cos(a)*l,Math.sin(a)*l);
    }
    shape.closePath();mesh(flag,new T.ShapeGeometry(shape),starMaterial,x,y,.0012);
  }
  star(-.035,.016,.0105,0);
  for(const [x,y,a] of [[-.021,.028,-.5],[-.016,.021,-.25],[-.016,.011,.14],[-.021,.004,.4]])star(x,y,.0036,a);
  cyl(spec,metal,.099,.103,.035,0,.085,0,32);
  cyl(spec,optics,.073,.076,.009,0,.109,0,32);
  for(const s of [-1,1]){
    link(spec,metal,.010,[s*.075,.088,-.048],[s*.075,.203,0]);
    link(spec,metal,.010,[s*.075,.088,.047],[s*.075,.203,0]);
  }
  pinX(spec,dark,.021,.18,0,.201,0);
  const mirror=group(spec,'Pointing mirror',0,.202,0);mirror.rotation.x=.67;
  const frame=cyl(mirror,satin,.075,.075,.014);frame.scale.z=1.39;
  const glass=cyl(mirror,optics,.070,.070,.003,0,.009,0);glass.scale.z=1.39;
  const climate=group(deck,'Forward deck instrument',-.384,.054,.598);
  cyl(climate,satin,.058,.072,.023);
  cyl(climate,film,.051,.050,.218,0,.117,0);
  cyl(climate,ochre,.053,.051,.013,0,.231,0);
  for(let i=0;i<3;i++)cyl(climate,dark,.052,.052,.004,0,.025+i*.012,0);
  for(const [x,z] of [[-.406,-.28],[.42,-.47],[-.43,.1],[.41,.08]]){
    box(deck,silverFilm,.065,.038,.103,x,.057,z);
    box(deck,dark,.037,.008,.048,x,.081,z);
  }
  for(const s of [-1,1]){
    const route=[[s*.47,.043,-.52],[s*.34,.052,-.41],[s*.30,.061,-.25],[s*.305,.054,-.08],[s*.35,.054,.09],[s*.42,.051,.37],[s*.39,.045,.60]];
    cable(deck,ochre,.005,route);
    for(const [x,y,z] of route.filter((_,i)=>i%2))box(deck,satin,.020,.014,.014,x,y,z);
  }
  const fore=group(chassis,'Forward bulkhead',0,0,.696);
  box(fore,film,.84,.322,.029,0,-.007,0);
  for(const s of [-1,1]){
    box(fore,metal,.116,.093,.04,s*.26,.07,.031);
    const eye=cyl(fore,optics,.032,.038,.022,s*.26,.07,.061);
    eye.rotation.x=Math.PI/2;
    cable(fore,wire,.010,[[s*.13,.134,.023],[s*.20,.105,.055],[s*.29,.04,.061],[s*.39,-.011,.034]]);
    box(fore,ochre,.186,.177,.020,s*.245,-.061,.024);
    box(fore,dark,.155,.148,.012,s*.245,-.061,.039);
    copies(fore,boxG(.144,.004,.003),metal,8,(o,i)=>o.position.set(s*.245,-.122+i*.017,.047));
    for(const z of [0,.016])cable(fore,z?wire:satin,.008,[[s*.03,.12,.035+z],[s*.076,.079,.062+z],[s*.055,-.010,.077+z],[s*.085,-.094,.047+z]]);
  }
  // Opening the deck reveals the absorber tray; its obscured structure is schematic.
  for(const z of windowCenters){
    cyl(chassis,mat(0x393434,.33,.73),.233,.233,.011,-.005,.197,z,48);
    for(const d of [-.085,0,.085])box(chassis,ochre,.32,.007,.012,-.005,.205,z+d);
  }

  const wheelUnits=[],wheelRadius=.15;
  const rows=[['F',.775],['M',0],['R',-.775]];
  const moving=[],rockers=[];
  function spar(parent) {
    const o=group(parent,'Flanged suspension link');
    for(const z of [-.023,.023])box(o,satin,.035,1,.010,0,0,z);
    box(o,metal,.015,.99,.037);
    return o;
  }
  function curvedSpoke(s){
    const q=new T.Shape(),edge=[];
    for(let i=0;i<=9;i++){
      const u=i/9,r=.044+.075*u,a=s*(.68*Math.sin(Math.PI*u)-.30*u);
      edge.push([r*Math.sin(a),r*Math.cos(a)]);
    }
    edge.forEach(([x,y],i)=>q[i?'lineTo':'moveTo'](x+.0048,y));
    for(const [x,y] of edge.reverse())q.lineTo(x-.0048,y);q.closePath();
    const g=new T.ExtrudeGeometry(q,{depth:.007,bevelEnabled:false});g.translate(0,0,-.0035);g.rotateY(Math.PI/2);
    return g;
  }
  for(const side of [-1,1]){
    const s=side, sideFrame=group(model,'Side frame '+s);
    const main=group(chassis,'Main rocker trunnion',s*.523,-.100,0);
    pinX(main,dark,.053,.11,s*.022,0,0);
    pinX(main,ochre,.041,.016,s*.081,0,0);
    const bogie=group(sideFrame,`Rear bogie ${s}`,s*.59,.35,-.3875);
    pinX(bogie,metal,.047,.106,0,0,0);
    pinX(bogie,dark,.024,.112,0,0,0);
    const rearLink=spar(sideFrame),spoke=curvedSpoke(s),hubs=[];
    rockers.push({main,bogie,rearLink,hubs});
    for(const [row,wz] of rows){
      const wx=s*.707;
      const steerPivot=group(model,`${s} ${row} steering`,wx,wheelRadius,wz);
      steerPivot.userData.basePos=steerPivot.position.clone();
      const spinPivot=group(steerPivot,'Rolling wheel');spinPivot.scale.x=1.44;
      const axlePin=group(steerPivot,'Wheel axle seat',-s*.116,0,0);
      const knuckle=group(sideFrame,'Steering carrier');
      const axleSocket=group(knuckle,'Fork axle seat');
      pinX(knuckle,metal,.034,.105,-s*.041,0,0);
      cyl(knuckle,film,.041,.045,.082,-s*.047,.073,0);
      cyl(knuckle,dark,.042,.042,.016,-s*.047,.035,0);
      const unit={key:(s>0?'L_':'R_')+row,side:s,row,steerPivot,spinPivot,axlePin,axleSocket,radius:wheelRadius,halfWidth:.096};
      wheelUnits.push(unit);
      if(row!=='F')hubs.push(steerPivot);

      const profile=[[.088,-.063],[.124,-.063],[.141,-.052],[.145,-.041],[.145,.041],[.141,.052],[.124,.063],[.088,.063]];
      const shell=new T.LatheGeometry(profile.map(([r,a])=>new T.Vector2(r,a)),48);
      const drum=mesh(spinPivot,shell,tread);drum.rotation.z=-Math.PI/2;
      for(const ax of [-.061,.061])ring(spinPivot,rimMat,.122,.005,ax,0,0,'x');
      pinX(spinPivot,dark,.089,.077,0,0,0,32);
      pinX(spinPivot,metal,.054,.116,s*.006,0,0,30);
      pinX(spinPivot,ochre,.031,.132,s*.007,0,0,24);
      const dishSide=s*.056;
      const N=12;
      copies(spinPivot,spoke,rimMat,N,(o,i)=>{
        o.position.x=dishSide;o.rotation.x=i*tau/N;
      });
      copies(spinPivot,cylG(.006,.006,.008,6),dark,8,(o,i)=>{
        const a=i*tau/8;o.position.set(s*.068,Math.cos(a)*.042,Math.sin(a)*.042);o.rotation.z=Math.PI/2;
      });
      // Shallow cleats are built on the outer drum, not added beyond its contact envelope.
      copies(spinPivot,boxG(.129,.005,.009),rimMat,24,(o,i)=>{
        const a=i*tau/24;o.position.set(0,.1475*Math.cos(a),.1475*Math.sin(a));o.rotation.x=a;o.rotation.y=s*.095;
      });
      const socket=row==='F'?main:bogie;
      const arm=spar(sideFrame),parallel=mesh(sideFrame,cylG(.012,.012,1,12),metal);
      const actuator=mesh(sideFrame,cylG(.022,.022,1,16),film),shaft=mesh(sideFrame,cylG(.011,.011,1,12),satin);
      const loom=mesh(sideFrame,cylG(.008,.008,1,8),wire);
      moving.push({s,knuckle,unit,socket,arm,parallel,actuator,shaft,loom});
    }
  }
  let exploded=0,lift=0;
  function afterContact(){
    // Work in model space: active chassis lift and each wheel's terrain-corrected
    // height have already been applied. On disassembly the pin leaves its carrier.
    for(const {main,bogie,rearLink,hubs} of rockers){
      bogie.position.y=.20+(hubs[0].position.y+hubs[1].position.y)*.5+(chassis.position.y-bodyY)*.36;
      span(rearLink,v2.copy(main.position).add(chassis.position),bogie.position);
    }
    for(const {s,knuckle,unit:w,socket,arm,parallel,actuator,shaft,loom} of moving){
      const base=w.steerPivot.userData.basePos;
      v1.copy(w.axlePin.position).applyQuaternion(w.steerPivot.quaternion).add(w.steerPivot.position);
      v1.x-=w.steerPivot.position.x-base.x;
      v1.z-=w.steerPivot.position.z-base.z;
      knuckle.position.copy(v1);knuckle.quaternion.copy(w.steerPivot.quaternion);
      v2.copy(socket.position);if(socket.parent===chassis)v2.add(chassis.position);
      v3.set(-s*.047,.088,0).applyQuaternion(knuckle.quaternion).add(v1);
      span(arm,v2,v3);v2.y-=.044;v3.y-=.045;span(parallel,v2,v3);
      v2.y+=.128;v2.z+=.060;v3.y+=.007;
      const mid=v1.lerpVectors(v2,v3,.58);span(actuator,v2,mid);span(shaft,mid,v3);
      v2.x+=s*.014;v3.x+=s*.014;span(loom,v2,v3);
    }
  }
  function applyExplode(e){
    exploded=e;
    for(const {obj,base,delta,start,end} of parts)obj.position.copy(base).addScaledVector(delta,ramp(e,start,end));
    chassis.position.y=bodyY+lift+.25*ramp(e,.1,.8);
    for(const w of wheelUnits){
      const b=w.steerPivot.userData.basePos,t=ramp(e,.36,1);
      w.steerPivot.position.set(b.x+w.side*.42*t,b.y,b.z+({F:.13,M:0,R:-.13}[w.row])*t);
    }
  }
  function updateSpecial(dt,t,active){
    lift+=((active?.08+.052*Math.sin(t*1.4):0)-lift)*(1-Math.exp(-5*dt));
    chassis.position.y=bodyY+lift+.25*ramp(exploded,.1,.8);
    pan.rotation.y=.24*Math.sin(t*.35);
  }
  afterContact();
  return {id:'zhurong',root,model,wheelUnits,wheelRadius,baseModelY:0,applyExplode,updateSpecial,afterContact,
    anchors:{'分片太阳翼':wings[2].center,'导航相机':head,'主动悬架':wheelUnits[3].steerPivot,'定向天线':dish},
    views:[{object:wings[2].center,offset:[.82,1.21,.70]}, {object:wheelUnits[3].steerPivot,offset:[1.49,.47,.75]},
      {object:head,offset:[.64,.39,1.13]}, {object:deck,offset:[.08,1.89,.64]},
      {object:dish,offset:[-.77,.68,-1.09]}, {object:radar,offset:[.64,.41,1.25]}]
  };
}
