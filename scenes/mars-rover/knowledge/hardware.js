// Shared workshop geometry. Distances are in model metres, Y up, nose along +Z.
export function hardware(T,maps){
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),up=V(0,1,0),cache=new Map();
  const std=(color,metalness,roughness,other={})=>new T.MeshStandardMaterial({color,metalness,roughness,...other});
  const linear=(r,g,b)=>new T.Color().setRGB(r,g,b);
  // Bare alloy and black anodizing start from the fleet Perseverance GLB's
  // aluminum / aluminum_black materials (glTF factors are already linear).
  const m={
    alloy:std(linear(.965,.965,.965),1,.2773), satin:std(linear(.78,.79,.80),.93,.44),
    anod:std(linear(.0777,.0738,.0738),1,.30), steel:std(0x89969d,.82,.39),
    white:std(0xdcd9cc,.03,.52), lip:std(0xe5e4d8,.05,.42), gray:std(0x707779,.25,.51),
    lemon:std(0xdabb10,.04,.48), green:std(0x24664e,.24,.46), black:std(0x272b2c,.17,.48),
    tyre:std(0x242728,.03,.89), tread:std(0x303335,.04,.79), rim:std(0x2d3031,.29,.45),
    gasket:std(0x1e2224,.08,.70), red:std(0xa32e2b,.54,.32), blue:std(0x207098,.55,.37),
    shrink:std(0x354c70,.22,.47,{normalMap:maps.blanket,normalScale:new T.Vector2(.29,-.29)}),
    brass:std(0xc3a15e,.75,.36), copper:std(0xb78957,.70,.41),
    lens:std(0x183139,.32,.13), cable:std(0x202426,.12,.58), power:std(0x9c3e36,.12,.59),
    cube:std(0xe29144,.12,.47), sand:std(0xb59a76,.02,.93),
    collar:std(0xcecdd0,.80,.42,{map:maps.hub||null,normalMap:maps.hubNormal||null,normalScale:new T.Vector2(.45,-.45)}),
    strip:std(0xc08d43,.22,.59), stone:std(0x70685a,.05,.90)
  };
  // Fine layer lines belong on printed plastic, not the NASA blanket normal.
  const data=new Uint8Array(64*64*4);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const k=4*(64*y+x),v=Math.round(95+27*Math.sin(y*Math.PI/2)+((x*13+y*7)%11));
    data[k]=data[k+1]=data[k+2]=v;data[k+3]=255;
  }
  const grain=new T.DataTexture(data,64,64);grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.repeat.set(6,16);grain.generateMipmaps=true;grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter;grain.needsUpdate=true;
  for(const mat of [m.white,m.lemon,m.gray]){mat.bumpMap=grain;mat.bumpScale=.00023}
  function group(parent,name,x=0,y=0,z=0){const o=new T.Group();o.name=name;o.position.set(x,y,z);parent?.add(o);return o}
  function geom(k,fn){if(!cache.has(k))cache.set(k,fn());return cache.get(k)}
  const bg=(w,h,d)=>geom(`b${w}/${h}/${d}`,()=>new T.BoxGeometry(w,h,d));
  const cg=(r,R,h,n)=>geom(`c${r}/${R}/${h}/${n}`,()=>new T.CylinderGeometry(r,R,h,n));
  function mesh(p,g,mat,x=0,y=0,z=0){const o=new T.Mesh(g,mat);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o}
  const box=(p,mat,w,h,d,x=0,y=0,z=0)=>mesh(p,bg(w,h,d),mat,x,y,z);
  const cyl=(p,mat,r,R,h,x=0,y=0,z=0,n=24)=>mesh(p,cg(r,R,h,n),mat,x,y,z);
  const axle=(p,mat,r,len,x,y,z,n)=>{const o=cyl(p,mat,r,r,len,x,y,z,n);o.rotation.z=Math.PI/2;return o};
  function ring(p,mat,r,t,x,y,z,axis='x'){
    const o=mesh(p,geom(`t${r}/${t}`,()=>new T.TorusGeometry(r,t,6,56)),mat,x,y,z);
    if(axis==='x')o.rotation.y=Math.PI/2;if(axis==='y')o.rotation.x=-Math.PI/2;return o;
  }
  function rod(p,mat,r,a,b){
    const d=V().subVectors(b,a),o=cyl(p,mat,r,r,1,0,0,0,12);
    o.position.copy(a).lerp(b,.5);o.scale.y=d.length();o.quaternion.setFromUnitVectors(up,d.normalize());return o;
  }
  function wire(p,mat,r,points){return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(c=>V(...c))),points.length*5,r,6,false),mat)}
  function inst(p,g,mat,n,pose){
    const obj=new T.InstancedMesh(g,mat,n),tmp=new T.Object3D();
    for(let i=0;i<n;i++){tmp.position.set(0,0,0);tmp.rotation.set(0,0,0);tmp.scale.set(1,1,1);pose(tmp,i);tmp.updateMatrix();obj.setMatrixAt(i,tmp.matrix)}
    obj.castShadow=obj.receiveShadow=true;p.add(obj);return obj;
  }
  function shape(points,holes=[]){
    const s=new T.Shape(points.map(([a,b])=>new T.Vector2(a,b)));
    for(const [x,y,r] of holes){const h=new T.Path();h.absarc(x,y,r,0,Math.PI*2,true);s.holes.push(h)}
    return s;
  }
  function chamfer(w,h,r){return [[-w/2+r,-h/2],[w/2-r,-h/2],[w/2,-h/2+r],[w/2,h/2-r],[w/2-r,h/2],[-w/2+r,h/2],[-w/2,h/2-r],[-w/2,-h/2+r]]}
  function plate(p,mat,s,d,x=0,y=0,z=0,axis='z',bevel=.0012){
    const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:12});
    g.translate(0,0,-d/2);if(axis==='x')g.rotateY(-Math.PI/2);if(axis==='y')g.rotateX(-Math.PI/2);
    return mesh(p,g,mat,x,y,z);
  }
  function bolt(p,x,y,z,axis='x',s=1,r=.0053){
    const g=group(p,'Socket screw',x,y,z);
    if(axis==='x')g.rotation.z=-s*Math.PI/2;if(axis==='z')g.rotation.x=s*Math.PI/2;
    cyl(g,m.steel,r,r,.003,0,0,0,18);cyl(g,m.gasket,r*.48,r*.48,.0012,0,.00165,0,6);return g;
  }
  function badge(p,text,x,y,z,width,height,angle,fill='#284e42'){
    const base=group(p,'Workshop label',x,y,z);base.rotation.y=angle;
    if(typeof document==='undefined')return base;
    const label=document.createElement('canvas');label.width=256;label.height=72;
    const g=label.getContext('2d');g.fillStyle=fill;g.fillRect(0,0,256,72);
    g.strokeStyle='#a5afa1';g.lineWidth=2;g.strokeRect(4,4,248,64);
    g.font='bold 34px sans-serif';g.fillStyle='#efeede';g.textAlign='center';g.fillText(text,128,48);
    const map=new T.CanvasTexture(label);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const face=mesh(base,new T.PlaneGeometry(width,height),std(0xffffff,.07,.61,{map}));face.castShadow=false;return base;
  }
  return {T,V,m,group,geom,bg,cg,mesh,box,cyl,axle,ring,rod,wire,inst,shape,chamfer,plate,bolt,badge};
}
