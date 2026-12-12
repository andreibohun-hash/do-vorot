'use strict';
// ui.js — DOM-слой поверх сцены (PROTO-BASE §9): HUD рейда и фермы, края экрана (угроза, сторона машины, добыча),
// подписи в мире, всплывающие числа, тосты и карточки-оверлеи. Действия кнопок уходят в Game.act(act, arg).
const UCFG = {
  EDGE_PAD: 24,        // отступ указателей от края кадра, px
  EDGE_TOP: 130,       // сверху указатели ниже HUD (портрет, зона, пикап), px
  EDGE_BOTTOM: 110,    // снизу — выше рации, рюкзака и расходников, px
  THREAT_R: 15,        // зомби дальше не показываются на краю, м
  THREAT_SECTORS: 12,  // секторов для указателей угрозы
  FLOAT_S: 0.9,        // сколько живёт всплывающая надпись, с
  TOAST_MS: 2200,      // тост
};
const ICON_IDS = ['bat', 'disc', 'coil', 'nailgun', 'spring', 'washer', 'lamp', 'alarm', 'wood', 'metal', 'ration', 'rack',   // есть PNG в assets/icons
  'cloth', 'bolts', 'elec', 'token', 'pneumo', 'axehead', 'axe', 'nailer', 'key_firepost', 'freqlog', 'firebomb', 'stim', 'marta', 'doc', 'jacket',
  'mod_mag', 'mod_nails', 'mod_stone', 'mod_tape', 'mod_weight'];
