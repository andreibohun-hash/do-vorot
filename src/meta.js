'use strict';
/* ЯДРО */
// «До ворот» — ядро, часть «Мета»: ферма, склад, постройки, комплекты, итог рейда.
// Исполняется после src/core.js и src/combat.js в одном блоке.
const KITS = {
  bat:       { name: 'Бита',     items: [] },
  sawyer:    { name: 'Пильщик',  items: ['disc'] },
  collector: { name: 'Сборщик',  items: ['coil'] },
};

Object.assign(CFG, {
  META_ARMOR_STEP:0.15,      // доля входящего урона, снимаемая каждой ступенью защиты
  META_GUARDS_HP:20,         // запас здоровья от щитков
  META_STRAPS_STACK:2,       // дополнительное место в пачке со стяжками
  META_CONS_SLOTS:2,         // сколько единиц расходников можно взять за ворота
  META_ORDER_MIN:4,          // наименьшая партия в заказе по рации
  META_ORDER_RANGE:5,        // число размеров партии в обороте
  META_SKILLS:2,             // мест для приёмов основного оружия
  META_SKILL_KILLS:5,        // сколько убить с новым оружием за успешную поездку для третьего приёма
  META_DUPLICATE:4,          // местного сырья при повторной доставке
  META_BOSS_PICK:8,          // дополнительная пачка на выбор за повторного босса
  META_ORDER_BONUS:1         // премия сверх обычного курса за каждую единицу заказа
});
const META_RES = ['wood','metal','cloth','bolts','elec'];
const PART_FOR = { disc:'disc', coil:'coil', axe:'axehead', nailer:'pneumo' };
const DELIVERY = Object.fromEntries(Object.entries(PART_FOR).map(([id,p])=>[p,id]));
const SKILLS = {
  bat:['bat_ram','bat_heavy','bat_spin'],
  axe:['axe_exec','axe_haste','axe_quake'],
  nailer:['nlr_last_spike','nlr_pierce','nlr_last_fan'],
};
const BUILDS = {
  bed1:{ name:'Грядка', cost:{ wood:8 }, have:{ wood:4 } },
  bed2:{ name:'Второй ряд', needs:'bed1', cost:{ wood:30, metal:16 } },
  radio:{ name:'Ремонт рации', cost:{ wood:10, metal:8 } },
  yard2:{ name:'Задний двор', needs:'radio', cost:{ wood:28, metal:20 } },
  stand:{ name:'Оружейный стенд', needs:'yard2', bp:'stand', cost:{ wood:36, metal:32 } },
  lab:{ name:'Лаборатория', needs:'yard2', bp:'lab', cost:{ wood:32, metal:34, cloth:12, elec:10 } }
};
const HERO_UPS = {
  frame:{ name:'Рама рюкзака', desc:'+1 ряд рюкзака', stat:'bag', level:1, cost:{ metal:12, wood:6 } },
  straps:{ name:'Стяжки', desc:'+2 ресурса в пачке', stat:'bag', level:2, cost:{ cloth:8, bolts:4 } },
  coat:{ name:'Стёганка', desc:'Урон по герою −15%', stat:'armor', level:1, cost:{ cloth:6, wood:4 } },
  guards:{ name:'Щитки', desc:'Ещё −15% урона, +20 здоровья', stat:'armor', level:2, cost:{ metal:12, bolts:6 } }
};
const RECIPES = {
  stim:{ name:'Стимулятор', cost:{ cloth:2, elec:1 } },
  firebomb:{ name:'Огнесмесь', cost:{ cloth:2, wood:3 } }
};
const CONTACTS = {
  marta:{ name:'Марта', role:'Элеватор', wants:{ wood:2, metal:1, cloth:3, bolts:2, elec:1 },
    sells:['stand',...Object.keys(HERO_UPS)], requests:['wood','metal','bolts'] },
  doc:{ name:'Док', role:'Медпункт', wants:{ wood:1, metal:2, cloth:4, bolts:1, elec:3 },
    sells:['lab','stim','firebomb'], requests:['cloth','elec','metal'] }
};
const BLUEPRINTS = {
  stand:{ name:BUILDS.stand.name, kind:'build', src:'marta', price:34, cost:{ wood:12, metal:8 } },
  lab:{ name:BUILDS.lab.name, kind:'build', src:'doc', price:60, cost:{ metal:14, elec:4 } },
};
for (const [id,h] of Object.entries(HERO_UPS))
  BLUEPRINTS[id] = { name:h.name, kind:'hero', src:'marta', price:12*h.level, cost:{ metal:4*h.level } };
for (const [id,r] of Object.entries(RECIPES))
  BLUEPRINTS[id] = { name:r.name, kind:'recipe', src:'doc', price:12, cost:{ cloth:2 } };

