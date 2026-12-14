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
const costs=(cost,r=null)=>'<div class="cost">'+entries(cost).map(([id,n])=>'<span class="'+(r&&available(r,id)<n?'red':'')+'" title="'+item[id].name+'">'+I(id,20)+(r?available(r,id)+'/':'')+n+'</span>').join('')+'</div>';
const unit=(i,title,note,tools='',cls='')=>'<article class="unit '+cls+'"><div class="topline"><b class="tile">'+art(i,44)+'</b><div><h2>'+title+'</h2>'+(note?para(note):'')+'</div></div>'+tools+'</article>';
// Краткая реплика для полученной записи. В v6 сохраняется полный оригинал.
const lines={
  radio:'Я в аптеке. Принеси мою сумку с подножки скорой.',
  doctor:'Вставка в сервисе или на почте. Подкрадись к рубильнику, иначе взвоет сирена.',
  teacher:'Я отключу сирену. У трамвая будет вдвое меньше ходоков.',
  'marta-meet':'Я за тобой. Не захлопни дверь!',
  'teacher-meet':'Доведи меня до ворот, и я отключу сирену у путей.',
  power:'Свет есть! Ключ у машиниста, в квартире напротив путей.',
  diary:'Учитель не вернулся за классом. Захватите еду и проверьте школу.',
  stub:'Папа, ключ от кабины в квартире № 7 напротив путей. Не жди меня на кольце.',
  order:'Подстанция встала. Вставки у Витьки в сервисе и в ячейке на почте.',
  photo:'Двор ещё без заборов. Детским почерком «Свет в окнах значит дома».',
  chart:'Дождь глушит шаги. Стекло всё равно выдаёт.',
  card:'Нитка под крылом. «Поедет трамвай — увидимся у ворот».'
};
const message=(name,text,id)=>'<blockquote><strong>'+esc(name)+'</strong>'+esc(Object.hasOwn(lines,id)?lines[id]:text)+'</blockquote>';
function hero(r){
  const h=r.hero;
  return '<div class="health">'+[['hp','Здоровье'],['energy','Силы'],['food','Сытость'],['water','Вода']].map(([id,name])=>
    '<div data-meter="'+id+'" class="'+id+(h[id]<25?' low':'')+'" role="meter" aria-label="'+name+'" aria-valuenow="'+Math.ceil(h[id])+'" aria-valuemin="0" aria-valuemax="100">'+
    I(id==='water'?'sip':id,19)+'<b>'+Math.ceil(h[id])+'</b><u><i style="width:'+clamp(h[id],0,100)+'%"></i></u></div>').join('')+'</div>'+
    (h.bleed?'<p class="red">'+I('wound',19)+' Кровотечение '+I('next',16)+I('band',19)+I('pills',19)+'</p>':'');
}
function objective(r){
  const g=C.goal(r);
  const text=r.survivors.teacher.state==='follow'?'К воротам. Лев отключит сирену.':
    g.i===1?(r.belt.battery?'К рации в убежище.':'Рация села. Проверь фрукты в магазине.') :
    g.i===2?(r.survivors.marta.state==='follow'?'К воротам. Оставляй двери открытыми.':r.belt.kit?'Отнеси сумку в аптеку.':'Загляни на подножку скорой.'):
    g.i===3?(r.belt.fuse?'Затаись у рубильника, чтобы обойтись без сирены.':'Если в сервисе толпа, проверь почту.'):
    g.i===4?'Квартира № 7, письменный стол.':
    g.i===5?(r.tram?(r.tram.ready?'К двери вагона.':'Уведи стаю от путей.'):'У кассы гудок вдалеке. У перрона рядом.'):
    'Ещё можно исследовать район.';
  const choices=g.i===5&&!r.tram?'<div class="tools">'+tab('siding','mark','К кассе','radio')+tab('tram','mark','К путям','tram')+'</div>':g.i===3&&!r.belt.fuse?
    '<div class="tools">'+['garage','parcel'].filter(id=>r.loot.find(l=>l.id===id)?.goods.fuse)
      .map(id=>tab(id,'mark',id==='parcel'?'На почту':'В сервис','pin')).join('')+'</div>':'';
  return unit(g.icon,g.title,text,choices,'mission');
}
function entrances(r,guide){
  const a=C.room(r.hero),b=C.room(guide.dest);
  if(a===b||r.phase==='dead'||r.phase==='won')return '';
  const door=C.guide(r,r.pin,'door'),win=C.guide(r,r.pin,'window');
  if(door.window&&door.via===win.via)return para(I('board',19)+' '+I('next',16)+' '+I('window',19)+' Дверь укреплена');
  return '<div class="entrances">'+[door,win].map((q,i)=>{
    const id=i?'window':'door',sel=!!guide.window===!!i;
    return '<button data-do="approach" data-id="'+id+'" aria-pressed="'+sel+'" aria-label="'+(i?'Окно':'Дверь')+' · '+Math.round(q.distance)+' м">'+I(id,22)+
      '<span>'+Math.round(q.distance)+' м</span>'+(sel?I('check',16):'')+'</button>';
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
  const title=(x,y,t,c='#f6ebc9',site='')=>'<text x="'+X(x)+'" y="'+Y(y)+'" data-site="'+site+'" text-anchor="middle" fill="'+c+'" stroke="#122324" stroke-width=".96" paint-order="stroke" font-size="3.35" font-weight="850">'+t+'</text>';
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
  let names='';
  for(const p of M.rooms){
    const dark=r.visited[p.id];
    drawing+=rotate(p.theta,p.cx,p.cy,
      rect(p.x,p.y,p.w,p.h,dark?'#254238':'#46584d',dark?'#64b6a0':'#aea98a',.43)+
      rect(p.cx-1.6,p.y-.5,3.2,1.1,'#eab368')+rect(p.wx-.65,p.cy-1.53,1.3,3.06,'#91d7ce'));
    names+=title(p.cx-.7*p.side,p.cy-1.24,short[p.id]||p.name,dark?'#a2e8c7':'#f6ebc9',p.id);
  }
  for(const p of M.props.filter(o=>!o.owner)){
    drawing+=rotate(p.angle,p.x0,p.y0,rect(p.x,p.y,p.w,p.h,p.kind==='ambulance'?'#ff8b67':p.kind==='tram'?'#edb75f':p.kind==='fence'?'#a29276':'#6e7466'));
  }
  for(const [x,y,d] of M.shadows)drawing+=spot({x,y},d*.76,'#4e7656','#709166');
  for(const a of r.loot){
    if(a.dropped&&C.contents(a))drawing+=spot(a,1.44,'#ef7a60');
    else if(a.open&&C.contents(a))drawing+=spot(a,.83,a.weapons?.length?'#ffae5d':'#f1e5bf');
  }
  drawing+=names+title(42,1.46,'Убежище')+title(53,91,r.tram?.ready?'Вагон':'Перрон')+title(6,89,'↑ С');
  drawing+=line([h,...guide.line]);
  // Отметка должна совпадать с выбором входа даже на повёрнутых фасадах.
  if(guide.via){
    const p=C.roomBy[guide.via],win=guide.window;
    const mark=win?rect(p.wx-.77,p.cy-1.9,1.54,3.8,'#91d7ce','#13242b',.5):
      rect(p.cx-1.9,p.y-.77,3.8,1.54,'#ffc156','#13242b',.5);
    const edge=win?rect(p.wx-1.17,p.cy-2.3,2.34,4.6,'none','#fff6da',.52):
      rect(p.cx-2.3,p.y-1.17,4.6,2.34,'none','#fff6da',.52);
    drawing+='<g data-entry="'+(win?'window':'door')+'">'+rotate(p.theta,p.cx,p.cy,mark+edge)+'</g>';
  }
  const pin=(a,c)=>'<g transform="translate('+X(a.x)+' '+Y(a.y)+')"><path d="M0 0C-1.8-2.2-3.1-3.6-3.1-5.3A3.1 3.1 0 1 1 3.1-5.3Q3.1-3.6 0 0Z" fill="'+c+'" stroke="#102528" stroke-width=".6"/><circle cy="-5.4" r="1" fill="#192a22"/></g>';
  for(const z of r.zombies)if(z.down<0&&dist(z,h)<10&&C.see(r,h,z))drawing+='<path d="M'+X(z.x)+' '+Y(z.y+1.53)+'l1.42 2.75h-2.84Z" fill="#ff896c" stroke="#291516" stroke-width=".34"/>';
  drawing+=pin(g.target,'#ffc156');if(r.pin)drawing+=pin(r.pin,'#e0f6ef');
  drawing+=spot(h,2.1,'#83ebd2')+'<path transform="translate('+X(h.x)+' '+Y(h.y)+') rotate('+(-h.a*180/Math.PI)+')" d="M3.3 0L-1.2-1.25 -1.2 1.25Z" fill="#113639"/></svg>';
  const choice=g.i===5&&!r.tram;
  const distance=Math.round(guide.distance)+' м';
  const entries=entrances(r,guide);
  const named=entries?esc(C.roomBy[guide.via]?.name||guide.hint):distance;
  const call=choice?'<div class="tools callChoice">'+
    tab('siding','mark','К кассе<small>Гудок вдали</small>','radio')+
    tab('tram','mark','К путям<small>Стая рядом</small>','signal')+'</div>':'';
  return '<div class="mapintro">'+I(guide.icon,24)+'<strong>'+esc(guide.title)+'</strong><span>'+named+'</span></div>'+
    entries+call+
    '<button data-do="pin" id="atlas" aria-label="Поставить метку на карте">'+drawing+'</button>'+
    '<div class="legend"><span>Ты</span><span>Цель</span><span>Окно</span><span>Угроза</span></div>'+
    (r.phase==='play'&&guide.dest.id!=='home'?row('mark','К воротам','home','home'):'')+
    r.loot.filter(a=>a.delivery&&C.contents(a)).map(a=>row('mark',a.name+' · '+Math.round(dist(a,h))+' м','pack',a.id)).join('')+
    r.loot.filter(a=>a.dropped&&C.contents(a)).map(a=>row('findbag',a.name+' · '+Math.round(dist(a,h))+' м','pack',a.id)).join('')+
    (r.pin&&!(g.i===5&&!r.tram)?objective(r):'');
}
const value=(icon,n,label,cls='')=>'<span class="value '+cls+'" role="img" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+I(icon,19)+n+'</span>';
function handTools(r){
  const [a,b]=r.arms,w=C.weapon(r);
  const title=w.name+(a?' · '+a.left+'/'+w.life:'')+(b?' · в запасе '+C.weapons[b.id].name:' · запас свободен');
  return '<button class="handTools" data-do="arms" aria-label="'+title+'">'+art(w.id,42)+
    '<strong>'+w.name+'</strong>'+(a?wear(a):'')+(b?art(b.id,34):'')+I('right',18)+'</button>';
}
function quickSupplies(r){
  if(r.task||r.hero.swing)return '';
  const supplies=[['water','water','Выпить'],['ration','food','Съесть']].map(([id,k,t])=>{
    const n=available(r,id);return n&&r.hero[k]<99?button('quickUse',t+' ×'+n,id,'short',id):'';
  }).join('');
  return supplies?'<div class="tools">'+supplies+'</div>':'';
}
function wear(a){
  const w=C.weapons[a.id],p=a.left/w.life;
  return '<span data-meter="arm-'+a.uid+'" class="durability '+(p<.26?'worn':'')+'" role="meter" aria-label="Прочность" aria-valuenow="'+a.left+'" aria-valuemin="0" aria-valuemax="'+w.life+'">'+(p<.26?I('wear',17):'')+
    '<u><i style="width:'+p*100+'%"></i></u><b>'+a.left+'/'+w.life+'</b></span>';
}
function weaponCard(r,a,place){
  const w=C.weapons[a.id],home=r.phase==='home',held=['reserve','active'].includes(place),max=CFG.melee;
  const busy=r.hero.swing||r.task,swap=!held&&!!r.arms[1];
  const main=!held?tab(a.uid,'takeArm',swap?'Обменять':'В руку','switchArm'):place==='reserve'?tab(a.uid,'switchArm','В руку','switchArm'):'';
  const off=home&&held?tab(a.uid,'shelve','На стену','home'):'';
  const after=Math.min(w.life,a.left+Math.ceil(max.repair*w.life));
  const mend=home&&a.left<w.life?button('mend',max.parts+' '+I('next',16)+' '+after+'/'+w.life,'parts','short mend',a.uid,
    available(r,'parts')<max.parts,'Починить до '+after+' за '+max.parts+' дет.'):'';
  const slot={active:'В руке',reserve:'Запас',rack:'На стене',loot:''}[place];
  const [symbol,effect]=kitTip[w.id];
  const info=value(symbol,effect,w.hint)+(w.ranged?value('ammo',r.ammo,'Зарядов '+r.ammo):'');
  return '<article class="equipment '+place+'"><div class="gear">'+art(w.id,54)+'<div><h2>'+w.name+
    (slot?'<small>'+slot+'</small>':'')+'</h2>'+wear(a)+'</div></div><div class="attributes">'+info+
    (swap?value(C.weapon(r).id,'Взамен','Оставишь здесь · '+C.weapon(r).name,'gold'):'')+mend+'</div>'+
    (!busy&&(main||off)?'<div class="tools">'+main+off+'</div>':'')+'</article>';
}
function arms(r){
  const [a,b]=r.arms,home=r.phase==='home';
  const active=a?weaponCard(r,a,'active'):unit('bare','Кулаки','Бита в убежище');
  const spare=b?weaponCard(r,b,'reserve'):para('Запас свободен');
  const wall=home?subtitle('На стене · '+r.rack.length+' '+value('parts',available(r,'parts'),'Детали'))+
    (r.rack.length?r.rack.map(a=>weaponCard(r,a,'rack')).join(''):para('Здесь запас сохранится после гибели.')):'';
  return body('arms',home?'Убежище':'','Снаряжение',(r.hero.swing||r.task?para('Заверши действие'):'')+active+spare+wall);
}
function effect(id){
  const signs={
    water:[['sip','+48']],ration:[['meal','+42'],['hp','+5']],coffee:[['energy','100'],['time','1 ч']],
    band:[['hp','+24'],['wound','−']],pills:[['hp','+45'],['wound','−']],
    ammo:[['flare','']],jar:[['throw',''],['ear','']],rag:[['band',''],['pack','']],parts:[['build','']],plank:[['board','']],
    key:[['tram','']],fuse:[['switch','']],battery:[['radio','']],kit:[['kit','Марта']]
  };
  return '<span class="effects" aria-label="'+item[id].desc+'" role="img" title="'+item[id].desc+'">'+
    (signs[id]||[]).map(([sign,n])=>'<span>'+I(sign,18)+n+'</span>').join('')+'</span>';
}
const countLabel=r=>count(r.bag)+'/'+capacity(r);
function storage(r,G,k){
  const atHome=r.phase==='home',belt=entries(r.belt);
  const keys=(atHome?['bag','stored']:['bag']).flatMap(k=>entries(r[k]).map(([id])=>k+':'+id));
  const which=keys.includes(G.inspect)?G.inspect:keys[0];
  const [where,id]=(which||'').split(':'),it=item[id];
  function items(k){
    const cards=entries(r[k]).map(([key,n])=>{
      const active=which===k+':'+key,title=item[key].name+' × '+n;
      return '<button class="pocket" data-do="inspect" data-id="'+k+':'+key+'" aria-label="'+title+'" aria-pressed="'+active+'">'+
        art(key,43)+'<small>'+n+'</small>'+(active?I('check',15,'pickedKit'):'')+'</button>';
    });
    return cards.length?'<div class="items">'+cards.join('')+'</div>':para('Пусто');
  }
  function inspect(){
    if(!it)return '';
    const can=!r.task&&['play','loot','home'].includes(r.phase);
    const tools=(it.use&&can?tab(id,'use',({ration:'Съесть',water:'Выпить',coffee:'Выпить',pills:'Принять',band:'Перевязать'})[id],'plus'):'')+
      (atHome?tab(id,where==='stored'?'pack':'store',where==='stored'?'С собой':'На склад',where==='stored'?'pack':'box'):
      can?tab(id,'drop','Оставить','minus'):'');
    return '<aside class="picked" aria-live="polite"><div class="summary">'+art(id,43)+'<h2>'+it.name+
      (atHome?'<small>'+(where==='stored'?'Склад':'Рюкзак')+'</small>':'')+'</h2>'+effect(id)+'</div>'+
      (tools?'<div class="tools">'+tools+'</div>':'')+'</aside>';
  }
  const keyItems=belt.map(([k])=>'<span class="onBelt">'+art(k,37)+item[k].name+'</span>').join('');
  const pocket=keyItems||r.ammo?'<section class="belt"><h3>Пояс '+(r.ammo?value('ammo',r.ammo,'Зарядов '+r.ammo):'')+
    '</h3>'+(keyItems?'<small>Не занимает места в рюкзаке</small>'+keyItems:'')+'</section>':'';
  const contents=hero(r)+pocket+quickSupplies(r)+handTools(r)+
    (atHome?subtitle(I('pack',18)+' Рюкзак · '+countLabel(r)):'')+items('bag')+
    (atHome?subtitle(I('box',18)+' Склад · '+count(r.stored))+items('stored'):'')+
    (available(r,'rag')>=2&&!r.task&&['play','home','loot'].includes(r.phase)?
      button('make','2 '+I('next',18)+I('band',21)+' Сшить бинт','rag','minor','band',false,'Сшить бинт из двух кусков ткани'):'');
  return body(k,'',k==='storehouse'?'Склад':'Рюкзак '+countLabel(r),contents,'','back',inspect());
}
// Вещь попадает на пояс непосредственно перед событием loot. Прежнее
// содержимое пояса не говорит о том, что нашли именно в этом обыске.
function discovery(r){
  const i=r.events.findLastIndex(e=>e.type==='loot'),opened=r.events[i];
  if(!opened||opened.id!==r.browse)return '';
  const found=[];
  for(let n=i-1;n>=0;n--){
    const e=r.events[n];
    if(e.type==='loot'||e.t!==opened.t)break;
    if(e.type==='taken'&&item[e.id]?.key&&r.belt[e.id])found.unshift(e.id);
  }
  if(!found.length)return '';
  return '<div class="claim" role="status" data-claim="'+opened.num+'">'+found.map(id=>
    '<div class="prize" data-item="'+id+'"><b>'+art(id,76)+'</b><div><small>Найдено</small><strong>'+item[id].name+'</strong>'+
    '<span>'+I('check',19)+'Уже на поясе</span></div></div>').join('')+'</div>';
}
function loot(r){
  const a=r.loot.find(l=>l.id===r.browse),main=C.lootOrder(r,a).filter(k=>a.goods[k]>0).map(k=>[k,a.goods[k]]),n=count(r.bag),max=capacity(r);
  const items=main.map(([id,n])=>'<button class="takeone" data-do="take" data-id="'+id+'" aria-label="Взять · '+item[id].name+' × '+n+'">'+
    art(id,42)+'<strong>'+item[id].name+(n>1?' ×'+n:'')+'</strong>'+effect(id)+I('plus',21)+'</button>').join('');
  const taken=discovery(r);
  const story=a.note&&C.notes[a.note]?message(...C.notes[a.note],a.note):'';
  const arms=(a.weapons||[]).map(o=>weaponCard(r,o,'loot')).join('');
  const canTake=main.some(([id])=>id==='ammo'?r.ammo<CFG.melee.maxAmmo:n<max);
  const spare=arms&&!r.arms[1];
  const space=main.reduce((sum,[id,q])=>sum+(id==='ammo'?0:q),0);
  const fits=n+space<=max&&r.ammo+(a.goods.ammo||0)<=CFG.melee.maxAmmo&&
    (a.weapons?.length||0)<=r.arms.filter(arm=>!arm).length;
  const quiet=a.quiet&&a.extra&&a.goods[a.extra]?'<div class="quiet">'+I('eyeOff',22)+'За тишину '+I(a.extra,21)+' +1</div>':'';
  return body('loot','',a.name,taken+quiet+(n===max&&main.some(([k])=>k!=='ammo')?row('bag','Освободить место','pack'):'')+
    (arms||items?arms+items:taken?'':para('Пусто'))+story,
    button('bag',countLabel(r),'pack','mini','',false,'Рюкзак · '+countLabel(r))+(canTake||spare?
      fits?action('takeGo','Взять всё','next'):action('take','Взять часть','plus'):action('close','Дальше','next')),'close');
}
const trickHint={
  ear:'Слышишь издалека даже на ходу',
  vault:'Вдвое быстрее. С места тихо',
  shove:'После добивания · 1 бесплатно за 3 с'
};
function home(r){
  const log=r.returned,doc=r.flags.doctor,pick=r.trick||'ear';
  const recent=log?.news?.length?r.journal[0]:null;
  const portraits=log?.rescued?.map(name=>'<span class="saved">'+art(name==='Лев'?'teacher':'marta',46)+name+' дома</span>').join('');
  const report=log&&(log.stealth||log.evaded||log.finds)?'<div class="quiet">'+
    (log.stealth?I('eyeOff',20)+value('jar','+1','За выход без тревоги'):'')+
    (log.evaded?value('trail',log.evaded,'Отрывов от погони'):'')+(log.finds?value('search',log.finds,'Находок за тишину'):'')+'</div>':'';
  const broadcast=recent?'<div class="dispatch">'+
    (portraits||'<span class="saved">'+art('radio',42)+'Рация работает</span>')+message(recent.title,recent.body,recent.id)+'</div>':'';
  const g=C.goal(r);
  const next=recent?'<div class="nextGoal">'+art(g.icon,44)+'<div><small>Новая цель</small><strong>'+esc(g.title)+'</strong></div></div>':'';
  const tricks=!r.flags.radio?'':'<div class="styles"><div>'+Object.entries(C.tricks).map(([id,it])=>
    '<button data-do="trick" data-id="'+id+'" aria-label="'+esc(it.name+'. '+it.desc)+'" aria-pressed="'+(pick===id)+'">'+I(it.icon,22)+it.name+'</button>').join('')+
    '</div><p aria-live="polite">'+trickHint[pick]+'</p></div>';
  const facilities='<nav class="places">'+row('storehouse','Склад','box')+row('build','Мастерская','build')+row('diary','Записи','diary')+row('map','Карта','map')+'</nav>';
  const sleep=button('sleep','До утра '+I('water',19)+' '+I('ration',19)+(r.up.bench||r.flags.teacher?' '+I('next',16):'')+
    (r.up.bench?I('water',19):'')+(r.flags.teacher?I('jar',19):''),'bed','minor','',false,'До утра за воду и консервы');
  return body('home','День '+C.day(r)+' · '+time(r.clock),'Убежище',broadcast+next+report+facilities+hero(r)+
    (doc&&(r.hero.hp<100||r.hero.bleed)?action('heal','К Марте','kit'):'')+
    quickSupplies(r)+handTools(r)+tricks+sleep+(!recent?objective(r):''),
    sign('settings','Настройки','settings')+action('leave','За ворота','next'),'');
}
const upgrades={
  pack:['pack','+4'],sole:['sneak','Быстрее '+I('glass',17)+' Тише'],gloves:['energy','−30%'],
  jacket:['wound','−28%'],bench:['day','+1 '+I('water',18)],cot:['hp','+40']
};
function workshop(r){
  const list=Object.entries(C.builds).sort(([a],[b])=>+!!r.up[a]-!!r.up[b]).map(([id,b])=>{
    const can=entries(b.cost).every(([i,n])=>available(r,i)>=n),done=r.up[id];
    const [icon,effect]=upgrades[id];
    const name=({jacket:'Куртка',cot:'Койка',sole:'Подошва'})[id]||b.name;
    return '<article class="upgrade '+(done?'made':can?'ready':'')+'">'+art(b.icon,65)+'<h2>'+name+'</h2>'+
      value(icon,effect,b.desc)+(done?value('check','Готово',b.name,'mint'):costs(b.cost,r)+
        (can?row('craft','Сделать','build',id):row('supplies','Найти','search',id)))+'</article>';
  }).join('');
  return body('build',Object.keys(r.up).length+' / '+Object.keys(C.builds).length,'Мастерская',
    '<div class="shoplist">'+list+'</div>');
}
function supplies(r,G){
  const upgrade=C.builds[G.building];
  const needed=entries(upgrade.cost).filter(([id,n])=>available(r,id)<n);
  const places=needed.map(([id,n])=>{
    const piles=r.loot.filter(a=>a.goods[id]>0).sort((a,b)=>dist(r.hero,a)-dist(r.hero,b));
    if(!piles.length)return unit(id,item[id].name,'Жди утренний груз');
    const a=piles[0],building=C.room(a);
    const where=(building?building.name+' · ':'')+a.name;
    return unit(id,item[id].name+' ×'+(n-available(r,id)),where+' ×'+a.goods[id],row('supplyPin','Отметить','pin',a.id));
  }).join('');
  return body('supplies','Не хватает',upgrade.name,costs(upgrade.cost,r)+places);
}
const feature=(key,on,label,i,more='',description='')=>'<button data-do="'+(key==='new'?'chooseHard':key==='god'?'god':'toggle')+
  '" class="setting" data-id="'+key+'" role="switch" aria-label="'+esc(label+(description?' · '+description:''))+'" aria-checked="'+!!on+'">'+
  I(i,23)+'<span>'+label+(more?'<small>'+more+'</small>':'')+'</span><i class="switch"></i></button>';
function record(r,rows){
  const n=r.stats;
  rows=rows||[['evaded','trail',n.evaded,'Ушёл от погони'],['finds','eyeOff',n.finds,'Находки за тишину'],
    ['search','search',n.search,'Обыски'],['kills','finish',n.kills,'Победы в бою']];
  return '<div class="record">'+rows.map(([key,i,value,label])=>'<div data-stat="'+key+'" role="img" aria-label="'+label+' · '+value+'" title="'+label+'">'+
    I(i,23)+'<strong>'+value+'</strong></div>').join('')+'</div>';
}
const again=key=>sign(key,'Ещё раз','retry')+action('rejoin','К своей смене','home');
function escapeResult(r,title){
  const booth=r.tram?.via==='booth',won=r.phase==='won';
  const result=won?(booth?unit('radio','Гудок по рации','Стая ушла к дальним путям.','','mission'):
    unit('tram','Гудок у перрона','Попробуй рацию за кассой.','','mission')):
    unit('eyeOff','За кассой',booth?'Пережди гудок в укрытии.':'Замри до и после обыска.');
  return body(r.phase,'Конечная',title,result+record(r),again('escapeDrill'),'');
}
function aidResult(r){
  const safe=r.flags.doctor,dead=r.phase==='dead',quiet=r.loot.find(l=>l.id==='ambulance').quiet;
  const title=safe?'Марта в безопасности':dead?'Фил не дошёл':'Марта в аптеке';
  const report=safe?unit('marta',r.stats.kills?'Вместе у ворот':'Без убийств',quiet?I('eyeOff',18)+' +1 находка':'','','mission'):
    unit('jar',dead?'Отвлеки стаю':'Сумка врача',dead?I('throw',19)+' '+I('next',18)+' '+I('ear',19):'Скорая → аптека → ворота');
  return body(r.phase,'У скорой · '+Math.round(r.real)+' с',title,report+record(r),again('aidDrill'),'');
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
  return body('training',summary,a.title,(a.done&&!a.miss?'':pattern)+result,sign('rejoin','К моей смене','home')+
    (!a.done?action('begin','Начать','play'):a.miss?action('lessonRetry','Повторить','retry'):action('lessonNext',next,'next')),'');
}
function exercises(){
  return subtitle('Тренировки')+'<div class="tiles drills">'+row('aidDrill','У скорой','kit')+
    row('fightAgain','Толпа','strike')+row('lesson','Двое','finish')+row('series','Связки','swipe')+
    row('escapeDrill','За кассой','eyeOff')+row('meetMarta','Марта','talk')+'</div>';
}
function learn(){
  const hints=[
    [['hand','drag'],'Веди по улице'],
    [['sneak','walk','run'],'Тише → быстрее'],
    [['spotted','hide'],'За угол'],
    [['trail','sneak','eyeOff'],'Замри за укрытием'],
    [['sneak','ear'],'Замри у стены'],
    [['noise','crowd'],'Шум зовёт стаю'],
    [['throw','aim','hand'],'Отпусти для броска'],
    [['aim','back','person'],'К Филу — отмена'],
    [['alarm','time'],'Сигнал через 3 с'],
    [['strike','hold','drag'],'Бей на ходу'],
    [['push','back'],'Толкни и отступи'],
    [['sneak','finish'],'Зайди сзади'],
    [['hand','hold','swipe'],'Коснись, зажми, проведи'],
    [['finish','noise'],'3 промаха — шум'],
    [['stomp','strike'],'Добей упавшего'],
    [['wear','switchArm'],'Смени изношенное'],
    [['window','shut','board'],'Укрепи дверь изнутри'],
    [['eyeOff','search'],'Тихий обыск · +1'],
    [['rush','noise'],'Быстрее, но громче'],
    [['jar','eyeOff'],'Без тревоги · +1'],
    [['pack','map'],'После гибели забери сумку']
  ];
  const keys=[['WASD','drag'],['1–3','run'],['X','strike'],['T','switchArm'],['F','push'],['R','throw'],
    ['M','map'],['B','pack'],['J','diary'],['Esc','pause'],['Пробел','hand'],['← ↑ → ↓','swipe'],['E','check'],['Q','plus']];
  return body('learn','','Как выжить',exercises()+subtitle('Памятка')+
    '<div class="hints">'+hints.map(([icons,t])=>'<p><span>'+icons.map(i=>I(i,23)).join('')+'</span>'+t+'</p>').join('')+'</div>'+
    subtitle('Клавиатура')+'<div class="keys">'+keys.map(([key,i])=>'<span><kbd>'+key+'</kbd>'+I(i,20)+'</span>').join('')+'</div>');
}
function diary(r){
  const n=r.stats;
  const teacher=r.flags.radio&&r.survivors.teacher.state==='wait'&&!r.tram;
  const notes=r.journal.map(m=>message(time(m.time)+' · '+m.title,m.body,m.id)).join('');
  return body('diary',r.notes.length+' / '+Object.keys(C.notes).length,'Журнал',
    objective(r)+(teacher?unit('teacher','Лев · школа',I('ration',20)+' За консервы отключит сирену.',row('mark','Отметить','pin','teacher')):'')+
    (notes||para('Записей пока нет'))+subtitle('За смену')+record(r)+record(r,[
      ['meters','foot',Math.round(n.meters)+' м','Пройдено'],['visited','door',Object.keys(r.visited).length+'/9','Здания'],
      ['swarms','crowd',n.swarms,'Стаи на шум'],['undetected','jar',n.undetected||0,'Выходы без тревоги']])+
    '<div class="quiet">'+I('finish',20)+' Тихие '+n.quiet+' · Двойные '+n.pairs+'</div>',row('map','Карта','map'));
}
function details(r,G,k){
  const s=r.settings,d=C.day(r),clock='День '+d+' · '+time(r.clock);
  switch(k){
    case 'map':return body(k,'',C.district(r.hero),atlas(r),(r.pin?row('track','Снять','close'):row('diary','Записи','diary'))+action('back','Готово','check'));
    case 'bag':case 'storehouse':return storage(r,G,k);
    case 'arms':return arms(r);
    case 'supplies':return supplies(r,G);
    case 'build':return workshop(r);
    case 'home':return r.drill==='ambulance'?aidResult(r):home(r);
    case 'loot':return loot(r);
    case 'diary':return diary(r);
    case 'aidIntro':return body(k,I('crowd',17)+' 12','У скорой',
      steps([['kit','Сумка врача'],['marta','Марта в аптеке'],['home','Вместе до ворот']],'route')+
      tip('<i class="toss">'+I('throw',27)+I('next',17)+I('aim',23)+I('hand',23)+'</i>','Отвлеки стаю'),startDrill(),'');
    case 'hush':return body(k,I('key',17)+' Ключ найден','За кассой',
      steps([['sneak','Крадись'],['eyeOff','Замри'],['search','Обыщи кассу'],['eyeOff','Снова замри'],['radio','Вызови вагон']],'hideout')+
      tip(I('eyeOff',24,'mint'),'Замри дважды'),startDrill(),'');
    case 'medic':return body(k,'Аптека','Марта, врач',
      para('«Сумка из скорой! Проводи до ворот. Там смогу тебя лечить».'),
      sign('rejoin','К моей смене','home')+action('escort','Идём','next'),'');
    case 'spar':return spar(r);
    case 'sparResult':{
      const win=r.phase!=='dead';
      const score=record(r,[['kills','finish',r.stats.kills+'/'+G.spar.count,'Побеждено'],['time','time',(G.spar.wonAt??r.real).toFixed(1).replace('.',',')+' с','Время'],
        ['struck','strike',r.stats.struck,'Попадания'],['finish','stomp',r.stats.kills-r.stats.regular,'Добивания']]);
      return body(k,'У ворот',win?'Двор свободен':'Окружили',
        unit(G.spar.id,C.weapons[G.spar.id].name,win?value('hp','−'+Math.ceil(100-r.hero.hp),'Потеря здоровья'):
          I('push',22)+' '+I('back',20)+' Отступи','',win?'mission':'')+score+row('lesson','Добивания','finish'),
        sign('rejoin','К моей смене','home')+action('fightAgain','Ещё раз','retry'),'');
    }
    case 'training':return training(r,G);
    case 'pause':return body(k,G.preview?'Пробная смена':clock,'Пауза',
      (G.preview?row('rejoin','К своей смене','home'):'')+
      '<nav class="places">'+row('map','Карта','map')+row('bag','Рюкзак','pack')+row('diary','Записи','diary')+row('learn','Памятка','eye')+'</nav>'+
      exercises(),sign('settings','Настройки','settings')+action('resume','Продолжить','play'),'resume');
    case 'learn':return learn();
    case 'settings':return body(k,G.preview?'Пробная смена':'','Настройки',
      '<div class="switches">'+feature('mute',s.mute,'Без звука','mute')+
      feature('vibrate',s.vibrate,'Вибрация','vibration')+
      feature('slow',s.slow,'Время жеста +65%','time','','Больше времени на жесты')+
      feature('calm',s.calm,'Спокойная камера','calm','','Меньше движения и вспышек')+
      feature('low',s.low,'Лёгкая графика','settings','','Без теней, ниже разрешение')+'</div>'+
      '<div class="tiles">'+row('learn','Памятка','eye')+row('dev','Проверка','parts')+
      '<a class="btn minor" href="classic.html">'+I('radio',20)+'Ферма 0.4</a>'+
      (G.preview?row('rejoin','Моя смена','home'):button('unlock','Открыть всё','key','minor dashed'))+'</div>'+
      button('new',G.preview?'Новая пробная':'Сбросить смену','retry','minor reset'));
    case 'new':return body(k,G.preview?'Пробная':'','Новая смена',
      unit('alert',G.preview?'Только тренировка':'Заменить сохранение?',G.preview?'Основная смена сохранится.':'Текущая смена исчезнет с устройства. Ферма 0.4 останется.')+
      feature('new',G.newHard,'Одна жизнь','hp','Гибель завершит смену'),row('back','Отмена','back')+action('start','Начать','next'));
    case 'dead':{
      if(r.drill==='ambulance')return aidResult(r);
      const why={claw:'Настигла стая',miss:'Не вырвался',bleed:'Потеря крови',hunger:'Кончились силы'};
      if(G.escapeDrill)return escapeResult(r,why[r.why]||'Фил упал');
      const lost=r.loot.find(a=>a.id===r.lastBag);
      return body(k,clock,why[r.why]||'Фил упал',record(r)+
        (s.hard?unit('time','Одна жизнь','Смена окончена'):unit('home','У ворот','Дома и склад целы'))+
        (!s.hard&&lost?subtitle('Сумка на улице')+costs(lost.goods)+row('map','Карта','map'):'')+row('learn','Памятка','eye'),
        s.hard?action('new','Ещё смена','play'):action('retry','Очнуться','home'),'');
    }
    case 'won':{
      if(G.escapeDrill)return escapeResult(r,'Вагон тронулся');
      const rescued=['Фил',...(r.flags.doctor?['Марта']:[]),...(r.flags.teacher?['Лев']:[])];
      return body(k,clock,'Вагон тронулся',unit('tram','За город',r.flags.teacher?'Лев по рации «Все успели».':'У школы ещё горит свет.','','mission')+
        '<div class="quiet">'+I('follow',24)+rescued.join(' · ')+' '+value('diary',r.notes.length+'/'+Object.keys(C.notes).length,'Записки')+'</div>'+record(r)+
        '<div class="tiles">'+row('diary','Журнал','diary')+row('new','Заново','retry')+'</div>',action('stay','В район','home'),'');
    }
    case 'dev':return body(k,'Версия 0.8.7','Проверка',para('×'+G.speed+' · '+Math.round(r.real)+' с · '+r.seed)+
      '<div class="tools">'+[.5,1,2,4].map(v=>row('speed','×'+v,'',v)).join('')+'</div>'+
      feature('god',G.invincible,'Бессмертие','shield')+
      row('bot',G.bot?'Остановить':'Автопилот','play','careful')+
      (!G.bot?'<div class="tools">'+tab('ghost','bot','Обход','sneak')+tab('family','bot','Спасти обоих','person')+'</div>':'')+
      '<nav class="previews">'+[['pair','Двое','finish'],['heavy','Громила','crowd'],['room','Магазин','battery'],
        ['rain','Дождь','rain'],['station','Перрон','tram'],['home','Убежище','home']].map(([id,t,i])=>sign('peek',t,i,id)).join('')+'</nav>'+
      para('Твоя смена сохранится.'),(G.preview?sign('rejoin','К своей смене','back'):'')+button('unlock','Открыть всё','key','minor dashed'));
  }
  throw Error('Нет экрана '+k);
}
return {view:details};
})();
