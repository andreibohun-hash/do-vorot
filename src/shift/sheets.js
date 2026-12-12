// Обложка полевого журнала и листы убежища. Все числа приходят из правил смены.
const Sheets=(()=>{
'use strict';
const C=Shift,I=glyph,{CFG,item,clamp,dist,count,capacity,available}=C;
const esc=s=>Interface.esc(s),time=s=>Interface.time(s);
const button=(key,title,i='',cls='',id='',disabled=false)=>'<button data-do="'+key+'"'+(id!==''?' data-id="'+esc(id)+'"':'')+' class="btn '+cls+'"'+(disabled?' disabled':'')+'>'+(i?I(i,20):'')+'<span>'+title+'</span></button>';
const action=(k,t,i,id='',off=false)=>button(k,t,i,'major',id,off);
const row=(k,t,i,id='',off=false)=>button(k,t,i,'minor',id,off);
const body=(k,pre,t,inside,feet='',close='back')=>'<section class="paper '+k+'"><header><div><small>'+pre+'</small><h1>'+t+'</h1></div>'+
 (close?'<button class="tool" data-do="'+close+'" aria-label="Закрыть">'+I('close',21)+'</button>':'')+
 '</header><div class="content" data-scroll>'+inside+'</div>'+(feet?'<footer>'+feet+'</footer>':'')+'</section>';
const subtitle=t=>'<h3>'+t+'</h3>';
const para=t=>'<p>'+t+'</p>';
const entries=bag=>Object.entries(bag).filter(([,n])=>n>0);
const costs=(cost,r=null)=>'<div class="cost">'+entries(cost).map(([id,n])=>'<span class="'+(r&&available(r,id)<n?'red':'')+'">'+I(id,17)+item[id].name+' '+(r?available(r,id)+'/':'')+n+'</span>').join('')+'</div>';

const tab=(id,k,t,i)=>button(k,t,i,'short',id);
const unit=(i,title,note,tools='',cls='')=>'<article class="unit '+cls+'"><div class="topline"><b class="tile">'+art(i,44)+'</b><div><h2>'+title+'</h2>'+(note?para(note):'')+'</div></div>'+tools+'</article>';
const message=(name,text)=>'<blockquote><strong>'+esc(name)+'</strong>'+esc(text)+'</blockquote>';
const hero=(r)=>{
  const h=r.hero;
  return '<div class="health">'+[['hp','Здоровье'],['energy','Силы'],['food','Сытость'],['water','Вода']].map(([id,name])=>
    '<div class="'+id+'">'+I(id==='food'?'ration':id,16)+'<b>'+Math.ceil(h[id])+'</b><small>'+name+'</small></div>').join('')+'</div>'+
    (h.bleed?'<p class="red">Рана кровоточит. Используй бинт или лекарства.</p>':'');
};
function objective(r){
  const g=C.goal(r);
  const text=r.survivors.teacher.state==='follow'?'Иди вместе со Львом до ворот. Он отключит сирену у перрона.':
    g.i===1?(r.belt.battery?'Подойди к воротам. Рация заработает, когда ты вернёшься в укрытие.':'Рация села. В магазине за кассой остался аккумулятор. Принеси его к воротам.') :
    g.i===2?(r.survivors.marta.state==='follow'?'Иди вместе с Мартой до ворот. Оставляй ей проход.':r.belt.kit?'Марта прячется в аптеке. Отнеси ей сумку.':'Сумка врача осталась у скорой. Найди её и помоги Марте вернуться из аптеки.'):
    g.i===3?(r.belt.fuse?'Рубильник в подстанции. После пуска линии сразу отойди в сторону.':'Нужна плавкая вставка. В автосервисе людно. Загляни на почту, если там слишком опасно.'):
    g.i===4?'Седьмая квартира у путей. Проверь письменный стол, там ключ от кабины.':
    g.i===5?(r.tram?(r.tram.ready?'Вагон прибыл. У перрона нажми «Уехать».':'Уведи стаю от перрона. Возвращайся, когда приедет вагон.'):'Сигнал приведёт стаю. Лев из школы умеет отключать сирену.'):
    'Линия открыта. Найди остальные записи и выживших.';
  const choices=g.i===3&&!r.belt.fuse?
    '<div class="tools">'+['garage','parcel'].filter(id=>r.loot.find(l=>l.id===id)?.goods.fuse)
      .map(id=>tab(id,'mark',id==='parcel'?'На почту':'В сервис','pin')).join('')+'</div>':'';
  return unit(g.icon,g.title,text,choices,'mission');
}
function entrances(r,guide){
  const a=C.room(r.hero),b=C.room(guide.dest);
  if(a===b||r.phase==='dead'||r.phase==='won')return '';
  const door=C.guide(r,r.pin,'door'),win=C.guide(r,r.pin,'window');
  if(door.window&&door.via===win.via)return para('Дверь укреплена. Путь идёт к окну.');
  return '<div class="entrances">'+[door,win].map((q,i)=>{
    const id=i?'window':'door',sel=!!guide.window===!!i;
    return '<button data-do="approach" data-id="'+id+'" aria-pressed="'+sel+'">'+I(id,19)+
      '<span>'+(i?'Окно':'Дверь')+' · '+Math.round(q.distance)+' м</span></button>';
  }).join('')+'</div>';
}
function atlas(r){
  const g=C.goal(r),guide=C.guide(r),h=r.hero,M=C.map;
  const X=x=>+x.toFixed(2),Y=y=>+(CFG.H-y).toFixed(2);
  const paths=arr=>arr.join('');
  const rect=(x,y,w,d,c,b='none',s=.27)=>'<rect x="'+X(x)+'" y="'+Y(y+d)+'" width="'+w+'" height="'+d+'" fill="'+c+'" stroke="'+b+'" stroke-width="'+s+'"/>';
  const spot=(a,r,c,b='#122224')=>'<circle cx="'+X(a.x)+'" cy="'+Y(a.y)+'" r="'+r+'" fill="'+c+'" stroke="'+b+'" stroke-width=".37"/>';
  const title=(x,y,t,c='#e1ddc2')=>'<text x="'+X(x)+'" y="'+Y(y)+'" text-anchor="middle" fill="'+c+'" stroke="#182d2d" stroke-width=".85" paint-order="stroke" font-size="3.15" font-weight="950">'+t+'</text>';
  const line=arr=>'<polyline points="'+arr.map(a=>X(a.x)+','+Y(a.y)).join(' ')+'" fill="none" stroke="#ffcd75" stroke-width=".62" stroke-linecap="round" stroke-dasharray=".68 1.4"/>';
  let drawing='<svg viewBox="0 0 84 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">';
  for(let i=0;i<96;i+=4)drawing+=rect(i,0,.082,96,'#3a514a')+rect(0,i,84,.082,'#3a514a');
  for(const yy of [16.4,37.1,61])drawing+=rect(0,yy-4.1,84,8.2,'#192e33');
  for(const xx of [29,55])drawing+=rect(xx-3.5,0,7,96,'#192e33');
  for(const x of [40.7,43.3])drawing+=rect(x,82,.35,14,'#738474');
  const short={flat:'Кв. 7',power:'Ток',cafe:'Кафе',garage:'Сервис',laundry:'Стирка',shop:'Магазин'};
  for(const p of M.rooms){
    const dark=r.visited[p.id];
    drawing+=rect(p.x,p.y,p.w,p.h,dark?'#254238':'#46584d',dark?'#64b6a0':'#aea98a',.43);
    drawing+=rect(p.cx-1.6,p.y-.5,3.2,1.1,'#eab368')+rect(p.win.x-.65,p.cy-1.53,1.3,3.06,'#91d7ce');
    drawing+=title(p.cx,p.cy-1,short[p.id]||p.name,dark?'#a2e8c7':'#f6ebc9');
  }
  for(const p of M.props.filter(o=>!o.owner)){
    drawing+=rect(p.x,p.y,p.w,p.h,p.kind==='ambulance'?'#ff8b67':p.kind==='tram'?'#edb75f':p.kind==='fence'?'#a29276':'#6e7466');
  }
  for(const [x,y,d] of M.shadows)drawing+=spot({x,y},d*.76,'#4e7656','#709166');
  for(const a of r.loot){
    if(a.dropped&&count(a.goods))drawing+=spot(a,1.44,'#ef7a60');
    else if(a.open&&count(a.goods))drawing+=spot(a,.83,'#f1e5bf');
  }
  drawing+=title(42,1.46,'Убежище')+title(53,91,r.tram?.ready?'Вагон':'Перрон')+title(6,89,'↑ С');
  drawing+=line([h,...guide.line]);
  const pin=(a,c)=>'<g transform="translate('+X(a.x)+' '+Y(a.y)+')"><path d="M0 0C-1.8-2.2-3.1-3.6-3.1-5.3A3.1 3.1 0 1 1 3.1-5.3Q3.1-3.6 0 0Z" fill="'+c+'" stroke="#102528" stroke-width=".6"/><circle cy="-5.4" r="1" fill="#192a22"/></g>';
  for(const z of r.zombies)if(z.down<0&&dist(z,h)<10&&C.see(r,h,z))drawing+=spot(z,.82,'#e87350');
  drawing+=pin(g.target,'#ffc156');if(r.pin)drawing+=pin(r.pin,'#e0f6ef');
  drawing+=spot(h,2.1,'#83ebd2')+'<path transform="translate('+X(h.x)+' '+Y(h.y)+') rotate('+(-h.a*180/Math.PI)+')" d="M3.3 0L-1.2-1.25 -1.2 1.25Z" fill="#113639"/></svg>';
  return '<div class="mapintro">'+I(guide.icon,23)+'<div><h2>'+esc(guide.title)+'</h2><p>'+esc(guide.hint)+' · '+Math.round(guide.distance)+' м</p></div></div>'+entrances(r,guide)+
    '<button data-do="pin" id="atlas" aria-label="Поставить метку на карте">'+drawing+'</button>'+
    '<div class="legend"><span>Ты</span><span>Цель</span><span>Окно</span><span>Угроза</span></div>'+
    para('Коснись карты, чтобы поставить метку. Пунктир ведёт до выбранного входа или цели.')+
    (r.phase==='play'&&guide.dest.id!=='home'?row('mark','К воротам','home','home'):'')+
    r.loot.filter(a=>a.dropped&&count(a.goods)).map(a=>row('findbag',a.name+' · '+Math.round(dist(a,h))+' м','pack',a.id)).join('')+
    (r.pin?objective(r):'');
}
function storage(r,G){
  const atHome=r.phase==='home';
  const belt=entries(r.belt);
  const compartments=atHome?['bag','stored']:['bag'];
  const keys=compartments.flatMap(k=>entries(r[k]).map(([id])=>k+':'+id));
  const which=keys.includes(G.inspect)?G.inspect:keys[0];
  const [where,id]=(which||'').split(':'),it=item[id];
  function items(k){
    const cards=entries(r[k]).map(([key,n])=>{
      const active=which===k+':'+key;
      return '<button class="pocket '+(active?'active':'')+'" data-do="inspect" data-id="'+k+':'+key+'" aria-label="'+
        item[key].name+' × '+n+'" aria-pressed="'+active+'">'+art(key,63)+'<small>×'+n+'</small></button>';
    });
    return cards.length?'<div class="items">'+cards.join('')+'</div>':para(k==='stored'?'На складе пусто':'Рюкзак пуст');
  }
  function inspect(){
    if(!it)return '';
    const can=!r.task&&['play','loot','home'].includes(r.phase);
    const tools=(it.use&&can?tab(id,'use',({ration:'Съесть',water:'Выпить',coffee:'Выпить',pills:'Принять',band:'Перевязать'})[id],'plus'):'')+
      (atHome?tab(id,where==='stored'?'pack':'store',where==='stored'?'С собой':'На склад',where==='stored'?'pack':'box'):
      can?tab(id,'drop','Оставить','minus'):'');
    return unit(id,it.name+(atHome?' · '+(where==='stored'?'склад':'с собой'):''),it.desc,tools?'<div class="tools">'+tools+'</div>':'','picked');
  }
  return hero(r)+(belt.length?'<div class="belt"><strong>На поясе</strong>'+belt.map(([k])=>'<span>'+art(k,28)+item[k].name+'</span>').join('')+'</div>':'')+
    subtitle('С собой · '+count(r.bag)+' из '+capacity(r))+items('bag')+
    (where==='bag'?inspect():'')+
    (atHome?subtitle('Склад · '+count(r.stored))+items('stored')+(where==='stored'?inspect():''):'')+
    (available(r,'rag')>=2&&!r.task&&['play','home','loot'].includes(r.phase)?row('make','Сшить бинт · 2 ткани','band','band'):'');
}
function loot(r){
  const a=r.loot.find(l=>l.id===r.browse),main=entries(a.goods),n=count(r.bag),max=capacity(r);
  const items=main.map(([id,n])=>unit(id,item[id].name+(n>1?' ×'+n:''),item[id].desc,row('take','Взять','plus',id),'takeone')).join('');
  const bonus={battery:'battery',ambulance:'kit',garage:'fuse',parcel:'fuse',key:'key'}[a.id];
  const taken=bonus&&r.belt[bonus]?unit(bonus,item[bonus].name,'Уже на поясе · место свободно','','mission'):'';
  const story=a.note&&C.notes[a.note]?message(...C.notes[a.note]):'';
  return body('loot','Обыск · время остановлено',a.name,taken+(n===max&&main.length?row('bag','Освободить место','pack'):'')+
    (items||para('Здесь больше ничего нет.'))+story,
    button('bag',n+'/'+max,'pack','mini')+(main.length&&n<max?action('take','Взять всё','plus'):action('close','Дальше','next')),'close');
}
function home(r){
  const log=r.returned,doc=r.flags.doctor;
  const text=doc?(r.flags.teacher?'Марта и Лев дома':'Марта дома'):(r.flags.radio?'Рация работает':'Рация без питания');
  let recent='';
  if(log?.news?.length){
    const n=r.journal[0];recent='<div class="news">'+I('radio',24)+'<strong>'+esc(log.news.at(-1))+'</strong></div>'+(n?message(n.title,n.body):'');
  }
  const pick=r.trick||'ear';
  const tricks=!r.flags.radio?'':'<div class="styles">'+subtitle('Приём Фила · выбери один')+
    '<div>'+Object.entries(C.tricks).map(([id,it])=>'<button data-do="trick" data-id="'+id+'" aria-pressed="'+(pick===id)+'">'+I(it.icon,22)+it.name+'</button>').join('')+
    '</div>'+para(C.tricks[pick].desc)+'</div>';
  const unseen=log?.stealth?'<div class="quiet">'+I('eyeOff',20)+'Тебя не заметили · +1 банка</div>':'';
  return body('home','День '+C.day(r)+' · '+time(r.clock),'Убежище',recent+unseen+hero(r)+tricks+
    '<div class="tiles">'+row('storehouse','Склад','box')+row('build','Мастерская','build')+row('diary','Записи','diary')+row('map','Карта','map')+'</div>'+
    (doc&&(r.hero.hp<100||r.hero.bleed)?action('heal','К Марте · вылечиться','kit'):'')+
    row('sleep','До утра · вода и консервы','bed')+
    para('Запасные вещи сложены на склад.'+(recent?'':' '+text+'.'))+
    (r.up.bench?para('За ночь соберётся вода.'):'')+
    objective(r)+row('settings','Настройки','parts'),action('leave','Выйти за ворота','next'),'leave');
}
function workshop(r){
  const list=Object.entries(C.builds).sort(([a],[b])=>+!!r.up[a]-!!r.up[b]).map(([id,b])=>{
    const can=Object.entries(b.cost).every(([i,n])=>available(r,i)>=n),done=r.up[id];
    const need='<div class="price">'+entries(b.cost).map(([k,n])=>'<span class="'+(available(r,k)<n?'red':'mint')+'">'+
      I(k,16)+'<b>'+available(r,k)+'/'+n+'</b></span>').join('')+'</div>';
    return '<article class="upgrade '+(done?'made':can?'ready':'')+'">'+art(b.icon,79)+'<h2>'+b.name+'</h2>'+para(b.desc)+
      (done?'<small>'+I('check',16)+'Готово</small>':need+(can?row('craft','Сделать','build',id):button('supplies','Материалы','search','minor',id)))+'</article>';
  }).join('');
  return body('build','Убежище · готово '+Object.keys(r.up).length+' из 6','Мастерская',
    '<div class="shoplist">'+list+'</div>'+para('Материалы со склада и из рюкзака идут в дело вместе.'),row('back','В убежище','back'));
}
function supplies(r,G){
  const upgrade=C.builds[G.building];
  const needed=entries(upgrade.cost).filter(([id,n])=>available(r,id)<n);
  const places=needed.map(([id,n])=>{
    const piles=r.loot.filter(a=>a.goods[id]>0).sort((a,b)=>dist(r.hero,a)-dist(r.hero,b));
    if(!piles.length)return unit(id,item[id].name,'Запасы исчерпаны. Загляни за утренним грузом после сна.');
    const a=piles[0],building=C.room(a);
    const where=(building?building.name+' · ':'')+a.name;
    return unit(id,'Нужно ещё '+(n-available(r,id))+' · '+item[id].name,where+' · '+a.goods[id]+' шт.',
      row('supplyPin','Отметить','pin',a.id));
  }).join('');
  return body('supplies','Мастерская',upgrade.name,costs(upgrade.cost,r)+places,row('back','Назад','back'));
}

const feature=(key,on,label,t)=>'<button data-do="'+(key==='new'?'chooseHard':'toggle')+'" class="setting" data-id="'+key+'" role="switch" aria-checked="'+!!on+'"><div><h2>'+label+'</h2><p>'+t+'</p></div><i class="switch"></i></button>';
function record(r){
  const n=r.stats;
  return '<div class="record">'+[[n.quiet,'Тихо'],[n.kills,'Побед'],[n.search,'Обысков'],[n.pairs,'Пар подряд']].map(([value,label])=>'<div><strong>'+value+'</strong><small>'+label+'</small></div>').join('')+'</div>';
}
function details(r,G,k){
  const s=r.settings,g=C.goal(r),d=C.day(r),clock='День '+d+' · '+time(r.clock),h=r.hero;
  switch(k){
    case 'map':return body(k,clock,'Северный район',atlas(r),(r.pin?row('track','Снять метку','close'):row('diary','Записи','diary'))+action('back','Готово','check'));
    case 'bag':case 'storehouse':return body(k,clock,k==='storehouse'?'Склад':'Рюкзак',storage(r,G),action('back','Готово','check'));
    case 'supplies':return supplies(r,G);
    case 'build':return workshop(r);
    case 'home':return home(r);
    case 'loot':return loot(r);
    case 'diary':return body(k,'Записки · найдено '+r.notes.length+' из '+Object.keys(C.notes).length,'Полевой журнал',
      objective(r)+row('map','Смотреть карту','map')+
      (r.flags.radio&&r.survivors.teacher.state==='wait'&&!r.tram?unit('person','Человек в школе','За банку консервов Лев отключит сирену у путей. Придёт вдвое меньше ходоков.',row('mark','Отметить школу','pin','teacher')):'')+
      (r.journal.length?subtitle('Записи')+r.journal.map(m=>message(time(m.time)+' · '+m.title,m.body)).join(''):para('Записки из домов и разговоры по рации появятся здесь.'))+
      subtitle('За смену')+record(r)+para('Пройдено '+Math.round(r.stats.meters)+' м · Осмотрено зданий '+Object.keys(r.visited).length+' из 9.')+
      para('Возвращений без тревоги '+(r.stats.undetected||0)+'. Если тебя не заметят за всю вылазку к новой находке, дома получишь банку.'),row('back','Назад','back'));
    case 'training':{
      const a=G.lesson,help=!a.done?a.body:a.miss?(r.stats.kills?'Второй вырвался. Попробуй нажать на следующий круг пораньше.':'Коснись круга, пока горит его ободок.'):
        a.i===0?'Оба повержены. Теперь попробуй остановить громилу.':
        a.i===1?'Громила повержен. В тихом захвате достаточно одного касания.':'Получилось! Попробуй ещё один приём.';
      return body(k,'Тренировка · '+(a.i+1)+' из '+a.count,a.title,para(help),
        row('rejoin','К игре','home')+(!a.done?action('begin','Начать','play'):a.miss?
          action('lessonRetry','Повторить','play'):action('lessonNext',a.i===a.count-1?'Ещё круг':'Дальше','next')),'');
    }
    case 'learn':return body(k,'Памятка Фила','Как выжить',row('lesson','Попробовать приёмы','fist')+[
      ['sneak','Веди пальцем','Начни движение в любом месте. Крадись у ходоков, иди шагом на свободной улице, беги от стаи. Бег слышен издалека.'],
      ['eyeOff','Исчезни из виду','Избегай оранжевого сектора. После погони сверни за угол и смени направление. В кустах присядь, стекло обходи.'],
      ['ear','Прислушайся','В режиме «Тихо» остановись на секунду у стены. Значок уха подскажет, с какой стороны слышны шаги. В дождь звук тише.'],
      ['jar','Вымани из прохода','Нажми банку и подержи палец на дороге. Значок покажет, кто услышит звон. Отпусти палец и крадись, пока ходоки отвлечены. Для отмены верни палец к Филу.'],
      ['noise','Сигнализация','У машины можно включить сигнал с задержкой в 3 секунды. Если за тобой гонятся, сначала скройся с глаз.'],
      ['fist','Один или двое','Подкрадись со спины и нажми «Тихо снять». В крупном плане коснись светлого круга. Для двоих и громилы нужно два касания подряд. Быстрый ответ вернёт силы.'],
      ['push','Если окружили','Оттолкни стаю и уходи. Чтобы начать схватку, придётся отделить одного или двоих.'],
      ['window','Второй вход','У каждого здания есть окно сбоку. Зомби через него не лезут. Закрой за собой дверь и укрепи её доской изнутри.'],
      ['search','Обыск','Остановись рядом и нажми «Обыскать». Движение прервёт поиск. Ускорение шумит. Важные вещи сами попадут на пояс.'],
      ['home','До ворот','Склад, постройки и спасённые люди останутся. Если упадёшь, сумка останется на улице. Её можно забрать. В режиме одной жизни придётся начать заново.']
    ].map(a=>unit(...a)).join('')+para('Клавиатура · WASD или стрелки, 1–3 темп, пробел действие и касание, Q второе действие, F толчок, R банка, M карта, B рюкзак, Esc пауза.'),row('back','Понятно','check'));
    case 'settings':return body(k,'До ворот · Ночная смена','Настройки',
      feature('mute',s.mute,'Без звука','Шаги, шум улицы и музыка.')+
      feature('vibrate',s.vibrate,'Вибрация','На устройствах с поддержкой вибрации.')+
      feature('slow',s.slow,'Больше времени','На 65% дольше для каждого касания.')+
      feature('calm',s.calm,'Спокойная камера','Меньше движения и вспышек в схватках.')+
      feature('low',s.low,'Лёгкая графика','Уменьшает разрешение и убирает тени.')+
      row('learn','Как выжить','eye')+
      (G.preview?row('rejoin','К моей смене','home'):button('unlock','Открыть всё','key','minor dashed'))+
      row('new',G.preview?'Новая пробная смена':'Сбросить прогресс','next')+
      '<a class="btn minor" href="classic.html">'+I('radio',19)+'Прежняя игра · 0.4</a>'+
      row('dev','Для проверки','parts')+
      para(G.preview?'Пробная смена. Твоя игра хранится отдельно.':'Игра сохраняется на этом устройстве. Пробную смену можно отключить в любой момент.'),row('back','Назад','back'));
    case 'new':return body(k,'Сначала','Новая смена',unit('time','Начать заново?',G.preview?'Сначала начнётся только пробная смена.':'Старая смена на этом устройстве будет заменена. Сохранение версии 0.4 останется отдельно.')+
      feature('new',G.newHard,'Одна жизнь','После гибели нельзя будет вернуться за сумкой.'),row('back','Отмена','back')+action('start','Начать','next'));
    case 'dead':{
      const why={claw:'Стая настигла Фила',miss:'Не удалось вырваться',bleed:'Фил потерял много крови',hunger:'Закончились силы'};
      const lost=r.loot.find(a=>a.id===r.lastBag);
      return body(k,clock,why[r.why]||'Фил упал',record(r)+
        (s.hard?unit('time','Одна жизнь','Смена окончена. Попробуй другой путь.'):unit('home','Ворота рядом','Ты очнёшься у ворот. В домах всё останется как было.'))+
        (!s.hard&&lost?subtitle('Сумка осталась на улице')+costs(lost.goods)+row('map','Показать на карте','map'):'')+row('learn','Как выжить','eye'),
        s.hard?action('new','Ещё смена','play'):action('retry','Очнуться у ворот','home'),'');
    }
    case 'won':{
      const rescued=['Фил',...(r.flags.doctor?['Марта']:[]),...(r.flags.teacher?['Лев']:[])];
      return body(k,'Северная линия · '+time(r.clock),'Вагон тронулся',unit('tram','Следующая — за городом',r.flags.teacher?'По рации слышен Лев. «На этот раз все успели».':'Огни домов остаются за спиной. Где-то у школы ещё горит свет.','','mission')+
        subtitle('Спаслись')+para(rescued.join(' · '))+record(r)+para('Дней в районе '+d+' · Записок найдено '+r.notes.length+' из 6.')+
        row('diary','Полевой журнал','diary')+row('new','Начать заново','play'),action('stay','Вернуться в район','home'),'');
    }
    case 'dev':return body(k,'Версия 0.5','Проверка',para('Скорость ×'+G.speed+' · '+Math.round(r.real)+' с · '+r.seed)+
      '<div class="tiles">'+[.5,1,2,4].map(v=>row('speed','×'+v,'time',v)).join('')+'</div>'+
      row('god','Бессмертие '+(G.invincible?'вкл.':'выкл.'),'shield')+
      row('bot',G.bot?'Остановить бота':'Автопилот','play','careful')+
      (!G.bot?'<div class="tools">'+tab('ghost','bot','Обход','sneak')+tab('family','bot','Спасти обоих','person')+'</div>':'')+
      (G.preview?row('rejoin','К моей смене','home'):'')+
      button('unlock','Открыть всё','key','minor dashed')+para('Пробные сцены, бессмертие и автопилот не меняют твою смену.')+
      '<div class="tiles">'+[['pair','Двое'],['heavy','Громила'],['room','Магазин'],['rain','Дождь'],['station','Перрон'],['home','Убежище']].map(([id,t])=>row('peek',t,'play',id)).join('')+'</div>',row('back','Назад','back'));
  }
  throw Error('Нет экрана '+k);
}
function view(r,G,k){
  switch(k){
    case 'pause':return body(k,G.preview?'Пробная смена':'До ворот · Ночная смена','Пауза',(G.preview?row('rejoin','К моей смене','home'):'')+
      row('map','Карта района','map')+row('bag','Рюкзак','pack')+row('diary','Записи','diary')+
      row('learn','Как выжить','eye')+row('settings','Настройки','parts'),action('resume','Продолжить','play'),'resume');
    default:return details(r,G,k);
  }
}
return {view};
})();
