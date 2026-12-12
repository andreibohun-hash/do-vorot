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

  // --- цена: { wood: 3, tokens: 5, disc: 1 } → чипы «есть/нужно» и нехватка ---
  function haveOf(M, k){ if (k === 'tokens') return M.tokens || 0; if (isRes(k)) return (M.store && M.store[k]) || 0; return (M.parts && M.parts[k]) || 0; }
  function costList(cost){
    if (!cost) return [];
    if (Array.isArray(cost)) return cost.map(c => typeof c === 'string' ? { id: c, n: 1 } : { id: c.id, n: c.n || 1 });
    if (typeof cost === 'number') return [{ id: 'tokens', n: cost }];
    return Object.keys(cost).filter(k => cost[k] > 0).map(k => ({ id: k, n: cost[k] }));
  }
  // чип цены: хватает — зелёные числа «есть/нужно», нет — красные со значком «!»; plain — награда «+N»
  function costHtml(M, cost, plain){
    const l = costList(cost); if (!l.length) return '<span class="cost free">даром</span>';
    return '<span class="cost">' + l.map(c => {
      const h = haveOf(M, c.id), ok = h >= c.n;
      return '<span class="ci' + (plain ? ' plain' : ok ? '' : ' short') + (c.id === 'tokens' ? ' tok' : '') + '">' + ic(c.id) + (plain ? '+' + c.n : Math.min(h, 999) + '<small>/' + c.n + '</small>') + '</span>';
    }).join('') + '</span>';
  }
  function progOf(M, cost){ let a = 0, b = 0; for (const c of costList(cost)){ a += Math.min(haveOf(M, c.id), c.n); b += c.n; } return b ? a / b : 1; }
  const pbar = (k, cls) => '<div class="pbar' + (cls ? ' ' + cls : '') + '"><i style="width:' + Math.round(Math.max(0, Math.min(1, k)) * 100) + '%"></i></div>';
  function lack(M, cost){
    return costList(cost).filter(c => haveOf(M, c.id) < c.n).map(c => {
      const k = c.n - haveOf(M, c.id);
      if (c.id === 'tokens') return k + ' жет.';
      if (isRes(c.id)) return k + ' ' + lower(RES[c.id].acc || RES[c.id].name);
      return lower(nm(c.id));
    });
  }
  const lackText = (M, cost) => { const l = lack(M, cost); return l.length ? 'Не хватает: ' + l.join(', ') : ''; };
  const btn = (act, arg, text, cls, dis) => '<button class="btn ' + (cls || '') + '" data-act="' + act + '"' + (arg !== undefined && arg !== null ? ' data-arg="' + esc(arg) + '"' : '') + (dis ? ' disabled' : '') + '>' + text + '</button>';
  // кнопка, которую сейчас нажать нельзя: выглядит выключенной, тап — причина тостом
  const offBtn = (label, reason) => '<button class="btn small steel off" data-act="why" data-arg="' + esc(reason) + '">' + label + '</button>';
  // чип-подсказка: короткая причина, тап — подробности тостом (или переход, если act задан)
  const hintChip = (short, long, iconId, act, arg, cls) => '<span class="why' + (cls ? ' ' + cls : '') + '" data-act="' + (act || 'why') + '" data-arg="' + esc(arg !== undefined ? arg : (long || short)) + '">' + (iconId ? ic(iconId) : '') + '<span>' + short + '</span></span>';
  const stamp = (t, cls) => '<span class="stamp ' + (cls || 'ok') + '">' + t + '</span>';
  const nometa = what => '<p class="sub nometa">' + what + ' появится, когда ядро меты v0.3 будет подключено.</p>';
  const back = (act, arg, text) => '<button class="btn steel back" data-act="' + (act || 'close') + '"' + (arg ? ' data-arg="' + arg + '"' : '') + '>' + (text || 'Во двор') + '</button>';
  // карточка предмета: арт в рамке редкости + название + строка + чипы цены и полоса + действие
  function icard(o){
    const fl = S.flash && S.flash === o.key;
    return '<div class="icard' + (o.cls ? ' ' + o.cls : '') + (fl ? ' flash' : '') + '">' + UI.art(o.icon, { kind: o.kind, lock: o.lock, ok: o.ok, badge: o.badge, r: o.r }) +
      '<div class="hd"><div class="nm">' + o.name + '</div>' + (o.line ? '<div class="ln">' + o.line + '</div>' : '') + '</div>' +
      (o.foot || o.act ? '<div class="ft">' + (o.foot || '') + '</div><div class="act">' + (o.act || '') + '</div>' : '') + '</div>';
  }
  const costFoot = (M, cost) => costHtml(M, cost) + pbar(progOf(M, cost), progOf(M, cost) >= 1 ? '' : 'or');
  // действие с ценой: хватает — кнопка, нет — выключенная кнопка с причиной
  const payBtn = (M, cost, act, arg, label, cls, reason) => { const l = reason || lackText(M, cost); return l ? offBtn(label, l) : btn(act, arg, label, 'small ' + (cls || '')); };
  function tabs(list, cur){ return '<div class="tabs">' + list.map(([id, t, ico, n]) => '<button class="tab' + (id === cur ? ' on' : '') + '" data-act="open" data-arg="' + id + '">' + (ico ? ic(ico) : '') + '<span>' + t + '</span>' + (n ? '<span class="badge">' + n + '</span>' : '') + '</button>').join('') + '</div>'; }
  const sheet = o => UI.sheet(o);

  // --- экранное состояние (не сейв): количества продажи, выбранный ресурс, оружие стенда, группа карты, вспышка ---
  const S = { qty: {}, sellSel: {}, standW: null, group: 'sawmill', flash: null };

  // --- рация ---
  function radioReady(M){ return call('radioOpen', !!(M.built && M.built.radio), M); }
  function contacts(M){ return call('contactList', [], M) || []; }
  function radioScreen(M){
    if (!radioReady(M)){
      const need = BUILDS.radio ? call('buildNeed', BUILDS.radio.cost, M, 'radio') : null;
      return sheet({ title: 'Рация', icon: ic('radio'), body: need ? icard({ icon: 'radio', kind: 'build', name: 'Рация сломана', line: 'Антенна погнута, эфир молчит. Почини — выйдем на связь.', foot: costFoot(M, need) }) +
        '<div style="margin-top:10px">' + hintChip('Подойди к рации во дворе — материалы перелетят сами', '', 'radio') + '</div>' : nometa('Ремонт рации'), foot: back() });
    }
    const list = contacts(M);
    let h = list.length ? '' : nometa('Список контактов');
    for (const c of list){
      const o = c.order || call('orderOf', null, M, c.id);
      const hot = c.open && c.wants ? Object.keys(c.wants).filter(r => c.wants[r] > 1) : [];
      h += '<div class="ccard' + (c.open ? '' : ' locked') + '" data-act="' + (c.open ? 'open' : 'lockedContact') + '" data-arg="' + (c.open ? 'radio-' + c.id : c.id) + '">' +
        '<span class="pt">' + ic(c.id) + '</span><div class="cb"><div class="nm">' + (c.open ? c.name : '???') + '</div><div class="ln">' + (c.open ? (c.role || '') : 'Частота неизвестна') + '</div>' +
        (c.open ? '<div class="cw">' + (hot.length ? '<span class="tag">дороже ' + hot.map(r => ic(r)).join('') + '</span>' : '') + (o && !o.done ? '<span class="tag or">заказ ' + ic(o.res) + o.n + '</span>' : '') + '</div>' : '<div class="cw"><span class="tag">' + (c.hint || c.why || contactHint(c.id)) + '</span></div>') +
        '</div>' + (c.open ? '<span class="go">›</span>' : '') + '</div>';
    }
    return sheet({ title: 'Рация', icon: ic('radio'), body: h, foot: back() });
  }
  function contactHint(id){ return id === 'doc' ? 'Журнал частот — в пожарном посту лесопилки' : 'Частота неизвестна'; }
  function contactScreen(M, id){
    const c = contacts(M).find(q => q.id === id);
    if (!c || !c.open) return sheet({ title: 'Рация', icon: ic('radio'), body: hintChip(c ? (c.hint || contactHint(id)) : 'Такого контакта нет.', '', 'radio'), foot: back('open', 'radio', 'К рации') });
    let h = '<div class="who">' + UI.art(c.id, { size: 'lg', r: 'teal' }) + '<div><div class="h-m">' + c.name + '</div><div class="ln">' + (c.role || '') + '</div>' +
      (c.wants ? '<div class="cw"><span class="tag">берёт дороже ' + Object.keys(c.wants).filter(r => c.wants[r] > 1).map(r => ic(r)).join('') + '</span></div>' : '') + '</div></div>';
    // заказ
    const o = c.order || call('orderOf', null, M, id);
    if (o){
      const rew = o.reward && typeof o.reward === 'object' ? o.reward : { tokens: o.reward || 0 };
      const have = haveOf(M, o.res), ok = !o.done && have >= o.n, need = {}; need[o.res] = o.n;
      h += '<div class="sect">Заказ</div>' + icard({ key: 'order:' + id, icon: o.res, r: 'gold', cls: o.done ? 'done' : 'order', name: o.done ? 'Заказ выполнен' : 'Нужно ' + o.n + ' · ' + lower(RES[o.res] ? RES[o.res].name : nm(o.res)), line: o.done ? 'Новый — после вылазки' : '',
        foot: o.done ? '' : costHtml(M, need) + costHtml(M, rew, true), act: o.done ? stamp('Сдан') : ok ? btn('order', id, 'Отдать', 'small green') : offBtn('Отдать', 'Не хватает ' + (o.n - have) + ' — привези с вылазки') });
    }
    // продажа: товары плитками, выбранный — степпер и кнопка
    h += '<div class="sect">Продать</div>';
    const sellable = resIds().filter(r => call('sellPrice', 0, M, id, r) > 0);
    let sel = S.sellSel[id];
    if (!sel || !((M.store && M.store[sel]) > 0) || !sellable.includes(sel)) sel = sellable.find(r => (M.store && M.store[r]) > 0) || sellable[0];
    S.sellSel[id] = sel;
    h += '<div class="tiles sell5">' + resIds().map(r => {
      const have = (M.store && M.store[r]) || 0, price = call('sellPrice', 0, M, id, r), hot = c.wants && c.wants[r] > 1;
      return '<div class="tile' + (r === sel ? ' sel' : '') + (have && price ? '' : ' empty') + '" data-act="sellSel" data-arg="' + id + ':' + r + '">' + UI.art(r, { size: 'sm', badge: have }) +
        '<span class="pr">' + (price ? ic('tokens') + price : '—') + '</span>' + (hot ? '<span class="hot">спрос</span>' : '') + '</div>';
    }).join('') + '</div>';
    if (sel){
      const have = (M.store && M.store[sel]) || 0, price = call('sellPrice', 0, M, id, sel), k = 'q.' + id + '.' + sel;
      let q = Math.min(have, S.qty[k] === undefined ? Math.min(have, BCFG.QTY_STEP) : S.qty[k]); S.qty[k] = q;
      h += '<div class="sellbar well">' + (have ? '<div class="step"><button data-act="qty" data-arg="' + id + ':' + sel + ':-1">−</button><b class="num">' + q + '</b><button data-act="qty" data-arg="' + id + ':' + sel + ':1">+</button><button class="all" data-act="qty" data-arg="' + id + ':' + sel + ':all">все</button></div>' +
        btn('sell', id + ':' + sel, 'Продать ' + ic('tokens') + (price * q), 'small teal', !q) : '<span class="ln" style="padding:6px">Склад пуст — привези с вылазки</span>') + '</div>';
    }
    // чертежи
    const sells = c.sells || [];
    if (sells.length){
      h += '<div class="sect">Чертежи</div>';
      const bl = bps(M);
      for (const b of sells){
        const B = bl.find(q => q.id === b) || { id: b, name: nm(b), state: call('bpState', 'none', M, b) };
        const cost = B.price || B.cost, can = call('canBuyBlueprint', null, M, id, b), owned = B.state && B.state !== 'none';
        const reason = owned ? '' : (can && can.reason) || (can === false || (can && can.ok === false) ? lackText(M, cost) || 'Пока нельзя' : lackText(M, cost));
        h += icard({ key: 'bp:' + b, icon: B.icon || b, kind: B.kind, name: B.name || nm(b), line: B.desc || kindName(B.kind), cls: owned ? 'done' : '', ok: B.state === 'known',
          foot: owned ? '<span class="ln">' + (B.state === 'known' ? 'Изучен' : 'Куплен — изучи на верстаке') + '</span>' : costFoot(M, cost),
          act: owned ? stamp(B.state === 'known' ? 'Изучен' : 'Куплен') : reason ? offBtn('Купить', reason) : btn('buyBp', id + ':' + b, 'Купить', 'small green') });
      }
    }
    return sheet({ title: c.name, icon: ic(c.id), body: h, foot: back('open', 'radio', 'К рации') });
  }
  function kindName(k){ return { weapon: 'Оружие в руку', gear: 'Оснастка рюкзака', build: 'Постройка во дворе', hero: 'Улучшение героя', recipe: 'Рецепт лаборатории' }[k] || ''; }

  // --- верстак: четыре вкладки-иконки, на вкладке — сколько дел можно сделать прямо сейчас ---
  function bps(M){ return call('bpList', [], M) || []; }
  function benchTabs(M, cur){
    const list = bps(M), nR = list.filter(b => b.state === 'owned' && !lackText(M, call('researchNeed', b.cost, M, b.id))).length;
    const nA = list.filter(b => (b.kind === 'weapon' || b.kind === 'gear') && b.state === 'known' && !call('isMade', false, M, b.made || b.item || b.id) && !lackText(M, call('assembleNeed', null, M, b.made || b.item || b.id))).length;
    const nH = (call('heroUpList', [], M) || []).filter(u => !(u.owned || u.have || u.state === 'done') && u.open !== false && !lackText(M, u.cost)).length;
    return tabs([['bench-bp', 'Чертежи', 'bp', nR], ['bench-make', 'Сборка', 'wrench', nA], ['bench-start', 'Старт', 'rack'], ['hero', 'Герой', 'hero', nH]], cur);
  }
  function benchSheet(M, cur, body){ return sheet({ title: 'Верстак', icon: ic('wrench'), tabs: benchTabs(M, cur), body, foot: back() }); }
  function benchBp(M){
    const list = bps(M); if (!list.length) return benchSheet(M, 'bench-bp', nometa('Список чертежей'));
    const order = { owned: 0, none: 1, known: 2 };
    let h = '', lastSect = '';
    // только что изученный остаётся наверху на одну перерисовку — вспышку видно там, где был палец
    const rank = b => S.flash === b.id ? -1 : (order[b.state] || 0);
    for (const b of list.slice().sort((a, c) => rank(a) - rank(c))){
      const sect = b.state === 'owned' || S.flash === b.id ? 'Можно изучить' : b.state === 'known' ? 'Изучены' : 'Нет чертежа';
      if (sect !== lastSect){ h += '<div class="sect">' + sect + '</div>'; lastSect = sect; }
      if (b.state === 'known' && S.flash === b.id){ h += icard({ key: b.id, icon: b.icon || b.id, kind: b.kind, ok: true, cls: 'done', name: b.name, line: afterKnown(b), act: stamp('Изучен') }); continue; }
      if (b.state === 'known'){ h += icard({ key: b.id, icon: b.icon || b.id, kind: b.kind, ok: true, cls: 'done slim', name: b.name, line: afterKnown(b) }); continue; }
      if (b.state === 'owned'){ const need = call('researchNeed', b.cost, M, b.id); h += icard({ key: b.id, icon: b.icon || b.id, kind: b.kind, name: b.name, line: b.desc || kindName(b.kind), foot: costFoot(M, need), act: payBtn(M, need, 'research', b.id, 'Изучить') }); continue; }
      h += icard({ key: b.id, icon: b.icon || b.id, kind: b.kind, lock: true, cls: 'dim', name: b.name, line: b.desc || kindName(b.kind), foot: srcChip(b) });
    }
    return benchSheet(M, 'bench-bp', h);
  }
  // откуда чертёж: контакт по рации (с ценой) или вывезенный образец
  function srcChip(b){
    const raw = BLUEPRINTS[b.id] && BLUEPRINTS[b.id].src, c = (call('contactList', [], G.M) || []).find(q => q.id === raw);
    if (c && !radioReady(G.M)) return hintChip('Почини рацию', 'Чертёж продают по рации — сначала почини её во дворе', 'radio');
    if (c && !c.open) return hintChip('Нужна частота', c.hint || contactHint(c.id), 'freqlog');
    if (c) return hintChip(c.name + (b.price ? ' · ' + b.price + ' жет.' : ''), 'Продаёт ' + c.name + ' по рации' + (b.price ? ' за ' + b.price + ' жетонов' : ''), c.id);
    return hintChip('Вывези образец', 'Чертёж даст вывезенный образец: ' + (b.src || nm(raw)), raw && ICON_IDS.includes(raw) ? raw : 'route');
  }
  function srcText(src){
    if (typeof src !== 'string') return '';
    const c = (call('contactList', [], G.M) || []).find(q => q.id === src);
    return c ? 'Продаёт ' + (c.open ? c.name : 'пока неизвестный контакт') + ' по рации.' : 'Чертёж даст вывезенный образец: ' + src + '.';
  }
  function afterKnown(b){ return { weapon: 'Собери во вкладке «Сборка»', gear: 'Собери во вкладке «Сборка»', build: 'Строй во дворе', hero: 'Улучшай во вкладке «Герой»', recipe: 'Вари в лаборатории' }[b.kind] || 'Готово'; }
  function benchMake(M){
    const list = bps(M).filter(b => b.kind === 'weapon' || b.kind === 'gear'); if (!list.length) return benchSheet(M, 'bench-make', nometa('Сборка'));
    let h = partsRow(M);
    for (const b of list){
      const id = b.made || b.item || b.id.replace(/^bp_/, ''), made = call('isMade', false, M, id), need = call('assembleNeed', null, M, id);
      const base = { key: id, icon: id, kind: b.kind, name: b.name || nm(id), line: b.desc || kindName(b.kind) };
      if (made) h += icard(Object.assign(base, { ok: true, cls: 'done', line: 'Готово — выбери на «Старте»', act: stamp('Собрано') }));
      else if (b.state !== 'known') h += icard(Object.assign(base, { lock: true, cls: 'dim', foot: b.state === 'owned' ? hintChip('Сначала изучи чертёж', '', 'bp', 'open', 'bench-bp') : srcChip(b) }));
      else { const l = lackText(M, need); h += icard(Object.assign(base, { foot: costFoot(M, need), act: l ? offBtn('Собрать', l + partWhere(M, need)) : btn('assemble', id, 'Собрать', 'small teal') })); }
    }
    return benchSheet(M, 'bench-make', h);
  }
  function partsRow(M){
    const p = M.parts || {}, ids = Object.keys(p).filter(k => p[k] > 0);
    return '<div class="parts well"><span class="pl">Детали дома</span>' + (ids.length ? ids.map(k => UI.art(k, { size: 'xs', r: 'gold', badge: p[k] > 1 ? p[k] : '' })).join('') : '<span class="ln">нет — их вывозят с вылазок</span>') + '</div>';
  }
  function partWhere(M, need){   // где искать недостающую деталь — из mapInfo(…).need
    const miss = costList(need).filter(c => !isRes(c.id) && c.id !== 'tokens' && haveOf(M, c.id) < c.n).map(c => c.id); if (!miss.length) return '';
    for (const g of Object.keys(MAPS)){ const I = call('mapInfo', null, M, g); const w = I && (I.need || []).find(n => miss.includes(n.part)); if (w) return '. ' + nm(w.part) + ': ' + w.where; }
    return '';
  }
  // старт: оружие, оснастка, расходники — плитками; выбранное подсвечено, закрытое — силуэтом, тап — причина
  function benchStart(M){
    if (!has('loadoutOptions') && !has('setLoadout')) return benchSheet(M, 'bench-start', oldKits(M));
    const o = call('loadoutOptions', {}, M) || {}, L = M.loadout || {};
    const descOf = id => { const t = tbl('WEAPONS'), q = tbl('GEAR'), r = tbl('RECIPES'); return (t && t[id] && t[id].desc) || (q && q[id] && q[id].desc) || (ITEMS[id] && ITEMS[id].desc) || (r && r[id] && r[id].desc) || ''; };
    const avail = (arr, id) => (arr || []).some(x => (x.id || x) === id);
    const tile = (id, on, act, why, kind, badge) => '<div class="tile' + (on ? ' sel' : '') + (why ? ' locked' : '') + '" data-act="' + (why ? 'why' : act) + '" data-arg="' + esc(why || id) + '">' + UI.art(id === 'none' ? 'rack' : id, { kind, r: id === 'none' ? '' : undefined, lock: !!why, badge }) + '<span class="tn">' + (id === 'none' ? 'Без' : nm(id)) + '</span></div>';
    const wIds = Object.keys(tbl('WEAPONS') || {}).length ? Object.keys(tbl('WEAPONS')) : [].concat(o.weapons || o.weapon || ['bat']).map(x => x.id || x);
    const curW = L.weapon || 'bat', curG = L.gear || null;
    let h = '<div class="sect">Оружие в руке</div><div class="tiles t3">' + wIds.map(id => tile(id, curW === id, 'loadW', avail(o.weapons || o.weapon, id) ? '' : lockWhy(M, id), 'weapon')).join('') + '</div>' +
      '<div class="pick-d"><b>' + nm(curW) + '</b> — ' + (descOf(curW) || 'бьёт ближайших') + '</div>';
    const gIds = Object.keys(tbl('GEAR') || {});
    h += '<div class="sect">Оснастка · одна вещь рюкзака</div><div class="tiles t3">' + tile('none', !curG, 'loadG', '', '') + gIds.map(id => tile(id, curG === id, 'loadG', avail(o.gear, id) ? '' : lockWhy(M, id), 'gear')).join('') + '</div>' +
      '<div class="pick-d">' + (curG ? '<b>' + nm(curG) + '</b> — ' + (descOf(curG) || 'работает из рюкзака') : 'Весь рюкзак — под добычу') + '</div>';
    const rIds = Object.keys(tbl('RECIPES') || {}), cons = o.cons || [];
    h += '<div class="sect">Расходники</div><div class="tiles t3">' + rIds.map(id => { const n = (M.cons || {})[id] || 0, on = (L.cons || []).includes(id);
      return tile(id, on, 'loadC', n && avail(cons, id) ? '' : (n ? 'Пока нельзя' : 'Свари в лаборатории'), 'recipe', n); }).join('') + '</div>';
    return benchSheet(M, 'bench-start', h);
  }
  function lockWhy(M, id){
    const st = call('bpState', 'none', M, id), b = bps(M).find(q => q.id === id) || {};
    if (st === 'none') return 'Нет чертежа. ' + srcText(BLUEPRINTS[id] ? BLUEPRINTS[id].src : b.src);
    if (st === 'owned') return 'Чертёж есть — изучи на верстаке («Чертежи»)';
    const l = lackText(M, call('assembleNeed', null, M, id)); return 'Собери на верстаке («Сборка»)' + (l ? '. ' + l + partWhere(M, call('assembleNeed', null, M, id)) : '');
  }
  function oldKits(M){   // старое ядро v0.2: комплекты
    if (typeof KITS === 'undefined') return nometa('Выбор старта');
    return Object.keys(KITS).map(k => '<div class="opt' + (M.kit === k ? ' sel' : '') + (M.kits && M.kits[k] ? '' : ' locked') + '" data-act="' + (M.kits && M.kits[k] ? 'kit' : 'noop') + '" data-arg="' + k + '">' + ic(KITS[k].items[0] || 'bat') + '<div><div class="t">' + KITS[k].name + (M.kit === k ? ' ✓' : '') + '</div></div></div>').join('');
  }
  function heroScreen(M){
    const list = call('heroUpList', [], M) || []; if (!list.length) return benchSheet(M, 'hero', nometa('Улучшения героя'));
    let h = '';
    for (const u of list){
      const own = u.owned || u.have || (u.max && u.lvl >= u.max) || u.state === 'done';
      const open = u.open !== false && (u.state ? u.state !== 'none' : true);
      const base = { key: u.id, icon: u.icon || u.id, kind: 'hero', name: u.name + (u.max > 1 ? ' · ' + (u.lvl || 0) + '/' + u.max : ''), line: u.desc || '' };
      if (own) h += icard(Object.assign(base, { ok: true, cls: 'done', act: stamp('Есть') }));
      else if (!open) h += icard(Object.assign(base, { lock: true, cls: 'dim', foot: hintChip(u.why || u.reason || (call('bpState', 'none', M, u.id) === 'none' ? (radioReady(M) ? 'Чертёж у Марты' : 'Почини рацию') : call('bpState', 'none', M, u.id) === 'owned' ? 'Изучи чертёж' : 'Сначала прошлый уровень'), u.why || u.reason || 'Нужен чертёж — купить по рации, изучить на верстаке', 'bp') }));
      else h += icard(Object.assign(base, { foot: costFoot(M, u.cost), act: payBtn(M, u.cost, 'heroUp', u.id, 'Улучшить', '', u.reason) }));
    }
    return benchSheet(M, 'hero', h);
  }

  // --- оружейный стенд ---
  function emptyState(iconId, title, steps){
    return '<div class="empty">' + UI.art(iconId, { size: 'lg', lock: true }) + '<div class="h-m">' + title + '</div><div class="steps">' + steps.map((t, i) => '<span class="stp"><b>' + (i + 1) + '</b>' + t + '</span>').join('') + '</div></div>';
  }
  function standScreen(M){
    const ttl = { title: 'Оружейный стенд', icon: ic('stand'), foot: back() };
    if (!(M.built && M.built.stand)) return sheet(Object.assign(ttl, { body: emptyState('stand', 'Стенд не построен', ['Чертёж у Марты по рации', 'Изучить на верстаке', 'Построить на заднем дворе']) }));
    const ws = Object.keys(tbl('WEAPONS') || { bat: 1 }).filter(w => w === 'bat' || call('isMade', false, M, w));
    if (!S.standW || !ws.includes(S.standW)) S.standW = (M.loadout && ws.includes(M.loadout.weapon)) ? M.loadout.weapon : ws[0];
    const wt = '<div class="tabs">' + ws.map(w => '<button class="tab wide' + (w === S.standW ? ' on' : '') + '" data-act="standW" data-arg="' + w + '">' + ic(w) + '<span>' + nm(w) + '</span></button>').join('') + '</div>';
    const list = call('wmodList', [], M, S.standW) || []; if (!list.length) return sheet(Object.assign(ttl, { tabs: wt, body: nometa('Модификации') }));
    const slots = []; for (const m of list) if (!slots.includes(m.slot)) slots.push(m.slot);
    let h = '';
    for (const sl of slots){
      h += '<div class="sect">' + slotName(sl) + '</div>';
      for (const m of list.filter(q => q.slot === sl)){
        const base = { key: m.id, icon: 'slot_' + sl, kind: 'mod', name: m.name, line: m.desc || '' };
        if (m.on) h += icard(Object.assign(base, { ok: true, cls: 'done', foot: '<span class="ln">Стоит на оружии</span>', act: btn('wmodSet', S.standW + ':' + sl + ':', 'Снять', 'small steel') }));
        else if (m.open) h += icard(Object.assign(base, { foot: '<span class="ln">Сделано — поставь в слот</span>', act: btn('wmodSet', S.standW + ':' + sl + ':' + m.id, 'Поставить', 'small teal') }));
        else h += icard(Object.assign(base, { foot: costFoot(M, m.cost), act: payBtn(M, m.cost, 'wmodBuy', m.id, 'Сделать', '', m.reason) }));
      }
    }
    return sheet(Object.assign(ttl, { tabs: wt, body: h }));
  }
  function slotName(sl){ const W = tbl('WSLOTS'); return (W && W[sl] && W[sl].name) || { grip: 'Рукоять', head: 'Ударная часть', haft: 'Топорище', blade: 'Обух и лезвие', mag: 'Магазин', barrel: 'Ствол', edge: 'Лезвие', handle: 'Рукоять' }[sl] || ('Слот ' + sl); }

  // --- лаборатория ---
  function labScreen(M){
    const ttl = { title: 'Лаборатория', icon: ic('lab'), foot: back() };
    if (!(M.built && M.built.lab)) return sheet(Object.assign(ttl, { body: emptyState('lab', 'Лаборатории нет', ['Второй контакт — Док', 'Чертёж у Дока по рации', 'Построить на заднем дворе']) }));
    const list = call('labRecipes', [], M) || []; if (!list.length) return sheet(Object.assign(ttl, { body: nometa('Рецепты') }));
    let h = '<p class="sub">Расходники в рейд — берёшь на «Старте» верстака</p>';
    for (const r of list){
      const open = r.open !== false && r.state !== 'none', n = r.n !== undefined ? r.n : (M.cons || {})[r.id] || 0;
      const base = { key: r.id, icon: r.id, kind: 'recipe', badge: n, name: r.name || nm(r.id), line: r.desc || ('В запасе ' + n + (r.max ? ' из ' + r.max : '')) };
      if (!open) h += icard(Object.assign(base, { lock: true, cls: 'dim', foot: hintChip('Рецепт у Дока', r.why || r.reason || 'Рецепт не изучен — купить у Дока по рации', 'doc') }));
      else h += icard(Object.assign(base, { foot: costFoot(M, r.cost), act: payBtn(M, r.cost, 'craft', r.id, 'Сварить', '', r.reason) }));
    }
    return sheet(Object.assign(ttl, { body: h }));
  }

  // --- карта у ворот: маршрут из трёх узлов (картинка зоны, добыча, детали), высадка, цель, дверь поста; внизу — с чем еду и «Ехать» ---
  function mapScreen(M, group){
    if (group && MAPS[group]) S.group = group;
    const g = S.group = MAPS[S.group] ? S.group : Object.keys(MAPS)[0];
    // задание цепочки: его группа — с меткой на вкладке, его узел маршрута — подсвечен и подписан
    const qn = call('questNow', null, M), qw = qn && qn.where && qn.where.group ? qn.where : null;
    const gt = '<div class="gtabs">' + Object.keys(MAPS).map(k => '<button class="gtab' + (k === g ? ' on' : '') + (qw && qw.group === k ? ' qt' : '') + '" data-act="open" data-arg="map-' + k + '" style="background-image:url(assets/ui/zone-' + k + '-0.jpg)"><span>' + MAPS[k].name + '</span></button>').join('') + '</div>';
    const I = call('mapInfo', null, M, g);
    const foot = loadStrip(M) + '<div class="row go-row">' + back('close', null, '✕') + btn('go', g, 'Ехать', 'green big') + '</div>';
    if (!I || !Array.isArray(I.zones)){   // старое ядро: одна карта без зон
      return sheet({ title: 'Вылазка', icon: ic('route'), tabs: gt, body: '<p class="sub">Зоны и высадки появятся с ядром мира v0.3.</p>', foot });
    }
    const need = I.need || [], goalsL = (call('goals', [], M) || []).filter(q => !q.group || q.group === g);
    let h = '';
    if (qn) h += '<div class="goal qg" data-act="why" data-arg="' + esc(qn.text + ' — ' + qn.sub) + '"><span class="gq">' + ic(qn.icon) + '</span><span><b>' + qn.text + '</b>' + (qw && qw.group !== g ? '<small>' + MAPS[qw.group].name + ' — соседняя вкладка</small>' : qn.sub ? '<small>' + qn.sub + '</small>' : '') + '</span></div>';
    else if (goalsL.length){ const q = goalsL[0]; h += '<div class="goal" data-act="why" data-arg="' + esc(q.text + (q.where ? ' · ' + q.where : '')) + '"><span class="gi"></span><span>' + q.text + '</span></div>'; }
    const drops = I.drops || [{ index: 0, name: 'У ворот', open: true }], cur = I.drop || 0;
    const dropOf = zi => zi === 0 ? drops.find(d => d.index === 0) : zi === I.zones.length - 1 ? drops.find(d => d.index === 1) : null;
    // дверь поста (лесопилка, зона 1) и ключница (депо, ремзона)
    const key = !!(M.world && M.world.keys && M.world.keys.firepost), onSaw = g === 'sawmill', ds = I.door ? I.door.state : null;
    const doorZone = I.door ? (onSaw ? 0 : 1) : -1;
    const doorTx = onSaw ? { unseen: 'У входа в цех — пожарный пост. Что за решёткой?', locked: 'Пожарный пост заперт: за решёткой топор и рация. Ключ — в диспетчерской депо.', haskey: 'Ключ дома! Постой 1,5 с у двери поста — откроется.', open: 'Пожарный пост открыт навсегда.' }[ds]
      : (key ? 'Ключ от поста уже дома.' : 'Диспетчерская в ремзоне: ключница, ключ от пожарного поста лесопилки.');
    const doorSt = onSaw ? (ds === 'open' ? 'open' : ds === 'haskey' ? 'key' : 'lock') : (key ? 'open' : 'key');
    h += '<div class="route">';
    for (let zi = I.zones.length - 1; zi >= 0; zi--){
      const z = I.zones[zi], d = dropOf(zi), isCur = d && d.index === cur, boss = zi === I.zones.length - 1, qt = qw && qw.group === g && (qw.zone || 0) === zi;
      const parts = (z.parts || []).map(p => { const want = need.some(n => n.part === p); return '<span class="lp' + (want ? ' want' : '') + '">' + ic(p) + (want ? '<em>нужно</em>' : '') + '</span>'; }).join('');
      const act = d ? (d.open ? 'setDrop' : 'why') : '', arg = d ? (d.open ? g + ':' + d.index : (d.why || 'Высадка откроется победой над мини-боссом этой группы')) : '';
      h += '<div class="node' + (isCur ? ' cur' : '') + (d && !d.open ? ' locked' : '') + (d ? ' drop' : '') + (qt ? ' qt' : '') + (qt && qw.drop && d && d.open && !isCur ? ' qdrop' : '') + '"' + (act ? ' data-act="' + act + '" data-arg="' + esc(arg) + '"' : '') + ' style="background-image:linear-gradient(rgba(16,21,29,.05),rgba(16,21,29,0) 45%,rgba(16,21,29,.78)),url(assets/ui/zone-' + g + '-' + zi + '.jpg)">' +
        '<div class="nh"><b>' + (zi + 1) + '</b><span>' + z.name + '</span>' + (boss ? '<span class="nboss">' + ic('skull') + '</span>' : '') + '</div>' +
        '<div class="nl">' + (z.res || []).map(r => '<span class="lr">' + ic(r) + '</span>').join('') + parts + '</div>' +
        (d ? '<span class="pin' + (isCur ? ' on' : '') + '">' + (d.open ? ic('truck') : ic('lock')) + '<i>' + (isCur ? 'высадка' : d.open ? 'сюда' : 'закрыто') + '</i></span>' : '') +
        (qt ? '<span class="nq">' + ic(qn.icon) + '<i>' + (qw.res ? 'за ' + lower(RES[qw.res] ? (RES[qw.res].acc || RES[qw.res].name) : qw.res) : 'задание') + '</i></span>' : '') +
        (zi === doorZone ? '<span class="ndoor ' + doorSt + '" data-act="why" data-arg="' + esc(doorTx || '') + '">' + ic(onSaw ? 'door' : 'key_firepost') + '</span>' : '') +
        '</div>';
    }
    h += '</div>';
    return sheet({ title: 'Вылазка', icon: ic('route'), tabs: gt, body: h, foot });
  }
  // с чем еду: оружие, оснастка, расходники — тап открывает «Старт» верстака
  function loadStrip(M){
    const L = M.loadout || {}, w = L.weapon || 'bat', gr = L.gear, cons = L.cons || [];
    const slot = (id, kind, empty) => '<span class="ls' + (id ? '' : ' empty') + '">' + (id ? UI.art(id, { size: 'xs', kind }) : '<span class="art xs">' + empty + '</span>') + '</span>';
    return '<div class="lstrip" data-act="open" data-arg="bench-start"><span class="pl">С собой</span>' + slot(w, 'weapon') + slot(gr, 'gear', '—') + (cons.length ? cons.map(c => slot(c, 'recipe')).join('') : slot(null, '', '—')) + '<span class="go">›</span></div>';
  }

  // --- итог рейда: добыча прилетает счётчиком; потерянное — отдельно и спокойно; что дальше — одной строкой ---
  function resultScreen(sum){
    const won = sum.outcome === 'won', M = G.M;
    const grp = sum.group || sum.mapId, gname = MAPS[grp] ? MAPS[grp].name : '';
    const tm = Math.floor((sum.t || 0) / 60) + ':' + String(Math.floor((sum.t || 0) % 60)).padStart(2, '0');
    let h = '<div class="stats"><span class="tag">' + gname + (sum.depth != null ? ' · глубина ' + (sum.depth + 1) : '') + '</span><span class="tag">⏱ ' + tm + '</span><span class="tag">' + ic('skull') + (sum.kills || 0) + '</span></div>';
    const g = sum.gained || {}, l = sum.lost || {};
    const gl = Object.keys(g).filter(r => g[r] > 0), ll = Object.keys(l).filter(r => l[r] > 0);
    if (gl.length) h += '<div class="sect">Добыча</div><div class="loot">' + gl.map((r, i) => '<span class="lt" style="--i:' + i + '">' + UI.art(r, { size: 'sm' }) + '<b class="num" data-count="' + g[r] + '" data-pre="+">+' + g[r] + '</b></span>').join('') + '</div>';
    const rare = [];
    for (const p of sum.parts || (sum.uniq ? [sum.uniq] : [])) rare.push({ icon: p, name: nm(p), line: 'Деталь дома — на верстаке' });
    if (sum.key) rare.push({ icon: 'key_firepost', name: 'Ключ от поста', line: 'Дверь поста на лесопилке откроется' });
    if (sum.newDrop !== null && sum.newDrop !== undefined) rare.push({ icon: 'drop', name: 'Новая высадка!', line: 'Следующий рейд — сразу с глубины' });
    for (const d of sum.doorOpened || []) rare.push({ icon: 'door', name: 'Дверь открыта навсегда', line: d === 'firepost' ? 'Пожарный пост лесопилки' : d });
    if (sum.contact) rare.push({ icon: sum.contact, name: 'Новая частота', line: 'Дома выйдем на связь: ' + nm(sum.contact) });
    for (const b of sum.blueprints || []) rare.push({ icon: b, name: 'Чертёж: ' + nm(b), line: 'Изучи на верстаке' });
    if (rare.length) h += '<div class="sect">Находки</div>' + rare.map(q => icard(Object.assign({ r: 'gold', cls: 'rare' }, q))).join('');
    if (!gl.length && !rare.length && !Object.keys(sum.lost || {}).some(r => sum.lost[r] > 0) && !(sum.lostParts || []).length) h += '<p class="sub" style="margin-top:12px">' + (won ? 'Кузов пустой' : 'Ничего не нёс') + '</p>';
    const lostParts = sum.lostParts || (sum.lostUniq ? [sum.lostUniq] : []);
    if (ll.length || lostParts.length || sum.lostKey){
      h += '<div class="lost"><div class="lh">Осталось на месте</div><div class="lrow">' + ll.map(r => '<span class="ci plain">' + ic(r) + l[r] + '</span>').join('') +
        lostParts.map(p => '<span class="ci plain">' + ic(p) + '</span>').join('') + (sum.lostKey ? '<span class="ci plain">' + ic('key_firepost') + '</span>' : '') + '</div>' +
        '<div class="ln">' + (sum.lostKey ? 'Ключ снова в диспетчерской депо. ' : '') + (lostParts.length ? 'Детали лежат там, где нашёл. ' : '') + 'Постройки и склад целы.</div></div>';
    } else if (!won) h += '<p class="sub" style="margin-top:8px">Постройки и склад целы</p>';
    const notes = (sum.notes || []).slice(0, 1), qn = call('questNow', null, M), next = qn ? { text: qn.text, where: qn.sub, icon: qn.icon } : (call('goals', [], M) || [])[0];
    for (const n of notes) h += '<p class="sub note">' + n + '</p>';
    if (next) h += '<div class="goal next' + (next.icon ? ' qg' : '') + '" data-act="why" data-arg="' + esc(next.text + (next.where ? ' · ' + next.where : '')) + '">' + (next.icon ? '<span class="gq">' + ic(next.icon) + '</span>' : '<span class="gi"></span>') + '<span><b>Дальше:</b> ' + next.text + (next.where ? '<small>' + next.where + '</small>' : '') + '</span></div>';
    else if (sum.buildHint) h += '<p class="sub">' + sum.buildHint + '</p>';
    return sheet({ title: won ? 'Вывезли!' : 'Не дошёл', plq: won ? 'gold' : 'red', icon: won ? ic('truck') : ic('skull'), body: h, foot: btn('home', null, 'Домой', (won ? 'green' : 'teal') + ' big') });
  }

  // --- маршрутизация экранов ---
  const SCREENS = { radio: 1, 'bench-bp': 1, 'bench-make': 1, 'bench-start': 1, hero: 1, stand: 1, lab: 1 };
  function isScreen(name){ return !!SCREENS[name] || /^radio-/.test(name) || /^map-/.test(name); }
  function render(name, M){ const h = render_(name, M); S.flash = null; return h; }   // вспышка покупки — на одну перерисовку
  function render_(name, M){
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
      case 'sellSel': { const [cid, r] = p; S.sellSel[cid] = r; return { ok: true, quiet: true }; }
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
        return ok(r) ? (S.flash = 'bp:' + b, { ok: true, msg: 'Чертёж «' + nm(b) + '» — изучи на верстаке', log: ['buy', cid + ' ' + b], sfx: 'paper' }) : { ok: false, msg: reasonOf(r, 'Не хватает жетонов') };
      }
      case 'order': {
        const r = call('deliverOrder', null, M, s);
        return ok(r) ? (S.flash = 'order:' + s, { ok: true, msg: 'Заказ сдан!', log: ['order', s + ' ' + JSON.stringify(r && r.reward || r)], sfx: 'coins' }) : { ok: false, msg: reasonOf(r, 'Не хватает на складе') };
      }
      case 'research': {
        const r = call('research', false, M, s);
        return ok(r) ? (S.flash = s, { ok: true, msg: '«' + nm(s) + '» изучен', log: ['research', s], sfx: 'paper' }) : { ok: false, msg: reasonOf(r, lackText(M, call('researchNeed', null, M, s)) || 'Пока нельзя') };
      }
      case 'assemble': {
        const r = call('assemble', false, M, s);
        return ok(r) ? (S.flash = s, { ok: true, msg: nm(s) + ' собран — выбери на «Старте»', log: ['assemble', s], sfx: 'build' }) : { ok: false, msg: reasonOf(r, lackText(M, call('assembleNeed', null, M, s)) || 'Пока нельзя') };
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
        return ok(r) ? (S.flash = s, { ok: true, msg: nm(s) + ' — готово', log: ['heroUp', s], sfx: 'build' }) : { ok: false, msg: reasonOf(r, 'Пока нельзя') };
      }
      case 'standW': S.standW = s; return { ok: true, quiet: true };
      case 'wmodBuy': {
        const r = call('buyWmod', false, M, s);
        return ok(r) ? (S.flash = s, { ok: true, msg: nm(s) + ' — сделано, ставь в слот', log: ['wmod', 'buy ' + s], sfx: 'build' }) : { ok: false, msg: reasonOf(r, 'Пока нельзя') };
      }
      case 'wmodSet': {
        const [w, sl, id] = p, r = call('setWmod', false, M, w, sl, id || null);
        return ok(r) ? { ok: true, log: ['wmod', 'set ' + w + ' ' + sl + '=' + (id || '-')], sfx: 'latch' } : { ok: false, msg: reasonOf(r, 'Пока нельзя') };
      }
      case 'craft': {
        const r = call('craftCons', false, M, s);
        return ok(r) ? (S.flash = s, { ok: true, msg: nm(s) + ' +1', log: ['craft', s], sfx: 'brew' }) : { ok: false, msg: reasonOf(r, 'Не хватает') };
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
    else if (name === 'tick'){ blip(1700, 0, 0.05, 0.03); }
    else if (name === 'tap'){ blip(900, 0, 0.04, 0.03); }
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