function zeroCounts(ids){ return Object.fromEntries(ids.map(id=>[id,0])); }
function createMeta(nowMs){
  return fixMeta({ v:4, paid:{ bed1:{ wood:BUILDS.bed1.have.wood } } });
}
function metaObject(v){ return v && typeof v==='object' && !Array.isArray(v) ? v : {}; }
function natural(n, fallback=0){ return Number.isSafeInteger(n) && n>=0 ? n : fallback; }
function fixMeta(M){
  if (M?.v!==4) return createMeta(0);
  for (const id of ['store','parts','cons','hero','loadout','paid','built','bp','wmods','made','orders','world','contacts',
                    'stats','quest','skills','mastery','pity','receipts','kits','orderSeq']) M[id]=metaObject(M[id]);
  for (const [table,ids] of [[M.store,META_RES],[M.cons,Object.keys(RECIPES)],[M.parts,Object.values(PART_FOR)],
      [M.stats,['raids','extracts','deaths','sales','crafted']],[M.pity,['sawmill','depot','disc','coil','pneumo']]]){
    for (const id of ids) table[id]=natural(table[id]);
  }
  for (const k of ['bag','armor']) M.hero[k]=Math.min(2,natural(M.hero[k]));
  for (const [id,b] of Object.entries(BUILDS)){
    M.built[id]=M.built[id]===true;
    if (M.paid[id] || b.have){
      const paid=M.paid[id]=metaObject(M.paid[id]);
      for (const [r,n] of Object.entries(b.cost)) paid[r]=Math.min(n,Math.max(b.have?.[r]||0,natural(paid[r])));
    }
  }
  M.ammo=natural(M.ammo); M.made.pulse=M.made.pulse===true;
  M.tokens=natural(M.tokens); M.rations=Math.min(pocketCap(M),natural(M.rations));
  M.crops=Array.isArray(M.crops) ? M.crops.filter(c=>Number.isFinite(c?.readyAt)).slice(0,bedRows(M)) : [];
  M.seedCounter=Math.max(1,natural(M.seedCounter));
  for (const [key,r] of Object.entries(M.receipts)){
    if (!Number.isSafeInteger(+key) || !r || !['won','dead'].includes(r.outcome)){ delete M.receipts[key]; continue; }
    M.seedCounter=Math.max(M.seedCounter,+key+1);
    r.raidId=+key;
    for (const k of ['unlocked','temporary','rewards','rewardOptions']) if (!Array.isArray(r[k])) r[k]=[];
  }
  const W=M.world;
  for (const id of ['keys','doors','claimed','seen','drop','drops','boss','trophies']) W[id]=metaObject(W[id]);
  if (M.unlockAll===true) W.trophies.suspension=true;
  W.nextRoad=W.trophies.suspension===true;
  for (const g of Object.keys(META_ZONES)){
    W.boss[g]=natural(W.boss[g]);
    const last=MAPS[g].drops.length-1;
    W.drops[g]=W.trophies.cable ? last : Math.min(last,natural(W.drops[g]));
    W.drop[g]=Math.min(W.drops[g],natural(W.drop[g]));
  }
  for (const id in CONTACTS){
    const c=M.contacts[id]=metaObject(M.contacts[id]); c.rep=natural(c.rep);
    c.open=id==='marta' ? M.built.radio : !!(c.open || W.claimed.freqlog);
    const o=M.orders[id];
    if (o && (typeof o.id!=='string' || !CONTACTS[id].requests.includes(o.res) || !natural(o.n) || !natural(o.reward))) delete M.orders[id];
  }
  if (W.claimed.key_firepost || W.doors.firepost) W.keys.firepost=true;
  W.claimed.key_firepost=!!W.keys.firepost; W.claimed.freqlog=!!M.contacts.doc.open;
  M.made.bat=true;
  for (const [p,id] of Object.entries(DELIVERY)){
    if (M.made[id] || W.claimed[p]) M.made[id]=true;
    W.claimed[p]=!!M.made[id];
  }
  M.kits.bat=true; M.kit ||= 'bat';
  const L=M.loadout;
  if (!Object.hasOwn(SKILLS,L.weapon) || !M.made[L.weapon]) L.weapon='bat';
  if (!Object.hasOwn(GEAR,L.gear) || !M.made[L.gear]) L.gear=null;
  L.wmods=metaObject(L.wmods);
  L.cons=Array.isArray(L.cons) ? L.cons.filter(id=>Object.hasOwn(RECIPES,id)).slice(0,CFG.META_CONS_SLOTS) : [];
  for (const w of Object.keys(SKILLS)){
    if (!Array.isArray(M.skills[w]) || !validSkills(M,w,M.skills[w])) delete M.skills[w];
  }
  const q=M.quest;
  q.paid=metaObject(q.paid); q.notices=Array.isArray(q.notices) ? q.notices.filter(r=>r?.id && r.reward) : [];
  syncGoal(M);
  return M;
}
function bedRows(M){ return (M.built.bed1 ? 1 : 0) + (M.built.bed2 ? 1 : 0); }
// Карман вмещает по пайку на каждый ряд грядки: второй ряд — второй паёк в рейд.
function pocketCap(M){ return Math.max(1, bedRows(M)); }
function metaTick(M, nowMs){                      // подсадить недостающие ряды; созревание — сравнение readyAt с nowMs
  const rows = bedRows(M);
  while (M.crops.length < rows) M.crops.push({ readyAt: nowMs + CFG.CROP_MS });
  return M;
}
function ripeCount(M, nowMs){ return M.crops.filter(c => c.readyAt <= nowMs).length; }
function harvest(M, nowMs){                        // пройти по грядке: все спелые ряды → в карман (до pocketCap), ряд сажается заново
  let got = 0;
  for (const c of M.crops){ if (c.readyAt <= nowMs && M.rations < pocketCap(M)){ M.rations++; got++; c.readyAt = nowMs + CFG.CROP_MS; } }
  return got;
}
function pocketFull(M, nowMs){ return ripeCount(M, nowMs) > 0 && M.rations >= pocketCap(M); }
function enough(stock,cost){ return Object.entries(cost).every(([r,n])=>(stock[r] || 0)>=n); }
function spend(stock,cost){ for (const [r,n] of Object.entries(cost)) stock[r]-=n; }
function buildOpen(M,id){
  const b = BUILDS[id];
  return !!b && !M.built[id] && (!b.needs || M.built[b.needs]) && (!b.bp || bpState(M,b.bp)==='known');
}
function buildNeed(M,id){
  const need = {};
  for (const [r,n] of Object.entries(BUILDS[id]?.cost || {})){
    const left = n-(M.paid[id]?.[r] || 0);
    if (left>0) need[r]=left;
  }
  return need;
}
function canBuild(M,id){
  return buildOpen(M,id) && Object.entries(buildNeed(M,id)).every(([r,n])=>buildAvailable(M,id,r)>=n);
}
function payBuild(M,id,now){
  if (!buildOpen(M,id)) return null;
  const paid = {};
  for (const [r,n] of Object.entries(buildNeed(M,id))){
    const k = Math.min(n,buildAvailable(M,id,r));
    if (k>0){
      paid[r]=k; M.store[r]-=k; M.paid[id] ||= {};
      M.paid[id][r]=(M.paid[id][r] || 0)+k;
    }
  }
  if (!Object.keys(paid).length) return null;
  const built = !Object.keys(buildNeed(M,id)).length;
  if (built){
    M.built[id]=true;
    if (id==='radio') M.contacts.marta.open=true;
    metaTick(M,now);
    if (id==='bed1' || id==='radio'){
      // Подставляем новый приём в свободное место, не затирая выбор игрока.
      const list=selectedSkills(M,'bat'), skill=id==='bed1'?'bat_ram':'bat_heavy';
      if (list.length<CFG.META_SKILLS && !list.includes(skill)) M.skills.bat=list.concat(skill);
    }
    grantEvents(M);
  }
  return { paid,built };
}
function build(M,id,now){ return canBuild(M,id) && payBuild(M,id,now).built; }
function radioOpen(M){ return !!M.built.radio; }
function hasContact(M,id){ return radioOpen(M) && !!M.contacts[id]?.open; }
function sellPrice(M,id,r){ return hasContact(M,id) ? CONTACTS[id].wants[r] || 0 : 0; }
function reservedBuild(M){
  const q=questNow(M);
  return q?.build && buildOpen(M,q.build) ? q.build : null;
}
function sellable(M,r){
  const b=reservedBuild(M);
  return Math.max(0,(M.store[r]||0)-(b ? buildNeed(M,b)[r]||0 : 0));
}
function buildAvailable(M,id,r){
  return id===reservedBuild(M) ? M.store[r] : sellable(M,r);
}
function sell(M,id,r,n){
  const price=sellPrice(M,id,r);
  if (!price || !Number.isSafeInteger(n) || n<=0 || sellable(M,r)<n) return 0;
  M.store[r]-=n; M.tokens+=price*n; M.stats.sales++; grantEvents(M); return price*n;
}
function orderOf(M,id){
  if (!hasContact(M,id)) return null;
  if (!M.orders[id]){
    const c=CONTACTS[id], seq=natural(M.orderSeq[id],M.seedCounter), res=c.requests[seq%c.requests.length], n=CFG.META_ORDER_MIN+seq%CFG.META_ORDER_RANGE;
    M.orders[id]={ id:id+'-'+seq,res,n,reward:n*(c.wants[res]+CFG.META_ORDER_BONUS),done:false };
  }
  return M.orders[id];
}
function cancelOrder(M,id){
  const o=orderOf(M,id); if (!o) return false;
  M.orderSeq[id]=natural(Number(o.id.split('-').pop()),M.seedCounter)+1;
  delete M.orders[id]; return true;
}
function deliverOrder(M,id){
  const o=orderOf(M,id);
  if (!o || o.done || sellable(M,o.res)<o.n) return null;
  M.store[o.res]-=o.n; M.tokens+=o.reward; M.contacts[id].rep++; o.done=true; M.stats.sales++; grantEvents(M); return { reward:o.reward };
}
// Читаем уже сданный заказ напрямую: orderOf при первом обращении создаёт новый.
function orderTip(M,id){
  if (id!=='marta' || M.orders[id]?.done!==true) return null;
  const address=(group,stash,text)=>{
    const map=MAPS[group], zone=map.stashes.find(s=>s.id===stash).zone;
    return {group,zone,text:map.name+' · '+map.zones[zone].name+'. '+text};
  };
  const need=neededParts(M);
  if (need.includes('pneumo')) return address('depot','repair_cabinet','Пневмоблок ищи в шкафу слева от диспетчерской.');
  if (need.includes('coil')) return address('depot','shop','В мастерской у прохода в ремзону может быть тяговая катушка.');
  if (need.includes('disc')) return address('sawmill','saw','У станка перед цехом может быть зубчатый диск.');
  if (need.includes('axehead')){
    if (!M.world.keys.firepost) return address('depot','keybox','Ключ от пожарного поста в диспетчерской справа.');
    return address('sawmill','firepost','Пожарный топор в шкафу за дверью поста справа от цеха.');
  }
  return M.world.trophies.cable
    ? address('depot','station_crate2','Электрика в ящике слева от дальней площадки пикапа.')
    : address('sawmill','yard_crate','Доски в первом ящике слева от въезда.');
}
function contactList(M){
  return Object.entries(CONTACTS).map(([id,c])=>({ id,...c,open:hasContact(M,id),order:orderOf(M,id) }));
}
function bpState(M,id){ return M.bp[id] || 'none'; }
function canBuyBlueprint(M,id,bp){
  return hasContact(M,id) && CONTACTS[id].sells.includes(bp) && bpState(M,bp)==='none' && M.tokens>=BLUEPRINTS[bp].price;
}
function buyBlueprint(M,id,bp){
  if (!canBuyBlueprint(M,id,bp)) return false;
  M.tokens-=BLUEPRINTS[bp].price; M.bp[bp]='owned'; grantEvents(M); return true;
}
function bpList(M){ return Object.entries(BLUEPRINTS).map(([id,b])=>({ id,...b,src:PART_SITES[b.src]?.where || b.src,state:bpState(M,id) })); }
function researchNeed(M,id){ return BLUEPRINTS[id]?.cost || {}; }
function research(M,id){
  const cost=researchNeed(M,id);
  if (!BLUEPRINTS[id] || bpState(M,id)!=='owned' || !enough(M.store,cost)) return false;
  spend(M.store,cost); M.bp[id]='known'; grantEvents(M); return true;
}
function isMade(M,id){ return !!M.made[id]; }
// Совместимость с проверками старой оболочки. Оружие уже готово в момент доставки.
function assembleNeed(){ return {}; }
function assemble(){ return false; }
function heroUpList(M){
  return Object.entries(HERO_UPS).map(([id,h])=>({ id,...h,owned:M.hero[h.stat]>=h.level,
    open:bpState(M,id)==='known' && M.hero[h.stat]===h.level-1 }));
}
function buyHeroUp(M,id){
  const h=heroUpList(M).find(h=>h.id===id);
  if (!h?.open || !enough(M.store,h.cost)) return false;
  spend(M.store,h.cost); M.hero[h.stat]++; return true;
}
function labRecipes(M){
  return Object.entries(RECIPES).map(([id,r])=>({ id,...r,desc:CONS[id].desc,open:M.built.lab && bpState(M,id)==='known',n:M.cons[id] }));
}
function craftCons(M,id){
  const r=labRecipes(M).find(r=>r.id===id);
  if (!r?.open || !enough(M.store,r.cost)) return false;
  spend(M.store,r.cost); M.cons[id]++; M.stats.crafted++; grantEvents(M); return true;
}
function equipCons(M,id){
  const list=M.loadout.cons.filter(c=>M.cons[c]>0);
  if (!list.includes(id)){
    if (list.length>=CFG.META_CONS_SLOTS) return false;
    list.push(id);
  }
  return setLoadout(M,{cons:list});
}
function takeSample(M){
  if (!hasContact(M,'doc') || M.sampleTaken) return false;
  M.sampleTaken=true; M.cons.stim++; equipCons(M,'stim'); syncGoal(M); return true;
}
function craftAndEquip(M,id){
  if (!Object.hasOwn(RECIPES,id)) return false;
  const list=M.loadout.cons.filter(c=>M.cons[c]>0);
  if (!list.includes(id) && list.length>=CFG.META_CONS_SLOTS) return false;
  return craftCons(M,id) && equipCons(M,id);
}
function wmodList(M,weapon){
  const table=typeof WMODS==='undefined' ? {} : WMODS;
  return Object.entries(table).filter(([,m])=>m.weapon===weapon).map(([id,m])=>({
    ...m,id,open:!!M.wmods[id],on:M.loadout.wmods[m.slot]===id,cost:m.cost || (m.slot==='grip' ? { wood:4, metal:8 } : { metal:8, bolts:2 })
  }));
}
function buyWmod(M,id){
  const m=typeof WMODS==='undefined' ? null : WMODS[id];
  if (!m || !M.built.stand || !isMade(M,m.weapon) || M.wmods[id]) return false;
  const cost=wmodList(M,m.weapon).find(v=>v.id===id).cost;
  if (!enough(M.store,cost)) return false;
  spend(M.store,cost); M.wmods[id]=true; return true;
}
function setWmod(M,weapon,slot,id){
  if (!M.built.stand || !isMade(M,weapon)) return false;
  const candidates=wmodList(M,weapon).filter(m=>m.slot===slot);
  if (!candidates.length || (id!==null && !candidates.some(m=>m.id===id && m.open))) return false;
  if (id===null) delete M.loadout.wmods[slot]; else M.loadout.wmods[slot]=id;
  syncGoal(M); return true;
}
function loadoutOptions(M){
  return { weapon:['bat','axe','nailer'].filter(id=>isMade(M,id)),gear:['disc','coil'].filter(id=>isMade(M,id)),
    cons:Object.keys(RECIPES).filter(id=>M.cons[id]>0) };
}
function setLoadout(M,choice){
  const options=loadoutOptions(M), next={...M.loadout};
  if ('weapon' in choice){
    if (!options.weapon.includes(choice.weapon)) return false;
    next.weapon=choice.weapon;
  }
  if ('gear' in choice){
    const gear=[].concat(choice.gear || []);
    if (gear.length>1 || gear.some(id=>!options.gear.includes(id))) return false;
    next.gear=gear[0] || null;
  }
  if ('cons' in choice){
    const cons=choice.cons;
    if (!Array.isArray(cons) || cons.length>CFG.META_CONS_SLOTS || cons.some(id=>!options.cons.includes(id) || cons.filter(x=>x===id).length>M.cons[id])) return false;
    next.cons=cons.slice();
  }
  M.loadout=next; return true;
}
const PART_SITES = {
  disc:{ group:'sawmill', zones:[0,2], where:'Станок двора у ручья или Бригадир на погрузочной линии' },
  axehead:{ group:'sawmill', zones:[0], where:'Шкаф пожарного поста у входа в цех. Ключ в диспетчерской депо' },
  coil:{ group:'depot', zones:[0,2], where:'Мастерская двора депо или Вожатый у подстанции' },
  pneumo:{ group:'depot', zones:[1,2], where:'Шкаф ремзоны или Вожатый у подстанции' }
};
// Имена и добыча — из карты мира. Угрозы для карты у ворот и короткие подписи маршрута — здесь.
const META_ZONES = {
  sawmill:[
    ['Доски, диск и пожарный пост',['walker','runner']],
    ['В шкафу от '+CFG.MILL_MIN_BOLTS+' ед. крепежа · лоток домой',['walker','screamer']],
    ['Трос и дальняя площадка',['loader','bloater','foreman']]
  ],
  depot:[
    ['Металл и мастерская с катушкой',['walker']],
    ['Ключ, шкаф и дрезина домой',['runner','screamer']],
    ['Подвеска и дальняя площадка',['bloater','loader','driver']]
  ],
  industry:[
    ['Развилка за проходной',['walker']],
    ['У склада бегуны заходят с двух сторон',['screamer','runner']],
    ['Пополнение и дрезина к воротам',['bloater','runner']]
  ]
};
function canTravel(M,group){
  return Object.hasOwn(MAPS,group) && (group!=='industry' || M.world.trophies.suspension===true || M.unlockAll===true);
}
function neededParts(M){ return Object.entries(PART_FOR).filter(([id,p])=>!isMade(M,id) && !M.parts[p]).map(([,p])=>p); }
function mapInfo(M,group){
  if (!Object.hasOwn(META_ZONES,group)) return null;
  const map=MAPS[group], sites=Object.entries(PART_SITES).filter(([,s])=>s.group===group);
  const open=canTravel(M,group), region=group==='industry'?'Промзона':'Пригород';
  const zones=META_ZONES[group].map(([goal,threats],i)=>({
    name:map.zones[i].name,res:Object.keys(map.zones[i].res),goal,threats:threats.slice(),
    threat:threats.map(id=>ENEMIES[id].name).join(' · '),
    parts:sites.filter(([,s])=>s.zones.includes(i)).map(([id])=>id)
  }));
  const state=M.world.doors.firepost ? 'open' : M.world.keys.firepost ? 'haskey' : M.world.seen.firepost ? 'locked' : 'unseen';
  const drops=map.drops.map(({pad},index)=>({
    name:index ? zones[map.pads[pad].zone].name : 'У ворот',index,
    open:open && index<=M.world.drops[group],eta:truckDelay(pad)
  }));
  const why=open ? '' : 'Вывези подвеску Вожатого из депо';
  return {id:group,name:map.name,zones,drops,region,open,why,shortcut:!!M.world.seen[map.shortcuts[0].id],
    drop:M.world.drop[group],need:sites.filter(([id])=>neededParts(M).includes(id)).map(([part,s])=>({part,where:s.where})),
    door:group==='industry'?null:{id:'firepost',state}};
}
function setDrop(M,group,index){
  if (!Number.isInteger(index) || !mapInfo(M,group)?.drops[index]?.open) return false;
  M.world.drop[group]=index; return true;
}
// Открытия постоянны. Выбранные слоты могут быть пустыми и хранятся отдельно на каждом оружии.
function skillLock(M,w,id){
  if (!isMade(M,w)) return 'Сначала вывези оружие';
  if (w==='bat') return id==='bat_ram' ? (M.built.bed1?'':'Дострой грядку') : (M.built.radio?'':'Почини рацию');
  return id===SKILLS[w][2] && !M.mastery[w] ? 'Убей '+CFG.META_SKILL_KILLS+' врагов с этим оружием и вернись' : '';
}
function validSkills(M,w,ids){
  if (!Object.hasOwn(SKILLS,w) || !Array.isArray(ids) || ids.length>CFG.META_SKILLS || new Set(ids).size!==ids.length) return false;
  const groups=new Set();
  for (const id of ids){
    if (!SKILLS[w].includes(id) || skillLock(M,w,id)) return false;
    const u=UPGRADES.find(u=>u.id===id);
    if (!u || u.weapon!==w || (u.excl && groups.has(u.excl))) return false;
    if (u.excl) groups.add(u.excl);
  }
  return true;
}
function selectedSkills(M,w){
  if (!Object.hasOwn(SKILLS,w)) return [];
  return validSkills(M,w,M.skills[w]) ? M.skills[w].slice() : SKILLS[w].slice(0,CFG.META_SKILLS).filter(id=>!skillLock(M,w,id));
}
function skillOptions(M,w){
  const pair=selectedSkills(M,w);
  return (Object.hasOwn(SKILLS,w)?SKILLS[w]:[]).map(id=>{
    const {name,desc}=UPGRADES.find(u=>u.id===id), why=skillLock(M,w,id);
    return {id,name,desc,open:!why,on:pair.includes(id),why};
  });
}
function setSkills(M,w,ids){
  if (!isMade(M,w) || !validSkills(M,w,ids)) return false;
  M.skills[w]=ids.slice(); return true;
}
// Для карточки и манекена берём выбранную пару именно этого оружия.
// Меняем только один слот, даже когда оружие сейчас не в руке.
function wmodSetups(M,id){
  const m=WMODS[id];
  if (!m || !M?.built?.stand || !isMade(M,m.weapon)) return null;
  const weapon=m.weapon, skills=selectedSkills(M,weapon);
  const wmods=wmodList(M,weapon).filter(v=>v.on).map(v=>v.id);
  return {before:{weapon,skills,wmods},after:{weapon,skills,wmods:wmods.filter(v=>WMODS[v].slot!==m.slot).concat(id)}};
}
function previewWmod(M,id){
  const pair=wmodSetups(M,id);
  if (!pair) return null;
  function stats(setup){
    const w=setup.weapon, R={setup,bag:{items:[]}};
    combatInit(R);
    const a=R.mods,s=WEAPONS[w].stats;
    if (w==='bat') return {dmg:CFG.BAT_DMG*a.batDmg,cd:CFG.BAT_CD*a.batCd,range:weaponReach(R),arc:s.arc*a.batArc,hits:s.hits+a.batHits,heavy:CFG.BAT_HEAVY_DMG*a.batHeavyDmg};
    if (w==='axe') return {dmg:s.dmg*a.axeDmg,cd:s.cd*a.axeCd,range:weaponReach(R),arc:s.arc*a.axeArc,exec:s.exec+a.axeExec,knock:s.knock*a.axeKnock};
    return {dmg:s.dmg*a.nlrDmg,shots:1+a.nlrPair,mag:s.mag+a.nlrMag,range:weaponReach(R),reload:s.reload*a.nlrReload,spread:s.spread*a.nlrSpread};
  }
  return {before:stats(pair.before),after:stats(pair.after)};
}