// синонимы: id в игре → файл иконки
const ICON_ALIAS = { coat: 'jacket', frame: 'rack', slot_grip: 'mod_tape', slot_haft: 'mod_tape', slot_head: 'mod_nails', slot_blade: 'mod_stone', slot_mag: 'mod_mag', slot_barrel: 'mod_weight', tokens: 'token', key: 'key_firepost', rations: 'ration' };   // награды целей приходят как rations
// Иконки, которых нет файлом: простые SVG в духе набора — толстая тёмная обводка, крашеные заливки, блик. viewBox 64×64,
// без подложки: рамку редкости рисует оболочка. Появился PNG — id добавить в ICON_IDS, SVG уйдёт сама.
const O = 'stroke="#1a140e" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const ICON_SVG = {
  radio: '<rect x="10" y="22" width="44" height="32" rx="6" fill="#6f7d45" ' + O + '/><rect x="15" y="28" width="18" height="14" rx="3" fill="#2b2a22" ' + O + '/><path d="M17 32h14M17 36h14M17 40h10" stroke="#8b9a5a" stroke-width="2"/><circle cx="44" cy="34" r="6" fill="#e0b23c" ' + O + '/><circle cx="44" cy="34" r="2" fill="#1a140e"/><rect x="38" y="44" width="12" height="5" rx="2" fill="#c9cfb6" ' + O + '/><path d="M20 22L40 6" ' + O + ' fill="none"/><circle cx="40" cy="6" r="3" fill="#ff5b4a" ' + O + '/><path d="M13 25h38" stroke="#a9b77a" stroke-width="2" opacity=".7"/>',
  stand: '<rect x="8" y="10" width="48" height="44" rx="5" fill="#b9773a" ' + O + '/><path d="M12 22h40M12 34h40M12 46h40" stroke="#8a5226" stroke-width="2.5"/><path d="M18 50L44 14" stroke="#1a140e" stroke-width="7" stroke-linecap="round"/><path d="M18 50L44 14" stroke="#d9a35e" stroke-width="3.5" stroke-linecap="round"/><path d="M46 50L22 18" stroke="#1a140e" stroke-width="5" stroke-linecap="round"/><path d="M46 50L22 18" stroke="#8a5226" stroke-width="2" stroke-linecap="round"/><path d="M16 12c8-2 14 2 14 9l-12 3z" fill="#e24a3a" ' + O + '/><circle cx="12" cy="14" r="2" fill="#dfe7ef"/><circle cx="52" cy="14" r="2" fill="#dfe7ef"/>',
  lab: '<path d="M25 6h14v14l14 28a5 5 0 0 1-5 7H16a5 5 0 0 1-5-7l14-28z" fill="#e8f4f2" ' + O + '/><path d="M18 38h28l5 10a3 3 0 0 1-3 4H16a3 3 0 0 1-3-4z" fill="#7be07a"/><circle cx="27" cy="44" r="3" fill="#c8ffb0"/><circle cx="36" cy="40" r="2" fill="#c8ffb0"/><path d="M25 6h14v14l14 28a5 5 0 0 1-5 7H16a5 5 0 0 1-5-7l14-28z" fill="none" ' + O + '/><rect x="22" y="3" width="20" height="6" rx="2" fill="#b9773a" ' + O + '/><path d="M29 14v8" stroke="#fff" stroke-width="3" opacity=".8"/>',
  straps: '<path d="M10 18c14-6 30-6 44 0v8c-14-6-30-6-44 0z" fill="#9a6232" ' + O + '/><path d="M10 34c14-6 30-6 44 0v8c-14-6-30-6-44 0z" fill="#9a6232" ' + O + '/><rect x="26" y="13" width="12" height="14" rx="2" fill="none" stroke="#dfe7ef" stroke-width="3"/><rect x="26" y="29" width="12" height="14" rx="2" fill="none" stroke="#dfe7ef" stroke-width="3"/><path d="M14 20c12-4 24-4 36 0" stroke="#c98a4a" stroke-width="2" fill="none"/>',
  guards: '<path d="M14 8h36v22c0 14-8 22-18 26C22 52 14 44 14 30z" fill="#9aa7b4" ' + O + '/><path d="M20 13h24v17c0 10-5 16-12 19-7-3-12-9-12-19z" fill="#c9d4df"/><path d="M32 14v34" stroke="#7a8796" stroke-width="3"/><circle cx="20" cy="14" r="2.5" fill="#fff"/><circle cx="44" cy="14" r="2.5" fill="#fff"/>',
  drop: '<path d="M32 4C20 4 12 13 12 24c0 14 20 34 20 34s20-20 20-34C52 13 44 4 32 4z" fill="#2ec4b3" ' + O + '/><circle cx="32" cy="24" r="11" fill="#fff" ' + O + '/><rect x="25" y="20" width="10" height="7" rx="1.5" fill="#1a140e"/><rect x="33" y="22" width="6" height="5" rx="1.5" fill="#1a140e"/>',
  bp: '<path d="M8 14h40l8 8v32H16l-8-8z" fill="#3f8cf0" ' + O + '/><path d="M16 54V22h40" fill="none" ' + O + '/><path d="M8 14l8 8" ' + O + '/><path d="M24 30h24v18H24z" fill="none" stroke="#dbeaff" stroke-width="2.5"/><path d="M24 38h12v10M36 30v8" stroke="#dbeaff" stroke-width="2"/><path d="M27 33l6 6" stroke="#dbeaff" stroke-width="2"/>',
  wrench: '<path d="M44 6a14 14 0 0 0-13 19L8 48a5 5 0 0 0 0 7l1 1a5 5 0 0 0 7 0l23-23A14 14 0 0 0 58 20l-9 9-9-3-3-9 9-9a14 14 0 0 0-2-2z" fill="#c9d4df" ' + O + '/><path d="M12 52l22-22" stroke="#fff" stroke-width="2.5" opacity=".7"/><circle cx="12" cy="52" r="2.5" fill="#1a140e"/>',
  hero: '<path d="M32 6l22 8v16c0 14-10 24-22 28C20 54 10 44 10 30V14z" fill="#3f8cf0" ' + O + '/><path d="M32 12l16 6v12c0 10-7 18-16 21-9-3-16-11-16-21V18z" fill="#6aaaf8"/><path d="M32 20l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z" fill="#ffd04a" ' + O + '/>',
  heart: '<path d="M32 56S6 40 6 22c0-8 6-14 13-14 6 0 10 3 13 8 3-5 7-8 13-8 7 0 13 6 13 14 0 18-26 34-26 34z" fill="#ff4a4a" ' + O + '/><path d="M16 18c2-4 6-5 9-3" stroke="#fff" stroke-width="3.5" fill="none" opacity=".8"/>',
  skull: '<path d="M32 6C18 6 9 15 9 27c0 7 3 12 8 15v10h8v-5h4v5h6v-5h4v5h8V42c5-3 8-8 8-15C55 15 46 6 32 6z" fill="#f2ecdf" ' + O + '/><circle cx="23" cy="28" r="6" fill="#1a140e"/><circle cx="41" cy="28" r="6" fill="#1a140e"/><path d="M32 34l-3 6h6z" fill="#1a140e"/>',
  truck: '<rect x="4" y="24" width="34" height="18" rx="3" fill="#5aa39a" ' + O + '/><path d="M38 24h10l10 10v8H38z" fill="#2ec4b3" ' + O + '/><path d="M41 27h6l6 7H41z" fill="#cfeff0"/><circle cx="16" cy="46" r="6" fill="#1a140e"/><circle cx="16" cy="46" r="2.5" fill="#c9d4df"/><circle cx="48" cy="46" r="6" fill="#1a140e"/><circle cx="48" cy="46" r="2.5" fill="#c9d4df"/><path d="M7 28h28" stroke="#a6e0d9" stroke-width="2"/>',
  gate: '<path d="M6 54V18l8-6 8 6v36M42 54V18l8-6 8 6v36" fill="#b9773a" ' + O + '/><path d="M22 24h20v30H22z" fill="#8a5226" ' + O + '/><path d="M22 24l20 30M42 24L22 54" stroke="#1a140e" stroke-width="3"/>',
  door: '<rect x="14" y="6" width="36" height="52" rx="3" fill="#d4402f" ' + O + '/><rect x="19" y="11" width="26" height="20" rx="2" fill="#a82a1f"/><path d="M28 18c4 3 6 7 3 11-4-2-6-6-3-11z" fill="#ffd04a"/><circle cx="43" cy="38" r="3" fill="#ffd04a" ' + O + '/><rect x="19" y="36" width="12" height="16" rx="2" fill="#a82a1f"/>',
  lock: '<path d="M20 28v-8a12 12 0 0 1 24 0v8" fill="none" stroke="#1a140e" stroke-width="9"/><path d="M20 28v-8a12 12 0 0 1 24 0v8" fill="none" stroke="#c9d4df" stroke-width="4"/><rect x="12" y="28" width="40" height="28" rx="6" fill="#ffb02e" ' + O + '/><circle cx="32" cy="40" r="4" fill="#1a140e"/><path d="M32 42v7" stroke="#1a140e" stroke-width="4"/>',
  bed: '<rect x="8" y="26" width="48" height="24" rx="4" fill="#8a5226" ' + O + '/><path d="M12 30h40v16H12z" fill="#5b3a1c"/><path d="M20 34c0-8 4-12 4-12s4 4 4 12M36 34c0-8 4-12 4-12s4 4 4 12" fill="#79cf43" ' + O + '/>',
  yard: '<path d="M6 50V24M18 50V24M30 50V24M42 50V24M54 50V24" stroke="#1a140e" stroke-width="6" stroke-linecap="round"/><path d="M6 50V24M18 50V24M30 50V24M42 50V24M54 50V24" stroke="#d9a35e" stroke-width="3"/><path d="M4 32h56M4 44h56" stroke="#1a140e" stroke-width="6"/><path d="M4 32h56M4 44h56" stroke="#b9773a" stroke-width="3"/>',
  xp: '<path d="M32 4l8 17 18 2-13 12 4 18-17-9-17 9 4-18L6 23l18-2z" fill="#ffd04a" ' + O + '/><path d="M32 14l4 9" stroke="#fff" stroke-width="3" opacity=".8"/>',
  route: '<circle cx="14" cy="50" r="7" fill="#2ec4b3" ' + O + '/><circle cx="32" cy="28" r="7" fill="#ffd04a" ' + O + '/><circle cx="50" cy="12" r="7" fill="#ff5b4a" ' + O + '/><path d="M19 45l8-12M37 23l8-7" stroke="#1a140e" stroke-width="3" stroke-dasharray="4 3"/>',
  // v0.4: манекен (примерка), этап 4 — Промзона: импульсник, заряды, гараж, склад, эстакада
  target: '<circle cx="32" cy="32" r="24" fill="#f2ecdf" ' + O + '/><circle cx="32" cy="32" r="15" fill="#ff5b4a" ' + O + '/><circle cx="32" cy="32" r="6" fill="#f2ecdf" ' + O + '/>',
  pulse: '<rect x="8" y="24" width="34" height="14" rx="4" fill="#5f6b7a" ' + O + '/><rect x="38" y="27" width="18" height="8" rx="3" fill="#2ec4b3" ' + O + '/><path d="M16 38l-4 14h10l4-14" fill="#3e434a" ' + O + '/><path d="M48 18l4 6-4 0 4 6" stroke="#8fefff" stroke-width="3" fill="none"/>',
  ammo: '<rect x="12" y="16" width="12" height="36" rx="5" fill="#2ec4b3" ' + O + '/><rect x="26" y="16" width="12" height="36" rx="5" fill="#2ec4b3" ' + O + '/><rect x="40" y="16" width="12" height="36" rx="5" fill="#2ec4b3" ' + O + '/><path d="M12 26h40" stroke="#1a140e" stroke-width="3"/>',
  garage: '<path d="M6 30L32 10l26 20v24H6z" fill="#8a96a6" ' + O + '/><rect x="14" y="32" width="36" height="22" fill="#3e434a" ' + O + '/><path d="M14 38h36M14 44h36M14 50h36" stroke="#5f6b7a" stroke-width="3"/>',
  warehouse: '<rect x="6" y="20" width="52" height="34" fill="#b9773a" ' + O + '/><path d="M6 20l26-12 26 12" fill="#8a5226" ' + O + '/><rect x="22" y="32" width="20" height="22" fill="#5b3a1c" ' + O + '/><path d="M22 32l20 22M42 32L22 54" stroke="#1a140e" stroke-width="2.5"/>',
  overpass: '<path d="M4 26h56v8H4z" fill="#8a96a6" ' + O + '/><path d="M12 34v20M32 34v20M52 34v20" stroke="#1a140e" stroke-width="7"/><path d="M12 34v20M32 34v20M52 34v20" stroke="#8a96a6" stroke-width="3"/>',
};
function iconSvg(id){
  const body = ICON_SVG[id] || (/^slot_/.test(id) ? '<circle cx="32" cy="32" r="18" fill="#c9d4df" ' + O + '/><path d="M32 18v28M18 32h28" ' + O + '/>' : null);
  if (body) return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' + body + '</svg>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="12" y="12" width="40" height="40" rx="9" fill="#7f8ea2" ' + O + '/><text x="32" y="42" font-size="26" font-weight="900" text-anchor="middle" font-family="sans-serif" fill="#fff">?</text></svg>';
}
function icon(id, cls){
  if (ICON_ALIAS[id]) id = ICON_ALIAS[id];
  if (ICON_IDS.includes(id)) return '<img src="assets/icons/' + id + '.png" alt="" draggable="false"' + (cls ? ' class="' + cls + '"' : '') + '>';
  return '<img alt="" draggable="false" class="' + (cls || '') + '" src="data:image/svg+xml,' + encodeURIComponent(iconSvg(id)) + '">';
}
// путь к картинке иконки (для запасного варианта в onerror)
function iconSrc(id){ const m = icon(id).match(/src="([^"]+)"/); return m ? m[1] : ''; }
// арт перка: assets/icons/perk_<id>.png (рисует ведущий), пока файла нет — иконка оружия, вещи или ситуации
const PERK_ART = ['bat_dmg', 'bat_speed', 'bat_arc', 'bat_heavy', 'bat_ram', 'bat_spin', 'axe_dmg', 'axe_exec', 'axe_quake', 'axe_haste', 'nlr_mag', 'nlr_reload', 'nlr_rate', 'nlr_pierce',
  'nlr_last_spike', 'nlr_last_fan', 'nlr_last_shock', 'line_brace', 'heavy_breaker', 'heavy_stagger', 'lowhp_rage', 'lowhp_leech', 'ring_thorns', 'ring_guard', 'streak_chain', 'streak_heal', 'boots', 'pockets', 'hands', 'levelup'];
