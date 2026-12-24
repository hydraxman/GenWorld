import {stages} from './mission.js';
import {smooth} from './optics.js';
import {observatory} from './observatory.js';
import {morningStart,extraSeconds,morningCues,handoffs} from './morning.js';

const length=80+extraSeconds;
const cues=[
  [0,0,'departure','cover',''],
  [4,0,'question','agent','嘿，带上你的 Agent 小队，去趟火星？'],
  [8,1,'observer','student','等我这句「拍这儿」传到火星，天都黑了。','清华园 · 一人实验室'],
  [12,1,'reference','student','装上这双眼睛，让车自己挑，怎么样？','祝融号 · 双目相机'],
  [16,2,'summon','student','AgentKnight，叫上大伙儿！'],
  [18,2,'teams','agent','到！六支小队，48 个 Agent，一个不少。'],
  [21.5,2,'missing','student','天快黑了，车轮又打滑，测过吗？'],
  [24,2,'relief','agent','还真漏了。再来八个！'],
  [26,3,'brief','student','我想知道，它为什么选这块石头。',0],
  [29,3,'design','student','把相机抬高点，别让车头挡住了。',1],
  [32,3,'circuit','agent','你画电路，我去问价。',2],
  [35,3,'firmware','agent','板子还没到，先用模拟信号试刹车。',3],
  ...morningCues,
  [49,3,'station','student','停！就这帧，轮子打滑了。',5],
  [51.5,3,'vision','student','这道纹，两个模型怎么说？',6],
  [54,3,'outage','student','咦，信号断了。',7],
  [56,3,'recover','agent','车停稳了。信号一回来，就补传照片。',7],
  [59,3,'retest','student','把灯调暗，刚才那段坡再跑一遍。',8],
  [62,3,'demo','student','一百个小时了。这回我来，换个参数试试。',9],
  [66,4,'traverse','student','','火星环境模拟 · 3.71 m/s²'],
  [67.5,4,'dusk','student','太阳快落山了。只够再拍一张。','火星环境模拟 · 3.71 m/s²'],
  [70,4,'candidate','agent','看，它选了那道纹。','自主观测推演'],
  [73,4,'review','student','是岩层，还是影子？把原图给我。','自主观测推演'],
  [76,5,'window','agent','窗口开了。清华园，准备点火！','概念发射'],
  [78.5,5,'count','count','','概念发射'],
  [80,5,'lift','window','','概念发射'],
  [84,5,'arrival','student','走，去火星看个究竟。']
];
const story=cues.map(([at,chapter,id,layout,line,detail],i)=>({
  at,chapter,id,layout,line,end:cues[i+1]?.[0]??length,
  stage:chapter===3?detail:null,place:chapter!==3?detail:''
}));
// A stage can have several lines of dialogue, but is one stop for navigation.
const stops=story.filter((shot,i)=>shot.chapter!==story[i-1]?.chapter||shot.stage!==story[i-1]?.stage);

function lettering($,shot,arrow){
  const title=$('line'),folio=$('folio');
  $('theater').dataset.shot=shot.id;
  title.dataset.layout=shot.layout;
  const handoff=$('handoff');
  handoff.hidden=!handoffs[shot.id];
  handoff.innerHTML=handoffs[shot.id]??'';
  title.textContent=shot.line;
  title.hidden=!shot.line&&shot.id!=='count';
  folio.hidden=!shot.place&&shot.stage===null;
  folio.className=shot.stage===null?'place':'';
  if(shot.stage!==null){
    let note='';
    if(shot.id==='brief')note='AgentKnight 共享记忆';
    else if(shot.id==='measure')note=`共享工作区 ${arrow} 我的手机`;
    else if(shot.stage===4)note='定时任务推演';
    folio.innerHTML=`<b>${String(shot.stage+1).padStart(2,'0')}</b>${stages[shot.stage][0]}`+
      (note?`<small>${note}</small>`:'');
  }else folio.textContent=shot.place||'';
}

async function preload($){
  const images={sky:$('universe'),mars:$('heroMars'),earth:$('heroEarth'),chief:$('commander')};
  for(const [id,url] of Object.entries(ASSETS)){
    if(id in images||!url.startsWith('data:image/webp')||['gate','surface','dune','printer','observer'].includes(id))continue;
    const image=new Image();
    image.src=url;images[id]=image;
  }
  // Retain decoded plates. Browsers otherwise evict the wheel atlas before its first cue.
  await Promise.all([document.fonts.ready,document.fonts.load('900 54px Morning'),...Object.entries(images).map(async([id,img])=>{
    await img.decode();
    if(window.createImageBitmap)images[id]=await createImageBitmap(img);
  })]);
  return images;
}

