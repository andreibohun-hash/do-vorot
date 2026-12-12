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
  // короткие имена для плиток и кнопок (полное — в строке описания)
  const SHORT = { bat: 'Бита', axe: 'Топор', nailer: 'Гвоздомёт', disc: 'Диск', coil: 'Катушка', stim: 'Стимулятор', firebomb: 'Огнесмесь', pulse: 'Импульсник' };
  const short = id => SHORT[id] || nm(id);
  const ICON_OF = { bp_stand: 'stand', stand: 'stand', lab: 'lab', bp_lab: 'lab', tokens: 'token', key: 'key_firepost' };
  const ic = (id, cls) => UI.icon(ICON_OF[id] || id, cls);
  const lower = s => String(s || '').toLowerCase();
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

  // --- цена: { wood: 3, tokens: 5, disc: 1 } → чипы «есть/нужно» и нехватка ---
  function haveOf(M, k){ if (k === 'tokens') return M.tokens || 0; if (isRes(k)) return (M.store && M.store[k]) || 0; return (M.parts && M.parts[k]) || 0; }
  // доступно для продажи и заказа: излишек сверх стройки (sellable ядра); на старом ядре — весь склад
  function availOf(M, r){ return has('sellable') ? Math.max(0, +call('sellable', 0, M, r) || 0) : ((M.store && M.store[r]) || 0); }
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
    return '<div class="icard' + (o.cls ? ' ' + o.cls : '') + (o.full ? ' full' : '') + (fl ? ' flash' : '') + '">' + UI.art(o.icon, { kind: o.kind, lock: o.lock, ok: o.ok, badge: o.badge, r: o.r }) +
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
        '<div style="margin-top:10px">' + hintChip('Подойди к рации во дворе и нажми «Чинить»', 'Материалы со склада уходят в ремонт кнопкой у рации', 'radio') + '</div>' : nometa('Ремонт рации'), foot: back() });
    }
    const list = contacts(M);
    let h = list.length ? '' : nometa('Список контактов');
    // §8: за рацию — второй приём; выбор пары прямо здесь (то же действие skill, что в «С собой»)
    const w = (M.loadout && M.loadout.weapon) || 'bat', sk = typeof Pact !== 'undefined' ? Pact.skills(M, w) : [];
    if (sk.some(q => q.open !== false && !q.on) || sk.filter(q => q.on).length < 2 && sk.some(q => q.open !== false)) h += skillBlock(M, w, 'Приёмы · ' + short(w));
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
      // §5: сдать можно столько же, сколько продать, — излишек сверх стройки (sellable ядра); остальное отложено
      const all = haveOf(M, o.res), have = availOf(M, o.res), held = Math.max(0, all - have), ok = !o.done && have >= o.n;
      const needChip = '<span class="cost"><span class="ci' + (have >= o.n ? '' : ' short') + '">' + ic(o.res) + Math.min(have, 999) + '<small>/' + o.n + '</small></span></span>';
      const why = all >= o.n ? held + ' ' + lower(RES[o.res] ? (RES[o.res].acc || RES[o.res].name) : nm(o.res)) + ' отложено на стройку — сдашь, когда достроишь' : 'Не хватает ' + (o.n - have) + ' — привези с вылазки. Заказ ждёт до сдачи или отмены';
      // выполненный заказ: одна короткая наводка на полезный тайник (ядро: orderTip → null | { group, zone, text })
      const tip = o.done ? call('orderTip', null, M, id) : null;
      h += '<div class="sect">Заказ</div>' + icard({ key: 'order:' + id, icon: o.res, r: 'gold', cls: o.done ? 'done' : 'order', name: o.done ? 'Заказ выполнен' : 'Нужно ' + o.n + ' · ' + lower(RES[o.res] ? RES[o.res].name : nm(o.res)), line: o.done ? 'Новый — после вылазки' : '',
        foot: o.done ? (tip && tip.text ? '<span class="otip">' + ic('route') + '<span>' + esc(tip.text) + '</span></span>' : '') : needChip + costHtml(M, rew, true) + (has('cancelOrder') ? '<span class="why" data-act="cancelOrder" data-arg="' + id + '"><span>Отменить заказ</span></span>' : ''),
        act: o.done ? stamp('Сдан') : ok ? btn('order', id, 'Отдать', 'small green') : offBtn('Отдать', why) }) +
        (!o.done && !ok && held > 0 ? '<p class="sub">Ещё ' + ic(o.res) + held + ' отложено на стройку — не сдаётся</p>' : '');
    }
    // продажа: товары плитками, выбранный — степпер и кнопка
    h += '<div class="sect">Продать</div>';
    // §5: продаётся только излишек сверх выбранной стройки (sellable ядра); на старом ядре — весь склад
    const canSell = r => availOf(M, r);
    const sellable = resIds().filter(r => call('sellPrice', 0, M, id, r) > 0);
    let sel = S.sellSel[id];
    if (!sel || !(canSell(sel) > 0) || !sellable.includes(sel)) sel = sellable.find(r => canSell(r) > 0) || sellable[0];
    S.sellSel[id] = sel;
    h += '<div class="tiles sell5">' + resIds().map(r => {
      const have = canSell(r), price = call('sellPrice', 0, M, id, r), hot = c.wants && c.wants[r] > 1;
      return '<div class="tile' + (r === sel ? ' sel' : '') + (have && price ? '' : ' empty') + '" data-act="sellSel" data-arg="' + id + ':' + r + '">' + UI.art(r, { size: 'sm', badge: have }) +
        '<span class="pr">' + (price ? ic('tokens') + price : '—') + '</span>' + (hot ? '<span class="hot">спрос</span>' : '') + '</div>';
    }).join('') + '</div>';
    if (sel){
      const have = canSell(sel), all = (M.store && M.store[sel]) || 0, price = call('sellPrice', 0, M, id, sel), k = 'q.' + id + '.' + sel;
      let q = Math.min(have, S.qty[k] === undefined ? Math.min(have, BCFG.QTY_STEP) : S.qty[k]); S.qty[k] = q;
      h += '<div class="sellbar well">' + (have ? '<div class="step"><button data-act="qty" data-arg="' + id + ':' + sel + ':-1">−</button><b class="num">' + q + '</b><button data-act="qty" data-arg="' + id + ':' + sel + ':1">+</button><button class="all" data-act="qty" data-arg="' + id + ':' + sel + ':all">все</button></div>' +
        btn('sell', id + ':' + sel, 'Продать ' + ic('tokens') + (price * q), 'small teal', !q) : '<span class="ln" style="padding:6px">' + (all ? 'Всё ' + ic(sel) + all + ' отложено на стройку' : 'Склад пуст — привези с вылазки') + '</span>') + '</div>' +
        (have && all > have ? '<p class="sub">Ещё ' + ic(sel) + (all - have) + ' отложено на стройку — не продаётся</p>' : '');
    }
    // проба Дока (§3 «Лаборатория»): стимулятор даром до покупки рецепта — сразу в расходники на старт
    if (id === 'doc' && has('takeSample') && !M.sampleTaken && call('bpState', 'none', M, 'stim') === 'none'){
      const cn = tbl('CONS'), d = (tbl('RECIPES') || {}).stim && (tbl('RECIPES').stim.desc) || (cn && cn.stim && cn.stim.desc) || 'Лечит и разгоняет на бегу';
      h += '<div class="sect">Проба</div>' + icard({ key: 'sample', icon: 'stim', kind: 'recipe', r: 'teal', name: 'Стимулятор · проба', line: d, foot: '<span class="ln">Одна доза даром — попробуй в пути</span>', act: btn('sample', 'doc', 'Взять пробу', 'small green') });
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
    // v0.4: доставка открывает вещь сразу — вкладки «Сборка» нет (экран bench-make остался для старого ядра и хеша)
    const make = has('goalList') ? [] : [['bench-make', 'Сборка', 'wrench', nA]];
    return tabs([['bench-bp', 'Чертежи', 'bp', nR]].concat(make, [['bench-start', 'С собой', 'rack'], ['hero', 'Герой', 'hero', nH]]), cur);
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
    let h = has('goalList') ? '' : partsRow(M);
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
  // комплект (§5 «С собой», §2 «Два места»): оружие, два приёма с эффектом пары, оснастка, расходники.
  // Открывается поверх карты и возвращает к ней («Готово» → kitBack); на верстаке — вкладка «Старт» с тем же содержимым.
  // «новое» в комплекте: чтение не трогает настройки; отметка — только когда показали новую вещь, и сразу в сейв
  function seenKit(){ const s = typeof G !== 'undefined' && G.settings && G.settings.seenKit; return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; }
  function markKitSeen(ids){
    if (!ids.length || typeof G === 'undefined' || !G.settings) return;
    G.settings.seenKit = Object.assign({}, seenKit()); for (const id of ids) G.settings.seenKit[id] = true;
    if (typeof save === 'function') save();
  }
  function newKit(M){ const o = call('loadoutOptions', {}, M) || {}, seen = seenKit(); return [].concat(o.weapons || o.weapon || [], o.gear || []).map(x => x.id || x).filter(id => id !== 'bat' && !seen[id]); }
  // Приёмы оружия (§2 «Два места»): срабатывают САМИ по условию боя; игрок явно выбирает ПАРУ из открытых.
  // Пара полная — у свободного приёма кнопки «Вместо …» (исключающие друг друга — только вместо своего соперника).
  function skillBlock(M, w, title){
    const sk = typeof Pact !== 'undefined' ? Pact.skills(M, w) : []; if (!sk.length) return '';
    const on = sk.filter(q => q.on), U = typeof UPGRADES !== 'undefined' ? UPGRADES : [], ex = id => (U.find(u => u.id === id) || {}).excl || null;
    const rival = q => on.filter(o => ex(q.id) && ex(o.id) === ex(q.id));
    let h = '<div class="sect">' + esc(title) + ' · пара ' + on.length + ' из 2</div><p class="skhint"><b>Срабатывают сами</b>, когда в бою сложилось условие. <b>Пару выбираешь ты</b> — бесплатно, между поездками.</p><div class="skills">';
    h += sk.map(q => {
      let b = '';
      if (q.open === false) b = '';
      else if (q.on) b = '<span class="skon">в паре</span>';
      else if (on.length < 2 && !rival(q).length) b = btn('skill', w + ':' + q.id, 'Взять', 'small green');
      else b = (rival(q).length ? rival(q) : on).map(o => btn('skill', w + ':' + q.id + ':' + o.id, 'Вместо «' + esc(o.name || o.id) + '»', 'small green')).join('');
      return '<div class="skl v4' + (q.on ? ' on' : '') + (q.open === false ? ' locked' : '') + '"' + (q.open === false ? ' data-act="why" data-arg="' + esc(q.why || 'Откроется позже') + '"' : '') + '>' +
        '<span class="art sm' + (q.open === false ? ' lock' : ' epic') + '">' + (typeof UI.perkImg === 'function' ? UI.perkImg(q.id, w) : UI.icon(w)) + '</span><span class="sk-t"><b>' + esc(q.name || q.id) + '</b><small>' + esc(q.open === false ? (q.why || '') : (q.desc || '')) + '</small>' +
        (b ? '<span class="skb">' + b + '</span>' : '') + '</span></div>';
    }).join('') + '</div>';
    if (on.length === 2) h += '<div class="pair"><b>В паре:</b> ' + esc(on[0].name) + ' + ' + esc(on[1].name) + '</div>';
    return h;
  }
  function kitBody(M){
    const o = call('loadoutOptions', {}, M) || {}, L = M.loadout || {};
    const descOf = id => { const t = tbl('WEAPONS'), q = tbl('GEAR'), r = tbl('RECIPES'); return (t && t[id] && t[id].desc) || (q && q[id] && q[id].desc) || (ITEMS[id] && ITEMS[id].desc) || (r && r[id] && r[id].desc) || ''; };
    const avail = (arr, id) => (arr || []).some(x => (x.id || x) === id), fresh = newKit(M);
    const tile = (id, on, act, why, kind, badge) => '<div class="tile' + (on ? ' sel' : '') + (why ? ' locked' : '') + '" data-act="' + (why ? 'why' : act) + '" data-arg="' + esc(why || id) + '">' + UI.art(id === 'none' ? 'rack' : id, { kind, r: id === 'none' ? '' : undefined, lock: !!why, badge }) + '<span class="tn">' + (id === 'none' ? 'Без' : short(id)) + '</span>' + (fresh.includes(id) ? '<span class="hot">новое</span>' : '') + '</div>';
    const wIds = Object.keys(tbl('WEAPONS') || {}).length ? Object.keys(tbl('WEAPONS')) : [].concat(o.weapons || o.weapon || ['bat']).map(x => x.id || x);
    const curW = L.weapon || 'bat', curG = L.gear || null;
    let h = '<div class="sect">Оружие в руке</div><div class="tiles t3">' + wIds.map(id => tile(id, curW === id, 'loadW', avail(o.weapons || o.weapon, id) ? '' : lockWhy(M, id), 'weapon')).join('') + '</div>' +
      '<div class="pick-d"><b>' + nm(curW) + '</b> — ' + (descOf(curW) || 'бьёт ближайших') + '</div>';
    h += skillBlock(M, curW, 'Приёмы');
    // этап 4: импульсник — доп. слот поверх оружия, не занимает клеток и не снимает пару приёмов
    if (M.made && M.made.pulse) h += '<div class="sect">Доп. слот</div><div class="pulse-row">' + UI.art('pulse', { size: 'sm', kind: 'weapon', badge: M.ammo || 0 }) + '<span><b>Импульсник · всегда с собой</b><small>' + ((M.ammo || 0) > 0 ? 'Запас ' + M.ammo + ' зар. Кнопка огня в пути — вкл/выкл одним касанием.' : 'Зарядов нет — кнопка будет серой, бой и шаг не мешает. Заряды — Промзона: склад и гараж.') + '</small></span></div>';
    const gIds = Object.keys(tbl('GEAR') || {});
    h += '<div class="sect">Оснастка · одна вещь рюкзака</div><div class="tiles t3">' + tile('none', !curG, 'loadG', '', '') + gIds.map(id => tile(id, curG === id, 'loadG', avail(o.gear, id) ? '' : lockWhy(M, id), 'gear')).join('') + '</div>' +
      '<div class="pick-d">' + (curG ? '<b>' + nm(curG) + '</b> — ' + (descOf(curG) || 'работает из рюкзака') : 'Весь рюкзак — под добычу') + '</div>';
    const rIds = Object.keys(tbl('RECIPES') || {}), cons = o.cons || [];
    // расходники — те же места, что в пути (§6): порядок по таблице рецептов
    h += '<div class="sect">Расходники · места как в пути</div><div class="tiles t3">' + rIds.map(id => { const n = (M.cons || {})[id] || 0, on = (L.cons || []).includes(id);
      return tile(id, on, 'loadC', n && avail(cons, id) ? '' : (n ? 'Пока нельзя' : 'Свари в лаборатории'), 'recipe', n); }).join('') + '</div>';
    return h;
  }
  function benchStart(M){
    if (!has('loadoutOptions') && !has('setLoadout')) return benchSheet(M, 'bench-start', oldKits(M));
    return benchSheet(M, 'bench-start', kitBody(M));
  }
  function kitScreen(M){
    const h = kitBody(M); markKitSeen(newKit(M));   // новое отмечено как увиденное после первого показа
    return sheet({ title: 'С собой', icon: ic('rack'), body: h, foot: btn('kitBack', null, 'Готово', 'teal big') });
  }
  function lockWhy(M, id){
    // v0.4 (§9): одна доставка навсегда открывает вещь — причина говорит, что и откуда вывезти
    if (has('goalList')){ const part = Object.keys(UNLOCK_OF).find(k => UNLOCK_OF[k] === id), ps = typeof PART_SITES !== 'undefined' && PART_SITES[part];
      if (part) return 'Вывези ' + lower(nm(part)) + (ps && ps.where ? ': ' + ps.where : '') + '. Одна доставка — навсегда'; }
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
    const ttl = { title: 'Стенд', icon: ic('stand'), foot: back() };
    if (!(M.built && M.built.stand)) return sheet(Object.assign(ttl, { body: emptyState('stand', 'Стенд не построен', ['Чертёж у Марты по рации', 'Изучить на верстаке', 'Построить на заднем дворе']) }));
    const ws = Object.keys(tbl('WEAPONS') || { bat: 1 }).filter(w => w === 'bat' || call('isMade', false, M, w));
    if (!S.standW || !ws.includes(S.standW)) S.standW = (M.loadout && ws.includes(M.loadout.weapon)) ? M.loadout.weapon : ws[0];
    const wt = '<div class="tabs">' + ws.map(w => '<button class="tab wide stw' + (w === S.standW ? ' on' : '') + '" data-act="standW" data-arg="' + w + '">' + ic(w) + '<span>' + short(w) + '</span></button>').join('') + '</div>';
    const list = call('wmodList', [], M, S.standW) || []; if (!list.length) return sheet(Object.assign(ttl, { tabs: wt, body: nometa('Модификации') }));
    const slots = []; for (const m of list) if (!slots.includes(m.slot)) slots.push(m.slot);
    let h = '';
    for (const sl of slots){
      h += '<div class="sect">' + slotName(sl) + '</div>';
      for (const m of list.filter(q => q.slot === sl)){
        const base = { key: m.id, icon: 'slot_' + sl, kind: 'mod', name: m.name, line: m.desc || '', cls: 'stack' };
        if (m.on) h += icard(Object.assign(base, { ok: true, cls: 'done', foot: '<span class="ln">Стоит на оружии</span>', act: btn('wmodSet', S.standW + ':' + sl + ':', 'Снять', 'small steel') }));
        else if (m.open) h += icard(Object.assign(base, { foot: previewHtml(M, m.id) + tryHtml(M, m.id) + '<span class="ln">Сделано — поставь в слот, смена бесплатна</span>', act: btn('wmodSet', S.standW + ':' + sl + ':' + m.id, 'Поставить', 'small teal') }));
        else h += icard(Object.assign(base, { foot: previewHtml(M, m.id) + tryHtml(M, m.id) + costFoot(M, m.cost), act: payBtn(M, m.cost, 'wmodBuy', m.id, 'Сделать', '', m.reason) }));
      }
    }
    return sheet(Object.assign(ttl, { tabs: wt, body: h }));
  }
  // примерка (§3 «Верстак»): что изменится в цифрах — previewWmod ядра { before, after }; только отличающиеся параметры
  const PARAM = { dmg: 'урон', cd: 'пауза', range: 'дальность', arc: 'ширина взмаха', hits: 'целей', knock: 'отброс', mag: 'лента', reload: 'перезарядка', rate: 'темп', speed: 'скорость', wind: 'замах', exec: 'добивание', heavyEvery: 'сильный раз в', heavy: 'сильный удар', spread: 'разброс', shots: 'гвоздей в очереди' };
  function previewHtml(M, id){
    if (!has('previewWmod')) return '';
    const pv = call('previewWmod', null, M, id); if (!pv || !pv.before || !pv.after) return '';
    const fmt = v => typeof v === 'number' ? (Math.abs(v) < 10 && v % 1 ? (+v.toFixed(2)).toString().replace('.', ',') : String(Math.round(v * 10) / 10).replace('.', ',')) : String(v);
    const rows = Object.keys(pv.after).filter(k => pv.before[k] !== pv.after[k] && typeof pv.after[k] !== 'object').slice(0, 3);
    return rows.length ? '<span class="pv">' + rows.map(k => '<span>' + (PARAM[k] || k) + ' ' + fmt(pv.before[k]) + ' → <b>' + fmt(pv.after[k]) + '</b></span>').join('') + '</span>' : '';
  }
  // Примерка (этап 3): бой на одиночной неподвижной мишени считает ядро — trialWmod(M,id) → null |
  // { before:{walker,loader}, after:{walker,loader} }, у мишени { hits, seconds, reloads }. Оболочка ничего не досчитывает:
  // нет API — нет кнопки. Вызов — только по явному «Примерить» для одной вещи; результат кешируется по ключу
  // «вещь + пара приёмов + стоящие доработки», пересчёт — один раз, когда что-то из этого сменилось.
  function trialKey(M, id){
    const m = (tbl('WMODS') || {})[id], w = m && m.weapon; if (!w) return id;
    const on = (call('wmodList', [], M, w) || []).filter(v => v.on).map(v => v.id).join(','), sk = typeof Pact !== 'undefined' ? Pact.skills(M, w).filter(q => q.on).map(q => q.id).join(',') : '';
    return id + '|' + on + '|' + sk;
  }
  function trialOf(M, id){
    const key = trialKey(M, id);
    if (!S.trial || S.trial.key !== key){ S.trial = { key, res: call('trialWmod', null, M, id) }; if (typeof Game !== 'undefined' && Game.log) Game.log('event', 'trialWmod', key + (S.trial.res ? '' : ' null')); }
    return S.trial.res;
  }
  function tryHtml(M, id){
    if (!has('trialWmod')) return '';
    if (S.tryMod !== id) return '<span class="trybtn" data-act="tryMod" data-arg="' + esc(id) + '">' + ic('target') + 'Примерить</span>';
    const t = trialOf(M, id); if (!t || !t.before || !t.after) return '<div class="tryd" data-act="tryMod" data-arg="' + esc(id) + '"><div class="tr-n">Примерка для этой доработки недоступна</div></div>';
    const E = typeof ENEMIES !== 'undefined' ? ENEMIES : {}, w = ((tbl('WMODS') || {})[id] || {}).weapon, unit = w === 'nailer' ? 'выстрелов' : 'ударов';
    const sec = v => !Number.isFinite(v) ? '—' : (v >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10).replace('.', ',')) + ' с';
    const cmp = (a, b) => b < a ? 'up' : b > a ? 'down' : '';
    const rows = ['walker', 'loader'].filter(k => t.before[k] && t.after[k]).map(k => {
      const a = t.before[k], b = t.after[k], same = sec(a.seconds) === sec(b.seconds);
      let h = '<div class="tr-row"><span class="tr-foe">' + esc((E[k] && E[k].name) || k) + '</span><span>' + sec(a.seconds) + '</span><span class="tr-ar">→</span><b class="' + (same ? '' : cmp(a.seconds, b.seconds)) + '">' + sec(b.seconds) + '</b></div>';
      const sub = [];
      if (a.hits !== b.hits) sub.push(unit + ' ' + a.hits + ' → ' + b.hits);
      if ((a.reloads || 0) !== (b.reloads || 0)) sub.push('перезарядок ' + (a.reloads || 0) + ' → ' + (b.reloads || 0));
      if (sub.length) h += '<div class="tr-sub">' + sub.join(' · ') + '</div>';
      else if (same) h += '<div class="tr-sub">на одной цели без разницы — меняется параметр выше</div>';
      return h; }).join('');
    return '<div class="tryd" data-act="tryMod" data-arg="' + esc(id) + '"><div class="tr-h">' + ic('target') + '<b>Мишень</b><small>до победы, было → станет</small></div>' + rows +
      '<div class="tr-n">Одна неподвижная цель, твоя пара приёмов, полная лента. В толпе иначе. Зачёт — только в настоящем бою.</div></div>';
  }
  function slotName(sl){ const W = tbl('WSLOTS'); return (W && W[sl] && W[sl].name) || { grip: 'Рукоять', head: 'Ударная часть', haft: 'Топорище', blade: 'Обух и лезвие', mag: 'Магазин', barrel: 'Ствол', edge: 'Лезвие', handle: 'Рукоять' }[sl] || ('Слот ' + sl); }

  // --- лаборатория ---
  function labScreen(M){
    const ttl = { title: 'Лаборатория', tcls: 'long', icon: ic('lab'), foot: back() };
    if (!(M.built && M.built.lab)) return sheet(Object.assign(ttl, { body: emptyState('lab', 'Лаборатории нет', ['Второй контакт — Док', 'Чертёж у Дока по рации', 'Построить на заднем дворе']) }));
    const list = call('labRecipes', [], M) || []; if (!list.length) return sheet(Object.assign(ttl, { body: nometa('Рецепты') }));
    let h = '';
    for (const r of list){
      const open = r.open !== false && r.state !== 'none', n = r.n !== undefined ? r.n : (M.cons || {})[r.id] || 0;
      const base = { key: r.id, icon: r.id, kind: 'recipe', badge: n, name: r.name || nm(r.id), line: r.desc || ('В запасе ' + n + (r.max ? ' из ' + r.max : '')) };
      if (!open) h += icard(Object.assign(base, { lock: true, cls: 'dim', foot: hintChip('Рецепт у Дока', r.why || r.reason || 'Рецепт не изучен — купить у Дока по рации', 'doc') }));
      else { const eff = r.desc || ((tbl('CONS') || {})[r.id] || {}).desc || '';
        if (eff) base.line = eff + ' · в запасе ' + n;
        h += icard(Object.assign(base, { full: true, cls: 'stack', foot: costFoot(M, r.cost), act: has('craftAndEquip') ? payBtn(M, r.cost, 'craftEquip', r.id, 'Сварить и взять', '', r.reason) : payBtn(M, r.cost, 'craft', r.id, 'Сварить', '', r.reason) })); }
    }
    return sheet(Object.assign(ttl, { body: h }));
  }

  // --- карта у ворот (§5): «Пригород» — лесопилка и депо как два въезда одного района, по три участка.
  // Порядок: цель и выбранный въезд → участки (угроза, добыча, высадка с временем подачи) → путь домой. Внизу — с чем еду и «Ехать». ---
  // кого встретишь: справка для экрана (ядро — источник, если отдаёт zone.threats); правила здесь не задаются
  const ZONE_THREAT = { sawmill: [['walker', 'runner'], ['walker', 'screamer'], ['loader', 'bloater', 'foreman']], depot: [['walker'], ['runner', 'screamer'], ['bloater', 'loader', 'driver']], industry: [['walker'], ['screamer', 'runner'], ['loader', 'runner']] };
  const ENAME = id => { const E = typeof ENEMIES !== 'undefined' && ENEMIES[id]; return (E && E.name) || id; };
  const HOME_WAY = { chute: 'Лоток из цеха — к пикапу у ворот', handcar: 'Дрезина из ремзоны — к пикапу у ворот' };
  // этап 4: регионы и развилка Промзоны (подписи оболочки; числа и правила — в ядре)
  const ZONE_ART = { sawmill: 1, depot: 1 };                      // для этих мест есть картинки assets/ui/zone-*.jpg
  const REGION = { sawmill: 'Пригород', depot: 'Пригород', industry: 'Промзона' };
  const MAP_SHORT = { sawmill: 'Лесопилка', depot: 'Депо', industry: 'Промзона' };
  const mshort = k => MAP_SHORT[k] || (MAPS[k] && MAPS[k].name) || k;
  const HOME_WAY_OF = { industry: { handcar: 'Дрезина с погрузочного двора — к пикапу у ворот' } };
  // развилка Промзоны: сколько зарядов даёт каждая ветка — из CFG ядра (без своих чисел); склад — с припиской про огонь
  const FORK = { industry: { zone: 1, ways: [
    { icon: 'overpass', name: 'Эстакада', side: 'слева', threat: 'крикуны', stash: 'garage' },
    { icon: 'warehouse', name: 'Нижний путь', side: 'справа', threat: 'бегуны', stash: 'warehouse' }] } };
  const nAmmo = n => { const a = Math.abs(n) % 100, b = a % 10; return n + ' ' + (a > 10 && a < 20 ? 'зарядов' : b === 1 ? 'заряд' : b > 1 && b < 5 ? 'заряда' : 'зарядов'); };
  const cfgN = k => (typeof CFG !== 'undefined' && Number.isFinite(CFG[k])) ? CFG[k] : null;
  function travelWhy(M, g, I){ return (I && (I.why || I.reason)) || (typeof Pact !== 'undefined' && Pact.travelWhy ? Pact.travelWhy(M, g) : 'Дорога закрыта'); }
  function forkWhat(M, stash){
    const had = !!(M.made && M.made.pulse);
    if (stash === 'garage'){ const n = cfgN(had ? 'PULSE_REPEAT' : 'PULSE_FIRST'); return had ? 'Гараж: ' + (n ? '+' + nAmmo(n) : 'заряды') : 'Гараж: импульсник' + (n ? ' и ' + nAmmo(n) : ' и заряды'); }
    if (stash === 'warehouse'){ const n = cfgN('PULSE_STORE'); return 'Склад: ' + (n ? '+' + nAmmo(n) : 'заряды') + (had ? '. Береги огонь для толпы' : ''); }
    return '';
  }
  function forkHtml(M, g, zi){
    const F = FORK[g]; if (!F) return '';
    if (F.zone === zi){
      // совет о приёме — только если топор есть и «Обух о землю» уже открыт (имя — из skillOptions ядра)
      const q = M.made && M.made.axe && typeof Pact !== 'undefined' ? (Pact.skills(M, 'axe') || []).find(o => o.id === 'axe_quake' && o.open === true) : null;
      return '<div class="fork">' + F.ways.map(w => '<span class="fw"><b>' + ic(w.icon) + w.name + ' · ' + w.side + '</b><small>' + w.threat + ' · ' + forkWhat(M, w.stash) + '</small></span>').join('') + '</div>' +
        (q && q.name ? '<div class="ng tipq">' + ic('axe') + 'В окружении поможет «' + esc(q.name) + '»</div>' : '');
    }
    // обе ветки сходятся у снабжения перед дрезиной: пополнение по пути
    const sup = cfgN('PULSE_SUPPLY'), sz = MAPS[g] && (MAPS[g].stashes || []).find(s => s.id === 'supply');
    if (sup && sz && sz.zone === zi) return '<div class="ng sup">' + ic('ammo') + 'Снабжение по пути: +' + nAmmo(sup) + '</div>';
    return '';
  }
  function callTime(i, d){ if (d && Number.isFinite(d.eta)) return d.eta; if (d && Number.isFinite(d.call)) return d.call; return i === 0 ? CFG.TRUCK_CALL : (CFG.TRUCK_DEEP || CFG.TRUCK_CALL); }
  function mapScreen(M, group){
    if (group && MAPS[group]) S.group = group;
    const g = S.group = MAPS[S.group] ? S.group : Object.keys(MAPS)[0];
    const ag = typeof Pact !== 'undefined' ? Pact.activeGoal(M) : null;
    // после 7/7 — рекомендация свободного режима (app.js freeGoal), если она называет конкретное место
    const fg = !ag && typeof freeGoal === 'function' ? freeGoal() : null;
    const qn = ag || call('questNow', null, M) || (fg && fg.where && fg.where.group ? fg : null);
    const qw = qn && qn.where && qn.where.group ? qn.where : null;
    // этап 4: дороги по регионам; картинка вкладки — только для мест, у которых она есть (без обращений к несуществующим файлам)
    const canGo = k => typeof Pact !== 'undefined' && Pact.canTravel ? Pact.canTravel(M, k) : true;
    const tabBg = k => ZONE_ART[k] ? ' style="background-image:url(assets/ui/zone-' + k + '-0.jpg)"' : '';
    const gt = '<div class="gtabs">' + Object.keys(MAPS).map(k => { const lk = !canGo(k);
      return '<button class="gtab' + (k === g ? ' on' : '') + (qw && qw.group === k ? ' qt' : '') + (lk ? ' lk' : '') + (ZONE_ART[k] ? '' : ' art-' + k) + '" data-act="open" data-arg="map-' + k + '"' + tabBg(k) + '><span>' + (lk ? ic('lock') : '') + mshort(k) + '</span>' + (qw && qw.group === k ? '<em>' + ic(qn.icon) + '</em>' : '') + '</button>'; }).join('') + '</div>';
    const I = call('mapInfo', null, M, g), open_ = canGo(g), region = (I && I.region) || REGION[g] || 'Пригород';
    const foot = loadStrip(M) + '<div class="row go-row">' + back('close', null, '✕') + (open_ ? btn('go', g, '<span class="gl">Ехать</span><small>' + esc(mshort(g)) + '</small>', 'green big go2') : btn('why', travelWhy(M, g, I), ic('lock') + '<span class="gl">Закрыто</span>', 'steel big go2')) + '</div>';
    if (!open_){   // закрытая дорога: понятная причина и путь к ней; вернуться в Пригород — вкладки сверху
      const why = travelWhy(M, g, I), dep = MAPS.depot ? btn('open', 'map-depot', 'К Депо', 'small teal') : '';
      return sheet({ title: region, icon: ic('route'), tabs: gt, foot,
        body: '<div class="lockroad">' + ic('lock') + '<b>Дорога в ' + mshort(g) + ' закрыта</b><small>' + esc(why) + '</small>' + dep + '</div>' +
          (I && Array.isArray(I.zones) ? '<div class="sect">Что там</div><div class="route v4">' + I.zones.map((z, zi) => '<div class="node v4 locked art-' + g + '"><div class="nh"><b>' + (zi + 1) + '</b><span>' + esc(z.name) + '</span></div>' + (typeof z.threat === 'string' ? '<div class="nt"><span class="th">' + esc(z.threat) + '</span></div>' : '') + (typeof z.goal === 'string' ? '<div class="ng">' + esc(z.goal) + '</div>' : '') + '</div>').join('') + '</div>' : '') });
    }
    if (!I || !Array.isArray(I.zones)) return sheet({ title: region, icon: ic('route'), tabs: gt, body: '<p class="sub">Зоны и высадки появятся с ядром мира v0.3.</p>', foot });
    let h = '';
    // 1. цель — первой строкой; если она в соседнем въезде — кнопка туда
    if (qn) h += '<div class="goal qg"' + (qw && qw.group !== g ? ' data-act="open" data-arg="map-' + qw.group + '"' : ' data-act="why" data-arg="' + esc(qn.text + (qn.sub ? ' — ' + qn.sub : '')) + '"') + '><span class="gq">' + ic(qn.icon) + '</span><span><b>' + qn.text + '</b>' +
      (qw && qw.group !== g ? '<small>Это в другом месте: ' + mshort(qw.group) + ' ›</small>' : qn.sub ? '<small>' + qn.sub + '</small>' : '') + '</span></div>';
    const drops = I.drops || [{ index: 0, name: 'У ворот', open: true }], cur = I.drop || 0;
    const dropOf = zi => zi === 0 ? drops.find(d => d.index === 0) : zi === I.zones.length - 1 ? drops.find(d => d.index === 1) : null;
    const curD = drops.find(d => d.index === cur) || drops[0], curZ = cur === 0 ? 0 : I.zones.length - 1;
    // 2. выбранный въезд
    h += '<div class="pick"><span class="pk-ic">' + ic('truck') + '</span><span><b>Высадка: ' + (curD.name || I.zones[curZ].name) + '</b><small>' + I.zones[curZ].name + ' · пикап за <span class="nb">' + callTime(cur, curD) + '\u00a0с</span></small></span></div>';
    // одна метка нужной вещи: деталь цели, иначе первая недостающая
    const need = I.need || [], goalPart = qw && qw.group === g && (qw.part || qw.item), mark = goalPart || (need[0] && need[0].part);
    const key = !!(M.world && M.world.keys && M.world.keys.firepost), onSaw = g === 'sawmill', ds = I.door ? I.door.state : null;
    const doorZone = I.door ? (onSaw ? 0 : 1) : -1;
    const doorTx = onSaw ? { unseen: 'У входа в цех — пожарный пост. Что за решёткой?', locked: 'Пожарный пост заперт: за решёткой топор и журнал. Ключ — в диспетчерской депо.', haskey: 'Ключ дома! Постой 1,5 с у двери поста — откроется.', open: 'Пожарный пост открыт навсегда.' }[ds]
      : (key ? 'Ключ от поста уже дома.' : 'Диспетчерская в ремзоне: ключница, ключ от пожарного поста лесопилки.');
    const doorSt = onSaw ? (ds === 'open' ? 'open' : ds === 'haskey' ? 'key' : 'lock') : (key ? 'open' : 'key');
    // 3. участки от ворот вглубь: первый сразу под выбранным въездом (видно без прокрутки); выбранный узел — data-focus
    h += '<div class="route v4">';
    for (let zi = 0; zi < I.zones.length; zi++){
      const z = I.zones[zi], d = dropOf(zi), isCur = d && d.index === cur, boss = zi === I.zones.length - 1, qt = qw && qw.group === g && (qw.zone || 0) === zi;
      const parts = (z.parts || []).map(p => { const want = p === mark; return '<span class="lp' + (want ? ' want' : '') + '">' + ic(p) + (want ? '<em>нужно</em>' : '') + '</span>'; }).join('');
      const thr = typeof z.threat === 'string' ? '<span class="th">' + esc(z.threat) + '</span>' : (z.threats || (ZONE_THREAT[g] || [])[zi] || []).map(t => '<span class="th' + ((typeof ENEMIES !== 'undefined' && ENEMIES[t] && ENEMIES[t].boss) ? ' boss' : '') + '">' + ENAME(t) + '</span>').join('');
      const act = d ? (d.open ? 'setDrop' : 'why') : '', why = d && !d.open ? (d.why || (MAPS[g].boss && boss ? 'Пешком можно. Для въезда нужен трос Бригадира' : 'Высадка закрыта')) : '';
      const arg = d ? (d.open ? g + ':' + d.index : why) : '';
      h += '<div class="node v4' + (ZONE_ART[g] ? '' : ' art-' + g) + (isCur ? ' cur' : '') + (d && !d.open ? ' locked' : '') + (d ? ' drop' : '') + (qt ? ' qt' : '') + '"' + '' + (act ? ' data-act="' + act + '" data-arg="' + esc(arg) + '"' : '') + (ZONE_ART[g] ? ' style="background-image:linear-gradient(rgba(16,21,29,.35),rgba(16,21,29,.55) 45%,rgba(16,21,29,.86)),url(assets/ui/zone-' + g + '-' + zi + '.jpg)">' : '>') +
        '<div class="nh"><b>' + (zi + 1) + '</b><span>' + z.name + '</span>' + (boss && MAPS[g].boss ? '<span class="nboss">' + ic('skull') + '</span>' : '') + '</div>' +
        (typeof z.goal === 'string' && z.goal ? '<div class="ng">' + esc(z.goal) + '</div>' : '') + forkHtml(M, g, zi) +
        (thr && !(FORK[g] && FORK[g].zone === zi) ? '<div class="nt">' + thr + '</div>' : '') +   // на развилке угрозы уже названы в ветках

        '<div class="nl">' + (z.res || []).map(r => '<span class="lr">' + ic(r) + '</span>').join('') + parts + '</div>' +
        (d ? '<span class="pin' + (isCur ? ' on' : '') + (d.open ? '' : ' off') + '">' + (d.open ? ic('truck') : ic('lock')) + '<i>' + (isCur ? 'высадка · ' + callTime(d.index, d) + '\u00a0с' : d.open ? 'сюда · ' + callTime(d.index, d) + '\u00a0с' : 'пешком') + '</i></span>' : '') +
        (qt ? '<span class="nq">' + ic(qn.icon) + '<i>цель</i></span>' : '') +
        (zi === doorZone ? '<span class="ndoor ' + doorSt + '" data-act="why" data-arg="' + esc(doorTx || '') + '">' + ic(onSaw ? 'door' : 'key_firepost') + '</span>' : '') +
        (d && !d.open ? '<div class="nwhy">' + esc(why) + '</div>' : '') +
        '</div>';
    }
    h += '</div>';
    // 4. путь домой
    // короткий путь (лоток / дрезина): ядро отмечает I.shortcut после первого проезда — «Путь знаком»
    const ways = [{ t: 'Пикап у ворот — встань на площадку' }].concat((MAPS[g].shortcuts || []).map((sc, i) => ({ t: (HOME_WAY_OF[g] && HOME_WAY_OF[g][sc.kind]) || HOME_WAY[sc.kind] || (sc.kind + ' домой'), known: i === 0 && !!I.shortcut })));
    h += '<div class="sect">Обратно</div><div class="homeway">' + ways.map(w => '<span' + (w.known ? ' class="known"' : '') + '>' + ic('truck') + '<i>' + w.t + '</i>' + (w.known ? '<em>✓ Путь знаком</em>' : '') + '</span>').join('') + '</div>';
    return sheet({ title: region, icon: ic('route'), tabs: gt, body: h, foot });
  }
  // с чем еду: оружие, два приёма, оснастка, расходники — тап открывает комплект поверх карты и возвращает сюда же
  function loadStrip(M){
    const L = M.loadout || {}, w = L.weapon || 'bat', gr = L.gear, cons = L.cons || [];
    const sk = skillsOn(M, w);
    const slot = (id, kind, empty) => '<span class="ls' + (id ? '' : ' empty') + '">' + (id ? UI.art(id, { size: 'xs', kind }) : '<span class="art xs">' + empty + '</span>') + '</span>';
    return '<div class="lstrip" data-act="kit"><span class="pl">С собой</span>' + slot(w, 'weapon') + (sk.length ? '<span class="lsk">' + sk.map(o => '<span>' + esc(o.name) + '</span>').join('') + '</span>' : '') + slot(gr, 'gear', '—') + (M.made && M.made.pulse ? '<span class="ls' + ((M.ammo || 0) > 0 ? '' : ' empty spent') + '">' + UI.art('pulse', { size: 'xs', kind: 'weapon' }) + '<b>' + (M.ammo || 0) + '</b></span>' : '') + (cons.length ? cons.map(c => ((M.cons || {})[c] || 0) > 0 ? slot(c, 'recipe') : '<span class="ls empty spent" title="' + esc(nm(c)) + ' — закончился"><span class="art xs">' + UI.icon(c) + '</span><b>0</b></span>').join('') : '') + '<span class="go">›</span></div>';
  }
  function skillsOn(M, w){ const l = typeof Pact !== 'undefined' ? Pact.skills(M, w) : []; return (l || []).filter(o => o.on); }

  // --- итог рейда (§6 «Первым показывать, что изменилось»): сначала новое навсегда и следующее действие, потом добыча;
  // при гибели — что потеряно и где искать, рядом — что сохранено, кнопка «Повторить». Пример (preview) помечен. ---
  const UNLOCK_OF = { axehead: 'axe', pneumo: 'nailer', disc: 'disc', coil: 'coil' };   // запасной путь: старое ядро не отдаёт unlocked
  const TROPHY = { cable: ['Трос Бригадира', 'Боковые въезды открыты: высадка у площадки'], suspension: ['Подвеска Вожатого', 'Пикап выдержит дорогу: открыта Промзона. Пригород остаётся — вернуться можно всегда'] };
  const PLACE_OF_KEY = 'Диспетчерская · ремзона депо';
  function equipBtn(M, id){
    const o = call('loadoutOptions', {}, M) || {}, isW = !!(tbl('WEAPONS') || {})[id], L = M.loadout || {};
    const avail = [].concat(isW ? o.weapons || o.weapon || [] : o.gear || []).some(x => (x.id || x) === id);
    if ((isW ? L.weapon : L.gear) === id) return stamp(isW ? 'В руке' : 'В рюкзаке');
    return avail ? btn('equip', id, isW ? 'Взять в руку' : 'Взять с собой', 'small green') : '';   // название вещи — в заголовке карточки
  }
  function resultScreen(sum){
    const won = sum.outcome === 'won', M = G.M;
    const grp = sum.group || sum.mapId, gname = MAPS[grp] ? MAPS[grp].name : '';
    const tm = Math.floor((sum.t || 0) / 60) + ':' + String(Math.floor((sum.t || 0) % 60)).padStart(2, '0');
    let h = (sum.preview ? '<div class="why prev"><span>Пример итога для проверки экрана — это не ваша вылазка</span></div>' : '') +
      '<div class="stats"><span class="tag">' + gname + (sum.depth != null ? ' · глубина ' + (sum.depth + 1) : '') + '</span><span class="tag">⏱ ' + tm + '</span><span class="tag">' + ic('skull') + (sum.kills || 0) + '</span></div>';
    const parts = sum.parts || (sum.uniq ? [sum.uniq] : []), lostParts = sum.lostParts || (sum.lostUniq ? [sum.lostUniq] : []);
    // 1. новое навсегда — с действием
    const news = [];
    const unl = Array.isArray(sum.unlocked) ? sum.unlocked.slice() : parts.map(p => UNLOCK_OF[p]).filter(id => id && call('isMade', false, M, id));
    for (const id of unl) news.push(id === 'pulse'
      ? { icon: 'pulse', kind: 'weapon', name: 'Импульсник', line: 'Открыт навсегда. Доп. слот поверх оружия: кнопка огня справа, заряды тратятся только при выстреле.', act: stamp('Всегда с собой'), key: 'unl:pulse' }
      : { icon: id, kind: (tbl('WEAPONS') || {})[id] ? 'weapon' : 'gear', name: short(id), line: 'Открыто навсегда. Можно брать в каждую поездку.', act: equipBtn(M, id), key: 'unl:' + id });
    if (won && sum.ammoGained > 0) news.push({ icon: 'ammo', kind: 'part', name: 'Заряды +' + sum.ammoGained, line: 'Запас дома: ' + ((M.ammo != null ? M.ammo : '') + '') + (sum.ammoSpent > 0 ? ' · потрачено в пути ' + sum.ammoSpent : ''), key: 'ammo' });
    if (sum.key) news.push({ icon: 'key_firepost', name: 'Ключ дома · пост доступен', line: 'Пожарный пост лесопилки: топор и журнал частот' });
    // новый приём за мастерство (ядро пишет в notes «Новый приём · Имя») — наверх, с переходом к паре
    for (const n of sum.notes || []){ const m = /^Новый приём · (.+)$/.exec(n); if (m) news.unshift({ icon: (M.loadout && M.loadout.weapon) || 'axe', kind: 'weapon', name: 'Новый приём · ' + m[1], line: 'Открыт навсегда. Поставь в пару — у рации или в «С собой».', act: btn('kit', null, 'К приёмам', 'small teal'), key: 'skill:' + m[1] }); }
    // трофей — одна карточка (трос сам по себе и есть новая высадка: без отдельной «Новой высадки» и без заметки)
    if (sum.trophy){ const t = TROPHY[sum.trophy] || [nm(sum.trophy), '']; news.push({ icon: sum.trophy === 'cable' ? 'route' : 'truck', name: t[0], line: t[1] }); }
    else if (sum.newDrop !== null && sum.newDrop !== undefined) news.push({ icon: 'drop', name: 'Новая высадка!', line: 'Следующий рейд можно начать глубже' });
    for (const d of sum.doorOpened || []) news.push({ icon: 'door', name: 'Дверь открыта навсегда', line: d === 'firepost' ? 'Пожарный пост лесопилки' : d });
    if (sum.contact) news.push({ icon: sum.contact, name: 'Новая частота: ' + nm(sum.contact), line: 'Дома выйдет на связь по рации' });
    for (const p of parts) if (!UNLOCK_OF[p] || !unl.includes(UNLOCK_OF[p])) news.push({ icon: p, name: nm(p), line: unl.length || !UNLOCK_OF[p] ? 'Повтор — пойдёт на сырьё' : (Array.isArray(sum.unlocked) ? 'Деталь дома' : 'Деталь дома — на верстаке') });
    for (const b of sum.blueprints || []) news.push({ icon: b, name: 'Чертёж: ' + nm(b), line: 'Изучи на верстаке' });
    if (news.length) h += '<div class="sect">' + (won ? 'Теперь ваше' : 'Сохранено') + '</div>' + news.map(q => icard(Object.assign({ r: 'gold', cls: 'rare', full: true }, q))).join('');
    // выбор награды за повторного босса (§9 этап 3: chooseBossReward)
    // до выбора — два варианта по половине ряда с полным текстом; после — одна статичная строка (выбор берём и из квитанции ядра:
    // повторное открытие итога не возвращает к выбору)
    const rec = M.receipts && sum.raidId != null ? M.receipts[sum.raidId] : null, bossCh = sum.rewardChoice || (rec && rec.rewardChoice) || null;
    const bossOpen = won && Array.isArray(sum.rewardOptions) && sum.rewardOptions.length > 0 && !bossCh;
    const resName = r => lower(RES[r] ? RES[r].name : nm(r));
    if (bossOpen)
      h += '<div class="bosspick" id="bossPick"><div class="sect">Награда за босса · выбери одну</div><div class="tiles t2 brw">' + sum.rewardOptions.map(r => '<div class="tile" data-act="bossReward" data-arg="' + esc(sum.raidId + ':' + r) + '">' + UI.art(r, { size: 'sm' }) + '<span class="tn">+' + (sum.rewardAmount || '') + ' ' + resName(r) + '</span></div>').join('') + '</div></div>';
    else if (won && bossCh) h += '<div class="bossdone">' + ic(bossCh) + '<span>Награда за босса · <b>+' + (sum.rewardAmount || (rec && rec.rewardAmount) || '') + ' ' + resName(bossCh) + '</b></span></div>';
    // награды целей, выданные этой вылазкой
    const rw = (sum.rewards || []).filter(x => x && x.id !== 'bossPick' && x.reward && Object.keys(x.reward).length);   // выбор за босса — своей строкой выше
    if (rw.length) h += '<div class="sect">За цели</div><div class="loot">' + rw.map(x => Object.keys(x.reward).map((r, i) => '<span class="lt" style="--i:' + i + '">' + UI.art(r === 'tokens' ? 'token' : r, { size: 'sm' }) + '<b class="num">+' + x.reward[r] + '</b></span>').join('')).join('') + '</div>';
    // 2. добыча
    const g = sum.gained || {}, l = sum.lost || {};
    const gl = Object.keys(g).filter(r => g[r] > 0), ll = Object.keys(l).filter(r => l[r] > 0);
    if (gl.length) h += '<div class="sect">Добыча</div><div class="loot">' + gl.map((r, i) => '<span class="lt" style="--i:' + i + '">' + UI.art(r, { size: 'sm' }) + '<b class="num" data-count="' + g[r] + '" data-pre="+">+' + g[r] + '</b></span>').join('') + '</div>';
    // 3. потери: что, где искать; при гибели — что сохранено
    if (!won){
      const lostK = sum.lostKey, lostT = sum.lostTrophy;
      if (lostK || lostT || lostParts.length || ll.length || sum.lostPulse || sum.ammoLost > 0){
        h += '<div class="lost"><div class="lh">Потеряно</div>' +
          (lostK ? '<div class="lrow big">' + ic('key_firepost') + '<span><b>Ключ потерян</b><small>ищи там же: ' + PLACE_OF_KEY + '</small></span></div>' : '') +
          (lostT ? '<div class="lrow big">' + ic(lostT === 'cable' ? 'route' : 'truck') + '<span><b>' + (TROPHY[lostT] || [nm(lostT)])[0] + ' потерян</b><small>босс отдаст снова — гарантия сохранена</small></span></div>' : '') +
          (lostParts.length ? '<div class="lrow big">' + lostParts.map(p => ic(p)).join('') + '<span><b>' + lostParts.map(p => nm(p)).join(', ') + '</b><small>доставка ещё гарантирована — та же точка</small></span></div>' : '') +
          (sum.lostPulse ? '<div class="lrow big">' + ic('pulse') + '<span><b>Импульсник потерян</b><small>гараж Промзоны отдаст снова</small></span></div>' : '') +
          (sum.ammoLost > 0 ? '<div class="lrow">' + '<span class="ci plain">' + ic('ammo') + sum.ammoLost + '</span><span class="ln">невывезенные заряды</span></div>' : '') +
          (ll.length ? '<div class="lrow">' + ll.map(r => '<span class="ci plain">' + ic(r) + l[r] + '</span>').join('') + '<span class="ln">груз остался за воротами</span></div>' : '') + '</div>';
      }
      const L = M.loadout || {}, w = L.weapon || 'bat', sk = (L.skills && (L.skills[w] || L.skills)) || [];
      const skN = (Array.isArray(sk) ? sk : []).map(id => (typeof Game !== 'undefined' && Game.skillName ? Game.skillName(id) : id));
      h += '<div class="kept">' + UI.art(w, { size: 'sm', kind: 'weapon' }) + '<span><b>Сохранено · ' + lower(nm(w)) + (skN.length ? ' и приёмы' : '') + '</b><small>' + (skN.length ? skN.join(' + ') + ' · ' : '') + 'постройки, склад, открытые двери</small></span></div>';
    } else if (ll.length) h += '<div class="lost"><div class="lrow">' + ll.map(r => '<span class="ci plain">' + ic(r) + l[r] + '</span>').join('') + '<span class="ln">не поместилось</span></div></div>';
    const temps = sum.temporary || sum.temporaryLocal || [];
    if (temps.length) h += '<p class="sub tmpnote">' + temps.map(t => ic(t)).join('') + ' Только в этой вылазке · ' + temps.map(t => nm(t)).join(', ') + '</p>';
    if (!gl.length && !news.length && !ll.length && !lostParts.length && !sum.lostKey && won) h += '<p class="sub" style="margin-top:12px">Кузов пустой</p>';
    // §3 стр. 18: был обмен при полной сумке — одна короткая подсказка о следующем улучшении рюкзака (верстак · герой)
    if (sum.bagTip && sum.bagTip.text) h += '<p class="sub bagtip" data-act="why" data-arg="' + esc('Верстак → Герой: ' + sum.bagTip.text.replace(/^Рюкзак был полон · /, '')) + '">' + ic(sum.bagTip.icon || 'rack') + '<span>' + esc(sum.bagTip.text) + '</span></p>';
    // 4. следующая цель — уже с учётом выданного
    const notes = (sum.notes || []).filter(n => !/Ключ доставлен|Ключ дома|Ключ потерян|Журнал частот доставлен|глубокая высадка|Трос доставлен|Подвеска доставлена|Новый приём/.test(n)).slice(0, 1);
    for (const n of notes) h += '<p class="sub note">' + n + '</p>';
    const next = typeof Pact !== 'undefined' ? Pact.activeGoal(M) : null, qn = !next && call('questNow', null, M);
    const nx = next || (qn ? { text: qn.text, sub: qn.sub, icon: qn.icon } : (call('goals', [], M) || [])[0]);
    if (nx) h += '<div class="goal next' + (nx.icon ? ' qg' : '') + '" data-act="why" data-arg="' + esc(nx.text + (nx.sub || nx.where ? ' · ' + (nx.sub || nx.where) : '')) + '">' + (nx.icon ? '<span class="gq">' + ic(nx.icon) + '</span>' : '<span class="gi"></span>') + '<span><b>Дальше:</b> ' + nx.text + ((nx.sub || (typeof nx.where === 'string' && nx.where)) ? '<small>' + (nx.sub || nx.where) + '</small>' : '') + '</span></div>';
    else if (sum.buildHint) h += '<p class="sub">' + sum.buildHint + '</p>';
    // одно следующее действие в подвале: после троса — сразу с бокового въезда; с ключом — к посту; иначе домой
    const dropI = sum.newDrop !== null && sum.newDrop !== undefined ? sum.newDrop : sum.trophy === 'cable' ? 1 : null;
    const nextBtn = !won ? btn('retry', grp, 'Повторить', 'teal big fit')
      : sum.trophy === 'cable' && dropI !== null ? btn('retry', grp + ':' + dropI, 'Ехать сбоку', 'teal big fit')
      : sum.trophy === 'suspension' && MAPS.industry ? btn('toPlace', 'industry', 'В Промзону', 'teal big fit')
      : sum.key ? btn('toPlace', 'sawmill', 'К посту', 'teal big fit') : '';
    // награда не выбрана — вместо «Домой» «К награде» (прокрутка и подсветка выбора): уйти и навсегда пропустить нельзя случайно
    const foot = bossOpen ? btn('toBossPick', null, 'К награде', 'teal big fit')
      : nextBtn ? btn('home', null, 'Домой', 'steel back') + nextBtn : btn('home', null, 'Домой', 'green big');
    return sheet({ title: won ? 'Вывезли!' : 'Не дошёл', plq: won ? 'gold' : 'red', icon: won ? ic('truck') : ic('skull'), body: h, foot });
  }

  // --- цели (§8): все семь строк ядра goalList; любую незакрытую можно сделать текущей (selectGoal) — тап по табличке во дворе ---
  function goalsScreen(M){
    const l = typeof Pact !== 'undefined' ? Pact.goals(M) : [];
    if (!l.length) return sheet({ title: 'Цели', icon: ic('route'), body: nometa('Список целей') });
    const left = l.filter(g => !g.done).length;
    const row = g => '<div class="grow' + (g.done ? ' done' : '') + (g.active ? ' on' : '') + '" data-act="' + (g.done ? 'why' : g.active ? 'close' : 'pickGoal') + '" data-arg="' + esc(g.done ? 'Уже сделано' : g.id) + '">' +
      '<span class="gq">' + ic(g.icon || 'route') + '</span><span class="gt"><b>' + esc(g.text) + '</b><small>' + esc(g.sub || '') + '</small>' +
      (!g.done && g.need > 1 ? '<span class="gbar"><i style="width:' + Math.round(Math.min(1, g.have / g.need) * 100) + '%"></i><em>' + Math.min(g.have, g.need) + '/' + g.need + '</em></span>' : '') + '</span>' +
      '<span class="gs">' + (g.done ? '<span class="ok"></span>' : g.active ? '<span class="skon">сейчас</span>' : '<span class="btn small green">Вести</span>') + '</span></div>';
    // порядок: текущая → ещё доступные → выполненные внизу (на 320×568 текущая видна сразу)
    const ord = l.filter(g => g.active && !g.done).concat(l.filter(g => !g.active && !g.done), l.filter(g => g.done));
    // все семь закрыты: новых заданий нет — рекомендация свободной вылазки (та же, что на табличке и у ворот)
    const fg = !left && typeof freeGoal === 'function' ? freeGoal() : null;
    const head = fg ? '<div class="grow on free" data-act="close"><span class="gq">' + ic(fg.icon) + '</span><span class="gt"><b>' + esc(fg.text) + '</b><small>' + esc(fg.sub) + ' · ворота поведут туда</small></span><span class="gs"><span class="skon">дальше</span></span></div>' : '';
    return sheet({ title: 'Цели', icon: ic('route'), body: '<p class="skhint">' + (left ? 'Сделано ' + (l.length - left) + ' из ' + l.length + '. Выбери, к какой идём — табличка, кнопка и ворота поведут туда.' : 'Все ' + l.length + ' целей выполнены. Новых заданий нет — свободные вылазки.') + '</p><div class="goals v4">' + head + ord.map(row).join('') + '</div>', foot: btn('close', null, 'Назад', 'steel') });
  }

  // --- маршрутизация экранов ---
  const SCREENS = { radio: 1, 'bench-bp': 1, 'bench-make': 1, 'bench-start': 1, hero: 1, stand: 1, lab: 1, kit: 1, goals: 1 };
  function isScreen(name){ return !!SCREENS[name] || /^radio-/.test(name) || /^map-/.test(name); }
  function render(name, M){ const h = render_(name, M); S.flash = null; return h; }   // вспышка покупки — на одну перерисовку
  function render_(name, M){
    if (name === 'radio') return radioScreen(M);
    if (name.startsWith('radio-')) return contactScreen(M, name.slice(6));
    if (name === 'bench-bp') return benchBp(M);
    if (name === 'bench-make') return benchMake(M);
    if (name === 'bench-start') return benchStart(M);
    if (name === 'kit') return kitScreen(M);
    if (name === 'goals') return goalsScreen(M);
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
        const [cid, r, d] = p, k = 'q.' + cid + '.' + r, have = availOf(M, r);
        S.qty[k] = d === 'all' ? have : Math.max(0, Math.min(have, (S.qty[k] || 0) + (+d || 0)));
        return { ok: true, quiet: true };
      }
      case 'sellSel': { const [cid, r] = p; S.sellSel[cid] = r; return { ok: true, quiet: true }; }
      case 'sell': {
        const [cid, r] = p, k = 'q.' + cid + '.' + r, q = S.qty[k] || 0;
        if (!has('sell')) return { ok: false, msg: 'Торговля — с ядром меты v0.3' };
        const got = call('sell', 0, M, cid, r, q);
        if (!ok(got)) return { ok: false, msg: reasonOf(got, 'Не продаётся') };
        S.qty[k] = Math.min(S.qty[k], availOf(M, r));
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
      case 'cancelOrder': {
        const r = call('cancelOrder', false, M, s);
        return ok(r) ? { ok: true, msg: 'Заказ отменён', log: ['orderCancel', s] } : { ok: false, msg: reasonOf(r, 'Отменить нельзя') };
      }
      case 'sample': {
        const r = call('takeSample', false, M);
        return ok(r) ? (S.flash = 'sample', { ok: true, msg: UI.icon('stim') + ' Проба — в расходниках на старт', log: ['sample', 'stim'], sfx: 'brew' }) : { ok: false, msg: reasonOf(r, 'Проба уже взята') };
      }
      case 'craftEquip': {
        const r = call('craftAndEquip', false, M, s);
        return ok(r) ? (S.flash = s, { ok: true, msg: nm(s) + ' — сварено и взято с собой', log: ['craftEquip', s], sfx: 'brew' }) : { ok: false, msg: reasonOf(r, lackText(M, ((call('labRecipes', [], M) || []).find(q => q.id === s) || {}).cost) || 'Места для расходников нет') };
      }
      case 'skill': {   // пара приёмов: w:id — взять в свободное место; w:id:out — поставить вместо out (явная замена)
        const [w, id, out] = p, l = (typeof Pact !== 'undefined' ? Pact.skills(M, w) : []) || [], on = l.filter(q => q.on).map(q => q.id);
        const next = out ? on.map(x => x === out ? id : x) : on.includes(id) ? on.filter(x => x !== id) : on.concat([id]).slice(-2);
        const r = typeof Pact !== 'undefined' && Pact.setSkills(M, w, next), nmS = x => ((l.find(q => q.id === x) || {}).name || x);
        return r ? { ok: true, msg: 'В паре: ' + next.map(nmS).join(' + '), log: ['skills', w + ' ' + next.join('+')], sfx: 'tick' } : { ok: false, msg: 'Эти приёмы вместе не работают' };
      }
      case 'tryMod': { S.tryMod = S.tryMod === s ? null : s; return { ok: true, quiet: true, log: ['tryMod', s + (S.tryMod ? ' open' : ' close')], sfx: 'latch' }; }
      case 'pickGoal': {
        const g = (typeof Pact !== 'undefined' ? Pact.goals(M) : []).find(q => q.id === s);
        const r = typeof Pact !== 'undefined' && Pact.selectGoal(M, s);
        return r ? { ok: true, close: true, msg: 'Цель: ' + (g ? g.text : s), log: ['goalPick', s], sfx: 'tick' } : { ok: false, msg: 'Эту цель не выбрать' };
      }
      case 'bossReward': {
        const [rid, res] = p; if (!has('chooseBossReward')) return { ok: false, msg: 'Выбор награды — с новым ядром' };
        const r = call('chooseBossReward', false, M, +rid, res);
        if (ok(r) && typeof G !== 'undefined' && G.result){ G.result.rewardChoice = res; }
        return ok(r) ? { ok: true, msg: '+' + ((G.result && G.result.rewardAmount) || '') + ' ' + UI.icon(res), log: ['bossReward', rid + ' ' + res], sfx: 'coins' } : { ok: false, msg: reasonOf(r, 'Награда уже выбрана') };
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
