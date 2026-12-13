/* ЯДРО */
(() => {
'use strict';
const C=Shift,{CFG,map,rooms,roomBy,item,fixtures,notes,dist,angle,see,clear,rand,clamp,emit,point,room,spawn}=C;
const count=bag=>Object.values(bag).reduce((a,b)=>a+b,0);
const capacity=r=>CFG.maxCarry+(r.up.pack?4:0);
const day=r=>1+Math.floor(r.clock/24);
const tricks={
  ear:{name:'Слух',icon:'ear',desc:'Крадёшься и слышишь шаги за стеной издалека, даже на ходу.'},
  vault:{name:'Ловкость',icon:'window',desc:'В окно вдвое быстрее. В режиме «Тихо» без разбега перелезаешь бесшумно.'},
  shove:{name:'Отпор',icon:'push',desc:'После добивания у тебя 3 с на один толчок без потери сил.'}
};
function mark(a,r){
  if(!a)return false;
  if(dist(a,r.hero)<=CFG.USE&&clear(r,r.hero,a,.04))return true;
  const p=C.indoor(a);
  return !!p&&dist(p,r.hero)<=CFG.USE&&room(r.hero)===room(p)&&C.see(r,r.hero,p);
}
const builds={
  pack:{name:'Рюкзак',desc:'Ещё 4 места для припасов.',cost:{rag:3,parts:1},icon:'pack'},
  sole:{name:'Мягкая подошва',desc:'Крадёшься быстрее. Тише на стекле.',cost:{rag:2,parts:2},icon:'sneak'},
  gloves:{name:'Перчатки',desc:'На схватку уходит на 30% меньше сил.',cost:{rag:2,parts:1},icon:'fist'},
  jacket:{name:'Плотная куртка',desc:'На 28% меньше урона.',cost:{rag:4,parts:3},icon:'shield'},
  bench:{name:'Водосборник',desc:'Каждое утро на складе появляется вода.',cost:{parts:3,plank:2},icon:'water'},
  cot:{name:'Тёплая койка',desc:'За ночь возвращает ещё 40 здоровья.',cost:{rag:3,plank:2},icon:'bed'}
};
const scores={battery:'Продукты',kit:'Скорая помощь',fuse:'Автосервис или почта',key:'Квартира 7'};
function note(r,id,title,body){
  if(r.journal.some(n=>n.id===id))return;
  r.journal.unshift({id,title,body,time:r.clock});emit(r,'note',{id,title,body});
}
function goalItem(r,k,id){
  return r.loot.find(l=>l.dropped&&l.goods[k])||r.loot.find(l=>l.id===id&&l.goods[k])||r.loot.find(l=>l.goods[k])||CFG.gate;
}
// Ключ можно повернуть у вагона или вызвать его по связи из будки.
// Касса остаётся местом действия и после того, как из неё вынесли всё.
function canRelay(r){
  return !r.tram&&!r.flags.won&&!!r.belt.key&&!!r.flags.power&&r.street.hiding&&C.quiet(r)&&
    mark(C.sites.siding,r)&&!!r.loot.find(l=>l.id==='siding')?.open;
}
// Ускоряется только течение времени. Обычная проверка мира остаётся на каждом шаге.
function canWait(r){
  if(r.phase!=='play'||r.task||!r.tram||r.tram.ready||r.tram.at-r.t<=CFG.signal.wake||
    !r.street.hiding||!C.quiet(r)||r.hero.bleed||r.hero.water<1||r.hero.food<1)return false;
  return !r.zombies.some(z=>z.down<0&&dist(z,r.hero)<CFG.signal.close&&C.see(r,r.hero,z));
}
function story(r){
  const g=(i,title,target,hint,icon='pin')=>({i,title,target,hint,icon});
  const get=(i,k,id)=>{const a=goalItem(r,k,id);return g(i,a.dropped?'Верни сумку':'Найди '+({battery:'аккумулятор',kit:'сумку врача',fuse:'вставку',key:'ключ от кабины'})[k],a,
    a.dropped?'Там осталась нужная вещь':scores[k],a.dropped?'pack':k);};
  const lev=r.survivors.teacher;
  if(lev.state==='follow'){
    if(dist(lev,r.hero)>9)return g(2,'Дождись Льва',lev,'Вернись за ним или открой дверь','person');
    return g(2,'Проводи Льва',CFG.gate,'Вместе до ворот · отключит сирену','home');
  }
  if(r.flags.won)return g(6,'Свободный путь',CFG.gate,'Исследуй район или начни новую смену','home');
  if(!r.flags.radio)return r.belt.battery?g(1,'Вернись к воротам',CFG.gate,'Аккумулятор с тобой','home'):get(1,'battery','battery');
  if(!r.flags.doctor){
    const m=r.survivors.marta;
    if(m.state==='follow'){
      if(dist(m,r.hero)>9)return g(2,'Дождись Марты',m,'Вернись за ней или открой дверь','marta');
      return g(2,'Проводи Марту',CFG.gate,'Идите вместе до ворот','marta');
    }
    return r.belt.kit?g(2,'Найди Марту',m,'Аптека · отдай сумку','marta'):get(2,'kit','ambulance');
  }
  if(!r.flags.power)return r.belt.fuse?g(3,'Включи рубильник',fixtures.power,'Подстанция · подкрадись к щитку','switch'):get(3,'fuse','garage');
  if(!r.belt.key&&!r.tram)return get(4,'key','key');
  if(!r.tram)return g(5,'Вызови трамвай',CFG.stop,'Перрон или касса','tram');
  return r.tram.at<=r.t?g(5,'Садись в вагон',CFG.stop,'Успей к двери и войди','tram'):g(5,r.street.hiding?'Дождись вагона':'Скройся от стаи',CFG.stop,'До прибытия '+Math.ceil(r.tram.at-r.t)+' с','tram');
}
function actions(r){
  const list=[],h=r.hero,add=(type,id,label,icon,a,p=1,sub='')=>list.push({type,id,label,icon,x:a.x,y:a.y,p,sub,d:dist(a,h)});
  if(r.phase!=='play')return [];
  if(r.task){
    if(r.task.kind==='search'&&!r.task.fast)add('rush',r.task.id,'Быстрее','noise',h,1,'С шумом');
    return list;
  }
  const op=C.opportunity(r);
  if(op.ok)add('finish',op.first.id,op.second?'Связка':op.quiet?'Тихо снять':'Добить','fist',op.first,10,op.two||C.routines[C.upcoming(r)].moves.length===3?'Три движения':'Два движения');
  const g=story(r);
  if(dist(h,CFG.gate)<2.4)add('home','home','В укрытие','home',CFG.gate,11);
  if(mark(CFG.stop,r)&&!r.flags.won&&(!r.tram||r.t>=r.tram.at))
    add(!r.tram?'tram':'boardTram','tram',!r.tram?'Вызвать':'Уехать','tram',CFG.stop,11);
  if(canRelay(r))add('relay','siding','По рации','radio',C.sites.siding,11,'Гудок вдали');
  for(const z of Object.values(r.survivors)){
    if(z.state==='wait'&&mark(z,r))add('talk',z.id,z.id==='marta'?'Марта':'Лев',z.id==='marta'?'kit':'person',z,7);
  }
  if(!r.flags.power&&mark(fixtures.power,r))add('power','switch',C.quiet(r)?'Тихий пуск':'Включить','switch',fixtures.power,7);
  if(!C.pinned(r))for(const l of r.loot){
    if((!l.open||C.contents(l))&&mark(l,r))add('search',l.id,l.open?'Забрать':'Обыскать','search',l,l.id===g.target.id?7:4,l.name);
  }
  for(const a of rooms){
    const d=r.doors[a.id];
    if(dist(h,a.door)<=CFG.USE&&!d.broken&&!d.boards&&Math.abs(C.local(a,h).x-a.cx)<=1.95){
      add('door',a.id,d.open?'Закрыть':'Открыть','door',a.door,d.open?1:6);
      if(!d.open&&room(h)===a&&r.bag.plank>0)add('board',a.id,'Укрепить','plank',a.door,4);
    }
    if(dist(h,a.win)<=CFG.USE)add('vault',a.id,'В окно','window',a.win,5);
  }
  for(let i=0;i<map.cars.length;i++){
    const [x,y]=map.cars[i],a={x,y};
    if(dist(a,h)<2.96&&!r.flags['horn'+i])add('alarm',i,'Сигнал','noise',a,1,'Через 3 с');
  }
  return list.sort((a,b)=>b.p-a.p||a.d-b.d);
}
function notice(r,text){emit(r,'message',{text});return false;}
function add(r,bag,id,n=1){
  if(!item[id]||!(n>0))return 0;
  if(item[id].key){bag=r.belt;n=Math.min(n,Math.max(0,1-(bag[id]||0)));}
  if(bag===r.bag)n=Math.min(n,capacity(r)-count(bag));
  if(n>0)bag[id]=(bag[id]||0)+n;
  return n;
}
function useOne(bag,id,n=1){
  if(!item[id]||!(n>0)||!(bag[id]>=n))return false;
  bag[id]-=n;
  if(!bag[id])delete bag[id];
  return true;
}
function take(r,id){
  const a=r.loot.find(l=>l.id===r.browse);
  if(!a||r.phase!=='loot')return false;
  if(id==='ammo'){
    const n=Math.min(a.goods.ammo||0,CFG.melee.maxAmmo-r.ammo);
    if(!n)return false;r.ammo+=n;useOne(a.goods,id,n);emit(r,'taken',{id,n,x:a.x,y:a.y});return true;
  }
  const n=add(r,r.bag,id,a.goods[id]||0);if(!n)return false;
  useOne(a.goods,id,n);emit(r,'taken',{id,n,x:a.x,y:a.y});
  if(r.pin?.id===a.id&&!C.contents(a))r.pin=null;
  return true;
}
// Впервые найденную за тишину вещь показываем и берём первой. Если такая уже
// в рюкзаке, сохраняем обычный порядок. На экране и по «Взять всё» порядок один.
function lootOrder(r,l){
  const ids=Object.keys(l.goods);
  if(l.quiet&&!r.bag[l.extra])ids.sort((a,b)=>Number(b===l.extra)-Number(a===l.extra));
  return ids;
}
function takeAll(r){
  const l=r.loot.find(l=>l.id===r.browse);if(!l)return false;
  let got=false;for(const id of lootOrder(r,l))if(take(r,id))got=true;
  for(const a of [...(l.weapons||[])])if(!r.arms[1]&&C.takeArm(r,a.uid,true))got=true;
  return got;
}
function browse(r,l){
  l.open=true;r.phase='loot';r.browse=l.id;
  if(r.pin?.id===l.id)r.pin=null;
  for(const k of Object.keys(l.goods)){
    if(item[k].key){
      if((r.belt[k]||k==='fuse'&&r.flags.power)&&l.goods[k]){delete l.goods[k];l.goods.parts=(l.goods.parts||0)+1;}
      else take(r,k);
    }
  }
  if(l.note&&!r.notes.includes(l.note)){
    r.notes.push(l.note);note(r,l.note,...notes[l.note]);
  }
  emit(r,'loot',{id:l.id});
}
function task(r,kind,a,duration,fast=false){
  const h=r.hero;h.vx=h.vy=0;h.a=angle(h,C.siteOf(a)?.pin||C.indoor(a)||a);
  r.task={kind,at:r.t,duration,fast,id:a.id,x:a.x,y:a.y};
  emit(r,'work',{kind,id:a.id,x:a.x,y:a.y,fast});return true;
}
function wave(r,at,n){
  // Соседние дворы у восточного и западного концов линии разные.
  // На дальний звонок не должны идти свежие группы из-за спины у кассы.
  const points=at===CFG.signal?
    [[49,93],[61,86],[57,79],[64,91],[46,79],[58,92],[72,84],[66,73],[51,70],[68,80],[62,76],[58,71]]:
    [[24,88],[57,89],[30,75],[50,68],[58,79],[31,86],[39,94],[47,93],[54,83],[25,83],[46,63],[38,61],[21,66],[74,87],[60,64],[77,65]];
  // Сначала берём боковые улицы, затем выходы за краем квартала.
  // Гудок поднимает видимых соседей обычным шумом, прямо у Фила никто не возникает.
  let arrived=0;
  for(let i=0;arrived<n&&i<points.length+96;i++){
    const [x,y]=points[i]||[at.x+21*Math.cos(i*2.4),at.y+21*Math.sin(i*2.4)];
    const p=C.closestPoint(r,{x:x+rand(r)*2-1,y:y+rand(r)*2-1});
    if(!p||room(p)||dist(p,r.hero)<7.5||dist(p,r.hero)<CFG.arrival&&see(r,r.hero,p))continue;
    if(at===CFG.signal&&dist(p,at)>CFG.signal.range+1.5)continue;
    if(r.zombies.some(b=>b.down<0&&dist(p,b)<.92))continue;
    const z=spawn(r,(arrived%7===5?'runner':'walker'),p.x,p.y,angle(p,at));
    C.investigate(r,z,at,1);
    arrived++;
  }
  emit(r,'horde',{x:at.x,y:at.y,n:arrived});
}
function complete(r){
  const q=r.task;if(!q)return;
  r.task=null;
  if(q.kind==='search'){
    const a=r.loot.find(l=>l.id===q.id);
    if(!a||!mark(a,r))return;
    if(!a.open){
      r.stats.search++;
      if(q.quiet&&!q.fast&&a.extra){
        a.goods[a.extra]=(a.goods[a.extra]||0)+1;a.quiet=true;r.stats.finds++;
        emit(r,'find',{id:a.id,item:a.extra});
      }
    }
    browse(r,a);
  }
  if(q.kind==='power'){
    if(!useOne(r.belt,'fuse'))return;
    r.flags.power=true;r.pin=null;
    note(r,'power','Северная линия','В окнах горит свет. У путей квартира машиниста. Нужен ключ от кабины.');
    r.stats.quietPower=!!q.quiet;
    emit(r,'power',{quiet:!!q.quiet});
    C.noise(r,fixtures.power,q.quiet?CFG.attention.powerSound:23,'power');
    if(!q.quiet)wave(r,fixtures.power,5);
  }
  if(q.kind==='escape'&&dist(r.hero,CFG.stop)<CFG.USE){
    r.phase='won';r.flags.won=true;
    emit(r,'won',{x:r.hero.x,y:r.hero.y});
  }
}
function home(r){
  const h=r.hero;
  if(dist(h,CFG.gate)>=2.4)return false;
  const far=Object.values(r.survivors).find(a=>a.state==='follow'&&dist(a,CFG.gate)>6.3);
  if(far)return notice(r,far.name+' ещё в пути');
  if(r.pin?.id==='home')r.pin=null;
  C.resupply(r);
  const log={finds:r.stats.finds-(r.outFinds||0),evaded:r.stats.evaded-(r.outEvaded||0),bag:{...r.bag},rescued:[],news:[],clock:r.clock,kills:r.stats.kills-(r.lastKills||0),quiet:r.stats.quiet-(r.lastQuiet||0)};
  if(r.belt.battery&&!r.flags.radio){
    useOne(r.belt,'battery');r.flags.radio=true;r.trick='ear';r.pin=null;
    log.news.push('Рация работает');
    note(r,'radio','Марта · 104,6','Я в аптеке. За углом скорая, на подножке осталась моя сумка. Принеси её, и я смогу дойти.');
  }
  for(const a of Object.values(r.survivors))if(a.state==='follow'){
    a.state='safe';log.rescued.push(a.name);r.pin=null;
    if(a.id==='marta'){
      r.flags.doctor=true;log.news.push('Марта лечит в убежище');
      note(r,'doctor','Марта','Возьми вставку в автосервисе или на почте. Подкрадись к рубильнику на подстанции. Если тебя не заметят, включишь линию без сирены.');
    }else{
      r.flags.teacher=true;log.news.push('Лев отключит сирену на перроне');
      note(r,'teacher','Лев','Я погашу уличную сирену. У трамвая будет вдвое меньше мертвецов.');
    }
  }
  for(const k of Object.keys(r.bag)){
    const leave={jar:2,band:1,ration:1,water:1}[k]||0;
    const n=r.bag[k]-leave;
    if(n>0&&useOne(r.bag,k,n))add(r,r.stored,k,n);
  }
  log.alerts=(r.stats.alarms||0)-(r.outAlarms||0);
  log.stealth=log.alerts===0&&(log.news.length>0||r.stats.search>(r.outSearch||0));
  if(log.stealth){
    r.stats.undetected=(r.stats.undetected||0)+1;
    add(r,(r.bag.jar||0)<2&&count(r.bag)<capacity(r)?r.bag:r.stored,'jar');
  }
  r.stats.trips++;r.phase='home';r.returned=log;r.lastKills=r.stats.kills;r.lastQuiet=r.stats.quiet;h.energy=100;h.tiredUntil=0;h.restAt=0;
  emit(r,'home',{trips:r.stats.trips});return true;
}
function leave(r){
  const h=r.hero;h.x=42;h.y=8.85;h.vx=h.vy=0;h.a=Math.PI/2;h.immune=r.t+2;r.phase='play';r.returned=null;
  h.repelUntil=0;r.outFinds=r.stats.finds;r.outEvaded=r.stats.evaded;r.outAlarms=r.stats.alarms||0;r.outSearch=r.stats.search;
  emit(r,'leave');return true;
}
function engage(r,id){
  const a=r.survivors[id];
  if(a?.state!=='wait'||!mark(a,r))return false;
  if(id==='marta'){
    if(!r.flags.radio)return notice(r,'Марта · сначала почини рацию');
    if(!useOne(r.belt,'kit'))return notice(r,'Марта · нужна сумка из скорой');
  }else if(!useOne(r.bag,'ration'))return notice(r,'Лев · принеси мне консервы');
  a.state='follow';a.a=angle(a,r.hero);a.phase=0;a.step=0;a.cv=0;a.path=null;a.tx=a.x;a.ty=a.y;r.pin=null;
  note(r,id+'-meet',a.name,id==='marta'?'Иди, я за тобой. Не захлопни дверь.':'Спасибо. Я выключу сирену у путей, если доведёшь меня до ворот.');
  emit(r,'follow',{id,name:a.name});return true;
}
function available(r,k){return (r.bag[k]||0)+(r.phase==='home'?r.stored[k]||0:0);}
function spend(r,cost){
  if(Object.keys(cost).some(k=>available(r,k)<cost[k]))return false;
  for(const [k,n] of Object.entries(cost)){
    const kept=Math.min(n,r.phase==='home'?r.stored[k]||0:0);
    if(kept)useOne(r.stored,k,kept);
    if(n>kept)useOne(r.bag,k,n-kept);
  }
  return true;
}
function use(r,id){
  const h=r.hero;
  if(!item[id]?.use||!available(r,id))return false;
  if((id==='water'&&h.water>=99)||(id==='ration'&&h.food>=99)||
    (id==='band'||id==='pills')&&h.hp>=99&&!h.bleed||id==='coffee'&&h.coffee>r.t)return false;
  const bag=r.bag[id]?r.bag:r.stored;
  if(!useOne(bag,id))return false;
  if(id==='water')h.water=Math.min(100,h.water+48);
  if(id==='ration'){h.food=Math.min(100,h.food+42);h.hp=Math.min(100,h.hp+5);}
  if(id==='band'||id==='pills'){h.bleed=0;h.hp=Math.min(100,h.hp+(id==='band'?24:45));}
  if(id==='coffee'){h.energy=100;h.coffee=r.t+CFG.hour;}
  emit(r,'use',{id});return true;
}
function drop(r,id){
  if(!useOne(r.bag,id))return false;
  const h=r.hero;
  let l=r.loot.find(a=>a.dropped&&dist(a,h)<.65);
  if(!l){
    l={id:'drop'+ ++r.uid,name:'Оставлено',x:h.x,y:h.y,goods:{},dropped:true,open:true};r.loot.push(l);
  }
  l.goods[id]=(l.goods[id]||0)+1;
  emit(r,'drop',{id});return true;
}
function sleep(r){
  if(!spend(r,{ration:1,water:1}))return notice(r,'На ночь нужны консервы и вода');
  r.clock=day(r)*24+6.6;
  const h=r.hero;
  h.hp=Math.min(100,h.hp+(r.up.cot?60:20));h.energy=100;h.water=h.food=94;h.bleed=0;
  if(r.up.bench)add(r,r.stored,'water');
  if(r.flags.teacher)add(r,r.stored,'jar');
  replenish(r);
  emit(r,'sleep',{day:day(r)});return true;
}
function replenish(r){
  // За ночь к окраинам прибывают бродяги. Старые дома, сумки и двери остаются как были.
  r.zombies=r.zombies.filter(z=>z.down<0);
  for(const z of r.zombies){
    z.state='idle';z.tx=z.ox=z.x;z.ty=z.oy=z.y;z.seen=z.heard=-100;
    z.wind=z.sense=z.shouting=z.stun=z.strong=z.lost=z.rally=z.focus=0;
    z.path=null;z.alert=z.attack=z.shout=z.bang=0;
    if(z.floorUntil){delete z.floorAt;delete z.floorUntil;delete z.rest;delete z.shoved;}
  }
  r.alarms.length=r.sound.length=0;
  C.restStreet(r);
  const missing=Math.min(5,CFG.nightLimit-r.zombies.length);
  for(let i=0;i<missing;i++){
    const x=5+74*rand(r),y=33+51*rand(r);
    if(C.free(r,x,y)&&!room({x,y}))spawn(r,i===2?'runner':'walker',x,y,TAUrand(r),true);
  }
  if(!r.loot.some(l=>l.delivery&&count(l.goods))){
    const side=day(r)%2?'west':'east',{x,y,name}=C.sites[side];
    r.loot.push({id:'supply'+ ++r.uid,x,y,name,side,delivery:true,goods:{water:2,ration:2,rag:1,jar:1,parts:1},open:false});
  }
}
function TAUrand(r){return rand(r)*C.TAU;}

function manage(r,c){
  const h=r.hero,k=c.id;
  if(c.type==='approach'&&['door','window'].includes(c.mode)){
    r.approach=c.mode;return true;
  }
  if(c.type==='mark'){
    const a=k==='home'?CFG.gate:k==='tram'?CFG.stop:
      k==='siding'&&r.flags.power&&r.belt.key&&!r.tram?C.sites.siding:
      Object.values(r.survivors).find(v=>v.id===k&&v.state==='wait')||
      r.loot.find(v=>v.id===k&&(!v.open||C.contents(v)));
    if(!a)return false;
    r.pin={id:a.id,name:a.name,x:a.x,y:a.y};return true;
  }
  if(r.phase==='dead'&&c.type==='retry'&&!r.settings.hard){
    Object.assign(h,{hp:84,bleed:0,water:78,food:75,energy:100,gait:'sneak',noise:0,starve:0,
      coffee:0,hidden:false,light:false,still:0,glass:-1,foot:0,push:-9,threw:-10,hurt:-5});
    h.catchAt=0;r.clock+=5.2;replenish(r);leave(r);return true;
  }
  if(r.phase==='won'&&c.type==='stay'){r.tram=null;r.phase='home';r.returned=null;return true;}
  if(r.phase==='loot'){
    if(c.type==='take')return k?take(r,k):takeAll(r);
    if(c.type==='close'){
      r.phase='play';r.browse=null;emit(r,'close');
      r.loot=r.loot.filter(l=>!(l.dropped||l.delivery)||C.contents(l));return true;
    }
  }
  if(r.phase==='home'){
    if(c.type==='trick'&&r.flags.radio&&Object.hasOwn(tricks,k)){
      r.trick=k;emit(r,'trick',{id:k});return true;
    }
    if(c.type==='leave')return leave(r);
    if(c.type==='sleep')return sleep(r);
    if(c.type==='heal'&&r.flags.doctor&&(h.hp<100||h.bleed)){h.hp=100;h.bleed=0;emit(r,'heal');return true;}
    if(c.type==='build'&&builds[k]&&!r.up[k]&&spend(r,builds[k].cost)){
      r.up[k]=true;emit(r,'build',{id:k});return true;
    }
    if(c.type==='store'||c.type==='pack'){
      const from=c.type==='store'?r.bag:r.stored,to=c.type==='store'?r.stored:r.bag;
      if(from[k]>0&&add(r,to,k)){useOne(from,k);emit(r,'transfer',{id:k});return true;}
      return false;
    }
  }
  if(r.phase==='play'&&r.task){
    if(c.type==='rush'&&r.task.kind==='search'&&!r.task.fast){
      r.task.fast=true;r.task.quiet=false;r.task.duration=Math.min(r.task.duration,r.t-r.task.at+CFG.rushTime);
      C.noise(r,h,12,'rush');return true;
    }
    if(c.type==='cancel'&&r.task.kind!=='vault'){r.task=null;emit(r,'cancel');return true;}
    return false;
  }
  if(['home','play','loot'].includes(r.phase)&&c.type==='use')return use(r,k);
  if(['home','play','loot'].includes(r.phase)&&c.type==='make'&&k==='band'&&spend(r,{rag:2})){
    add(r,r.phase==='home'&&count(r.bag)===capacity(r)?r.stored:r.bag,'band');emit(r,'craft');return true;
  }
  if(['play','loot'].includes(r.phase)&&c.type==='drop')return drop(r,k);
  if(r.phase!=='play')return false;
  switch(c.type){
    case 'home':return home(r);
    case 'search':{
      const a=r.loot.find(l=>l.id===k);
      if(!a||!mark(a,r)||a.open&&!C.contents(a)||C.pinned(r))return false;
      if(a.open){browse(r,a);return true;}
      const quiet=!c.fast&&C.quiet(r);
      C.noise(r,h,c.fast?12:2,'search');
      task(r,'search',a,c.fast?CFG.rushTime:CFG.takeTime,!!c.fast);
      r.task.quiet=quiet;return true;
    }
    case 'board':{
      const a=roomBy[k],d=r.doors[k];
      if(!a||room(h)!==a||dist(h,a.door)>CFG.USE||d.broken||d.open||d.boards>0||!useOne(r.bag,'plank'))return false;
      d.boards=CFG.barricade;emit(r,'board',{id:k});return true;
    }
    case 'talk':return engage(r,k);
    case 'power':
      if(r.flags.power||!mark(fixtures.power,r))return false;
      if(!r.flags.doctor)return notice(r,'Марта знает, как запустить линию');
      if(!r.belt.fuse)return notice(r,'Нужна вставка из автосервиса или с почты');
      const quiet=!c.fast&&C.quiet(r);
      task(r,'power',fixtures.power,quiet?CFG.attention.quietPower:2.1);
      r.task.quiet=quiet;return true;
    case 'alarm':{
      const a=map.cars[k];
      if(!a||dist(h,{x:a[0],y:a[1]})>2.96||r.flags['horn'+k])return false;
      r.flags['horn'+k]=true;
      r.alarms.push({x:a[0],y:a[1],at:r.t+3,radius:21,every:2,left:6,kind:'alarm'});
      emit(r,'alarm',{id:k});return true;
    }
    case 'relay':
    case 'tram':{
      const relay=c.type==='relay';
      if(r.tram||r.flags.won||!(relay?canRelay(r):mark(CFG.stop,r)))return false;
      if(!r.flags.power)return notice(r,'На линии нет тока');
      if(!useOne(r.belt,'key'))return notice(r,'Нужен ключ из квартиры 7');
      const source=relay?CFG.signal:CFG.stop;
      r.tram={at:r.t+CFG.tramTime,started:r.t,ready:false,via:relay?'booth':'platform'};r.pin=null;
      C.noise(r,source,r.flags.teacher?CFG.signal.soft:CFG.signal.range,'horn');
      wave(r,source,r.flags.teacher?6:12);
      emit(r,'called',{relay});return true;
    }
    case 'boardTram':
      if(!r.tram||!mark(CFG.stop,r)||r.flags.won)return false;
      if(r.t<r.tram.at)return notice(r,'Вагон уже в пути');
      return task(r,'escape',CFG.stop,.88);
  }
  return false;
}
function lose(r,why){
  if(r.phase==='dead')return;
  r.stats.loss++;r.phase='dead';r.why=why;r.task=null;r.fight=null;r.browse=null;
  const to=C.closestPoint(r,r.hero)||CFG.gate;
  const goods={...r.bag,...r.belt};
  if(r.ammo)goods.ammo=r.ammo;
  const weapons=r.arms.filter(Boolean);r.arms=[null,null];r.ammo=0;
  r.hero.swing=r.hero.nextSwing=null;
  r.lastBag=null;
  if(count(goods)>0||weapons.length){
    const l={x:to.x,y:to.y,id:'drop'+ ++r.uid,dropped:true,goods,weapons,name:'Потерянная сумка',open:false};
    r.loot.push(l);r.lastBag=l.id;
  }
  r.bag={};r.belt={};r.pin=null;
  if(r.tram&&!r.flags.won)r.tram.at=r.t;
  for(const a of Object.values(r.survivors))if(a.state==='follow'){
    const m=a.id==='marta';Object.assign(a,m?fixtures.clinic:fixtures.teacher,{state:'wait',path:null,cross:null,cv:0});
    if(m){r.loot.find(l=>l.id==='ambulance').goods.kit=1;}
  }
  emit(r,'dead',{why});
}
function partner(r,a){
  if(a.state!=='follow')return;
  const h=r.hero,k=CFG.escort,dt=CFG.DT;let p=h;
  const from=room(a),to=room(h);
  if(a.cross){
    const u=clamp((r.t-a.cross.at)/CFG.vault),s=u*u*(3-2*u);
    a.x=a.cross.x+(a.cross.tx-a.cross.x)*s;a.y=a.cross.y+(a.cross.ty-a.cross.y)*s;
    a.cv=Math.max(0,(a.cv||0)-k.brake*dt);
    if(u>=1)a.cross=null;
    return;
  }
  if(from!==to){
    const b=from||to;
    if(b&&!r.doors[b.id].open){
      p=C.portal(b,true,!!from,.94);
      if(dist(p,a)<.35){
        const q=C.portal(b,true,!from,.94);
        a.path=null;a.cross={x:a.x,y:a.y,tx:q.x,ty:q.y,at:r.t};a.a=angle(a,q);return;
      }
    }
  }
  // На прямой подстраиваемся под скорость Фила вдоль пути. Только остаток
  // дистанции определяет, надо ли догонять. Прежде на границе шага
  // скорость 3,45 и полный покой чередовались через каждые два кадра.
  const next=C.waypoint(r,a,p),direct=p===h&&next===h,d=dist(a,next);
  const aim=angle(a,next),dx=Math.cos(aim),dy=Math.sin(aim);
  const pace=direct?(dx*h.vx+dy*h.vy):0;
  let desired=direct?pace+(d-k.gap)*k.response:Math.min(k.catchUp,2.4+dist(a,h)*.6);
  if(p!==h&&next===p)desired=Math.min(desired,Math.max(0,d-.1)*6);
  if(direct&&h.still>.09&&d<k.gap+.015)desired=0;
  const delta=C.wrap(aim-(a.a??aim));
  a.a=(a.a??aim)+clamp(delta,-dt*k.turn,dt*k.turn);
  desired=clamp(desired,0,k.catchUp)*clamp(1.37-Math.abs(delta),0,1);
  const v=a.cv||0,speed=v+clamp(desired-v,-k.brake*dt,k.accel*dt);
  const travel=clamp(speed*dt,0,Math.max(0,d-(direct?.97:0)));
  const x=a.x,y=a.y;
  if(travel>.00001)C.slide(r,a,dx*travel,dy*travel,.32);
  const walked=Math.hypot(a.x-x,a.y-y);
  a.cv=walked/dt;
  const stride=k.stride+(k.fastStride-k.stride)*clamp((a.cv-k.pace)/(k.catchUp-k.pace));
  a.step=(a.step||0)+Math.PI*walked/stride;
}
function life(r){
  const h=r.hero,dt=CFG.DT;
  const time=r.clock%24;
  r.weather=time>=19&&time<21||day(r)%2===0&&time>11&&time<16?'rain':time<5.7||time>=20?'night':time>16.5?'dusk':'day';
  const factor=h.gait==='run'&&h.still<.1?1.52:1;
  const drain=r.settings.hard?CFG.oneLife:CFG,empty=r.settings.hard?CFG.oneLife:CFG.needs;
  h.food=Math.max(0,h.food-dt*100/drain.hungry*factor);
  h.water=Math.max(0,h.water-dt*100/drain.thirsty*factor);
  if(h.food<=0||h.water<=0){
    if(!h.starve){
      h.starve=r.t+empty.grace;
      emit(r,'empty',{id:h.water<=0?'water':'ration'});
    }
    if(h.starve<=r.t){h.starve=r.t+empty.period;C.hurt(r,empty.hp,'hunger',null,true);}
  }else if(h.starve)h.starve=0;
  if(h.bleed&&h.bleed<=r.t){h.bleed+=CFG.bleed;C.hurt(r,3,'bleed',null,true);}
  if(r.phase!=='play')return;
  for(const a of Object.values(r.survivors))partner(r,a);
  const a=room(h);
  if(a&&r.task?.kind!=='vault'&&!r.visited[a.id]){r.visited[a.id]=true;emit(r,'enter',{id:a.id});}
  if(r.pin&&!r.pin.id&&dist(h,r.pin)<1.5)r.pin=null;
  if(r.tram&&!r.tram.ready&&r.tram.at<=r.t){r.tram.ready=true;emit(r,'arrive');}
  // Ночью по улице проходят небольшие группы. Они не знают, где игрок.
  if(C.night(r)&&r.nextWave<=r.t){
    r.nextWave=r.t+86;
    const y=[16,36.8,60][Math.floor(rand(r)*3)],east=h.x<42;
    for(let i=0;i<4;i++){
      const p={x:east?79:4,y:y+i*.83};
      if(!C.free(r,p.x,p.y)||r.zombies.length>98)continue;
      const z=spawn(r,i===3?'runner':'walker',p.x,p.y,east?Math.PI:0,true);
      z.tx=east?56:27;z.ty=y;z.next=r.t+44;
    }
    emit(r,'nightfall',{y});
  }
}
function save(r){
  const {events,...state}=r;
  return JSON.stringify(state);
}
function load(s){
  try{
    const r=JSON.parse(s);
    if(!r||r.v!==CFG.V||!['play','fight','home','loot','dead','won'].includes(r.phase))return null;
    if(![r.clock,r.t,r.real,r.rng,r.hero.x,r.hero.y,r.hero.hp,r.hero.energy,r.hero.water,r.hero.food,r.event].every(Number.isFinite))return null;
    if(!r.settings||!r.flags||!r.stats||!r.up||!r.survivors.marta||!r.survivors.teacher||!r.loot.length||
       !Array.isArray(r.notes)||!Array.isArray(r.journal)||!Array.isArray(r.alarms)||!Array.isArray(r.sound))return null;
    if(!Array.isArray(r.zombies)||r.zombies.some(z=>!C.family[z.kind]||!Number.isFinite(z.x+z.y+z.a)))return null;
    if(r.phase==='fight'&&(!r.fight||r.fight.shots.some(s=>!C.byId(r,s.id))||!C.current(r)))return null;
    if(r.fight)r.fight.holdAt=null;
    if(r.phase==='loot'&&!r.loot.some(l=>l.id===r.browse))return null;
    if(!rooms.every(d=>typeof r.doors[d.id].open==='boolean'))return null;
    if(!['battery','ambulance','garage','key'].every(id=>r.loot.some(l=>l.id===id)))return null;
    for(const bag of [r.stored,r.bag,r.belt,...r.loot.map(l=>l.goods)])
      for(const [k,n] of Object.entries(bag))if(!item[k]||!Number.isSafeInteger(n)||n<0)return null;
    if(!C.validArms(r))return null;
    if(count(r.bag)>capacity(r)||!['sneak','walk','run'].includes(r.hero.gait))return null;
    if(r.trick!==null&&!Object.hasOwn(tricks,r.trick))return null;
    C.alignSites(r);C.initStreet(r);
    r.stats.knockdowns??=0;r.stats.ground??=0;
    if(!r.populatedBlocks){
      const party=[r.hero,...Object.values(r.survivors).filter(p=>p.state==='follow')];
      C.populateBlocks(r,party,CFG.arrival);
    }
    r.events=[];return r;
  }catch{return null;}
}
Object.assign(C,{lootOrder,spend,builds,tricks,day,count,capacity,available,story,actions,canWait,manage,complete,life,lose,save,load,notice,mark});
})();
/* КОНЕЦ ЯДРА */
