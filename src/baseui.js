'use strict';
// baseui.js — экраны базы v0.3 (владелец — тред «База-оболочка»): рация и контакты, верстак (чертежи, сборка, старт, герой),
// оружейный стенд (модификации), лаборатория, карта у ворот с зонами и высадками, итог рейда; действия этих экранов.
// Экраны строятся на функциях меты из PLAN.md («Мета — M и функции»). Пока функции нет (старое ядро) — защитное
// умолчание: экран открывается и честно говорит, чего не хватает, игра не падает.
const BCFG = {
  QTY_STEP: 5,          // шаг «+5» в продаже
  RADIO_TYPE_MS: 28,    // скорость печати реплики первого контакта, мс на букву
  RADIO_HOLD_MS: 2600,  // сколько реплика висит после печати, мс
  FIRST_CALL: {         // первый выход на связь по рации (своё — на случай, если в RADIO ядра нет строки)
    marta: 'Шшш… Приём! Ферма у ворот, слышу вас! Это Марта, элеватор. Лишнее берём за жетоны, есть чертежи. Отбой.',
    doc: '…частота из журнала? Хм. Говорит Док, старая аптека. Нужны ткань и электрика — меняю на рецепты. Приём.',
  },
};

const Base = (() => {
  // --- доступ к мете: функция есть → зовём, нет или упала → умолчание ---
  const has = name => typeof window[name] === 'function';
  function call(name, dflt, ...args){
    if (!has(name)) return dflt;
    try { const r = window[name](...args); return r === undefined ? dflt : r; }
    catch (e){ if (typeof Game !== 'undefined') Game.log('event', 'metaError', name + ': ' + e.message); return dflt; }
  }
  // const-таблицы ядра не лежат на window: typeof по имени безопасен и для необъявленных
  const tbl = name => {
    switch (name){
      case 'WEAPONS': return typeof WEAPONS !== 'undefined' ? WEAPONS : null;
      case 'GEAR': return typeof GEAR !== 'undefined' ? GEAR : null;
      case 'CONS': return typeof CONS !== 'undefined' ? CONS : null;
      case 'WMODS': return typeof WMODS !== 'undefined' ? WMODS : null;
      case 'WSLOTS': return typeof WSLOTS !== 'undefined' ? WSLOTS : null;
      case 'BLUEPRINTS': return typeof BLUEPRINTS !== 'undefined' ? BLUEPRINTS : null;
      case 'BUILDS': return typeof BUILDS !== 'undefined' ? BUILDS : null;
      case 'HERO_UPS': return typeof HERO_UPS !== 'undefined' ? HERO_UPS : null;
      case 'RECIPES': return typeof RECIPES !== 'undefined' ? RECIPES : null;
      case 'CONTACTS': return typeof CONTACTS !== 'undefined' ? CONTACTS : null;
      case 'RADIO': return typeof RADIO !== 'undefined' ? RADIO : null;
    }
    return null;
  };
  const resIds = () => Object.keys(RES);
  const isRes = id => !!RES[id];
  const nm = id => {
    for (const t of ['WEAPONS', 'GEAR', 'CONS', 'BLUEPRINTS', 'BUILDS', 'HERO_UPS', 'RECIPES', 'CONTACTS', 'WMODS']){ const x = tbl(t); if (x && x[id] && x[id].name) return x[id].name; }
    return nameOf(id);
  };
  const ICON_OF = { bp_stand: 'stand', stand: 'stand', lab: 'lab', bp_lab: 'lab', tokens: 'token', key: 'key_firepost' };
  const ic = (id, cls) => UI.icon(ICON_OF[id] || id, cls);
  const lower = s => String(s || '').toLowerCase();
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

  // --- цена: { wood: 3, tokens: 5, disc: 1 } → строки и нехватка ---
  function haveOf(M, k){ if (k === 'tokens') return M.tokens || 0; if (isRes(k)) return (M.store && M.store[k]) || 0; return (M.parts && M.parts[k]) || 0; }
  function costList(cost){
    if (!cost) return [];
    if (Array.isArray(cost)) return cost.map(c => typeof c === 'string' ? { id: c, n: 1 } : { id: c.id, n: c.n || 1 });
    if (typeof cost === 'number') return [{ id: 'tokens', n: cost }];
    return Object.keys(cost).filter(k => cost[k] > 0).map(k => ({ id: k, n: cost[k] }));
  }
  function costHtml(M, cost, plain){
    const l = costList(cost); if (!l.length) return '<span class="cost free">даром</span>';
    return '<span class="cost">' + l.map(c => { const ok = plain || haveOf(M, c.id) >= c.n; return '<span class="ci' + (ok ? '' : ' short') + '">' + ic(c.id) + c.n + '</span>'; }).join('') + '</span>';
  }
  function lack(M, cost){
    return costList(cost).filter(c => haveOf(M, c.id) < c.n).map(c => {
      const k = c.n - haveOf(M, c.id);
      if (c.id === 'tokens') return k + ' жет.';
      if (isRes(c.id)) return k + ' ' + lower(RES[c.id].acc || RES[c.id].name);
      return lower(nm(c.id));
    });
  }
  const lackText = (M, cost) => { const l = lack(M, cost); return l.length ? 'Не хватает: ' + l.join(', ') : ''; };
  const btn = (act, arg, text, cls, dis) => '<button class="btn ' + (cls || '') + '" data-act="' + act + '"' + (arg !== undefined && arg !== null ? ' data-arg="' + arg + '"' : '') + (dis ? ' disabled' : '') + '>' + text + '</button>';
  const why = text => '<div class="why">' + text + '</div>';
  const nometa = what => '<p class="sub nometa">' + what + ' появится, когда ядро меты v0.3 будет подключено.</p>';
  const back = (act, arg, text) => '<button class="btn ghost" data-act="' + (act || 'close') + '"' + (arg ? ' data-arg="' + arg + '"' : '') + '>' + (text || 'Назад во двор') + '</button>';
  const wallet = M => '<div class="wallet">' + ic('tokens') + '<b>' + (M.tokens || 0) + '</b><span>жетонов</span></div>';
  const storeRow = M => '<div class="storerow">' + resIds().map(r => '<span class="ci">' + ic(r) + ((M.store && M.store[r]) || 0) + '</span>').join('') + '<span class="ci tok">' + ic('tokens') + (M.tokens || 0) + '</span></div>';
  function tabs(list, cur){ return '<div class="tabs">' + list.map(([id, t]) => '<button class="tab' + (id === cur ? ' on' : '') + '" data-act="open" data-arg="' + id + '">' + t + '</button>').join('') + '</div>'; }

  // --- экранное состояние (не сейв): выбранный контакт, количества, оружие стенда, группа карты ---
  const S = { qty: {}, standW: null, group: 'sawmill' };

  // --- рация ---
  function radioReady(M){ return call('radioOpen', !!(M.built && M.built.radio), M); }
  function contacts(M){ return call('contactList', [], M) || []; }
  function radioScreen(M){
    let h = '<h2>Рация</h2>';
    if (!radioReady(M)){
      const need = BUILDS.radio ? call('buildNeed', BUILDS.radio.cost, M, 'radio') : null;
      return h + '<p class="sub">Сломана: молчит, антенна погнута.</p>' + (need ? '<div class="card2">' + ic('radio') + '<div><div class="t">Починить</div><div class="d">Подойди к рации во дворе — материалы перелетят со склада.</div>' + costHtml(M, need) + '</div></div>' : nometa('Ремонт рации')) + back();
    }
    const list = contacts(M);
    h += '<p class="sub">Кто на связи. Продать лишнее, купить чертежи, взять заказ.</p>' + wallet(M);
    if (!list.length) h += nometa('Список контактов');
    for (const c of list){
      const o = c.order || call('orderOf', null, M, c.id);
      h += '<div class="opt contact' + (c.open ? '' : ' locked') + '" data-act="' + (c.open ? 'open' : 'lockedContact') + '" data-arg="' + (c.open ? 'radio-' + c.id : c.id) + '">' + ic(c.id, c.open ? '' : 'sil') +
        '<div><div class="t">' + (c.open ? c.name : '???') + '</div><div class="d">' + (c.open ? (c.role || '') : (c.hint || c.why || contactHint(c.id))) + '</div>' +
        (c.open && c.wants ? '<div class="d">Берёт дороже: ' + Object.keys(c.wants).filter(r => c.wants[r] > 1).map(r => ic(r)).join('') + '</div>' : '') +
        (c.open && o && !o.done ? '<div class="d order-mini">Заказ: ' + ic(o.res) + o.n + ' → ' + ic('tokens') + (o.reward && o.reward.tokens || o.reward || '') + '</div>' : '') + '</div></div>';
    }
    return h + back();
  }
  function contactHint(id){ return id === 'doc' ? 'Частота неизвестна. Журнал частот — в пожарном посту на лесопилке (ключ в диспетчерской депо).' : 'Частота неизвестна.'; }
  function contactScreen(M, id){
    const c = contacts(M).find(q => q.id === id);
    if (!c || !c.open) return '<h2>Рация</h2>' + why(c ? (c.hint || contactHint(id)) : 'Такого контакта нет.') + back('open', 'radio', 'К рации');
    let h = '<div class="who">' + ic(c.id) + '<div><h2>' + c.name + '</h2><div class="sub">' + (c.role || '') + '</div></div></div>' + wallet(M);
    // заказ
    const o = c.order || call('orderOf', null, M, id);
    if (o){
      const rew = o.reward && typeof o.reward === 'object' ? costHtml(M, o.reward, true) : ic('tokens') + (o.reward || 0);
      const have = haveOf(M, o.res), ok = !o.done && have >= o.n;
      h += '<div class="sect">Заказ</div><div class="card2 order">' + ic(o.res) + '<div><div class="t">' + (o.done ? 'Выполнен — новый после вылазки' : 'Нужно ' + o.n + ' · ' + lower(RES[o.res] ? RES[o.res].name : nm(o.res))) + '</div><div class="d">Награда: ' + rew + ' · на складе ' + have + '</div>' +
        (o.done ? '' : ok ? btn('order', id, 'Отдать ' + o.n, 'green small') : why('Не хватает ' + (o.n - have) + ' — привези с вылазки')) + '</div></div>';
    }
    // продажа
    h += '<div class="sect">Продать</div>';
    for (const r of resIds()){
      const have = (M.store && M.store[r]) || 0, price = call('sellPrice', 0, M, id, r), k = 'q.' + id + '.' + r;
      let q = Math.min(have, S.qty[k] === undefined ? Math.min(have, BCFG.QTY_STEP) : S.qty[k]); S.qty[k] = q;
      const mul = c.wants && c.wants[r];
      h += '<div class="sell">' + ic(r) + '<div class="sn"><b>' + RES[r].name + '</b><span>' + have + ' на складе · ' + (price ? ic('tokens') + price + '/шт' : 'не берёт') + (mul > 1 ? ' <i class="hot">спрос</i>' : '') + '</span></div>' +
        (price && have ? '<div class="step"><button data-act="qty" data-arg="' + id + ':' + r + ':-' + BCFG.QTY_STEP + '">−' + BCFG.QTY_STEP + '</button><button data-act="qty" data-arg="' + id + ':' + r + ':-1">−</button><b>' + q + '</b><button data-act="qty" data-arg="' + id + ':' + r + ':1">+</button><button data-act="qty" data-arg="' + id + ':' + r + ':all">все</button></div>' +
          btn('sell', id + ':' + r, 'Продать ' + q + ' → ' + ic('tokens') + (price * q), 'teal small', !q) : '') + '</div>';
    }
    // чертежи
    const sells = c.sells || [];
    if (sells.length){
      h += '<div class="sect">Чертежи</div>';
      const bl = bps(M);
      for (const b of sells){
        const B = bl.find(q => q.id === b) || { id: b, name: nm(b), state: call('bpState', 'none', M, b) };
        const cost = B.price || B.cost, can = call('canBuyBlueprint', null, M, id, b);
        const owned = B.state && B.state !== 'none';
        const reason = owned ? '' : (can && can.reason) || (can === false || (can && can.ok === false) ? lackText(M, cost) || 'Пока нельзя' : lackText(M, cost));
        h += '<div class="card2">' + ic(B.icon || b) + '<div><div class="t">' + (B.name || nm(b)) + (owned ? ' ✓' : '') + '</div><div class="d">' + (B.desc || kindName(B.kind)) + '</div>' +
          (owned ? '<div class="d ok">' + (B.state === 'known' ? 'Изучен' : 'Куплен — изучи на верстаке') + '</div>' : costHtml(M, cost) + (reason ? why(reason) : btn('buyBp', id + ':' + b, 'Купить', 'green small'))) + '</div></div>';
      }
    }
    return h + back('open', 'radio', 'К рации');
  }
  function kindName(k){ return { weapon: 'Оружие', gear: 'Оснастка', build: 'Постройка во дворе', hero: 'Улучшение героя', recipe: 'Рецепт лаборатории' }[k] || ''; }

  // --- верстак ---
  const BENCH_TABS = [['bench-bp', 'Чертежи'], ['bench-make', 'Сборка'], ['bench-start', 'Старт'], ['hero', 'Герой']];
  function bps(M){ return call('bpList', [], M) || []; }
  function benchBp(M){
    let h = '<h2>Верстак</h2>' + tabs(BENCH_TABS, 'bench-bp') + '<p class="sub">Купленный чертёж изучают за ресурсы — тогда его можно строить или собирать.</p>' + storeRow(M);
    const list = bps(M); if (!list.length) return h + nometa('Список чертежей') + back();
    const order = { owned: 0, known: 1, none: 2 };
    for (const b of list.slice().sort((a, c) => (order[a.state] || 0) - (order[c.state] || 0))){
      const need = b.state === 'owned' ? call('researchNeed', b.cost, M, b.id) : null;
      let foot = '';
      if (b.state === 'known') foot = '<div class="d ok">Изучен · ' + afterKnown(b) + '</div>';
      else if (b.state === 'owned'){ const l = lackText(M, need); foot = costHtml(M, need) + (l ? why(l) : btn('research', b.id, 'Изучить', 'green small')); }
      else foot = why('Нет чертежа. ' + (b.src ? srcText(b.src) : 'Купить у контакта по рации.'));
      h += '<div class="card2' + (b.state === 'none' ? ' dim' : '') + '">' + ic(b.icon || b.id, b.state === 'none' ? 'sil' : '') + '<div><div class="t">' + b.name + '</div><div class="d">' + (b.desc || kindName(b.kind)) + '</div>' + foot + '</div></div>';
    }
    return h + back();
  }
  function srcText(src){
    if (typeof src !== 'string') return '';
    const c = (call('contactList', [], G.M) || []).find(q => q.id === src);
    return c ? 'Продаёт ' + (c.open ? c.name : 'пока неизвестный контакт') + ' по рации.' : 'Чертёж даст вывезенный образец: ' + src + '.';
  }
  function afterKnown(b){ return { weapon: 'собери во вкладке «Сборка»', gear: 'собери во вкладке «Сборка»', build: 'строй во дворе', hero: 'во вкладке «Герой»', recipe: 'в лаборатории' }[b.kind] || 'готово'; }
  function benchMake(M){
    let h = '<h2>Верстак</h2>' + tabs(BENCH_TABS, 'bench-make') + '<p class="sub">Сборка из вывезенной детали и ресурсов. Собранное — на выбор во вкладке «Старт».</p>' + storeRow(M) + partsRow(M);
    const list = bps(M).filter(b => b.kind === 'weapon' || b.kind === 'gear'); if (!list.length) return h + nometa('Сборка') + back();
    for (const b of list){
      const id = b.made || b.item || b.id.replace(/^bp_/, ''), made = call('isMade', false, M, id);
      const need = call('assembleNeed', null, M, id);
      let foot;
      if (made) foot = '<div class="d ok">Собрано ✓ · выбери на «Старте»</div>';
      else if (b.state !== 'known') foot = why(b.state === 'owned' ? 'Сначала изучи чертёж (вкладка «Чертежи»).' : 'Нет чертежа. ' + srcText(b.src));
      else { const l = lackText(M, need); foot = costHtml(M, need) + (l ? why(l + partWhere(M, need)) : btn('assemble', id, 'Собрать', 'green small')); }
      h += '<div class="card2' + (made ? ' done' : '') + '">' + ic(id, made || b.state === 'known' ? '' : 'sil') + '<div><div class="t">' + (b.name || nm(id)) + '</div><div class="d">' + (b.desc || kindName(b.kind)) + '</div>' + foot + '</div></div>';
    }
    return h + back();
  }
  function partsRow(M){
    const p = M.parts || {}, ids = Object.keys(p).filter(k => p[k] > 0);
    return '<div class="storerow parts">Детали: ' + (ids.length ? ids.map(k => '<span class="ci">' + ic(k) + (p[k] > 1 ? p[k] : '') + '</span>').join('') : '<i>нет — их вывозят с вылазок</i>') + '</div>';
  }
  function partWhere(M, need){   // где искать недостающую деталь — из mapInfo(…).need
    const miss = costList(need).filter(c => !isRes(c.id) && c.id !== 'tokens' && haveOf(M, c.id) < c.n).map(c => c.id); if (!miss.length) return '';
    for (const g of Object.keys(MAPS)){ const I = call('mapInfo', null, M, g); const w = I && (I.need || []).find(n => miss.includes(n.part)); if (w) return '. ' + nm(w.part) + ': ' + w.where; }
    return '';
  }
  function benchStart(M){
    let h = '<h2>Верстак</h2>' + tabs(BENCH_TABS, 'bench-start') + '<p class="sub">С чем выйти за ворота.</p>';
    if (!has('loadoutOptions') && !has('setLoadout')) return h + oldKits(M) + back();
    const o = call('loadoutOptions', {}, M) || {}, L = M.loadout || {};
    const pick = (arr, cur, act, empty) => (arr || []).map(x => { const id = typeof x === 'string' ? x : x.id, open = typeof x === 'string' ? true : x.open !== false && x.made !== false; const sel = cur === id;
      return '<div class="opt' + (sel ? ' sel' : '') + (open ? '' : ' locked') + '" data-act="' + (open ? act : 'why') + '" data-arg="' + esc(open ? id : (x.why || x.reason || 'Сначала изучи и собери на верстаке')) + '">' + ic(id, open ? '' : 'sil') + '<div><div class="t">' + (x.name || nm(id)) + (sel ? ' ✓' : '') + '</div><div class="d">' + (open ? (x.desc || '') : (x.why || x.reason || 'Изучи чертёж и собери')) + '</div></div></div>'; }).join('') || '<p class="sub">' + empty + '</p>';
    // всё оружие и оснастка: доступное — выбрать, остальное — с причиной (нет чертежа / изучи / собери из детали)
    const descOf = id => { const t = tbl('WEAPONS'), q = tbl('GEAR'); return (t && t[id] && t[id].desc) || (q && q[id] && q[id].desc) || (ITEMS[id] && ITEMS[id].desc) || ''; };
    const all = (tblIds, avail) => { const ids = tblIds.length ? tblIds : (avail || []).map(x => x.id || x); return ids.map(id => (avail || []).some(x => (x.id || x) === id) ? { id, name: nm(id), desc: descOf(id) } : { id, name: nm(id), open: false, why: lockWhy(M, id) }); };
    h += '<div class="sect">Оружие в руке</div>' + pick(all(Object.keys(tbl('WEAPONS') || {}), o.weapons || o.weapon), L.weapon || 'bat', 'loadW', 'Только бита');
    h += '<div class="sect">Оснастка (одна вещь рюкзака)</div>' + '<div class="opt' + (!L.gear ? ' sel' : '') + '" data-act="loadG" data-arg="none">' + ic('rack') + '<div><div class="t">Без оснастки' + (!L.gear ? ' ✓' : '') + '</div><div class="d">Весь рюкзак под добычу</div></div></div>' + pick(all(Object.keys(tbl('GEAR') || {}), o.gear), L.gear, 'loadG', 'Собери диск или катушку на верстаке');
    const cons = o.cons || Object.keys(M.cons || {}).map(id => ({ id, n: M.cons[id] }));
    h += '<div class="sect">Расходники</div>' + (cons.length ? '<div class="kits">' + cons.map(c => { const id = c.id || c, on = (L.cons || []).includes(id), n = c.n !== undefined ? c.n : (M.cons || {})[id] || 0;
      return '<span class="kit' + (on ? ' sel' : '') + (n ? '' : ' locked') + '" data-act="' + (n ? 'loadC' : 'why') + '" data-arg="' + esc(n ? id : 'Свари в лаборатории') + '">' + ic(id) + (c.name || nm(id)) + ' ×' + n + '</span>'; }).join('') + '</div>' : '<p class="sub">Нет — их варят в лаборатории.</p>');
    return h + back();
  }
  function lockWhy(M, id){
    const st = call('bpState', 'none', M, id), b = bps(M).find(q => q.id === id) || {};
    if (st === 'none') return 'Нет чертежа. ' + srcText(b.src);
    if (st === 'owned') return 'Чертёж есть — изучи на верстаке («Чертежи»)';
    const l = lackText(M, call('assembleNeed', null, M, id)); return 'Собери на верстаке («Сборка»)' + (l ? '. ' + l + partWhere(M, call('assembleNeed', null, M, id)) : '');
  }
  function oldKits(M){   // старое ядро v0.2: комплекты
    if (typeof KITS === 'undefined') return nometa('Выбор старта');
    return Object.keys(KITS).map(k => '<div class="opt' + (M.kit === k ? ' sel' : '') + (M.kits && M.kits[k] ? '' : ' locked') + '" data-act="' + (M.kits && M.kits[k] ? 'kit' : 'noop') + '" data-arg="' + k + '">' + ic(KITS[k].items[0] || 'bat') + '<div><div class="t">' + KITS[k].name + (M.kit === k ? ' ✓' : '') + '</div></div></div>').join('');
  }
  function heroScreen(M){
    let h = '<h2>Верстак</h2>' + tabs(BENCH_TABS, 'hero') + '<p class="sub">Рюкзак и защита героя — навсегда.</p>' + storeRow(M);
    const list = call('heroUpList', [], M) || []; if (!list.length) return h + nometa('Улучшения героя') + back();
    for (const u of list){
      const own = u.owned || u.have || (u.max && u.lvl >= u.max) || u.state === 'done';
      const open = u.open !== false && (u.state ? u.state !== 'none' : true);
      const l = lackText(M, u.cost);
      h += '<div class="card2' + (own ? ' done' : '') + '">' + ic(u.icon || u.id, open || own ? '' : 'sil') + '<div><div class="t">' + u.name + (u.max > 1 ? ' · ' + (u.lvl || 0) + '/' + u.max : '') + (own ? ' ✓' : '') + '</div><div class="d">' + (u.desc || '') + '</div>' +
        (own ? '' : !open ? why(u.why || u.reason || 'Нужен чертёж — купить по рации, изучить на верстаке') : costHtml(M, u.cost) + (u.reason ? why(u.reason) : l ? why(l) : btn('heroUp', u.id, 'Улучшить', 'green small'))) + '</div></div>';
    }
    return h + back();
  }

  // --- оружейный стенд ---
  function standScreen(M){
    let h = '<h2>Оружейный стенд</h2><p class="sub">Постоянные модификации: по одной в каждом слоте.</p>' + storeRow(M);
    if (!(M.built && M.built.stand)) return h + why('Стенд не построен: чертёж у Марты по рации → изучить на верстаке → стройка на заднем дворе.') + back();
    const ws = Object.keys(tbl('WEAPONS') || { bat: 1 }).filter(w => w === 'bat' || call('isMade', false, M, w));
    if (!S.standW || !ws.includes(S.standW)) S.standW = (M.loadout && ws.includes(M.loadout.weapon)) ? M.loadout.weapon : ws[0];
    h += '<div class="tabs">' + ws.map(w => '<button class="tab' + (w === S.standW ? ' on' : '') + '" data-act="standW" data-arg="' + w + '">' + ic(w) + nm(w) + '</button>').join('') + '</div>';
    const list = call('wmodList', [], M, S.standW) || []; if (!list.length) return h + nometa('Модификации') + back();
    const slots = []; for (const m of list) if (!slots.includes(m.slot)) slots.push(m.slot);
    for (const sl of slots){
      h += '<div class="sect">' + slotName(sl) + '</div>';
      for (const m of list.filter(q => q.slot === sl)){
        const l = m.open ? '' : lackText(M, m.cost);
        h += '<div class="card2' + (m.on ? ' done' : '') + '">' + ic('slot_' + sl) + '<div><div class="t">' + m.name + (m.on ? ' · стоит' : '') + '</div><div class="d">' + (m.desc || '') + '</div>' +
          (m.on ? btn('wmodSet', S.standW + ':' + sl + ':', 'Снять', 'ghost small') : m.open ? btn('wmodSet', S.standW + ':' + sl + ':' + m.id, 'Поставить', 'teal small') : costHtml(M, m.cost) + (m.reason ? why(m.reason) : l ? why(l) : btn('wmodBuy', m.id, 'Сделать', 'green small'))) + '</div></div>';
      }
    }
    return h + back();
  }
  function slotName(sl){ const W = tbl('WSLOTS'); return (W && W[sl] && W[sl].name) || { grip: 'Рукоять', head: 'Ударная часть', haft: 'Топорище', blade: 'Обух и лезвие', mag: 'Магазин', barrel: 'Ствол', edge: 'Лезвие', handle: 'Рукоять' }[sl] || ('Слот ' + sl); }

  // --- лаборатория ---
  function labScreen(M){
    let h = '<h2>Лаборатория</h2><p class="sub">Расходники в рейд. Берёшь на «Старте» верстака.</p>' + storeRow(M);
    if (!(M.built && M.built.lab)) return h + why('Лаборатории нет: чертёж — у Дока (второй контакт по рации), стройка — на заднем дворе.') + back();
    const list = call('labRecipes', [], M) || []; if (!list.length) return h + nometa('Рецепты') + back();
    for (const r of list){
      const open = r.open !== false && r.state !== 'none', n = r.n !== undefined ? r.n : (M.cons || {})[r.id] || 0, l = lackText(M, r.cost);
      h += '<div class="card2">' + ic(r.id, open ? '' : 'sil') + '<div><div class="t">' + (r.name || nm(r.id)) + ' <span class="stock">в запасе ' + n + (r.max ? '/' + r.max : '') + '</span></div><div class="d">' + (r.desc || '') + '</div>' +
        (!open ? why(r.why || r.reason || 'Рецепт не изучен — купить у Дока') : costHtml(M, r.cost) + (r.reason ? why(r.reason) : l ? why(l) : btn('craft', r.id, 'Сварить', 'green small'))) + '</div></div>';
    }
    return h + back();
  }

  // --- карта у ворот ---
  function mapScreen(M, group){
    if (group && MAPS[group]) S.group = group;
    const g = S.group = MAPS[S.group] ? S.group : Object.keys(MAPS)[0];
    let h = '<h2>Ворота</h2>' + tabs(Object.keys(MAPS).map(k => ['map-' + k, MAPS[k].name]), 'map-' + g);
    const I = call('mapInfo', null, M, g);
    if (!I || !Array.isArray(I.zones)){   // старое ядро: одна карта без зон
      return h + '<div class="mapcard"><div class="h">' + ic(MAPS[g].res || 'wood') + MAPS[g].name + '</div><div class="need">Зоны и высадки появятся с ядром мира v0.3.</div>' + btn('go', g, 'Ехать', 'green') + '</div>' + back('close', null, 'Остаться во дворе');
    }
    // цепочка зон
    h += '<div class="zones">' + I.zones.map((z, i) => '<div class="zone' + ((M.world && M.world.seen && M.world.seen[g + ':' + i]) ? ' seen' : '') + '"><div class="zn"><b>' + (i + 1) + '</b> ' + z.name + '</div><div class="zr">' + (z.res || []).map(r => ic(r)).join('') +
      (z.parts || []).map(p => '<span class="zp' + ((I.need || []).some(n => n.part === p) ? ' want' : '') + '">' + ic(p) + '</span>').join('') + '</div></div>' + (i < I.zones.length - 1 ? '<div class="zarrow">▼</div>' : '')).join('') + '</div>';
    // что нужно базе и куда идти
    const need = (I.need || []);
    if (need.length) h += '<div class="sect">Нужно базе</div>' + need.map(n => '<div class="needrow">' + ic(n.part) + '<div><b>' + nm(n.part) + '</b><div class="d">' + n.where + '</div></div></div>').join('');
    const goalsL = (call('goals', [], M) || []).filter(q => !q.group || q.group === g).slice(0, 2);
    if (goalsL.length) h += goalsL.map(q => '<div class="goalrow">→ ' + q.text + (q.where ? ' · <i>' + q.where + '</i>' : '') + '</div>').join('');
    // связь групп: на лесопилке — дверь пожарного поста, в депо — ключница в диспетчерской
    if (I.door){
      const ds = I.door.state, onSaw = g === 'sawmill', key = !!(M.world && M.world.keys && M.world.keys.firepost);
      const tx = onSaw ? { unseen: 'У входа в цех — пожарный пост. Что за решёткой?', locked: 'Пожарный пост заперт: за решёткой топор и рация. Ключ — в диспетчерской депо.', haskey: 'Ключ дома! Постой 1,5 с у двери поста — откроется.', open: 'Пожарный пост открыт навсегда.' }[ds]
        : (key ? 'Ключ от поста уже дома.' : 'Диспетчерская в ремзоне: ключница, ключ от пожарного поста лесопилки.');
      h += '<div class="door ' + (onSaw ? ds : key ? 'open' : 'locked') + '">' + ic('key_firepost', (onSaw ? ds === 'open' || ds === 'haskey' : key) ? '' : 'sil') + '<span>' + tx + '</span></div>';
    }
    // высадка
    const drops = I.drops || [{ index: 0, name: 'У ворот', open: true }], cur = I.drop || 0;
    h += '<div class="sect">Высадка</div><div class="drops">' + drops.map(d => '<button class="drop' + (d.index === cur ? ' on' : '') + (d.open ? '' : ' locked') + '" data-act="' + (d.open ? 'setDrop' : 'why') + '" data-arg="' + esc(d.open ? g + ':' + d.index : (d.why || 'Откроется победой над мини-боссом этой группы')) + '">' + (d.open ? '' : '🔒 ') + d.name + '</button>').join('') + '</div>';
    h += btn('go', g, 'Ехать: ' + MAPS[g].name, 'green');
    return h + back('close', null, 'Остаться во дворе');
  }

  // --- итог рейда (сводка finishRaid v0.3; поддерживает и старую v0.2) ---
  function resultScreen(sum){
    const won = sum.outcome === 'won', M = G.M;
    const grp = sum.group || sum.mapId, gname = MAPS[grp] ? MAPS[grp].name : '';
    let h = '<h2>' + (won ? 'Вывезли!' : 'Не дошёл') + '</h2><p class="sub">' + gname + (sum.depth ? ' · глубина ' + sum.depth : '') + ' · ' + Math.floor((sum.t || 0) / 60) + ':' + String(Math.floor((sum.t || 0) % 60)).padStart(2, '0') + ' · зомби: ' + (sum.kills || 0) + '</p>';
    const g = sum.gained || {}, l = sum.lost || {};
    const gl = Object.keys(g).filter(r => g[r] > 0), ll = Object.keys(l).filter(r => l[r] > 0);
    if (gl.length) h += '<div class="sect">Вывезено</div><div class="resgrid">' + gl.map(r => '<span>' + ic(r) + '+' + g[r] + '</span>').join('') + '</div>';
    if (ll.length) h += '<div class="sect">Потеряно</div><div class="resgrid lostrow">' + ll.map(r => '<span>' + ic(r) + '−' + l[r] + '</span>').join('') + '</div>';
    if (!gl.length && !ll.length) h += '<p class="sub">' + (won ? 'Кузов пустой' : 'Ничего не нёс') + '</p>';
    const parts = sum.parts || (sum.uniq ? [sum.uniq] : []);
    for (const p of parts) h += '<div class="info rare">' + ic(p) + '<div><div class="t">' + nm(p) + '</div><div class="d">Деталь дома — на верстаке. ' + (call('assembleNeed', null, M, p) ? 'Из неё собирают оружие или оснастку.' : 'Образец и компонент сборки.') + '</div></div></div>';
    for (const p of sum.lostParts || (sum.lostUniq ? [sum.lostUniq] : [])) h += '<div class="info" style="opacity:.75">' + ic(p) + '<div><div class="t lost">' + nm(p) + '</div><div class="d">Пропала вместе с грузом.</div></div></div>';
    if (sum.key) h += '<div class="info rare">' + ic('key_firepost') + '<div><div class="t">Ключ от пожарного поста</div><div class="d">Дома. Дверь поста на лесопилке теперь откроется.</div></div></div>';
    if (sum.lostKey) h += '<div class="info" style="opacity:.75">' + ic('key_firepost') + '<div><div class="t lost">Ключ не доехал</div><div class="d">Он снова висит в диспетчерской депо.</div></div></div>';
    if (sum.newDrop !== null && sum.newDrop !== undefined) h += '<div class="info rare">' + ic('drop') + '<div><div class="t">Новая высадка!</div><div class="d">Следующий рейд можно начать с глубины — выбери у ворот.</div></div></div>';
    for (const d of sum.doorOpened || []) h += '<div class="info">' + ic('key_firepost') + '<div><div class="t">Дверь открыта навсегда</div><div class="d">' + (d === 'firepost' ? 'Пожарный пост лесопилки.' : d) + '</div></div></div>';
    if (sum.contact) h += '<div class="info rare">' + ic(sum.contact) + '<div><div class="t">Новая частота</div><div class="d">Дома выйдем на связь: ' + nm(sum.contact) + '.</div></div></div>';
    for (const b of sum.blueprints || []) h += '<div class="info">' + ic(b) + '<div><div class="t">Чертёж: ' + nm(b) + '</div><div class="d">Изучи на верстаке.</div></div></div>';
    if (!won) h += '<p class="sub" style="margin-top:8px">Постройки, склад и открытое в мире — целы.</p>';
    const notes = (sum.notes || []).slice(0, 2), next = (call('goals', [], M) || [])[0];
    for (const n of notes) h += '<p class="sub note">' + n + '</p>';
    if (next) h += '<div class="goalrow big">Что дальше: ' + next.text + (next.where ? ' · <i>' + next.where + '</i>' : '') + '</div>';
    else if (sum.buildHint) h += '<p class="sub">' + sum.buildHint + '</p>';
    return h + btn('home', null, 'Домой', won ? 'green' : 'teal');
  }

  // --- маршрутизация экранов ---
  const SCREENS = { radio: 1, 'bench-bp': 1, 'bench-make': 1, 'bench-start': 1, hero: 1, stand: 1, lab: 1 };
  function isScreen(name){ return !!SCREENS[name] || /^radio-/.test(name) || /^map-/.test(name); }
  function render(name, M){
    if (name === 'radio') return radioScreen(M);
    if (name.startsWith('radio-')) return contactScreen(M, name.slice(6));
    if (name === 'bench-bp') return benchBp(M);
    if (name === 'bench-make') return benchMake(M);
    if (name === 'bench-start') return benchStart(M);
    if (name === 'hero') return heroScreen(M);
    if (name === 'stand') return standScreen(M);
    if (name === 'lab') return labScreen(M);
    if (name.startsWith('map-')) return mapScreen(M, name.slice(4));
    return '';
  }

  // --- действия экранов базы. → { ok, msg, log: [имя, инфо] } или null (не наше действие) ---
  const ok = (r) => !(r === false || r === null || r === undefined || r === 0 || (r && typeof r === 'object' && r.ok === false));
  const reasonOf = (r, d) => (r && typeof r === 'object' && (r.reason || r.why || r.msg)) || d;
  function act(a, arg, M){
    const s = arg === undefined ? '' : String(arg), p = s.split(':');
    switch (a){
      case 'qty': {
        const [cid, r, d] = p, k = 'q.' + cid + '.' + r, have = (M.store && M.store[r]) || 0;
        S.qty[k] = d === 'all' ? have : Math.max(0, Math.min(have, (S.qty[k] || 0) + (+d || 0)));
        return { ok: true, quiet: true };
      }
      case 'sell': {
        const [cid, r] = p, k = 'q.' + cid + '.' + r, q = S.qty[k] || 0;
        if (!has('sell')) return { ok: false, msg: 'Торговля — с ядром меты v0.3' };
        const got = call('sell', 0, M, cid, r, q);
        if (!ok(got)) return { ok: false, msg: reasonOf(got, 'Не продаётся') };
        S.qty[k] = Math.min(S.qty[k], (M.store && M.store[r]) || 0);
        const tok = typeof got === 'number' ? got : (got.tokens || got.got || 0);
        return { ok: true, msg: '−' + q + ' ' + UI.icon(r) + ' → +' + tok + ' ' + UI.icon('token'), log: ['sell', cid + ' ' + r + ' n=' + q + ' tokens=' + tok], sfx: 'coins' };
      }
      case 'buyBp': {
        const [cid, b] = p; if (!has('buyBlueprint')) return { ok: false, msg: 'Покупка — с ядром меты v0.3' };
        const r = call('buyBlueprint', false, M, cid, b);
        return ok(r) ? { ok: true, msg: 'Чертёж «' + nm(b) + '» — изучи на верстаке', log: ['buy', cid + ' ' + b], sfx: 'paper' } : { ok: false, msg: reasonOf(r, 'Не хватает жетонов') };
      }
      case 'order': {
        const r = call('deliverOrder', null, M, s);
        return ok(r) ? { ok: true, msg: 'Заказ сдан!', log: ['order', s + ' ' + JSON.stringify(r && r.reward || r)], sfx: 'coins' } : { ok: false, msg: reasonOf(r, 'Не хватает на складе') };
      }
      case 'research': {
        const r = call('research', false, M, s);
        return ok(r) ? { ok: true, msg: '«' + nm(s) + '» изучен', log: ['research', s], sfx: 'paper' } : { ok: false, msg: reasonOf(r, lackText(M, call('researchNeed', null, M, s)) || 'Пока нельзя') };
      }
      case 'assemble': {
        const r = call('assemble', false, M, s);
        return ok(r) ? { ok: true, msg: nm(s) + ' собран — выбери на «Старте»', log: ['assemble', s], sfx: 'build' } : { ok: false, msg: reasonOf(r, lackText(M, call('assembleNeed', null, M, s)) || 'Пока нельзя') };
      }
      case 'loadW': case 'loadG': case 'loadC': {
        if (!has('setLoadout')) return { ok: false, msg: 'Выбор старта — с ядром меты v0.3' };
        const L = M.loadout || {};
        const o = a === 'loadW' ? { weapon: s } : a === 'loadG' ? { gear: s === 'none' ? null : s } : { cons: (L.cons || []).includes(s) ? (L.cons || []).filter(x => x !== s) : (L.cons || []).concat([s]) };
        const r = call('setLoadout', false, M, o);
        return ok(r) ? { ok: true, log: ['loadout', JSON.stringify(o)] } : { ok: false, msg: reasonOf(r, 'Пока нельзя') };
      }
      case 'heroUp': {
        const r = call('buyHeroUp', false, M, s);
        return ok(r) ? { ok: true, msg: nm(s) + ' — готово', log: ['heroUp', s], sfx: 'build' } : { ok: false, msg: reasonOf(r, 'Пока нельзя') };
      }
      case 'standW': S.standW = s; return { ok: true, quiet: true };
      case 'wmodBuy': {
        const r = call('buyWmod', false, M, s);
        return ok(r) ? { ok: true, msg: nm(s) + ' — сделано, ставь в слот', log: ['wmod', 'buy ' + s], sfx: 'build' } : { ok: false, msg: reasonOf(r, 'Пока нельзя') };
      }
      case 'wmodSet': {
        const [w, sl, id] = p, r = call('setWmod', false, M, w, sl, id || null);
        return ok(r) ? { ok: true, log: ['wmod', 'set ' + w + ' ' + sl + '=' + (id || '-')], sfx: 'latch' } : { ok: false, msg: reasonOf(r, 'Пока нельзя') };
      }
      case 'craft': {
        const r = call('craftCons', false, M, s);
        return ok(r) ? { ok: true, msg: nm(s) + ' +1', log: ['craft', s], sfx: 'brew' } : { ok: false, msg: reasonOf(r, 'Не хватает') };
      }
      case 'setDrop': {
        const [g, i] = p; S.group = g;
        const r = has('setDrop') ? call('setDrop', false, M, g, +i) : (M.world = M.world || {}, (M.world.drop = M.world.drop || {})[g] = +i, true);
        return ok(r) ? { ok: true, log: ['drop', g + ' ' + i] } : { ok: false, msg: reasonOf(r, 'Эта высадка закрыта') };
      }
      case 'lockedContact': { const c = contacts(M).find(q => q.id === s); return { ok: false, msg: c ? (c.hint || c.why || contactHint(s)) : contactHint(s) }; }
      case 'why': return { ok: false, msg: s };
    }
    return null;
  }

  // --- первый контакт по рации: пузырь с печатью реплики + треск (свой WebAudio: в audio.js рецепта нет) ---
  let ac = null, bubble = null, typeT = 0, sayN = 0;
  function audio(){
    if (typeof G !== 'undefined' && G.settings && G.settings.muted) return null;
    if (!ac){ try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }
  function crackle(dur, vol){
    const a = audio(); if (!a) return;
    const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0); let sd = 0x2468ace;
    for (let i = 0; i < n; i++){ sd = (sd * 1664525 + 1013904223) >>> 0; const r = sd / 4294967296; d[i] = (r * 2 - 1) * (r > 0.985 ? 1 : 0.25) * (0.6 + 0.4 * Math.sin(i / a.sampleRate * 37)); }
    const src = a.createBufferSource(); src.buffer = buf;
    const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.7;
    const g = a.createGain(), t = a.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.25, t + 0.03); g.gain.setValueAtTime(vol || 0.25, t + dur - 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(a.destination); src.start(t); src.stop(t + dur + 0.02);
  }
  function blip(f, at, dur, vol){   // «голос» в рации — короткие слоги через узкий фильтр
    const a = audio(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain(), bp = a.createBiquadFilter(), t = a.currentTime + at;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.85, t + dur);
    bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 2.5;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.05, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(bp); bp.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function sfx(name){
    if (name === 'coins'){ for (let i = 0; i < 4; i++) blip(2200 + i * 180, i * 0.06, 0.07, 0.04); }
    else if (name === 'paper'){ crackle(0.18, 0.12); }
    else if (name === 'brew'){ for (let i = 0; i < 5; i++) blip(500 + i * 90, i * 0.08, 0.09, 0.05); }
    else if (name === 'radioOn'){ crackle(0.9, 0.22); blip(1000, 0.85, 0.12, 0.06); }
  }
  // реплика рации во дворе: пузырь сверху, печать по буквам, треск в начале и в конце
  function radioSay(who, text, ms){
    if (!bubble){ bubble = document.createElement('div'); bubble.className = 'radiobub'; document.getElementById('frame').appendChild(bubble); }
    const name = nm(who);
    bubble.innerHTML = '<div class="rb-ic">' + UI.icon(who) + '</div><div class="rb-t"><b>' + name + '</b><span></span></div>';
    bubble.style.display = 'flex'; bubble.classList.remove('go'); void bubble.offsetWidth; bubble.classList.add('go');
    const sp = bubble.querySelector('span'); let i = 0; clearInterval(typeT);
    const rm = typeof G !== 'undefined' && G.settings && G.settings.reducedMotion;
    crackle(0.7, 0.2);
    if (rm){ sp.textContent = text; } else typeT = setInterval(() => { i += 2; sp.textContent = text.slice(0, i); if (i % 6 === 0) blip(180 + (i * 37 % 90), 0, 0.08, 0.035); if (i >= text.length){ clearInterval(typeT); } }, BCFG.RADIO_TYPE_MS * 2);
    const total = (rm ? 0 : text.length * BCFG.RADIO_TYPE_MS) + (ms || BCFG.RADIO_HOLD_MS);
    setTimeout(() => { crackle(0.25, 0.15); }, total - 300);
    const mine = ++sayN; setTimeout(() => { if (bubble && sayN === mine) bubble.style.display = 'none'; }, total);
    return total / 1000;
  }
  function radioHide(){ clearInterval(typeT); if (bubble) bubble.style.display = 'none'; }
  const firstLine = id => { const R = tbl('RADIO'); const x = R && (R['first_' + id] || R[id + '_first']); return (x && (x.text || x)) || BCFG.FIRST_CALL[id] || '…'; };

  return { has, call, tbl, render, isScreen, act, radioSay, radioHide, firstLine, sfx, crackle, contacts, radioReady, resultScreen, costHtml, lackText, S, nm };
})();