// Только по нажатию «Примерить». Пустой двор исключает оснастку и побочные эффекты
// профиля. Двигаем одни часы боя, без шага мира, подбора, движения и атак врага.
function trialWmod(M,id){
  const pair=wmodSetups(M,id);
  if (!pair) return null;
  function duel(setup,type){
    const R=createRaid(createMeta(0),'sawmill',1,{noSpawn:true,noBoss:true,setup});
    raidProfiles.delete(R);  // попадания по манекену не участвуют в зачёте целей
    const z=spawnZombie(R,type,R.hero.x,R.hero.y+1.5);
    let first=0, hits=0, reloads=0;
    while (R.t<30){
      R.events.length=0;
      R.t=++R.tick*CFG.DT;
      combatTick(R);
      for (const e of R.events){
        if (e.type!=='swing' && e.type!=='burstShot') continue;
        // reload приходит сразу с последним выстрелом, даже когда он добил.
        // Считаем только ленты, с которых уже началась следующая очередь.
        if (e.type==='burstShot' && e.i===0 && hits>0) reloads++;
        if (!hits) first=R.tick;
        hits++;
      }
      if (z.hp<=0) return {hits,seconds:(R.tick-first)*CFG.DT,reloads};
    }
    return null;  // защита от зависания примерки при недоступной цели
  }
  function measure(setup){
    const walker=duel(setup,'walker'), loader=duel(setup,'loader');
    return walker && loader ? {walker,loader} : null;
  }
  const before=measure(pair.before), after=measure(pair.after);
  return before && after ? {before,after} : null;
}

