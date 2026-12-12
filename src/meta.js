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
  META_ORDER_BONUS:1         // премия сверх обычного курса за каждую единицу заказа
});
const META_RES = ['wood','metal','cloth','bolts','elec'];
const PART_FOR = { disc:'disc', coil:'coil', axe:'axehead', nailer:'pneumo' };
const SAMPLE_BP = { disc:'disc', coil:'coil', axehead:'axe' };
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
    sells:['stand','nailer',...Object.keys(HERO_UPS)], requests:['wood','metal','bolts'] },
  doc:{ name:'Док', role:'Медпункт', wants:{ wood:1, metal:2, cloth:4, bolts:1, elec:3 },
    sells:['lab','stim','firebomb'], requests:['cloth','elec','metal'] }
};
const BLUEPRINTS = {
  stand:{ name:BUILDS.stand.name, kind:'build', src:'marta', price:34, cost:{ wood:12, metal:8 } },
  lab:{ name:BUILDS.lab.name, kind:'build', src:'doc', price:60, cost:{ metal:14, elec:4 } },
  nailer:{ name:'Гвоздомёт-очередь', kind:'weapon', src:'marta', price:30, cost:{ metal:8 }, make:{ metal:12, bolts:4 } },
  axe:{ name:'Пожарный топор', kind:'weapon', src:'axehead', cost:{ wood:6 }, make:{ wood:8, metal:4 } },
  disc:{ name:'Зубчатый диск', kind:'gear', src:'disc', cost:{ wood:8, metal:6 }, make:{ metal:8, wood:4 } },
  coil:{ name:'Тяговая катушка', kind:'gear', src:'coil', cost:{ metal:8 }, make:{ metal:8, elec:2 } }
};
for (const [id,h] of Object.entries(HERO_UPS))
  BLUEPRINTS[id] = { name:h.name, kind:'hero', src:'marta', price:12*h.level, cost:{ metal:4*h.level } };
for (const [id,r] of Object.entries(RECIPES))
  BLUEPRINTS[id] = { name:r.name, kind:'recipe', src:'doc', price:12, cost:{ cloth:2 } };

