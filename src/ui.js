'use strict';
// ui.js — DOM-слой поверх сцены (PROTO-BASE §9): HUD рейда и фермы, края экрана (угроза, сторона машины, добыча),
// подписи в мире, всплывающие числа, тосты и карточки-оверлеи. Действия кнопок уходят в Game.act(act, arg).
const UCFG = {
  EDGE_PAD: 24,        // отступ указателей от края кадра, px
  THREAT_R: 15,        // зомби дальше не показываются на краю, м
  THREAT_SECTORS: 12,  // секторов для указателей угрозы
  FLOAT_S: 0.9,        // сколько живёт всплывающая надпись, с
  TOAST_MS: 2200,      // тост
};
const ICON_IDS = ['bat', 'disc', 'coil', 'nailgun', 'spring', 'washer', 'lamp', 'alarm', 'wood', 'metal', 'ration', 'rack',   // есть PNG в assets/icons
  'cloth', 'bolts', 'elec', 'token', 'pneumo', 'axehead', 'axe', 'nailer', 'key_firepost', 'freqlog', 'firebomb', 'stim', 'marta', 'doc', 'jacket',
  'mod_mag', 'mod_nails', 'mod_stone', 'mod_tape', 'mod_weight'];
// синонимы: id в игре → файл иконки
const ICON_ALIAS = { coat: 'jacket', slot_grip: 'mod_tape', slot_haft: 'mod_tape', slot_head: 'mod_nails', slot_blade: 'mod_stone', slot_mag: 'mod_mag', slot_barrel: 'mod_weight', tokens: 'token' };
// Иконки v0.3, которых ещё нет файлом (делает ведущий): читаемая заглушка — цвет и простой знак на плашке.
// Появился PNG — id добавить в ICON_IDS, заглушка уйдёт сама.
const ICON_STUB = {
  cloth: ['#5f87a8', '<path d="M11 13h18l-3 15H14z" fill="#cfe0ee"/><path d="M11 13l9 4 9-4" stroke="#2b2219" stroke-width="2" fill="none"/>'],
  bolts: ['#8d949b', '<polygon points="20,9 29,14 29,24 20,29 11,24 11,14" fill="#d6dbe0" stroke="#2b2219" stroke-width="2"/><circle cx="20" cy="19" r="4" fill="#5f6870"/>'],
  elec: ['#d9a12c', '<path d="M22 7l-9 15h6l-3 11 11-16h-7z" fill="#fff4c2" stroke="#2b2219" stroke-width="2" stroke-linejoin="round"/>'],
  token: ['#b8862f', '<circle cx="20" cy="20" r="11" fill="#f0c45a" stroke="#2b2219" stroke-width="2.5"/><text x="20" y="25" font-size="13" font-weight="900" text-anchor="middle" font-family="sans-serif" fill="#7a5418">Ж</text>'],
  pneumo: ['#3d6a4a', '<rect x="11" y="12" width="18" height="14" rx="3" fill="#9fd0a8" stroke="#2b2219" stroke-width="2"/><circle cx="16" cy="19" r="3" fill="#2b2219"/><rect x="25" y="9" width="4" height="6" fill="#cfd3d6"/>'],
  axehead: ['#b8432f', '<path d="M12 11c8 0 14 4 15 10l-15 2z" fill="#e8eef2" stroke="#2b2219" stroke-width="2"/><rect x="18" y="20" width="4" height="12" fill="#8a5a32"/>'],
  axe: ['#b8432f', '<rect x="19" y="10" width="3.5" height="22" fill="#8a5a32" stroke="#2b2219" stroke-width="1.5"/><path d="M22 10c6 0 9 3 9 8h-9z" fill="#e8eef2" stroke="#2b2219" stroke-width="2"/>'],
  nailer: ['#e08a2a', '<rect x="9" y="14" width="20" height="8" rx="2" fill="#ffd08a" stroke="#2b2219" stroke-width="2"/><rect x="13" y="21" width="5" height="10" fill="#3a3a3a"/><rect x="29" y="16" width="4" height="4" fill="#cfd3d6"/>'],
  key_firepost: ['#c43c32', '<circle cx="15" cy="20" r="5" fill="none" stroke="#ffd04a" stroke-width="3"/><path d="M20 20h12M28 20v5M32 20v4" stroke="#ffd04a" stroke-width="3"/>'],
  freqlog: ['#6a5a8a', '<rect x="12" y="9" width="16" height="22" rx="2" fill="#efe4c8" stroke="#2b2219" stroke-width="2"/><path d="M15 15h10M15 19h10M15 23h6" stroke="#6a5a8a" stroke-width="2"/>'],
  firebomb: ['#d4503a', '<rect x="16" y="9" width="8" height="5" fill="#cfd3d6"/><path d="M14 14h12l2 16H12z" fill="#ffb06a" stroke="#2b2219" stroke-width="2"/><path d="M20 4c2 3-2 3 0 5" stroke="#ffd04a" stroke-width="2" fill="none"/>'],
  stim: ['#2aa39a', '<rect x="11" y="17" width="16" height="6" rx="2" fill="#bff0e8" stroke="#2b2219" stroke-width="2"/><path d="M27 20h5M8 20h3" stroke="#2b2219" stroke-width="2"/><rect x="14" y="18" width="6" height="4" fill="#d4503a"/>'],
  marta: ['#d59b4d', '<circle cx="20" cy="16" r="6" fill="#f4d3b0" stroke="#2b2219" stroke-width="2"/><path d="M9 32c2-7 20-7 22 0z" fill="#7d9a86" stroke="#2b2219" stroke-width="2"/><path d="M13 13c2-6 12-6 14 0" fill="#9c6a3a"/>'],
  doc: ['#5f87a8', '<circle cx="20" cy="16" r="6" fill="#f4d3b0" stroke="#2b2219" stroke-width="2"/><path d="M9 32c2-7 20-7 22 0z" fill="#f4f4f4" stroke="#2b2219" stroke-width="2"/><rect x="15" y="14" width="10" height="3" fill="#2b2219"/>'],
  radio: ['#7d858c', '<rect x="9" y="15" width="22" height="14" rx="2" fill="#c9b58f" stroke="#2b2219" stroke-width="2"/><circle cx="15" cy="22" r="3.5" fill="#2b2219"/><path d="M26 15l4-9" stroke="#2b2219" stroke-width="2"/>'],
  stand: ['#8a5a32', '<rect x="10" y="9" width="20" height="22" rx="2" fill="#d59b4d" stroke="#2b2219" stroke-width="2"/><path d="M14 14l12 12M26 14L14 26" stroke="#5f6870" stroke-width="3"/>'],
  lab: ['#3d6a4a', '<path d="M17 9h6v7l6 13H11l6-13z" fill="#bff0c4" stroke="#2b2219" stroke-width="2"/><path d="M13 25h14" stroke="#2aa39a" stroke-width="3"/>'],
  frame: ['#6d6f73', '<rect x="11" y="9" width="18" height="22" rx="2" fill="none" stroke="#e8eef2" stroke-width="3"/><path d="M11 16h18M11 23h18" stroke="#e8eef2" stroke-width="2"/>'],
  straps: ['#7b5a3b', '<path d="M10 14h20M10 20h20M10 26h20" stroke="#d59b4d" stroke-width="3"/><rect x="17" y="11" width="6" height="18" fill="none" stroke="#2b2219" stroke-width="2"/>'],
  coat: ['#5f6b7d', '<path d="M12 11l5-2h6l5 2 2 20H10z" fill="#9aa8bb" stroke="#2b2219" stroke-width="2"/><path d="M14 17h12M14 22h12M14 27h12" stroke="#5f6b7d" stroke-width="1.5"/>'],
  guards: ['#5f6870', '<path d="M13 10h14v14c0 4-3 7-7 7s-7-3-7-7z" fill="#cfd3d6" stroke="#2b2219" stroke-width="2"/><path d="M20 12v17" stroke="#8d949b" stroke-width="2"/>'],
  drop: ['#2aa39a', '<path d="M20 8c-6 0-9 5-9 9 0 6 9 15 9 15s9-9 9-15c0-4-3-9-9-9z" fill="#fff" stroke="#2b2219" stroke-width="2"/><circle cx="20" cy="17" r="3" fill="#2aa39a"/>'],
};
function iconStub(id){
  const st = ICON_STUB[id] || (/^slot_/.test(id) ? ['#9aa4ad', '<circle cx="20" cy="20" r="8" fill="#e8eef2" stroke="#2b2219" stroke-width="2"/><path d="M20 12v16M12 20h16" stroke="#2b2219" stroke-width="2"/>'] : null);
  if (st) return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="8" fill="' + st[0] + '" stroke="#2b2219" stroke-width="2.5"/>' + st[1] + '</svg>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect x="6" y="6" width="28" height="28" rx="6" fill="#d04cc0" stroke="#2b2219" stroke-width="3"/><text x="20" y="27" font-size="18" text-anchor="middle" font-family="sans-serif" fill="#fff">?</text></svg>';
}
function icon(id, cls){
  if (ICON_ALIAS[id]) id = ICON_ALIAS[id];
  if (ICON_IDS.includes(id)) return '<img src="assets/icons/' + id + '.png" alt="" draggable="false"' + (cls ? ' class="' + cls + '"' : '') + '>';
  return '<img alt="" draggable="false" class="' + (cls || '') + '" src="data:image/svg+xml,' + encodeURIComponent(iconStub(id)) + '">';
}
const GEAR_SVG = '<svg viewBox="0 0 24 24" width="24" height="24"><path fill="#2b2219" d="M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.6 7.6 0 0 0-1.7-1L15 3h-4l-.4 2.9a7.6 7.6 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1L11 21h4l.4-2.9c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>';
const nameOf = id => (ITEMS[id] && ITEMS[id].name) || (RES[id] && RES[id].name) || id;