export function beginShow($,{glyph,arrow},reduced,explore,leave,selectedStage){
  const body=document.body,score=new Audio(ASSETS.music),chimes=new Audio(ASSETS.chimes);
  score.loop=true;score.volume=.62;chimes.volume=.73;
  let track=score;
  let player,frame,paused=false,showing=true,sound=true,away=false;
  let time=location.hash==='#morning'?morningStart:0;
  let previous=0,lastSync=0,audioRequest=0,idle,notice,shot;
  let maxWidth=1920,samples=0,frameCost=0;
  const visible=()=>!away&&!document.hidden;
  const wake=event=>{
    if(!showing)return;
    body.classList.add('awake');
    body.classList.toggle('near-controls',!event||event.clientY<128);
    clearTimeout(idle);
    idle=setTimeout(()=>body.classList.remove('awake'),2450);
  };
  function message(text){
    clearTimeout(notice);
    $('playNotice').textContent=text;$('playNotice').hidden=false;
    notice=setTimeout(()=>$('playNotice').hidden=true,4500);
  }
  function soundState(){
    $('sound').setAttribute('aria-pressed',String(sound));
    $('sound').ariaLabel=$('sound').title=sound?'关闭配乐':'开启配乐';
  }
  // Insert four bars without stretching the original score or moving its later downbeats.
  const inBridge=()=>showing&&time>=morningStart&&time<morningStart+extraSeconds;
  const trackPosition=()=>inBridge()?time-morningStart:time>=morningStart+extraSeconds?time-extraSeconds:time;
  function syncAudio(){
    const request=++audioRequest;
    const next=inBridge()?chimes:score;
    if(track!==next){track.pause();track=next}
    soundState();
    if(!sound||!visible()||showing&&(!player||paused)){track.pause();return}
    if(showing)track.currentTime=trackPosition();
    if(!track.paused)return;
    track.play().catch(error=>{
      if(request!==audioRequest)return;
      sound=false;soundState();
      if(error.name!=='NotAllowedError'){
        console.error('配乐播放失败',error);
        message('配乐暂时无法播放，画面可继续观看。');
      }
    });
  }
  function draw(force=false){
    if(!player||!showing)return;
    const next=story.findLast(s=>s.at<=time);
    const changed=next!==shot;
    if(changed){shot=next;lettering($,shot,arrow)}
    if(shot.id==='count'){
      const count=String(Math.ceil((shot.end-time)*2)).padStart(2,'0');
      if($('line').textContent!==count)$('line').textContent=count;
    }
    if(reduced.matches&&!force&&!changed)return;
    const age=time-shot.at,tail=shot.end-time;
    const cover=reduced.matches?Number(shot.id==='departure'):
      1-smooth(3.3,3.94,time)+smooth(length-.53,length,time);
    $('filmTitle').style.opacity=$('signature').style.opacity=cover;
    const speech=shot.id==='arrival'?smooth(.62,1.21,tail):smooth(0,.15,tail);
    $('line').style.opacity=reduced.matches||shot.id==='count'?1:smooth(.03,.22,age)*speech;
    if(!$('handoff').hidden)$('handoff').style.opacity=reduced.matches?1:smooth(.15,.49,age)*smooth(.03,.27,tail);
    if(!reduced.matches&&shot.id==='lift')$('folio').style.opacity=1-smooth(0,.62,age);
    else if(changed||force)$('folio').style.opacity=1;
    player.paint(reduced.matches?(shot.at+shot.end)/2:time);
  }
  function tick(){
    const now=performance.now(),elapsed=Math.max(0,now-previous);
    time=(time+elapsed*.001)%length;
    previous=now;
    // Lower only the moving backing store on slow displays. Text stays at native resolution.
    if(elapsed>0&&elapsed<220&&!reduced.matches&&$('picture').width>1120){
      frameCost+=elapsed;
      if(++samples===8){
        const average=frameCost/samples;
        if(average>34){
          maxWidth=Math.max(1120,$('picture').width*Math.sqrt(24/average));
          player.resize(maxWidth);
        }
        frameCost=samples=0;
      }
    }
    // The page clock runs even when the browser disallows audible autoplay.
    if((track===chimes)!==inBridge())syncAudio();
    if(!track.paused&&now-lastSync>1000){
      lastSync=now;
      const position=trackPosition();
      if(Math.abs(track.currentTime-position)>.14)track.currentTime=position;
    }
    if(elapsed>0)draw();
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(frame);
    if(player&&visible()&&showing&&!paused){
      previous=performance.now();
      frame=requestAnimationFrame(tick);
    }
    syncAudio();
  }
  function playState(){
    $('pauseShow').innerHTML=glyph(paused?'M7 4v16l12-8z':'M8 5v14M16 5v14');
    $('pauseShow').ariaLabel=$('pauseShow').title=paused?'继续播放':'暂停';
    body.classList.toggle('paused',showing&&paused);
  }
  function mode(auto){
    if(auto===showing)return;
    if(auto)leave();
    showing=auto;
    clearTimeout(idle);body.classList.remove('awake','near-controls');
    body.classList.toggle('showing',auto);
    window.scrollTo(0,0);
    if(!auto)explore(shot??story[0],time);
    else resize();
    playState();sync();
  }
  function step(direction){
    if(!showing||!player||$('modal').open)return;
    const i=stops.findLastIndex(s=>s.at<=time);
    const target=stops[(i+direction+stops.length)%stops.length];
    // Land after the approach so the subject and line are visible even while paused.
    time=target.at+Math.min(.85,(target.end-target.at)*.4);
    if(!paused&&!reduced.matches)player.turn(time,direction);
    draw(true);sync();
  }
  for(const [id,dir] of [['previousTake',-1],['nextTake',1]]){
    $(id).onclick=event=>{
      // A mouse click must not turn the next Space (pause) into another skip.
      if(event.detail)event.currentTarget.blur();
      step(dir);
    };
  }
  $('pauseShow').onclick=()=>{
    paused=!paused;
    if(player){player.resize(paused?undefined:maxWidth);draw(true)}
    playState();sync();wake();
  };
  $('sound').onclick=()=>{sound=!sound;syncAudio();wake()};
  $('explore').onclick=()=>mode(false);
  $('resumeShow').onclick=()=>{
    const stage=selectedStage();
    if(stage!==null&&stage!==shot?.stage)time=stops.find(s=>s.stage===stage).at;
    paused=false;mode(true);
  };
  $('replayMorning').onclick=()=>{time=morningStart;paused=false;mode(true)};
  $('full').hidden=!document.fullscreenEnabled;
  $('full').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch(e){
      console.error('全屏切换失败',e);message('无法切换全屏，请检查浏览器权限。');
    }
  };
  document.onfullscreenchange=()=>{$('full').ariaLabel=$('full').title=document.fullscreenElement?'退出全屏':'全屏'};
  document.addEventListener('pointermove',wake,{passive:true});
  document.addEventListener('pointerdown',wake,{passive:true});
  document.addEventListener('keydown',e=>{
    if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||$('modal').open||e.target.matches('input'))return;
    if(e.code==='Tab'){wake();return}
    if(showing&&(e.code==='ArrowLeft'||e.code==='ArrowRight'))step(e.code==='ArrowLeft'?-1:1);
    else if(e.code==='Space'&&showing&&!e.target.matches('button:focus-visible'))$('pauseShow').click();
    else if(e.code==='KeyM')$('sound').click();
    else if(e.code==='KeyE')$(showing?'explore':'resumeShow').click();
    else if(e.code==='KeyF'&&document.fullscreenEnabled)$('full').click();
    else return;
    e.preventDefault();
  });
  function resize(){
    if(player&&showing){player.resize(paused||reduced.matches?undefined:maxWidth);draw(true)}
  }
  window.addEventListener('resize',resize);
  reduced.addEventListener('change',resize);
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pagehide',()=>{away=true;sync()});
  window.addEventListener('pageshow',()=>{if(away){away=false;sync()}});
  playState();soundState();
  $('resumeShow').disabled=true;
  $('replayMorning').disabled=true;
  preload($).then(images=>{
    player=observatory($('picture'),images);
    $('resumeShow').disabled=$('replayMorning').disabled=false;
    $('previousTake').disabled=$('nextTake').disabled=false;
    resize();sync();
  }).catch(error=>{
    console.error('自动播放资源载入失败',error);
    $('resumeShow').disabled=$('replayMorning').disabled=true;
    mode(false);message('自动播放未能载入，已切换到自由探索。');
  });
}