// События оплачиваются один раз независимо от выбранной строки и момента показа.
const AWARDS=[
  ['firstRaid',M=>M.stats.extracts>0,{cloth:2}],
  ['bed',M=>M.built.bed1,{bolts:2,rations:1}],
  ['radio',M=>M.built.radio,{tokens:3}],
  ['sell',M=>M.stats.sales>0,{tokens:2}],
  ['bpStand',M=>!!M.bp.stand,{bolts:2}],
  ['learnStand',M=>M.bp.stand==='known',{metal:4}],
  ['yard2',M=>M.built.yard2,{wood:6}],
  ['buildStand',M=>M.built.stand,{metal:4,bolts:2}],
  ['stand',M=>M.world.modHit,{tokens:8}],
  ['deep',M=>Object.keys(META_ZONES).some(g=>M.world.seen[g+':2']),{cloth:2,bolts:2}],
  ['boss',M=>Object.values(M.world.boss).some(n=>n>0),{tokens:10}],
  ['drop',M=>M.world.startedDeep,{elec:2}],
  ['key',M=>M.world.keys.firepost,{metal:4}],
  ['log',M=>M.contacts.doc.open,{tokens:8}],
  ['bpLab',M=>!!M.bp.lab,{cloth:4}],
  ['learnLab',M=>M.bp.lab==='known',{elec:2}],
  ['lab',M=>M.built.lab,{tokens:6}],
  ['recipe',M=>Object.keys(RECIPES).some(k=>M.bp[k]),{cloth:2}],
  ['learnRecipe',M=>Object.keys(RECIPES).some(k=>M.bp[k]==='known'),{elec:1}],
  ['craft',M=>M.stats.crafted>0,{tokens:10}],
  ['doc',M=>M.world.consUsed,{tokens:6}],
].map(([id,when,reward])=>({id,when,reward}));
function grantEvents(M){
  const paid=[];
  for (const {id,when,reward} of AWARDS){
    if (M.quest.paid[id] || !when(M)) continue;
    M.quest.paid[id]=true;
    for (const [r,n] of Object.entries(reward)){
      if (r==='tokens') M.tokens+=n;
      else if (r==='rations') M.rations=Math.min(pocketCap(M),M.rations+n);
      else M.store[r]+=n;
    }
    const row={id,reward:{...reward}};
    M.quest.notices.push(row); paid.push(row);
  }
  syncGoal(M); return paid;
}
function claimQuest(M){ return M.quest.notices.shift() || null; }
const raidProfiles=new WeakMap();
function startProgress(M,R){
  raidProfiles.set(R,M);
  if (R.drop>0 && M.world.drops[R.mapId]>=R.drop) raidProgress(R,'startedDeep');
}
function raidProgress(R,k){
  if (R.world[k]) return;
  R.world[k]=true;
  const M=raidProfiles.get(R);
  if (!M || R.setup.raidId!==M.seedCounter) return;
  M.world[k]=true;
  R.rewards.push(...grantEvents(M));
}

