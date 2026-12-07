// The open lower tray and windowed upper tub are visible in both course builds.
export function platform(h,hull){
  const {T,m,group,box,plate,shape,chamfer,bolt,cyl,wire,inst,bg}=h;
  const tray=group(hull,'White chassis tray',0,.025,-.025);
  plate(tray,m.white,shape(chamfer(.343,.483,.015)),.009,0,0,0,'y');
  for(const s of [-1,1]){
    const side=shape(chamfer(.475,.047,.005));
    plate(tray,m.white,side,.007,s*.168,.020,0,'x');
    box(tray,m.lip,.012,.007,.449,s*.169,.045,0);
    box(tray,m.white,.330,.044,.008,0,.020,s*.236);
    for(const z of [-.182,.179]){
      box(tray,m.anod,.024,.021,.051,s*.140,-.013,z);
      bolt(tray,s*.141,.006,z,'y',1,.0046);
    }
  }
  const covers=[],coverMat=m.white.clone();
  coverMat.transparent=true;coverMat.opacity=.22;coverMat.depthWrite=false;
  const upper=group(tray,'Windowed instrument tub',0,.075,-.061);
  plate(upper,m.white,shape(chamfer(.318,.326,.012)),.006,0,0,0,'y');
  for(const s of [-1,1]){
    const panel=shape(chamfer(.317,.083,.005));
    for(const z of [-.080,.074]){
      const cut=new T.Path(chamfer(.077,.037,.004).map(([a,b])=>new T.Vector2(z+a,b-.004)));
      panel.holes.push(cut);
    }
    const side=plate(upper,m.white,panel,.006,s*.156,.036,0,'x');covers.push(side);
    box(upper,m.lip,.010,.006,.317,s*.157,.079,0);
    const end=s>0?shape(chamfer(.305,.076,.005)):shape([[-.152,-.038],[.152,-.038],[.152,.039],[.115,.039],[.115,-.024],[-.115,-.024],[-.115,.039],[-.152,.039]]);
    if(s>0)end.holes.push(new T.Path(chamfer(.121,.024,.003).map(([a,b])=>new T.Vector2(a,b-.003))));
    covers.push(plate(upper,m.white,end,.006,0,.037,s*.16));
    for(const z of [-.12,.12]){
      cyl(tray,m.satin,.005,.005,.075,s*.142,.038,z-.06);
      cyl(tray,m.brass,.009,.009,.009,s*.142,.009,z-.06,6);
      bolt(upper,s*.142,.005,z,'y',1,.005);
    }
  }
  const board=group(tray,'ESP32 and regulator',-.067,.011,.044);
  board.userData.lesson='bus';
  plate(board,m.green,shape(chamfer(.103,.13,.004)),.003,0,.011,0,'y',.00045);
  for(const s of [-1,1])for(const z of [-.055,.055]){
    cyl(board,m.brass,.004,.004,.009,s*.043,.005,z,6);bolt(board,s*.043,.014,z,'y',1,.0032);
  }
  box(board,m.black,.039,.003,.067,-.004,.016,.005);
  box(board,m.satin,.028,.007,.033,-.004,.021,.009);
  box(board,m.steel,.020,.008,.010,-.004,.020,-.030);
  for(const s of [-1,1]){
    box(board,m.gasket,.006,.007,.104,s*.033,.018,.002);
    inst(board,bg(.0015,.008,.0015),m.brass,14,(o,i)=>o.position.set(s*.033,.025,-.043+i*.0068));
  }
  for(let i=0;i<5;i++){
    box(board,m.lip,.012,.009,.012,.044,.019,-.036+i*.017);
    box(board,m.gasket,.007,.002,.006,.044,.025,-.036+i*.017);
  }
  const battery=group(tray,'Battery pack',.066,.023,-.035);
  plate(battery,m.shrink,shape(chamfer(.095,.162,.007)),.034,0,0,0,'y',.003);
  for(const z of [-.046,.044])box(battery,m.gasket,.097,.037,.010,0,0,z);
  const id9=h.badge(upper,'09   /   CUBE',.1608,.036,0,.067,.020,Math.PI/2,'#34544d');
  const id37=h.badge(upper,'37   /   SOIL',.1609,.036,0,.067,.020,Math.PI/2,'#465346');
  for(const s of [-1,1]){
    h.ring(upper,m.gasket,.006,.0016,s*.158,.012,.030);
    wire(upper,m.cable,.0023,[[s*.158,.013,.030],[s*.165,.025,.054],[s*.163,.070,.062],[s*.145,.085,.075],[s*.120,.040,.072]]);
  }
  wire(tray,m.power,.0028,[[.068,.039,.043],[.082,.071,.087],[.060,.061,.118],[-.023,.035,.096]]);
  wire(tray,m.cable,.0035,[[.063,.038,.045],[.076,.065,.083],[.055,.056,.113],[-.027,.034,.094]]);
  for(const s of [-1,1])wire(tray,m.cable,.0033,[[s*.108,.030,-.075],[s*.160,.084,-.062],[s*.184,.063,-.105],[s*.191,.022,-.147],[s*.190,.001,-.156]]);
  return {tray,upper,board,setId(v){id9.visible=v==='g9';id37.visible=v==='g37'},
    cut(on){for(const c of covers){c.material=on?coverMat:m.white;c.castShadow=!on}}};
}
