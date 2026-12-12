// Единственный владелец часов, ввода и записи на диск. Испытательные сцены никогда не трогают смену игрока.
(()=>{
'use strict';
const C=Shift,{CFG,clamp,dist}=C,$=id=>document.getElementById(id);
const slot='do-vorot.v5',practiceSlot=slot+'.practice',frame=$('frame'),params=new URLSearchParams(location.search);
const G={panel:'',revision:0,back:[],arm:false,joy:null,bot:null,speed:1,invincible:false,debug:false,
  ready:false,preview:false,practice:false,log:[],outro:0};
let r=C.create(),scene,ui,seen=0,saveAt=0,last=0,carry=0,sndAt=0,blocked=false;
let latest=0;
const keys=new Set();
const lessons=[
  ['pair','Двое в переулке','Дождись круга и коснись его. Второй появится с другой стороны.'],
  ['heavy','Громила','Первое касание выведет его из равновесия. Дождись второго круга.'],
  ['turn','Тихий захват','Подкрадись со спины. Одно касание, и остальные ничего не услышат.'],
  ['counter','Перехват','Если тебя схватили, можно вырваться. Нажми на круг до конца отсчёта.'],
  ['toss','Переброс','Коснись круга пораньше, чтобы вернуть часть сил.'],
  ['sweep','Подсечка','Последняя попытка. После этого можно вернуться к своей смене.']
];
function log(kind,name,info={}){
  const line={t:+r.real.toFixed(3),kind,name,info};G.log.push(line);
  if(G.log.length>600)G.log.splice(0,100);
  if(kind!=='noise'&&(G.debug||!['noise','listen','wind','spotted','lost','dodge','gait'].includes(name)))console.info('[game]',line);
}
function save(){
  if((G.preview&&!G.practice)||!G.ready||blocked)return false;
  try{localStorage.setItem(G.practice?practiceSlot:slot,C.save(r));saveAt=r.real+1.86;return true;}
  catch{blocked=true;ui.show('Не удалось сохранить. Проверь место на устройстве','bad',5);return false;}
}
function read(key=slot){
  try{
    const raw=localStorage.getItem(key);if(!raw)return null;
    const valid=C.load(raw);
    if(!valid){localStorage.setItem(key+'.bad',raw);G.recovery=true;}
    return valid;
  }catch{blocked=true;return null;}
}
function stop(){
  keys.clear();G.joy=null;G.aim=null;ui?.stick(null);
}
function dirty(){G.revision++;ui?.refresh();}
function enter(id,replace=false){
  stop();G.arm=false;
  if(!replace&&G.panel!==id)G.back.push(G.panel);
  G.panel=id;dirty();save();log('screen',id);
  if(['storehouse','bag'].includes(id))G.inspect='';
}
function back(){
  stop();G.panel=G.back.pop()||'';G.arm=false;dirty();last=performance.now();
  if(!G.panel)log('screen',r.phase);
}
function resume(){
  G.back=[];back();
}
function reset(state,preview=false){
  stop();r=state;G.preview=preview;G.practice=false;G.bot=null;G.arm=false;G.panel='';G.back=[];G.invincible=false;G.outro=0;
  G.lesson=null;
  seen=r.event;saveAt=r.real+1;last=performance.now();carry=0;
  Sound.control(r.settings,!document.hidden);scene?.quality(r.settings.low?'low':'full');dirty();
}
function events(){
  if(r.event===seen)return;
  let must=false;
  for(const e of r.events)if(e.num>seen){
    seen=e.num;
    if(e.type==='fight'||e.type==='return'||['dead','won','home','loot','leave'].includes(e.type)){
      stop();G.arm=false;must=true;
    }
    if(e.type==='won')G.outro=.001;
    if(e.type==='leave')G.outro=0;
    if(['impact','beat','cue','taken','power','build','door','follow','called','arrive','heal','throw','drop','use','sleep'].includes(e.type))must=true;
    log(e.type==='noise'?'noise':'world',e.type,e);
    if(!G.bot||G.speed<=1)Sound.ev(e,r);
    ui?.react(e,r);
    if(G.lesson&&e.type==='return'){
      G.lesson.done=true;G.lesson.miss=!!e.miss;
      enter('training',true);
    }
  }
  if(must)save();
}
function act(c){
  const before=r.event,phase=r.phase;
  const ok=C.act(r,c);events();
  if(phase!==r.phase){G.back=[];G.panel='';G.arm=false;stop();if(phase==='won')G.outro=0;}
  if(ok){dirty();if(!G.bot)save();}
  else if(r.event===before&&c.type!=='tap'){
    const reason={door:'Освободи дверной проём',vault:'Нужны силы, чтобы перелезть',push:'Подпусти ближе и переведи дух',
      pack:'Рюкзак полон',use:'Сейчас это не нужно',build:'Собери нужные материалы',take:'Нет места. Освободи рюкзак',
      throw:'Выбери свободное место в пределах 15 м',make:'Нужно 2 лоскута ткани'};
    ui.show(reason[c.type]||'Подойди ближе','bad',1.71);
  }
  return ok;
}
function toggle(k){
  if(!['mute','slow','calm','vibrate','low','hard'].includes(k))return;
  r.settings[k]=!r.settings[k];Sound.control(r.settings,!document.hidden);
  if(k==='low')scene.quality(r.settings.low?'low':'full');
  dirty();save();
}
function point(x,y){
  const pin={x:clamp(x,.9,CFG.W-.9),y:clamp(y,.9,CFG.H-.9)};
  const house=C.room(pin);
  let nearest=null,d=3.1;
  for(const a of [CFG.gate,CFG.stop,...r.loot.filter(l=>l.dropped&&C.count(l.goods)),...Object.values(r.survivors).filter(n=>n.state==='wait')]){
    const len=dist(a,pin);if(len<d){nearest=a;d=len;}
  }
  if(nearest)r.pin={x:nearest.x,y:nearest.y,name:nearest.name,id:nearest.id};
  else if(house)r.pin={x:house.cx,y:house.cy,name:house.name};
  else r.pin={...pin,name:'Моя метка'};
  dirty();save();
}
function choose(id,key,el,x,y){
  const k=key||'',h=r.hero;
  if(id!=='main'&&id!=='alt'&&id!=='gait')Sound.ev({type:'ui'},r);
  log('input',id,{key:k});
  switch(id){
    case 'health':case 'bag':case 'diary':case 'settings':case 'build':case 'map':case 'storehouse':case 'learn':case 'new':case 'dev':
      if(id==='new')G.newHard=false;
      enter(id==='health'?'bag':id);break;
    case 'back':back();break;
    case 'resume':resume();break;
    case 'pause':enter('pause');break;
    case 'gait':act({type:'gait',mode:k});G.arm=false;break;
    case 'main':case 'alt':{
      const a=C.actions(r)[id==='main'?0:1];
      if(a)act({type:a.type,id:a.id});break;
    }
    case 'arm':
      if(r.task){ui.show('Закончи действие или отойди');break;}
      if(!r.bag.jar){ui.show('Нужна пустая банка');break;}
      stop();G.arm=!G.arm;break;
    case 'toggle':toggle(k);break;
    case 'approach':act({type:id,mode:k});break;
    case 'mark':if(act({type:id,id:k})){resume();ui.show('Метка на карте · '+r.pin.name);}break;
    case 'inspect':G.inspect=k;dirty();break;
    case 'supplies':G.building=k;enter('supplies');break;
    case 'supplyPin':if(act({type:'mark',id:k})){resume();ui.show('Метка на карте · '+r.pin.name);}break;
    case 'chooseHard':G.newHard=!G.newHard;dirty();break;
    case 'start':{
      const seed=(r.seed+6457+Math.floor(performance.now()))>>>0;
      const prev=G.preview,practice=G.practice;
      reset(C.create(seed,{settings:{...r.settings,hard:!!G.newHard},cycle:r.cycle+1}),prev);
      G.practice=practice;
      save();break;
    }
    case 'pin':{
      const b=el.getBoundingClientRect();point((x-b.left)/b.width*CFG.W,(1-(y-b.top)/b.height)*CFG.H);break;
    }
    case 'track':r.pin=null;dirty();save();back();break;
    case 'findbag':{
      const l=r.loot.find(a=>a.id===k);if(l){point(l.x,l.y);back();}break;
    }
    case 'save':save();break;
    case 'speed':speed(+k);break;
    case 'god':god(!G.invincible);break;
    case 'unlock':unlockAll();break;
    case 'rejoin':rejoin();break;
    case 'lesson':lesson(0,true);break;
    case 'lessonNext':lesson((G.lesson.i+1)%lessons.length);break;
    case 'lessonRetry':lesson(G.lesson.i);break;
    case 'begin':resume();break;
    case 'bot':bot(G.bot?'':k||'careful');resume();break;
    case 'peek':goto(k);break;
    case 'homePreview':goto('home');break;
    case 'trick':case 'finish':case 'push':case 'use':case 'drop':case 'take':case 'make':case 'store':case 'pack':case 'leave':case 'retry':case 'heal':case 'stay':case 'sleep':
    case 'craft':case 'close':case 'cancel':act({type:id==='craft'?'build':id,id:k||undefined});break;
    default:log('invalid',id);
  }
  draw();
}
function input(){
  const vx=+keys.has('KeyD')+keys.has('ArrowRight')-keys.has('KeyA')-keys.has('ArrowLeft');
  const vy=+keys.has('KeyW')+keys.has('ArrowUp')-keys.has('KeyS')-keys.has('ArrowDown');
  if(vx||vy)return {x:vx,y:vy};
  const j=G.joy;return j?{x:j.dx/39,y:-j.dy/39}:{};
}
const local=e=>{const b=frame.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top,w:b.width,h:b.height};};
function advanceJoy(e){
  if(G.aim?.id===e.pointerId){
    const p=local(e);G.aim.target=scene.ground(p.x,p.y);return;
  }
  const j=G.joy;if(!j||e.pointerId!==j.id)return;
  const p=local(e),dx=p.x-j.ox,dy=p.y-j.oy,l=Math.hypot(dx,dy),k=l<3?0:Math.min(1,41/l);
  j.dx=dx*k;j.dy=dy*k;
  if(l>86){j.ox=p.x-86*dx/l;j.oy=p.y-86*dy/l;}
  ui.stick(j);
}
function down(e){
  if(!G.ready||e.button>0)return;
  Sound.wake();
  if(e.target.closest('button,a')||G.panel||!['play','fight'].includes(r.phase))return;
  if(e.cancelable)e.preventDefault();
  const p=local(e);
  if(r.phase==='fight'){
    act({type:'tap',x:p.x/p.w,y:p.y/p.h,width:p.w,height:p.h});draw();return;
  }
  if(G.arm){
    if(G.aim)return;
    G.aim={id:e.pointerId,target:scene.ground(p.x,p.y)};
    try{frame.setPointerCapture(e.pointerId);}catch{}
    draw();return;
  }
  if(G.joy)return;
  if(G.bot)G.bot=null;
  G.joy={id:e.pointerId,ox:p.x,oy:p.y,dx:0,dy:0};
  try{frame.setPointerCapture(e.pointerId);}catch{}
  ui.stick(G.joy);
}
function release(e){
  if(G.aim?.id===e.pointerId){
    const target=G.aim.target;G.aim=null;
    if(e.type==='pointerup'&&G.arm&&target){
      if(dist(r.hero,target)<CFG.jarMin||e.clientY>frame.getBoundingClientRect().bottom-68)G.arm=false;
      else if(act({type:'throw',...target}))G.arm=false;
    }
    draw();return;
  }
  if(G.joy&&G.joy.id===e.pointerId){
    G.joy=null;ui.stick(null);
  }
}
function key(e){
  if(!G.ready||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;
  Sound.wake();
  const code=e.code;
  if(e.target.closest('button,a')&&code==='Enter')return;
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code))e.preventDefault();
  if(code==='Escape'||code==='KeyP'){
    if(G.panel==='training')rejoin();
    else if(G.panel)back();
    else if(r.phase==='loot')act({type:'close'});
    else if(G.arm)G.arm=false;
    else if(['fight','play'].includes(r.phase))enter('pause');
    draw();return;
  }
  if(G.panel)return;
  if(r.phase==='fight'&&(code==='Space'||code==='Enter')){
    const c=C.cue(r);if(c)act({type:'tap',x:c.x,y:c.y});draw();return;
  }
  if(r.phase!=='play')return;
  if(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowLeft','ArrowRight','ArrowDown'].includes(code)){keys.add(code);return;}
  if(['Digit1','Digit2','Digit3'].includes(code))choose('gait',['sneak','walk','run'][+code.at(-1)-1]);
  const a={Space:'main',KeyE:'main',KeyQ:'alt',KeyF:'push',KeyB:'bag',KeyM:'map',KeyR:'arm',KeyJ:'diary',Backquote:'dev'}[code];
  if(a)choose(a);
}
function attach(){
  frame.addEventListener('pointerdown',down,{passive:false});
  frame.addEventListener('pointermove',advanceJoy);
  for(const event of ['pointerup','pointercancel','lostpointercapture'])frame.addEventListener(event,release);
  frame.addEventListener('click',e=>{
    const a=e.target.closest('button[data-do]');if(!a||!G.ready||a.disabled)return;
    e.preventDefault();choose(a.dataset.do,a.dataset.id,a,e.clientX,e.clientY);
  });
  frame.addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('keydown',key);window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',()=>{
    stop();last=performance.now();carry=0;
    Sound.control(r.settings,!document.hidden);
    if(document.hidden&&G.ready){
      if(!G.panel&&['play','fight'].includes(r.phase))enter('pause');
      save();draw();
    }
  });
  window.addEventListener('pagehide',save);
  window.addEventListener('pageshow',()=>{last=performance.now();});
  const adapt=()=>{scene.resize();ui.resize();draw();};
  new ResizeObserver(adapt).observe(frame);window.addEventListener('resize',adapt);
}
function step(player){
  const p=player||(G.bot?C.botInput(r,G.bot):input());
  if(G.invincible){r.hero.immune=r.t+1;r.hero.hp=100;r.hero.energy=100;}
  C.tick(r,p);events();
  if(G.invincible&&r.phase==='play')r.hero.hp=100;
  if(r.real>saveAt&&(!G.preview||G.practice))save();
}
function tick(sec,player){
  if(G.panel)return;
  carry+=sec;
  while(carry>=CFG.DT-1e-8){
    if(G.panel){carry=0;break;}
    if(!G.bot&&!['fight','play'].includes(r.phase)){carry=0;break;}
    if(r.phase==='won'||r.phase==='dead'){carry=0;break;}
    step(player);carry-=CFG.DT;
  }
}
function draw(dt=1/60){
  if(!G.ready)return;
  scene.draw(r,dt,G);ui.draw(r);latest=performance.now();
}
function frameLoop(now){
  if(!G.ready)return;
  const elapsed=Math.max(0,(now-last)/1000);last=now;
  if(!document.hidden){
    const active=!G.panel&&(r.phase==='fight'||r.phase==='play'||G.bot&&['loot','home'].includes(r.phase));
    if(G.outro>0&&G.outro<Stage.endTime&&!G.panel){
      G.outro+=Math.min(.2,elapsed);draw(elapsed);
    }else if(active&&G.speed>0){
      const seconds=Math.min(elapsed,.5);tick(seconds*G.speed*(G.arm?CFG.aimSpeed:1));
      draw(Math.min(.14,seconds));
    }else if(now-latest>250)ui.draw(r);
    if(now>sndAt){Sound.tick(r,!active);sndAt=now+205;}
  }
  requestAnimationFrame(frameLoop);
}
function speed(value=1){G.speed=clamp(Number(value)||0,0,4);dirty();return G.speed;}
function protect(){
  if(G.preview)return;
  G.original=C.save(r);G.preview=true;
}
function bot(policy){
  if(policy)protect();
  G.bot=policy?C.bot(policy):null;dirty();return G.bot?.policy;
}
function god(on=true){if(on)protect();G.invincible=on;dirty();return on;}
function rejoin(){
  if(!G.preview)return state();
  const normal=C.load(G.original)||read()||C.create();
  try{localStorage.removeItem(practiceSlot);}catch{}
  const url=new URL(location.href);url.hash='';
  for(const name of ['seed','speed','bot'])url.searchParams.delete(name);
  if(url.href!==location.href)history.replaceState(null,'',url);
  G.original=null;G.debug=params.has('debug');if(G.speed)G.speed=1;
  reset(normal);if(['play','fight'].includes(r.phase))enter('pause');
  else save();
  draw();return state();
}
function unlockAll(on=true){
  if(!on)return rejoin();
  protect();
  const practice=!location.hash&&!params.has('seed');
  const copy=C.create(r.seed,{settings:{...r.settings}});
  reset(copy,true);G.practice=practice;
  grant();enter('pause');draw();return state();
}
function grant(){
  G.preview=true;G.debug=true;r.flags.radio=r.flags.power=r.flags.doctor=true;r.belt.key=1;
  r.unlockAll=true;r.trick='ear';
  r.survivors.marta.state='safe';r.survivors.teacher.state='safe';r.flags.teacher=true;
  for(const k of Object.keys(C.builds))r.up[k]=true;
  for(const k of Object.keys(C.item))if(!C.item[k].key)r.stored[k]=20;
  r.bag={band:2,water:2,jar:4,ration:2};dirty();
}
function lesson(i,wait=false){
  const [name,title,body]=lessons[i],settings={...r.settings};
  goto(name);
  r.settings=settings;Sound.control(settings,!document.hidden);scene.quality(settings.low?'low':'full');
  G.lesson={i,title,body,count:lessons.length};
  // Не запускаем отсчёт на заставке, даже если человек открыл ссылку и отвлёкся.
  for(let n=0;n<Math.floor((CFG.cue.intro-.044)/CFG.DT);n++)C.tick(r);
  if(wait)enter('training',true);
  last=performance.now();dirty();draw();return state();
}
function goto(name,seed=CFG.seed){
  if(name==='duel')return lesson(0,true);
  protect();
  reset(C.create(seed),true);G.debug=true;
  const h=r.hero;
  const locate=(x,y)=>{h.x=x;h.y=y;h.still=.1;r.stats.meters=10;};
  const inside=()=>{locate(42.4,26.4);r.doors.shop.open=true;r.visited.shop=true;};
  const packed=()=>{r.bag={band:1,jar:1,water:1,ration:1,coffee:1,rag:2,parts:1};h.food=42;h.water=51;h.hp=67;h.energy=55;};
  const home=()=>{
    r.belt.battery=1;packed();locate(42,7.44);C.act(r,{type:'home'});Object.assign(r.stored,{parts:4,plank:3,rag:4,water:1,ration:2});
  };
  if(['double','pair','counter','heavy','finish','turn','toss','sweep','cross'].includes(name)){
    const z=r.zombies[0];z.x=42;z.y=10.82;
    if(name==='heavy')z.kind='loader';
    if(['double','pair','cross'].includes(name))C.spawn(r,'walker',43.53,9.3,3.01);
    C.startFight(r,name==='counter',z);
    if(['sweep','toss','turn','cross'].includes(name)){
      const s=C.current(r);s.clip=name;s.touch=C.touchFor(name,s.side);
    }
  }
  if(name==='room')inside();
  if(name==='loot'){inside();C.act(r,{type:'search',id:'battery'});for(let i=0;i<150;i++)C.tick(r);}
  if(name==='home'||name==='build'||name==='storehouse'){home();if(name!=='home')enter(name);}
  if(name==='bag'){packed();enter('bag');}
  if(name==='diary'){home();enter('diary');}
  if(name==='supplies'){home();r.stored={};r.bag={};G.building='pack';enter('supplies');}
  if(['settings','pause','map','learn','dev','new'].includes(name)){G.newHard=false;enter(name);}
  if(name==='night'||name==='rain'){
    locate(29,31.9);r.weather=name;r.clock=name==='night'?22.4:19.1;r.flags.radio=true;
  }
  if(name==='station'||name==='horde'||name==='won'){
    grant();locate(42,85.4);r.clock=21.5;r.weather='night';
    if(name!=='station')C.act(r,{type:'tram'});
    if(name==='won'){r.tram.at=0;r.tram.ready=true;r.flags.won=true;r.phase='won';}
  }
  if(name==='dead'){
    packed();locate(42,13);C.lose(r,'walker');
  }
  if(name==='unlock')grant();
  if(name==='marta'){locate(15.8,50.7);r.flags.radio=true;r.belt.kit=1;r.doors.clinic.open=true;}
  seen=r.event;dirty();draw();return state();
}
function state(){
  const h=r.hero;
  return {ready:G.ready,v:r.v,seed:r.seed,preview:G.preview,phase:r.phase,panel:G.panel,paused:!!G.panel,
    unlockAll:!!r.unlockAll,approach:r.approach,pin:r.pin&&{...r.pin},lure:G.aim?C.lureTargets(r,G.aim.target):[],
    x:h.x,y:h.y,hp:h.hp,energy:h.energy,water:h.water,food:h.food,gait:h.gait,noise:h.noise,hidden:h.hidden,
    t:r.t,real:r.real,clock:r.clock,day:C.day(r),weather:r.weather,kills:r.stats.kills,stats:{...r.stats},
    cue:C.cue(r),fight:r.fight?.stage,clip:C.current(r)?.clip,goal:C.goal(r).title,target:C.goal(r).target,
    action:C.actions(r)[0]?.type,bag:{...r.bag},belt:{...r.belt},up:{...r.up},flags:{...r.flags},trick:r.trick,
    train:Stage.rail(r,G.outro).state,speed:G.speed,bot:G.bot?.policy||null,arm:G.arm,aim:C.aim(r,G.aim?.target),hear:C.hear(r),lesson:G.lesson?.i,
    audio:Sound.debug(),saved:!blocked&&!G.preview,...scene?.metrics()};
}
window.DO_VOROT={
  state,get R(){return r;},get scene(){return scene;},journal:()=>G.log.slice(),speed,bot,goto,save,
  reset:seed=>{reset(C.create(seed),true);draw();return state();},
  act:cmd=>{const ok=act(cmd);draw();return ok;},
  drive:(sec=0,p)=>{tick(clamp(+sec||0,0,3600),p);draw(.14);return state();},
  play:(n=1,policy='careful')=>Array.from({length:clamp(n,1,100)},(_,i)=>{const a=C.play(C.create(r.seed+i),policy);return {phase:a.phase,seconds:a.real,...a.stats};}),
  pause:()=>{enter('pause');draw();},resume:()=>{resume();draw();},
  unlock:unlockAll,unlockAll,rejoin,god,
  refresh:()=>{dirty();events();draw();},load:s=>{const a=C.load(s);if(!a)return false;reset(a,true);draw();return true;},
  export:()=>C.save(r),project:(x,y,z)=>scene.project(x,y,z),ground:(x,y)=>scene.ground(x,y)
};
async function boot(){
  const models=new Set(['hero','tram','garden_bed','radio','workbench','truck',...Object.keys(C.family).map(k=>'zombie_'+k)]);
  await Promise.all([document.fonts.load('900 18px Nunito','Ночная'),Assets.loadAll('assets/models/manifest.json',(i,n)=>{
    document.querySelector('.bootBar i').style.transform='scaleX('+(i/n*.88)+')';
  },models)]);
  const was=read(),demo=location.hash.slice(1).split(/[?&]/)[0];
  const practice=!demo&&!params.has('seed')&&!params.has('bot')&&read(practiceSlot);
  const seed=Number(params.get('seed'))||CFG.seed;
  scene=Scene.create($('game'));ui=Interface.create(scene,G);attach();
  reset(was||C.create(seed,{settings:{calm:matchMedia('(prefers-reduced-motion: reduce)').matches}}));
  G.ready=true;
  if(practice){reset(practice,true);G.practice=true;enter('pause');}
  else if(demo)goto(demo,seed);
  else if(params.has('seed'))reset(C.create(seed),true);
  else if(was&&['play','fight'].includes(r.phase))enter('pause');
  if(params.get('bot')){G.preview=true;bot(params.get('bot'));resume();}
  if(params.has('speed'))speed(params.get('speed'));
  if(params.has('debug'))G.debug=true;
  draw();$('boot').hidden=true;
  if(G.recovery)ui.show('Сохранение повреждено. Копия сохранена отдельно','bad',5);
  else if(blocked)ui.show('Запись недоступна на этом устройстве','bad',5);
  if(!was&&!G.preview)save();
  log('screen','ready',{version:5,seed:r.seed,preview:G.preview});last=performance.now();requestAnimationFrame(frameLoop);
  window.addEventListener('hashchange',()=>{if(location.hash)goto(location.hash.slice(1));else location.reload();});
}
boot().catch(err=>{
  G.ready=false;console.error(err.stack||err);
  $('bootName').innerHTML='Не удалось запустить сцену. Проверь поддержку WebGL 2.<br><button data-reload>Повторить</button> · <a href="classic.html">Старая игра</a>';
  $('bootName').querySelector('button').onclick=()=>location.reload();
});
})();