const UI = (() => {
  let frame, layer, hud, card, overlay, toastEl, vig, fadeEl;
  let mode = '', bagBtn = null, rationEl = null, hintEl = null, truckEl = null, loadEl = null;
  const cache = {};
  const edges = [], labels = [], floats = [];

  function init(){
    frame = document.getElementById('frame'); layer = document.getElementById('layer'); hud = document.getElementById('hud');
    card = document.getElementById('card'); overlay = document.getElementById('overlay'); toastEl = document.getElementById('toast');
    vig = document.getElementById('vig'); fadeEl = document.getElementById('fade');
    card.addEventListener('click', e => { if (drag.moved){ drag.moved = false; return; } const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; Game.act(b.dataset.act, b.dataset.arg); });
    // перекладка в рюкзаке: тянешь вещь — под пальцем призрак, клетки под фигурой подсвечены; отпустил — bagMove ядра
    card.addEventListener('pointerdown', dragStart);
    card.addEventListener('pointermove', dragMove);
    card.addEventListener('pointerup', dragEnd);
    card.addEventListener('pointercancel', dragCancel);
    hud.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) Game.act(b.dataset.act, b.dataset.arg); });
    // кнопки поверх игрового поля
    bagBtn = el('button', 'btn-round', frame); bagBtn.id = 'bagBtn'; bagBtn.dataset.act = 'bag'; bagBtn.addEventListener('click', () => Game.act('bag'));
    rationEl = el('div', 'chip', frame); rationEl.id = 'ration';
    hintEl = el('div', 'hint', frame);
    truckEl = el('div', 'truckbar', frame); truckEl.innerHTML = '<span>Заводим…</span><div class="bar"><i></i></div>';
    loadEl = el('div', 'loadbar', frame); loadEl.style.display = 'none'; loadEl.innerHTML = '<span>Погрузка</span><div class="bar"><i></i></div>';
    for (let i = 0; i < UCFG.THREAT_SECTORS; i++) edges.push(el('div', 'edge threat', layer));
    edges.truck = el('div', 'edge truck', layer); edges.truck.innerHTML = truckSvg();
    edges.loot = [0, 1, 2].map(() => el('div', 'edge loot', layer));
    edges.warn = [0, 1, 2].map(() => el('div', 'edge threat warn', layer));
  }
  function el(tag, cls, parent){ const e = document.createElement(tag); e.className = cls; if (parent === layer) e.style.display = 'none'; parent.appendChild(e); return e; }
  function truckSvg(){ return '<svg viewBox="0 0 40 26" width="28" height="20"><rect x="1" y="9" width="24" height="10" rx="2" fill="#fff"/><rect x="16" y="3" width="12" height="16" rx="2" fill="#f1e7d2"/><rect x="27" y="10" width="11" height="9" rx="2" fill="#f1e7d2"/><circle cx="9" cy="21" r="4" fill="#2b2219"/><circle cx="31" cy="21" r="4" fill="#2b2219"/></svg>'; }
  function set(e, key, html){ if (cache[key] !== html){ cache[key] = html; e.innerHTML = html; } }
  function show(e, on){ const v = on ? '' : 'none'; if (e.style.display !== v) e.style.display = v; }

  // --- режимы HUD ---
  function setMode(m){
    if (mode === m) return; mode = m; for (const k in cache) delete cache[k];
    if (m === 'raid'){
      hud.innerHTML = '<div class="col"><div class="bar hp" id="hpBar"><i></i><b></b></div><div style="display:flex;gap:6px;align-items:center"><div class="bar xp" id="xpBar" style="width:118px"><i></i></div><span class="lvl" id="lvl"></span></div><div class="chips" id="cargo"></div></div>' +
        '<div class="spacer"></div><div class="timer" id="timer"></div><div class="spacer"></div><button class="btn-round" data-act="settings">' + GEAR_SVG + '</button>';
    } else if (m === 'farm'){
      hud.innerHTML = '<div class="col" style="flex:1;min-width:0"><div class="chips store" id="store"></div></div><button class="btn-round" data-act="settings">' + GEAR_SVG + '</button>';
    } else hud.innerHTML = '';
    show(bagBtn, m === 'raid'); show(rationEl, m === 'raid' || m === 'farm'); show(truckEl, false); show(loadEl, false);
    hint('');
    for (const e of edges) show(e, false); show(edges.truck, false); for (const e of edges.loot) show(e, false); for (const e of edges.warn) show(e, false);
    for (const l of labels) show(l, false);
  }
  function hint(t){ if (cache.hint !== t){ cache.hint = t; hintEl.textContent = t; } }

  // --- HUD рейда ---
  function raid(R, vt){
    const H = R.hero, hpK = Math.max(0, H.hp / H.hpMax);
    const hp = document.getElementById('hpBar'); if (!hp) return;
    const hpS = Math.round(hpK * 100);
    if (cache.hp !== hpS){ cache.hp = hpS; hp.firstChild.style.width = hpS + '%'; hp.lastChild.textContent = Math.max(0, Math.ceil(H.hp)) + ' / ' + H.hpMax; hp.classList.toggle('low', hpK <= CFG.RATION_AT + 0.05); vig.classList.toggle('low', hpK <= CFG.RATION_AT + 0.05 && R.phase === 'play'); }
    const xpS = Math.round(Math.min(1, H.xp / H.xpNext) * 100);
    if (cache.xp !== xpS){ cache.xp = xpS; document.getElementById('xpBar').firstChild.style.width = xpS + '%'; }
    set(document.getElementById('lvl'), 'lvl', 'Ур. ' + H.level);
    const sec = Math.floor(R.t); set(document.getElementById('timer'), 'timer', Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'));
    // груз — главное, что читается в рейде: все ресурсы ядра (v0.3 — пять), детали, ключ, сведения; стартовое снаряжение не считаем
    const kitItems = (typeof KITS !== 'undefined' && H.kit && KITS[H.kit] && KITS[H.kit].items) || [];
    const res = {}, items = [];
    for (const it of R.bag.items){ if (RES[it.id]) res[it.id] = (res[it.id] || 0) + it.n; else if (it.from === 'kit' || kitItems.includes(it.id)) continue; else if (!items.includes(it.id)) items.push(it.id); }
    let nRes = 0; for (const k in res) nRes += res[k];
    const r0 = MAPS[R.mapId].res || Object.keys(RES)[0];
    const cg = Object.keys(RES).filter(k => res[k]).map(k => '<span class="chip"' + (k === 'wood' ? ' data-r="wood"' : '') + '>' + icon(k) + res[k] + '</span>').join('') +
      items.map(id => '<span class="chip' + (ITEMS[id] && (ITEMS[id].part || ITEMS[id].kind === 'part' || ITEMS[id].kind === 'key') ? ' rare' : '') + '">' + icon(id) + '</span>').join('') +
      (!nRes && !items.length ? '<span class="chip" style="opacity:.75">' + icon(r0) + '0</span>' : '');
    const cgEl = document.getElementById('cargo');
    if (cache.cargo !== cg){ const grew = cache.cargoN !== undefined && nRes + items.length > cache.cargoN; cache.cargo = cg; cgEl.innerHTML = cg; cache.cargoN = nRes + items.length; if (grew && cgEl.firstChild) cgEl.firstChild.classList.add('pulse'); }
    const used = R.bag.items.reduce((a, it) => a + it.cells.length, 0), total = R.bag.cols * R.bag.rows;
    set(bagBtn, 'bag', icon('rack') + used + '/' + total);
    set(rationEl, 'ration', icon('ration') + '×' + (H.rations || 0));
    // погрузка
    const T = R.truck;
    show(truckEl, !!T.inZone && R.phase === 'play' && (!T.state || T.state === 'parked'));
    if (T.inZone){ const k = Math.round(Math.min(1, T.progress) * 100); if (cache.tk !== k){ cache.tk = k; truckEl.lastChild.firstChild.style.width = k + '%'; truckEl.firstChild.textContent = k < 45 ? 'Заводим…' : 'Грузимся!'; } }
    // обыск тайника
    let st = null; for (const s of R.stashes) if (!s.opened && !s.gone && s.progress > 0) st = s;
    show(loadEl, !!st && R.phase === 'play');
    if (st){ const k = Math.round(st.progress * 100); if (cache.sk !== k){ cache.sk = k; loadEl.lastChild.firstChild.style.width = k + '%'; loadEl.firstChild.textContent = ({ workshop: 'Мастерская…', cabinet: 'Шкаф…', keybox: 'Ключница…', firepost: 'Пожарный щит…' })[st.kind] || 'Обыск…'; } }
    edgesRaid(R);
  }
  // --- края экрана ---
  function placeEdge(e, p, dx, dy){
    const s = Render.size(), pad = UCFG.EDGE_PAD, cx = s.w / 2, cy = s.h / 2;
    // луч из центра кадра к точке, обрезанный рамкой
    let vx = p.sx - cx, vy = p.sy - cy; if (p.z > 1){ vx = -vx; vy = -vy; }
    const kx = vx ? ((vx > 0 ? s.w - pad : pad) - cx) / vx : 1e9, ky = vy ? ((vy > 0 ? s.h - pad - 70 : pad + 70) - cy) / vy : 1e9;
    const k = Math.min(Math.abs(kx), Math.abs(ky));
    const x = cx + vx * k, y = cy + vy * k, a = Math.atan2(vy, vx);
    e.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    e.style.setProperty('--a', (a + (e.classList.contains('threat') ? Math.PI / 2 : 0)).toFixed(3) + 'rad');
    return a;
  }
  function offscreen(p){ const s = Render.size(); return p.z > 1 || p.sx < 8 || p.sx > s.w - 8 || p.sy < 60 || p.sy > s.h - 60; }
  function edgesRaid(R){
    const H = R.hero, sect = new Array(UCFG.THREAT_SECTORS).fill(null), hp = Render.project(H.x, H.y, 1);
    for (const z of R.zombies){
      const d = Math.hypot(z.x - H.x, z.y - H.y); if (d > UCFG.THREAT_R) continue;
      const p = Render.project(z.x, z.y, 1); if (!offscreen(p)) continue;
      const a = Math.atan2(p.sy - hp.sy, p.sx - hp.sx), i = ((Math.round(a / (Math.PI * 2) * UCFG.THREAT_SECTORS) % UCFG.THREAT_SECTORS) + UCFG.THREAT_SECTORS) % UCFG.THREAT_SECTORS;
      if (!sect[i] || sect[i].d > d) sect[i] = { p, d, big: z.type === 'loader', fast: z.type === 'runner' };
    }
    for (let i = 0; i < sect.length; i++){
      const e = edges[i], q = sect[i]; show(e, !!q && R.phase === 'play'); if (!q) continue;
      placeEdge(e, q.p); e.style.opacity = (0.45 + 0.55 * (1 - q.d / UCFG.THREAT_R)).toFixed(2);
      const sc = q.big ? 1.5 : q.fast ? 1.15 : 1; e.style.transform += ' scale(' + sc + ')';
    }
    // идущая волна (R.incoming ядра): мигающий указатель в её секторе, пока зомби ещё не вошли
    const inc = (R.incoming || []).filter(P => P.at > R.t);
    for (let i = 0; i < edges.warn.length; i++){
      const e = edges.warn[i], P = inc[i]; show(e, !!P && R.phase === 'play'); if (!P) continue;
      const p = Render.project(P.x, P.y, 1); placeEdge(e, offscreen(p) ? p : Render.project(H.x + (P.x - H.x) * 4, H.y + (P.y - H.y) * 4, 1));
      e.style.opacity = (0.35 + 0.65 * Math.abs(Math.sin(R.t * 7))).toFixed(2);
    }
    // сторона машины — всегда, пока её нет в кадре
    const T = R.truck, tp = Render.project(T.x, T.y, 1), tOff = offscreen(tp) && R.phase === 'play' && !T.state;   // v0.3: площадку показывает RaidX
    show(edges.truck, false); edges.truck.style.display = tOff ? 'flex' : 'none'; if (tOff) placeEdge(edges.truck, tp);
    // добыча: неоткрытые тайники и вещи на земле вне кадра
    const loot = [];
    const map = MAPS[R.mapId], zr = map.zones && map.zones[R.zone || 0] && map.zones[R.zone || 0].res, zres = zr ? Object.keys(zr).sort((a, b) => zr[b] - zr[a])[0] : map.res;
    for (const s of R.stashes) if (!s.opened && !s.gone && (s.zone === undefined || s.zone === (R.zone || 0))) loot.push({ x: s.x, y: s.y, ic: s.kind === 'workshop' ? (map.uniq || (R.mapId === 'depot' ? 'coil' : 'disc')) : s.kind === 'keybox' ? 'key_firepost' : s.kind === 'firepost' ? 'axehead' : (zres || 'wood'), d: Math.hypot(s.x - H.x, s.y - H.y) });
    for (const p of R.pickups) if (p.kind === 'item') loot.push({ x: p.x, y: p.y, ic: p.item, d: Math.hypot(p.x - H.x, p.y - H.y) });
    loot.sort((a, b) => a.d - b.d);
    let n = 0;
    for (const l of loot){ if (n >= edges.loot.length) break; const p = Render.project(l.x, l.y, 0.5); if (!offscreen(p)) continue; const e = edges.loot[n++]; e.style.display = R.phase === 'play' ? 'flex' : 'none'; set(e, 'loot' + n, icon(l.ic)); placeEdge(e, p); }
    for (; n < edges.loot.length; n++) edges.loot[n].style.display = 'none';
  }
  // --- подписи в мире: [{ x, y, h, html, cls }] ---
  function worldLabels(list){
    while (labels.length < list.length) labels.push(el('div', 'wl', layer));
    for (let i = 0; i < labels.length; i++){
      const L = list[i], e = labels[i];
      if (!L){ show(e, false); continue; }
      const p = Render.project(L.x, L.y, L.h || 2);
      show(e, p.on); if (!p.on) continue;
      if (cache['wl' + i] !== L.html){ set(e, 'wl' + i, L.html); e._w = 0; } const cls = 'wl' + (L.cls ? ' ' + L.cls : ''); if (e.className !== cls){ e.className = cls; e._w = 0; }
      if (!e._w) e._w = e.offsetWidth || 80;   // ширину меряем только при смене текста — без пересчёта раскладки каждый кадр
      const half = e._w / 2, sw = Render.size().w, x = Math.max(half + 4, Math.min(sw - half - 4, p.sx));
      e.style.transform = 'translate(' + x.toFixed(1) + 'px,' + p.sy.toFixed(1) + 'px) translate(-50%,-100%)';
    }
  }
  // --- всплывающие надписи (+3 доски) ---
  function float(html, x, y, vt){
    let f = floats.find(q => !q.on); if (!f){ f = { e: el('div', 'fl', layer) }; floats.push(f); }
    f.on = true; f.x = x; f.y = y; f.at = vt; f.e.innerHTML = html; f.e.style.display = '';
  }
  function updateFloats(vt){
    for (const f of floats){
      if (!f.on) continue; const u = (vt - f.at) / UCFG.FLOAT_S;
      if (u >= 1 || u < 0){ f.on = false; f.e.style.display = 'none'; continue; }
      const p = Render.project(f.x, f.y, 2.2 + u * 1.2);
      f.e.style.transform = 'translate(' + p.sx.toFixed(1) + 'px,' + p.sy.toFixed(1) + 'px) translate(-50%,-50%) scale(' + (u < 0.15 ? 1 + (0.15 - u) * 3 : 1).toFixed(2) + ')';
      f.e.style.opacity = u > 0.7 ? ((1 - u) / 0.3).toFixed(2) : '1';
    }
  }
  function clearFloats(){ for (const f of floats){ f.on = false; f.e.style.display = 'none'; } }
  let toastT = 0;
  function toast(msg, ms){ toastEl.innerHTML = msg; toastEl.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.style.display = 'none'; }, ms || UCFG.TOAST_MS); }
  // крупная надпись по центру (вывоз): стартует видимой, гаснет сама
  let bannerEl = null, bannerT = 0;
  function banner(text, ms){
    if (!bannerEl){ bannerEl = el('div', 'banner', frame); }
    bannerEl.textContent = text; bannerEl.style.display = 'block'; bannerEl.classList.remove('go'); void bannerEl.offsetWidth; bannerEl.classList.add('go');
    clearTimeout(bannerT); bannerT = setTimeout(() => { bannerEl.style.display = 'none'; }, ms || 1600);
  }
  function fade(on){ fadeEl.style.opacity = on ? '1' : '0'; }

  // --- HUD фермы: пять ресурсов склада и жетоны; пока груз летит из кузова — число растёт по мере приземления ---
  function farm(M, F){
    const st = document.getElementById('store'); if (!st) return;
    let h = '';
    for (const r in RES){ const n = Math.max(0, (M.store[r] || 0) - ((F && F.incoming && F.incoming[r]) || 0)); h += '<span class="chip' + (n ? '' : ' zero') + '" data-r="' + r + '">' + icon(r) + n + '</span>'; }
    if (M.tokens !== undefined || typeof sell === 'function') h += '<span class="chip tok" data-r="tokens">' + icon('token') + (M.tokens || 0) + '</span>';
    if (cache.store !== h){
      const prev = cache.storeN || {}, now = {}; cache.store = h; st.innerHTML = h;
      for (const c of st.children){ const n = parseInt(c.textContent, 10) || 0; now[c.dataset.r] = n; if (prev[c.dataset.r] !== undefined && n > prev[c.dataset.r]) c.classList.add('pulse'); }
      cache.storeN = now;
    }
    set(rationEl, 'ration', icon('ration') + '×' + M.rations);
  }

  // --- оверлеи ---
  let openKey = null;
  function open(html){ card.innerHTML = html; overlay.classList.add('on'); card.scrollTop = 0; openKey = null; }
  // экран базы: тот же key — перерисовка на месте (прокрутка сохраняется), новый — сверху
  function openHtml(html, key){ const keep = key && key === openKey && overlay.classList.contains('on') ? card.scrollTop : 0; card.innerHTML = html; overlay.classList.add('on'); card.scrollTop = keep; openKey = key || null; }
  function close(){ overlay.classList.remove('on'); card.innerHTML = ''; openKey = null; }
  function shapeHtml(id){
    const I = ITEMS[id]; if (!I || !I.shape || !I.shape.length) return '';
    let w = 1, h = 1; for (const [x, y] of I.shape){ w = Math.max(w, x + 1); h = Math.max(h, y + 1); }
    let s = '<span class="shape" style="grid-template-columns:repeat(' + w + ',12px)">';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) s += '<i class="' + (I.shape.some(c => c[0] === x && c[1] === y) ? 'on' : '') + '"></i>';
    return s + '</span>';
  }
  const KIND_TARGET = { weapon: 'Цель: сама бьёт ближайших', mod: 'Цель: соседние вещи в рюкзаке', gear: 'Цель: работает из рюкзака, пока лежит' };
  function itemInfo(id, n, affects){
    const I = ITEMS[id], isRes = !!RES[id];
    const d = isRes ? 'Стройматериал. До ' + CFG.STACK + ' в клетке. Вывези — ляжет на склад фермы.' : (I ? I.desc : '');
    const cells = isRes ? 1 : I ? I.cells : 1, tgt = isRes ? 'Цель: грядка и постройки дома' : I && I.target ? 'Цель: ' + I.target : I && KIND_TARGET[I.kind] || '';
    const aff = affects && affects.length ? '<div class="d"><b>Действует на:</b> ' + affects.map(nameOf).join(', ') + '</div>' : '';
    return '<div class="info">' + icon(id) + '<div><div class="t">' + nameOf(id) + (n > 1 ? ' ×' + n : '') + '</div><div class="d">' + d + '</div>' + (tgt ? '<div class="d">' + tgt + '</div>' : '') + aff + '<div class="d">Клеток: ' + cells + ' ' + shapeHtml(id) + '</div></div></div>';
  }
  // bagAffects(R, uid) ядра 3A: какие вещи получат эффект выбранной. До сведения функции может не быть.
  function affectsOf(R, uid){ try { if (typeof bagAffects === 'function'){ const a = bagAffects(R, uid) || []; return a.map(x => typeof x === 'object' ? x.uid : x); } } catch (e) {} return []; }
  function bagGrid(R, sel, opts){
    const B = R.bag, sz = 66, gap = 5;
    let h = '<div class="grid" style="grid-template-columns:repeat(' + B.cols + ',' + sz + 'px);grid-template-rows:repeat(' + B.rows + ',' + sz + 'px)">';
    const used = new Set(); for (const it of B.items) for (const c of it.cells) used.add(c);
    for (let c = 0; c < B.cols * B.rows; c++) if (!used.has(c)) h += '<div class="cell" style="grid-column:' + (c % B.cols + 1) + ';grid-row:' + (Math.floor(c / B.cols) + 1) + '"></div>';
    for (const it of B.items){
      const xs = it.cells.map(c => c % B.cols), ys = it.cells.map(c => Math.floor(c / B.cols));
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const aff = opts && opts.aff && opts.aff.includes(it.uid);
      h += '<div class="it' + (sel === it.uid ? ' sel' : '') + (aff ? ' aff' : '') + '" data-uid="' + it.uid + '" data-act="' + ((opts && opts.act) || 'bagSel') + '" data-arg="' + it.uid + '" style="grid-column:' + (x0 + 1) + '/' + (x1 + 2) + ';grid-row:' + (y0 + 1) + '/' + (y1 + 2) + '">' + icon(it.id) + (RES[it.id] ? '<b>' + it.n + '</b>' : '') + '</div>';
    }
    return h + '</div>';
  }
  const drag = { uid: null, moved: false };
  const CELL = 66, GAP = 5;
  function gridCell(grid, cols, rows, x, y){
    const r = grid.getBoundingClientRect(), c = Math.floor((x - r.left) / (CELL + GAP)), w = Math.floor((y - r.top) / (CELL + GAP));
    return (c < 0 || w < 0 || c >= cols || w >= rows) ? null : [c, w];
  }
  function dragStart(e){
    const itEl = e.target.closest('.it'); const R = Game.raid && Game.raid(); if (!itEl || !R || !itEl.dataset.uid) return;
    const grid = itEl.closest('.grid'), uid = +itEl.dataset.uid, it = R.bag.items.find(q => q.uid === uid); if (!it) return;
    const B = R.bag, anchor = it.cells[0], g = gridCell(grid, B.cols, B.rows, e.clientX, e.clientY); if (!g) return;
    Object.assign(drag, { uid, id: it.id, rot: it.rot || 0, grid, x0: e.clientX, y0: e.clientY, moved: false, pid: e.pointerId,
      off: [g[0] - anchor % B.cols, g[1] - Math.floor(anchor / B.cols)], el: itEl, target: null });
    try { card.setPointerCapture(e.pointerId); } catch (er) {}
  }
  function dragMove(e){
    if (drag.uid === null || e.pointerId !== drag.pid) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) < 9) return;
    drag.moved = true; drag.el.classList.add('drag'); drag.el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    for (const c of drag.grid.querySelectorAll('.hl')) c.remove();
    const T = dropTarget(e.clientX, e.clientY); drag.target = T ? T.cell : null; if (!T) return;
    const { cells, ok: okCells } = T, B = Game.raid().bag;
    for (const [x, y] of cells){ if (x < 0 || y < 0 || x >= B.cols || y >= B.rows) continue; const d = document.createElement('div'); d.className = 'hl' + (okCells ? '' : ' bad'); d.style.gridColumn = (x + 1); d.style.gridRow = (y + 1); drag.grid.appendChild(d); }
  }
  // клетка-якорь под пальцем с учётом того, за какую клетку вещь взяли; null — вне сетки
  function dropTarget(x, y){
    const R = Game.raid(); if (!R) return null; const B = R.bag, g = gridCell(drag.grid, B.cols, B.rows, x, y); if (!g) return null;
    const ax = g[0] - drag.off[0], ay = g[1] - drag.off[1];
    const shape = (ITEMS[drag.id] && ITEMS[drag.id].shape && ITEMS[drag.id].shape.length) ? ITEMS[drag.id].shape : [[0, 0]];
    let ok = true; const cells = [];
    for (const [sx, sy] of shape){ const cx = ax + (drag.rot ? sy : sx), cy = ay + (drag.rot ? sx : sy); if (cx < 0 || cy < 0 || cx >= B.cols || cy >= B.rows) ok = false; cells.push([cx, cy]); }
    return { cell: ok ? ay * B.cols + ax : null, cells, ok };
  }
  function dragEnd(e){
    if (drag.uid === null || e.pointerId !== drag.pid) return;
    // цель — по точке отпускания (у некоторых браузеров последний pointermove приходит вне сетки); нет координат — последняя подсвеченная
    const T = (e.clientX || e.clientY) ? dropTarget(e.clientX, e.clientY) : null;
    const moved = drag.moved, uid = drag.uid, target = T ? T.cell : (e.clientX || e.clientY) ? null : drag.target, rot = drag.rot;
    drag.uid = null; if (drag.el){ drag.el.classList.remove('drag'); drag.el.style.transform = ''; }
    for (const c of card.querySelectorAll('.hl')) c.remove();
    if (moved){ drag.moved = true; if (target !== null) Game.bagMove(uid, target, rot); else Game.log('input', 'bagDropOutside', String(uid)); }
  }
  function dragCancel(e){ if (e.pointerId !== drag.pid) return; drag.uid = null; drag.moved = false; if (drag.el){ drag.el.classList.remove('drag'); drag.el.style.transform = ''; } for (const c of card.querySelectorAll('.hl')) c.remove(); }
  const CARDS = {
    levelup(R){
      const ch = Array.isArray(R.choice) ? R.choice : [];
      return '<h2>Уровень ' + R.hero.level + '</h2><p class="sub">Бой на паузе. Выбери одно — до конца вылазки.</p>' +
        ch.map((u, i) => '<div class="opt" data-act="upgrade" data-arg="' + i + '">' + icon(u.icon || upgradeIcon(u)) + '<div><div class="t">' + (u.name || u.id) + '</div><div class="d">' + (u.desc || '') + '</div></div></div>').join('');
    },
    bag(R, sel){
      const it = R.bag.items.find(q => q.uid === sel), aff = it ? affectsOf(R, it.uid) : [];
      const affIds = aff.map(u => (R.bag.items.find(q => q.uid === u) || {}).id).filter(Boolean);
      return '<h2>Рюкзак</h2><p class="sub">Бой на паузе · ' + R.bag.cols + '×' + R.bag.rows + ' · тяни вещь, чтобы переложить</p>' + bagGrid(R, sel, { aff }) +
        (it ? itemInfo(it.id, it.n, affIds) + '<div class="row">' + (it.cells.length > 1 ? '<button class="btn ghost" data-act="rotate" data-arg="' + it.uid + '">Повернуть</button>' : '') + '<button class="btn ghost" data-act="drop" data-arg="' + it.uid + '">Выбросить</button></div>' : '<p class="sub" style="margin-top:8px">Нажми на вещь — покажу, что она делает.</p>') +
        '<button class="btn teal" data-act="closeBag">В бой</button>';
    },
    bagfull(R, sel){
      const ch = R.choice || {}, p = ch.pickup || ch.item || ch;
      const fid = p.item || p.res || p.id || '?', n = p.n || 1;
      const it = R.bag.items.find(q => q.uid === sel);
      return '<h2>Рюкзак полон</h2><p class="sub">Бой на паузе. Находка:</p>' + itemInfo(fid, n) +
        '<p class="sub" style="margin:10px 0 0">…или вынь своё — выброшенное останется на земле:</p>' + bagGrid(R, sel, { act: 'bagfullSel' }) +
        (it ? '<button class="btn green" data-act="swap" data-arg="' + it.uid + '">Вынуть «' + nameOf(it.id) + '», взять находку</button>' : '') +
        '<button class="btn ghost" data-act="leave">Оставить находку на земле</button>';
    },
    settings(G){
      const s = G.settings, inRaid = !!(G.R && G.base === 'raid');
      return '<h2>Настройки</h2>' +
        '<div class="toggle"><span>Звук</span><button class="btn ' + (s.muted ? 'ghost' : 'green') + '" data-act="mute">' + (s.muted ? 'выкл' : 'вкл') + '</button></div>' +
        '<div class="toggle"><span>Меньше движения</span><button class="btn ' + (s.reducedMotion ? 'green' : 'ghost') + '" data-act="rm">' + (s.reducedMotion ? 'вкл' : 'выкл') + '</button></div>' +
        '<p class="sub" style="margin:12px 0 0">Для плейтеста</p>' +
        '<button class="btn dash" data-act="demo">Демо-рейд: диск в первой мастерской</button>' +
        '<button class="btn dash" data-act="give">+10 каждого ресурса, +20 жетонов</button>' +
        '<button class="btn dash" data-act="unlock">' + (G.M && G.M.unlockAll ? 'Всё открыто ✓ (ещё раз)' : 'Открыть всё: чертежи, высадки, двери') + '</button>' +
        (inRaid ? '<button class="btn dash" data-act="abandon">Бросить вылазку (как гибель)</button>' : '') +
        '<button class="btn dash" data-act="reset">' + (G.resetArm ? 'Точно сбросить? Нажми ещё раз' : 'Сбросить прогресс') + '</button>' +
        '<button class="btn teal" data-act="closeSettings">Назад</button>' +
        '<p class="sub" id="ver" style="margin:10px 0 0;text-align:center">До ворот · ' + (typeof APP !== 'undefined' && APP.VERSION ? APP.VERSION : '') + '</p>';
    },
  };
  function upgradeIcon(u){ const id = (u && u.id) || ''; if (id.startsWith('bat')) return 'bat'; if (id.startsWith('disc')) return 'disc'; if (id.startsWith('coil')) return 'coil'; if (id.startsWith('hero')) return 'ration'; return 'rack'; }
  // ближайшая постройка под этот ресурс: «Грядка — ещё 4 доски»
  function nearestNeed(M, res){
    for (const id in BUILDS){
      const B = BUILDS[id]; if (M.built[id] || (B.needs && !M.built[B.needs]) || !B.cost) continue;
      const need = buildNeed(M, id); if (!need || !need[res]) continue;
      const left = Math.max(0, need[res] - (M.store[res] || 0));
      return B.name + (left ? ' — ещё ' + left + ' ' + RES[res].name.toLowerCase() : ' — на складе хватает');
    }
    return '';
  }
  function card_(name, ...a){ open(CARDS[name](...a)); }
  return { init, setMode, raid, farm, hint, banner, worldLabels, float, updateFloats, clearFloats, toast, fade, open: card_, openHtml, close, nearestNeed, icon, show, get overlayOn(){ return overlay.classList.contains('on'); } };
})();
