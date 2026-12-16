// «До ворот. Двор-барабан» — запуск, цикл, палец, запись и отладочный хук.
// Мир идёт фиксированным шагом ядра 1/60 с по абсолютному времени кадра; картинка и звук читают события ядра.
(()=>{
'use strict';
const D=Drum,{CFG,clamp,nests}=D,KEY='do-vorot.drum.v1',VERSION='0.9.0';
const $=s=>document.querySelector(s);
const args=Object.fromEntries(location.hash.slice(1).split(/[&,]/).filter(Boolean).map(s=>{const [k,v]=s.split('=');return [k,v===undefined?true:decodeURIComponent(v)];}));
// Сцена по ссылке — проба: настоящую ночь она не читает и не перезаписывает. Перезагрузка вернёт свою ночь.
const TRIAL=['wave','pause','peak','won','lost','horn','bot','seed','night'].some(k=>args[k]!==undefined);
const store={
  get(){try{return JSON.parse(localStorage.getItem(KEY)||'null');}catch{return null;}},
  set(v){if(TRIAL)return true;try{localStorage.setItem(KEY,JSON.stringify(v));return true;}catch{return false;}},
  clear(){if(TRIAL)return;try{localStorage.removeItem(KEY);}catch{}}
};
if(args.fresh)store.clear();
const saved=TRIAL&&args.fresh?null:store.get(),okay=saved&&saved.v===1;
const meta=Object.assign({nights:0,wins:0,losses:0,best:0,sound:true,calm:false,seen:{}},okay&&saved.meta||{});
if(!meta.seen||typeof meta.seen!=='object')meta.seen={};
if(args.calm)meta.calm=true;
if(args.mute)meta.sound=false;
const log=o=>console.log('[game] '+JSON.stringify(o));
let adviser=null;
let r=null,scene=null,ui=null,held=false,speed=+args.speed||1,bot=null,botWait=0,acc=0,hitstop=0,time=0,seen=0,last=0,saveAt=0,stepN=0,rustle=0,tramShake=0;
const input={x:0,y:0};
// Зерно ночи: первая всегда одна и та же, дальше — своя для каждого номера.
const nightSeed=n=>n<=1?CFG.seed:DrumNight.mix(CFG.seed,n)%100000;
function keep(){
  saveAt=time+1.5;
  return store.set({v:1,meta,run:r?JSON.parse(D.save(r)):null});
}
function install(state){
  r=state;seen=r.event;acc=0;hitstop=0;input.x=input.y=0;stepN=Math.floor(r.hero.step/Math.PI);
  scene?.fx?.reset();scene?.cast?.reset();ui?.reset();
}
function night(o={}){
  const same=o.same&&r,n=same?r.night:o.night||meta.nights+1,seed=o.seed??(same?r.seed:nightSeed(n));
  if(!same)meta.nights=Math.max(meta.nights,n);
  install(D.create(seed,{tutorial:o.tutorial??(same?r.tutorial:n===1),night:n}));
  log({ev:'night',night:n,seed,tutorial:r.tutorial});
  keep();
}
function act(c){
  const ok=D.act(r,c);
  if(ok){
    if(c.type==='start'){hitstop=0;acc=0;}
    keep();
  }
  return ok;
}
// ---------- события ядра: звук, толчок камеры, остановка кадра, журнал ----------
const journal=new Set(['wave','rest','found','load','merge','swap','unload','take','knock','breach','won','horn']);
function handle(list){
  const calm=scene.reduced();
  for(const e of list){
    if(meta.sound)DrumAudio.event(e,r);
    if(e.type==='fire'){
      const n=nests[e.nest],k=e.amps.length;
      if(!calm){hitstop=Math.max(hitstop,.038+.014*k);scene.kick(-n.dx,-n.dy,.1+.05*k);scene.shake(.03+.02*k);}
    }else if(e.type==='blaze'){scene.shake(.07);}
    else if(e.type==='bash'&&e.heavy){scene.shake(.16);}
    else if(e.type==='knock'){scene.shake(.22);hitstop=Math.max(hitstop,calm?0:.07);navigator.vibrate?.(40);}
    else if(e.type==='breach'){scene.shake(.6);navigator.vibrate?.([60,40,120]);}
    else if(e.type==='merge'&&!e.pause){hitstop=Math.max(hitstop,calm?0:.05);}
    else if(e.type==='won'){meta.wins++;meta.best=6;}
    if(e.type==='breach'){meta.losses++;meta.best=Math.max(meta.best,r.wave);}
    if(e.type==='rest'){meta.best=Math.max(meta.best,e.wave+1);}
    if(journal.has(e.type)){
      const o={ev:e.type,t:+e.t.toFixed(2),wave:r.wave+1};
      for(const k of ['nest','id','lv','street','site','lost','old'])if(e[k]!==undefined&&e[k]!=='')o[k]=e[k];
      if(e.type==='rest'||e.type==='won'||e.type==='breach')Object.assign(o,{fence:r.fence.map(Math.round),nests:r.nests.map(n=>n?n.id+n.lv:'-').join(' '),kills:r.stats.kills});
      log(o);
    }
    if(e.type==='rest'||e.type==='won'||e.type==='breach'||e.type==='wave')keep();
  }
}
// ---------- один палец ----------
const game=$('#game'),joy=$('#joy'),knob=joy.firstElementChild,R=44;
let stick=null;
function release(){stick=null;input.x=input.y=0;joy.hidden=true;}
game.addEventListener('pointerdown',e=>{
  DrumAudio.wake();
  if(!r||r.phase!=='wave'||held||stick)return;
  const f=game.getBoundingClientRect();
  stick={id:e.pointerId,x:e.clientX,y:e.clientY,fx:f.left,fy:f.top};
  try{game.setPointerCapture(e.pointerId);}catch{}
  joy.hidden=false;joy.style.transform='translate3d('+(stick.x-f.left)+'px,'+(stick.y-f.top)+'px,0)';knob.style.transform='';
  e.preventDefault();
});
game.addEventListener('pointermove',e=>{
  if(!stick||e.pointerId!==stick.id)return;
  let dx=e.clientX-stick.x,dy=e.clientY-stick.y,l=Math.hypot(dx,dy);
  if(l>R*1.5){
    // палец ушёл далеко: центр джойстика едет за ним
    const k=1-R*1.5/l;stick.x+=dx*k;stick.y+=dy*k;dx=e.clientX-stick.x;dy=e.clientY-stick.y;l=Math.hypot(dx,dy);
    joy.style.transform='translate3d('+(stick.x-stick.fx)+'px,'+(stick.y-stick.fy)+'px,0)';
  }
  const m=l<7?0:Math.min(1,(l-4)/(R-10));
  input.x=l?dx/l*m:0;input.y=l?-dy/l*m:0;
  const q=Math.min(l,R);knob.style.transform=l?'translate3d('+(dx/l*q)+'px,'+(dy/l*q)+'px,0)':'';
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])game.addEventListener(type,e=>{if(stick&&e.pointerId===stick.id)release();});
// клавиатура для проверки на компьютере
const keys=new Set();
function keyboard(){
  const x=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0),y=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
  if(stick)return;
  const l=Math.hypot(x,y)||1;input.x=x/l;input.y=y/l;
}
addEventListener('keydown',e=>{
  if(e.repeat)return;
  DrumAudio.wake();keys.add(e.code);keyboard();
  if(e.code==='Space'&&r&&r.phase==='pause'&&!ui.isOpen()){e.preventDefault();if(!r.offer||r.picked)act({type:'start'});}
  if(e.code==='Escape'||e.code==='KeyP'){if(ui.isOpen()==='menu')ui.close();else if(!ui.isOpen())ui.menu();}
});
addEventListener('keyup',e=>{keys.delete(e.code);keyboard();});
addEventListener('blur',()=>{keys.clear();keyboard();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){release();if(r)keep();}else last=performance.now();});
addEventListener('pagehide',()=>{if(r)keep();});
// долгое нажатие и правая кнопка не открывают меню браузера поверх игры
$('#frame').addEventListener('contextmenu',e=>e.preventDefault());
// ---------- кадр ----------
const fps={n:0,t:0,worst:0,list:[]};
let slowN=0,slowHits=0,lowQ=false;
function frame(now){
  requestAnimationFrame(frame);
  const real=Math.min(.25,Math.max(0,(now-last)/1000)),dt=Math.min(.05,real);last=now;
  time+=dt;
  fps.list.push(real*1000);if(fps.list.length>600)fps.list.shift();
  if(r.phase!=='wave'&&stick)release();
  // слабый телефон: кадр пять секунд подряд длиннее 21 мс — картинка дальше рисуется в меньшем разрешении
  if(!lowQ&&r.phase==='wave'&&!held&&++slowN>=150){
    let sum=0;for(let i=fps.list.length-150;i<fps.list.length;i++)sum+=fps.list[Math.max(0,i)];
    slowN=0;slowHits=sum/150>21?slowHits+1:0;
    if(slowHits>=2){lowQ=true;scene.quality(true);log({ev:'quality',low:true,avg:+(sum/150).toFixed(1)});}
  }
  if(r.phase==='pause')scene.cast.warm(r.wave,1);      // запас фигур под следующую волну: по одной за кадр
  if(bot&&r.phase==='pause'&&!held){
    // бот в паузе ждёт полторы секунды, чтобы экран можно было рассмотреть
    botWait+=dt;if(botWait>1.5/speed){botWait=0;DrumBots.pause(bot,r);keep();}
  }
  if(!held&&r.phase==='wave'){
    if(hitstop>0)hitstop-=dt;
    else{
      acc+=dt*speed;
      let n=0;const max=6*Math.max(1,Math.ceil(speed));
      while(acc>=CFG.DT&&n<max){
        const before=r.event;
        D.tick(r,bot?DrumBots.input(bot,r):input);acc-=CFG.DT;n++;
        if(r.phase!=='wave')break;
        // выстрел останавливает мир на несколько кадров: остаток времени не копится
        if(r.event!==before&&speed===1&&r.events.slice(before-r.event).some(e=>e.type==='fire'||e.type==='knock')){acc=0;break;}
      }
      if(n>=max)acc=0;
    }
  }
  const fresh=[];
  for(const e of r.events)if(e.num>seen)fresh.push(e);
  if(fresh.length){seen=fresh.at(-1).num;handle(fresh);}
  // шаги, шорох обыска, гул вагона
  const h=r.hero;
  if(r.phase==='wave'&&!held){
    const k=Math.floor(h.step/Math.PI);
    if(k!==stepN){stepN=k;if(meta.sound&&Math.hypot(h.vx,h.vy)>1)DrumAudio.step(!!h.carry);}
    if(h.task&&h.task.kind==='search'){rustle-=dt;if(rustle<=0){rustle=.11;if(meta.sound)DrumAudio.ui.search();}}
    if(r.tram){tramShake-=dt;if(tramShake<=0){tramShake=.1;scene.shake(.22);}}
    if(meta.sound)DrumAudio.crowd(r,dt);
    if(time>saveAt)keep();
  }
  const alpha=r.phase==='wave'&&!held&&hitstop<=0?clamp(acc/CFG.DT):1;
  scene.frame(r,held?0:dt,alpha,fresh);
  ui.frame(r,dt,fresh,time);
}
// ---------- сцены по хешу и отладочный хук ----------
// Быстрый прогон без картинки: ботом до нужного места ночи.
function drive(sec,policy){
  const b=policy?DrumBots.create(policy):bot,end=r.t+sec;
  let guard=sec*60+2000;
  while(guard-->0&&r.phase!=='won'&&r.phase!=='lost'){
    if(r.phase==='pause'){if(!b)break;DrumBots.pause(b,r);continue;}
    if(r.t>=end)break;
    D.tick(r,b?DrumBots.input(b,r):input);
  }
  seen=r.event;scene?.fx?.reset();
  return summary();
}
function goto(name,arg){
  const policy=args.build||'ricochet',b=DrumBots.create(policy);
  let guard=60*60*14;
  const run=stop=>{while(guard-->0&&r.phase!=='won'&&r.phase!=='lost'&&!stop()){if(r.phase==='pause')DrumBots.pause(b,r);else D.tick(r,DrumBots.input(b,r));}};
  if(name==='wave'||name==='pause'){
    const w=clamp((+arg||1)-1,0,5);
    run(()=>r.phase==='pause'&&r.wave>=w);
    if(name==='wave'&&r.phase==='pause'){if(r.offer&&!r.picked)DrumBots.pause(b,r);else D.act(r,{type:'start'});}
  }else if(name==='peak'){
    run(()=>r.phase==='wave'&&r.wave===5&&r.wt>=(+arg||72));
  }else if(name==='won'){
    run(()=>false);
  }else if(name==='lost'){
    const idle=DrumBots.create('idle');
    while(guard-->0&&r.phase!=='lost'&&r.phase!=='won'){if(r.phase==='pause')DrumBots.pause(idle,r);else D.tick(r,DrumBots.input(idle,r));}
  }else if(name==='horn'){
    run(()=>r.phase==='wave'&&r.wave===5&&r.wt>=D.waves[5].dur-(+arg||2));
  }
  install(r);keep();
  scene?.cast.warm(r.wave);       // прыжок минует паузы: запас фигур под свою волну создаётся сразу
  return summary();
}
function summary(){
  return {v:VERSION,phase:r.phase,wave:r.wave+1,t:+r.t.toFixed(2),wt:+r.wt.toFixed(2),seed:r.seed,night:r.night,tutorial:r.tutorial,fence:r.fence.map(v=>Math.round(v)),
    nests:r.nests.map(n=>n?n.id+n.lv:'-'),beam:r.beam.i,charge:r.beam.charge.map(c=>c.id),hero:{x:+r.hero.x.toFixed(2),y:+r.hero.y.toFixed(2),carry:r.hero.carry?r.hero.carry.id+r.hero.carry.lv:'',inside:r.hero.inside,
    task:r.hero.task?r.hero.task.kind:'',down:r.t<r.hero.stun},zombies:r.zombies.filter(z=>z.down<0).length,spawns:r.spawns.length,ground:r.ground.length,sites:r.sites.map(s=>s?s.id:''),
    offer:r.offer&&!r.picked?r.offer.map(o=>o.id):null,crate:r.crate?r.crate.id:'',stats:r.stats,sheet:ui?ui.isOpen():'',hint:ui?ui.hintNow():'',held,bot:bot?bot.policy:'',sound:DrumAudio.state()};
}
const api={
  get scene(){return scene;},meta,keep,act,night,state:()=>r,trial:TRIAL,
  hold(on){held=!!on;if(!held)last=performance.now();release();},
  set(key,value){meta[key]=value;if(key==='sound')DrumAudio.mute(!value);if(key==='calm')$('#frame').classList.toggle('calm',!!value);keep();}
};
globalThis.DRUM={
  version:VERSION,trial:TRIAL,state:summary,raw:()=>r,meta,act,night,goto,drive,keep,
  speed(k){speed=Math.max(.1,+k||1);return speed;},
  bot(policy){bot=policy?DrumBots.create(policy):null;botWait=0;return policy||'';},
  input(x,y){input.x=+x||0;input.y=+y||0;},
  // советчик для приёмки касаниями: куда бот повёл бы Фила и что выбрал бы в паузе; сам ничего не делает
  advise(policy,reset){if(reset||!adviser||adviser.policy!==policy)adviser=DrumBots.create(policy);return DrumBots.input(adviser,r);},
  plan(policy){return DrumBots.steps(policy,r);},
  hold:on=>api.hold(on),
  clear(){store.clear();},
  // замер кадра: средний, 95-й и худший интервал за последние кадры, мс
  fps(){
    const a=[...fps.list].sort((p,q)=>p-q),n=a.length||1;
    return {frames:n,avg:+(a.reduce((s,v)=>s+v,0)/n).toFixed(2),p50:+a[Math.floor(n*.5)].toFixed(2),p95:+a[Math.floor(n*.95)].toFixed(2),p99:+a[Math.floor(n*.99)].toFixed(2),worst:+a.at(-1).toFixed(2),
      calls:scene.info().calls,triangles:scene.info().triangles,actors:scene.cast.count(),particles:scene.fx.count()};
  },
  fpsReset(){fps.list.length=0;},
  project:(x,y,h)=>scene.project(x,y,h),
  get scene(){return scene;},get ui(){return ui;}
};
async function boot(){
  const bar=$('.bootBar i'),name=$('#bootName');
  $('#frame').classList.toggle('calm',!!meta.calm);
  DrumAudio.mute(!meta.sound);
  const need=new Set(['hero','zombie_walker','zombie_runner','zombie_loader','zombie_screamer','tram','item_disc','item_coil','item_nailer']);
  try{
    await Assets.loadAll('assets/models/manifest.json',(done,total)=>{bar.style.transform='scaleX('+(done/total*.9).toFixed(2)+')';},need);
  }catch(e){console.warn('Модели не загрузились:',e.message);}
  scene=DrumScene.create(game,meta);
  ui=DrumUI.create(api);
  const run=okay&&saved.run&&!TRIAL?D.load(saved.run):null;
  if(run){install(run);log({ev:'resume',night:r.night,seed:r.seed,phase:r.phase,wave:r.wave+1,t:+r.t.toFixed(1)});}
  else night({night:+args.night||Math.max(1,meta.nights||1),seed:args.seed?+args.seed:undefined,tutorial:args.seed||args.night?!!args.tutorial:undefined});
  for(const k of ['wave','pause','peak','won','lost','horn'])if(args[k])goto(k,args[k]===true?undefined:args[k]);
  if(args.bot)DRUM.bot(args.bot===true?'ricochet':args.bot);
  // сцена из адреса применяется один раз: после перезагрузки страница продолжит ту же ночь из записи
  if(location.hash.length>1)try{history.replaceState(null,'',location.pathname+location.search);}catch{}
  bar.style.transform='scaleX(1)';
  last=performance.now();
  // Всё тяжёлое — на экране загрузки: запас фигур своей волны и шейдеры того, что появится позже
  // (ходоки, значки, кольца). Иначе первый ходок и первый значок дёргают кадр посреди волны.
  scene.cast.warm(r.wave);
  scene.resize();scene.frame(r,0,1,[]);
  scene.renderer.compile(scene.scene,scene.cam);
  requestAnimationFrame(now=>{last=now;requestAnimationFrame(frame);$('#boot').classList.add('gone');setTimeout(()=>{$('#boot').hidden=true;},500);});
  log({ev:'ready',v:VERSION,night:r.night,seed:r.seed,phase:r.phase});
}
boot().catch(e=>{console.error(e);$('#bootName').textContent='Не запустилось: '+e.message;});
})();
