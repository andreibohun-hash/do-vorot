// Листы смены. Подписи описывают решения, точные названия остаются у всех элементов управления.
const Sheets=(()=>{
'use strict';
const C=Shift,I=glyph,{CFG,item,clamp,dist,count,capacity,available}=C;
const esc=s=>Interface.esc(s),time=s=>Interface.time(s);
function button(key,title,i='',cls='',id='',disabled=false,label=''){
  return '<button data-do="'+key+'"'+(id!==''?' data-id="'+esc(id)+'"':'')+' class="btn '+cls+'"'+
    (label?' aria-label="'+esc(label)+'" title="'+esc(label)+'"':'')+(disabled?' disabled':'')+'>'+
    (i?I(i,cls.includes('sign')?25:21):'')+(title?'<span>'+title+'</span>':'')+'</button>';
}
const action=(k,t,i,id='',off=false,label='')=>button(k,t,i,'major',id,off,label);
const row=(k,t,i,id='',off=false,label='')=>button(k,t,i,'minor',id,off,label);
const sign=(k,t,i,id='',off=false)=>button(k,'',i,'sign',id,off,t);
const tab=(id,k,t,i,off=false)=>button(k,t,i,'short',id,off);
const stamps={bag:'pack',storehouse:'box',diary:'diary',map:'map',loot:'search',home:'home',build:'build',arms:'bat',
  pause:'pause',settings:'settings',medic:'kit',aidIntro:'kit',dead:'wound',won:'tram',training:'finish',hush:'radio',
  spar:'strike',sparResult:'strike',learn:'diary',new:'retry',dev:'parts',supplies:'parts'};
function body(k,pre,t,inside,feet='',close='back',dock=''){
  return '<section class="paper '+k+'" role="dialog" aria-modal="true" aria-labelledby="sheetTitle">'+
    '<header>'+I(stamps[k]||'radio',28,'stamp')+'<div>'+(pre?'<small>'+pre+'</small>':'')+'<h1 id="sheetTitle">'+t+'</h1></div>'+
    (close?'<button class="tool" data-do="'+close+'" aria-label="Закрыть">'+I('close',21)+'</button>':'')+
    '</header><div class="content" data-scroll>'+inside+'</div>'+dock+(feet?'<footer>'+feet+'</footer>':'')+'</section>';
}
const subtitle=t=>'<h3>'+t+'</h3>';
const para=t=>'<p>'+t+'</p>';
const entries=bag=>Object.entries(bag).filter(([,n])=>n>0);
const costs=(cost,r=null)=>'<div class="cost">'+entries(cost).map(([id,n])=>'<span class="'+(r&&available(r,id)<n?'red':'')+'">'+I(id,17)+item[id].name+' '+(r?available(r,id)+'/':'')+n+'</span>').join('')+'</div>';

const unit=(i,title,note,tools='',cls='')=>'<article class="unit '+cls+'"><div class="topline"><b class="tile">'+art(i,44)+'</b><div><h2>'+title+'</h2>'+(note?para(note):'')+'</div></div>'+tools+'</article>';
const message=(name,text)=>'<blockquote><strong>'+esc(name)+'</strong>'+esc(text)+'</blockquote>';
const hero=(r)=>{
  const h=r.hero;
  return '<div class="health">'+[['hp','Здоровье'],['energy','Силы'],['food','Сытость'],['water','Вода']].map(([id,name])=>
    '<div class="'+id+'">'+I(id==='food'?'ration':id,16)+'<b>'+Math.ceil(h[id])+'</b><small>'+name+'</small><u><i style="width:'+clamp(h[id],0,100)+'%"></i></u></div>').join('')+'</div>'+
    (h.bleed?'<p class="red">Рана кровоточит. Используй бинт или лекарства.</p>':'');
};
function objective(r){
  const g=C.goal(r);
  const text=r.survivors.teacher.state==='follow'?'Иди вместе со Львом до ворот. Он отключит сирену у перрона.':
    g.i===1?(r.belt.battery?'Подойди к воротам. Рация заработает, когда ты вернёшься в укрытие.':'Рация села. В магазине на прилавке с фруктами остался аккумулятор. Принеси его к воротам.') :
    g.i===2?(r.survivors.marta.state==='follow'?'Иди вместе с Мартой до ворот. Оставляй ей проход.':r.belt.kit?'Марта прячется в аптеке. Отнеси ей сумку.':'Сумка врача осталась у скорой. Найди её и помоги Марте вернуться из аптеки.'):
    g.i===3?(r.belt.fuse?'Подкрадись к рубильнику на подстанции. Дождись кнопки «Тихий пуск», чтобы обойтись без сирены.':'Нужна плавкая вставка. В автосервисе людно. Загляни на почту, если там слишком опасно.'):
    g.i===4?'Седьмая квартира у путей. Проверь письменный стол, там ключ от кабины.':
    g.i===5?(r.tram?(r.tram.ready?'Вагон прибыл. У перрона нажми '+I('tram',20)+'.':'Уведи стаю от перрона. Возвращайся, когда приедет вагон.'):'У перрона гудок соберёт стаю рядом с тобой. Или обыщи кассу, затаись и вызови вагон по рации. Гудок прозвучит вдалеке.'):
    'Линия открыта. Найди остальные записи и выживших.';
  const choices=g.i===5&&!r.tram?'<div class="tools">'+tab('siding','mark','К кассе','radio')+tab('tram','mark','К путям','tram')+'</div>':g.i===3&&!r.belt.fuse?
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
  const rotate=(a,x,y,body)=>'<g transform="rotate('+X(-a*180/Math.PI)+' '+X(x)+' '+Y(y)+')">'+body+'</g>';
  const stroke=(list,w,c,d='')=>'<polyline points="'+list.filter((a,i)=>!(i%3)||i===list.length-1)
    .map(([x,y])=>X(x)+','+Y(y)).join(' ')+'" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-dasharray="'+(d||'none')+'"/>';
  const rect=(x,y,w,d,c,b='none',s=.27)=>'<rect x="'+X(x)+'" y="'+Y(y+d)+'" width="'+w+'" height="'+d+'" fill="'+c+'" stroke="'+b+'" stroke-width="'+s+'"/>';
  const spot=(a,r,c,b='#122224')=>'<circle cx="'+X(a.x)+'" cy="'+Y(a.y)+'" r="'+r+'" fill="'+c+'" stroke="'+b+'" stroke-width=".37"/>';
  const title=(x,y,t,c='#e1ddc2')=>'<text x="'+X(x)+'" y="'+Y(y)+'" text-anchor="middle" fill="'+c+'" stroke="#182d2d" stroke-width=".85" paint-order="stroke" font-size="3.15" font-weight="950">'+t+'</text>';
  const line=arr=>'<polyline points="'+arr.map(a=>X(a.x)+','+Y(a.y)).join(' ')+'" fill="none" stroke="#ffcd75" stroke-width=".62" stroke-linecap="round" stroke-dasharray=".68 1.4"/>';
  let drawing='<svg viewBox="0 0 84 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">';
  drawing+=rect(0,0,84,96,'#2c4841');
  for(const a of M.paths)drawing+=stroke(a,1.56,'#607264');
  for(const a of M.roads)drawing+=stroke(a.line,a.w+1,'#66776a');
  for(const a of M.roads)drawing+=stroke(a.line,a.w,'#192e33');
  for(const a of M.roads)if(a.w>5)drawing+=stroke(a.line,.2,'#89908a','1 2.4');
  drawing+=stroke(M.canal,M.channel+.78,'#b1ac85')+stroke(M.canal,M.channel,'#397e92')+stroke(M.canal,.21,'#84bbc0','1.8 2.41');
  for(const b of M.bridges){
    drawing+=rect(b.x-b.w*.5,b.y-3.05,b.w,6.1,b.walk?'#bd9861':'#253539');
    for(const s of [-1,1])drawing+=rect(b.x+(b.w*.5-.16)*s-.126,b.y-3,.252,6,'#ffe8b1');
  }
  for(const x of [40.7,43.3])drawing+=rect(x,82,.35,14,'#738474');
  const short={flat:'Кв. 7',power:'Ток',cafe:'Кафе',garage:'Сервис',laundry:'Стирка',shop:'Магазин'};
  for(const p of M.rooms){
    const dark=r.visited[p.id];
    drawing+=rotate(p.theta,p.cx,p.cy,
      rect(p.x,p.y,p.w,p.h,dark?'#254238':'#46584d',dark?'#64b6a0':'#aea98a',.43)+
      rect(p.cx-1.6,p.y-.5,3.2,1.1,'#eab368')+rect(p.wx-.65,p.cy-1.53,1.3,3.06,'#91d7ce'));
    drawing+=title(p.cx,p.cy-1,short[p.id]||p.name,dark?'#a2e8c7':'#f6ebc9');
  }
  for(const p of M.props.filter(o=>!o.owner)){
    drawing+=rotate(p.angle,p.x0,p.y0,rect(p.x,p.y,p.w,p.h,p.kind==='ambulance'?'#ff8b67':p.kind==='tram'?'#edb75f':p.kind==='fence'?'#a29276':'#6e7466'));
  }
  for(const [x,y,d] of M.shadows)drawing+=spot({x,y},d*.76,'#4e7656','#709166');
  for(const a of r.loot){
    if(a.dropped&&C.contents(a))drawing+=spot(a,1.44,'#ef7a60');
    else if(a.open&&C.contents(a))drawing+=spot(a,.83,a.weapons?.length?'#ffae5d':'#f1e5bf');
  }
  drawing+=title(42,1.46,'Убежище')+title(53,91,r.tram?.ready?'Вагон':'Перрон')+title(6,89,'↑ С');
  drawing+=line([h,...guide.line]);
  const pin=(a,c)=>'<g transform="translate('+X(a.x)+' '+Y(a.y)+')"><path d="M0 0C-1.8-2.2-3.1-3.6-3.1-5.3A3.1 3.1 0 1 1 3.1-5.3Q3.1-3.6 0 0Z" fill="'+c+'" stroke="#102528" stroke-width=".6"/><circle cy="-5.4" r="1" fill="#192a22"/></g>';
  for(const z of r.zombies)if(z.down<0&&dist(z,h)<10&&C.see(r,h,z))drawing+=spot(z,.82,'#e87350');
  drawing+=pin(g.target,'#ffc156');if(r.pin)drawing+=pin(r.pin,'#e0f6ef');
  drawing+=spot(h,2.1,'#83ebd2')+'<path transform="translate('+X(h.x)+' '+Y(h.y)+') rotate('+(-h.a*180/Math.PI)+')" d="M3.3 0L-1.2-1.25 -1.2 1.25Z" fill="#113639"/></svg>';
  return '<div class="mapintro">'+I(guide.icon,23)+'<div><h2>'+esc(guide.title)+'</h2><p>'+esc(guide.hint)+' · '+Math.round(guide.distance)+' м</p></div></div>'+entrances(r,guide)+
    (g.i===5&&!r.tram?objective(r):'')+
    '<button data-do="pin" id="atlas" aria-label="Поставить метку на карте">'+drawing+'</button>'+
    '<div class="legend"><span>Ты</span><span>Цель</span><span>Окно</span><span>Угроза</span></div>'+
    para('Коснись карты, чтобы поставить метку. Пунктир ведёт к цели. Через канал есть четыре моста.')+
    (r.phase==='play'&&guide.dest.id!=='home'?row('mark','К воротам','home','home'):'')+
    r.loot.filter(a=>a.delivery&&C.contents(a)).map(a=>row('mark',a.name+' · '+Math.round(dist(a,h))+' м','pack',a.id)).join('')+
    r.loot.filter(a=>a.dropped&&C.contents(a)).map(a=>row('findbag',a.name+' · '+Math.round(dist(a,h))+' м','pack',a.id)).join('')+
    (r.pin&&!(g.i===5&&!r.tram)?objective(r):'');
}
function handTools(r){
  const [a,b]=r.arms,w=C.weapon(r);
  return '<button class="handTools" data-do="arms"><b class="tile">'+art(w.id,47)+'</b>'+
    '<span><strong>'+w.name+(a?' · '+a.left+'/'+w.life:'')+'</strong><small>'+
    (b?'В запасе · '+C.weapons[b.id].name:r.phase==='home'?'Запас и восстановление':'Оружие · запас свободен')+
    (r.ammo?' · '+r.ammo+' зар.':'')+'</small></span>'+I('right',18)+'</button>';
}
function quickSupplies(r){
  if(r.task||r.hero.swing)return '';
  const row=[['water','water','Выпить'],['ration','food','Поесть']].map(([id,k,t])=>{
    const n=available(r,id);return n&&r.hero[k]<99?button('quickUse',t+' ×'+n,id,'short',id):'';
  }).join('');
  return row?'<div class="tools">'+row+'</div>':'';
}
function weaponCard(r,a,place){
  const slot=place==='active'?'В руке':place==='reserve'?'Запас':place==='rack'?'В убежище':'';
  const w=C.weapons[a.id],isHome=r.phase==='home',held=['reserve','active'].includes(place),max=CFG.melee;
  const durability=Math.round(100*a.left/w.life);
  const title=(slot?slot+' · ':'')+w.name;
  const busy=r.hero.swing||r.task;
  const hp='<div class="durability '+(durability<26?'worn':'')+'"><u><i style="width:'+durability+'%"></i></u><small>'+a.left+' / '+w.life+(w.ranged?' · заряды '+r.ammo:'')+'</small></div>';
  const main=!held?tab(a.uid,'takeArm',r.arms[1]?'Обменять':'В руку','switchArm'):place==='reserve'?tab(a.uid,'switchArm','В руку','switchArm'):'';
  const mayRepair=isHome&&a.left<w.life;
  const line=mayRepair?'<div class="mend">'+button('mend','Восстановить до '+Math.min(w.life,a.left+Math.ceil(max.repair*w.life))+' · '+max.parts+' дет.', 'parts','short',a.uid,available(r,'parts')<max.parts)+'</div>':'';
  const off=isHome&&held?tab(a.uid,'shelve','На стену','home'):'';
  const swap=!held&&r.arms[1]?para((isHome?'На стену':'Здесь')+' взамен · '+C.weapon(r).name.toLowerCase()):'';
  return unit(w.id,title,w.hint,hp+swap+(!busy&&(main||off)?'<div class="tools">'+main+off+'</div>':'')+line,place==='active'?'equipped':'');
}
function arms(r){
  const [a,b]=r.arms,home=r.phase==='home',busy=r.hero.swing||r.task;
  const right=a?weaponCard(r,a,'active'):unit('bare','Кулаки',C.weapons.bare.hint);
  const spare=b?weaponCard(r,b,'reserve'):para('Запасное место свободно.');
  const wall=home?subtitle('На стене · '+r.rack.length+'   /   Детали · '+available(r,'parts'))+
    (r.rack.length?r.rack.map(a=>weaponCard(r,a,'rack')).join(''):para('Оставь здесь запас. После гибели сможешь взять его дома.')):'';
  return body('arms',home?'Убежище':'С собой','Оружие',
    (busy?para('Закончи действие, чтобы сменить оружие.'):'')+right+spare+wall+
    para('Попадания изнашивают оружие. При поломке Фил возьмёт запасное. Если погибнет, снаряжение останется вместе с сумкой.'),action('back','Готово','check'));
}
function storage(r,G,k,clock){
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
        item[key].name+' × '+n+'" aria-pressed="'+active+'">'+art(key,28)+'<span>'+esc(item[key].name)+'</span><small>×'+n+'</small></button>';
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
  const contents=hero(r)+quickSupplies(r)+handTools(r)+(belt.length?'<div class="belt"><strong>На поясе</strong>'+belt.map(([k])=>'<span>'+art(k,28)+item[k].name+'</span>').join('')+'</div>':'')+
    subtitle('С собой · '+count(r.bag)+' из '+capacity(r))+items('bag')+
    (atHome?subtitle('Склад · '+count(r.stored))+items('stored'):'')+
    (available(r,'rag')>=2&&!r.task&&['play','home','loot'].includes(r.phase)?row('make','Сшить бинт · 2 ткани','band','band'):'');
  return body(k,clock,k==='storehouse'?'Склад':'Рюкзак',contents,action('back','Готово','check'),'back',inspect());
}
function loot(r){
  const a=r.loot.find(l=>l.id===r.browse),main=C.lootOrder(r,a).filter(k=>a.goods[k]>0).map(k=>[k,a.goods[k]]),n=count(r.bag),max=capacity(r);
  const items=main.map(([id,n])=>unit(id,item[id].name+(n>1?' ×'+n:''),item[id].desc,row('take','Взять','plus',id),'takeone')).join('');
  const bonus={battery:'battery',ambulance:'kit',garage:'fuse',parcel:'fuse',key:'key'}[a.id];
  const taken=bonus&&r.belt[bonus]?unit(bonus,item[bonus].name,'Уже на поясе · место свободно','','mission'):'';
  const story=a.note&&C.notes[a.note]?message(...C.notes[a.note]):'';
  const arms=(a.weapons||[]).map(o=>weaponCard(r,o,'loot')).join('');
  const canTake=main.some(([id])=>id==='ammo'?r.ammo<CFG.melee.maxAmmo:n<max);
  const spare=arms&&!r.arms[1];
  const space=main.reduce((sum,[id,q])=>sum+(id==='ammo'?0:q),0);
  const fits=n+space<=max&&r.ammo+(a.goods.ammo||0)<=CFG.melee.maxAmmo&&
    (a.weapons?.length||0)<=r.arms.filter(arm=>!arm).length;
  const quiet=a.quiet&&a.extra&&a.goods[a.extra]?'<div class="quiet">'+I('eyeOff',18)+'За тишину · '+item[a.extra].name.toLowerCase()+' +1</div>':'';
  return body('loot','Обыск · время остановлено',a.name,taken+quiet+(n===max&&main.some(([k])=>k!=='ammo')?row('bag','Освободить место','pack'):'')+
    (arms||items?arms+items:para('Здесь больше ничего нет.'))+story,
    button('bag',n+'/'+max,'pack','mini')+(canTake||spare?
      fits?action('takeGo','Взять и идти','next'):action('take','Взять что влезет','plus'):action('close','Дальше','next')),'close');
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
  const report=log&&(log.evaded||log.finds)?para([log.evaded?'Ушёл от погони · '+log.evaded:'',log.finds?'Находки за тишину · '+log.finds:''].filter(Boolean).join('     ')):'';
  return body('home','День '+C.day(r)+' · '+time(r.clock),'Убежище',recent+unseen+report+hero(r)+quickSupplies(r)+handTools(r)+tricks+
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
  const rows=[[n.evaded,'Ушёл от погони'],[n.finds,'Находки за тишину'],[n.search,'Обыски'],[n.kills,'Победы в бою']];
  return '<div class="record">'+rows.map(([value,label])=>'<div><small>'+label+'</small><strong>'+value+'</strong></div>').join('')+'</div>';
}
function escapeResult(r,title){
  const via=r.tram?.via,won=r.phase==='won';
  const result=won?(via==='booth'?unit('radio','Гудок по рации','Стая пошла к дальнему концу путей. Попробуй вызвать вагон прямо у перрона.'):
    unit('tram','Гудок у перрона','Теперь попробуй вызвать вагон по рации. Её можно найти в кассе.')):
    unit('eyeOff','Ещё один путь',via==='booth'?'Пережди гудок за кассой. К вагону можно идти, когда путь свободен.':
      'Остановись за кассой в режиме '+I('sneak',20)+'. Обыщи её без спешки и снова затаись.');
  return body(r.phase,'Конечная · Пробная смена',title,result+record(r),
    row('escapeDrill','Ещё раз','play')+action('rejoin','К моей смене','home'),'');
}
function aidResult(r){
  const safe=r.flags.doctor,dead=r.phase==='dead',quiet=r.loot.find(l=>l.id==='ambulance').quiet;
  const title=safe?'Марта в безопасности':dead?'Фил не дошёл':'Марта осталась в аптеке';
  const report=safe?
    unit('kit',r.stats.kills?'Вместе до ворот':'Ни одного убийства',quiet?'Тихий обыск принёс лишнюю находку.':'В аптеке больше никого нет. Марта у ворот.'):
    unit('jar','Оставь себе путь назад',dead?'Отведи стаю от машины банкой. Если двое подошли вплотную, сначала оттолкни их.':'Забери сумку у машины, зайди в аптеку и поговори с Мартой.');
  return body(r.phase,'У скорой · '+Math.round(r.real)+' с',title,report+record(r),
    row('aidDrill','Ещё раз','play')+action('rejoin','К моей смене','home'),'');
}
// Последовательность читается слева направо. Для жестов берём фактические шаги из созданной сцены.
function steps(list,kind=''){
  return '<div class="steps '+kind+'">'+list.map(([icon,label,angle=0],n)=>{
    const hand=icon==='hand'||icon==='hold',swipe=icon==='swipe';
    const img=kind==='route'?art(icon,64):swipe?I('next',32):I(icon,kind==='hideout'?28:31);
    return '<div role="img" aria-label="'+label+'" class="step '+icon+'" style="--step:'+n+';--direction:'+angle+'deg">'+
      '<b>'+img+'</b>'+(hand||swipe?'<i></i>':'')+'</div>';
  }).join(I('right',17,'through'))+'</div>';
}
const tip=(motion,line)=>'<div class="tip">'+motion+'<strong>'+line+'</strong></div>';
const startDrill=()=>sign('rejoin','К моей смене','home')+action('begin','Начать','play');
const kitTip={
  bat:['crowd','×2'],pan:['star','Оглушает'],axe:['time','Мощный замах'],flare:['noise','Вспышка']
};
function spar(r){
  const w=C.weapon(r),[symbol,effect]=kitTip[w.id];
  const choices=Object.keys(kitTip).map(id=>
    '<button data-do="sparKit" data-id="'+id+'" aria-pressed="'+(w.id===id)+'" aria-label="'+C.weapons[id].name+'">'+
      art(id,57)+(w.id===id?I('check',16,'pickedKit'):'')+'</button>').join('');
  return body('spar',I('crowd',17)+' 6','Драка у ворот','<div class="sparChoice">'+choices+'</div>'+
    '<div class="kitRead" aria-live="polite"><strong>'+w.name+'</strong>'+I(symbol,19)+effect+
    '<i class="pull" role="img" aria-label="Удерживай удар и тяни палец назад">'+I(w.ranged?'aim':'strike',25)+I('hand',25)+I('next',16)+'</i></div>',startDrill(),'');
}
function training(r,G){
  const a=G.lesson,summary=a.i<2?(a.i+1)+' / 2':(a.i-1)+' / 4';
  const pattern=steps(a.shots.map(({gesture,direction,touch})=>{
    if(gesture==='tap')return ['hand','Коснись'];
    if(gesture==='hold')return ['hold','Удерживай'];
    const right=touch.x<.5;
    return ['swipe',direction==='down'?'Вниз':direction==='up'?'Вверх':right?'Вправо':'Влево',
      direction==='down'?90:direction==='up'?-90:right?0:180];
  }),'trainingPath');
  const next=G.lesson.i===a.count-1?'Ещё круг':'Дальше';
  const result=!a.done?'':a.miss?tip(I('noise',24,'red'),r.stats.kills?'Второй вырвался':'Срыв · шум'):
    tip(I('check',24,'mint'),a.i===a.count-1?'Все серии!':a.i===0?'Оба повержены':'Получилось!');
  return body('training',summary,a.title,pattern+result,sign('rejoin','К моей смене','home')+
    (!a.done?action('begin','Начать','play'):a.miss?action('lessonRetry','Повторить','retry'):action('lessonNext',next,'next')),'');
}
function details(r,G,k){
  const s=r.settings,g=C.goal(r),d=C.day(r),clock='День '+d+' · '+time(r.clock),h=r.hero;
  switch(k){
    case 'map':return body(k,clock,C.district(r.hero),atlas(r),(r.pin?row('track','Снять метку','close'):row('diary','Записи','diary'))+action('back','Готово','check'));
    case 'bag':case 'storehouse':return storage(r,G,k,clock);
    case 'arms':return arms(r);
    case 'supplies':return supplies(r,G);
    case 'build':return workshop(r);
    case 'home':return r.drill==='ambulance'?aidResult(r):home(r);
    case 'aidIntro':return body(k,I('crowd',17)+' 12','У скорой',
      steps([['kit','Сумка врача'],['marta','Марта в аптеке'],['home','Вместе до ворот']],'route')+
      tip('<i class="toss">'+I('throw',27)+I('next',17)+I('aim',23)+I('hand',23)+'</i>','Отвлеки стаю'),startDrill(),'');
    case 'loot':return loot(r);
    case 'diary':return body(k,'Записки · найдено '+r.notes.length+' из '+Object.keys(C.notes).length,'Полевой журнал',
      objective(r)+row('map','Смотреть карту','map')+
      (r.flags.radio&&r.survivors.teacher.state==='wait'&&!r.tram?unit('person','Человек в школе','За банку консервов Лев отключит сирену у путей. Придёт вдвое меньше ходоков.',row('mark','Отметить школу','pin','teacher')):'')+
      (r.journal.length?subtitle('Записи')+r.journal.map(m=>message(time(m.time)+' · '+m.title,m.body)).join(''):para('Записки из домов и разговоры по рации появятся здесь.'))+
      subtitle('За смену')+record(r)+
      para('Стаи на шум · '+r.stats.swarms+'. Тихие добивания · '+r.stats.quiet+'. Двойные добивания · '+r.stats.pairs+'.')+
      para('Пройдено '+Math.round(r.stats.meters)+' м · Осмотрено зданий '+Object.keys(r.visited).length+' из 9.')+
      para('Возвращений без тревоги '+(r.stats.undetected||0)+'. Если тебя не заметят за всю вылазку к новой находке, дома получишь банку.'),row('back','Назад','back'));
    case 'hush':return body(k,'Конечная','За кассой',
      steps([['sneak','Крадись'],['eyeOff','Замри'],['search','Обыщи кассу'],['eyeOff','Снова замри'],['radio','Вызови вагон']],'hideout')+
      tip(I('eyeOff',24,'mint'),'Замри дважды'),startDrill(),'');
    case 'medic':return body(k,'Аптека','Марта, врач',
      para('«Моя сумка! Проводи до ворот. Там я смогу тебя лечить».'),
      sign('rejoin','К моей смене','home')+action('escort','Идём','next'),'');
    case 'spar':return spar(r);
    case 'sparResult':{
      const win=r.phase!=='dead',name=C.weapons[G.spar.id].name;
      const note=win?'Потеря здоровья за бой · '+Math.ceil(100-r.hero.hp):'Пятясь, можно продолжать бить. Если зажали, толкни ходоков и отступи.';
      return body(k,'Тренировка · '+name,win?'Двор свободен':'Окружили',
        unit(G.spar.id,'Побеждено '+r.stats.kills+' из '+G.spar.count,note)+
        '<div class="sparStats"><span>Время<b>'+(G.spar.wonAt??r.real).toFixed(1).replace('.',',')+' с</b></span>'+
        '<span>Попадания<b>'+r.stats.struck+'</b></span><span>Добивания<b>'+(r.stats.kills-r.stats.regular)+'</b></span></div>'+
        row('lesson','Попробовать добивания','fist'),
        row('rejoin','К игре','home')+action('fightAgain','Ещё раз','play'),'');
    }
    case 'training':return training(r,G);
    case 'learn':return body(k,'Памятка Фила','Как выжить',row('fightAgain','Драка с толпой','bat')+row('lesson','Попробовать добивания','fist')+row('meetMarta','Проводить Марту','kit')+row('escapeDrill','Оторваться от погони','eyeOff')+[
      ['sneak','Веди пальцем','Начни движение в любом месте. Крадись у ходоков, иди шагом на свободной улице, беги от стаи. Бег слышен издалека.'],
      ['eyeOff','Оторвись от погони','Выйди из поля зрения. За стеной или машиной выбери '+I('sneak',20)+' и замри на секунду. Дождись '+I('eyeOff',20)+'. Ходоки проверят место, где видели тебя в последний раз.'],
      ['noise','Смотри на шум','Бег, драки и стекло заполняют шкалу. На грохот сбегаются ходоки с соседних улиц. Следи за огненной каймой над ними. Пока она горит, они быстрее.'],
      ['ear','Прислушайся','В режиме '+I('sneak',20)+' остановись на секунду у стены. Значок уха подскажет, с какой стороны слышны шаги. В дождь звук тише.'],
      ['jar','Вымани из прохода','Нажми банку и подержи палец на дороге. Значок покажет, кто услышит звон. Отпусти палец и крадись, пока ходоки отвлечены. Для отмены верни палец к Филу.'],
      ['noise','Сигнализация','У машины можно включить сигнал с задержкой в 3 секунды. Если за тобой гонятся, сначала скройся с глаз.'],
      ['bat','Бить на ходу','Зажми '+I('strike',22)+' и тяни палец в сторону, чтобы идти. Бита задевает двоих. Сковорода оглушает, топор наносит сильный удар. Следи за полоской износа. Значок оружия меняет его на запасное.'],
      ['fist','Один или двое','Подкрадись со спины или оглуши противника. Выбери добивание. Жесты меняются. Три промаха подряд или пропущенное движение поднимут шум. Быстрый ответ вернёт силы.'],
      ['push','Если окружили','Под взглядом четверых шкала сил желтеет. На ходу ты едва переводишь дух. Толчок задержит двоих. Уходи за угол, пока есть просвет.'],
      ['window','Второй вход','У каждого здания есть окно сбоку. Зомби через него не лезут. Закрой за собой дверь и укрепи её доской изнутри.'],
      ['search','Обыск','В режиме '+I('sneak',20)+' можно найти больше припасов. Дождись отметки «+1». Ускорение и тревога лишают добавки. Важные вещи сразу попадают на пояс.'],
      ['home','До ворот','Склад, постройки и спасённые люди останутся. Если упадёшь, сумка останется на улице. Её можно забрать. В режиме одной жизни придётся начать заново.']
    ].map(a=>unit(...a)).join('')+para('Клавиатура · WASD или стрелки, 1–3 темп, X удар, T смена оружия, пробел действие, касание и удержание, стрелка в направлении взмаха, Q второе действие, F толчок, R банка, M карта, B рюкзак, Esc пауза.'),row('back','Понятно','check'));
    case 'settings':return body(k,'До ворот · Ночная смена','Настройки',
      feature('mute',s.mute,'Без звука','Шаги, шум улицы и музыка.')+
      feature('vibrate',s.vibrate,'Вибрация','На устройствах с поддержкой вибрации.')+
      feature('slow',s.slow,'Больше времени','На 65% дольше для каждого жеста.')+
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
      if(r.drill==='ambulance')return aidResult(r);
      const why={claw:'Стая настигла Фила',miss:'Не удалось вырваться',bleed:'Фил потерял много крови',hunger:'Закончились силы'};
      if(G.escapeDrill)return escapeResult(r,why[r.why]||'Фил упал');
      const lost=r.loot.find(a=>a.id===r.lastBag);
      return body(k,clock,why[r.why]||'Фил упал',record(r)+
        (s.hard?unit('time','Одна жизнь','Смена окончена. Попробуй другой путь.'):unit('home','Ворота рядом','Ты очнёшься у ворот. В домах всё останется как было.'))+
        (!s.hard&&lost?subtitle('Сумка осталась на улице')+costs(lost.goods)+row('map','Показать на карте','map'):'')+row('learn','Как выжить','eye'),
        s.hard?action('new','Ещё смена','play'):action('retry','Очнуться у ворот','home'),'');
    }
    case 'won':{
      if(G.escapeDrill)return escapeResult(r,'Вагон тронулся');
      const rescued=['Фил',...(r.flags.doctor?['Марта']:[]),...(r.flags.teacher?['Лев']:[])];
      return body(k,'Северная линия · '+time(r.clock),'Вагон тронулся',unit('tram','Следующая — за городом',r.flags.teacher?'По рации слышен Лев. «На этот раз все успели».':'Огни домов остаются за спиной. Где-то у школы ещё горит свет.','','mission')+
        subtitle('Спаслись')+para(rescued.join(' · '))+record(r)+para('Дней в районе '+d+' · Записок найдено '+r.notes.length+' из 6.')+
        row('diary','Полевой журнал','diary')+row('new','Начать заново','play'),action('stay','Вернуться в район','home'),'');
    }
    case 'dev':return body(k,'Версия 0.8.3','Проверка',para('Скорость ×'+G.speed+' · '+Math.round(r.real)+' с · '+r.seed)+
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
      row('aidDrill','У скорой · 12 ходоков','kit')+
      row('fightAgain','Драка со стаей','bat')+row('lesson','Тренировка добиваний','fist')+row('learn','Как выжить','eye')+row('settings','Настройки','parts'),action('resume','Продолжить','play'),'resume');
    default:return details(r,G,k);
  }
}
return {view};
})();
