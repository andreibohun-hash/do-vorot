// Весь слой поверх сцены живёт в координатах портретной рамки.
const Interface=(()=>{
'use strict';
const C=Shift,I=glyph,{dist,clamp,CFG}=C;
const $=id=>document.getElementById(id);
const str=(node,s)=>{if(node.textContent!==s)node.textContent=s;};
const pad=n=>String(Math.floor(n)).padStart(2,'0');
const time=v=>pad(v%24)+':'+pad((v*60)%60);
const icon=(id,i,label,cls='')=>'<button class="tool '+cls+'" data-do="'+id+'" aria-label="'+label+'">'+I(i,24)+'</button>';
// Начальная точка, след и наконечник остаются при выключенной анимации.
const dragDemo='<span class="dragDemo" aria-hidden="true"><b></b>'+I('hand',26)+'</span>';
const pace={sneak:'Тихо',walk:'Шаг',run:'Бег'};
const throwHint={occupied:'Занято',blocked:'Преграда',far:'До '+CFG.throwRange+' м',empty:'Нет банки',
  wait:'Уже летит',cancel:'Отмена',busy:'Заверши действие'};
// Текст старой записи v6 остаётся понятен, даже если его нет в списке сокращений.
const messages={
  'Марта · сначала почини рацию':['radio','Почини рацию'],
  'Марта · нужна сумка из скорой':['kit','Из скорой'],
  'Лев · принеси мне консервы':['ration','Льву'],
  'На ночь нужны консервы и вода':['bed','Вода и консервы'],
  'Марта знает, как запустить линию':['talk','Спроси Марту'],
  'Нужна вставка из автосервиса или с почты':['fuse','Сервис / почта'],
  'На линии нет тока':['switch','Нет тока'],
  'Нужен ключ из квартиры 7':['key','Квартира 7'],
  'Вагон уже в пути':['tram','В пути'],
  'Марта ещё в пути':['follow','Дождись Марты'],
  'Лев ещё в пути':['follow','Дождись Льва']
};
const goals={'Найди аккумулятор':'Аккумулятор','Найди сумку врача':'Сумка врача','Найди вставку':'Вставка',
  'Найди ключ от кабины':'Ключ','Включи рубильник':'Рубильник','Вызови трамвай':'Вызов','Садись в вагон':'В вагон',
  'Скройся от стаи':'В укрытие','Вернись к воротам':'К воротам','Касса на конечной':'Касса'};
// Смена входа, отметка на карте, метры и секунды не выдают задание заново.
// У отставшего спутника и при выходе из укрытия меняется текущая подсказка.
function chapter(r,g){
  if(r.survivors.teacher.state==='follow')return 'teacher';
  if(r.survivors.marta.state==='follow')return 'escort';
  if(g.i===5&&r.tram)return r.tram.at<=r.t?'arrived':'waiting';
  return g.i+'-'+g.icon;
}
function destination(g,step){
  if(step==='teacher'||step==='escort')return g.target===CFG.gate?'К воротам':step==='teacher'?'Отстал':'Отстала';
  return ({battery:'Продукты',kit:'У скорой',fuse:g.target.id==='parcel'?'Почта':'Сервис',key:'Квартира 7',
    switch:'Подстанция',pack:'Потеряно',tram:'Конечная',marta:'Аптека',
    home:g.i===1?'Для рации':'К воротам'})[g.icon]||'';
}
function prize(r,l){
  return l&&Object.keys(l.goods).find(id=>C.item[id]?.key&&l.goods[id]&&!r.belt[id]&&!(id==='fuse'&&r.flags.power));
}
const signs={finish:'finish',vault:'window',talk:'talk',alarm:'alarm',relay:'radio',rush:'rush',tram:'signal',
  boardTram:'tram',board:'board'};
function signFor(a,r,G){
  if(a.type==='door'&&r.doors[a.id]?.open)return 'shut';
  if(a.type==='search'&&r.loot.find(l=>l.id===a.id)?.open)return 'collect';
  if(a.type==='wait')return G.waiting?'play':'fast';
  return signs[a.type]||a.icon;
}
const clips={turn:'Тихий захват',toss:'Переброс',sweep:'Подсечка',counter:'Перехват',cross:'В развороте',brace:'Сбить с шага'};
const esc=txt=>String(txt).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function actions(r,G){
  const list=C.actions(r);
  if(!G.bot&&!G.arm&&C.canWait(r))list.unshift({type:'wait',label:G.waiting?'Обычно':'Ждать ×'+CFG.signal.pass,icon:G.waiting?'play':'time'});
  return G.spar?list.filter(a=>a.type!=='home'):list;
}
function create(scene,G){
  const frame=$('frame'),hud=$('hud'),film=$('film'),joy=$('joy'),sheet=$('sheet'),world=$('world'),flash=$('flash'),toast=$('toast');
  const get=id=>document.getElementById(id);
  hud.innerHTML='<div id="status"><div id="clock"></div>'+icon('pause','pause','Пауза')+'</div>'+
    '<div id="streetHeader"><button data-do="map" id="goal"><b id="goalIcon"></b><strong id="goalTitle"></strong><span id="brief" aria-live="polite" aria-atomic="true"></span><small id="goalSub"></small>'+I('map',22,'cart')+'</button></div>'+
    '<nav id="fieldTools" aria-label="Состояние Фила">'+
    '<button data-do="health" class="vital" aria-label="Здоровье, силы, сытость и вода">'+
    [[['hp','Здоровье','hp','red'],['energy','Силы','energy','mint']],[['food','Сытость','meal'],['water','Вода','sip']]]
      .map((pair,i)=>'<span class="'+(i?'needs':'vigor')+'">'+pair.map(([key,title,icon,color])=>
        '<span class="meter '+(color||key)+'" role="meter" aria-valuemin="0" aria-valuemax="100" aria-label="'+title+'">'+I(icon,15)+'<u><b id="'+key+'"></b></u><em id="'+key+'N"></em></span>').join('')+'</span>').join('')+'</button></nav>'+
    '<div id="infoBar"><div id="conditions"></div><div id="sound" role="meter" aria-label="Шум на улице" aria-valuemin="0" aria-valuemax="100">'+I('noise',18)+'<span></span><div>'+[1,2,3,4,5,6,7,8].map(()=>'<i></i>').join('')+'</div></div></div>'+
    '<div id="help"></div><div id="progress"></div><div id="verbs"></div>'+
    '<div id="bottom"><div id="pace">'+Object.keys(pace).map(k=>'<button data-do="gait" data-id="'+k+'" aria-label="'+pace[k]+'" title="'+pace[k]+'">'+I(k,29)+'</button>').join('')+
    '</div><div id="quickSlots"><button data-do="hand" id="hand" aria-label="Оружие"></button>'+
    '<button data-do="arm" id="jar" aria-label="Бросить банку">'+I('throw',28)+'<b></b></button>'+
    '<button data-do="bag" id="bag" aria-label="Рюкзак">'+I('pack',26)+'<b></b></button></div></div>';
  film.innerHTML='<div class="bar top"></div><div class="bar base"></div>'+icon('pause','pause','Приостановить схватку')+
    '<div id="takeName"></div><div id="swipeGuide" hidden><i></i><b></b></div><div id="cue"><svg viewBox="0 0 100 100"><circle class="cueGuide" cx="50" cy="50" r="44"/><circle id="timer" cx="50" cy="50" r="44" pathLength="100"/></svg>'+
    '<div class="touchTarget"></div><svg id="holdArc" viewBox="0 0 100 100"><circle cx="50" cy="50" r="37" pathLength="100"/></svg></div><div id="cuePrompt"></div>';
  const flightName=get('takeName'),cursor=get('cue'),timer=get('timer'),caption=get('cuePrompt'),help=get('help'),verbs=get('verbs'),task=get('progress');
  const hName=get('goalTitle'),hSub=get('goalSub'),hIcon=get('goalIcon'),lClock=get('clock'),conditions=get('conditions');
  const rail=get('pace'),paceButtons=[...rail.children],bars=[...get('sound').querySelectorAll('i')],jar=get('jar'),bag=get('bag');
  const arrow=get('swipeGuide'),press=get('holdArc'),touch=cursor.querySelector('.touchTarget'),hand=get('hand');
  const sound=get('sound'),volume=sound.querySelector('span'),goalButton=get('goal'),brief=get('brief');
  const introduced=new Set();
  let helpUntil=0,goalKey='';
  const visible=new Map();
  let hold=0,previous=null,route=null,routeAt=0,weather='',lastVerb='',shotKey='',W=0,H=0;
  let panelKey='',renderedSheet='',sheetHTML='',mini='',guideKey='',helpText='',effect=null,filmMode=false;
  function show(text,style='',seconds=2,icon=''){
    toast.hidden=false;toast.className=style;
    toast.innerHTML=(icon?I(icon,22):'')+esc(text);
    hold=performance.now()+seconds*1000;
  }
  function stick(j){
    joy.hidden=!j;if(!j)return;
    joy.style.transform='translate3d('+Math.round(j.ox)+'px,'+Math.round(j.oy)+'px,0)';
    joy.firstElementChild.style.transform='translate3d('+j.dx+'px,'+j.dy+'px,0)';
  }
  // Одна короткая отметка у Фила. Замах ходока всегда важнее результата.
  let echo=null,lastSpot=-10;
  function pulse(r,icon,label,tone='mint',n=''){
    echo={icon,label,tone,n,at:r.real};
  }
  let step='',briefUntil=0,briefTitle='',found='',lastClaim=0;
  function announce(r,g){
    const now=chapter(r,g);
    const changed=step!==now;
    // Если за время показа спутник отстал и догнал, меняем только подпись
    // внутри той же карточки. После сворачивания снова привлекаем внимание.
    if(changed||briefTitle!==g.title&&r.real>=briefUntil){
      const first=!step;
      step=now;briefTitle=g.title;briefUntil=0;
      if(!G.lesson&&!G.spar&&!(first&&G.escapeDrill)){
        const picture=now==='teacher'?'teacher':g.icon;
        const label=!changed||first&&r.stats.meters>0&&!found?'Цель':'Новая цель';
        brief.innerHTML=art(picture,50)+'<small>'+label+'</small><strong>'+esc(g.title)+'</strong><em>'+destination(g,now)+'</em>';
        briefUntil=r.real+(changed?3.65:2.4);
        if(changed&&(!G.bot||G.speed<=1))Sound.ev({type:'objective'},r);
      }
    }
    if(found){
      pulse(r,found,C.item[found].name+' на поясе','mint','✓');
      found='';
    }
    const open=r.real<briefUntil;
    goalButton.classList.toggle('announced',open);
    goalButton.classList.toggle('detour',open&&!!r.pin&&(!r.pin.id||r.pin.id!==g.target.id));
    if(open&&briefTitle!==g.title){
      briefTitle=g.title;
      str(brief.querySelector('strong'),g.title);
      str(brief.querySelector('em'),destination(g,now));
    }
    if(!open&&brief.hasChildNodes())brief.replaceChildren();
    return open;
  }
  function react(e,r){
    const type=e.type;
    if(type==='taken'&&C.item[e.id]?.key)found=e.id;
    if(['door','power','leave','retry','enter','taken','follow','called','return','loot'].includes(type))routeAt=0;
    if(['fight','beat','won','dead','home','loot'].includes(type)){
      toast.hidden=true;stick(null);effect=echo=null;return;
    }
    if(type==='impact'||type==='hurt')effect={at:r.real,hurt:type==='hurt'};
    switch(type){
      case 'spotted':
        if(r.real-lastSpot>2.25&&r.phase==='play')pulse(r,'spotted','Замечен','red');
        lastSpot=r.real;break;
      case 'evade':
        lastSpot=-10;toast.hidden=true;
        pulse(r,'eyeOff',e.n?'Погоня отстала':'В укрытии');break;
      case 'return':
        if(r.phase!=='play'||G.lesson)break;
        if(e.miss){
          const n=r.street.alarm?.n;
          show('Срыв!'+(n?' +'+n:''),'bad',1.64,n?'crowd':'noise');
        }else pulse(r,'finish',e.heavy?'Громила повержен':e.pair?'Двое подряд':'Готово','gold',e.pair?'×2':'');
        break;
      case 'connect':
        if(e.dead)pulse(r,'finish',e.ground?'Добил':'Победа','gold');
        break;
      case 'hurt':
        show('−'+e.n,'bad',1.18,e.bleed?'wound':'hp');echo=null;break;
      case 'tired':pulse(r,'tired','Выдохся','gold');break;
      case 'empty':pulse(r,e.id==='water'?'sip':'meal',e.id==='water'?'Жажда':'Голод','red');break;
      case 'push':
        if(e.perfect)show(C.opportunity(r).ok?'Добей':e.crowd?'×2':'Отходи','brief',1.06,'shield');
        break;
      case 'crowded':show('Обыск прерван','bad',1.55,'push');break;
      case 'alarm':show('3 с · Беги!','bad',1.84,'alarm');break;
      case 'follow':show(e.name,'brief',1.41,'follow');break;
      case 'power':show(e.quiet?'Без сирены':'Идёт стая',e.quiet?'brief':'bad',2,e.quiet?'switch':'alarm');break;
      case 'called':show(e.relay?'Гудок вдали':'С путей!',e.relay?'brief':'bad',1.86,e.relay?'radio':'signal');break;
      case 'arrive':show('Вагон прибыл','brief',1.98,'tram');break;
      case 'board':show('Укреплено','brief',1.48,'board');break;
      case 'nightfall':show('Ходоки вышли','bad',2.03,'night');break;
      case 'noise':
        if(e.kind==='glass'&&e.here&&e.radius>3)show('Хруст','bad',1.28,'glass');
        break;
      case 'bang':if(e.broke&&dist(e,r.hero)<9)show('Дверь выломали','bad',1.54,'door');break;
      case 'warning':show('Тише!','bad',1.24,'noise');break;
      case 'uproar':
        if(e.kind!=='struggle')show(e.n?'+'+e.n:'Грохот','bad',1.48,e.n?'crowd':'noise');
        break;
      case 'use':show(({water:'Выпил',coffee:'Выпил',ration:'Поел',band:'Перевязался',pills:'Принял'})[e.id]||'Готово','brief',1.04,e.id);break;
      case 'heal':show('Здоров','brief',1.24,'hp');break;
      case 'sleep':show('Утренний развоз','brief',1.84,'map');break;
      case 'build':show(C.builds[e.id].name,'brief',1.48,'check');break;
      case 'craft':show('+1','brief',1.16,'band');break;
      case 'equip':if(!found||!e.spare)show(e.spare?'В запасе':'В руке','brief',1.16,e.id);break;
      case 'breakArm':show(C.weapon(r).name,'bad',1.67,'wear');break;
      case 'message':{
        const reply=messages[e.text];
        if(reply)show(reply[1],'bad',1.92,reply[0]);
        else show(e.text,'bad',1.92);
        break;
      }
    }
  }
  function labels(r,guide,ear,lure,pressure){
    const h=r.hero,mark=new Set(),pending=[];
    function tag(id,x,y,html,cls,priority=1,height=26,wide=30){
      pending.push({id,x,y,html,cls,priority,height,wide});
    }
    function field(id,a,z,html,cls,p=1,rng=10,width=32){
      if(dist(h,a)>rng)return;
      const v=scene.project(a.x,a.y,z);
      if(!v.on||v.x<12||v.x>W-12||v.y<87||v.y>H-76)return;
      tag(id,v.x,v.y,html,cls,p,27,width);
    }
    const head=scene.project(h.x,h.y,.77);
    if(echo&&r.real-echo.at>1.08)echo=null;
    if(echo&&!G.arm){
      const {icon,label,n,tone}=echo;
      const symbol='<b role="img" aria-label="'+label+'">'+I(icon,23)+n+'</b>';
      tag('echo',head.x,head.y-51,symbol,'echo '+tone,11,34,n?52:34);
    }
    if(G.arm&&r.drill==='ambulance'&&!r.stats.throw&&r.stats.meters<2&&C.aim(r,CFG.aidBait)){
      const p=scene.project(CFG.aidBait.x,CFG.aidBait.y);
      if(p.x>=24&&p.x<=W-24)tag('bait',p.x,p.y,I('throw',24),'baitMark'+(G.aim?' aiming':''),14,46,46);
    }
    if(!G.arm)for(const [i,p] of ear.entries()){
      const u=p.close?49:67;
      const tip=scene.project(h.x+Math.cos(p.a),h.y+Math.sin(p.a),.77);
      const a=Math.atan2(tip.y-head.y,tip.x-head.x);
      tag('hear'+i,head.x+u*Math.cos(a),head.y+u*Math.sin(a),I('ear',16),'listening'+(p.close?' close':''),9);
    }
    const target=pressure.first;
    const busy=G.arm||pressure.crowd||pressure.winding||pressure.close&&r.street.eyes||h.swing||pressure.fallen;
    for(const z of r.zombies){
      if(z.down>=0||!scene.cast.ids.has(z.id)||dist(z,h)>14.4)continue;
      const danger=z.state==='hunt',hold=z.stun>r.t,alert=z.state==='check'||z.sense>.08;
      const hot=z.wind>r.t||z.shouting>r.t;
      const active=C.distracted(r,z);
      if(!hold&&!hot&&(lure.includes(z.id)||active)){
        const k=active?clamp((z.focus-r.t)/CFG.focusSeconds):1;
        const html=I(active?'ear':'throw',16)+(active?'<i style="width:'+Math.ceil(24*k)+'px"></i>':'');
        field('lure'+z.id,z,2.52,html,'enemyMark lured '+(active?'active':'plan'),8,15,28);
        continue;
      }
      if(z===target&&(hot||hold||alert&&!danger)){
        const s=hold?'✦':hot?'!':'?';
        const gauge=z.hp<z.max&&dist(h,z)<5?'<i class="life" style="--remaining:'+Math.max(1,Math.round(100*z.hp/z.max))+'%"></i>':!danger&&!hold&&z.sense>.04?'<i style="width:'+Math.ceil(24*z.sense)+'px"></i>':'';
        const cls='enemyMark '+(hold?'stun':hot&&z.wind-r.t<=CFG.melee.parry?'counter':danger?'red':alert?'gold':'sage')+(z.rally>r.t&&!hot&&!hold?' rally':'');
        if(z.wind>r.t){
          // На ближней стороне улицы голова нападающего проецируется на Фила.
          // Держим предупреждение на луче к нападающему, вне обоих силуэтов.
          const v=scene.project(z.x,z.y,.77),a=Math.atan2(v.y-head.y,v.x-head.x);
          const d=clamp(Math.hypot(v.x-head.x,v.y-head.y)+27,47,72);
          tag('z'+z.id,head.x+d*Math.cos(a),head.y+d*Math.sin(a),s+gauge,cls,13);
        }else field('z'+z.id,z,z.kind==='walker'?2.41:2.65,s+gauge,cls,4,15,25);
      }
    }
    for(const n of Object.values(r.survivors)){
      if(n.state==='safe'||!scene.cast.ids.has(n.id))continue;
      const following=n.state==='follow',doc=n.id==='marta';
      const symbol=I(following?'follow':doc?'kit':'person',following?20:17);
      field('n'+n.id,n,2.63,following?symbol:symbol+n.name,'npcMark',7,13,following?32:64);
    }
    const a=guide.line[0]||guide.button;
    const same=dist(a,guide.button)<.54;
    const pin=same&&!guide.via&&C.indoor(guide.dest);
    const close=pin?C.mark(guide.dest,r):dist(h,a)<1.9;
    let v=pin?scene.project(pin.x,pin.y,pin.z):scene.project(a.x,a.y,1.08);
    const source=!busy&&(r.task?.kind==='search'?r.loot.find(l=>l.id===r.task.id):
      r.loot.find(l=>dist(l,h)<4&&prize(r,l)&&C.mark(l,r)));
    const key=prize(r,source);
    if(key){
      const location=C.siteOf(source)?.pin||C.indoor(source)||source;
      const p=scene.project(location.x,location.y,location.z||1.15);
      tag('source',p.x,p.y-23,art(key,34),'waypoint source',8,39,39);
    }
    if(!G.spar&&!G.arm&&!r.task&&!busy&&(!key||guide.dest.id!==source.id)&&(!close||!same&&dist(h,a)>1.35)){
      const l=21,u=r.real<briefUntil?166:H<630?128:151,R=W-l,b=H-(H<630?152:171);
      const screen=scene.project(h.x,h.y,.88);
      const dx=v.x-screen.x,dy=v.y-screen.y;
      const k=Math.min(1,dx===0?1:((dx>0?R:l)-screen.x)/dx,dy===0?1:((dy>0?b:u)-screen.y)/dy);
      const aim=k<.995||!same;
      const icon=aim?'<i style="transform:rotate('+Math.atan2(dy,dx)+'rad)">'+I('next',20)+'</i>':I(guide.via?(guide.window?'window':'door'):guide.icon,19);
      tag('destination',screen.x+k*dx,screen.y+k*dy,icon,'waypoint '+(aim?'edge':''),6,34,36);
    }
    if(!busy&&r.belt.key&&r.flags.power&&!r.tram){
      const pin=C.sites.siding.pin;
      field('booth',pin,pin.z+.68,I('radio',19),'npcMark',5,11);
    }
    if(!busy)for(const l of r.loot){
      if(l===source||l.id==='siding'&&r.belt.key&&r.flags.power||l.id===guide.dest.id||l.open&&!C.contents(l)||dist(l,h)<1.54||dist(l,h)>8.3||!C.see(r,h,l))continue;
      const place=C.siteOf(l)?.pin||C.indoor(l);
      field('l'+l.id,place||l,place?.z||1.47,I(l.dropped?'pack':'search',15),'itemMark',2,9);
    }
    if(!busy)for(const a of C.rooms){
      if(dist(h,a.win)<4.99&&dist(h,a.win)>1.73)field('win'+a.id,a.win,1.56,I('window',16),'itemMark',1);
      if(dist(h,a.door)<6.8&&dist(h,a.door)>1.87&&guide.via!==a.id&&!r.doors[a.id].broken)
        field('door'+a.id,a.door,1.27,I('door',16),'itemMark',1);
    }
    const taken=[{x:head.x,y:head.y,height:48,wide:28}];
    for(const v of pending.sort((a,b)=>b.priority-a.priority)){
      let node=visible.get(v.id);
      const overlaps=()=>taken.some(k=>Math.abs(k.y-v.y)<(v.height+k.height)*.53&&Math.abs(k.x-v.x)<(v.wide+k.wide)*.53);
      if(v.id==='source'&&overlaps()){
        // Если над прилавком слышны шаги, оставляем ухо на направлении
        // звука. Маркер можно сдвинуть к краю предмета, в обход плеча.
        const dx=v.x-head.x;
        if(Math.abs(dx)>20){
          v.x=head.x+Math.sign(dx)*Math.max(39,Math.abs(dx));
          if(overlaps())v.y+=18;
        }
        if(overlaps())v.y=Math.min(v.y,head.y-51);
      }
      if(v.id==='echo'&&overlaps()){
        v.y=head.y-24;v.x=head.x+48;
        if(overlaps())v.x=head.x-48;
      }
      if(overlaps()||v.y-v.height/2<(r.real<briefUntil?141:108)||v.y+v.height/2>H-137)continue;
      if(!node){node=document.createElement('span');world.append(node);visible.set(v.id,node);}
      taken.push(v);mark.add(v.id);
      if(node.key!==v.html){node.innerHTML=v.html;node.key=v.html;}
      if(node.className!==v.cls)node.className=v.cls;
      node.style.left=Math.round(clamp(v.x,v.wide/2+3,W-v.wide/2-3))+'px';node.style.top=Math.round(v.y)+'px';
    }
    for(const [id,n] of visible)if(!mark.has(id)){n.remove();visible.delete(id);}
  }
  // Подпись знакомит со знаком один раз за сеанс. Важные числа остаются при повторе.
  function hint(r,op,list,seen,ear,lure){
    const h=r.hero,first=list[0],type=first?.type;
    const teach=(key,signs,label,gesture='')=>({key,signs,label,gesture,once:true});
    const note=(key,signs,label='',gesture='')=>({key,signs,label,gesture});
    if(r.task)return;
    if(G.bot)return note('bot',['play'],'Автопилот');
    if(G.arm){
      if(!G.aim)return teach('aim',['throw','next','aim'],'Прицелься','tap');
      const reason=C.aimReason(r,G.aim.target);
      if(reason)return note(reason,['close'],throwHint[reason]);
      return note('lure',['ear',lure.length,'next','throw'],'','release');
    }
    if(G.waiting)return teach('wait',['fast','×'+CFG.signal.pass,'next','walk'],'Шаг отменит');
    if(h.bleed)return note('bleed',['wound','next','band','pack']);
    if(C.pinned(r)&&r.loot.some(l=>!l.open&&C.mark(l,r)))return teach('pinned',['push','next','search'],'Оттолкни');
    if(C.floorTarget(r)&&!h.swing)return teach('down',['stomp'],'Добить');
    if(C.weapon(r).ranged&&!r.ammo)return note('empty',['ammo',0,'next','switchArm']);
    if(op.first&&op.first.wind>r.t&&op.first.wind-r.t<=CFG.melee.parry)return teach('parry',['shield'],'Ответь');
    if(C.outOfBreath(r)||op.n&&h.energy<C.strikeCost(r))return teach('tired',['tired','next','energy'],'Передохни');
    if(op.why==='crowd')return teach('crowd',[C.weapon(r).ranged?'aim':'strike'],'Удерживай','retreat');
    if(type==='finish')return teach('finish',[op.quiet?'eyeOff':'star','finish'],op.quiet?'Тихий приём':'Приём');
    if(op.n&&seen&&op.why==='fight')return teach('fight',['strike','push'],'Бой','hold');
    if(type==='talk'){
      const marta=first.id==='marta';
      return note('give',[marta?(r.flags.radio?'kit':'radio'):'ration','next','talk'],marta?'Марта':'Лев');
    }
    if(!op.n&&(h.water<25||h.food<25)){
      const id=h.water<25?'water':'ration';
      return teach('need-'+id,[id,'next',r.bag[id]?'pack':'search'],id==='water'?'Жажда':'Голод');
    }
    if(seen)return teach('seen',['hide'],'За угол');
    if(r.street.tail)return r.street.cover?teach('still',['eyeOff'],'Замри'):
      teach('hide',['hide','sneak','next','eyeOff'],'Затаись');
    if(type==='vault'&&(h.restAt>r.t||h.gait!=='sneak'))return teach('vault',['window','noise','next','sneak'],'Тише');
    if(type==='power'&&r.flags.doctor&&r.belt.fuse)return C.quiet(r)?
      note('power',['switch','eyeOff'],'Без сирены'):note('loud',['switch','alarm','+5'],'Сирена');
    if(type==='relay')return teach('relay',['radio','noise','next'],'Гудок вдали');
    if(type==='tram'&&!r.flags.power)return note('powerless',['switch','next','signal'],'Нет тока');
    if(type==='tram'&&!r.belt.key)return note('key',['key','next','signal'],'Квартира 7');
    if(type==='tram')return note('tram',['signal','noise','crowd',r.flags.teacher?'+6':'+12'],'У перрона');
    if(type==='search'){
      const l=r.loot.find(a=>a.id===first.id);
      if(!l.open&&l.extra){
        if(C.quiet(r))return note('prize',['eyeOff','next',l.extra,'+1']);
        return teach('extra',['sneak','next',l.extra,'+1'],'За тишину');
      }
    }
    if(r.belt.key&&r.flags.power&&!r.tram&&C.mark(C.sites.siding,r))
      return teach('booth',['sneak','eyeOff','next','radio'],'Замри');
    if(type==='wait')return teach('skip',['fast','×'+CFG.signal.pass],'Ждать');
    if(r.tram?.ready&&dist(h,C.sites.siding)<2.06)return teach('doorTram',['tram','next'],'К двери');
    if(!r.tram&&r.street.heat>=CFG.attention.warn)return teach('heat',['noise','next','sneak'],'Тише');
    if(type==='door'&&r.stats.search===0&&!r.doors[first.id]?.open)return teach('enter',['door','window'],'Два входа');
    if(type==='alarm')return teach('alarm',['alarm','3 с'],'Сигнал');
    if(!r.up.sole&&C.map.shards.some(([x,y,d])=>dist(h,{x,y})<d+1.24&&C.see(r,h,{x,y})))
      return teach('glass',['glass','noise'],'Стекло');
    if(!r.flags.radio&&!r.stats.search&&!r.stats.trips&&dist(h,CFG.gate)<12&&!first&&!op.n&&!G.joy){
      if(r.stats.meters<.7&&!r.stats.throw&&!r.stats.kills){
        if(r.real<6)return teach('move',['drag'],'Веди','move');
        if(r.real<12)return teach('battery',['radio','next','battery'],'В магазине');
        return teach('jar',['throw','next','ear'],'Отвлеки');
      }
      if(!r.flags.fought&&!r.stats.kills&&r.stats.meters<5)return teach('vision',['eye'],'Поле зрения');
    }
    if(r.drill==='ambulance'&&!r.stats.throw&&r.stats.meters<2)return teach('bait',['throw','next','ear'],'Отвлеки');
    if(ear.some(q=>q.close))return teach('ear',['ear'],'Шаги рядом');
  }
  function prompt(t,r){
    const key=t?t.key+'|'+t.signs.join(',')+t.label:'';
    if(key!==helpText){
      helpText=key;help.hidden=!t;
      if(!t)return;
      const first=t.once&&!introduced.has(t.key);
      if(first)introduced.add(t.key);
      const word=!t.once||first?t.label:'';
      help.className=(t.gesture?'gesture '+t.gesture:'')+(t.key==='prize'?' prize':'');
      help.dataset.tip=t.key;
      const picture=t.gesture==='move'?dragDemo:t.signs.map(v=>typeof v==='number'||/^([+×]|\d)/.test(v)?'<b>'+esc(v)+'</b>':I(v,v==='next'?16:24)).join('')+
        (t.gesture?'<i>'+I('hand',25)+'</i>':'');
      help.innerHTML=picture+(word?'<strong>'+esc(word)+'</strong>':'');
      help.setAttribute('aria-label',t.gesture==='move'?'Веди пальцем по улице':t.label||t.signs.join(' '));
      helpUntil=t.once?r.real+(first?3.6:1.55):Infinity;
    }
    if(t&&r.real>=helpUntil)help.hidden=true;
  }
  function game(r){
    const h=r.hero,ops=C.opportunity(r),act=actions(r,G),first=act[0],goal=C.goal(r),pressure=C.pressure(r);
    const briefing=announce(r,goal);
    const key=(r.pin?.id||'')+' '+goal.title+' '+goal.target.id;
    if(!route||routeAt<r.t||routeAt===0||key!==guideKey){
      route=C.guide(r);routeAt=r.t+.17;guideKey=key;
    }
    const seen=r.zombies.some(z=>z.down<0&&z.state==='hunt'&&r.t-z.seen<.35&&dist(z,h)<12);
    const ear=C.hear(r);
    const lure=G.aim?C.lureTargets(r,G.aim.target):[];
    labels(r,route,ear,lure,pressure);
    for(const k of ['hp','energy','food','water']){
      const bar=get(k),n=Math.ceil(h[k]),line=bar.closest('.meter');
      bar.style.transform='scaleX('+clamp(h[k]/100)+')';
      str(get(k+'N'),String(n));
      if(line.getAttribute('aria-valuenow')!==String(n))line.setAttribute('aria-valuenow',n);
      line.classList.toggle('low',n<25);
    }
    hud.classList.toggle('need-supplies',Math.min(h.food,h.water)<25);
    const w=C.weapon(r),spare=r.arms[1],active=r.arms[0];
    const kit=w.id+':'+(spare?.id||'')+':'+(active?.left||0)+':'+r.ammo;
    if(hand.dataset.key!==kit){
      hand.dataset.key=kit;
      const ratio=active?active.left/w.life:1;
      hand.className=ratio<.26?'worn':'';
      hand.setAttribute('aria-label',w.name+(active?' · '+active.left+' из '+w.life:'')+(spare?' · сменить на '+C.weapons[spare.id].name:' · оружие'));
      hand.innerHTML=I(w.id,27)+(ratio<.26?I('wear',15,'crack'):'')+(spare?'<span class="spare">'+I(spare.id,15)+'</span>':'')+
        (w.ranged?'<em>'+r.ammo+'</em>':'')+(active?'<u><b style="width:'+ratio*100+'%"></b></u>':'');
    }
    const status=time(r.clock)+r.weather+C.day(r);
    if(weather!==status){
      weather=status;lClock.innerHTML='<em>'+time(r.clock)+'</em><small>'+I(r.weather,16)+C.day(r)+'</small>';
      lClock.setAttribute('aria-label','День '+C.day(r)+', '+time(r.clock)+' · '+({dusk:'вечер',night:'ночь',day:'день',rain:'дождь'})[r.weather]);
    }
    const remaining=r.tram&&!r.tram.ready?Math.ceil(Math.max(0,r.tram.at-r.t)):0;
    const distance=Math.round(route.distance),entry=route.via?(route.window?'window':'door'):'';
    const targetKey=[G.spar?.count,r.stats.kills,route.icon,route.title,entry,distance,remaining,briefing].join('|');
    if(goalKey!==targetKey){
      goalKey=targetKey;
      const title=G.spar?'Побеждено '+r.stats.kills+' из '+G.spar.count:route.title+' · '+route.hint+' · '+distance+' м';
      goalButton.setAttribute('aria-label',(briefing&&r.pin?goal.title+' · ':'')+title+' · Карта района');goalButton.title=title;
      const symbol=G.spar?'finish':route.icon;
      if(hIcon.dataset.i!==symbol){hIcon.dataset.i=symbol;hIcon.innerHTML=I(symbol,24);}
      str(hName,G.spar?r.stats.kills+' / '+G.spar.count:goals[route.title]||route.title);
      hSub.innerHTML=G.spar?'':remaining?I('time',16)+remaining+' с':(entry?I(entry,17):'')+distance+' м';
    }
    const street=r.street,shadow=street.hiding,alert=r.t-street.heard<CFG.attention.signal,alarm=street.alarm;
    const mob=street.eyes>=CFG.effort.watchers;
    get('energy').closest('.meter').classList.toggle('chased',mob);
    const count=pressure.crowd?pressure.standing:pressure.close;
    const eye=seen?'spotted':street.tail?'trail':shadow?'eyeOff':street.cover?'hide':h.hidden?'eyeOff':count?'person':'';
    const tone=seen||mob?'red':street.tail?'amber':'mint';
    const tired=C.outOfBreath(r),miniState=[!!h.bleed,tired,eye,tone,count].join('|');
    if(miniState!==mini){
      const label=seen?'Замечен':street.tail?'Ищут':shadow?'Скрыт':street.cover?'Затаиться':h.hidden?'В тени':'';
      const pressureName=count?(pressure.crowd?'Стая':'Рядом')+' · '+count:'';
      const badge=(cls,title,body)=>'<span class="'+cls+'" role="img" aria-label="'+title+'">'+body+'</span>';
      const status=(h.bleed?I('wound',18):'')+(tired?I('tired',18):'');
      conditions.innerHTML=(status?badge('red',[h.bleed?'Рана':'',tired?'Устал':''].filter(Boolean).join(', '),status):'')+
        (eye?badge(tone,[label,pressureName].filter(Boolean).join(', '),I(eye,20)+(pressure.crowd?I('crowd',18):'')+(count||'')):'');
      mini=miniState;
    }
    const hideBar=conditions.lastElementChild;
    if(hideBar&&street.cover&&!shadow)hideBar.style.setProperty('--hide',clamp((r.t-street.start)/CFG.attention.hide));
    else if(hideBar?.style.getPropertyValue('--hide'))hideBar.style.removeProperty('--hide');
    conditions.classList.toggle('hiding',street.cover&&!shadow);
    if(rail.dataset.mode!==h.gait){
      rail.dataset.mode=h.gait;
      for(const p of paceButtons){
        p.classList.toggle('on',p.dataset.id===h.gait);p.setAttribute('aria-pressed',String(p.dataset.id===h.gait));
      }
    }
    paceButtons[2].classList.toggle('spent',tired);
    const heat=street.heat/CFG.attention.cap,high=street.heat>=CFG.attention.warn;
    const level=alert?bars.length:Math.floor(heat*bars.length);
    sound.hidden=!alert&&street.heat<=0&&h.noise<=CFG.attention.safeSound&&h.gait==='sneak';
    if(!sound.hidden){
      const label=alert?(alarm?.n?'На шум · '+alarm.n:'Грохот'):high?'Громко':'Шум';
      str(volume,alert&&alarm?.n?'+'+alarm.n:'');
      if(sound.getAttribute('aria-label')!==label)sound.setAttribute('aria-label',label);
      sound.classList.toggle('alarm',alert);sound.classList.toggle('warning',high&&!alert);
      sound.classList.toggle('audible',h.noise>CFG.attention.safeSound);
      const value=String(alert?100:Math.floor(heat*100));
      if(sound.getAttribute('aria-valuenow')!==value)sound.setAttribute('aria-valuenow',value);
      bars.forEach((v,i)=>v.classList.toggle('on',i<level||heat>0&&!i));
    }
    jar.classList.toggle('on',G.arm);str(jar.querySelector('b'),String(r.bag.jar||0));str(bag.querySelector('b'),C.count(r.bag)+'/'+C.capacity(r));
    if(jar.getAttribute('aria-pressed')!==String(G.arm))jar.setAttribute('aria-pressed',String(G.arm));
    jar.classList.toggle('coach',!G.arm&&r.drill==='ambulance'&&!r.stats.throw&&r.stats.meters<2);
    paceButtons[0].classList.toggle('coach',!!(G.escapeDrill&&street.tail&&h.gait!=='sneak'));
    jar.classList.toggle('empty',!r.bag.jar);
    prompt(hint(r,ops,act,seen,ear,lure),r);
    task.hidden=!r.task;
    if(r.task){
      const quiet=r.task.quiet,source=r.task.kind==='search'&&r.loot.find(a=>a.id===r.task.id);
      const extra=quiet&&source?.extra,find=prize(r,source);
      const k=clamp((r.t-r.task.at)/r.task.duration),type=r.task.kind;
      const symbol={vault:'window',search:'search',power:'switch',escape:'tram'}[type];
      const loud=r.task.fast||r.task.loud||type==='power'&&!quiet;
      const key=[type,quiet,loud,extra,find].join('|');
      if(task.dataset.kind!==key){
        task.dataset.kind=key;
        task.innerHTML='<span>'+I(symbol,22)+(find?art(find,34):'')+(loud?I('noise',21,'red'):quiet?I('eyeOff',21,'mint'):'')+
          (extra?I(extra,22)+'+1':'')+'</span><u><b></b></u>';
        task.setAttribute('aria-label',({vault:'Через окно',search:'Обыск',power:'Пуск',escape:'В вагон'})[type]+
          (find?' · '+C.item[find].name:'')+(loud?' · с шумом':quiet?' · тихо':'')+(extra?' · '+C.item[extra].name+' +1':''));
      }
      task.querySelector('b').style.transform='scaleX('+k+')';
    }
    const counter=ops.first&&C.nearby(r,2.88).some(z=>z.wind>r.t&&z.wind-r.t<=CFG.melee.parry);
    const shove=ops.first&&dist(ops.first,h)<=2.88&&!r.task&&!h.swing&&(counter||h.energy>=C.pushCost(r))&&r.t-h.push>=CFG.pushCD;
    const floor=C.floorTarget(r);
    const canFight=!r.task&&(h.swing||G.attack!=null||ops.n||floor||C.targets(r,w,Math.max(CFG.melee.ready,w.reach)).length);
    // Палец, который держит удар, остаётся на месте, даже если появился добивающий приём.
    const opList=[];
    const verb=(action,icon,label,cls='',id='')=>opList.push({action,icon,label,cls,id});
    const add=(a,key)=>{
      if(!a)return;
      const find=a.type==='search'&&prize(r,r.loot.find(l=>l.id===a.id));
      verb(key,signFor(a,r,G),a.label+(find?' · '+C.item[find].name:''),(a.type==='finish'?'finish ':'')+(!opList.length?'primary':''),a.type+':'+a.id);
      if(find)opList.at(-1).find=find;
    };
    if(G.arm)verb('arm','close','Отмена','primary');
    else{
      if(canFight){
        const down=h.swing?h.swing.ground:floor;
        verb('strike',down?'stomp':w.ranged?'aim':'strike',down?'Добить':w.ranged?'Огонь':'Бить','primary strike'+(down?' ground':''));
      }
      if(!h.swing)add(first,'main');
      if(shove)verb('push',counter?'shield':'push',counter?'Ответить':C.pushCost(r)?'Толкнуть':'Отпор',counter?'counter':'');
      if(!h.swing&&opList.length<3)add(act[1],'alt');
    }
    const verbKey=opList.map(x=>x.action+x.label+x.icon+x.cls+x.id).join('|');
    if(lastVerb!==verbKey){
      for(const [i,v] of opList.entries()){
        let b=verbs.children[i];
        if(!b){b=document.createElement('button');verbs.append(b);}
        // main/alt переиспользуют DOM. Проверка при отпускании пальца сверяет также цель.
        b.dataset.do=v.action;b.dataset.id=v.id;b.className='verb '+v.cls;
        b.setAttribute('aria-label',v.label);b.title=v.label;
        const sub=v.icon==='alarm'?'3 с':v.icon==='fast'?'×'+CFG.signal.pass:v.icon==='finish'?
          (ops.two||C.routines[C.upcoming(r)].moves.length===3?'×3':'×2'):'';
        b.innerHTML=I(v.icon,i===0?34:29)+(sub?'<small>'+sub+'</small>':'')+(v.find?'<b class="target">'+I(v.find,21)+'</b>':'');
      }
      while(verbs.children.length>opList.length)verbs.lastChild.remove();
      lastVerb=verbKey;
    }
    if(canFight&&!G.arm){
      const swing=h.swing,button=verbs.firstChild,k=swing?clamp((r.t-swing.at)/(swing.end-swing.at)):1;
      button.style.setProperty('--ready',k);
      button.classList.toggle('held',G.attack!=null);
      button.classList.toggle('empty',!swing&&(floor?h.energy<CFG.groundHit.cost:w.ranged&&!r.ammo||h.energy<C.strikeCost(r)));
    }
  }
  function cinematic(r){
    const f=r.fight,c=C.cue(r),k=f.stage,shock=r.real-f.at;
    film.style.setProperty('--take',String(k==='intro'?Stage.smooth(shock/CFG.cue.intro):1));
    const clip=f.shots[f.i].clip;
    const cache=clip+k+f.i+f.routine+f.shots.length+(c?.flash?'f':'')+(c?.gesture||'')+f.quiet;
    if(shotKey!==cache){
      shotKey=cache;
      const badges=f.shots.map((_,i)=>'<b class="'+(i<f.i||i===f.i&&k==='move'?'done':i===f.i?'now':'')+'"></b>').join('');
      const title=f.title&&!(G.lesson&&G.lesson.i<2)?f.title:clip==='brace'&&f.heavy?'Громила':clips[clip];
      flightName.innerHTML='<span>'+badges+'</span><strong>'+title+'</strong>';
      const label={tap:'Коснись',swipe:'Проведи',hold:'Удерживай'};
      const symbol=c?.gesture==='swipe'?'swipe':c?.gesture==='hold'?'hold':'hand';
      const first=c&&!introduced.has('cue-'+c.gesture);
      if(first)introduced.add('cue-'+c.gesture);
      const word=c?c.flash?'Ещё раз':first?label[c.gesture]:'':k==='miss'?'Срыв':'';
      const badge=c?c.flash?'retry':symbol:k==='miss'?'noise':k==='move'&&f.perfect?'check':'';
      caption.innerHTML=(badge?I(badge,25):'')+word;
      caption.setAttribute('aria-label',word||(c?label[c.gesture]:badge?'Точно':''));
      cursor.hidden=!c;arrow.hidden=c?.gesture!=='swipe';press.toggleAttribute('hidden',c?.gesture!=='hold');
      touch.innerHTML=I(c?.gesture==='swipe'?'next':c?.gesture==='hold'?'hold':'hand',39);
      caption.className=k;
    }
    if(c){
      cursor.style.left=c.x*100+'%';cursor.style.top=c.y*100+'%';
      cursor.style.width=2*clamp(W*.14,48,61)+'px';
      cursor.className=c.gesture+(c.flash?' slip':'')+(c.left<.65?' late':'');
      if(c.gesture==='swipe'){
        const dx=(c.toX-c.x)*W,dy=(c.toY-c.y)*H,angle=Math.atan2(dy,dx);
        arrow.style.left=c.x*100+'%';arrow.style.top=c.y*100+'%';
        arrow.style.width=Math.hypot(dx,dy)+'px';arrow.style.transform='rotate('+angle+'rad)';
        touch.style.rotate=angle+'rad';
      }else touch.style.rotate='';
      if(c.gesture==='hold')press.style.strokeDashoffset=String(100-100*c.progress);
      timer.style.strokeDashoffset=String(100-100*c.left/c.duration);
    }
  }
  // Переключатель и изменившийся счётчик получают отклик на месте.
  // Соседние строки остаются неподвижны, фокус и прокрутку сохраняем.
  function renderSheet(html,same){
    const list=sheet.querySelector('.content'),top=same&&list?list.scrollTop:0;
    const focus=same&&sheet.contains(document.activeElement)?document.activeElement.dataset:null;
    const old=new Map();
    const controls='[data-meter],[role=switch]';
    const key=el=>el.dataset.meter||el.dataset.id;
    const read=el=>el.getAttribute('aria-valuenow')??el.getAttribute('aria-checked');
    if(same)for(const el of sheet.querySelectorAll(controls))old.set(key(el),read(el));
    sheet.classList.toggle('updating',same);
    sheet.innerHTML=sheetHTML=html;
    const claim=sheet.querySelector('[data-claim]');
    if(claim&&claim.dataset.claim!==lastClaim){
      lastClaim=claim.dataset.claim;
      claim.classList.add('fresh');
    }
    sheet.querySelector('.content').scrollTop=top;
    if(same)for(const el of sheet.querySelectorAll(controls)){
      const before=old.get(key(el));
      if(before==null||before===read(el))continue;
      el.classList.add('changed');
      if(el.dataset.meter)el.style.setProperty('--from',Number(before)/Math.max(1,Number(read(el))));
    }
    if(focus?.do)for(const el of sheet.querySelectorAll('button[data-do]')){
      if(el.dataset.do===focus.do&&el.dataset.id===focus.id){el.focus({preventScroll:true});break;}
    }
  }
  function draw(r){
    if(previous!==r){
      routeAt=briefUntil=lastClaim=0;panelKey=helpText=goalKey=step=found='';
      help.hidden=true;previous=r;effect=echo=null;lastSpot=-10;shotKey='';toast.hidden=true;
    }
    if(performance.now()>hold)toast.hidden=true;
    const leaving=r.phase==='won'&&G.outro>0&&G.outro<Stage.endTime;
    frame.classList.toggle('departing',leaving);
    const overlay=G.panel||(['play','fight'].includes(r.phase)||leaving?'':r.phase);
    const inFight=r.phase==='fight',mode=!overlay&&!inFight&&!leaving;
    world.hidden=hud.hidden=!mode;film.hidden=!inFight||!!overlay;
    sheet.hidden=!overlay;
    sheet.classList.toggle('portrait',overlay==='medic');
    if(overlay&&renderedSheet!==overlay)toast.hidden=true;
    if(overlay){
      if(overlay==='map')briefUntil=0;
      const id=overlay+'|'+G.revision+'|'+r.event;
      if(panelKey!==id){
        const html=Sheets.view(r,G,overlay);
        // Смена размеров или повторная отрисовка между pointerdown и click
        // не должна удалять из DOM кнопку, на которой ещё лежит палец.
        if(renderedSheet!==overlay||sheetHTML!==html){
          renderSheet(html,renderedSheet===overlay);
        }
        renderedSheet=overlay;panelKey=id;
      }
    }else{
      panelKey=renderedSheet=sheetHTML='';
      if(inFight)cinematic(r);else if(!leaving)game(r);
    }
    // В открытом листе короткий ответ временно занимает место заголовка.
    // Не перекрываем ни предмет, ни действия с ним.
    if(!toast.hidden){
      const parent=overlay?sheet.querySelector('header'):frame;
      if(toast.parentElement!==parent)parent.appendChild(toast);
    }else if(toast.parentElement!==frame)frame.appendChild(toast);
    const fade=effect?clamp(1-(r.real-effect.at)/(effect.hurt?.48:.245)):0;
    if(fade>0&&effect){
      flash.className=effect.hurt?'damage':'hit';flash.style.opacity=String(fade**2*(Stage.reduced(r.settings)?.14:effect.hurt?.69:r.fight?.35:.5));
    }else flash.style.opacity='0';
    if(inFight!==filmMode){filmMode=inFight;frame.classList.toggle('cinema',inFight);}
    frame.classList.toggle('calm',Stage.reduced(r.settings));
    frame.classList.toggle('blood',r.hero.hp<=28&&mode);
  }
  function throwTarget(p){
    // Магнитная область совпадает с видимым кружком, только до первого броска в пробной сцене.
    if(visible.has('bait')){
      const v=scene.project(CFG.aidBait.x,CFG.aidBait.y);
      if(Math.hypot(p.x-v.x,p.y-v.y)<=23)return CFG.aidBait;
    }
    return scene.ground(p.x,p.y);
  }
  function resize(){W=frame.clientWidth;H=frame.clientHeight;}
  function refresh(){panelKey='';routeAt=0;}
  resize();
  return {draw,resize,show,stick,react,refresh,throwTarget};
}
return {create,time,esc,actions,throwHint};
})();