const QUEST_RES_ROUTE={wood:['sawmill',0],metal:['depot',0],bolts:['sawmill',1],cloth:['depot',1],elec:['depot',1]};
const QUEST_OBJ={gate:'Ворота',bench:'Верстак',radio:'Рация',bed1:'Грядка',yard2:'Задний двор',stand:'Стенд',lab:'Лаборатория'};
const QUESTS=[
  {id:'bed',icon:'bed',text:'Дострой грядку',done:M=>M.built.bed1},
  {id:'radio',icon:'radio',text:'Почини рацию',done:M=>M.built.radio},
  {id:'key',icon:'key_firepost',text:'Вывези ключ',done:M=>M.world.keys.firepost},
  {id:'firepost',icon:'axehead',text:'Вывези топор',done:M=>M.made.axe},
  {id:'drop',icon:'drop',text:'Сократи путь',done:M=>M.world.startedDeep},
  {id:'stand',icon:'stand',text:'Испытай доработку',done:M=>M.world.modHit},
  {id:'doc',icon:'stim',text:'Испытай помощь Дока',done:M=>M.world.consUsed},
];
function activeGoal(M){
  return QUESTS.find(q=>q.id===M.quest.selected && !q.done(M)) || QUESTS.find(q=>!q.done(M));
}
function syncGoal(M){
  const q=activeGoal(M);
  M.quest.selected=q?.id || null;
  M.quest.i=q ? QUESTS.indexOf(q) : QUESTS.length;
}
function selectGoal(M,id){
  const q=QUESTS.find(q=>q.id===id);
  if (!q || q.done(M)) return false;
  M.quest.selected=q.id; syncGoal(M); return true;
}
function questWhereText(M,w){
  if (w.contact) return 'Рация · '+CONTACTS[w.contact].name;
  if (w.group) return MAPS[w.group].name+' · '+MAPS[w.group].zones[w.zone||0].name;
  return 'Ферма · '+(QUEST_OBJ[w.obj]||w.obj).toLowerCase();
}
function goalStep(M,id){
  const gate=(group,zone,text,extra={})=>({where:{obj:'gate',group,zone,...extra},text});
  const build=(build,text)=>({build,text,where:{obj:build}});
  const radio=(contact,text,buy)=>({where:{obj:'radio',contact},text,buy});
  if (id==='bed') return build('bed1','Дострой грядку');
  if (id==='radio') return build('radio','Почини рацию');
  if (id==='key' || (['firepost','doc'].includes(id) && !M.world.keys.firepost && !M.contacts.doc.open)) return gate('depot',1,'Вывези ключ',{item:'key_firepost'});
  if (id==='firepost' || (id==='doc' && !M.contacts.doc.open)) return gate('sawmill',0,id==='doc'?'Вывези журнал':'Вывези топор',{item:id==='doc'?'freqlog':'axehead'});
  if (id==='drop'){
    const g=Object.keys(META_ZONES).find(g=>M.world.drops[g]);
    return g ? gate(g,2,'Начни с бокового въезда',{drop:1}) : gate('sawmill',2,'Вывези трос Бригадира',{item:'cable'});
  }
  if (!M.built.radio) return build('radio','Почини рацию');
  if (id==='doc'){
    if (raidSetup(M,'sawmill').cons.some(c=>c.n)) return gate('sawmill',0,'Примени расходник');
    if (!M.sampleTaken) return radio('doc','Возьми пробу у Дока');
    if (Object.values(M.cons).some(n=>n>0)) return {where:{obj:'bench'},text:'Возьми расходник'};
  }
  if (id==='stand' && M.built.stand){
    return raidSetup(M,'sawmill').wmods.length ? gate('sawmill',0,'Попади с доработкой') : {where:{obj:'stand'},text:'Установи доработку'};
  }
  const b=id==='doc'?'lab':'stand', bp=BLUEPRINTS[b];
  if (!M.bp[b]) return radio(bp.src,'Купи чертёж · '+bp.name,b);
  if (M.bp[b]!=='known') return {where:{obj:'bench'},text:'Изучи чертёж · '+bp.name,research:b};
  if (!M.built.yard2) return build('yard2','Расчисти задний двор');
  if (!M.built[b]) return build(b,'Построй · '+bp.name);
  if (!Object.keys(RECIPES).some(k=>M.bp[k])) return radio('doc','Купи рецепт','stim');
  if (!Object.keys(RECIPES).some(k=>M.bp[k]==='known')) return {where:{obj:'bench'},text:'Изучи рецепт',research:Object.keys(RECIPES).find(k=>M.bp[k])};
  return {where:{obj:'lab'},text:'Свари и возьми расходник'};
}
function questCost(M,q){
  const s=q.where && typeof q.where==='object' ? q : goalStep(M,q.id);
  if (s.build){
    const b=BUILDS[s.build], cost={};
    for (const [r,n] of Object.entries(b.cost)) cost[r]=n-(b.have?.[r]||0);
    return {cost,have:r=>M.store[r]+(M.paid[s.build]?.[r]||0)-(b.have?.[r]||0)};
  }
  if (s.research) return {cost:researchNeed(M,s.research),have:r=>M.store[r]};
  if (s.buy) return {cost:{tokens:BLUEPRINTS[s.buy].price},have:()=>M.tokens};
  return null;
}
function goalRow(M,q){
  const done=!!q.done(M), s=done ? {where:{},text:q.text} : goalStep(M,q.id);
  const a=AWARDS.find(a=>a.id===q.id);
  const row={...s,id:q.id,i:QUESTS.indexOf(q),total:QUESTS.length,icon:q.icon,done,active:q===activeGoal(M),progress:null,reward:{...a?.reward}};
  const c=!done && questCost(M,s);
  if (c){
    const short=[], amounts={}; let have=0,need=0;
    for (const [r,n] of Object.entries(c.cost)){
      const h=Math.min(n,c.have(r)); have+=h; need+=n;
      amounts[r]={need:n,stored:r==='tokens'?M.tokens:M.store[r],paid:s.build?(M.paid[s.build]?.[r]||0)-(BUILDS[s.build].have?.[r]||0):0};
      if (h<n) short.push([r,n-h]);
    }
    row.amounts=amounts; row.progress={have,need};
    if (short.length && short[0][0]==='tokens') row.sub='Ещё '+short[0][1]+' жет. · заказ или продажа';
    else if (short.length){
      const res=short[0][0], [group,zone]=QUEST_RES_ROUTE[res];
      row.where={obj:'gate',group,zone,res,then:s.where.obj};
      row.sub=short.map(([r,n])=>RES[r].name.toLowerCase()+' ×'+n).join(', ')+' · '+questWhereText(M,row.where);
    }
  }
  row.sub ||= done?'Готово':questWhereText(M,row.where);
  return row;
}
function questNow(M){ const q=activeGoal(M); return q ? goalRow(M,q) : null; }
function goalList(M){ return QUESTS.map(q=>goalRow(M,q)); }
function goals(M){ return goalList(M).filter(q=>!q.done).sort((a,b)=>Number(b.active)-Number(a.active)).slice(0,3).map(q=>({text:q.text,where:q.sub})); }
function raidGoal(M,R){
  const map=MAPS[R.mapId], H=R.hero, q=questNow(M), w=q?.where || {};
  const out=(id,icon,text,p,have=0,need=1)=>({id,icon,text,have,need,progress:{have,need},target:p?{x:p.x,y:p.y}:null});
  const home=()=>{
    const sc=map.shortcuts[0];
    if (!H.ride && (R.zone===1 || R.mapId==='industry' && R.zone===2) && sc && !R.stats.rides && !R.trophy)
      return out(sc.id,'route',sc.kind==='handcar'?'К дрезине':'К лотку',sc.from);
    const i=R.zone===2 && R.pads[1]?.open ? 1 : 0, pad=R.pads[i], T=R.truck;
    const point={x:pad.x,y:pad.y+pad.h/2-0.7};
    if (T.pad===i && T.state==='coming') return out('coming','gate','Пикап через '+Math.ceil(Math.max(0,T.eta-R.t))+' с',point);
    if (T.pad===i && T.state==='parked') return out('parked','gate',T.inZone?'Грузимся':'Пикап ждёт',point,T.progress,1);
    return out('truck','gate',pad.calling?'Вызов пикапа':'К машине',point,pad.calling,1);
  };
  if (H.ride || R.hasKey || R.trophy || R.world.boss || R.stats.rides || R.truck.state!=='idle') return home();
  const loose=id=>R.pickups.find(p=>(p.item||p.res)===id && !p.dead && !p.ignore);
  const stash=id=>R.stashes.find(s=>s.id===id && !s.opened);
  if (R.mapId==='industry'){
    if (R.world.stashes.includes('supply')) return home();
    if (R.zone===2 || R.world.stashes.some(id=>id==='garage' || id==='warehouse'))
      return out('supply','route','Пополнение по пути',stash('supply'));
    const right=R.zone===1 ? H.x>map.w/2 : R.hasPulse;
    return right ? out('warehouse','route','Нижний путь · склад',stash('warehouse'))
      : out('garage','route','Эстакада · гараж',stash('garage'));
  }
  // Живая цель боя важнее тайника. После доставки трофея повторный бой
  // по-прежнему ведёт к противнику, без обещания ещё одного трофея.
  if (R.boss?.state==='fight'){
    const z=R.zombies.find(z=>z.id===R.boss.zid), driver=R.boss.type==='driver';
    const trophy=driver?'suspension':'cable';
    return out(M.world.trophies[trophy]?R.boss.type:trophy,'skull',driver?'К Вожатому':'К Бригадиру',z||map.boss);
  }
  // После 7/7 продолжаем подсказку ворот без новой задачи. Открытый ящик
  // у бокового въезда означает, что игрок выбрал короткий выезд без боя.
  if (!q && R.mapId==='depot' && !M.world.trophies.suspension && R.boss?.state==='sleep'){
    if (R.world.stashes.includes('station_crate2')) return home();
    return out('suspension','skull','К Вожатому',map.boss);
  }
  if (R.drop && R.zone===2){
    const s=stash(R.mapId==='depot'?'station_crate2':'dock_crate2');
    return s ? out('side','route','Тайник у въезда',s) : home();
  }
  if (w.group===R.mapId && w.item==='cable') return out('cable','skull','К Бригадиру',map.boss);
  if (R.mapId==='depot' && !M.world.keys.firepost && (w.item==='key_firepost' || R.zone===1))
    return out('key','key_firepost','Ключ · Ремзона',loose('key_firepost')||stash('keybox'));
  if (R.mapId==='sawmill' && M.world.keys.firepost && (w.item==='axehead'||w.item==='freqlog')){
    const id=w.item,d=R.doors.find(d=>!d.open),p=loose(id)||stash('firepost');
    if (bagHas(R,id) || !p) return home();
    return out(id,id,id==='axehead'?'Вывези топор':'Журнал для Дока',d?{x:d.x+d.w/2,y:d.y-0.9}:p);
  }
  if (R.mapId==='depot' && R.zone===1 && M.world.keys.firepost && !M.made.nailer && !bagHas(R,'pneumo')){
    const p=loose('pneumo')||stash('repair_cabinet');
    if (p) return out('pneumo','pneumo','Шкаф · Ремзона',p);
  }
  const res=w.group===R.mapId && w.res || Object.keys(q?.amounts||{}).find(r=>QUEST_RES_ROUTE[r]?.[0]===R.mapId && questCost(M,q).have(r)<q.amounts[r].need);
  if (res){
    const a=q.amounts[res],have=Math.min(a.need,a.paid+a.stored+bagCount(R,res)), left=a.need-have;
    if (left<=0) return home();
    const zone=QUEST_RES_ROUTE[res][1], dist=p=>Math.hypot(H.x-p.x,H.y-p.y);
    const guaranteed=q.id==='bed' && R.mapId==='sawmill' && stash('yard_crate');
    const p=guaranteed || [...R.pickups.filter(p=>p.res===res && !p.dead && !p.ignore),
      ...R.stashes.filter(s=>!s.opened && !s.door && s.kind!=='keybox' && s.zone===zone)]
      .sort((a,b)=>dist(a)-dist(b))[0];
    if (!p) return home();
    const names={wood:'доски',metal:'металл',cloth:'ткань',bolts:'крепёж',elec:'электрика'};
    return out(q.id,res,'Ещё '+left+' · '+names[res],p,have,a.need);
  }
  if (R.world.modHit || R.world.consUsed || R.world.stashes.length) return home();
  const p=R.stashes.filter(s=>!s.opened && !s.door && s.zone===R.zone).sort((a,b)=>Math.hypot(a.x-H.x,a.y-H.y)-Math.hypot(b.x-H.x,b.y-H.y))[0];
  return p ? out('stash','route','К тайнику',p) : home();
}
function raidSetup(M,group){
  const cons=[];
  for (const id of M.loadout.cons){
    const n=cons.filter(x=>x.id===id && x.n).length<M.cons[id] ? 1 : 0;
    cons.push({id,n});
  }
  return { hasPulse:!!M.made.pulse,ammo:M.ammo,skills:selectedSkills(M,M.loadout.weapon), trophies:{...M.world.trophies}, weapon:M.loadout.weapon, gear:[].concat(M.loadout.gear || []), wmods:wmodList(M,M.loadout.weapon).filter(m=>m.on && m.open && M.built.stand).map(m=>m.id),
    hero:{hpMax:CFG.HERO_HP+(M.hero.armor>=2 ? CFG.META_GUARDS_HP : 0),dmgMul:1-CFG.META_ARMOR_STEP*M.hero.armor,bagRows:CFG.BAG_ROWS+Number(M.hero.bag>=1),bagCols:CFG.BAG_COLS,stack:CFG.STACK+(M.hero.bag>=2 ? CFG.META_STRAPS_STACK : 0)},
    cons,rations:Math.min(M.rations,pocketCap(M)),drop:M.world.drop[group],drops:M.world.drops[group],keys:{firepost:false,...M.world.keys},doors:{firepost:false,...M.world.doors},
    claimed:{...M.world.claimed},need:neededParts(M),pity:{...M.pity},raidId:M.seedCounter };
}
function unlockAllMeta(M){
  for (const id in BLUEPRINTS) M.bp[id]='known';
  M.world.trophies.suspension=true; M.world.nextRoad=true;
  for (const group in META_ZONES) M.world.drops[group]=MAPS[group].drops.length-1;
  for (const id in PART_FOR) M.made[id]=true;
  M.world.keys.firepost=true; M.world.doors.firepost=true;
  return M;
}
function applyOutcome(M,o,nowMs){
  if (!o || !['won','dead'].includes(o.outcome) || !Object.hasOwn(META_ZONES,o.group)) return null;
  const id=o.raidId;
  if (!Number.isSafeInteger(id) || id<1) return null;
  if (M.receipts[id]) return M.receipts[id];
  if (id!==M.seedCounter || !canTravel(M,o.group)) return null;
  const {outcome,group,t,kills,level,depth}=o, won=outcome==='won', world=o.world || {}, W=M.world;
  const out={raidId:id,outcome,group,t,kills,level,depth,drop:o.drop || 0,gained:zeroCounts(META_RES),lost:zeroCounts(META_RES),parts:[],lostParts:[],
    unlocked:[],temporary:[],rewards:[...(o.rewards || [])],trophy:null,lostTrophy:null,rewardOptions:[],rewardAmount:0,rewardChoice:null,
    key:null,lostKey:null,newDrop:null,doorOpened:[],contact:null,blueprints:[],notes:[]};
  for (let z=0;z<=Math.min(2,depth ?? 0);z++) W.seen[group+':'+z]=true;
  if (group==='sawmill' && depth>=1) W.seen.firepost=true;
  for (const k of ['startedDeep','modHit','consUsed']) if (world[k]) W[k]=true;
  // Запас из дома тратится первым. Гибель отнимает только невывезенный остаток находок.
  const found=group==='industry' ? natural(o.ammoFound) : 0;
  out.lostPulse=false;
  if (!M.made.pulse && group==='industry' && o.hasPulse && world.stashes?.includes('garage')){
    if (won){ M.made.pulse=true; out.unlocked.push('pulse'); }
    else out.lostPulse=true;
  }
  out.ammoSpent=Math.min(M.ammo+found,natural(o.ammoSpent));
  const carried=Math.min(out.ammoSpent,M.ammo), left=found-(out.ammoSpent-carried);
  out.ammoLost=won?0:left; out.ammoGained=won?left:0;
  M.ammo+=out.ammoGained-carried;
  if (world.boss && MAPS[group].boss){
    W.boss[group]++;
    const trophy=group==='sawmill'?'cable':'suspension';
    if (W.trophies[trophy]){
      if (won){ out.rewardOptions=Object.keys(MAPS[group].zones[2].res); out.rewardAmount=CFG.META_BOSS_PICK; }
    } else if (o.trophy===trophy){
      if (!won) out.lostTrophy=trophy;
      else {
        out.trophy=trophy; W.trophies[trophy]=true;
        if (trophy==='cable'){
          for (const g in META_ZONES) W.drops[g]=MAPS[g].drops.length-1;
          out.newDrop=1; out.notes.push('Трос доставлен · открыты оба боковых въезда');
        } else {
          W.nextRoad=true; out.notes.push('Подвеска доставлена · открыта Промзона');
        }
      }
    }
  }
  for (const d of world.doorsOpened || []){
    if (!W.doors[d]) out.doorOpened.push(d);
    W.doors[d]=true;
  }
  for (const s of [...(world.stashes || []),...(world.seen || [])]) W.seen[s]=true;
  const taken=o.taken || raidSetup(M,group).cons;
  for (const k of Object.keys(CONS)){
    const count=rows=>(rows||[]).reduce((n,c)=>n+(c.id===k?natural(c.n):0),0);
    const spent=Math.max(0,count(taken)-(won ? count(o.cons):0));
    M.cons[k]=Math.max(0,M.cons[k]-spent);
  }
  const rationCap=Math.min(M.rations,pocketCap(M));
  M.rations=won ? Math.min(rationCap,natural(o.rations,rationCap)) : 0;
  for (const r of META_RES){
    const n=natural(o.cargo?.res?.[r]);
    if (won){ out.gained[r]=n; M.store[r]+=n; } else out.lost[r]=n;
  }
  for (const {id,n=1,from} of o.cargo?.items || []){
    if (from==='kit' || from==='start' || !natural(n)) continue;
    if (id==='key_firepost'){
      if (!won) out.lostKey=id;
      else if (!W.claimed[id]){ W.keys.firepost=true; W.claimed[id]=true; out.key=id; }
    } else if (id==='freqlog'){
      if (!won) out.lostParts.push(id);
      else if (!W.claimed[id]){ W.claimed[id]=true; M.contacts.doc.open=true; out.contact='doc'; }
    } else if (Object.hasOwn(DELIVERY,id)){
      if (!won){ out.lostParts.push(id); continue; }
      out.parts.push(id);
      const ready=DELIVERY[id], fresh=!M.made[ready], extra=n-Number(fresh);
      if (fresh){
        M.made[ready]=true; W.claimed[id]=true; out.unlocked.push(ready);
      }
      if (extra>0){
        const r=MAPS[group].res, bonus=extra*CFG.META_DUPLICATE;
        out.gained[r]+=bonus; M.store[r]+=bonus;
        out.notes.push(itemDef(id).name+' · '+RES[r].name+' +'+bonus);
      }
    } else if (FINDS[id]) out.temporary.push(id);
  }
  // Открытая мастерская без доставки не погашает гарантию, в том числе при отказе от обмена.
  if (o.pity?.workshop) M.pity[group]=out.parts.includes(MAPS[group].uniq) ? 0 : M.pity[group]+1;
  for (const part of Object.keys(o.partTries || {})){
    if (Object.hasOwn(PART_SITES,part)) M.pity[part]=natural(M.pity[part])+1;
  }
  for (const part of out.parts){
    M.pity[part]=0;
    if (part===MAPS[group].uniq) M.pity[group]=0;
  }
  if (out.key) out.notes.push('Ключ дома · пост доступен');
  if (out.lostKey) out.notes.push('Ключ потерян · ищи в диспетчерской');
  if (out.contact) out.notes.push('Журнал частот доставлен · на связи Док');
  if (won && ['axe','nailer'].includes(o.weapon) && !M.mastery[o.weapon] && natural(o.weaponKills)>=CFG.META_SKILL_KILLS){
    M.mastery[o.weapon]=true;
    out.notes.push('Новый приём · '+skillOptions(M,o.weapon)[2].name);
  }
  M.stats.raids++; M.stats[won ? 'extracts' : 'deaths']++;
  for (const c in CONTACTS) if (M.orders[c]?.done) cancelOrder(M,c);
  M.seedCounter++; metaTick(M,nowMs);
  out.rewards.push(...grantEvents(M));
  M.receipts[id]=out; return out;
}
function chooseBossReward(M,raidId,res){
  const out=M.receipts[raidId];
  if (!out || out.outcome!=='won' || out.rewardChoice || !out.rewardOptions.includes(res)) return false;
  M.store[res]+=out.rewardAmount; out.rewardChoice=res;
  out.rewards.push({id:'bossPick',reward:{[res]:out.rewardAmount}});
  return true;
}
function finishRaid(M,R,nowMs){
  if (R.result) return R.result;
  if (!['won','dead'].includes(R.phase)) return null;
  R.result=applyOutcome(M,raidOutcome(R),nowMs);
  return R.result;
}
function selectKit(M,id){ if (!M.kits[id]) return false; M.kit=id; return true; }
/* КОНЕЦ ЯДРА */
