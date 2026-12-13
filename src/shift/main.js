// Единственный владелец часов, ввода и записи на диск. Испытательные сцены никогда не трогают смену игрока.
(()=>{
'use strict';
const C=Shift,{CFG,clamp,dist}=C,$=id=>document.getElementById(id);
const slot='do-vorot.v6',practiceSlot=slot+'.practice',frame=$('frame'),params=new URLSearchParams(location.search);
const G={panel:'',revision:0,back:[],arm:false,joy:null,bot:null,speed:1,invincible:false,debug:false,
  ready:false,preview:false,waiting:false,practice:false,escapeDrill:false,log:[],outro:0};
let r=C.create(),scene,ui,seen=0,saveAt=0,last=0,carry=0,sndAt=0,blocked=false;
let latest=0;
const keys=new Set();
// При появлении листа под пальцем браузер может послать click уже в этот лист.
// Действие принадлежит только тому элементу, на котором действительно началось касание.
let pressed=null;
const lessons=[
  ['pair','Двое в переулке','Коснись первого круга. От второго проведи по стрелке. Заверши связку касанием.'],
  ['heavy','Громила','Коснись круга, зажми следующий до заполнения и проведи по стрелке от последнего.'],
  ['turn','Перехват','Коснись круга, затем проведи от второго по стрелке. При успехе никто не услышит.',0],
  ['solo','Подсечка','Сначала проведи вниз по стрелке, затем коснись второго круга.',1],
  ['solo','Переброс','Удерживай первый круг до заполнения. Затем проведи вверх и заверши касанием.',2],
  ['solo','Разворот','Проведи вниз, зажми второй круг и заверши взмахом в сторону.',3]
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
  if(r.fight?.holdAt!=null)C.act(r,{type:'release'});
  keys.clear();G.waiting=false;G.joy=null;G.attack=null;G.gesture=null;G.aim=null;ui?.stick(null);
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
  G.lesson=null;G.spar=null;G.escapeDrill=false;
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
    if(['impact','connect','shot','equip','mended','breakArm','beat','cue','taken','power','build','door','follow','called','arrive','heal','throw','drop','use','sleep'].includes(e.type))must=true;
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
  G.waiting=false;
  const before=r.event,phase=r.phase;
  const ok=C.act(r,c);events();
  if(phase!==r.phase){G.back=[];G.panel='';G.arm=false;stop();if(phase==='won')G.outro=0;}
  if(ok){dirty();if(!G.bot)save();}
  else if(r.event===before&&!['tap','swipe','hold','release'].includes(c.type)){
    if(r.hero.swing&&c.type==='strike')return ok;
    const reason={gait:C.outOfBreath(r)?'Передохни до '+CFG.effort.again+' сил':'Закончи действие',switchArm:'Сначала заверши действие',strike:C.weapon(r).ranged&&!r.ammo?'Нет зарядов':r.hero.energy<C.strikeCost(r,C.weapon(r))?'Нужна передышка':'Подпусти ближе',
      mend:'Нужна деталь',door:'Освободи дверной проём',vault:'Нужны силы, чтобы перелезть',push:'Подпусти ближе и переведи дух',
      pack:'Рюкзак полон',use:'Сейчас это не нужно',build:'Собери нужные материалы',take:'Нет места. Освободи рюкзак',
      make:'Нужно 2 лоскута ткани'};
    if(c.type==='throw')reason.throw=Interface.throwHint[C.aimReason(r,c)];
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
  for(const a of [CFG.gate,CFG.stop,...r.loot.filter(l=>l.dropped&&C.contents(l)),...Object.values(r.survivors).filter(n=>n.state==='wait')]){
    const len=dist(a,pin);if(len<d){nearest=a;d=len;}
  }
  if(nearest)r.pin={x:nearest.x,y:nearest.y,name:nearest.name,id:nearest.id};
  else if(house)r.pin={x:house.cx,y:house.cy,name:house.name};
  else r.pin={...pin,name:'Моя метка'};
  dirty();save();
}
function choose(id,key,el,x,y){
  const k=key||'',h=r.hero;
  if(!['main','alt','gait','strike'].includes(id))Sound.ev({type:'ui'},r);
  log('input',id,{key:k});
  if(id!=='main'&&id!=='alt')G.waiting=false;
  switch(id){
    case 'quickUse':act({type:'use',id:k});break;
    case 'hand':{
      if(r.arms[1]&&!r.hero.swing&&!r.task){G.arm=false;act({type:'switchArm'});}
      else if(!r.arms[1])enter('arms');
      else ui.show('Дождись конца движения');
      break;
    }
    case 'fightAgain':{
      const weapon=G.spar?.id||'bat';
      goto('streetfight');sparKit(weapon);break;
    }
    case 'sparKit':sparKit(k);break;
    case 'meetMarta':goto('medic');break;
    case 'escapeDrill':goto('stealth');break;
    case 'escort':
      if(G.panel==='medic'){resume();act({type:'talk',id:'marta'});}
      break;
    case 'arms':case 'health':case 'bag':case 'diary':case 'settings':case 'build':case 'map':case 'storehouse':case 'learn':case 'new':case 'dev':
      if(id==='new')G.newHard=false;
      enter(id==='health'?'bag':id);break;
    case 'back':back();break;
    case 'resume':resume();break;
    case 'pause':enter('pause');break;
    case 'gait':act({type:'gait',mode:k});G.arm=false;break;
    case 'main':case 'alt':{
      const a=Interface.actions(r,G)[id==='main'?0:1];
      if(a?.type==='wait'){
        G.waiting=!G.waiting;Sound.ev({type:'ui'},r);dirty();
      }else if(a)act({type:a.type,id:a.id});
      break;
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
    case 'aidDrill':goto('ambulance',r.drill==='ambulance'?r.seed:CFG.seed);break;
    case 'lesson':lesson(0,true);break;
    case 'lessonNext':lesson((G.lesson.i+1)%lessons.length);break;
    case 'lessonRetry':lesson(G.lesson.i);break;
    case 'begin':resume();break;
    case 'bot':bot(G.bot?'':k||'careful');resume();break;
    case 'peek':goto(k);break;
    case 'homePreview':goto('home');break;
    case 'takeGo':{
      // Возвращаем время только после явного выбора и фактического опустошения места.
      const source=r.phase==='loot'&&r.loot.find(l=>l.id===r.browse);
      if(source&&act({type:'take'})&&!C.contents(source))act({type:'close'});
      break;
    }
    case 'strike':case 'shelve':case 'mend':case 'takeArm':case 'switchArm':
    case 'trick':case 'finish':case 'push':case 'use':case 'drop':case 'take':case 'make':case 'store':case 'pack':case 'leave':case 'retry':case 'heal':case 'stay':case 'sleep':
    case 'craft':case 'close':case 'cancel':act({type:id==='craft'?'build':id,id:k||undefined});break;
    default:log('invalid',id);
  }
  draw();
}
function input(){
  const vx=+keys.has('KeyD')+keys.has('ArrowRight')-keys.has('KeyA')-keys.has('ArrowLeft');
  const vy=+keys.has('KeyW')+keys.has('ArrowUp')-keys.has('KeyS')-keys.has('ArrowDown');
  const attack=G.attack!=null||keys.has('KeyX');
  if(vx||vy)return {...scene.walkVector(vx,vy),attack};
  const j=G.joy;return j?{...scene.walkVector(j.dx/39,-j.dy/39),attack}:{attack};
}
const local=e=>{const b=frame.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top,w:b.width,h:b.height};};
function capture(e){try{frame.setPointerCapture(e.pointerId);}catch{}}
function gesture(e){
  const u=G.gesture;if(!u||u.id!==e.pointerId)return false;
  const c=C.cue(r);
  if(!c||u.i!==c.i){G.gesture=null;return true;}
  const p=local(e),end=e.type!=='pointermove',cancel=end&&e.type!=='pointerup';
  if(u.type==='hold'){
    if(end||Math.hypot(p.x-c.x*p.w,p.y-c.y*p.h)>clamp(.17*p.w,57,79)){
      G.gesture=null;C.act(r,{type:'release'});draw();
    }
  }else if(!cancel){
    const x=p.x/p.w,y=p.y/p.h,dx=(x-u.x)*p.w,dy=(y-u.y)*p.h;
    const vx=(c.toX-c.x)*p.w,vy=(c.toY-c.y)*p.h;
    if(end||(dx*vx+dy*vy)>=CFG.cue.swipe*Math.hypot(vx,vy)){
      G.gesture=null;act({...u,toX:x,toY:y});draw();
    }
  }
  if(end)G.gesture=null;
  return true;
}
function advanceJoy(e){
  if(gesture(e))return;
  if(G.aim?.id===e.pointerId){
    const p=local(e);G.aim.target=ui.throwTarget(p);return;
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
  const button=e.target.closest('button[data-do]');
  pressed=button?{button,action:button.dataset.do,key:button.dataset.id}:null;
  if(G.panel||!['play','fight'].includes(r.phase))return;
  const el=e.target.closest('button,a'),strike=el?.dataset.do==='strike';
  if(el&&!strike)return;
  G.waiting=false;
  if(e.cancelable)e.preventDefault();
  const p=local(e);
  if(r.phase==='fight'){
    const c=C.cue(r);if(!c||G.gesture)return;
    const u={id:e.pointerId,i:c.i,type:c.gesture,x:p.x/p.w,y:p.y/p.h,width:p.w,height:p.h};
    if(u.type==='tap')act(u);
    else if(u.type==='swipe'||act(u)){G.gesture=u;capture(e);}
    draw();return;
  }
  if(strike){
    if(G.attack!=null)return;
    G.bot=null;G.attack=e.pointerId;G.arm=false;
    if(!G.joy)G.joy={id:e.pointerId,ox:p.x,oy:p.y,dx:0,dy:0,combat:true};
    capture(e);log('input','strike');
    act({type:'strike'});draw();return;
  }
  if(G.arm){
    if(G.aim)return;
    G.aim={id:e.pointerId,target:ui.throwTarget(p)};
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
  if(gesture(e))return;
  if(e.pointerId===G.attack)G.attack=null;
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
    if(['training','spar','sparResult','medic','hush','aidIntro'].includes(G.panel))rejoin();
    else if(G.panel)back();
    else if(r.phase==='loot')act({type:'close'});
    else if(G.arm)G.arm=false;
    else if(['fight','play'].includes(r.phase))enter('pause');
    draw();return;
  }
  if(G.panel)return;
  if(r.phase==='fight'){
    const c=C.cue(r);if(!c)return;
    if(c.gesture==='swipe'){
      const key=c.direction==='up'?'ArrowUp':c.direction==='down'?'ArrowDown':c.toX>c.x?'ArrowRight':'ArrowLeft';
      if(code===key)act({type:'swipe',x:c.x,y:c.y,toX:c.toX,toY:c.toY});
    }else if(code==='Space'||code==='Enter')act({type:c.gesture,x:c.x,y:c.y});
    draw();return;
  }
  if(r.phase!=='play')return;
  if(code==='KeyX'){keys.add(code);choose('strike');return;}
  if(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowLeft','ArrowRight','ArrowDown'].includes(code)){keys.add(code);return;}
  if(['Digit1','Digit2','Digit3'].includes(code))choose('gait',['sneak','walk','run'][+code.at(-1)-1]);
  const a={Space:'main',KeyT:'hand',KeyE:'main',KeyQ:'alt',KeyF:'push',KeyB:'bag',KeyM:'map',KeyR:'arm',KeyJ:'diary',Backquote:'dev'}[code];
  if(a)choose(a);
}
function attach(){
  frame.addEventListener('pointerdown',down,{passive:false});
  frame.addEventListener('pointermove',advanceJoy);
  for(const event of ['pointerup','pointercancel','lostpointercapture'])frame.addEventListener(event,release);
  frame.addEventListener('click',e=>{
    const a=e.target.closest('button[data-do]');if(!a||!G.ready||a.disabled)return;
    if(e.detail>0&&(a.dataset.do==='strike'||a!==pressed?.button||a.dataset.do!==pressed.action||a.dataset.id!==pressed.key))return;
    pressed=null;
    e.preventDefault();choose(a.dataset.do,a.dataset.id,a,e.clientX,e.clientY);
  });
  frame.addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('keydown',key);window.addEventListener('keyup',e=>{
    keys.delete(e.code);
    if(['Space','Enter'].includes(e.code)&&r.fight?.holdAt!=null)C.act(r,{type:'release'});
  });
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
  if(r.drill==='ambulance'&&['home','dead'].includes(r.phase))G.bot=null;
  if(G.waiting&&!C.canWait(r))G.waiting=false;
  if(G.spar){
    if(r.stats.kills>=G.spar.count&&G.spar.wonAt===null)G.spar.wonAt=r.real;
    if(r.phase==='dead'||(r.phase==='play'&&G.spar.wonAt!==null&&r.real-G.spar.wonAt>.93)){
      enter('sparResult',true);
    }
  }
  if(G.invincible&&r.phase==='play')r.hero.hp=100;
  if(r.real>saveAt&&(!G.preview||G.practice))save();
}
function tick(sec,player,interactive=false){
  if(G.panel)return;
  carry+=sec;
  while(true){
    // Идут обычные шаги мира. Если к нам повернул ходок, остаток времени
    // этого же кадра снова идёт в обычном темпе. drive() всегда в игровых секундах.
    const delta=interactive&&G.waiting?CFG.DT/CFG.signal.pass:CFG.DT;
    if(carry<delta-1e-8)break;
    if(G.panel){carry=0;break;}
    if(!G.bot&&!['fight','play'].includes(r.phase)){carry=0;break;}
    if(r.phase==='won'||r.phase==='dead'){carry=0;break;}
    step(player);carry-=delta;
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
    if(G.panel==='medic'){
      // Знакомство можно рассмотреть сколько угодно. Двигается только портрет.
      if(!r.settings.calm&&now-latest>=30)draw(Math.min(.1,(now-latest)/1000));
    }else if(G.outro>0&&G.outro<Stage.endTime&&!G.panel){
      G.outro+=Math.min(.2,elapsed);draw(elapsed);
    }else if(active&&G.speed>0){
      const seconds=Math.min(elapsed,.5);tick(seconds*G.speed*(G.arm?CFG.aimSpeed:1),undefined,true);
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
  r.bag={band:2,water:2,jar:4,ration:2};r.ammo=10;
  r.arms=[C.newArm(r,'bat'),C.newArm(r,'pan')];
  r.rack=['axe','flare'].map(id=>C.newArm(r,id));dirty();
}
function lesson(i,wait=false){
  const [name,title,body,routine]=lessons[i],settings={...r.settings};
  goto(name,CFG.seed,routine);
  r.settings=settings;Sound.control(settings,!document.hidden);scene.quality(settings.low?'low':'full');
  G.lesson={i,title,body,count:lessons.length};
  // Не запускаем отсчёт на заставке, даже если человек открыл ссылку и отвлёкся.
  for(let n=0;n<Math.floor((CFG.cue.intro-.044)/CFG.DT);n++)C.tick(r);
  if(wait)enter('training',true);
  last=performance.now();dirty();draw();return state();
}
function sparKit(id){
  if(G.panel!=='spar'||!G.spar||!['bat','axe','pan','flare'].includes(id))return;
  G.spar.id=id;
  r.arms=[C.newArm(r,id),C.newArm(r,id==='pan'?'bat':'pan')];
  dirty();
}
function goto(name,seed=CFG.seed,routine=0){
  if(name==='combos')return lesson(2,true);
  if(name==='duel')return lesson(0,true);
  const settings={...r.settings};
  protect();
  reset(name==='ambulance'?C.ambulance(seed):C.create(seed),true);G.debug=true;
  if(name==='streetfight'||name==='medic'||name==='stealth'||name==='ambulance'){
    Object.assign(r.settings,settings);
    Sound.control(r.settings,!document.hidden);scene?.quality(r.settings.low?'low':'full');
  }
  const h=r.hero;
  const locate=(x,y)=>{h.x=x;h.y=y;h.still=.1;r.stats.meters=10;};
  const inside=()=>{locate(42.4,26.4);r.doors.shop.open=true;r.visited.shop=true;};
  const packed=()=>{r.bag={band:1,jar:1,water:1,ration:1,coffee:1,rag:2,parts:1};h.food=42;h.water=51;h.hp=67;h.energy=55;};
  const home=()=>{
    r.belt.battery=1;packed();locate(42,7.44);C.act(r,{type:'home'});Object.assign(r.stored,{parts:4,plank:3,rag:4,water:1,ration:2});
  };
  if(['double','pair','counter','heavy','finish','turn','solo','toss','sweep','cross'].includes(name)){
    r.stats.finishers=routine;
    r.zombies=[];
    const quiet=['turn','finish'].includes(name);
    const z=C.spawn(r,name==='heavy'?'loader':'walker',42,10.82,quiet?Math.PI/2:-Math.PI/2);
    z.openUntil=r.t+2;
    if(['double','pair'].includes(name))C.spawn(r,'walker',43.53,9.3,3.01);
    if(C.startFight(r,name==='counter',z)&&['sweep','toss','cross'].includes(name)){
      const s=r.fight.shots.at(-1);s.clip=name;s.touch=C.touchFor(name,s.side);
    }
  }
  if(['streetfight','pan','axe','bat','flare','bare'].includes(name)){
    const demo=name==='streetfight';
    const id=demo?'bat':name;
    r.zombies=[];locate(42,13.4);h.gait='walk';h.a=Math.PI/2;
    r.ammo=5;
    r.arms=[C.newArm(r,id),C.newArm(r,id==='pan'?'bat':'pan')];
    const spread=id==='flare'?4.3:0;
    for(const [x,y] of [[-.45,1.34],[.54,1.43],[-1.54,2.77],[1.62,3.07],[-.42,3.76],[.45,5.08]]){
      const z=C.spawn(r,'walker',h.x+x,h.y+y+spread,-Math.PI/2);
      C.wake(r,z,h);
    }
    if(demo){
      G.spar={count:r.zombies.length,wonAt:null,id};enter('spar',true);
    }
  }
  if(name==='stealth'){
    // Фил только что завернул за кассу. Последняя замеченная точка по ту сторону
    // киоска, дальше ходоки ищут по обычным правилам. Можно доиграть до вагона.
    const stop=C.sites.siding;
    locate(stop.x,stop.y);h.gait='walk';h.noise=3.75;r.street.heat=76;r.street.last=0;
    r.flags.radio=r.flags.doctor=r.flags.power=true;r.belt.key=1;
    r.survivors.marta.state='safe';r.trick='ear';r.bag.jar=0;
    r.zombies=[];
    for(const [x,y] of [[36.4,86.51],[37.32,87.6],[38.8,87.9]]){
      const z=C.spawn(r,'walker',x,y,-.4);C.wake(r,z,{x:39.2,y:86.2});
    }
    for(const [x,y] of [[34,81],[46,85],[47,78],[42.6,76.8],[36,78.1]])C.spawn(r,'walker',x,y,-1.45);
    C.act(r,{type:'mark',id:stop.id});
    for(let i=0;i<23;i++)C.tick(r);
    G.escapeDrill=true;enter('hush',true);
  }
  if(name==='hungry'){packed();h.food=13;h.water=21;}
  if(name==='arms'){
    home();r.arms[0].left=12;r.arms[1]=C.newArm(r,'pan');
    r.rack=['axe','flare'].map(id=>C.newArm(r,id));r.ammo=5;enter('arms');
  }
  if(name==='room')inside();
  if(['district','bridge','quay','boardwalk','towpath'].includes(name)){
    const o=C.map.bridges[name==='towpath'?3:name==='quay'?2:name==='boardwalk'?0:1];
    locate(o.x,o.y-2.85);r.flags.radio=true;r.belt.kit=1;r.clock=name==='quay'?21.72:17.2;
    r.weather=name==='quay'?'night':'dusk';
    if(name==='district')enter('map');
  }
  if(name==='loot'){inside();C.act(r,{type:'search',id:'battery'});for(let i=0;i<150;i++)C.tick(r);}
  if(name==='home'||name==='build'||name==='storehouse'){home();if(name!=='home')enter(name);}
  if(name==='bag'){packed();enter('bag');}
  if(name==='diary'){home();enter('diary');}
  if(name==='supplies'){home();r.stored={};r.bag={};G.building='pack';enter('supplies');}
  if(['settings','pause','map','learn','dev','new'].includes(name)){G.newHard=false;enter(name);}
  if(name==='ambulance')enter('aidIntro',true);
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
  if(name==='marta'||name==='medic'){
    locate(C.fixtures.clinic.x+.99,C.fixtures.clinic.y-1.45);r.flags.radio=true;r.belt.kit=1;r.doors.clinic.open=true;
    if(name==='medic'){G.meetAt=performance.now();enter('medic',true);}
  }
  seen=r.event;dirty();draw();return state();
}
function state(){
  const h=r.hero,{first,...pressure}=C.pressure(r);
  return {ready:G.ready,v:r.v,seed:r.seed,preview:G.preview,phase:r.phase,panel:G.panel,paused:!!G.panel,
    unlockAll:!!r.unlockAll,approach:r.approach,pin:r.pin&&{...r.pin},lure:G.aim?C.lureTargets(r,G.aim.target):[],
    x:h.x,y:h.y,hp:h.hp,energy:h.energy,water:h.water,food:h.food,gait:h.gait,noise:h.noise,hidden:h.hidden,
    street:{...r.street,alarm:r.street.alarm&&{...r.street.alarm}},quiet:C.quiet(r),tired:C.outOfBreath(r),waiting:G.waiting,
    drill:r.drill||'',pressure:{...pressure,pinned:C.pinned(r),first:first?.id||null,ground:C.floorTarget(r)?.id||null},
    t:r.t,real:r.real,clock:r.clock,day:C.day(r),weather:r.weather,kills:r.stats.kills,stats:{...r.stats},
    district:C.district(h),weapon:C.weapon(r).id,arms:r.arms.map(a=>a&&{...a}),rack:r.rack.map(a=>({...a})),ammo:r.ammo,
    swing:h.swing?{...h.swing}:null,finisher:C.opportunity(r).why,shots:r.fight?.shots.map(q=>q.gesture),
    cue:C.cue(r),fight:r.fight?.stage,routine:r.fight?.routine,series:r.fight?.title,clip:C.current(r)?.clip,goal:C.goal(r).title,target:C.goal(r).target,
    action:Interface.actions(r,G)[0]?.type,bag:{...r.bag},belt:{...r.belt},up:{...r.up},flags:{...r.flags},trick:r.trick,
    train:Stage.rail(r,G.outro).state,call:r.tram?.via||null,speed:G.speed,bot:G.bot?.policy||null,arm:G.arm,aim:C.aim(r,G.aim?.target),hear:C.hear(r),lesson:G.lesson?.i,spar:G.spar&&{...G.spar},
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
  await Promise.all([document.fonts.load('700 18px Roboto','Ночная 0123'),Assets.loadAll('assets/models/manifest.json',(i,n)=>{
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
  log('screen','ready',{version:CFG.V,seed:r.seed,preview:G.preview});last=performance.now();requestAnimationFrame(frameLoop);
  window.addEventListener('hashchange',()=>{if(location.hash)goto(location.hash.slice(1));else location.reload();});
}
boot().catch(err=>{
  G.ready=false;console.error(err.stack||err);
  $('bootName').innerHTML='Не удалось запустить сцену. Проверь поддержку WebGL 2.<br><button data-reload>Повторить</button> · <a href="classic.html">Старая игра</a>';
  $('bootName').querySelector('button').onclick=()=>location.reload();
});
})();
