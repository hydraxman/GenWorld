import {stages} from './mission.js';
import {observatory} from './observatory.js';
import {morningStart,extraSeconds,morningCues,handoffs} from './morning.js';

const length=80+extraSeconds;
const cues=[
  [0,0,'departure','cover','一人清华火星|Agent 造车团'],
  [4,0,'question','question','一个人和一支智能体团队，|能造出会做科研的火星车吗？'],
  [8,1,'observer','close','地球的指令还在路上。|天黑前，它该拍哪片岩层？','清华园 · AgentKnight 一人实验室'],
  [12,1,'reference','close','我想给它一双|像祝融号那样的眼睛。','祝融号 · 双目相机'],
  [16,2,'summon','call','AgentKnight，集合。'],
  [18,2,'teams','fleet','48 名智能体，六队分头开工。'],
  [21.5,2,'missing','fleet','天色暗下来，车轮又打滑呢？'],
  [24,2,'relief','fleet','团长再派一队，把两项放在一起测。'],
  [26,3,'brief','course','我定观测目标，|三队分头验证。',0],
  [29,3,'design','course','结构队改支架，|验证队重算视野。',1],
  [32,3,'circuit','course','电路还在画，|采购队已经在比价。',2],
  [35,3,'firmware','course','电路板还没到，|先用模拟信号联调。',3],
  ...morningCues,
  [49,3,'station','course','对齐影像和轮速，|找到打滑的那一帧。',5],
  [51.5,3,'vision','course','同一片岩层，|两种算法怎么选？',6],
  [54,3,'outage','outage','失联。',7],
  [56,3,'recover','course','原地停车。|重连后只补数据。',7],
  [59,3,'retest','course','增援小队只重跑|弱光下打滑的那一段。',8],
  [62,3,'demo','course','第 100 小时，|我来改参数，现场重跑。',9],
  [66,4,'traverse','finding','','火星环境模拟 · 3.71 m/s²'],
  [67.5,4,'dusk','finding','日落前，|只够再拍一张。','火星环境模拟 · 3.71 m/s²'],
  [70,4,'candidate','finding','车轮停稳。|它选中了这片岩层。','AgentKnight · 自主观测推演'],
  [73,4,'review','finding','是岩层，还是阴影？|我得看过原图再判断。','AgentKnight · 模拟观测'],
  [76,5,'window','window','六队就绪。|清华园，准备发射。','AgentKnight · 概念发射'],
  [78.5,5,'count','count','','AgentKnight · 概念发射'],
  [80,5,'lift','window','','概念发射'],
  [84,5,'arrival','arrival','一人，一团，|下一站火星。']
];
const story=cues.map(([at,chapter,id,layout,line,detail],i)=>({
  at,chapter,id,layout,line,end:cues[i+1]?.[0]??length,
  stage:chapter===3?detail:null,place:chapter!==3?detail:''
}));

function lettering($,shot,arrow){
  const title=$('line'),folio=$('folio');
  $('theater').dataset.shot=shot.id;
  title.dataset.layout=shot.layout;
  const handoff=$('handoff');
  handoff.hidden=!handoffs[shot.id];
  handoff.innerHTML=handoffs[shot.id]??'';
  let html=shot.line.replace(/([，。？])(?=\||$)/g,'<span>$1</span>').replaceAll('|','<br>');
  if(shot.id==='departure')html=html.replace('Agent','<span>Agent</span>');
  else if(shot.id==='summon')html=html.replace('AgentKnight','<span>AgentKnight</span>');
  title.innerHTML=html;
  title.hidden=!shot.line&&shot.id!=='count';
  $('signature').hidden=!['departure','question','arrival','summon'].includes(shot.id);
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
    if(id in images||!url.startsWith('data:image/webp')||['gate','surface','dune','printer'].includes(id))continue;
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

export function beginShow($,{glyph,arrow},reduced,explore,leave){
  const body=document.body,score=new Audio(ASSETS.music),chimes=new Audio(ASSETS.chimes);
  score.loop=true;score.volume=.62;chimes.volume=.73;
  let track=score;
  let player,frame,paused=false,showing=true,sound=true,away=false;
  let time=location.hash==='#morning'?morningStart:0;
  let previous=0,lastSync=0,audioRequest=0,idle,notice,shot;
  let maxWidth=2400,samples=0,frameCost=0;
  const visible=()=>!away&&!document.hidden;
  const wake=()=>{
    if(!showing)return;
    body.classList.add('awake');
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
    const enter=shot.at===0||shot.id==='count'?1:Math.min(1,age/.26);
    const exit=Math.min(1,tail/(shot.id==='arrival'?.64:.18));
    const ease=1-(1-enter)**3;
    const opacity=reduced.matches?1:ease*exit;
    const motion=reduced.matches?0:(1-ease)*17;
    $('line').style.opacity=opacity;
    $('line').style.transform=`translateY(${motion}px)`;
    if(!$('handoff').hidden)$('handoff').style.opacity=opacity;
    if(shot.stage===4)$('folio').style.opacity=1;
    else if(shot.chapter===4)$('folio').style.opacity=shot.id==='traverse'?Math.min(1,age):1;
    else $('folio').style.opacity=shot.id==='lift'?Math.max(0,1-age*2):opacity;
    player.paint(shot,reduced.matches?(shot.at+shot.end)/2:time,reduced.matches);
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
    draw();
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
    clearTimeout(idle);body.classList.remove('awake');
    body.classList.toggle('showing',auto);
    window.scrollTo(0,0);
    if(!auto)explore(shot??story[0],time);
    else resize();
    playState();sync();
  }
  $('pauseShow').onclick=()=>{
    paused=!paused;
    if(player){player.resize(paused?undefined:maxWidth);draw(true)}
    playState();sync();wake();
  };
  $('sound').onclick=()=>{sound=!sound;syncAudio();wake()};
  $('explore').onclick=()=>mode(false);
  $('resumeShow').onclick=()=>{paused=false;mode(true)};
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
    if(e.code==='Space'&&showing&&!e.target.matches('button:focus-visible'))$('pauseShow').click();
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
    resize();sync();
  }).catch(error=>{
    console.error('自动播放资源载入失败',error);
    $('resumeShow').disabled=$('replayMorning').disabled=true;
    mode(false);message('自动播放未能载入，已切换到自由探索。');
  });
}
