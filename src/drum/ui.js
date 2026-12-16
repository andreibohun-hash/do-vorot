// Интерфейс «Двора-барабана». Знаки вместо слов; слово появляется только при первом показе вещи.
// Сверху путь ночи до трамвая и три секции ограды. Над миром — значки гнёзд и мест обыска. В паузе — карточки и перетаскивание.
const DrumUI=(()=>{
'use strict';
const D=Drum,{CFG,RAD,nests,sites,streets,items,family,clamp,polar}=D,Y=CFG.yard,S=DrumSigns,A=DrumArena;
const $=s=>document.querySelector(s);
const el=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;};
const streetSign=['shop','bridge','ambulance'];
const pips=lv=>'<span class="pips">'+[1,2,3].map(k=>'<i'+(k<=lv?' class="on"':'')+'></i>').join('')+'</span>';
const mmss=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const SITE_H={trunk:2.3,counter:2.5,kiosk:2.7,ambulance:2.3,bridge:2.2};
function create(api){
  const frame=$('#frame'),hud=$('#hud'),marks=$('#marks'),sheet=$('#sheet'),flash=$('#flash'),scene=api.scene,meta=api.meta;
  const calm=()=>scene.reduced();
  hud.innerHTML='<div class="top"><div class="path">'+[1,2,3,4,5,6].map(n=>'<i class="node">'+n+'</i>').join('')+'<span class="end">'+glyph('tram',18)+'</span></div>'+
    '<button class="menu" data-act="menu" aria-label="Пауза">'+glyph('pause',20)+'</button>'+
    '<div class="fences">'+streets.map((st,i)=>'<div class="sec" data-s="'+i+'" aria-label="'+st.name+'">'+S.icon(streetSign[i],16)+'<span class="bar"><i></i></span><b class="load"></b></div>').join('')+'</div></div>'+
    '<div class="banner"></div><div class="bottom"></div>';
  const path=hud.querySelector('.path'),nodes=[...hud.querySelectorAll('.node')],end=hud.querySelector('.end'),secs=[...hud.querySelectorAll('.sec')],
    banner=hud.querySelector('.banner'),bottom=hud.querySelector('.bottom'),topBar=hud.querySelector('.top'),frameBox=()=>frame.getBoundingClientRect();
  marks.innerHTML='<svg id="links"></svg>';
  const links=marks.querySelector('#links');
  const chips=nests.map(n=>{const e=el('div','nest slot');e.dataset.slot=n.i;marks.appendChild(e);return {e,key:'',x:0,y:0};});
  const spots=sites.map(()=>{const e=el('div','site off');marks.appendChild(e);return {e,key:''};});
  const tags=streets.map(()=>{const e=el('div','tag');marks.appendChild(e);return {e,key:''};});
  const ring=el('div','ring');marks.appendChild(ring);
  const bars=[0,1,2].map(()=>{const e=el('div','lhp','<i></i>');e.hidden=true;marks.appendChild(e);return e;});
  const hint=el('div','hint'),hand=el('div','hand',glyph('hold',40)),pin=el('div','pin','<i></i>');hud.appendChild(hint);marks.appendChild(hand);marks.appendChild(pin);
  const put=(e,p)=>{e.style.left=p.x.toFixed(1)+'px';e.style.top=p.y.toFixed(1)+'px';};
  const move=(e,x,y)=>{e.style.transform='translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0)';};
  const pulse=(e,frames,ms)=>{if(!calm()&&e.animate)e.animate(frames,{duration:ms,easing:'cubic-bezier(.16,.86,.27,1)'});};
  // ---------- слова при первом показе ----------
  const fresh=new Set();
  const word=key=>{if(meta.seen[key])return false;fresh.add(key);return true;};
  const flush=()=>{if(!fresh.size)return;for(const k of fresh)meta.seen[k]=1;fresh.clear();api.keep();};
  // ---------- расстановка знаков над миром ----------
  let layoutKey='',sizeKey='',mix=0;
  function layout(r,force){
    // нижний край верхней полосы меряется один раз на размер экрана: с вырезом она ниже
    const S0=scene.size(),sk=S0.W+'x'+S0.H;
    if(sk!==sizeKey){sizeKey=sk;scene.insetTop(topBar.getBoundingClientRect().bottom-frameBox().top);}
    const I=scene.info(),key=I.W+'x'+I.H+':'+I.mix.toFixed(3)+':'+I.cards.toFixed(3)+':'+I.rev;
    if(key===layoutKey&&!force)return false;
    layoutKey=key;mix=I.mix;
    for(const [i,c] of chips.entries()){
      const n=nests[i],p=scene.project(n.x,n.y,3.5-1.5*mix);
      c.x=p.x;c.y=p.y;put(c.e,p);
    }
    // значок дальнего места обыска не заезжает под верхнюю полосу: на коротком экране он опускается на сам предмет
    const roof=topBar.getBoundingClientRect().bottom-frameBox().top+21;
    for(const [i,s] of spots.entries()){const p=scene.project(sites[i].x,sites[i].y,SITE_H[sites[i].id]);p.y=Math.max(p.y,roof);put(s.e,p);}
    for(const [i,t] of tags.entries()){
      const st=streets[i],q=D.along(st,st.len-(i===1?3.9:4.6),0),p=scene.project(q.x,q.y,0);
      t.x=p.x;t.y=p.y;placeTag(t);
    }
    return true;
  }
  // подпись состава улицы целиком на экране, какой бы длинной она ни была
  function placeTag(t){
    const W=scene.info().W,half=t.e.offsetWidth/2+6;
    t.e.style.left=clamp(t.x||0,half,Math.max(half,W-half)).toFixed(1)+'px';t.e.style.top=(t.y||0).toFixed(1)+'px';t.e.style.transform='translate(-50%,-50%)';
  }
  // ---------- верхняя полоса ----------
  let topKey='',lowKey='',stageKey='';
  function syncTop(r,total){
    const key=r.wave+r.phase+(r.horn>=0?'h':'');
    if(key!==topKey){
      topKey=key;
      const cur=r.phase==='won'?6:r.wave;
      nodes.forEach((n,i)=>{n.className='node'+(i<cur?' done':i===cur&&r.phase!=='pause'?' now':i===cur?' now':'');});
      end.className='end'+(r.phase==='won'?' done':r.horn>=0||r.wave===5&&r.phase==='wave'?' near':'');
      path.style.setProperty('--done',(Math.min(6,cur)/6).toFixed(3));
    }
    if(r.phase==='wave'){
      const left=r.spawns.reduce((s,q)=>s+(q.extra?0:1),0)+r.zombies.reduce((s,z)=>s+(z.down<0&&!z.extra?1:0),0);
      const p=r.wave===5?clamp(r.wt/D.waves[5].dur):total?clamp(1-left/total):0;
      nodes[r.wave]?.style.setProperty('--p',p.toFixed(2));
    }else nodes[r.wave]?.style.setProperty('--p','0');
    let low=false,stages='';
    for(const [i,e] of secs.entries()){
      const hp=r.fence[i]/CFG.fence.hp,cls='sec'+(hp<=0?' gone':hp<=.25?' low':hp<=.5?' mid':'');
      if(e.className!==cls)e.className=cls;
      e.style.setProperty('--hp',hp.toFixed(3));
      if(hp<=.25&&r.phase==='wave')low=true;
      stages+=hp>.75?0:hp>.5?1:hp>.25?2:3;
    }
    if(stages!==stageKey){
      // секция перешла на следующую стадию разрушения
      if(stageKey&&[...stages].some((s,i)=>s>stageKey[i]))DrumAudio.ui.stage();
      stageKey=stages;
    }
    const lk=low?'low':'';
    if(lk!==lowKey){lowKey=lk;flash.className=lk;}
    // сколько ходоков сейчас давит на каждую улицу: громила считается за четверых
    const P=r.phase==='wave'?D.pressure(r):null;
    for(const [i,e] of secs.entries()){
      const n=P?P[i].weight:0,txt=n?String(n):'';
      const b=e.lastElementChild;
      if(b.textContent!==txt){b.textContent=txt;b.className='load'+(n>=14?' hot':n>=7?' warm':'');}
    }
  }
  // ---------- гнёзда ----------
  function nestHTML(it){return it?S.icon(it.id,mix>.5?26:18)+pips(it.lv)+'<span class="mark"></span>':'<span class="mark"></span>';}
  function syncNests(r){
    const wave=r.phase==='wave',carry=wave?r.hero.carry:null,b=r.beam,next=wave&&r.horn<0?(b.i+1)%6:-1;
    for(const [i,c] of chips.entries()){
      const it=r.nests[i];
      let act='';
      if(carry)act=!it?'plus':it.id===carry.id?(it.lv+carry.lv<=3?'merge':'full'):'swap';
      const key=(it?it.id+it.lv:'-')+act+(i===next?'n':'')+(mix>.5?'P':'W')+(drag&&drag.moved&&drag.key===i?'d':'')+(sel===i?'s':'');
      if(key!==c.key){
        c.key=key;
        c.e.className='nest slot'+(it?' '+items[it.id].kind:' empty')+(act&&act!=='full'?' can':'')+(act==='full'?' full':'')+(i===next?' next':'')+
          (drag&&drag.moved&&drag.key===i?' drag':'')+(sel===i?' sel':'');
        c.e.style.setProperty('--c',it?A.css(it.id):'#4b6572');
        c.e.innerHTML=nestHTML(it);
        const m=c.e.querySelector('.mark');
        if(act&&act!=='full')m.innerHTML=act==='plus'?glyph('plus',13):S.icon(act,13);
      }
      if(i===next)c.e.style.setProperty('--p',clamp((r.t-b.at)/CFG.beat).toFixed(3));
    }
  }
  function syncSites(r){
    const busy=!!r.hero.carry;
    for(const [i,s] of spots.entries()){
      const it=r.sites[i],key=it?it.id+(busy?'b':'')+r.phase:'';
      if(key===s.key)continue;
      s.key=key;
      s.e.className='site'+(it&&r.phase==='wave'?busy?' busy':'':' off');
      if(it){s.e.style.setProperty('--c',A.css(it.id));s.e.innerHTML=S.icon(it.id,18);}
    }
  }
  function syncTags(r){
    const key=r.phase==='pause'?r.wave+':'+r.seed:'';
    if(tags[0].key===key)return;
    const P=key?D.preview(r):null;
    for(const [i,t] of tags.entries()){
      t.key=key;
      if(!P||!P[i].total){t.e.className='tag none';continue;}
      t.e.className='tag';
      t.e.innerHTML=['walker','runner','loader','screamer'].filter(k=>P[i][k]).map(k=>'<span class="'+k+'">'+S.icon(k,17)+P[i][k]+'</span>').join('');
      placeTag(t);
    }
  }
  // ---------- связи усилителей: кому достанется эффект ----------
  let linkKey='';
  function arc(from,to,rad){
    const pts=[];let d=from-to;if(d<=0)d+=360;
    for(let k=0;k<=1.0001;k+=1/Math.max(2,Math.ceil(d/6))){const q=polar(rad,from-d*k),p=scene.project(q.x,q.y,0);pts.push(p);}
    return pts;
  }
  function arrow(pts,color,w){
    const a=pts.at(-2),b=pts.at(-1),l=Math.hypot(b.x-a.x,b.y-a.y)||1,ux=(b.x-a.x)/l,uy=(b.y-a.y)/l,h=w*3.2;
    return '<path d="M'+pts.map(p=>p.x.toFixed(1)+' '+p.y.toFixed(1)).join('L')+'" fill="none" stroke="'+color+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 '+(w*2.2)+'"/>'+
      '<path d="M'+(b.x-ux*h-uy*h*.6).toFixed(1)+' '+(b.y-uy*h+ux*h*.6).toFixed(1)+'L'+b.x.toFixed(1)+' '+b.y.toFixed(1)+'L'+(b.x-ux*h+uy*h*.6).toFixed(1)+' '+(b.y-uy*h-ux*h*.6).toFixed(1)+'" fill="none" stroke="'+color+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  function syncLinks(r,list,hot){
    const key=r.phase==='pause'?layoutKey+JSON.stringify(list)+(hot??''):'';
    if(key===linkKey)return;
    linkKey=key;
    if(!key){links.innerHTML='';return;}
    let html='';
    for(let i=0;i<6;i++){
      const it=list[i];if(!it||items[it.id].kind!=='amp')continue;
      const j=D.receiver(list,i);if(j<0)continue;
      const color=A.css(it.id),w=hot===i?5:3.2,rad=Y.R+.95;
      if(j>i)html+=arrow(arc(CFG.nests[i]-5,CFG.nests[j]+5,rad),color,w);
      else{
        // эффект уходит на следующий оборот: стрелка выходит справа и возвращается слева
        html+=arrow(arc(CFG.nests[i]-5,Math.max(-2,CFG.nests[i]-24),rad),color,w)+arrow(arc(Math.min(182,CFG.nests[j]+24),CFG.nests[j]+5,rad),color,w);
      }
    }
    links.innerHTML=html;
  }
  // ---------- нижняя панель паузы ----------
  let bottomKey='';
  function card(o,i,r){
    const it=items[o.id],have=r.nests.reduce((s,n)=>s+(n&&n.id===o.id?n.lv:0),0),first=word('card:'+o.id);
    return '<button class="card '+it.kind+(first?'':' bare')+'" data-pick="'+i+'" style="--c:'+A.css(o.id)+'" aria-label="'+S.names[o.id]+'"><span class="kind">'+S.icon(it.kind,15)+'</span>'+
      (have?'<span class="have">'+'<i></i>'.repeat(Math.min(3,have))+'</span>':'')+S.art(o.id,78)+(first?'<b>'+S.names[o.id]+'</b><small>'+S.lines[o.id]+'</small>':'')+'</button>';
  }
  function tray(key,item){
    return '<div class="slot big'+(item?' has '+items[item.id].kind:'')+(drag&&drag.moved&&drag.key===key?' drag':'')+(sel===key?' sel':'')+'" data-slot="'+key+'"'+(item?' style="--c:'+A.css(item.id)+'"':'')+
      '><span class="tab">'+S.icon(key==='hand'?'hands':'crate',13)+'</span>'+(item?S.icon(item.id,28)+pips(item.lv):'')+'</div>';
  }
  function syncBottom(r){
    const pause=r.phase==='pause',offer=pause&&r.offer&&!r.picked;
    const key=!pause?'':offer?'o'+r.wave:'r'+r.wave+JSON.stringify([r.hero.carry,r.crate])+(drag&&drag.moved?drag.key:'')+(sel??'');
    if(key===bottomKey)return;
    if(bottomKey[0]!==key[0])flush();
    bottomKey=key;
    frame.classList.toggle('pause',pause);frame.classList.toggle('offer',!!offer);
    if(!pause){bottom.classList.remove('on');return;}
    bottom.classList.add('on');
    if(offer){
      bottom.innerHTML='<div class="cap">'+glyph('box',16)+(word('cap:find')?'Находка: выбери одну':'')+'</div><div class="cards">'+r.offer.map((o,i)=>card(o,i,r)).join('')+'</div>';
    }else{
      bottom.innerHTML='<div class="ready"><div class="tray">'+tray('hand',r.hero.carry)+tray('crate',r.crate)+'</div>'+
        '<button class="go" data-act="start" aria-label="Начать волну">'+glyph('play',26)+(word('go')?'<em>Волна</em>':'')+'<b>'+(r.wave+1)+'</b><small>/6</small></button></div>';
    }
    // двор встаёт вплотную над панелью, какой бы высоты она ни была
    scene.inset(offer?'pause':'ready',bottom.offsetHeight+10);
  }
  // ---------- перетаскивание зарядов в паузе ----------
  let drag=null,sel=null,ghost=null;
  const keyOf=e=>{const k=e.dataset.slot;return k==='hand'||k==='crate'?k:+k;};
  const itemOf=(r,k)=>k==='hand'?r.hero.carry:k==='crate'?r.crate:r.nests[k];
  function hypothetic(r,from,to){
    // раскладка кольца, какой она станет после переноса
    const list=r.nests.map(n=>n?{...n}:null),a=itemOf(r,from),b=itemOf(r,to);
    if(typeof to!=='number'||!a)return list;
    if(b&&b.id===a.id){if(a.lv+b.lv>3)return null;list[to]={id:a.id,lv:a.lv+b.lv};if(typeof from==='number')list[from]=null;}
    else{list[to]={...a};if(typeof from==='number')list[from]=b?{...b}:null;}
    return list;
  }
  function slotsNow(){
    const f=frame.getBoundingClientRect();
    return [...frame.querySelectorAll('.slot')].map(e=>{const b=e.getBoundingClientRect();return {e,key:keyOf(e),x:b.left-f.left+b.width/2,y:b.top-f.top+b.height/2};});
  }
  function clearOver(){for(const e of frame.querySelectorAll('.slot.over,.slot.receiver'))e.classList.remove('over','receiver');}
  function doMove(from,to){
    const r=api.state(),ok=api.act({type:'move',from,to});
    if(!ok){
      DrumAudio.ui.deny();
      const t=frame.querySelector('.slot[data-slot="'+to+'"]');
      if(t){t.classList.remove('no');void t.offsetWidth;t.classList.add('no');}
    }
    return ok;
  }
  frame.addEventListener('pointerdown',e=>{
    const s=e.target.closest?.('.slot'),r=api.state();
    if(!s||r.phase!=='pause'||drag)return;
    e.preventDefault();
    DrumAudio.wake();
    const f=frame.getBoundingClientRect();
    drag={id:e.pointerId,key:keyOf(s),x0:e.clientX,y0:e.clientY,moved:false,over:null,fx:f.left,fy:f.top};
    try{frame.setPointerCapture(e.pointerId);}catch{}
  });
  frame.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const r=api.state(),it=itemOf(r,drag.key);
    if(!drag.moved){
      if(!it||Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0)<9)return;
      drag.moved=true;sel=null;
      ghost=el('div','ghost',S.icon(it.id,30));ghost.style.setProperty('--c',A.css(it.id));
      if(items[it.id].kind==='amp')ghost.style.borderRadius='16px';
      frame.appendChild(ghost);DrumAudio.ui.grab();
      syncNests(r);syncBottom(r);
      drag.slots=slotsNow();
    }
    const x=e.clientX-drag.fx,y=e.clientY-drag.fy-34;
    move(ghost,x,y);
    let best=null,d=54;
    for(const s of drag.slots){if(s.key===drag.key)continue;const q=Math.hypot(s.x-x,s.y-y);if(q<d){d=q;best=s;}}
    if((best&&best.key)!==(drag.over&&drag.over.key)||!!best!==!!drag.over){
      clearOver();drag.over=best;
      let list=r.nests,hot;
      if(best){
        best.e.classList.add('over');
        const h=hypothetic(r,drag.key,best.key);
        if(h&&typeof best.key==='number'){
          list=h;
          // усилитель: светится стрелок, который получит эффект
          if(items[it.id].kind==='amp'){
            hot=best.key;
            const j=D.receiver(h,best.key);
            if(j>=0){chips[j].e.classList.add('receiver');chips[j].e.style.setProperty('--rc',A.css(it.id));}
          }
        }
      }
      syncLinks(r,list,hot);
    }
  });
  function endDrag(e,cancel){
    if(!drag||e.pointerId!==drag.id)return;
    const d=drag,r=api.state();drag=null;
    try{frame.releasePointerCapture(e.pointerId);}catch{}
    clearOver();
    if(ghost){ghost.remove();ghost=null;}
    if(d.moved){
      if(!cancel&&d.over)doMove(d.key,d.over.key);
      else if(!cancel)DrumAudio.ui.tap();
    }else if(!cancel){
      // касание без движения: выбрать заряд, затем коснуться места
      if(sel===null){if(itemOf(r,d.key)){sel=d.key;DrumAudio.ui.grab();}}
      else if(sel===d.key)sel=null;
      else{doMove(sel,d.key);sel=null;}
    }
    const s=api.state();
    bottomKey+='~';for(const c of chips)c.key='';
    syncNests(s);syncBottom(s);syncLinks(s,s.nests);
  }
  frame.addEventListener('pointerup',e=>endDrag(e,false));
  frame.addEventListener('pointercancel',e=>endDrag(e,true));
  // ---------- кнопки ----------
  frame.addEventListener('click',e=>{
    const b=e.target.closest?.('[data-act],[data-pick]');
    if(!b)return;
    DrumAudio.wake();
    if(b.dataset.pick!==undefined){if(api.act({type:'pick',i:+b.dataset.pick}))pulse(b,[{transform:'scale(1.12)'},{transform:'none'}],200);return;}
    const a=b.dataset.act;
    DrumAudio.ui.tap();
    if(a==='start'){sel=null;api.act({type:'start'});}
    else if(a==='menu')menu();
    else if(a==='resume')close();
    else if(a==='sound'){api.set('sound',!meta.sound);menu();}
    else if(a==='calm'){api.set('calm',!meta.calm);menu();}
    else if(a==='legend')legend();
    else if(a==='back')menu();
    else if(a==='again'){close(true);api.night({same:true});}
    else if(a==='night'){close(true);api.night({});}
  });
  // ---------- листы ----------
  let open='';
  function close(quiet){
    if(!open)return;
    const was=open;open='';sheet.hidden=true;sheet.innerHTML='';
    if(was==='menu'&&!quiet)api.hold(false);
  }
  function menu(){
    const r=api.state();
    open='menu';api.hold(true);sheet.hidden=false;
    sheet.innerHTML='<div class="panel"><h1>'+S.icon('beam',26)+'Двор-барабан</h1><p>Ночь '+r.night+' · волна '+Math.min(6,r.wave+1)+' из 6</p><div class="menuList">'+
      '<button class="main" data-act="resume">'+glyph('play',20)+'Продолжить</button>'+
      '<button data-act="sound" class="'+(meta.sound?'on':'')+'">'+glyph(meta.sound?'noise':'mute',20)+'Звук '+(meta.sound?'включён':'выключен')+'</button>'+
      '<button data-act="calm" class="'+(meta.calm?'on':'')+'">'+glyph('calm',20)+'Меньше движения '+(meta.calm?'— да':'— нет')+'</button>'+
      '<button data-act="legend">'+S.icon('amp',20)+'Заряды: что делает каждый</button>'+
      '<button data-act="again">'+glyph('retry',20)+'Начать эту ночь заново</button>'+
      '<button data-act="night">'+glyph('night',20)+'Новая ночь</button></div>'+
      '<div class="ver">v0.9.0 · зерно '+r.seed+(r.tutorial?' · первая ночь':'')+(api.trial?'<br>проба по ссылке: своя ночь не меняется':'')+'</div></div>';
  }
  // Памятка по зарядам: слова на карточках показываются один раз, перечитать их можно здесь.
  function legend(){
    open='menu';
    const row=id=>'<div class="lrow" style="--c:'+A.css(id)+'"><span class="'+items[id].kind+'">'+S.icon(id,20)+'</span><div><b>'+S.names[id]+'</b><small>'+S.lines[id]+'</small></div></div>';
    sheet.innerHTML='<div class="panel"><h2>'+S.icon('shooter',16)+'Стрелки</h2><div class="legend">'+['nails','flare','disc'].map(row).join('')+'</div>'+
      '<h2>'+S.icon('amp',16)+'Усилители: красят луч для следующего стрелка</h2><div class="legend">'+['fuel','cans','spring','coil'].map(row).join('')+'</div>'+
      '<div class="menuList" style="margin-top:12px"><button class="main" data-act="back">'+glyph('back',20)+'Назад</button></div></div>';
  }
  const srcName={nails:'Гвозди',flare:'Сигнальник',disc:'Диск',coil:'Катушка',tram:'Трамвай'};
  // Две сборки ночи: что стоит перед каким стрелком. Собранная отмечается галочкой, другая зовёт на следующую ночь.
  const RECIPES=[{name:'Пекло',amps:['cans','fuel'],shooter:'flare'},{name:'Рикошет',amps:['spring','coil'],shooter:'nails'}];
  function recipes(r){
    const fed={};
    for(let i=0;i<6;i++){const it=r.nests[i];if(!it||items[it.id].kind!=='amp')continue;const j=D.receiver(r.nests,i);if(j>=0)(fed[r.nests[j].id]||(fed[r.nests[j].id]=new Set())).add(it.id);}
    return RECIPES.map(q=>{
      const got=q.amps.filter(a=>fed[q.shooter]&&fed[q.shooter].has(a)).length,done=got>0;
      return '<div class="recipe'+(done?' done':'')+'">'+q.amps.map(a=>'<span style="--c:'+A.css(a)+'">'+S.icon(a,18)+'</span>').join('')+glyph('right',14)+
        '<span style="--c:'+A.css(q.shooter)+'">'+S.icon(q.shooter,18)+'</span><b>'+q.name+'</b>'+(done?glyph('check',16):'')+'</div>';
    }).join('');
  }
  function result(r){
    const won=r.phase==='won',T=r.stats,by=Object.entries(T.by).sort((a,b)=>b[1]-a[1]),top=Math.max(1,...by.map(a=>a[1]));
    const rows=by.map(([id,n])=>'<div class="row" style="--c:'+(A.tint[id]?A.css(id):'#ffe2a0')+'" title="'+(srcName[id]||id)+'">'+(id==='tram'?glyph('tram',22):S.icon(id,22))+
      '<span class="bar"><i style="--k:'+(n/top).toFixed(3)+'"></i></span><b>'+n+'</b></div>').join('')||'<p>Никого</p>';
    const loaded=Object.entries(T.loaded).sort((a,b)=>b[1]-a[1]).map(([id,n])=>'<span class="chip" style="--c:'+A.css(id)+'">'+S.icon(id,18)+'<b>'+n+'</b></span>').join('');
    const extra=[['merge',T.merged,'Слияний'],['swap',T.swaps,'Обменов'],['knock',T.knocked,'Сбит']].filter(a=>a[1]).map(([id,n,name])=>'<span class="chip" title="'+name+'">'+S.icon(id,18)+'<b>'+n+'</b></span>').join('')+
      (T.extra?'<span class="chip" style="--c:var(--warn)" title="Пришли на шум">'+glyph('noise',18)+'<b>+'+T.extra+'</b></span>':'');
    const ringHTML=nests.map((n,i)=>{
      const it=r.nests[i],x=50+Math.cos(n.deg*RAD)*41,y=76-Math.sin(n.deg*RAD)*58;
      return '<span class="chip '+(it?items[it.id].kind:'empty')+'" style="left:'+x.toFixed(1)+'%;top:'+y.toFixed(0)+'px'+(it?';--c:'+A.css(it.id):'')+'">'+(it?S.icon(it.id,20)+'<u>'+'<i></i>'.repeat(it.lv)+'</u>':'')+'</span>';
    }).join('');
    open='result';sheet.hidden=false;
    sheet.innerHTML='<div class="panel '+(won?'won':'lost')+'" data-result="'+r.phase+'"><h1>'+(won?glyph('tram',28):S.icon('fence',28))+(won?'Трамвай пришёл':'Секция сломана')+'</h1>'+
      '<p>'+(won?'Ночь '+r.night+' отбита за '+mmss(T.time)+'. Ходоков: '+T.kills:'«'+streets[r.lostTo].name+'» · волна '+(r.wave+1)+' из 6 · '+mmss(T.time)+' · ходоков: '+T.kills)+'</p>'+
      '<h2>'+glyph('strike',14)+'Чем отбился</h2><div class="rows">'+rows+'</div>'+
      '<h2>'+glyph('pack',14)+'Что принёс</h2><div class="chips">'+(loaded||'<span class="chip">—</span>')+extra+'</div>'+
      '<h2>'+S.icon('beam',14)+'Кольцо</h2><div class="arc">'+ringHTML+'</div>'+
      '<h2>'+glyph('build',14)+'Сборки</h2><div class="recipes">'+recipes(r)+'</div>'+
      '<div class="acts"><button class="side" data-act="again" aria-label="Эта же ночь заново">'+glyph('retry',22)+'</button>'+
      '<button class="go" data-act="night">'+glyph('night',22)+'<em>Новая ночь</em></button></div></div>';
  }
  // ---------- подсказки первой ночи ----------
  const flags={knock:0,moved:0};
  const padPoint=i=>({x:nests[i].pad.x,y:nests[i].pad.y,h:0});
  const hints=[
    {id:'move',text:'Веди пальцем — Фил бежит',icon:'drag',when:r=>r.phase==='wave'&&r.wave===0,done:r=>Math.hypot(r.hero.x,r.hero.y-1.35)>2.2,free:true},
    {id:'search',text:'Постой рядом — Фил заберёт вещь',icon:'search',when:r=>r.phase==='wave'&&!r.hero.carry&&r.sites.some(Boolean),done:(r,ev)=>ev.some(e=>e.type==='take'),
      at:r=>{const i=r.sites.findIndex(Boolean);return {x:sites[i].use.x,y:sites[i].use.y,h:0};}},
    {id:'load',text:'Неси на площадку у гнезда и остановись',icon:'box',when:r=>r.phase==='wave'&&!!r.hero.carry,done:(r,ev)=>ev.some(e=>e.type==='load'||e.type==='merge'||e.type==='swap'),
      at:r=>{let i=r.nests.findIndex(n=>!n);if(i<0)i=0;return padPoint(i);}},
    {id:'beam',text:'Луч идёт по кругу: щёлкнул на гнезде — оно стреляет',icon:'beam',when:r=>r.phase==='wave'&&r.nests.filter(Boolean).length>=2,life:7,
      at:r=>{const n=nests[(r.beam.i+1)%6];return {x:n.x,y:n.y,h:3.4};}},
    {id:'amp',text:'Усилитель красит луч. Эффект получит следующий стрелок по кругу',icon:'amp',when:r=>r.phase==='wave'&&!!r.hero.carry&&items[r.hero.carry.id].kind==='amp',life:9,
      done:(r,ev)=>ev.some(e=>e.type==='tint'),at:r=>({x:r.hero.x,y:r.hero.y,h:3.4})},
    {id:'merge',text:'Такой же заряд сольётся: уровень выше',icon:'merge',when:r=>r.phase==='wave'&&!!r.hero.carry&&r.nests.some(n=>n&&n.id===r.hero.carry.id&&n.lv+r.hero.carry.lv<=3),
      done:(r,ev)=>!r.hero.carry||ev.some(e=>e.type==='merge'),at:r=>padPoint(r.nests.findIndex(n=>n&&r.hero.carry&&n.id===r.hero.carry.id))},
    {id:'knock',text:'Ходок сбил Фила и выбил вещь. Во дворе не тронут',icon:'knock',when:()=>flags.knock>0,life:5,at:r=>({x:r.hero.x,y:r.hero.y,h:3.2})},
    {id:'drag',text:'Перетащи находку в гнездо',icon:'drag',when:r=>r.phase==='pause'&&!!r.crate,done:r=>!r.crate||r.phase!=='pause',free:true,hand:true},
    {id:'fence',text:'Сломают секцию — ночь проиграна',icon:'fence',when:r=>r.phase==='wave'&&Math.min(...r.fence)<58,life:6,dom:r=>secs[r.fence.indexOf(Math.min(...r.fence))]}
  ];
  let cur=null,curAt=0,gap=0;
  function syncHints(r,dt,ev,time){
    for(const e of ev)if(e.type==='knock'&&e.by)flags.knock++;
    if(cur){
      const age=time-curAt,over=cur.done?cur.done(r,ev):false,stale=cur.life&&age>cur.life,gone=!cur.when(r)&&!cur.done&&age>1.2;
      if((over&&age>.5)||stale||gone||(cur.done&&!cur.when(r)&&age>1.5&&cur.id!=='move')){
        meta.seen['hint:'+cur.id]=1;api.keep();cur=null;gap=.6;hint.classList.remove('on');hand.classList.remove('on');pin.classList.remove('on');
      }
    }
    if(!cur){
      gap-=dt;
      if(gap<=0&&!open)for(const h of hints)if(!meta.seen['hint:'+h.id]&&h.when(r)){
        cur=h;curAt=time;hint.innerHTML=(S.paths[h.icon]?S.icon(h.icon,20):glyph(h.icon,20))+'<span>'+h.text+'</span>';
        hint.className='hint on';break;
      }
    }
    if(!cur){pin.classList.remove('on');return;}
    // подпись стоит под верхней полосой и не закрывает двор; на место в мире показывает стрелка
    const I=scene.info();
    let x=0,y=0,show=false,up=false;
    if(cur.dom){const f=frame.getBoundingClientRect(),q=cur.dom(r).getBoundingClientRect();x=q.left-f.left+q.width/2;y=q.bottom-f.top+16;show=true;up=true;}
    else if(!cur.free){const q=cur.at(r),p=scene.project(q.x,q.y,q.h);x=p.x;y=p.y-(q.h?6:22);show=true;}
    pin.classList.toggle('on',show);pin.classList.toggle('up',up);
    if(show)move(pin,x,y);
    if(cur.id==='move'&&!calm()){
      hand.classList.add('on');
      const a=(time-curAt)*2.2;move(hand,I.W/2+Math.cos(a)*34,I.H*.88+Math.sin(a)*18);
    }else if(cur.hand&&!calm()){
      // рука ведёт находку из ящика в свободное гнездо
      const from=frame.querySelector('.slot[data-slot="crate"]'),k=r.nests.findIndex(n=>!n),to=chips[k<0?1:k];
      if(from){
        const f=frame.getBoundingClientRect(),b=from.getBoundingClientRect(),u=((time-curAt)%1.9)/1.9,e=u<.15?0:u>.8?1:(u-.15)/.65,s=e*e*(3-2*e);
        move(hand,b.left-f.left+b.width/2+(to.x-(b.left-f.left+b.width/2))*s,b.top-f.top+b.height/2+(to.y-(b.top-f.top+b.height/2))*s);
        hand.classList.add('on');
      }
    }else hand.classList.remove('on');
  }
  // ---------- кадр ----------
  let total=0,bannerAt=-9,lastPhase='',ringOn=false;
  function alarm(street,html){
    const st=streets[street],q=D.along(st,street===1?5.5:6.5,0),p=scene.project(q.x,q.y,2.2),I=scene.info(),e=el('div','alarm',html);
    e.style.left=clamp(p.x,30,I.W-30).toFixed(0)+'px';e.style.top=Math.max(p.y,96).toFixed(0)+'px';
    marks.appendChild(e);setTimeout(()=>e.remove(),2600);
  }
  function events(r,ev){
    for(const e of ev){
      if(e.type==='wave'){
        total=e.total;
        banner.innerHTML=(word('wave')?'<small>ВОЛНА</small>':'')+(e.wave+1)+(e.wave===5?' '+glyph('tram',34):'');
        banner.classList.remove('on');void banner.offsetWidth;banner.classList.add('on');flush();
      }else if(e.type==='horn'){
        banner.innerHTML='<small>ПОСЛЕДНИЙ ТРАМВАЙ</small>'+glyph('tram',54);
        banner.classList.remove('on');void banner.offsetWidth;banner.classList.add('on');
      }else if(e.type==='fire'||e.type==='tint'||e.type==='dry'){
        pulse(chips[e.nest].e,[{transform:'scale('+(e.type==='dry'?1.2:1.55)+')',filter:'brightness('+(e.type==='dry'?1.3:2.4)+')'},{transform:'none',filter:'none'}],e.type==='dry'?180:280);
      }else if(e.type==='bash'){
        const s=secs[e.street];
        if(!s.busy||e.heavy){s.busy=1;setTimeout(()=>{s.busy=0;},160);pulse(s,[{transform:'translateY(2px) scale(1.05)',background:'#5b2320'},{transform:'none'}],e.heavy?320:200);}
      }else if(e.type==='born'&&(e.kind==='loader'||e.kind==='screamer')){alarm(e.street,S.icon(e.kind,20));
      }else if(e.type==='extra'){alarm(e.street,glyph('noise',18)+'+'+e.n);
      }else if(e.type==='knock'){
        flash.classList.add('hurt');setTimeout(()=>flash.classList.remove('hurt'),90);
      }else if(e.type==='merge'||e.type==='load'||e.type==='swap'){
        pulse(chips[e.nest].e,[{transform:'scale(1.7)',filter:'brightness(2)'},{transform:'none',filter:'none'}],e.type==='merge'?420:260);
      }else if(e.type==='won'){
        flash.classList.add('gold');setTimeout(()=>flash.classList.remove('gold'),400);
      }
    }
  }
  function frameUI(r,dt,ev,time){
    if(ev.length)events(r,ev);
    const moved=layout(r);
    syncTop(r,total||1);syncNests(r);syncSites(r);syncTags(r);syncBottom(r);
    if(!drag||!drag.moved)syncLinks(r,r.nests);
    // кольцо действия вокруг Фила
    const h=r.hero,task=r.phase==='wave'?h.task:null;
    if(task){
      const p=scene.project(h.x,h.y,.9);
      move(ring,p.x,p.y);ring.style.setProperty('--p',clamp(h.hold/CFG.dwell[task.kind]).toFixed(3));
      if(!ringOn){ringOn=true;ring.classList.add('on');}
    }else if(ringOn){ringOn=false;ring.classList.remove('on');}
    // громилы: полоска здоровья над головой
    let k=0;
    if(r.phase==='wave')for(const z of r.zombies){
      if(z.kind!=='loader'||z.down>=0||k>=bars.length)continue;
      const p=scene.project(z.x,z.y,3.5),b=bars[k++];
      b.hidden=false;move(b,p.x,p.y);b.style.setProperty('--hp',clamp(z.hp/z.max).toFixed(3));
    }
    for(;k<bars.length;k++)if(!bars[k].hidden)bars[k].hidden=true;
    syncHints(r,dt,ev,time);
    if(r.phase!==lastPhase){
      lastPhase=r.phase;
      if(r.phase==='won'||r.phase==='lost'){
        if(r.phase==='lost')DrumAudio.ui.lost();
        setTimeout(()=>{const s=api.state();if(s.phase==='won'||s.phase==='lost')result(s);},r.phase==='won'?1500:1700);
      }else if(open==='result')close(true);
    }
  }
  function reset(){
    fresh.clear();      // слова, мелькнувшие до сброса, прочитанными не считаются
    topKey=lowKey=stageKey=bottomKey=linkKey=layoutKey='';lastPhase='';sel=null;cur=null;hint.classList.remove('on');hand.classList.remove('on');pin.classList.remove('on');
    for(const c of chips)c.key='';for(const s of spots)s.key='~';for(const t of tags)t.key='~';
    flash.className='';banner.classList.remove('on');close(true);
  }
  return {frame:frameUI,reset,menu,close,result,isOpen:()=>open,chips,hintNow:()=>cur&&cur.id};
}
return {create};
})();