function zeroCounts(ids){ return Object.fromEntries(ids.map(id=>[id,0])); }
function createMeta(nowMs){
  return fixMeta({ v:3, paid:{ bed1:{ wood:4 } } });
}
function fixMeta(M){
  M.v = 3;
  M.store = Object.assign(zeroCounts(META_RES), M.store);
  M.parts = Object.assign(zeroCounts(Object.values(PART_FOR)), M.parts);
  M.cons = Object.assign(zeroCounts(Object.keys(RECIPES)), M.cons);
  M.hero = Object.assign({ bag:0, armor:0 }, M.hero);
  M.loadout = Object.assign({ weapon:'bat', gear:null, wmods:{}, cons:[] }, M.loadout);
  for (const id of ['paid','built','bp','wmods','made','orders','world','contacts']) M[id] ||= {};
  for (const id in BUILDS) M.built[id] ??= false;
  M.made.bat = true;
  for (const id in CONTACTS) M.contacts[id] ||= { open:false, rep:0 };
  if (M.built.radio) M.contacts.marta.open = true;
  for (const id of ['keys','doors','claimed','seen','drop','drops','boss']) M.world[id] ||= {};
  for (const id of ['key_firepost','freqlog','axehead']) M.world.claimed[id] ??= false;
  for (const g of ['sawmill','depot']) for (const k of ['drop','drops','boss']) M.world[k][g] ??= 0;
  M.stats = Object.assign({ raids:0, extracts:0, deaths:0, sales:0, crafted:0 }, M.stats);
  M.quest = Object.assign({ i:0 }, M.quest);
  M.seedCounter ||= 1; M.tokens ??= 0; M.rations ??= 0; M.crops ||= [];
  M.pity = Object.assign({ sawmill:0, depot:0, disc:0, coil:0, pneumo:0 }, M.pity);
  // Старый createRaid читает эти поля до сведения каркасов.
  M.kits ||= { bat:true }; M.kit ||= 'bat';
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
function canBuild(M,id){ return buildOpen(M,id) && enough(M.store,buildNeed(M,id)); }
function payBuild(M,id,now){
  if (!buildOpen(M,id)) return null;
  const paid = {};
  for (const [r,n] of Object.entries(buildNeed(M,id))){
    const k = Math.min(n,M.store[r]);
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
  }
  return { paid,built };
}
function build(M,id,now){ return canBuild(M,id) && payBuild(M,id,now).built; }
function radioOpen(M){ return !!M.built.radio; }
function hasContact(M,id){ return radioOpen(M) && !!M.contacts[id]?.open; }
function sellPrice(M,id,r){ return hasContact(M,id) ? CONTACTS[id].wants[r] || 0 : 0; }
function sell(M,id,r,n){
  const price=sellPrice(M,id,r);
  if (!price || !Number.isSafeInteger(n) || n<=0 || M.store[r]<n) return 0;
  M.store[r]-=n; M.tokens+=price*n; M.stats.sales++; return price*n;
}
function orderOf(M,id){
  if (!hasContact(M,id)) return null;
  if (!M.orders[id]){
    const c=CONTACTS[id], seq=M.seedCounter, res=c.requests[seq%c.requests.length], n=CFG.META_ORDER_MIN+seq%CFG.META_ORDER_RANGE;
    M.orders[id]={ id:id+'-'+seq,res,n,reward:n*(c.wants[res]+CFG.META_ORDER_BONUS),done:false };
  }
  return M.orders[id];
}
function deliverOrder(M,id){
  const o=orderOf(M,id);
  if (!o || o.done || M.store[o.res]<o.n) return null;
  M.store[o.res]-=o.n; M.tokens+=o.reward; M.contacts[id].rep++; o.done=true; return { reward:o.reward };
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
  M.tokens-=BLUEPRINTS[bp].price; M.bp[bp]='owned'; return true;
}
function bpList(M){ return Object.entries(BLUEPRINTS).map(([id,b])=>({ id,...b,src:PART_SITES[b.src]?.where || b.src,state:bpState(M,id) })); }
function researchNeed(M,id){ return BLUEPRINTS[id]?.cost || {}; }
function research(M,id){
  const cost=researchNeed(M,id);
  if (!BLUEPRINTS[id] || bpState(M,id)!=='owned' || !enough(M.store,cost)) return false;
  spend(M.store,cost); M.bp[id]='known'; return true;
}
function isMade(M,id){ return !!M.made[id]; }
function assembleNeed(M,id){ return PART_FOR[id] ? { ...BLUEPRINTS[id].make,[PART_FOR[id]]:1 } : {}; }
function assemble(M,id){
  const b=BLUEPRINTS[id], p=PART_FOR[id];
  if (!p || isMade(M,id) || bpState(M,id)!=='known' || !M.parts[p] || !enough(M.store,b.make)) return false;
  spend(M.store,b.make); M.parts[p]--; M.made[id]=true; return true;
}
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
  return Object.entries(RECIPES).map(([id,r])=>({ id,...r,open:M.built.lab && bpState(M,id)==='known',n:M.cons[id] }));
}
function craftCons(M,id){
  const r=labRecipes(M).find(r=>r.id===id);
  if (!r?.open || !enough(M.store,r.cost)) return false;
  spend(M.store,r.cost); M.cons[id]++; M.stats.crafted++; return true;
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
  return true;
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
const META_ZONES = {
  sawmill:[['Двор у ручья','wood'],['Цех','wood','bolts'],['Погрузочная линия','bolts','cloth','elec']],
  depot:[['Двор депо','metal'],['Ремзона','metal','cloth','elec'],['Подстанция','elec','metal']]
};
function neededParts(M){ return Object.entries(PART_FOR).filter(([id,p])=>!isMade(M,id) && !M.parts[p]).map(([,p])=>p); }
function mapInfo(M,group){
  if (!META_ZONES[group]) return null;
  const map=MAPS[group], sites=Object.entries(PART_SITES).filter(([,s])=>s.group===group);
  const zones=META_ZONES[group].map(([name,...res],i)=>({
    name:map.zones?.[i]?.name || name, res:map.zones?.[i]?.res ? Object.keys(map.zones[i].res) : res,
    parts:sites.filter(([,s])=>s.zones.includes(i)).map(([id])=>id)
  }));
  const state=M.world.doors.firepost ? 'open' : M.world.keys.firepost ? 'haskey' : M.world.seen.firepost ? 'locked' : 'unseen';
  return { id:group,name:map.name,zones,drops:['У ворот',zones[2].name].map((name,index)=>({ name,index,open:index<=M.world.drops[group] })),
    drop:M.world.drop[group], need:sites.filter(([id])=>neededParts(M).includes(id)).map(([part,s])=>({part,where:s.where})),
    door:{id:'firepost',state} };
}
function setDrop(M,group,index){
  if (!Number.isInteger(index) || !mapInfo(M,group)?.drops[index]?.open) return false;
  M.world.drop[group]=index; return true;
}
const RESOURCE_ROUTES = {
  wood:'Лесопилка · двор у ручья', metal:'Депо · двор',
  bolts:'Лесопилка · цех', cloth:'Депо · сиденья в ремзоне', elec:'Депо · ремзона и подстанция'
};
function materialGoal(M, text, cost, destination){
  const missing = Object.entries(cost).filter(([id,n])=>M.store[id]<n);
  if (!missing.length) return { text, where:destination };
  const names={wood:'доски',metal:'металл',cloth:'ткань',bolts:'крепёж',elec:'электрика'};
  const amounts=missing.map(([id,n])=>names[id]+' ×'+(n-M.store[id]));
  return { text:text+' · нужно: '+amounts.join(', '), where:RESOURCE_ROUTES[missing[0][0]] };
}
function constructionGoal(M,id){
  return materialGoal(M,BUILDS[id].name,buildNeed(M,id),'Ферма · площадка строительства');
}
function blueprintGoal(M,id){
  const bp=BLUEPRINTS[id], state=bpState(M,id);
  if (state==='none') return { text:'Купить чертёж «'+bp.name+'» · '+bp.price+' жет.',
    where:'Рация · '+CONTACTS[bp.src].name+' принимает заказы и материалы' };
  if (state==='owned') return materialGoal(M,'Изучить «'+bp.name+'»',bp.cost,'Ферма · верстак');
  return constructionGoal(M,M.built.yard2?id:'yard2');
}
function goals(M){
  const g=[];
  if (!radioOpen(M)) g.push(constructionGoal(M,'radio'));
  else if (!M.built.stand) g.push(blueprintGoal(M,'stand'));
  if (!M.world.keys.firepost) g.push({ text:'Вывезти ключ от пожарного поста', where:'Депо · диспетчерская в ремзоне' });
  else if (!M.contacts.doc.open) g.push({ text:'Вывезти журнал частот', where:'Лесопилка · пожарный пост' });
  else if (!M.built.lab && radioOpen(M)) g.push(blueprintGoal(M,'lab'));
  const part=neededParts(M)[0];
  if (part) g.push({ text:'Найти '+(ITEMS[part]?.name || part), where:PART_SITES[part].where });
  return g;
}
// --- Цепочка заданий: ведёт от первого запуска до лаборатории и глубокой высадки. Задание — подсказка, не замок:
// условие смотрит на состояние M (и сводки рейдов в M.receipts), выполненное заранее засчитывается при первом взгляде.
// where: obj — объект двора (gate, bench, radio, bed1, yard2, stand, lab), group/zone — узел карты, contact — по рации.
const QUEST_RES_ROUTE = { wood:['sawmill',0], metal:['depot',0], bolts:['sawmill',1], cloth:['depot',1], elec:['depot',1] };
const QUEST_OBJ = { gate:'Ворота', bench:'Верстак', radio:'Рация', bed1:'Грядка', yard2:'Задний двор', stand:'Стенд', lab:'Лаборатория' };
const anyBoss = M => Object.values(M.world.boss).some(n => n > 0);
const deepGroup = M => M.world.drops.depot > M.world.drops.sawmill ? 'depot' : M.world.seen['depot:2'] && !M.world.seen['sawmill:2'] ? 'depot' : 'sawmill';
const QUESTS = [
  { id:'firstRaid', icon:'gate', text:'Сходи за ворота и вернись на пикапе', where:M=>({ obj:'gate', group:'sawmill', zone:0 }),
    done:M=>M.stats.extracts>0, reward:{ cloth:2 } },
  { id:'bed', icon:'bed', text:'Дострой грядку', build:'bed1', where:()=>({ obj:'bed1' }), done:M=>M.built.bed1, reward:{ bolts:2 } },
  { id:'radio', icon:'radio', text:'Почини рацию', build:'radio', where:()=>({ obj:'radio' }), done:M=>M.built.radio, reward:{ tokens:3 } },
  { id:'sell', icon:'token', text:'Продай Марте лишнее', where:()=>({ obj:'radio', contact:'marta' }),
    done:M=>M.stats.sales>0 || bpState(M,'stand')!=='none', reward:{ tokens:2 } },
  { id:'bpStand', icon:'stand', text:'Купи чертёж стенда у Марты', buy:'stand', where:()=>({ obj:'radio', contact:'marta' }),
    done:M=>bpState(M,'stand')!=='none', reward:{ bolts:2 } },
  { id:'learnStand', icon:'bp', text:'Изучи чертёж стенда', research:'stand', where:()=>({ obj:'bench' }),
    done:M=>bpState(M,'stand')==='known', reward:{ metal:4 } },
  { id:'yard2', icon:'yard', text:'Расчисти задний двор', build:'yard2', where:()=>({ obj:'yard2' }), done:M=>M.built.yard2, reward:{ wood:6 } },
  { id:'stand', icon:'stand', text:'Построй оружейный стенд', build:'stand', where:()=>({ obj:'stand' }), done:M=>M.built.stand, reward:{ metal:4, bolts:2 } },
  { id:'mod', icon:'wrench', text:'Улучши оружие на стенде', where:()=>({ obj:'stand' }),
    done:M=>Object.values(M.wmods).some(Boolean) || ['axe','nailer','disc','coil'].some(id=>M.made[id]), reward:{ tokens:8 } },
  { id:'deep', icon:'route', text:'Дойди до третьей зоны', where:M=>({ obj:'gate', group:deepGroup(M), zone:2 }),
    done:M=>!!(M.world.seen['sawmill:2'] || M.world.seen['depot:2']), reward:{ cloth:2, bolts:2 } },
  { id:'boss', icon:'skull', text:'Победи мини-босса', where:M=>({ obj:'gate', group:deepGroup(M), zone:2 }), done:anyBoss, reward:{ tokens:10 } },
  { id:'drop', icon:'drop', text:'Высадись сразу на глубине', where:M=>({ obj:'gate', group:deepGroup(M), zone:2, drop:1 }),
    done:M=>Object.values(M.world.drop).some(d=>d>0) || Object.values(M.receipts || {}).some(r=>r.drop>0), reward:{ elec:2 } },
  { id:'key', icon:'key_firepost', text:'Вывези ключ из диспетчерской', where:()=>({ obj:'gate', group:'depot', zone:1 }),
    done:M=>!!M.world.keys.firepost, reward:{ metal:4 } },
  { id:'firepost', icon:'freqlog', text:'Открой пожарный пост, вывези журнал', where:()=>({ obj:'gate', group:'sawmill', zone:0 }),
    done:M=>!!M.contacts.doc.open, reward:{ tokens:8 } },
  { id:'bpLab', icon:'lab', text:'Купи чертёж лаборатории у Дока', buy:'lab', where:()=>({ obj:'radio', contact:'doc' }),
    done:M=>bpState(M,'lab')!=='none', reward:{ cloth:4 } },
  { id:'learnLab', icon:'bp', text:'Изучи чертёж лаборатории', research:'lab', where:()=>({ obj:'bench' }),
    done:M=>bpState(M,'lab')==='known', reward:{ elec:2 } },
  { id:'lab', icon:'lab', text:'Построй лабораторию', build:'lab', where:()=>({ obj:'lab' }), done:M=>M.built.lab, reward:{ tokens:6 } },
  { id:'recipe', icon:'firebomb', text:'Купи рецепт у Дока', where:()=>({ obj:'radio', contact:'doc' }),
    done:M=>Object.keys(RECIPES).some(id=>bpState(M,id)!=='none'), reward:{ cloth:2 } },
  { id:'learnRecipe', icon:'bp', text:'Изучи рецепт на верстаке', where:()=>({ obj:'bench' }),
    done:M=>Object.keys(RECIPES).some(id=>bpState(M,id)==='known'), reward:{ elec:1 } },
  { id:'craft', icon:'stim', text:'Свари расходник в лаборатории', where:()=>({ obj:'lab' }),
    done:M=>M.stats.crafted>0 || Object.values(M.cons).some(n=>n>0), reward:{ tokens:10 } },
];
// что ещё не хватает на стройку / изучение, без учёта уже внесённого
function questCost(M,q){
  if (q.build) return { cost:BUILDS[q.build].cost, have:r=>(M.paid[q.build]?.[r] || 0)+(M.built[q.build] ? BUILDS[q.build].cost[r] : M.store[r]) };
  if (q.research) return { cost:BLUEPRINTS[q.research].cost, have:r=>M.store[r] };
  if (q.buy) return { cost:{ tokens:BLUEPRINTS[q.buy].price }, have:()=>M.tokens };
  return null;
}
function questWhereText(M,w){
  if (w.contact) return 'Рация · '+CONTACTS[w.contact].name;
  if (w.group){ const z=META_ZONES[w.group][w.zone || 0]; return MAPS[w.group].name+' · '+(MAPS[w.group].zones?.[w.zone || 0]?.name || z[0]); }
  return 'Ферма · '+(QUEST_OBJ[w.obj] || w.obj).toLowerCase();
}
// текущее задание → { id, i, total, icon, text, sub, where, progress, done, reward } или null, когда цепочка пройдена
function questNow(M){
  const i=M.quest?.i || 0, q=QUESTS[i];
  if (!q) return null;
  let where=q.where(M), progress=null, sub='';
  const c=questCost(M,q);
  if (c){
    let have=0, need=0; const short=[];
    for (const [r,n] of Object.entries(c.cost)){ const h=Math.min(n,c.have(r)); have+=h; need+=n; if (h<n) short.push([r,n-h]); }
    progress={ have, need };
    const res=short.find(([r])=>QUEST_RES_ROUTE[r]);
    if (res && !q.done(M)){
      const [g,z]=QUEST_RES_ROUTE[res[0]], names={wood:'доски',metal:'металл',cloth:'ткань',bolts:'крепёж',elec:'электрика'};
      where={ obj:'gate', group:g, zone:z, res:res[0], then:where.obj };
      sub='нужно: '+short.filter(([r])=>names[r]).map(([r,n])=>names[r]+' ×'+n).join(', ')+' · '+questWhereText(M,where);
    } else if (short.length && short[0][0]==='tokens') sub='нужно ещё '+short[0][1]+' жет. · продай лишнее по рации';
  }
  return { id:q.id, i, total:QUESTS.length, icon:q.icon, text:q.text, sub:sub || questWhereText(M,where), where, progress,
    done:!!q.done(M), reward:{ ...q.reward } };
}
// выполненное задание → награда на склад, следующее; → { id, reward } или null
function claimQuest(M){
  const q=questNow(M);
  if (!q || !q.done) return null;
  for (const [r,n] of Object.entries(q.reward)){ if (r==='tokens') M.tokens+=n; else M.store[r]+=n; }
  M.quest.i=q.i+1;
  return { id:q.id, reward:q.reward };
}
function raidSetup(M,group){
  const cons=[];
  for (const id of M.loadout.cons){
    const row=cons.find(x=>x.id===id);
    if (row && row.n<M.cons[id]) row.n++;
    if (!row && M.cons[id]>0) cons.push({id,n:1});
  }
  return { weapon:M.loadout.weapon, gear:[].concat(M.loadout.gear || []), wmods:wmodList(M,M.loadout.weapon).filter(m=>m.on && M.built.stand).map(m=>m.id),
    hero:{hpMax:CFG.HERO_HP+(M.hero.armor>=2 ? CFG.META_GUARDS_HP : 0),dmgMul:1-CFG.META_ARMOR_STEP*M.hero.armor,bagRows:CFG.BAG_ROWS+Number(M.hero.bag>=1),bagCols:CFG.BAG_COLS,stack:CFG.STACK+(M.hero.bag>=2 ? CFG.META_STRAPS_STACK : 0)},
    cons,rations:Math.min(M.rations,pocketCap(M)),drop:M.world.drop[group],drops:M.world.drops[group],keys:{firepost:false,...M.world.keys},doors:{firepost:false,...M.world.doors},
    claimed:{...M.world.claimed},need:neededParts(M),pity:{...M.pity},raidId:M.seedCounter };
}
function unlockAllMeta(M){
  for (const id in BLUEPRINTS) M.bp[id]='known';
  for (const group in META_ZONES) M.world.drops[group]=1;
  M.world.keys.firepost=true; M.world.doors.firepost=true;
  return M;
}
function applyOutcome(M,o,nowMs){
  if (!o || !['won','dead'].includes(o.outcome) || !META_ZONES[o.group]) return null;
  M.receipts ||= {};
  const id=o.raidId;
  if (!Number.isSafeInteger(id) || id<1) return null;
  if (M.receipts[id]) return M.receipts[id];
  if (id!==M.seedCounter) return null;
  const {outcome,group,t,kills,level,depth}=o, won=outcome==='won', world=o.world || {};
  const out={outcome,group,t,kills,level,depth,drop:o.drop || 0,gained:zeroCounts(META_RES),lost:zeroCounts(META_RES),parts:[],lostParts:[],
    key:null,lostKey:null,newDrop:null,doorOpened:[],contact:null,blueprints:[],notes:[]};
  const W=M.world;
  // До глубокой высадки в каждую зону можно попасть лишь через предыдущую.
  for (let z=0;z<=Math.min(2,depth ?? 0);z++) W.seen[group+':'+z]=true;
  if (group==='sawmill' && depth>=1) W.seen.firepost=true;
  if (world.boss) W.boss[group]++;
  if (world.padOpened>M.world.drops[group]){
    W.drops[group]=world.padOpened; out.newDrop=world.padOpened;
  }
  for (const d of world.doorsOpened || []){
    if (!W.doors[d]) out.doorOpened.push(d);
    W.doors[d]=true;
  }
  for (const s of [...(world.stashes || []),...(world.seen || [])]) W.seen[s]=true;
  if (o.pity?.workshop) M.pity[group]=o.pity.part ? 0 : M.pity[group]+1;
  for (const [part,result] of Object.entries(o.partTries || {})){
    if (part in PART_SITES) M.pity[part]=result==='found' ? 0 : (M.pity[part] || 0)+1;
  }
  for (const row of raidSetup(M,group).cons){
    const left=won ? (o.cons || []).find(c=>c.id===row.id)?.n || 0 : 0;
    M.cons[row.id]-=row.n-Math.min(row.n,Math.max(0,left));
  }
  M.rations=Math.min(pocketCap(M),o.rations ?? M.rations);
  for (const r of META_RES){
    const n=o.cargo?.res?.[r] || 0;
    if (won){ out.gained[r]=n; M.store[r]+=n; } else out.lost[r]=n;
  }
  for (const {id,n=1,from} of o.cargo?.items || []){
    if (from==='kit' || from==='start' || n<=0) continue;
    if (id==='key_firepost'){
      if (!won) out.lostKey=id;
      else if (!W.claimed[id]){ W.keys.firepost=true; W.claimed[id]=true; out.key=id; }
    } else if (id==='freqlog'){
      if (won && !W.claimed[id]){ W.claimed[id]=true; M.contacts.doc.open=true; out.contact='doc'; }
    } else if (Object.hasOwn(PART_SITES,id)){
      if (!won){ out.lostParts.push(id); continue; }
      if (id==='axehead' && W.claimed[id]) continue;
      if (id==='axehead') W.claimed[id]=true;
      M.parts[id]+=id==='axehead' ? 1 : n;
      out.parts.push(id);
      const bp=SAMPLE_BP[id];
      if (bp && !M.bp[bp]){ M.bp[bp]='owned'; out.blueprints.push(bp); }
    }
  }
  if (out.newDrop!==null) out.notes.push('Открылась глубокая высадка');
  if (out.key) out.notes.push('Ключ доставлен. Можно открыть пожарный пост лесопилки');
  if (out.contact) out.notes.push('Журнал частот доставлен. Новый контакт — Док');
  M.stats.raids++; M.stats[won ? 'extracts' : 'deaths']++;
  M.orders={}; M.seedCounter++; metaTick(M,nowMs);
  M.receipts[id]=out; return out;
}
function finishRaid(M,R,nowMs){
  if (R.result) return R.result;
  if (!['won','dead'].includes(R.phase)) return null;
  R.result=applyOutcome(M,raidOutcome(R),nowMs);
  return R.result;
}
function selectKit(M,id){ if (!M.kits[id]) return false; M.kit=id; return true; }
/* КОНЕЦ ЯДРА */
