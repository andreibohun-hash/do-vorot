// Весь слой поверх сцены живёт в координатах портретной рамки.
const Interface=(()=>{
'use strict';
const C=Shift,I=glyph,{dist,clamp,CFG}=C;
const $=id=>document.getElementById(id);
const put=(node,s)=>{if(node.innerHTML!==s)node.innerHTML=s;};
const str=(node,s)=>{if(node.textContent!==s)node.textContent=s;};
const pad=n=>String(Math.floor(n)).padStart(2,'0');
const time=v=>pad(v%24)+':'+pad((v*60)%60);
const icon=(id,i,label,cls='')=>'<button class="tool '+cls+'" data-do="'+id+'" aria-label="'+label+'">'+I(i,24)+'</button>';
const pace={sneak:'Тихо',walk:'Шаг',run:'Бег'};
const clips={turn:'Тихий захват',toss:'Переброс',sweep:'Подсечка',counter:'Перехват',cross:'В развороте',brace:'Громила'};
const esc=txt=>String(txt).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function create(scene,G){
  const frame=$('frame'),hud=$('hud'),film=$('film'),joy=$('joy'),sheet=$('sheet'),world=$('world'),flash=$('flash'),toast=$('toast');
  const get=id=>document.getElementById(id);
  hud.innerHTML='<div id="status">'+
    '<button data-do="health" id="portrait" aria-label="Состояние и припасы"><img src="assets/ui/hero.png" alt=""></button>'+
    '<div class="vital"><div class="meter red">'+I('hp',15)+'<u><b id="hp"></b></u><em id="hpN"></em></div>'+
    '<div class="meter mint">'+I('energy',15)+'<u><b id="energy"></b></u><em id="energyN"></em></div></div>'+
    '<div id="clock"></div>'+icon('pause','pause','Пауза')+'</div>'+
    '<div id="route"><button data-do="map" id="goal"><b id="goalIcon"></b><span><strong id="goalTitle"></strong><small id="goalSub"></small></span></button>'+
    icon('map','map','Карта района','cart')+'</div><div id="conditions"></div>'+
    '<div id="help"></div><div id="progress"></div><div id="verbs"></div>'+
    '<div id="bottom"><div id="pace">'+Object.keys(pace).map(k=>'<button data-do="gait" data-id="'+k+'">'+I(k,25)+'<small>'+pace[k]+'</small></button>').join('')+
    '</div><div id="sound">'+I('ear',19)+'<div>'+[1,2,3,4,5].map(()=>'<i></i>').join('')+'</div></div>'+
    '<button data-do="arm" id="jar" aria-label="Бросить банку">'+I('jar',26)+'<b></b></button>'+
    '<button data-do="bag" id="bag" aria-label="Рюкзак">'+I('pack',26)+'<b></b></button></div>';
  film.innerHTML='<div class="bar top"></div><div class="bar base"></div>'+icon('pause','pause','Приостановить схватку')+
    '<div id="takeName"></div><div id="cue"><svg viewBox="0 0 100 100"><circle class="cueGuide" cx="50" cy="50" r="44"/><circle id="timer" cx="50" cy="50" r="44" pathLength="100"/></svg>'+
    '<div class="touchTarget">'+I('hand',39)+'</div></div><div id="cuePrompt"></div>';
  const flightName=get('takeName'),cursor=get('cue'),timer=get('timer'),caption=get('cuePrompt'),help=get('help'),verbs=get('verbs'),task=get('progress');
  const hName=get('goalTitle'),hSub=get('goalSub'),hIcon=get('goalIcon'),lClock=get('clock'),conditions=get('conditions');
  const paceButtons=[...get('pace').children],bars=[...get('sound').querySelectorAll('i')],jar=get('jar'),bag=get('bag');
  const visible=new Map();
  let hold=0,previous=null,route=null,routeAt=0,weather='',lastVerb='',shotKey='',msgAt=0,W=0,H=0;
  let panelKey='',renderedSheet='',mini='',guideKey='',helpText='',effect=null,filmMode=false;
  function show(text,style='',seconds=2){
    toast.hidden=false;toast.className=style;toast.textContent=text;hold=performance.now()+seconds*1000;
  }
  function stick(j){
    joy.hidden=!j;if(!j)return;
    joy.style.transform='translate3d('+Math.round(j.ox)+'px,'+Math.round(j.oy)+'px,0)';
    joy.firstElementChild.style.transform='translate3d('+j.dx+'px,'+j.dy+'px,0)';
  }
  function react(e,r){
    const text={tired:'Переведи дух',failed:'Вырвись и отойди',alarm:'Сигнализация через 3 с. Беги!',
      follow:(e.name||'')+' идёт за тобой',power:'На линии есть ток. К рубильнику идёт стая!',called:'На шум идут мертвецы',arrive:'Вагон ждёт у перрона',
      hurt:e.bleed?'Рана кровоточит. Нужен бинт':'Здоровье −'+e.n,board:'Дверь укреплена',heal:'Марта перевязала раны',
      sleep:'Новый день. Подвезли припасы',use:C.item[e.id]?.name+' · использовано',craft:'Бинт готов',message:e.text,
      build:C.builds[e.id]?.name+' · готово',nightfall:'Стемнело. Ходоки вышли на улицы'};
    if(text[e.type])show(text[e.type],['hurt','alarm','power'].includes(e.type)?'bad':'',e.type==='hurt'?1.5:2.55);
    if(e.type==='noise'&&e.kind==='glass'&&e.here&&e.radius>3)show('Хруст стекла. Тебя слышно','bad',1.65);
    if(e.type==='bang'&&e.broke&&dist(e,r.hero)<9)show('Дверь выломали','bad');
    if(e.type==='slip')show('В светлый круг','brief',.61);
    if(['fight','beat','won','dead','home','loot'].includes(e.type)){toast.hidden=true;stick(null);effect=null;}
    if(e.type==='impact'||e.type==='hurt')effect={at:r.real,hurt:e.type==='hurt'};
    if(['door','power','leave','retry','enter','taken','follow','called','return','loot'].includes(e.type))routeAt=0;
    if(e.type==='return'&&!e.miss&&e.n===2&&!G.lesson)show(e.heavy?'Громила повержен':'Двое подряд','brief',1.06);
  }
  function labels(r,guide,op,acts,ear,lure){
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
    for(const [i,p] of ear.entries()){
      const u=p.close?49:67;
      tag('hear'+i,head.x+u*Math.cos(p.a),head.y-u*Math.sin(p.a),I('ear',16),'listening'+(p.close?' close':''),9);
    }
    for(const z of r.zombies){
      if(z.down>=0||!scene.cast.ids.has(z.id)||dist(z,h)>14.4)continue;
      const danger=z.state==='hunt',hold=z.stun>r.t,alert=z.state==='check'||z.sense>.08;
      const hot=z.wind>r.t||z.shouting>r.t;
      const active=C.distracted(r,z);
      if(!hold&&!hot&&(lure.includes(z.id)||active)){
        const k=active?clamp((z.focus-r.t)/CFG.focusSeconds):1;
        const html=I(active?'ear':'jar',17)+(active?'<i style="width:'+Math.ceil(24*k)+'px"></i>':'');
        field('lure'+z.id,z,2.52,html,'enemyMark lured '+(active?'active':'plan'),8,15,28);
        continue;
      }
      if(danger||hold||alert||z.kind!=='walker'){
        const s=hold?'✦':hot?'!!':danger?'!':alert?'?':z.kind==='runner'?'Бегун':z.kind==='loader'?'Громила':'Крикун';
        const gauge=!danger&&!hold&&z.sense>.04?'<i style="width:'+Math.ceil(24*z.sense)+'px"></i>':'';
        field('z'+z.id,z,z.kind==='walker'?2.41:2.65,s+gauge,'enemyMark '+(hold?'stun':danger?'red':alert?'gold':'sage'),4,15,s.length>3?63:25);
      }
    }
    for(const n of Object.values(r.survivors)){
      if(n.state==='safe'||!scene.cast.ids.has(n.id))continue;
      field('n'+n.id,n,n.state==='wait'?2.22:2.58,I('person',14)+n.name,'npcMark',3,13,63);
    }
    const a=guide.line[0]||guide.button;
    let v=scene.project(a.x,a.y,1.08);
    const same=dist(a,guide.button)<.54,close=dist(h,a)<1.9;
    if(!G.arm&&!r.task&&(!close||!same&&dist(h,a)>1.35)){
      const l=21,u=H<630?128:151,R=W-l,b=H-(H<630?152:171);
      const screen=scene.project(h.x,h.y,.88);
      const dx=v.x-screen.x,dy=v.y-screen.y;
      const k=Math.min(1,dx===0?1:((dx>0?R:l)-screen.x)/dx,dy===0?1:((dy>0?b:u)-screen.y)/dy);
      const aim=k<.995||!same;
      const icon=aim?'<i style="transform:rotate('+Math.atan2(dy,dx)+'rad)">'+I('next',20)+'</i>':I(guide.via?(guide.window?'window':'door'):guide.icon,19);
      tag('destination',screen.x+k*dx,screen.y+k*dy,icon,'waypoint '+(aim?'edge':''),6,34,36);
    }
    for(const l of r.loot){
      if(l.id===guide.dest.id||l.open&&!C.count(l.goods)||dist(l,h)<1.54||dist(l,h)>8.3||!C.see(r,h,l))continue;
      field('l'+l.id,l,1.47,I(l.dropped?'pack':'search',15),'itemMark',2,9);
    }
    for(const a of C.rooms){
      if(dist(h,a.win)<4.99&&dist(h,a.win)>1.73)field('win'+a.id,a.win,1.56,I('window',16),'itemMark',1);
      if(dist(h,a.door)<6.8&&dist(h,a.door)>1.87&&guide.via!==a.id&&!r.doors[a.id].broken)
        field('door'+a.id,a.door,1.27,I('door',16),'itemMark',1);
    }
    const taken=[];
    for(const v of pending.sort((a,b)=>b.priority-a.priority)){
      let node=visible.get(v.id);
      if(taken.some(k=>Math.abs(k.y-v.y)<(v.height+k.height)*.53&&Math.abs(k.x-v.x)<(v.wide+k.wide)*.53))continue;
      if(!node){node=document.createElement('span');world.append(node);visible.set(v.id,node);}
      taken.push(v);mark.add(v.id);
      if(node.key!==v.html){node.innerHTML=v.html;node.key=v.html;}
      if(node.className!==v.cls)node.className=v.cls;
      node.style.left=Math.round(clamp(v.x,v.wide/2+3,W-v.wide/2-3))+'px';node.style.top=Math.round(v.y)+'px';
    }
    for(const [id,n] of visible)if(!mark.has(id)){n.remove();visible.delete(id);}
  }
  function hint(r,op,list,seen,ear,lure){
    const h=r.hero,first=list[0];
    if(G.bot)return 'Автопилот · '+({idle:'ожидание',random:'наугад',miss:'промахи',rush:'бег',careful:'через двери',ghost:'через окна',family:'спасти обоих'}[G.bot.policy]||'по цели');
    if(G.arm)return G.aim?(C.aim(r,G.aim.target)?(lure.length?'Услышат · '+lure.length+' · отпусти для броска':'Отпусти для броска · к Филу для отмены'):'Выбери свободное место ближе'):'Укажи на дороге место для броска';
    if(r.task)return '';
    if(h.bleed>0)return 'Кровотечение · открой рюкзак';
    if(op.why==='crowd')return 'Стая! Оттолкни и беги';
    if(op.why==='energy'&&op.n)return 'Мало сил · отступи';
    if(first?.type==='finish'&&!r.flags.fought)return op.quiet&&!op.two?'Подкрался сзади. Жми «Тихо снять»':'Жми «'+first.label+'» · '+(op.two?'два касания':'одно касание');
    if(ear.length)return ear.some(q=>q.close)?'Совсем рядом слышны шаги':'Кто-то есть за укрытием';
    if(first?.type==='door'&&r.stats.search===0)return 'Открой дверь или залезь в окно сбоку';
    if(first?.type==='search'&&r.stats.search===0)return 'Стой на месте во время обыска';
    if(seen)return 'Тебя видят · зайди за укрытие';
    if(!first&&r.zombies.some(z=>C.distracted(r,z)&&dist(h,z)<8&&scene.cast.ids.has(z.id)))
      return h.gait==='sneak'?'Крадись, пока отвлечены':'Переключись на «Тихо»';
    if(!r.up.sole&&C.map.shards.some(([x,y,d])=>dist(h,{x,y})<d+1.24&&C.see(r,h,{x,y})))return 'Осторожно, стекло выдаёт шаги';
    if(h.hidden)return 'В зарослях тебя труднее заметить';
    const opening=!r.flags.radio&&!r.stats.search&&!r.stats.trips&&dist(h,CFG.gate)<12;
    if(opening&&!first&&r.stats.meters<.7&&!r.stats.throw){
      if(r.real<6)return 'Веди пальцем, чтобы идти';
      if(r.real<12)return 'Рация села. Батарея у кассы за дорогой';
      return 'Банкой можно отвлечь ходока';
    }
    if(opening&&!r.flags.fought&&r.stats.meters<8&&op.first)return 'Подкрадись со спины или обойди';
    if(opening&&!r.flags.fought&&r.stats.meters<5)return 'Оранжевый сектор — взгляд ходока';
    if(first?.type==='alarm')return 'Сигнал отвлечёт стаю через 3 с';
    if(!r.flags.radio&&r.belt.battery)return 'Верни аккумулятор к воротам';
    if(h.still>6&&r.stats.kills>0&&r.stats.throw===0&&r.bag.jar)return 'Брось банку, чтобы увести ходоков';
    return '';
  }
  function game(r){
    const h=r.hero,ops=C.opportunity(r),act=C.actions(r),first=act[0],goal=C.goal(r);
    const key=(r.pin?.id||'')+' '+goal.i+goal.target.id;
    if(!route||routeAt<r.t||routeAt===0||key!==guideKey){
      route=C.guide(r);routeAt=r.t+.17;guideKey=key;
    }
    const seen=r.zombies.some(z=>z.down<0&&z.state==='hunt'&&r.t-z.seen<.35&&dist(z,h)<12);
    const ear=C.hear(r);
    const lure=G.aim?C.lureTargets(r,G.aim.target):[];
    labels(r,route,ops,act,ear,lure);
    for(const k of ['hp','energy']){
      const n=Math.ceil(h[k]);get(k).style.transform='scaleX('+clamp(h[k]/100)+')';str(get(k+'N'),String(n));
    }
    const status=time(r.clock)+r.weather+C.day(r);
    if(weather!==status){
      weather=status;lClock.innerHTML=I(r.weather,23)+'<div><em>'+time(r.clock)+'</em><small>День '+C.day(r)+'</small></div>';
    }
    str(hName,route.title);
    str(hSub,(r.tram&&!r.tram.ready?'До прибытия '+Math.ceil(Math.max(0,r.tram.at-r.t))+' с':route.hint)+' · '+Math.round(route.distance)+' м');
    if(hIcon.dataset.i!==route.icon){hIcon.dataset.i=route.icon;hIcon.innerHTML=art(route.icon,36);}
    const small=(h.bleed?'<span class="red">'+I('band',15)+'Рана</span>':'')+(h.water<40?'<span>'+I('water',15)+'Жажда</span>':'')+
      (h.food<40?'<span>'+I('ration',15)+'Голод</span>':'')+(h.hidden||seen?'<span class="'+(seen?'red':'mint')+'">'+I(seen?'eye':'eyeOff',16)+(seen?'Видят':'В тени')+'</span>':'');
    if(small!==mini){conditions.innerHTML=small;mini=small;}
    for(const p of paceButtons)p.classList.toggle('on',p.dataset.id===h.gait);
    const level=Math.ceil(h.noise/2.39);
    bars.forEach((v,i)=>v.classList.toggle('on',i<level));
    jar.classList.toggle('on',G.arm);str(jar.querySelector('b'),String(r.bag.jar||0));str(bag.querySelector('b'),C.count(r.bag)+'/'+C.capacity(r));
    const s=hint(r,ops,act,seen,ear,lure);
    if(s!==helpText){
      const lesson=s==='Веди пальцем, чтобы идти';
      helpText=s;help.hidden=!s;help.className=(lesson?'lesson ':'')+(seen||ops.why==='crowd'?'danger':'');
      help.innerHTML=(lesson?I('hand',20):'')+esc(s);
    }
    task.hidden=!r.task;
    if(r.task){
      const k=clamp((r.t-r.task.at)/r.task.duration),msg={vault:'Через окно',search:r.task.fast?'Шумный обыск':'Тихий обыск',power:'Возвращаю ток',escape:'В вагон'};
      if(task.dataset.kind!==r.task.kind+!!r.task.fast){
        task.dataset.kind=r.task.kind+!!r.task.fast;
        task.innerHTML='<span>'+msg[r.task.kind]+'</span><u><b></b></u>';
      }
      task.querySelector('b').style.transform='scaleX('+k+')';
    }
    const shove=ops.first&&dist(ops.first,h)<=2.88&&!r.task&&h.energy>=C.pushCost(r)&&r.t-h.push>=CFG.pushCD;
    const second=act[1];
    let html='';
    const keyVerb=(a,kind)=>'<button data-do="'+kind+'" class="verb '+(a.type==='finish'?'finish ':'')+(kind==='main'?'primary':'')+'">'+
      I(a.icon,kind==='main'?29:21)+'<span>'+a.label+'</span></button>';
    if(G.arm)html=keyVerb({type:'cancelArm',icon:'close',label:'Отмена'},'arm');
    else{
      if(first)html+=keyVerb(first,'main');
      if(shove)html+=keyVerb({type:'push',icon:'push',label:C.pushCost(r)?'Толкнуть':'Отпор'},'push');
      if(second)html+=keyVerb(second,'alt');
    }
    if(lastVerb!==html){verbs.innerHTML=html;lastVerb=html;}
  }
  function cinematic(r){
    const f=r.fight,c=C.cue(r),k=f.stage,shock=r.real-f.at;
    film.style.setProperty('--take',String(k==='intro'?Stage.smooth(shock/CFG.cue.intro):1));
    const clip=f.shots[f.i].clip;
    const cache=clip+k+f.i+f.shots.length+(c?.flash?'f':'');
    if(shotKey!==cache){
      shotKey=cache;
      const badges=f.shots.map((_,i)=>'<b class="'+(i<f.i||i===f.i&&k==='move'?'done':i===f.i?'now':'')+'"></b>').join('');
      flightName.innerHTML='<span>'+badges+'</span><strong>'+clips[clip]+'</strong>';
      caption.textContent=k==='cue'?(f.i?'Ещё раз!':'Коснись круга'):k==='miss'?'Ускользнул':k==='move'&&f.perfect?'Точно!':'';
      cursor.hidden=!c;
      caption.className=k;
    }
    if(c){
      cursor.style.left=c.x*100+'%';cursor.style.top=c.y*100+'%';
      cursor.style.width=2*clamp(W*.14,48,61)+'px';
      cursor.className=(c.flash?'slip ':'')+(c.left<.65?'late':'');
      timer.style.strokeDashoffset=String(100-100*c.left/c.duration);
    }
  }
  function draw(r){
    if(previous!==r){routeAt=0;panelKey='';previous=r;effect=null;shotKey='';toast.hidden=true;}
    if(performance.now()>hold)toast.hidden=true;
    const leaving=r.phase==='won'&&G.outro>0&&G.outro<Stage.endTime;
    frame.classList.toggle('departing',leaving);
    const overlay=G.panel||(['play','fight'].includes(r.phase)||leaving?'':r.phase);
    const inFight=r.phase==='fight',mode=!overlay&&!inFight&&!leaving;
    world.hidden=hud.hidden=!mode;film.hidden=!inFight||!!overlay;
    sheet.hidden=!overlay;
    if(overlay){
      const id=overlay+'|'+G.revision+'|'+r.event;
      if(panelKey!==id){
        const prev=renderedSheet===overlay?sheet.querySelector('.content')?.scrollTop||0:0;
        const html=Sheets.view(r,G,overlay);
        sheet.innerHTML=html;
        const body=sheet.querySelector('.content');if(body)body.scrollTop=prev;
        renderedSheet=overlay;panelKey=id;
      }
    }else{
      panelKey=renderedSheet='';
      if(inFight)cinematic(r);else if(!leaving)game(r);
    }
    const fade=effect?clamp(1-(r.real-effect.at)/(effect.hurt?.48:.245)):0;
    if(fade>0&&effect){
      flash.className=effect.hurt?'damage':'hit';flash.style.opacity=String(fade**2*(r.settings.calm?.21:.73));
    }else flash.style.opacity='0';
    if(inFight!==filmMode){filmMode=inFight;frame.classList.toggle('cinema',inFight);}
    frame.classList.toggle('calm',r.settings.calm);
    frame.classList.toggle('blood',r.hero.hp<=28&&mode);
  }
  function resize(){W=frame.clientWidth;H=frame.clientHeight;panelKey='';}
  function refresh(){panelKey='';routeAt=0;}
  resize();
  return {draw,resize,show,stick,react,refresh};
}
return {create,time,esc};
})();