function perkImg(id, fallbackId){
  if (!PERK_ART.includes(id)) return icon(fallbackId);
  return '<img alt="" draggable="false" src="assets/icons/perk_' + id + '.png" onerror="this.onerror=null;this.src=\'' + iconSrc(fallbackId).replace(/'/g, '%27') + '\'">';
}
// редкость рамки арта по роду вещи: оружие — фиолетовая, оснастка — оранжевая, постройка — синяя, герой — зелёная,
// рецепт — бирюзовая, деталь и ключ — золотая, ресурс — серая
const RARITY = { weapon: 'epic', gear: 'leg', build: 'rare', hero: 'unc', recipe: 'teal', part: 'gold', key: 'gold', intel: 'gold', mod: 'rare', res: '' };
function rarityOf(id, kind){
  if (kind && RARITY[kind] !== undefined) return RARITY[kind];
  if (typeof RES !== 'undefined' && RES[id]) return '';
  const I = typeof ITEMS !== 'undefined' && ITEMS[id];
  if (I) return RARITY[I.kind] || '';
  if (typeof WEAPONS !== 'undefined' && WEAPONS[id]) return 'epic';
  return '';
}
// арт в рамке редкости: art('disc', { kind, size: 'sm'|'lg', lock, ok, badge })
function art(id, o){
  o = o || {};
  const r = o.lock ? 'lock' : (o.r !== undefined ? o.r : rarityOf(id, o.kind));
  return '<span class="art' + (o.size ? ' ' + o.size : '') + (r ? ' ' + r : '') + '">' + icon(id) + (o.badge !== undefined && o.badge !== '' ? '<span class="badge dark">' + o.badge + '</span>' : '') + (o.ok ? '<span class="ok"></span>' : '') + '</span>';
}
const GEAR_SVG = '<svg viewBox="0 0 24 24" width="24" height="24"><path fill="#2b2219" d="M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.6 7.6 0 0 0-1.7-1L15 3h-4l-.4 2.9a7.6 7.6 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1L11 21h4l.4-2.9c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>';
const NAME_EXTRA = { rations: 'Паёк', ration: 'Паёк', tokens: 'Жетоны' };   // ключи наград, которых нет в ITEMS/RES
const nameOf = id => (ITEMS[id] && ITEMS[id].name) || (RES[id] && RES[id].name) || NAME_EXTRA[id] || id;

// --- изинги: один набор на весь интерфейс. CSS — переменные кривых --e-* и длительностей --d-* в ui.css; JS — Ease.
// tween — абсолютное время (performance.now), rAF; при reduced motion сразу конечное состояние. Линейных переходов нет.
const Ease = (() => {
  const rm = () => document.body.classList.contains('rm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const out = t => 1 - Math.pow(1 - t, 3), outQuint = t => 1 - Math.pow(1 - t, 5), inn = t => t * t * t;
  const inOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const back = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const elastic = t => t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * 2.0944) + 1;
  // tween(мс, fn(k, u), кривая, готово, задержка мс) → отмена
  function tween(ms, fn, ease, done, delay){
    const t0 = performance.now() + (delay || 0), e = ease || out; let live = true;
    if (rm()){ fn(1, 1); if (done) done(); return () => {}; }
    const step = now => { if (!live) return; const u = Math.max(0, Math.min(1, (now - t0) / ms)); fn(e(u), u); if (u < 1) requestAnimationFrame(step); else if (done) done(); };
    requestAnimationFrame(step); return () => { live = false; };
  }
  // перезапустить CSS-анимацию класса cls на элементе
  function kick(el, cls){ if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  return { out, outQuint, in: inn, inOut, back, elastic, tween, kick, rm };
})();

const UI = (() => {
  let frame, layer, hud, card, overlay, toastEl, vig, fadeEl;
  let mode = '', bagBtn = null, rationEl = null, hintEl = null, truckEl = null, loadEl = null, actBtn = null, questEl = null, arrowEl = null;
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
    // нажатие видно сразу под пальцем (iOS не включает :active без touch-слушателя): класс press на время касания
    const pressOff = () => { for (const q of frame.querySelectorAll('.press')) q.classList.remove('press'); };
    frame.addEventListener('pointerdown', e => { const b = e.target.closest('.btn,.tab,.tile,.ccard,.node.drop,.lv-card,.btn-round,.gtab,.lstrip,.step button,.actbtn,.qp'); if (b) b.classList.add('press'); }, true);
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) frame.addEventListener(ev, pressOff, true);
    document.addEventListener('touchstart', () => {}, { passive: true });
    // кнопки поверх игрового поля
    bagBtn = el('button', 'btn-round', frame); bagBtn.id = 'bagBtn'; bagBtn.dataset.act = 'bag'; bagBtn.addEventListener('click', () => Game.act('bag'));
    rationEl = el('div', 'chip', frame); rationEl.id = 'ration';
    hintEl = el('div', 'hint', frame);
    // двор: кнопка действия под большим пальцем, плашка задания под полосой ресурсов, стрелка к цели задания
    actBtn = el('button', 'actbtn', frame); actBtn.dataset.act = 'farmAct'; actBtn.addEventListener('click', () => { if (actBtn.classList.contains('on')) Game.act(actBtn.dataset.mode || 'farmAct', actBtn.dataset.arg); });
    questEl = el('div', 'qp', frame); questEl.addEventListener('click', () => { if (typeof goalList === 'function' && mode === 'farm') Game.act('goals'); else if (questEl.dataset.tip) toast(questEl.dataset.tip, 2600); });
    arrowEl = el('div', 'qarrow', layer); arrowEl.innerHTML = '<i></i>';
    // бейдж объекта, у которого стоишь, — тоже кнопка
    layer.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) Game.act(b.dataset.act, b.dataset.arg); });
    truckEl = el('div', 'truckbar', frame); truckEl.innerHTML = '<span>Заводим…</span><div class="bar"><i></i></div>';
    loadEl = el('div', 'loadbar', frame); loadEl.style.display = 'none'; loadEl.innerHTML = '<span>Погрузка</span><div class="bar"><i></i></div>';
    for (let i = 0; i < UCFG.THREAT_SECTORS; i++) edges.push(el('div', 'edge threat', layer));
    edges.truck = el('div', 'edge truck', layer); edges.truck.innerHTML = icon('truck');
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
      // слева — портрет героя с уровнем, полосы здоровья и опыта, под ними груз столбиком; справа — шестерёнка (зона и пикап — raidx)
      hud.innerHTML = '<div class="col rh"><div class="rh-hero"><div class="rh-ava"><img src="assets/ui/hero.png" alt="" draggable="false"><span class="rh-lv" id="lvl"></span></div>' +
        '<div class="rh-bars"><div class="bar hp" id="hpBar"><i></i><b></b></div><div class="bar xp" id="xpBar"><i></i></div></div></div><div class="chips cargo" id="cargo"></div></div>' +
        '<div class="spacer"></div><span class="timer" id="timer"></span><button class="btn-round" data-act="settings">' + GEAR_SVG + '</button>';
    } else if (m === 'farm'){
      hud.innerHTML = '<div class="chips store" id="store"></div><button class="btn-round" data-act="settings">' + GEAR_SVG + '</button>';
    } else hud.innerHTML = '';
    show(bagBtn, m === 'raid'); show(rationEl, m === 'raid' || m === 'farm'); show(truckEl, false); show(loadEl, false);
    show(questEl, m === 'farm'); show(arrowEl, false); actBtn.classList.remove('on'); questEl.className = 'qp'; qState.id = null; qState.until = 0; hold = {};
    frame.classList.toggle('m-raid', m === 'raid'); frame.classList.toggle('m-farm', m === 'farm');
    hint('');
    for (const e of edges) show(e, false); show(edges.truck, false); for (const e of edges.loot) show(e, false); for (const e of edges.warn) show(e, false);
    for (const l of labels) show(l, false);
  }
  // цель двора: «Ремонт рации · нужно …» → жирное начало до первой точки-разделителя
  function hint(t){ if (cache.hint !== t){ cache.hint = t; const i = t.indexOf(' · '); hintEl.innerHTML = i > 0 ? '<span><b>' + esc(t.slice(0, i)) + '</b> · ' + esc(t.slice(i + 3)) + '</span>' : '<span>' + esc(t) + '</span>'; if (!t) hintEl.innerHTML = ''; } }
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

  // --- HUD рейда ---
  function raid(R, vt){
    const H = R.hero, hpK = Math.max(0, H.hp / H.hpMax);
    const hp = document.getElementById('hpBar'); if (!hp) return;
    const hpS = Math.round(hpK * 100);
    // §6: лечение видно сразу на шкале здоровья (зелёная вспышка), урон — красная
    if (cache.hp !== hpS && cache.hp !== undefined && R.phase === 'play'){ const up = hpS > cache.hp; hp.classList.remove('heal', 'hurt'); void hp.offsetWidth; hp.classList.add(up ? 'heal' : 'hurt'); }
    if (cache.hp !== hpS){ cache.hp = hpS; hp.firstChild.style.width = hpS + '%'; hp.lastChild.textContent = Math.max(0, Math.ceil(H.hp)) + '/' + H.hpMax; hp.classList.toggle('low', hpK <= CFG.RATION_AT + 0.05); vig.classList.toggle('low', hpK <= CFG.RATION_AT + 0.05 && R.phase === 'play'); }
    // v0.4: полоса под здоровьем — заряд особого удара (жетоны), полная — «готов»
    const xpS = Math.round(Math.min(1, H.xp / Math.max(1e-6, H.xpNext)) * 100);
    if (cache.xp !== xpS){ cache.xp = xpS; const xb = document.getElementById('xpBar'); xb.firstChild.style.width = xpS + '%'; xb.classList.toggle('full', xpS >= 100 && typeof goalList === 'function'); }
    set(document.getElementById('lvl'), 'lvl', typeof goalList === 'function' || H.level <= 1 ? '' : String(H.level));   // v0.4: уровней в вылазке нет
    const sec = Math.floor(R.t); set(document.getElementById('timer'), 'timer', Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'));
    // груз — главное, что читается в рейде: все ресурсы ядра (v0.3 — пять), детали, ключ, сведения; стартовое снаряжение не считаем
    const kitItems = (typeof KITS !== 'undefined' && H.kit && KITS[H.kit] && KITS[H.kit].items) || [];
    const res = {}, items = [];
    for (const it of R.bag.items){ if (RES[it.id]) res[it.id] = (res[it.id] || 0) + it.n; else if (it.from === 'kit' || kitItems.includes(it.id)) continue; else if (!items.includes(it.id)) items.push(it.id); }
    let nRes = 0; for (const k in res) nRes += res[k];
    const r0 = MAPS[R.mapId].res || Object.keys(RES)[0];
    const cg = Object.keys(RES).filter(k => res[k]).map(k => '<span class="chip"' + (k === 'wood' ? ' data-r="wood"' : '') + '>' + icon(k) + res[k] + '</span>').join('') +
      items.map(id => '<span class="chip rare' + (Game.temporary && Game.temporary(id) ? ' tmp' : '') + '">' + icon(id) + '</span>').join('') +
      (R.hasKey && !items.some(id => /^key/.test(id)) ? '<span class="chip rare belt">' + icon('key_firepost') + '</span>' : '') +
      (R.trophy ? '<span class="chip rare belt">' + icon(R.trophy === 'cable' ? 'route' : 'truck') + '</span>' : '') +   // трофей босса — на поясе
      (!nRes && !items.length ? '<span class="chip zero">' + icon(r0) + '0</span>' : '');
    const cgEl = document.getElementById('cargo');
    if (cache.cargo !== cg){ const grew = cache.cargoN !== undefined && nRes + items.length > cache.cargoN; cache.cargo = cg; cgEl.innerHTML = cg; cache.cargoN = nRes + items.length; if (grew && cgEl.firstChild) cgEl.firstChild.classList.add('pulse'); }
    const used = R.bag.items.reduce((a, it) => a + it.cells.length, 0), total = R.bag.cols * R.bag.rows;
    set(bagBtn, 'bag', icon('rack') + '<span class="badge' + (used >= total ? '' : ' dark') + '">' + used + '/' + total + '</span>');
    set(rationEl, 'ration', icon('ration') + '×' + (H.rations || 0));
    // погрузка
    const T = R.truck;
    show(truckEl, !!T.inZone && R.phase === 'play' && (!T.state || T.state === 'parked') && !(MAPS[R.mapId] && MAPS[R.mapId].zones));   // v0.3+: погрузку показывает строка пикапа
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
    const kx = vx ? ((vx > 0 ? s.w - pad : pad) - cx) / vx : 1e9, ky = vy ? ((vy > 0 ? s.h - pad - UCFG.EDGE_BOTTOM : pad + UCFG.EDGE_TOP) - cy) / vy : 1e9;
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
  // подписи не налезают друг на друга: следующая, задевшая уже поставленную, поднимается над ней; рядом с героем — прозрачнее
  function worldLabels(list, avoid){
    while (labels.length < list.length) labels.push(el('div', 'wl', layer));
    const placed = [], sw = Render.size().w, hp = avoid ? Render.project(avoid.x, avoid.y, 1) : null, farmM = mode === 'farm';
    // Двор: свободное место для подписи — между низом шапки (и счётчика пайка) и верхом таблички цели, без пересечений
    // с уже поставленными. Препятствия — настоящие прямоугольники; интерактивные вывески ставятся первыми (кучи — после).
    // Рейд: прежняя раскладка (только разнос с соседними подписями вверх), ничего из этого не действует.
    const qTop = farmM && questEl && questEl.style.display !== 'none' && !questEl.classList.contains('hide') && questEl.offsetHeight ? questEl.offsetTop - 6 : null;
    const topB = farmM && hud && hud.offsetHeight ? hud.offsetTop + hud.offsetHeight + 4 : 0;
    const fixed = [];
    if (farmM && rationEl && rationEl.style.display !== 'none' && rationEl.offsetWidth) fixed.push({ l: rationEl.offsetLeft - 4, r: rationEl.offsetLeft + rationEl.offsetWidth + 4, t: rationEl.offsetTop - 4, b: rationEl.offsetTop + rationEl.offsetHeight + 4 });
    // Прямоугольник подписи во дворе — вместе с раскрытой зоной касания (.wl.far::before выходит за рамку на px/py),
    // чтобы зоны соседних вывесок, пайка, шапки и таблички не перекрывались.
    const GAP = 2;
    const rectOf = (x, y, w2, h, px, py) => ({ l: x - w2 - px, r: x + w2 + px, t: y - h - py, b: y + py });
    const hitR = (a, q) => a.l < q.r + GAP && a.r > q.l - GAP && a.t < q.b + GAP && a.b > q.t - GAP;
    const fits = (x, y, w2, h, px, py) => { const R0 = rectOf(x, y, w2, h, px, py); if (R0.t < topB || (qTop !== null && R0.b > qTop)) return false; for (const q of fixed) if (hitR(R0, q)) return false; for (const q of placed) if (hitR(R0, q)) return false; return true; };
    function farmY(x, y0, w2, h, px, py){
      if (fits(x, y0, w2, h, px, py)) return y0;
      // кандидаты: сразу под шапкой, под/над каждым препятствием в этом столбце; берём ближайший к желаемому
      const cand = [topB + h + py];
      for (const q of fixed.concat(placed)) if (x + w2 + px > q.l - GAP && x - w2 - px < q.r + GAP){ cand.push(q.b + GAP + 1 + h + py, q.t - GAP - 1 - py); }
      if (qTop !== null) cand.push(qTop - py);
      cand.sort((a, b2) => Math.abs(a - y0) - Math.abs(b2 - y0));
      for (const c of cand) if (fits(x, c, w2, h, px, py)) return c;
      return Math.max(topB + h + py, Math.min(qTop !== null ? qTop - py : y0, y0));   // места нет — хотя бы не под шапкой и не на табличке
    }
    // порядок: в дворе — сначала интерактивные (с действием), потом остальные; в рейде — как в списке
    const order = []; for (let i = 0; i < labels.length; i++) order.push(i);
    if (farmM) order.sort((a, b2) => ((list[a] && list[a].act) ? 0 : 1) - ((list[b2] && list[b2].act) ? 0 : 1) || a - b2);
    for (const i of order){
      const L = list[i], e = labels[i];
      if (!L){ show(e, false); continue; }
      const p = Render.project(L.x, L.y, L.h || 2);
      // появление бейджа — «выпрыгивает» из точки (стартует видимым, кривая --e-pop)
      if (p.on && e.style.display === 'none') e._pop = performance.now() + 420;
      show(e, p.on); if (!p.on) continue;
      const pop = e._pop && performance.now() < e._pop;
      if (cache['wl' + i] !== L.html){ set(e, 'wl' + i, L.html); e._w = 0; } const cls = 'wl' + (L.cls ? ' ' + L.cls : '') + (pop ? ' pop' : ''); if (e.className !== cls){ const grew = cls.length > e.className.length && / near/.test(cls) && !/ near/.test(e.className); e.className = cls; e._w = 0; if (grew) e._pop = performance.now() + 420; }
      if (L.act){ const m = L.go ? 'farmGo' : 'farmAct'; if (e.dataset.arg !== L.act || e.dataset.act !== m){ e.dataset.act = m; e.dataset.arg = L.act; } const k = (L.k || 0).toFixed(2); if (e._k !== k){ e._k = k; e.style.setProperty('--k', k); } }
      else if (e.dataset.act){ delete e.dataset.act; delete e.dataset.arg; }
      if (!e._w){ e._w = e.offsetWidth || 80; e._h = e.offsetHeight || 30; }   // размер меряем только при смене текста — без пересчёта раскладки каждый кадр
      const half = e._w / 2, x = Math.max(half + 4, Math.min(sw - half - 4, p.sx));
      let y = p.sy;
      // раскрытая зона касания вывески вдали (ui.css .wl.far::before: бока −6, верх/низ −10 от внутренней рамки, бордер 2)
      const far = farmM && / far/.test(e.className), px = far ? 4 : 0, py = far ? 8 : 0;
      if (farmM) y = farmY(x, y, half, e._h, px, py);
      else for (let k = 0; k < 3; k++){
        const hit = placed.find(q => Math.abs(q.x - x) < (q.w + e._w) / 2 + 2 && Math.abs(q.y - y) < (q.h + e._h) / 2 + 2);
        if (!hit) break; y = hit.y - (hit.h + e._h) / 2 - 3;
      }
      placed.push(Object.assign(rectOf(x, y, half, e._h, px, py), { x, y, w: e._w, h: e._h }));
      const near = hp && Math.abs(hp.sx - x) < half + 12 && hp.sy < y + 40 && hp.sy > y - e._h - 50;
      const op = near ? (L.act ? '0.7' : '0.45') : ''; if (e.style.opacity !== op) e.style.opacity = op;
      e.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-100%)';
    }
    if (labels.length > list.length) for (let i = list.length; i < labels.length; i++) show(labels[i], false);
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
  // тост: короткая строка сверху; bad — красная кромка (отказ). Появление — «прыжок» от видимого состояния.
  function toast(msg, ms, bad){
    toastEl.innerHTML = msg; toastEl.style.display = 'block'; toastEl.classList.toggle('bad', !!bad);
    toastEl.classList.remove('go'); void toastEl.offsetWidth; toastEl.classList.add('go');
    clearTimeout(toastT); toastT = setTimeout(() => { toastEl.style.display = 'none'; }, ms || UCFG.TOAST_MS);
  }
  // крупная надпись по центру (вывоз): стартует видимой, гаснет сама
  let bannerEl = null, bannerT = 0;
  function banner(text, ms){
    if (!bannerEl){ bannerEl = el('div', 'banner', frame); }
    bannerEl.textContent = text; bannerEl.style.display = 'block'; bannerEl.classList.remove('go'); void bannerEl.offsetWidth; bannerEl.classList.add('go');
    clearTimeout(bannerT); bannerT = setTimeout(() => { bannerEl.style.display = 'none'; }, ms || 1600);
  }
  function fade(on){ fadeEl.style.opacity = on ? '1' : '0'; }

  // --- HUD фермы: пять ресурсов и жетоны; пока груз летит из кузова — число растёт по мере приземления ---
  // Число в чипе догоняет склад с изингом (--e-out), прибавка — «прыжок» чипа, убыль — короткий кивок вниз.
  // hold — награда задания, которая ещё летит к чипу: на складе уже есть, в чипе появится по прилёте.
  let hold = {};
  function farm(M, F){
    const st = document.getElementById('store'); if (!st) return;
    // §5 «Наверху только нужный запас»: ресурсы, которые есть (или летят), ресурс текущей цели, жетоны — когда есть рация или жетоны
    let gres = null; try { const g = typeof Pact !== 'undefined' ? Pact.activeGoal(M) : null; gres = g && g.where && g.where.res; } catch (e) {}
    const keys = Object.keys(RES).filter(r => (M.store[r] || 0) > 0 || (F && F.incoming && F.incoming[r]) || r === gres || (hold[r] || 0) > 0)
      .concat((M.tokens || 0) > 0 || (M.built && M.built.radio) || hold.tokens ? ['tokens'] : []);
    if (!keys.length) keys.push(gres && RES[gres] ? gres : Object.keys(RES)[0]);
    if (st._keys !== keys.join()){
      st._keys = keys.join(); st._v = {};
      st.innerHTML = keys.map(r => '<span class="chip' + (r === 'tokens' ? ' tok' : '') + '" data-r="' + r + '">' + icon(r === 'tokens' ? 'token' : r) + '<b>0</b></span>').join('');
    }
    for (const c of st.children){
      const r = c.dataset.r, n = Math.max(0, (r === 'tokens' ? (M.tokens || 0) : (M.store[r] || 0) - ((F && F.incoming && F.incoming[r]) || 0)) - (hold[r] || 0));
      const v = st._v[r] || (st._v[r] = { to: n, shown: n, stop: null, first: true });
      if (v.first){ v.first = false; c.lastChild.textContent = n; c.classList.toggle('zero', !n && r !== 'tokens'); continue; }
      if (v.to === n) continue;
      const from = v.shown, up = n > v.to; v.to = n; if (v.stop) v.stop();
      Ease.kick(c, up ? 'pulse' : 'dip'); c.classList.toggle('zero', !n && r !== 'tokens');
      v.stop = Ease.tween(Math.min(700, 260 + Math.abs(n - from) * 25), k => { v.shown = Math.round(from + (n - from) * k); c.lastChild.textContent = v.shown; }, Ease.outQuint);
    }
    const cap = typeof pocketCap === 'function' ? pocketCap(M) : 1, rh = icon('ration') + '×' + M.rations + '<small>/' + cap + '</small>';
    if (cache.ration !== rh){ const up = cache.rationN !== undefined && M.rations > cache.rationN; set(rationEl, 'ration', rh); cache.rationN = M.rations; if (up) Ease.kick(rationEl, 'pulse'); }
  }
  // --- кнопка действия двора: { id, icon, label, sub, k (кольцо 0..1), lock, go, quest, dot } или null ---
  function farmAction(a){
    if (!a){ if (actBtn.classList.contains('on')){ actBtn.classList.remove('on'); cache.act = ''; } return; }
    const key = [a.id, a.label, a.sub, a.dot, a.lock, a.go, a.quest, a.poor, a.icon, a.act, a.walking].join('|');
    if (cache.act !== key){
      const was = actBtn.classList.contains('on');
      cache.act = key; actBtn.dataset.arg = a.id; actBtn.dataset.mode = a.act || 'farmAct';
      actBtn.className = 'actbtn' + (a.lock ? ' lock' : a.go ? ' go' : '') + (a.quest ? ' quest' : '') + (a.poor ? ' poor' : '') + (a.walking ? ' walking' : '') + (a.build ? ' build' : '');
      actBtn.innerHTML = '<span class="ab-ic"><svg class="ab-ring" viewBox="0 0 56 56"><circle cx="28" cy="28" r="25"/></svg>' + icon(a.icon) + (a.lock ? '<span class="ab-lk">' + icon('lock') + '</span>' : '') + '</span>' +
        '<span class="ab-t"><b>' + a.label + '</b>' + (a.sub ? '<small>' + a.sub + '</small>' : '') + '</span>' + (a.dot ? '<span class="dot">' + a.dot + '</span>' : '');
      void actBtn.offsetWidth; actBtn.classList.add('on');
      if (was) Ease.kick(actBtn, 'swap');
    }
    const k = (a.k || 0).toFixed(3); if (actBtn._k !== k){ actBtn._k = k; actBtn.style.setProperty('--k', k); actBtn.classList.toggle('count', a.k > 0); }
  }
  // --- трекер задания: значок цели, что сделать, где, полоса прогресса, номер шага ---
  const qState = { id: null, until: 0, html: '' };
  function questPlaque(q, fallback, mode_){
    if (!questEl) return;
    questEl.classList.toggle('hide', mode_ === 'hide');
    if (performance.now() < qState.until) return;                 // идёт момент выполнения — старая плашка ещё вспыхивает
    const id = q ? q.id + ':' + q.i : 'hint:' + fallback;
    const k = q && q.progress ? Math.min(1, q.progress.have / Math.max(1, q.progress.need)) : null;
    const html = q ? '<span class="qp-ic">' + icon(q.icon) + '</span><span class="qp-t"><b>' + q.text + '</b><small>' + q.sub + '</small>' +
        (k !== null ? '<span class="qp-bar"><i></i><em>' + q.progress.have + '/' + q.progress.need + '</em></span>' : '') + '</span><span class="qp-n">' + (q.i + 1) + '/' + q.total + (typeof goalList === 'function' ? '<i class="qp-more">›</i>' : '') + '</span>'
      : fallback ? '<span class="qp-ic dim">' + icon('route') + '</span><span class="qp-t"><b>' + esc(fallback.split(' · ')[0]) + '</b>' + (fallback.includes(' · ') ? '<small>' + esc(fallback.split(' · ').slice(1).join(' · ')) + '</small>' : '') + '</span>' : '';
    if (qState.html !== html){
      const fresh = qState.id !== id; qState.html = html; questEl.innerHTML = html; questEl.dataset.tip = q ? q.text + ' — ' + q.sub : fallback;
      questEl.className = 'qp' + (q ? '' : ' plain') + (mode_ === 'hide' ? ' hide' : '');
      show(questEl, !!html);
      if (fresh && qState.id !== null) Ease.kick(questEl, 'in');
      qState.id = id; questEl._k = -1;
    }
    const bar = questEl.querySelector('.qp-bar i');
    if (bar && questEl._k !== k){ const from = questEl._k < 0 ? 0 : questEl._k; questEl._k = k; Ease.tween(520, e => { bar.style.width = ((from + (k - from) * e) * 100).toFixed(1) + '%'; }, Ease.outQuint); }
  }
  // задание выполнено: плашка вспыхивает с галочкой, награда чипами летит к счётчикам, следующее задание выезжает через 1 с
  function questDone(reward){
    qState.until = performance.now() + 1000;
    questEl.classList.add('done'); Ease.kick(questEl, 'flash');
    const qb = questEl.getBoundingClientRect(), fb = frame.getBoundingClientRect();
    const st = document.getElementById('store');
    Object.keys(reward || {}).forEach((r, i) => {
      const n = reward[r], chip = r === 'rations' ? rationEl : st && st.querySelector('[data-r="' + r + '"]'); hold[r] = (hold[r] || 0) + n;
      const f = el('div', 'qfly', frame); f.innerHTML = icon(r === 'tokens' ? 'token' : r) + '+' + n;
      const x0 = qb.left - fb.left + 40 + i * 26, y0 = qb.top - fb.top + 18, cb = chip ? chip.getBoundingClientRect() : qb, x1 = cb.left - fb.left + cb.width / 2, y1 = cb.top - fb.top + cb.height / 2;
      f.style.transform = 'translate(' + x0 + 'px,' + y0 + 'px) translate(-50%,-50%) scale(1.25)';
      Ease.tween(620, (k, u) => {
        const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - Math.sin(u * Math.PI) * 46, s = 1.25 - 0.45 * k;
        f.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-50%) scale(' + s.toFixed(2) + ')';
      }, Ease.inOut, () => { f.remove(); hold[r] = Math.max(0, (hold[r] || 0) - n); if (typeof Base !== 'undefined') Base.sfx('tick'); }, 260 + i * 110);
    });
  }
  // стрелка к цели задания: над объектом прыгает; цель за кадром — у края экрана, повёрнута к ней
  function questArrow(p, iconId){
    if (!p){ show(arrowEl, false); return; }
    const pr = Render.project(p.x, p.y, p.h + 0.9), s = Render.size(), pad = 34, top = 80, bot = 200;
    show(arrowEl, true);
    const off = pr.z > 1 || pr.sx < pad || pr.sx > s.w - pad || pr.sy < top || pr.sy > s.h - bot;
    const key = (iconId || '') + (off ? 'e' : 'o'); if (arrowEl._key !== key){ arrowEl._key = key; arrowEl.className = 'qarrow' + (off ? ' edge' : ''); arrowEl.innerHTML = '<i></i>' + (off ? '<b>' + icon(iconId || 'route') + '</b>' : ''); }
    let x = pr.sx, y = pr.sy, a = 0;
    if (off){
      const cx = s.w / 2, cy = s.h / 2; let dx = pr.sx - cx, dy = pr.sy - cy; if (pr.z > 1){ dx = -dx; dy = -dy; }
      const kx = dx ? ((dx > 0 ? s.w - pad : pad) - cx) / dx : 1e9, ky = dy ? ((dy > 0 ? s.h - bot : top) - cy) / dy : 1e9, k = Math.min(kx, ky);
      x = cx + dx * k; y = cy + dy * k; a = Math.atan2(dy, dx) * 180 / Math.PI - 90;
    }
    arrowEl.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    arrowEl.style.setProperty('--a', a.toFixed(1) + 'deg');
  }

  // --- оверлеи ---
  // Режим листа по ключу экрана: sheet — нижний лист базы под полосой ресурсов, dlg — диалог по центру, lvl — карточки уровня
  // поверх рейда, raid — лист рюкзака в рейде. Тело .sb прокручивается, низ .sf — главная кнопка под большим пальцем.
  let openKey = null, closeT = 0;
  const MODE = { levelup: 'lvl', bag: 'raidsheet', bagfull: 'raidsheet', pause: 'dlg', settings: 'dlg', result: 'dlg' };
  const TAB_ORDER = ['bench-bp', 'bench-make', 'bench-start', 'hero', 'map-sawmill', 'map-depot', 'map-industry'];
  function setOverlayMode(key){
    const m = MODE[key] || 'sheet';
    overlay.className = 'on ' + (m === 'raidsheet' ? '' : m);
  }
  function scrollEl(){ return card.querySelector('.sb') || card; }
  function show_(html, key, keepScroll){
    clearTimeout(closeT);
    const was = overlay.classList.contains('on') && !overlay.classList.contains('closing'), same = was && key && key === openKey;
    const sc = same && keepScroll ? scrollEl().scrollTop : 0;
    setOverlayMode(key); card.innerHTML = html; card.scrollTop = 0;
    const sb = scrollEl(); sb.scrollTop = sc;
    // появление листа — только при открытии, не при перерисовке; соседняя вкладка — сдвиг тела в сторону вкладки
    card.classList.remove('go');
    if (!was){ void card.offsetWidth; card.classList.add('go'); }
    else if (!same && key && openKey && TAB_ORDER.includes(key) && TAB_ORDER.includes(openKey) && sb !== card){ sb.classList.add(TAB_ORDER.indexOf(key) > TAB_ORDER.indexOf(openKey) ? 'tabin-r' : 'tabin-l'); }
    // новый экран: отмеченный data-focus элемент (выбранная высадка на карте) — в видимой части тела листа
    if (!same && sb !== card){ const f = card.querySelector('[data-focus]'); if (f){ const fr = f.getBoundingClientRect(), br = sb.getBoundingClientRect(); if (fr.bottom > br.bottom - 4) sb.scrollTop += fr.bottom - br.bottom + 12; } }
    openKey = key || null;
    countUp(card);
  }
  function open(html, key){ show_(html, key, false); }
  // экран базы: тот же key — перерисовка на месте (прокрутка сохраняется), новый — сверху
  function openHtml(html, key){ show_(html, key, true); }
  function close(){
    openKey = null;
    const rm = document.body.classList.contains('rm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (rm || !overlay.classList.contains('on')){ overlay.className = ''; card.innerHTML = ''; return; }
    overlay.classList.add('closing'); clearTimeout(closeT);
    closeT = setTimeout(() => { overlay.className = ''; card.innerHTML = ''; }, 140);
  }
  // счётчики: [data-count="18"] — число растёт от 0 до значения (итог рейда); без анимации — сразу итог
  function countUp(root){
    const els = root.querySelectorAll('[data-count]'); if (!els.length) return;
    if (document.body.classList.contains('rm') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    els.forEach((e, i) => {
      const to = +e.dataset.count, pre = e.dataset.pre || '', t0 = performance.now() + 120 + i * 140, dur = 520;
      if (!(to > 1)) return;
      e.textContent = pre + '0';
      const tick = now => { const k = Math.min(1, Math.max(0, (now - t0) / dur)); e.textContent = pre + Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1 && e.isConnected) requestAnimationFrame(tick); else if (k >= 1){ e.parentNode && e.parentNode.classList.add('landed'); if (typeof Base !== 'undefined') Base.sfx('tick'); } };
      requestAnimationFrame(tick);
    });
  }
  // лист: шапка-шильдик, вкладки, прокручиваемое тело, низ с главной кнопкой
  function sheet(o){
    return '<div class="sh"><div class="plq' + (o.plq ? ' ' + o.plq : '') + (String(o.title).length > 9 || o.tcls === 'long' ? ' long' : '') + '">' + (o.icon || '') + '<span class="h-l">' + o.title + '</span></div></div>' +
      (o.tabs || '') + '<div class="sb">' + (o.sub ? '<p class="sub">' + o.sub + '</p>' : '') + o.body + '</div>' + (o.foot ? '<div class="sf">' + o.foot + '</div>' : '');
  }
  function shapeHtml(id){
    const I = ITEMS[id]; if (!I || !I.shape || !I.shape.length) return '';
    let w = 1, h = 1; for (const [x, y] of I.shape){ w = Math.max(w, x + 1); h = Math.max(h, y + 1); }
    let s = '<span class="shape" style="grid-template-columns:repeat(' + w + ',12px)">';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) s += '<i class="' + (I.shape.some(c => c[0] === x && c[1] === y) ? 'on' : '') + '"></i>';
    return s + '</span>';
  }
  const KIND_TARGET = { weapon: 'сама бьёт ближайших', mod: 'усиливает соседей в рюкзаке', gear: 'работает, пока лежит в рюкзаке' };
  function itemInfo(id, n, affects){
    const I = ITEMS[id], isRes = !!RES[id];
    const d = isRes ? 'Стройматериал: вывези — ляжет на склад.' : (I ? I.desc : '');
    const cells = isRes ? 1 : I ? I.cells : 1, tgt = isRes ? 'до ' + CFG.STACK + ' в клетке' : I && I.target ? I.target : I && KIND_TARGET[I.kind] || '';
    const tags = (tgt ? '<span class="tag">' + tgt + '</span>' : '') + '<span class="tag">' + shapeHtml(id) + ' ' + cells + ' кл.</span>' +
      (affects && affects.length ? '<span class="tag" style="color:var(--tl-hi)">→ ' + affects.map(nameOf).join(', ') + '</span>' : '');
    return '<div class="info">' + art(id, { size: 'sm', r: isRes ? '' : undefined }) + '<div style="min-width:0"><div class="t">' + nameOf(id) + (n > 1 ? ' ×' + n : '') + '</div><div class="d">' + d + '</div><div class="tags">' + tags + '</div></div></div>';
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
      const aff = opts && opts.aff && opts.aff.includes(it.uid), out = opts && opts.out && opts.out.includes(it.uid);
      const kd = RES[it.id] ? 'res' : (ITEMS[it.id] && ITEMS[it.id].kind) || '';
      const tmp = it.from !== 'kit' && typeof Game !== 'undefined' && Game.temporary && Game.temporary(it.id);   // §6: «на эту вылазку» видно уже в пути
      // §7: катушка и шайба рядом — пара подсвечена (искра перескакивает на второго)
      const PAIR = { coil: 'washer', washer: 'coil' }, pr = PAIR[it.id] && typeof bagNeighbors === 'function' && bagNeighbors(R, it.uid).some(o => o.id === PAIR[it.id]);
      h += '<div class="it ' + kd + (sel === it.uid ? ' sel' : '') + (aff ? ' aff' : '') + (out ? ' out' : '') + (tmp ? ' tmp' : '') + (pr ? ' pairk' : '') + (it.from === 'kit' ? ' kit' : '') + '" data-uid="' + it.uid + '" data-act="' + ((opts && opts.act) || 'bagSel') + '" data-arg="' + it.uid + '" style="grid-column:' + (x0 + 1) + '/' + (x1 + 2) + ';grid-row:' + (y0 + 1) + '/' + (y1 + 2) + '">' + icon(it.id) + (RES[it.id] ? '<b>' + it.n + '</b>' : '') + (tmp ? '<i class="tmpk">на вылазку</i>' : '') + '</div>';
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
  // ситуация перка (tag ядра) → чип на карточке уровня
  const SIT = { weapon: ['оружие', 'or'], line: ['линия', 'rd'], surround: ['кольцо', 'pu'], heavy: ['тяжёлый', 'st'], lowhp: ['на грани', 'pk'], streak: ['серия', 'gd'], util: ['польза', 'gn'], item: ['вещь', 'bl'] };
  const CARDS = {
    levelup(R){
      const ch = Array.isArray(R.choice) ? R.choice : [], lv = R.upLv || {};
      return '<div class="lv-top"><div class="plq gold">' + perkImg('levelup', 'xp') + '<span class="h-l">Новый уровень</span><span class="lv-n">' + R.hero.level + '</span></div><p class="sub">Бой на паузе — выбери одно до конца вылазки</p></div>' +
        '<div class="lv-list n' + ch.length + '">' + ch.map((u, i) => {
          const sit = SIT[u.tag] || ['перк', 'or'], now = lv[u.id] || 0, max = u.max || 1;
          let pips = ''; for (let k = 0; k < max; k++) pips += '<i class="' + (k < now ? 'on' : k === now ? 'nx' : '') + '"></i>';
          return '<div class="lv-card s-' + sit[1] + '" data-act="upgrade" data-arg="' + i + '" style="--i:' + i + '"><span class="lv-chip">' + sit[0] + '</span>' +
            '<span class="art">' + perkImg(u.id, u.icon || upgradeIcon(u)) + '</span><div class="lv-b"><div class="t">' + (u.name || u.id) + '</div>' + (max > 1 ? '<div class="lv-pips">' + pips + '</div>' : '') + '<div class="d">' + (u.desc || '') + '</div></div></div>';
        }).join('') + '</div>';
    },
    bag(R, sel){
      const it = R.bag.items.find(q => q.uid === sel), aff = it ? affectsOf(R, it.uid) : [];
      const affIds = aff.map(u => (R.bag.items.find(q => q.uid === u) || {}).id).filter(Boolean);
      const used = R.bag.items.reduce((a, q) => a + q.cells.length, 0);
      return sheet({ title: 'Рюкзак', icon: icon('rack'), sub: it ? '' : 'Бой на паузе · тяни вещь — переложить, тап — что делает',
        body: bagGrid(R, sel, { aff }) + '<div class="bag-cap">' + used + ' / ' + R.bag.cols * R.bag.rows + ' клеток</div>' +
          (it ? itemInfo(it.id, it.n, affIds) + '<div class="row" style="margin-top:8px">' + (it.cells.length > 1 ? '<button class="btn steel small" data-act="rotate" data-arg="' + it.uid + '">⟳ Повернуть</button>' : '') + '<button class="btn steel small" data-act="drop" data-arg="' + it.uid + '">Выбросить</button></div>' : ''),
        foot: '<button class="btn teal big" data-act="closeBag">В бой</button>' });
    },
    // §5 «Обмен»: до решения видно, какие клетки освободятся, что останется на земле и чем это грозит цели.
    // Одно подтверждение — вся замена (план ядра bagSwapPlan); тап по своей вещи — другой вариант; «Пройти мимо» — ничего не меняет.
    bagfull(R, sel){
      const TAKE_SHORT = { disc: 'диск', coil: 'катушку', washer: 'шайбу', alarm: 'будильник', spring: 'пружину', lamp: 'фонарь', nailgun: 'гвоздомёт', pneumo: 'пневмоблок', axehead: 'топор', key_firepost: 'ключ', freqlog: 'журнал' };
      const ch = R.choice || {}, p = ch.pickup || ch.item || ch;
      const fid = p.item || p.res || p.id || '?', n = p.n || 1;
      const plan = typeof Pact !== 'undefined' ? Pact.swapPlan(R, sel !== null && sel !== undefined ? sel : undefined) : null;
      const out = plan && plan.uids ? plan.uids : [], loss = (plan && plan.loss) || {};
      const lossL = Object.keys(loss).filter(k => loss[k] > 0);
      const low = t => String(t).charAt(0).toLowerCase() + String(t).slice(1);
      let warn = '';
      // цель дома (активная строка goalList): нужно amounts[r].need; есть = внесено + на складе + в рюкзаке (+ сама находка, если это сырьё)
      try {
        const g = typeof Pact !== 'undefined' && typeof G !== 'undefined' ? Pact.activeGoal(G.M) : null, am = g && g.raw && g.raw.amounts;
        if (am) for (const r of lossL){ const a = am[r]; if (!a || !a.need) continue;
          const inc = fid === r ? n : 0, have = (a.paid || 0) + (a.stored || 0) + (typeof bagCount === 'function' ? bagCount(R, r) : 0) + inc, after = have - loss[r];
          warn += '<div>' + esc(String(g.text).split(' · ')[0]) + ' · ' + icon(r) + Math.min(have, a.need) + ' → ' + Math.max(0, Math.min(after, a.need)) + ' из ' + a.need + (after >= a.need ? ' · хватит' : ' · не хватит ' + (a.need - after)) + '</div>'; }
      } catch (e) {}
      const lossHtml = lossL.length ? '<div class="swapcost"><span class="sc-l">Оставишь на земле</span>' + lossL.map(k => '<span class="ci plain">' + icon(k) + (loss[k] > 1 || RES[k] ? loss[k] : '') + '</span>').join('') + '</div>' : '';
      return sheet({ title: 'Рюкзак полон', plq: 'red', icon: icon('rack'),
        body: '<div class="sect">Находка</div>' + itemInfo(fid, n) +
          '<div class="sect">' + (out.length ? 'Освободится — красные клетки' : 'Освободить место — тапни свою вещь') + '</div>' + bagGrid(R, sel, { act: 'bagfullSel', out }) +
          lossHtml + (warn ? '<div class="swapwarn">' + warn + '</div>' : '') +
          '<p class="sub" style="margin-top:6px">Тап по своей вещи — поменять другую. Бой на паузе.</p>',
        foot: '<button class="btn steel" data-act="leave">Пройти мимо</button>' + (out.length ? '<button class="btn green" data-act="swap" data-arg="' + (sel !== null && sel !== undefined ? sel : '') + '">Взять ' + esc(TAKE_SHORT[fid] || low(nameOf(fid))) + '</button>' : '') });
    },
    // пауза: после сворачивания и перезагрузки вылазка ждёт здесь (§6 «Возврат»)
    pause(R, o){
      o = o || {}; const g = o.goal, T = o.truck, t = Math.floor(R.t || 0);
      const res = {}; for (const it of R.bag.items) if (RES[it.id]) res[it.id] = (res[it.id] || 0) + it.n;
      const cargo = Object.keys(res).map(k => '<span class="ci plain">' + icon(k) + res[k] + '</span>').join('') + R.bag.items.filter(it => !RES[it.id] && it.from !== 'kit').map(it => '<span class="ci plain">' + icon(it.id) + '</span>').join('') + (o.key ? '<span class="ci plain belt">' + icon('key_firepost') + '<small>ключ</small></span>' : '') + (R.trophy ? '<span class="ci plain belt">' + icon(R.trophy === 'cable' ? 'route' : 'truck') + '<small>' + (R.trophy === 'cable' ? 'трос' : 'подвеска') + '</small></span>' : '') + (R.ammo > 0 || R.hasPulse ? '<span class="ci plain">' + icon('ammo') + (R.ammo || 0) + '</span>' : '');
      const zn = MAPS[R.mapId] && MAPS[R.mapId].zones && MAPS[R.mapId].zones[R.zone || 0];
      return sheet({ title: 'Пауза', icon: icon('route'),
        body: '<div class="stats"><span class="tag">' + esc((MAPS[R.mapId] || {}).name || '') + (zn ? ' · ' + esc(zn.name) : '') + '</span><span class="tag">⏱ ' + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') + '</span><span class="tag">' + icon('heart') + Math.ceil(R.hero.hp) + '/' + R.hero.hpMax + '</span></div>' +
          (g ? '<div class="goal qg"><span class="gq">' + icon(g.icon || 'route') + '</span><span><b>' + esc(g.text) + '</b>' + (g.need > 1 ? '<small>' + Math.min(g.have, g.need) + ' из ' + g.need + '</small>' : '') + '</span></div>' : '') +
          '<div class="sect">Груз</div><div class="cost">' + (cargo || '<span class="ln">пусто</span>') + '</div>' +
          (T && T.state === 'coming' ? '<p class="sub">Пикап будет через ' + Math.ceil(T.left) + ' с</p>' : T && T.state === 'parked' ? '<p class="sub">Пикап ждёт на площадке</p>' : ''),
        foot: '<button class="btn steel back" data-act="abandon">Бросить</button><button class="btn teal big fit" data-act="resume">Продолжить</button>' });
    },
    settings(G){
      const s = G.settings, inRaid = !!(G.R && G.base === 'raid');
      return sheet({ title: 'Настройки', icon: GEAR_SVG.replace('width="24" height="24"', 'class="gear"'),
        body: '<div class="sect">Игра</div><div class="toggle"><span>Звук</span><button class="sw' + (s.muted ? '' : ' on') + '" data-act="mute" aria-label="Звук"></button></div>' +
          '<div class="toggle"><span>Вибрация</span><button class="sw' + (s.noVibe ? '' : ' on') + '" data-act="vibe" aria-label="Вибрация"></button></div>' +
          '<div class="toggle"><span>Меньше движения<small>без тряски и вспышек, контур цели остаётся</small></span><button class="sw' + (s.reducedMotion ? ' on' : '') + '" data-act="rm" aria-label="Меньше движения"></button></div>' +
          '<div class="sect sep">Для плейтеста · не для игры</div><div class="cheats">' +
          '<button class="btn dash" data-act="demo">Демо-рейд: диск в первой мастерской</button>' +
          '<button class="btn dash" data-act="give">+10 каждого ресурса, +20 жетонов</button>' +
          '<button class="btn dash" data-act="unlock">' + (G.M && G.M.unlockAll ? 'Всё открыто ✓ (ещё раз)' : 'Открыть всё: чертежи, высадки, двери') + '</button>' +
          (inRaid ? '<button class="btn dash" data-act="abandon">Бросить вылазку (как гибель)</button>' : '') +
          '<button class="btn dash' + (G.resetArm ? ' armed' : '') + '" data-act="reset">' + (G.resetArm ? 'Точно сбросить? Нажми ещё раз' : 'Сбросить прогресс') + '</button></div>' +
          '<p class="sub" id="ver" style="margin:12px 0 0">До ворот · ' + (typeof APP !== 'undefined' && APP.VERSION ? APP.VERSION : '') + '</p>',
        foot: '<button class="btn teal" data-act="closeSettings">Назад</button>' });
    },
  };
  // картинка перка: оружие, вещь рюкзака или ситуация
  function upgradeIcon(u){
    const id = (u && u.id) || '', nd = u && u.needs;
    if (nd) return nd; if (u && u.weapon) return u.weapon === 'nailer' ? 'nailer' : u.weapon;
    const by = { hero_hp: 'jacket', boots: 'straps', pockets: 'rack', hands: 'mod_tape' }; if (by[id]) return by[id];
    return { line: 'mod_nails', surround: 'guards', heavy: 'mod_weight', lowhp: 'heart', streak: 'spring', util: 'ration', item: 'rack' }[u && u.tag] || 'rack';
  }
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
  function card_(name, ...a){ open(CARDS[name](...a), name); }
  return { perkImg, farmAction, questPlaque, questDone, questArrow, init, setMode, raid, farm, hint, banner, worldLabels, float, updateFloats, clearFloats, toast, fade, open: card_, openHtml, close, nearestNeed, icon, art, sheet, show, rarityOf, get overlayOn(){ return overlay.classList.contains('on'); } };
})();
