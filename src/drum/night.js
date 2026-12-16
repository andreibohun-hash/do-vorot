/* ЯДРО */
// Содержание ночи: заряды, виды ходоков, шесть волн, находки по местам и карточки между волнами.
// Всё, что зависит от зерна, считается отдельным потоком от (зерно, волна): расписание не зависит от действий игрока.
const DrumNight=(()=>{
'use strict';
const {CFG,streets,sites}=DrumField;
function rand(g){
  let n=g.rng=(g.rng+0x6d2b79f5)>>>0;
  n=Math.imul(n^n>>>15,n|1);n^=n+Math.imul(n^n>>>7,n|61);
  return ((n^n>>>14)>>>0)/4294967296;
}
function mix(a,b){
  let x=(Math.imul(a>>>0,0x9e3779b1)^Math.imul((b+1)>>>0,0x85ebca6b))>>>0;
  x^=x>>>15;x=Math.imul(x,0x2c1b3c6d);x^=x>>>12;x=Math.imul(x,0x297a2d39);x^=x>>>15;return x>>>0;
}
// Заряды. Массивы — значения по уровням 1–3. Стрелки бьют только по своей улице.
const items={
  nails:{kind:'shooter',name:'Гвозди',
    n:[4,6,8],            // гвоздей в очереди
    dmg:[2,3,4.2],        // урон одного гвоздя
    pierce:[2,2,3],       // сколько ходоков в ряду пробивает один гвоздь
    gap:.085,             // пауза между гвоздями, с
    range:15,noise:0},
  flare:{kind:'shooter',name:'Сигнальник',
    rad:[1.45,1.7,1.95],  // радиус огненного пятна, м
    dps:[2.4,3.7,5.2],    // урон в секунду внутри пятна
    hit:[1.5,2.5,3.5],    // удар при падении
    dur:3.2,              // сколько горит, с
    fuel:1.3,fuelT:1.3,     // «Канистра» раздувает пятно: радиус × fuel, горит дольше на fuelT
    range:13.5,           // дальность от устья улицы, м
    flight:.55,noise:3},
  disc:{kind:'shooter',name:'Диск',
    dmg:[2,2.6,3.4],      // урон за один пролёт (диск задевает дважды: туда и обратно)
    hits:[3,5,7],         // скольких ходоков он режет за выстрел: каждого дважды, дальше ряд цел
    range:11.5,           // дальность от устья, м
    half:.8,              // полуширина полосы
    v:9.5,noise:1},
  fuel:{kind:'amp',name:'Канистра',
    mult:[1,1.5,2],       // прибавка к множителю урона (1 = вдвое)
    burn:[1.1,1.6,2.2],   // поджог задетых: урон в секунду
    burnT:3,noise:2},
  cans:{kind:'amp',name:'Банки',
    pull:[3,5,7],         // сколько ходоков стягивает
    reach:[6.5,7.5,8.5],  // с какого расстояния до точки сбора, м
    before:3.1,           // точка сбора: сколько метров до устья улицы
    hold:.4,              // сколько стянутые стоят после выстрела, с
    noise:3},
  spring:{kind:'amp',name:'Пружина',
    echo:[.5,.75,1],      // какая доля залпа повторяется на двух других улицах
    delay:.28,noise:0},
  coil:{kind:'amp',name:'Катушка',
    jumps:[2,3,4],        // длина цепочки искры
    spark:[2,2.7,3.5],    // урон искры
    reach:2.5,            // прыжок между целями, м
    chains:4,             // цепочек за один выстрел
    stun:.4,noise:1}
};
const ids=Object.keys(items);
// Ходоки. v — м/с, bash — урон ограде за удар раз в rate секунд, armor режет каждый прямой удар (огонь и искра её не замечают).
const family={
  walker:{name:'Ходок',hp:4,v:.86,r:.31,bash:1,rate:1.3,aggro:2.4,leash:4.6,armor:0,weight:1},
  runner:{name:'Бегун',hp:3,v:2.55,r:.29,bash:1,rate:1,aggro:3.5,leash:6,armor:0,weight:1},
  loader:{name:'Громила',hp:36,v:.56,r:.47,bash:6,rate:2.4,aggro:2.1,leash:3.4,armor:1,weight:4},
  screamer:{name:'Крикун',hp:8,v:.8,r:.31,bash:1,rate:1.3,aggro:0,leash:0,armor:0,weight:2}
};
// Шесть волн до трамвая. dur — когда выходит последний ходок с запасом на дорогу; шестая идёт ровно dur секунд до гудка.
const waves=[
  {dur:40,walker:8},
  {dur:50,walker:14,runner:2},
  {dur:60,walker:20,runner:4,loader:1},
  {dur:70,walker:34,runner:6,screamer:1},
  {dur:80,walker:44,runner:12,loader:2},
  {dur:90,walker:80,runner:16,loader:2,screamer:1}
];
function plan(seed,w,tutorial=false){
  // Волны 1–3 в первую ночь одинаковы для всех: это обучение.
  const g={rng:mix(w<3&&tutorial?CFG.seed:seed,101+w)},W=waves[w],out=[];
  const pick=k=>{let u=rand(g)*(k[0]+k[1]+k[2]);for(let i=0;i<3;i++){u-=k[i];if(u<0)return i;}return 2;};
  const add=(at,kind,street)=>out.push({at:+Math.max(.4,at).toFixed(2),kind,street,lane:+((rand(g)*2-1)*1.25).toFixed(2)});
  const heavy=Math.floor(rand(g)*3),second=(heavy+1+Math.floor(rand(g)*2))%3;
  const lean=h=>[0,1,2].map(i=>i===h?.6:.2);
  // Состав улиц: магазин → магазин и скорая → все три; дальше главную улицу выбирает зерно, в пятой и шестой волнах она меняется посередине.
  const weights=u=>w===0?[1,0,0]:w===1?[.55,0,.45]:w===2?[.36,.28,.36]:w>=4&&u>.5?lean(second):lean(heavy);
  const tail=w===5?10:19,span=W.dur-tail;
  const ramp=u=>w===5?(-.4+Math.sqrt(.16+2.4*u))/1.2:u;   // к гудку плотность растёт
  const groups=[];
  for(let left=W.walker;left>0;){const n=Math.min(left,1+Math.floor(rand(g)*3));groups.push(n);left-=n;}
  groups.forEach((n,k)=>{
    const u=ramp((k+.15+rand(g)*.7)/groups.length),at=1.2+u*(span-1.2),street=pick(weights(u));
    for(let i=0;i<n;i++)add(at+i*.6+rand(g)*.3,'walker',street);
  });
  const packs=({1:[1,1],2:[2,2],3:[2,2,2],4:[4,4,4],5:[4,4,4,4]})[w]||[];
  packs.forEach((n,k)=>{
    const u=.3+.6*(k+rand(g)*.6)/packs.length,at=u*span;
    const street=w===1?(k?2:0):w===2?(k?2:0):pick(weights(u));
    for(let i=0;i<n;i++)add(at+i*.38,'runner',street);
  });
  const tough=[1,1,.85,1,1.3,1.6][w];               // первый громила слабее, к трамваю они крепче
  const boss=(at,street)=>{add(at,'loader',street);out.at(-1).tough=tough;};
  if(w===2)boss(5,1);                               // громила идёт по мосту
  if(w===4){boss(4,heavy);boss(25,second);}
  if(w===5){boss(14,heavy);boss(50,second);}
  if(w===3)add(9,'screamer',heavy);
  if(w===5)add(40,'screamer',second);
  out.sort((a,b)=>a.at-b.at);
  return out;
}
const pool=[['nails',3],['flare',2],['disc',2],['fuel',2],['cans',2],['spring',2],['coil',2]];
function draw(g,skip=[]){
  const list=pool.filter(p=>!skip.includes(p[0]));
  let u=rand(g)*list.reduce((s,p)=>s+p[1],0);
  for(const [id,k] of list){u-=k;if(u<0)return id;}
  return list.at(-1)[0];
}
const siteIndex=Object.fromEntries(sites.map((s,i)=>[s.id,i]));
const lessons=[{trunk:'flare'},{ambulance:'fuel',trunk:'disc'},{counter:'cans',kiosk:'nails',ambulance:'fuel',bridge:'spring'}];
// Что лежит в местах обыска на волну w. Возвращает массив по индексам sites.
function loot(seed,w,tutorial=false){
  const out=sites.map(()=>null);
  if(tutorial&&w<3){
    for(const [id,item] of Object.entries(lessons[w]))out[siteIndex[id]]={id:item,lv:1};
    return out;
  }
  const g={rng:mix(seed,301+w)},count=[2,3,4,4,5,5][w];
  const order=sites.map((_,i)=>i);
  for(let i=order.length-1;i>0;i--){const j=Math.floor(rand(g)*(i+1));[order[i],order[j]]=[order[j],order[i]];}
  for(let k=0;k<count;k++)out[order[k]]={id:draw(g),lv:1};
  // В первой волне обязательно есть второй стрелок.
  if(w===0&&!out.some(a=>a&&items[a.id].kind==='shooter'))out[order[0]]={id:['flare','disc','nails'][Math.floor(rand(g)*3)],lv:1};
  return out;
}
const firstOffers=[['disc','nails','coil'],['nails','disc','cans']];
// Три карточки после волны w (0–4). После третьей всегда развилка: второй «Сигнальник» или «Пружина».
function offers(seed,w,tutorial=false){
  if(tutorial&&w<2)return firstOffers[w].map(id=>({id,lv:1}));
  const g={rng:mix(seed,501+w)};
  if(w===2)return ['flare','spring',draw(g,['flare','spring'])].map(id=>({id,lv:1}));
  const out=[];
  while(out.length<3){
    const id=draw(g,out);
    // В тройке всегда есть и стрелок, и усилитель.
    if(out.length===2&&out.every(k=>items[k].kind===items[id].kind))continue;
    out.push(id);
  }
  return out.map(id=>({id,lv:1}));
}
// Сколько кого выйдет на каждую улицу в волне w: для знаков над улицами в паузе.
function preview(seed,w,tutorial=false){
  const out=streets.map(()=>({walker:0,runner:0,loader:0,screamer:0,total:0}));
  for(const s of plan(seed,w,tutorial)){out[s.street][s.kind]++;out[s.street].total++;}
  return out;
}
return {rand,mix,items,ids,family,waves,plan,loot,offers,preview};
})();
/* КОНЕЦ ЯДРА */
