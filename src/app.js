'use strict';
// app.js — оболочка «До ворот»: состояние G, сейв, экраны (goto), цикл с фиксированным шагом от абсолютного времени,
// события ядра → эффект + звук + журнал [game], ферма (ходьба, стройка, грядка, верстак, ворота), дебаг-хук window.DO_VOROT.

/* TUNE — временные переопределения баланса ядра. Каждое перечислено в отчёте треда; сводит ведущий в core.js. */
const TUNE = {
};
for (const k in TUNE) CFG[k] = TUNE[k];
/* КОНЕЦ TUNE */

const APP = {
  VERSION: 'v0.3.2 · 12.12.2026', // показывается в настройках и в хуке DO_VOROT.version — по ней сверяют выкладку
  SAVE_KEY: 'do-vorot.v3',   // localStorage: { M, settings } — v0.3 с чистого старта (сейв v1 не читаем и не трогаем)
  MAX_SUB: 8,                // лимит подшагов ядра за кадр (защита от спирали)
  HITSTOP_MS: 45,            // стоп-кадр на сильном ударе (DESIGN «Ощущение в руке»)
  END_WON_S: 2.2,            // от хлопка двери до экрана итога, с
  END_DEAD_S: 1.5,           // от гибели до экрана итога, с
  FARM_R: 2.2,               // радиус зоны верстака, м (рация — 2,35: зоны соприкасаются)
  FARM_DWELL: 0.75,          // сколько постоять у верстака, рации, стройки — и экран откроется сам (кольцо на бейдже и кнопке), с
  GATE_DWELL: 0.55,          // то же у ворот
  ZONE_HYST: 0.35,           // запас зоны объекта: текущий держится, пока сосед не ближе на столько, м
  QUEST_FIRST_S: 0.8,        // после входа во двор до первого засчитывания задания, с
  QUEST_GAP_S: 1.6,          // между засчитанными подряд заданиями (вспышка, награда, следующее выезжает), с
  FLY_S: 0.55,               // перелёт материала на ферме, с
  FLY_GAP: 0.07,             // интервал между летящими досками, с
  FLY_MAX: 40,               // больше штук за выгрузку не летит (остальное ложится сразу) — кадр не тонет в перелётах
  FPS_N: 120,                // окно замера кадра
  FARM_SPEED: 5.0,           // скорость героя во дворе, м/с (в рейде — CFG.HERO_SPEED ядра; дома шагаем легче)
  BIRD_EVERY: [4, 9],        // птица во дворе раз в столько секунд
  RISE_S: 1.1,               // стройка: постройка поднимается из земли, с
  YARD_S: 1.8,               // расширение: забор отъезжает на новое место, с
  RADIO_FIX_S: 1.2,          // ремонт рации: антенна выдвигается, лампа загорается, с
  CALL_DELAY_S: 0.9,         // после ремонта (или по приезде) до первого вызова по рации, с
};
// Двор фермы 0.3.2: живой, не по линейке. Система координат ядра (x вправо, y вглубь); rot — поворот против часовой, рад
// (в сцене это rotation.y). Ворота сверху, верстак слева от центра наискось, грядки слева не параллельно, рация ниже
// верстака (зоны соприкасаются — между ними нет «мёртвого» места), пикап справа наискось, склад кучами внизу справа.
// Задний двор (стройка yard2) — справа за забором x = w0: после стройки забор отъезжает до x = w1, там стенд и лаборатория.
// Столкновения: прямоугольники с поворотом { cx, cy, w, h, rot } и круги { cx, cy, r } — props и стены строятся из этих же
// данных, render.js ставит модели в те же точки.
const FARM = {
  w0: 13, w1: 22, h: 20,
  get w(){ return (G.M && G.M.built && G.M.built.yard2 && !(G.F && G.F.pending && G.F.pending.yard2)) ? this.w1 : this.w0; },
  hero: { x: 8.3, y: 9.8 }, back: { x: 8.7, y: 9.2 },
  gate: { x: 7.2, y: 20 }, gateZone: { x: 7.1, y: 18.0 },
  shed: { x: 0.35, y: 15.7, w: 3.4, h: 3.2, rot: 0.12 }, tower: { x: 11.75, y: 18.05, rot: 0.35 },
  truck: { x: 10.7, y: 12.3, rot: 0.38 },                                    // центр; кузов — к +y (к воротам)
  piles: { wood: { x: 10.0, y: 6.4, rot: 0.35 }, metal: { x: 11.65, y: 4.45, rot: -0.28 }, cloth: { x: 8.75, y: 2.2, rot: 0.5 },
           bolts: { x: 10.6, y: 1.55, rot: 0.15 }, elec: { x: 12.05, y: 2.25, rot: -0.35 } },
  get wood(){ return this.piles.wood; }, get metal(){ return this.piles.metal; },
  bench: { x: 5.0, y: 12.45, rot: -0.32 }, benchZone: { x: 4.75, y: 10.75 },
  // места строек; act — экран у готовой постройки; back: true — на заднем дворе; zone — где стоять, чтобы действовать
  sites: {
    bed1: { x: 2.15, y: 10.3, w: 2.1, h: 3.6, rot: 0.13 }, bed2: { x: 2.45, y: 5.3, w: 2.1, h: 3.0, rot: -0.11 },
    radio: { x: 6.9, y: 5.55, w: 1.7, h: 1.1, rot: 0.28, act: 'radio', zone: { x: 6.55, y: 7.15, r: 2.35 } },
    yard2: { x: 12.35, y: 8.1, w: 1.2, h: 2.6, zone: { x: 11.55, y: 8.1, r: 1.8 } },
    stand: { x: 17.2, y: 13.5, w: 2.6, h: 1.0, rot: -0.22, act: 'stand', back: true, zone: { x: 16.85, y: 11.95, r: 2.2 } },
    lab:   { x: 18.4, y: 5.9, w: 3.0, h: 2.2, rot: 0.18, act: 'lab', back: true, zone: { x: 18.75, y: 3.7, r: 2.2 } },
    rack:  { x: 4.6, y: 2.4, w: 1.7, h: 1.7 },                                     // только старое ядро v0.2
  },
  // живой беспорядок: kind — модель в render.js; solid — препятствие ({ w, h } прямоугольник или { r } круг)
  props: [
    { kind: 'barrel', x: 4.35, y: 17.75, rot: 0.4, c: 0x5f87a8, solid: { r: 0.42 } },
    { kind: 'barrel', x: 4.95, y: 18.55, rot: 1.1, c: 0xa8452f, solid: { r: 0.42 } },
    { kind: 'barrel', x: 12.35, y: 15.75, rot: 0.2, c: 0x7d8a6a, tilt: 0.12, solid: { r: 0.42 } },
    { kind: 'crates', x: 9.55, y: 18.7, rot: 0.32, solid: { w: 0.95, h: 0.95 } },
    { kind: 'crate', x: 0.95, y: 7.75, rot: -0.25, s: 0.8, solid: { w: 0.78, h: 0.78 } },
    { kind: 'woodpile', x: 0.62, y: 13.55, rot: 0.05, solid: { w: 0.7, h: 2.5 } },
    { kind: 'tires', x: 8.25, y: 15.55, rot: 0, solid: { r: 0.5 } },
    { kind: 'line', x: 0.85, y: 1.35, x2: 4.7, y2: 2.35, solid: { r: 0.15 } },   // верёвка с бельём: два столба
    { kind: 'bucket', x: 3.85, y: 8.05, rot: 0.3 },
    { kind: 'can', x: 3.95, y: 12.75, rot: -0.6 },
    { kind: 'sacks', x: 12.3, y: 10.35, rot: -0.4, solid: { w: 0.7, h: 0.9 } },
    { kind: 'bush', x: 0.55, y: 19.35, s: 1.15, solid: { r: 0.55 } },
    { kind: 'bush', x: 12.5, y: 0.6, s: 0.9, solid: { r: 0.45 } },
    { kind: 'bush', x: 5.55, y: 0.5, s: 0.75 },
    { kind: 'bush', x: 0.5, y: 4.0, s: 0.85, solid: { r: 0.42 } },
    { kind: 'bush', x: 9.6, y: 19.55, s: 0.7 },
    { kind: 'stone', x: 7.9, y: 9.1, s: 0.7 }, { kind: 'stone', x: 3.4, y: 15.0, s: 0.55 }, { kind: 'stone', x: 11.1, y: 16.9, s: 0.6 },
  ],
  // задний двор: появляется, когда забор отъехал (столкновения — только при L.w > w0)
  backProps: [
    { kind: 'stump', x: 19.65, y: 9.6, rot: 0.3, solid: { r: 0.48 } },
    { kind: 'logs', x: 20.75, y: 10.05, rot: 0.32, solid: { w: 1.35, h: 0.6 } },
    { kind: 'barrel', x: 20.9, y: 17.55, rot: 0.5, c: 0x5f87a8, solid: { r: 0.42 } },
    { kind: 'crate', x: 14.2, y: 17.9, rot: 0.6, s: 0.9, solid: { w: 0.85, h: 0.85 } },
    { kind: 'bush', x: 21.2, y: 2.1, s: 0.8, solid: { r: 0.4 } }, { kind: 'bush', x: 14.0, y: 1.2, s: 0.7 }, { kind: 'bush', x: 21.25, y: 14.4, s: 0.75, solid: { r: 0.38 } },
    { kind: 'line', x: 15.0, y: 16.4, x2: 18.4, y2: 17.4, solid: { r: 0.15 } },
  ],
  // тропинки (утоптанная земля) и колея от пикапа: ломаные, render сглаживает в кривые
  paths: [
    [[7.2, 21.5], [6.9, 18.6], [6.0, 16.3], [4.9, 14.6], [4.0, 11.2], [5.1, 9.1], [6.5, 7.6], [6.2, 5.0], [4.9, 2.9], [3.1, 1.6]],
    [[4.2, 9.9], [3.4, 8.1], [3.6, 6.2], [3.9, 4.0]],
    [[6.5, 7.6], [8.4, 7.4], [9.4, 5.0], [9.9, 3.1]],
    [[8.4, 7.4], [10.4, 8.4], [12.1, 8.2], [13.9, 8.3], [15.4, 9.9], [16.6, 11.7]],
    [[13.9, 8.3], [15.2, 6.4], [17.1, 4.4], [18.7, 3.4]],
  ],
  ruts: [[7.25, 21.5], [7.6, 19.0], [8.75, 16.9], [9.85, 14.45]],
};

const G = {
  base: 'farm', over: null, R: null, M: null, F: null, settings: { muted: false, reducedMotion: false },
  held: null, botPolicy: null, god: false, speed: 1, acc: 0, last: 0, vt: 0, freezeUntil: 0, timers: [],
  ending: null, result: null, unload: null, sel: null, resetArm: false, journal: [], frameMs: [], xpStreak: 0, xpAt: -9, half: {}, hintAt: 0,
};
const T0 = performance.now();

// --- журнал [game]: одна строка на событие (PROTO-BASE §11) ---
function log(kind, name, info){
  const line = '[game] ' + JSON.stringify({ t: +((performance.now() - T0) / 1000).toFixed(3), kind, name, info: info || '' });
  console.log(line); G.journal.push(line); if (G.journal.length > 600) G.journal.splice(0, 100);
}
function later(sec, fn){ G.timers.push({ at: G.vt + sec, fn }); }
function fxLog(name, dur, info){ log('fx.start', name, info); later(dur, () => log('fx.end', name, info)); }
// известные типы снарядов звучат по событиям ядра; у незнакомого — общий звук
const Game = { questLine: () => questLine(), log, fx: fxLog, later: (sec, fn) => later(sec, fn), cmd: c => cmd(c), vt: () => G.vt, act: (a, arg) => act(a, arg), raid: () => G.R, shot: t => { if (!['disc', 'nail', 'spark', 'alarm'].includes(t)) Sfx.play('shot', { info: t }); }, bagMove: (uid, cell, rot) => bagMoveUI(uid, cell, rot) };

// --- сейв ---
function merge(base, saved){
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return saved === undefined ? base : saved;
  const out = Array.isArray(base) ? [] : Object.assign({}, base);
  for (const k in saved) out[k] = (base && typeof base[k] === 'object' && base[k] && !Array.isArray(base[k])) ? merge(base[k], saved[k]) : saved[k];
  return out;
}
function save(){ try { localStorage.setItem(APP.SAVE_KEY, JSON.stringify({ M: G.M, settings: G.settings })); } catch (e) {} }
function load(){
  G.M = createMeta(Date.now());
  try {
    const s = JSON.parse(localStorage.getItem(APP.SAVE_KEY) || 'null');
    if (s && s.M) G.M = merge(G.M, s.M);
    if (s && s.settings) G.settings = Object.assign(G.settings, s.settings);
  } catch (e) {}
  metaTick(G.M, Date.now());
}
function applySettings(){
  Sfx.setMuted(G.settings.muted); Render.setReducedMotion(G.settings.reducedMotion); FX.setReduced(G.settings.reducedMotion);
  document.body.classList.toggle('rm', !!G.settings.reducedMotion);
}

// --- экраны ---
function screen(){ return G.over || G.base; }
// Хеш в адресе повторяет экран (PROTO-BASE §6): перезагрузка открывает то же место. replaceState не будит hashchange.
function setHash(name){
  const h = name === 'raid' && G.R ? 'raid-' + (G.R.opts && G.R.opts.demo ? 'demo' : G.R.mapId) : name;
  try { if (location.hash.slice(1) !== h) history.replaceState(null, '', '#' + h); } catch (e) {}
}
function openOver(name){
  G.over = name; G.sel = null; Input.release();
  renderOver(); log('screen', name, G.base); setHash(name);
}
function renderOver(){
  const R = G.R, n = G.over;
  if (n === 'levelup') UI.open('levelup', R);
  else if (n === 'bag') UI.open('bag', R, G.sel);
  else if (n === 'bagfull') UI.open('bagfull', R, G.sel);
  else if (n === 'result-won' || n === 'result-dead') UI.openHtml(Base.resultScreen(G.result), 'result');
  else if (n === 'settings') UI.open('settings', G);
  else if (Base.isScreen(n)) UI.openHtml(Base.render(n, G.M), n);   // экраны базы: перерисовка того же экрана не сбрасывает прокрутку
}
function closeOver(){ const was = G.over; G.over = null; UI.close(); G.resetArm = false; if (was){ log('screen', G.base, 'from=' + was); setHash(G.base); } }

const BASE_ALIAS = { map: () => 'map-' + (Base.S.group || 'sawmill'), bench: () => 'bench-' + benchTab(), workbench: () => 'bench-' + benchTab() };
function goto(s){
  s = String(s || '').replace(/^#/, '');
  if (s === 'unlock'){ unlockAll(); s = 'farm'; }
  if (BASE_ALIAS[s]) s = BASE_ALIAS[s]();
  if (s.startsWith('raid')){
    const p = s.split('-'), m = p[1];
    if (m === 'demo') startRaid('sawmill', CFG.DEMO_SEED, { demo: true });
    else startRaid(MAPS[m] ? m : 'sawmill', undefined, p[2] !== undefined ? { drop: +p[2] || 0 } : undefined);
    return state();
  }
  // рейд у особых мест мира: арена мини-босса, пожарный пост, диспетчерская (ключница)
  if (/^boss-/.test(s) || s === 'firepost' || s === 'dispatch'){
    const g = s === 'firepost' ? 'sawmill' : s === 'dispatch' ? 'depot' : s.slice(5);
    startRaid(MAPS[g] ? g : 'sawmill');
    const map = MAPS[G.R.mapId], R = G.R;
    let pt = null;
    if (s.startsWith('boss-') && map.boss) pt = { x: map.boss.x, y: map.boss.y - (map.boss.r || 8) - 1.5 };
    else { const kind = s === 'firepost' ? 'firepost' : 'keybox', st = (R.stashes || []).find(q => q.kind === kind) || (map.stashes || []).find(q => q.kind === kind); if (st) pt = { x: st.x, y: st.y - 2.2 }; }
    if (pt) tp(pt.x, pt.y); else UI.toast('Этого места в мире ещё нет (ядро мира v0.3)');
    log('event', 'gotoPlace', s + (pt ? ' ' + pt.x.toFixed(1) + ',' + pt.y.toFixed(1) : ' нет'));
    return state();
  }
  const ensureRaid = () => { if (!G.R || G.base !== 'raid' || G.R.phase === 'won' || G.R.phase === 'dead') startRaid('sawmill'); if (G.over) closeOver(); };
  if (Base.isScreen(s)){ if (G.base !== 'farm') enterFarm(); openOver(s); return state(); }
  switch (s){
    case 'farm': enterFarm(); break;
    case 'settings': openOver('settings'); break;
    case 'levelup': ensureRaid(); if (G.R.phase === 'play'){ G.R.phase = 'levelup'; G.R.choice = UPGRADES.slice(0, 3); } openOver('levelup'); break;
    case 'bag': ensureRaid(); openOver('bag'); break;
    case 'bagfull': {
      ensureRaid(); const R = G.R, res = Object.keys(RES)[0];
      while (bagAdd(R, res, CFG.STACK)) {}
      R.phase = 'bagfull'; R.choice = { pickup: { id: R.nextId++, kind: 'item', item: ITEMS.nailgun ? 'nailgun' : Object.keys(ITEMS)[0], n: 1, x: R.hero.x + 1, y: R.hero.y }, fits: false };
      openOver('bagfull'); break;
    }
    case 'result-won': case 'result-dead': {
      const kind = s.slice(7);
      if (!G.result || G.result.outcome !== kind) G.result = kind === 'won'
        ? { outcome: 'won', group: 'depot', t: 412, kills: 96, level: 7, depth: 2, gained: { wood: 0, metal: 18, cloth: 6, bolts: 0, elec: 4 }, lost: {}, parts: ['coil'], lostParts: [], key: 'key_firepost', lostKey: null, newDrop: 1, doorOpened: [], contact: null, blueprints: [], notes: ['Диспетчерскую прошли: ключ дома.'], preview: true }
        : { outcome: 'dead', group: 'sawmill', t: 288, kills: 61, level: 5, depth: 3, gained: {}, lost: { wood: 14, bolts: 5, cloth: 2 }, parts: [], lostParts: ['disc'], key: null, lostKey: 'key_firepost', newDrop: null, doorOpened: [], contact: null, blueprints: [], notes: [], preview: true };
      openOver(s); break;
    }
    default: if (!G.base) enterFarm();
  }
  return state();
}

// --- рейд ---
function startRaid(mapId, seed, opts){
  if (!MAPS[mapId]) mapId = 'sawmill';
  const M = G.M;
  const W = M.world || {};
  opts = Object.assign({ pity: (M.pity && M.pity[mapId]) || 0, drop: (W.drop && W.drop[mapId]) || 0 }, opts || {});
  if (seed === undefined || seed === null) seed = (Math.imul(M.seedCounter || 1, 2654435761) ^ (mapId === 'depot' ? 0x5bd1e995 : 0)) >>> 0;
  if (G.over) closeOver();
  G.R = createRaid(M, mapId, seed, opts);
  G.base = 'raid'; G.acc = 0; G.ending = null; G.result = null; G.botPolicy = null; G.god = false; G.half = {}; G.xpStreak = 0;
  FX.clear(); UI.clearFloats(); Sfx.hordeReset();
  Render.buildRaid(G.R); UI.setMode('raid');
  if (window.RaidX) RaidX.start(G.R);
  log('screen', 'raid', mapId); setHash('raid'); log('event', 'raidStart', 'map=' + mapId + ' seed=' + seed + ' drop=' + opts.drop + ' weapon=' + (G.R.weapon || (M.loadout && M.loadout.weapon) || M.kit) + (opts.demo ? ' demo' : ''));
  handleEvents();
  Base.radioHide();
  if (MAPS[mapId].res && !G.R.truck.state) later(0.4, () => { if (G.base === 'raid' && G.R && G.R.t < 3) UI.toast(icon2(MAPS[mapId].res) + ' в ящиках · пикап у въезда', 1800); });   // v0.2; в v0.3 о пикапе говорит рация
  return G.R;
}
const icon2 = id => UI.icon(id).replace('<img ', '<img style="width:22px;height:22px;vertical-align:-5px" ');
function snapshot(R){
  const H = R.hero; H._px = H.x; H._py = H.y;
  for (const z of R.zombies){ z._px = z.x; z._py = z.y; }
  for (const s of R.shots){ s._px = s.x; s._py = s.y; }
}
function tickRaid(){
  const R = G.R; if (!R) return;
  if (R.phase !== 'play'){ if (G.botPolicy && !G.over) phaseCheck(); return; }   // бот не должен застревать в паузе выбора
  if (!R.tick) Input.resetShape();                  // новый рейд — разгон с места
  const inp = G.botPolicy ? botInput(R, G.botPolicy) : Input.shape(G.held || Input.vec(), CFG.DT);   // палец — по кривой и с разгоном (input.js)
  snapshot(R);
  if (G.god) R.hero.hp = R.hero.hpMax;
  stepRaid(R, inp);
  if (G.god && R.phase === 'dead'){ R.phase = 'play'; R.hero.hp = R.hero.hpMax; R.events = R.events.filter(e => e.type !== 'death'); }
  if (G.god) R.hero.hp = R.hero.hpMax;
  // тайник «в два движения»: первая защёлка на середине обыска
  for (const s of R.stashes){
    const k = 's' + s.id;
    if (!s.opened && s.progress >= 0.5 && !G.half[k]){ G.half[k] = true; Sfx.play('latch'); log('event', 'stashHalf', 'id=' + s.id); }
    if (s.progress === 0 && !s.opened) G.half[k] = false;
  }
  handleEvents();
  phaseCheck();
}
function phaseCheck(){
  const R = G.R; if (!R) return;
  if (R.phase === 'levelup' && G.over !== 'levelup'){
    if (G.botPolicy){ for (let k = 0; k < 12 && R.phase === 'levelup'; k++){ if (!raidCommand(R, { type: 'upgrade', i: typeof botUpgrade === 'function' ? botUpgrade(R) : 0 }) && !raidCommand(R, { type: 'upgrade', i: 0 })) break; handleEvents(); } }   // несколько уровней подряд (после босса)
    else if (!G.lvlWait){ G.lvlWait = true; later(typeof Juice === 'undefined' ? 0 : Juice.LEVEL_DELAY, () => { G.lvlWait = false; if (G.R === R && R.phase === 'levelup' && G.over !== 'levelup') openOver('levelup'); }); }   // вспышка уровня, затем карточки
  } else if (R.phase === 'bagfull' && G.over !== 'bagfull'){
    if (G.botPolicy) botBagfull(R);
    else openOver('bagfull');
  } else if ((R.phase === 'won' || R.phase === 'dead') && !G.ending){
    G.ending = { kind: R.phase, at: G.vt };
    if (R.phase === 'won') fxLog('extractDrive', APP.END_WON_S, 'cargo=' + Object.keys(RES).map(r => r + bagCount(R, r)).join(','));
    else fxLog('heroFall', APP.END_DEAD_S, '');
  }
}
function finishNow(){
  const R = G.R, M = G.M, kind = G.ending.kind;
  // уник v0.2, который не доехал (старое ядро; в v0.3 это lostParts сводки)
  let lostUniq = null;
  if (kind === 'dead' && typeof KITS !== 'undefined' && M.kit) for (const it of R.bag.items) if (ITEMS[it.id] && ITEMS[it.id].uniq && !(KITS[M.kit].items || []).includes(it.id)) lostUniq = it.id;
  const sum = finishRaid(M, R, Date.now());
  if (!sum.lostParts && lostUniq) sum.lostUniq = lostUniq;
  if (kind === 'won'){
    const parts = (sum.parts || (sum.uniq ? [sum.uniq] : [])).slice();
    G.unload = { res: Object.assign({}, sum.gained || {}), parts, key: sum.key || null };
    if (!Base.has('goals') && MAPS[R.mapId] && MAPS[R.mapId].res){ const hint = UI.nearestNeed(M, MAPS[R.mapId].res); if (hint) sum.buildHint = 'Дома: ' + hint + '.'; }
  } else G.unload = null;
  G.result = sum; save();
  log('event', kind === 'won' ? 'raidWon' : 'raidLost', JSON.stringify({ gained: sum.gained, lost: sum.lost, parts: sum.parts || sum.uniq, lostParts: sum.lostParts, key: sum.key, lostKey: sum.lostKey, newDrop: sum.newDrop, contact: sum.contact }));
  Sfx.hordeReset();
  openOver(kind === 'won' ? 'result-won' : 'result-dead');
  if (sum.newDrop !== null && sum.newDrop !== undefined){ later(0.4, () => { Sfx.play('levelup'); Sfx.vibrate([20, 40, 20]); }); fxLog('newDrop', 1.2, (sum.group || R.mapId) + ' ' + sum.newDrop); }
}
// Бот при полном рюкзаке: уник берёт, вынимая пачки ресурса (самые маленькие первыми); остальное оставляет на земле.
function botBagfull(R){
  // ядро 3A: botBag помнит отказанные находки (R.bot.declined) — иначе бот возвращается к оставленной вещи по кругу
  if (typeof botBag === 'function'){
    G.botGuard = (G.botGuard || 0) + 1;
    if (!raidCommand(R, botBag(R)) || G.botGuard > 50){ G.botGuard = 0; bagCmd({ type: 'bag', action: 'leave' }); }
    else handleEvents();
    if (R.phase === 'play' && G.over === 'bagfull') closeOver();
    return;
  }
  const ch = R.choice || {}, p = ch.pickup || {}, id = ch.id || p.item || p.res;
  if (ITEMS[id] && ITEMS[id].uniq){
    const stacks = R.bag.items.filter(it => RES[it.id]).sort((a, b) => a.n - b.n);
    for (const it of stacks){ if (R.phase !== 'bagfull') break; raidCommand(R, { type: 'bag', action: 'swap', uid: it.uid }); handleEvents(); }
    if (R.phase !== 'bagfull'){ log('event', 'botBag', 'swap for ' + id); return; }
  }
  bagCmd({ type: 'bag', action: 'leave' });
}
function bagCmd(c){
  const R = G.R; if (!R) return false;
  const ok = raidCommand(R, c);
  if (!ok && R.phase === 'bagfull' && c.type === 'bag' && c.action === 'leave'){ R.phase = 'play'; R.choice = null; log('event', 'bagFallback', 'leave'); }
  handleEvents();
  if (R.phase === 'play' && G.over === 'bagfull') closeOver();
  return ok;
}
function cmd(c){
  const R = G.R; if (!R) return false;
  if (c && c.type === 'bag') return bagCmd(c);
  const ok = raidCommand(R, c); handleEvents();
  if (R.phase === 'play' && (G.over === 'levelup' || G.over === 'bagfull')) closeOver();
  else if (ok && R.phase === 'levelup' && G.over === 'levelup'){ renderOver(); log('screen', 'levelup', 'next level=' + R.hero.level); }   // второй уровень подряд: новые карточки
  phaseCheck();
  return ok;
}

// --- события ядра → эффект + звук + журнал. Незнакомое событие только пишется в журнал. ---
function handleEvents(){
  const R = G.R; if (!R || !R.events.length) return;
  const evs = R.events.slice(); R.events.length = 0;
  for (const e of evs){
    log('event', e.type, evInfo(e));
    try { Render.onRaidEvent(e, R, G.vt); } catch (er) { log('event', 'fxError', e.type + ': ' + er.message); }
    try { onEventFeel(e, R); } catch (er) { log('event', 'feelError', e.type + ': ' + er.message); }
    try { if (typeof Juice !== 'undefined') Juice.onRaidEvent(e, R, G.vt); } catch (er) { log('event', 'fxError', 'juice ' + e.type + ': ' + er.message); }
    try { if (window.RaidX) RaidX.event(e, R, G.vt); } catch (er) { log('event', 'fxError', 'raidx ' + e.type + ': ' + er.message); }
  }
}
function evInfo(e){ const o = {}; for (const k in e) if (k !== 'type' && k !== 't' && typeof e[k] !== 'object') o[k] = typeof e[k] === 'number' ? +e[k].toFixed(2) : e[k]; return JSON.stringify(o); }
function onEventFeel(e, R){
  const H = R.hero;
  // 0.3.2: сообщения рейда — в очередь RaidX (одно за раз, под верхним HUD), надписи — сбоку от героя, а не над ним
  const note = (html, o) => window.RaidX && RaidX.note ? RaidX.note(html, o) : UI.toast(html, o && o.s ? o.s * 1000 : undefined);
  const flt = (html, P) => window.RaidX && RaidX.floatBy ? RaidX.floatBy(html, P, G.vt) : UI.float(html, P.x, P.y, G.vt);
  switch (e.type){
    case 'spawn': if (e.kind === 'runner') Sfx.play('spawnRunner'); else if (e.kind === 'loader') Sfx.play('spawnLoader'); break;
    case 'swing':
      Sfx.play('swing');
      if (e.heavy && e.hits > 0 && !G.driving){ G.freezeUntil = performance.now() + APP.HITSTOP_MS; fxLog('hitstop', APP.HITSTOP_MS / 1000, 'hits=' + e.hits); Sfx.vibrate(18); }
      break;
    case 'hit': Sfx.play('hit', { heavy: e.heavy }); if (e.kill) Sfx.play('kill'); break;
    case 'heroHurt': Sfx.play('hurt'); Sfx.vibrate(25); break;
    case 'pickup':
      if (e.kind === 'xp'){ G.xpStreak = G.vt - G.xpAt < 0.6 ? G.xpStreak + 1 : 0; G.xpAt = G.vt; Sfx.play('xp', { streak: G.xpStreak }); }
      else if (e.kind === 'res'){ Sfx.play(e.id === 'metal' ? 'metal' : 'wood'); flt('+' + e.n + ' ' + icon2(e.id), H); }
      else { Sfx.play('item'); note(icon2(e.id) + nameOf(e.id), { small: 'Подобрано' }); Sfx.vibrate(20); }
      break;
    case 'levelup': Sfx.play('levelup'); Sfx.vibrate(15); break;
    case 'upgrade': Sfx.play('tap'); break;
    case 'stashStart': Sfx.play('stashTick'); break;
    case 'stashOpen': {
      Sfx.play('stashOpen', { res: e.res }); fxLog('stashLid', 0.21, 'id=' + e.id);
      const s = R.stashes.find(q => q.id === e.id) || H;
      later(0.3, () => flt('+' + e.n + ' ' + icon2(e.res), s));
      if (e.uniq){
        Sfx.play('uniq'); Sfx.vibrate([20, 40, 20]); fxLog('uniqHover', 0.25 + RCFG.UNIQ_HOVER_S + 0.22, e.uniq);
        later(0.25 + RCFG.UNIQ_HOVER_S + 0.22, () => { if (e.uniq === 'disc') Sfx.play('discRoll'); else Sfx.play('metal'); });
        later(0.5, () => note(icon2(e.uniq) + '<b>' + nameOf(e.uniq) + '!</b>', { kind: 'find', small: 'Вывезешь — откроется комплект' }));
      }
      break;
    }
    case 'truckStart':
      Sfx.play('starter'); fxLog('truckLights', CFG.TRUCK_TIME, '');
      // две попытки стартера, затем ровный бас мотора — отдельной строкой журнала, только если герой ещё в зоне
      later(ACFG.TRUCK_CRANK * 2 + 0.05, () => { const RR = G.R; if (RR && RR.truck.inZone && RR.phase === 'play') Sfx.play('engine'); });
      break;
    case 'truckCancel': Sfx.play('truckCancel'); break;
    case 'extract': {
      // главный момент: хлопок двери, тёплый свет, «Вырвались!», машина уходит вниз по дороге, орда остаётся
      Sfx.play('door'); Sfx.vibrate([30, 40, 30]); UI.banner('Вырвались!', 1800);
      const w = document.getElementById('warm'); w.style.display = 'block'; later(APP.END_WON_S, () => { w.style.display = 'none'; });
      break;
    }
    case 'ration': Sfx.play('ration'); flt(icon2('ration') + ' +' + CFG.RATION_HEAL, H); break;
    case 'death': Sfx.play('death'); Sfx.vibrate(200); break;
    case 'discCatch': Sfx.play('discCatch'); break;
    case 'discThrow': Sfx.play('discThrow'); break;
    case 'discReturn': Sfx.play('discReturn', { wall: e.wall }); break;
    case 'warn': Sfx.play(e.zkind === 'loader' ? 'spawnLoader' : e.zkind === 'runner' ? 'spawnRunner' : 'warn'); if (e.zkind === 'loader') note('Грузчик идёт! Держи дистанцию', { bad: true, key: 'loader' }); break;
    case 'wake': Sfx.play('wake'); break;
    case 'shove': Sfx.play('shove'); break;
    case 'zAttack': Sfx.play('zAttack'); break;
    case 'drop': Sfx.play('drop'); break;
    case 'nailFire': Sfx.play('nail'); break;
    case 'bounce': Sfx.play('bounce'); break;
    case 'spark': Sfx.play('spark'); break;
    case 'alarmThrow': Sfx.play('alarmThrow'); break;
    case 'alarmRing': Sfx.play('alarmRing'); break;
    case 'alarmEnd': Sfx.play('alarmEnd'); break;
    case 'loot': if (e.item){ Sfx.play('item'); later(0.3, () => note(icon2(e.item) + nameOf(e.item), { small: 'Находка' })); } else if (e.n) later(0.25, () => flt('+' + e.n + ' ' + icon2(e.res), e)); break;
    case 'bagFull': Sfx.play('bagFull'); Sfx.vibrate(15); break;
    case 'bagLeave': case 'bagMove': Sfx.play('tap'); break;
    default: break;
  }
}

// --- ферма ---
const farmSiteOn = id => !!BUILDS[id] && !!FARM.sites[id] && (!FARM.sites[id].back || (!!G.M.built.yard2 && !(G.F && G.F.pending.yard2)));
function siteOpen(M, id){   // → { ok, why }: можно ли начинать стройку (чертёж изучен, предыдущая стройка есть)
  const B = BUILDS[id]; if (!B) return { ok: false, why: '' };
  if (Base.has('buildOpen')){
    const r = Base.call('buildOpen', true, M, id);
    if (r === true || (r && r.ok)) return { ok: true };
    const bp = Base.call('bpState', 'none', M, B.bp || id), why = (r && (r.reason || r.why)) || (B.needs && !M.built[B.needs] ? 'Сначала — ' + BUILDS[B.needs].name.toLowerCase()
      : bp === 'owned' ? 'Чертёж куплен — изучи на верстаке' : 'Нужен чертёж: купи по рации, изучи на верстаке');
    return { ok: false, why };
  }
  if (B.needs && !M.built[B.needs]) return { ok: false, why: 'Сначала — ' + BUILDS[B.needs].name.toLowerCase() };
  return { ok: true };
}
// точка на корпусе пикапа: смещение (lx, ly) в его осях → координаты двора
function truckPoint(lx, ly){ const T = FARM.truck, c = Math.cos(T.rot || 0), s = Math.sin(T.rot || 0); return { x: T.x + lx * c - ly * s, y: T.y + lx * s + ly * c }; }
function createFarm(fromTruck){
  const p = fromTruck ? FARM.back : FARM.hero, inc = {}; for (const r in RES) inc[r] = 0;
  return { layout: FARM, speed: APP.FARM_SPEED, birdAt: 2, hero: { x: p.x, y: p.y, vx: 0, vy: 0, face: fromTruck ? Math.PI : -Math.PI / 2 }, act: null, incoming: inc, incomingSite: {}, pending: {},
    rise: {}, yardAt: null, radioFixAt: null, calling: null, callAt: G.vt + APP.CALL_DELAY_S + (fromTruck ? 2.2 : 0), incomingParts: {}, harvestAt: {}, cueAt: -9, cueFace: null,
    pileAt: {}, quest: { id: null, claimAt: G.vt + APP.QUEST_FIRST_S, doneAt: -9, reward: null }, path: null };
}
function enterFarm(){
  if (G.over) closeOver();
  const fromTruck = !!G.unload;
  G.base = 'farm'; G.R = null; G.ending = null; G.botPolicy = null; G.acc = 0;
  metaTick(G.M, Date.now());
  G.F = createFarm(fromTruck);
  FX.clear(); UI.clearFloats(); Sfx.hordeReset();
  if (window.RaidX) RaidX.end();
  if (G.unload) startUnload(G.unload);
  Render.buildFarm(G.F, G.M); UI.setMode('farm');
  G.unload = null; save();
  setHash('farm'); log('screen', 'farm', 'store=' + JSON.stringify(G.M.store) + ' tokens=' + (G.M.tokens || 0));
}
// выгрузка: груз из кузова перелетает на склад по кучам, детали и ключ — на верстак
function startUnload(u){
  const F = G.F, L = FARM, tp_ = truckPoint(0, 1.6), from = [tp_.x, tp_.y, 1.3]; let i = 0;
  const res = u.res || {};
  for (const r in res){
    const n = res[r] || 0; if (!n || !L.piles[r]) continue;
    F.incoming[r] = n; const fly = Math.min(n, Math.max(1, Math.round(APP.FLY_MAX * n / Math.max(1, Object.values(res).reduce((a, b) => a + (b || 0), 0)))));
    for (let k = 0; k < fly; k++, i++){
      const last = k === fly - 1, chunk = last ? n - (fly - 1) : 1, P = L.piles[r];
      FX.fly(Render.farmFlyId(r), from, [P.x, P.y, 0.6], APP.FLY_S, 0.35 + i * APP.FLY_GAP, () => { F.incoming[r] = Math.max(0, F.incoming[r] - chunk); F.pileAt[r] = G.vt; Sfx.play(r === 'wood' ? 'plank' : r === 'metal' ? 'metal' : 'plank'); });
    }
  }
  for (const p of (u.parts || []).concat(u.key ? [u.key] : [])){
    F.incomingParts[p] = (F.incomingParts[p] || 0) + 1;
    FX.fly(Render.farmFlyId(p), from, [L.bench.x, L.bench.y + 0.4, 1.9], 0.8, 0.5 + i * APP.FLY_GAP, () => { F.incomingParts[p]--; Sfx.play('uniq'); UI.toast(icon2(p) + ' ' + Base.nm(p) + ' — на верстаке'); log('event', 'partHome', p); });
    i++;
  }
  if (i) fxLog('unload', 0.35 + i * APP.FLY_GAP + APP.FLY_S, JSON.stringify(res) + ' parts=' + (u.parts || []).join(',') + (u.key ? ' key=' + u.key : ''));
}
// зоны двора: act — объект с действием (кнопка внизу и бейдж), bed — грядка (сбор при входе)
function farmZones(){
  const L = FARM, M = G.M, F = G.F, z = [{ id: 'gate', kind: 'act', x: L.gateZone.x, y: L.gateZone.y, r: 2.3 }, { id: 'bench', kind: 'act', x: L.benchZone.x, y: L.benchZone.y, r: APP.FARM_R }];
  for (const id in L.sites){
    if (!farmSiteOn(id)) continue; const s = L.sites[id], zz = s.zone || { x: s.x, y: s.y, r: Math.max(s.w, s.h) / 2 + 0.6 };
    const bed = id === 'bed1' || id === 'bed2', built = M.built[id] && !(F && F.pending[id]);
    if (built && !bed && !s.act) continue;                            // готовый задний двор — просто место
    z.push({ id, kind: bed && built ? 'bed' : 'act', x: zz.x, y: zz.y, r: zz.r });
  }
  return z;
}
// препятствия двора: стены, реквизит, готовые постройки; задний двор — когда забор отъехал. Кэш по состоянию построек.
let farmWallsKey = '', farmWallsList = [];
function farmWalls(){
  const L = FARM, M = G.M, built = ['radio', 'stand', 'lab'].filter(id => farmSiteOn(id) && M.built[id]), key = L.w + '|' + built.join(',');
  if (key === farmWallsKey) return farmWallsList;
  const W = [], box = (cx, cy, w, h, rot) => W.push({ cx, cy, hw: w / 2, hh: h / 2, c: Math.cos(rot || 0), s: Math.sin(rot || 0) }), circ = (cx, cy, r) => W.push({ cx, cy, r });
  const sh = L.shed; box(sh.x + sh.w / 2, sh.y + sh.h / 2, sh.w, sh.h, sh.rot);
  box(L.tower.x, L.tower.y, 1.6, 1.6, L.tower.rot);
  box(L.truck.x, L.truck.y, 2.2, 5.0, L.truck.rot);
  const bc = Math.cos(L.bench.rot), bs = Math.sin(L.bench.rot); box(L.bench.x - 0.1 * bs, L.bench.y + 0.1 * bc, 2.3, 0.95, L.bench.rot);
  const PS = { wood: [1.45, 0.9], metal: [1.3, 1.0], cloth: [1.1, 0.9], bolts: [1.0, 0.8], elec: [1.0, 1.0] };
  for (const r in L.piles) box(L.piles[r].x, L.piles[r].y, PS[r][0], PS[r][1], L.piles[r].rot);
  for (const dx of [-2.1, 2.1]) circ(L.gate.x + dx, L.gate.y - 0.05, 0.3);   // столбы ворот
  for (const id of built){ const s = L.sites[id]; box(s.x, s.y, s.w, s.h, s.rot); }
  const props = L.w > L.w0 ? L.props.concat(L.backProps) : L.props;
  for (const p of props){
    if (!p.solid) continue;
    if (p.kind === 'line'){ circ(p.x, p.y, p.solid.r); circ(p.x2, p.y2, p.solid.r); continue; }
    if (p.solid.r) circ(p.x, p.y, p.solid.r); else box(p.x, p.y, p.solid.w, p.solid.h, p.rot);
  }
  farmWallsKey = key; farmWallsList = W; farmGridKey = ''; return W;
}
// вытолкнуть круг радиуса r из прямоугольника с поворотом или круга
function pushOut(h, w, r){
  const dx = h.x - w.cx, dy = h.y - w.cy;
  if (w.r !== undefined){ const d = Math.hypot(dx, dy), m = w.r + r; if (d >= m) return; const k = d > 1e-6 ? m / d : 0; if (k){ h.x = w.cx + dx * k; h.y = w.cy + dy * k; } else h.y = w.cy - m; return; }
  let lx = dx * w.c + dy * w.s, ly = -dx * w.s + dy * w.c;
  if (Math.abs(lx) > w.hw + r || Math.abs(ly) > w.hh + r) return;
  const nx = Math.max(-w.hw, Math.min(w.hw, lx)), ny = Math.max(-w.hh, Math.min(w.hh, ly)), ex = lx - nx, ey = ly - ny, d = Math.hypot(ex, ey);
  if (d >= r) return;
  if (d > 1e-6){ lx = nx + ex / d * r; ly = ny + ey / d * r; }
  else if (w.hw - Math.abs(lx) < w.hh - Math.abs(ly)) lx = (lx < 0 ? -1 : 1) * (w.hw + r); else ly = (ly < 0 ? -1 : 1) * (w.hh + r);
  h.x = w.cx + lx * w.c - ly * w.s; h.y = w.cy + lx * w.s + ly * w.c;
}
function farmCollide(h){
  const r = CFG.HERO_R, L = FARM;
  for (let k = 0; k < 2; k++) for (const w of farmWalls()) pushOut(h, w, r);
  h.x = Math.max(r, Math.min(L.w - r, h.x)); h.y = Math.max(r, Math.min(L.h - r, h.y));
}
// --- бот во дворе: путь по сетке A* (клетка 0,3 м) в обход препятствий, срезка углов по прямой видимости ---
const FG = 0.3; let farmGridKey = '', farmGrid = null;
function gridOf(){
  const L = FARM, W = farmWalls(), key = farmWallsKey; if (farmGrid && farmGridKey === key) return farmGrid;
  const nx = Math.ceil(L.w / FG), ny = Math.ceil(L.h / FG), block = new Uint8Array(nx * ny), R = CFG.HERO_R + 0.08;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++){
    const x = (i + 0.5) * FG, y = (j + 0.5) * FG;
    let b = x < R || y < R || x > L.w - R || y > L.h - R;
    for (let k = 0; !b && k < W.length; k++){ const w = W[k], dx = x - w.cx, dy = y - w.cy;
      if (w.r !== undefined) b = Math.hypot(dx, dy) < w.r + R;
      else b = Math.abs(dx * w.c + dy * w.s) < w.hw + R && Math.abs(-dx * w.s + dy * w.c) < w.hh + R; }
    block[j * nx + i] = b ? 1 : 0;
  }
  farmGridKey = key; farmGrid = { nx, ny, block }; return farmGrid;
}
function gridFree(g, x, y){ const i = Math.floor(x / FG), j = Math.floor(y / FG); return i >= 0 && j >= 0 && i < g.nx && j < g.ny && !g.block[j * g.nx + i]; }
// прямая видимость по сетке; герой может стоять в «раздутой» клетке у препятствия — занятые клетки в начале отрезка не считаются
function seeLine(g, a, b){ const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / 0.12); let out = gridFree(g, a.x, a.y);
  for (let k = 1; k < n; k++){ const u = k / n, f = gridFree(g, a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u); if (!out){ out = f; continue; } if (!f) return false; } return true; }
function farmPath(from, to){
  const g = gridOf(), { nx, ny, block } = g, idx = (x, y) => Math.max(0, Math.min(ny - 1, Math.floor(y / FG))) * nx + Math.max(0, Math.min(nx - 1, Math.floor(x / FG)));
  const free = c => !block[c], near = c => { if (free(c)) return c; let best = -1, bd = 1e9; const ci = c % nx, cj = (c / nx) | 0;
    for (let j = Math.max(0, cj - 6); j <= Math.min(ny - 1, cj + 6); j++) for (let i = Math.max(0, ci - 6); i <= Math.min(nx - 1, ci + 6); i++){ const q = j * nx + i, d = (i - ci) ** 2 + (j - cj) ** 2; if (!block[q] && d < bd){ bd = d; best = q; } } return best; };
  const s = near(idx(from.x, from.y)), t = near(idx(to.x, to.y)); if (s < 0 || t < 0) return null;
  const gs = new Float32Array(nx * ny).fill(1e9), prev = new Int32Array(nx * ny).fill(-1), heap = [], tx = t % nx, ty = (t / nx) | 0;
  const hf = c => { const dx = Math.abs(c % nx - tx), dy = Math.abs(((c / nx) | 0) - ty); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  const push = (f, c) => { heap.push([f, c]); let i = heap.length - 1; while (i > 0){ const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length){ heap[0] = last; let i = 0; for (;;){ const a = 2 * i + 1, b = a + 1; let m = i; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  gs[s] = 0; push(hf(s), s);
  while (heap.length){
    const [, c] = pop(); if (c === t) break;
    const ci = c % nx, cj = (c / nx) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++){
      if (!di && !dj) continue; const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
      const q = j * nx + i; if (block[q] || (di && dj && (block[cj * nx + i] || block[j * nx + ci]))) continue;
      const ng = gs[c] + (di && dj ? 1.414 : 1); if (ng < gs[q]){ gs[q] = ng; prev[q] = c; push(ng + hf(q), q); }
    }
  }
  if (prev[t] < 0 && s !== t) return null;
  const pts = []; for (let c = t; c >= 0; c = prev[c]){ pts.push({ x: (c % nx + 0.5) * FG, y: (((c / nx) | 0) + 0.5) * FG }); if (c === s) break; }
  pts.reverse(); pts.push({ x: to.x, y: to.y }); return pts;
}
// шаг бота к цели: путь пересчитывается при смене цели и раз в 1,5 с; курс — на самую дальнюю видимую точку пути
function botSteer(h, tg){
  const F = G.F, g = gridOf();
  if (!F.path || F.path.tx !== tg.x || F.path.ty !== tg.y || G.vt - F.path.at > 1.5){ const pts = farmPath(h, tg); F.path = { tx: tg.x, ty: tg.y, at: G.vt, pts: pts || [tg] }; }
  const P = F.path.pts; while (P.length > 1 && Math.hypot(P[0].x - h.x, P[0].y - h.y) < 0.35) P.shift();
  let aim = P[0]; for (let k = Math.min(P.length - 1, 10); k > 0; k--) if (seeLine(g, h, P[k])){ aim = P[k]; break; }
  // не сдвинулся за 0,6 с — к следующей точке пути напрямую, путь заново
  const st = F.path.stuck || (F.path.stuck = { x: h.x, y: h.y, at: G.vt });
  if (Math.hypot(h.x - st.x, h.y - st.y) > 0.15){ st.x = h.x; st.y = h.y; st.at = G.vt; }
  else if (G.vt - st.at > 0.6){ st.at = G.vt; F.path.at = -9; if (P.length > 1) aim = P[1]; }
  return aim;
}
// действие объекта двора: то же, что тап по кнопке «Верстак» / «Рация» / «Вылазка» или по бейджу над объектом
function farmAct(id){
  const F = G.F, M = G.M; if (!F || G.base !== 'farm' || G.over) return false;
  const S = FARM.sites[id], ready = S && M.built[id] && !F.pending[id];
  if (F.act && F.act.id === id){ F.act.armed = false; F.act.dwell = 0; }
  if (id === 'gate'){ Sfx.play('gate'); openOver('map-' + (Base.S.group || questGroup() || 'sawmill')); return true; }
  if (id === 'bench'){ openOver('bench-' + benchTab()); return true; }
  if (ready){ if (S.act && !F.calling){ openOver(S.act); return true; } return false; }
  if (S && !M.built[id]){ farmPay(id); return true; }
  return false;
}
// куда смотреть на карте у ворот: группа из текущего задания
function questGroup(){ const q = Base.call('questNow', null, G.M); return q && q.where && q.where.group; }
// подпись и значок кнопки действия для зоны id
function actInfo(id){
  const M = G.M, F = G.F, S = FARM.sites[id];
  if (id === 'gate') return { icon: 'gate', label: 'Вылазка', go: true };
  if (id === 'bench') return { icon: 'wrench', label: 'Верстак', dot: benchTodo(M) };
  if (S && M.built[id] && !F.pending[id]) return { icon: SITE_ICON[id] || id, label: id === 'radio' ? 'Рация' : id === 'stand' ? 'Стенд' : id === 'lab' ? 'Лаборатория' : BUILDS[id].name };
  const op = F.pending[id] ? { ok: true } : siteOpen(M, id);
  if (!op.ok) return { icon: SITE_ICON[id] || id, label: BUILDS[id].name, lock: true, why: op.why };
  const need = buildNeed(M, id), can = Object.keys(need).some(r => (M.store[r] || 0) > 0);
  return { icon: SITE_ICON[id] || id, label: id === 'radio' ? 'Починить' : 'Строить', build: true, sub: BUILDS[id].name + (can ? '' : ' · нет материалов'), poor: !can };
}
function tickFarm(){
  const F = G.F, M = G.M; if (!F) return; const h = F.hero;
  // во дворе тихо, изредка птица — контраст с гулом орды
  F.birdAt -= CFG.DT; if (F.birdAt <= 0){ F.birdT = (F.birdT || 0) + 1; F.birdAt = APP.BIRD_EVERY[0] + ((F.birdT * 2654435761) >>> 0) % 1000 / 1000 * (APP.BIRD_EVERY[1] - APP.BIRD_EVERY[0]); if (!G.driving) Sfx.play('bird'); }
  let inp = G.held || Input.vec();
  if (G.botPolicy){ const tg = farmBotTarget(G.botPolicy);
    if (tg){ const d0 = Math.hypot(tg.x - h.x, tg.y - h.y), aim = d0 < 0.3 ? tg : botSteer(h, tg), dx = aim.x - h.x, dy = aim.y - h.y, d = Math.hypot(dx, dy); inp = d0 < 0.3 || d < 1e-3 ? { mx: 0, my: 0 } : { mx: dx / d, my: dy / d }; } }
  if (F.calling) inp = { mx: 0, my: 0 };   // первый вызов по рации: герой стоит и слушает
  let mx = inp.mx || 0, my = inp.my || 0; const ml = Math.hypot(mx, my); if (ml > 1){ mx /= ml; my /= ml; }
  h.vx = mx * APP.FARM_SPEED; h.vy = my * APP.FARM_SPEED; h.x += h.vx * CFG.DT; h.y += h.vy * CFG.DT;
  farmCollide(h); if (ml > 0.05) h.face = Math.atan2(my, mx);
  if (F.calling && F.calling.face) h.face = F.calling.face;
  const now = Date.now(), moving = Math.hypot(h.vx, h.vy) > 0.5;
  // грядки: вошёл — собрал все спелые ряды, пока есть место в кармане
  let best = null, bd = 1e9;
  for (const z of farmZones()){
    const d = Math.hypot(h.x - z.x, h.y - z.y);
    if (z.kind === 'bed'){
      if (d < z.r && !F.pending[z.id]){ const got = harvest(M, now); if (got){ F.harvestAt.bed1 = F.harvestAt.bed2 = G.vt; Sfx.play('harvest'); if (typeof Juice !== 'undefined') Juice.harvest(h.x, h.y); UI.float('+' + got + ' ' + icon2('ration'), h.x, h.y, G.vt); log('event', 'harvest', 'got=' + got + ' rations=' + M.rations); save(); } }
      continue;
    }
    // ближайший объект с действием; текущий держится, пока не вышел за край с запасом и соседний не стал заметно ближе
    const cur = F.act && F.act.id === z.id, lim = z.r + (cur ? APP.ZONE_HYST : 0), score = d - (cur ? APP.ZONE_HYST : 0);
    if (d < lim && score < bd){ bd = score; best = z; }
  }
  if (!best){ F.act = null; }
  else if (!F.act || F.act.id !== best.id){ F.act = { id: best.id, dwell: 0, armed: true, at: G.vt, stopAt: -9, x: best.x, y: best.y }; log('event', 'farmNear', best.id); }
  const A = F.act;
  if (A){
    const S = FARM.sites[A.id], tgt = A.id === 'gate' ? FARM.gate : A.id === 'bench' ? FARM.bench : S || A;
    if (moving){ if (A.dwell > 0 || !A.armed){ A.dwell = 0; A.armed = true; } A.stopAt = -9; }
    else if (!F.calling){
      // остановился у объекта: герой оборачивается к нему и кивает; кольцо отсчёта до авто-открытия
      if (A.stopAt < 0){ A.stopAt = G.vt; F.cueAt = G.vt; F.cueFace = Math.atan2(tgt.y - h.y, tgt.x - h.x); }
      if (A.armed){
        A.dwell += CFG.DT;
        if (A.dwell >= (A.id === 'gate' ? APP.GATE_DWELL : APP.FARM_DWELL)){
          A.armed = false; A.dwell = 0;
          const info = actInfo(A.id);
          // замок и стройка без материалов сами не срабатывают: причину покажет тап по кнопке
          if (!info.lock && !info.poor){ log('event', 'farmAuto', A.id); farmAct(A.id); }
        }
      }
    }
  }
  if (F.cueFace !== null && !moving && G.vt - F.cueAt < 0.5) h.face = F.cueFace;
  questTick();
  // первый вызов по рации: рация починена, есть открытый контакт, которого ещё не слышали
  if (!F.calling && !G.over && G.vt >= F.callAt && !F.pending.radio && Base.radioReady(M)){
    const c = Base.contacts(M).find(q => q.open && !(G.settings.heard || {})[q.id]);
    if (c) radioCall(c.id);
  }
}
// --- задания: выполненное засчитывается дома, во дворе — вспышка плашки, награда летит в счётчики, следующее выезжает ---
function questTick(){
  const F = G.F, M = G.M; if (!F || G.over || F.calling || typeof claimQuest !== 'function') return;
  const Q = F.quest; if (G.vt < Q.claimAt) return;
  const q = questNow(M); if (!q || !q.done) return;
  const r = claimQuest(M); if (!r) return;
  Q.doneAt = G.vt; Q.reward = r.reward; Q.doneId = r.id; Q.claimAt = G.vt + APP.QUEST_GAP_S;
  Sfx.play('levelup'); Sfx.vibrate([15, 30, 15]);
  fxLog('questDone', APP.QUEST_GAP_S, r.id + ' ' + JSON.stringify(r.reward));
  log('event', 'quest', 'done ' + r.id + ' → ' + ((questNow(M) || {}).id || 'конец'));
  UI.questDone(r.reward);
  save();
}
// строка задания для HUD рейда (второй пакет показывает её в своём слоте): { id, icon, text, progress 0..1|null, have, need }
function questLine(){
  const M = G.M, R = G.R; if (typeof questNow !== 'function') return null;
  const q = questNow(M); if (!q) return null;
  let text = q.text, have = q.progress ? q.progress.have : 0;
  const need = q.progress ? q.progress.need : 0, c = questCost(M, QUESTS[q.i]);
  // в рейде к складу прибавляется то, что уже в рюкзаке, — полоса растёт по мере сбора
  if (c && R && typeof bagCount === 'function' && !q.done){
    have = 0; for (const [r, n] of Object.entries(c.cost)) have += Math.min(n, c.have(r) + (RES[r] ? bagCount(R, r) : 0));
  }
  if (q.where && q.where.res) text = q.text + ' · ' + q.sub.replace(/^нужно: /, '').split(' · ')[0];
  return { id: q.id, icon: q.icon, text, progress: need ? Math.min(1, have / need) : null, have, need, done: q.done };
}
function benchTab(){   // верстак открывается на самой полезной вкладке
  const list = Base.call('bpList', [], G.M) || [];
  if (list.some(b => b.state === 'owned')) return 'bp';
  if (list.some(b => b.state === 'known' && (b.kind === 'weapon' || b.kind === 'gear') && !Base.call('isMade', false, G.M, b.made || b.item || b.id.replace(/^bp_/, '')))) return 'make';
  return 'start';
}
// первый контакт: герой поворачивается к рации, треск, реплика печатается в пузыре, лампа рации мигает
function radioCall(id){
  const F = G.F, s = FARM.sites.radio, h = F.hero;
  G.settings.heard = G.settings.heard || {}; G.settings.heard[id] = true; save();
  F.calling = { id, at: G.vt, face: Math.atan2(s.y - h.y, s.x - h.x) };
  Sfx.vibrate([20, 60, 20]);
  const dur = Base.radioSay(id, Base.firstLine(id));
  fxLog('firstContact', dur, id); log('event', 'contact', 'first ' + id);
  later(dur, () => { if (G.F === F){ F.calling = null; UI.toast(icon2(id) + ' ' + Base.nm(id) + ' на связи — подойди к рации', 2600); } });
}
function farmPay(id){
  const F = G.F, M = G.M, L = FARM, s = L.sites[id];
  const op = siteOpen(M, id);
  if (!op.ok){ UI.toast((op.why || 'Пока нельзя') + ''); log('event', 'buildLocked', id + ' ' + op.why); return; }
  const r = payBuild(M, id, Date.now());
  if (!r){
    if (!M.built[id]){ const need = buildNeed(M, id); UI.toast('Не хватает: ' + Object.keys(need).map(k => need[k] + ' ' + icon2(k)).join(' ')); }
    return;
  }
  log('event', 'buildPay', id + ' ' + JSON.stringify(r.paid) + (r.built ? ' built' : ''));
  const inc = F.incomingSite[id] = F.incomingSite[id] || {}; let i = 0;
  if (r.built) F.pending[id] = true;
  const done = () => { delete F.pending[id]; builtMoment(id); };
  const c = Math.cos(s.rot || 0), sn = Math.sin(s.rot || 0);
  for (const res in r.paid){
    inc[res] = (inc[res] || 0) + r.paid[res]; F.pileAt[res] = G.vt;
    const P = L.piles[res] || L.piles.wood, from = [P.x, P.y, 0.6], n = r.paid[res], fly = Math.min(n, 16);
    for (let k = 0; k < fly; k++, i++){
      const chunk = k === fly - 1 ? n - (fly - 1) : 1, ly = -s.h / 2 + 0.35 + (k % 4) * 0.28;
      FX.fly(Render.farmFlyId(res), from, [s.x - ly * sn, s.y + ly * c, 0.2], APP.FLY_S, i * APP.FLY_GAP, () => {
        inc[res] = Math.max(0, inc[res] - chunk); Sfx.play(res === 'metal' ? 'metal' : 'plank');
        if (r.built && F.pending[id] && Object.values(inc).every(v => !v)) done();
      });
    }
  }
  if (!i && r.built) done();
  fxLog('buildFly', i * APP.FLY_GAP + APP.FLY_S, id + ' n=' + i);
  save();
}
// постройка готова: поднимается из земли (Render по F.rise), пыль, звук; у рации и заднего двора — свои моменты
function builtMoment(id){
  const F = G.F, s = FARM.sites[id];
  F.rise[id] = G.vt; Sfx.play('build'); if (typeof Juice !== 'undefined') Juice.built(s); Sfx.vibrate(20);
  later(0.35, () => Sfx.play('plank')); later(0.6, () => Sfx.play('plank'));
  fxLog('buildRise', APP.RISE_S, id);
  if (id === 'yard2'){ F.yardAt = G.vt; fxLog('yardExpand', APP.YARD_S, 'w=' + FARM.w1); later(0.2, () => Sfx.play('gate')); }
  if (id === 'radio'){ F.radioFixAt = G.vt; F.callAt = G.vt + APP.RADIO_FIX_S + APP.CALL_DELAY_S; fxLog('radioFix', APP.RADIO_FIX_S, ''); later(APP.RADIO_FIX_S * 0.7, () => Base.sfx('radioOn')); }
  UI.toast(BUILDS[id].name + ' — готово! ' + buildPerk(id));
  log('event', 'built', id);
}
function buildPerk(id){
  return { bed1: 'Паёк созреет за ' + Math.round(CFG.CROP_MS / 60000) + ' мин.', rack: 'Рюкзак +1 ряд.', bed2: 'Карман на два пайка.', radio: 'Слушаем эфир…', yard2: 'Забор отодвинут — там место под стенд и лабораторию.',
    stand: 'Модификации оружия — у стенда.', lab: 'Расходники в рейд — в лаборатории.' }[id] || '';
}
function farmBotTarget(p){
  const M = G.M, L = FARM, zone = id => { const s = L.sites[id]; return s.zone || s; };
  if (p === 'gate') return L.gateZone;
  if (p === 'bench') return L.benchZone;
  if (p === 'harvest') return L.sites.bed2 && M.built.bed2 && !M.built.bed1 ? L.sites.bed2 : L.sites.bed1;
  if (p === 'radio') return zone('radio');
  if (p === 'stand' || p === 'lab') return M.built.yard2 ? zone(p) : zone('yard2');
  if (p === 'build'){
    for (const id of Object.keys(L.sites)){
      if (!farmSiteOn(id) || M.built[id] || !siteOpen(M, id).ok) continue;
      const need = buildNeed(M, id); if (Object.keys(need).some(r => (M.store[r] || 0) > 0)) return zone(id);
    }
    return null;
  }
  return null;
}
// значки построек двора для подписей в мире
const SITE_ICON = { bed1: 'bed', bed2: 'bed', radio: 'radio', yard2: 'yard', stand: 'stand', lab: 'lab', rack: 'rack' };
// сколько дел на верстаке можно сделать прямо сейчас (точка на подписи): изучить, собрать, улучшить героя
function benchTodo(M){
  try {
    const bl = Base.call('bpList', [], M) || [], enough = c => Object.keys(c || {}).every(k => (k === 'tokens' ? M.tokens : RES[k] ? M.store[k] : (M.parts || {})[k] || 0) >= c[k]);
    let n = bl.filter(b => b.state === 'owned' && enough(Base.call('researchNeed', b.cost, M, b.id))).length;
    n += bl.filter(b => (b.kind === 'weapon' || b.kind === 'gear') && b.state === 'known' && !Base.call('isMade', false, M, b.id) && enough(Base.call('assembleNeed', null, M, b.id))).length;
    return n;
  } catch (e){ return 0; }
}
// точка объекта двора для указателя задания (стройки заднего двора до расширения — ворота во двор)
function questPoint(obj){
  const L = FARM, M = G.M;
  if (obj === 'gate') return { x: L.gate.x, y: L.gate.y - 0.5, h: 3.4, zone: 'gate' };
  if (obj === 'bench') return { x: L.bench.x, y: L.bench.y, h: 3.1, zone: 'bench' };
  const s = L.sites[obj]; if (!s) return null;
  if (s.back && !farmSiteOn(obj)) return { x: L.sites.yard2.x, y: L.sites.yard2.y, h: 2.4, zone: 'yard2' };
  return { x: s.x, y: s.y, h: obj === 'lab' ? 3.1 : obj === 'radio' ? 2.6 : 1.8, zone: obj };
}
// подписи над объектами фермы, кнопка действия, трекер задания и указатель
function farmLabels(){
  const M = G.M, F = G.F, L = FARM, now = Date.now(), list = [], A = F.act, near = A ? A.id : null;
  const tap = id => near === id ? id : undefined;
  list.push({ x: L.gate.x, y: L.gate.y - 0.5, h: 3.2, html: UI.icon('gate') + 'Вылазка', cls: 'go', act: tap('gate') });
  list.push({ x: L.bench.x, y: L.bench.y, h: 2.9, html: UI.icon('wrench') + 'Верстак' + (benchTodo(M) ? '<span class="dot">' + benchTodo(M) + '</span>' : ''), act: tap('bench') });
  for (const r in L.piles){
    if (!RES[r]) continue; const n = Math.max(0, (M.store[r] || 0) - (F.incoming[r] || 0));
    if (n || r === 'wood' || r === 'metal') list.push({ x: L.piles[r].x, y: L.piles[r].y, h: 1.4, html: UI.icon(r) + n, cls: 'pile' });
  }
  const cap = pocketCap(M);
  for (const id in L.sites){
    if (!farmSiteOn(id)) continue;
    const s = L.sites[id], B = BUILDS[id];
    if (M.built[id] && !F.pending[id]){
      if (id === 'bed1' || id === 'bed2'){
        const i = id === 'bed1' ? 0 : 1, c = M.crops[i]; if (!c) continue;
        const left = Math.max(0, c.readyAt - now);
        // спелое, а карман полон: честный бейдж вместо тишины
        if (!left && M.rations >= cap) list.push({ x: s.x, y: s.y, h: 1.6, html: UI.icon('ration') + 'карман полон ' + M.rations + '/' + cap, cls: 'full' });
        else list.push({ x: s.x, y: s.y, h: 1.4, html: left ? UI.icon('ration') + Math.floor(left / 60000) + ':' + String(Math.floor(left / 1000) % 60).padStart(2, '0') : UI.icon('ration') + 'готов', cls: left ? '' : 'ok' });
      } else if (s.act){
        const tag = id === 'radio' ? (F.calling ? 'Приём!' : 'Рация') : id === 'stand' ? 'Стенд' : id === 'lab' ? 'Лаборатория' : B.name;
        list.push({ x: s.x, y: s.y, h: id === 'lab' ? 2.9 : 2.3, html: UI.icon(SITE_ICON[id] || id) + tag, cls: id === 'radio' && F.calling ? 'go' : '', act: tap(id) });
      } else if (id === 'rack') list.push({ x: s.x, y: s.y, h: 2.2, html: UI.icon('rack') + '<span class="ck"></span>', cls: '' });
      continue;
    }
    const op = F.pending[id] ? { ok: true } : siteOpen(M, id);   // пока материалы летят — это стройка, не замок
    if (!op.ok){ list.push({ x: s.x, y: s.y, h: 1.5, html: UI.icon('lock') + UI.icon(SITE_ICON[id] || id), cls: 'lock', act: tap(id) }); continue; }
    const paid = M.paid[id] || {}, inc = F.incomingSite[id] || {};
    // стройка: значок постройки, полоса оплаченного и сколько ещё каждого ресурса
    let got = 0, all = 0; const left = Object.keys(B.cost).map(r => { const n = Math.max(0, (paid[r] || 0) - (inc[r] || 0)); got += Math.min(n, B.cost[r]); all += B.cost[r]; return B.cost[r] - n > 0 ? UI.icon(r) + (B.cost[r] - n) : ''; }).join('');
    list.push({ x: s.x, y: s.y, h: id === 'radio' ? 2.0 : 1.5, html: UI.icon(SITE_ICON[id] || id) + '<span class="mini"><i style="width:' + Math.round(got / Math.max(1, all) * 100) + '%"></i></span>' + left, cls: 'build', act: tap(id) });
  }
  // кольцо отсчёта авто-открытия — на бейдже объекта, у которого стоишь
  const autoOk = A && (() => { const i = actInfo(A.id); return !i.lock && !i.poor; })();
  const k = A && autoOk && A.armed && A.dwell > 0 ? Math.min(1, A.dwell / (A.id === 'gate' ? APP.GATE_DWELL : APP.FARM_DWELL)) : 0;
  for (const l of list) if (l.act){ l.cls = (l.cls ? l.cls + ' ' : '') + 'near'; l.k = k; }
  UI.worldLabels(list, F.hero);
  // кнопка действия под большим пальцем
  const q = typeof questNow === 'function' ? questNow(M) : null, qp = q && q.where ? questPoint(q.where.obj) : null;
  if (A && !F.calling && !FX.flying()){ const info = actInfo(A.id); UI.farmAction(Object.assign({ id: A.id, k, quest: !!(qp && qp.zone === A.id) }, info)); }
  else UI.farmAction(null);
  // трекер задания (вместо строки цели); цепочка пройдена — прежняя подсказка целей
  let fallback = '';
  if (!q){
    const gl = Base.call('goals', null, M);
    if (gl && gl.length) fallback = gl[0].text + (gl[0].where ? ' · ' + gl[0].where : '');
    else if (ripeCount(M, now) > 0 && M.rations < cap) fallback = 'Паёк созрел — пройди по грядке';
    else fallback = 'Ворота — выбрать вылазку';
  }
  UI.questPlaque(q, fallback, F.calling ? 'hide' : '');
  // указатель на объект задания: стрелка над ним; не в кадре — у края экрана; стоишь у цели — прячется
  UI.questArrow(qp && !F.calling && !(A && A.id === qp.zone) ? qp : null, q && q.icon);
  UI.hint('');
}
function raidLabels(R){
  const list = [], ws = R.stashes[R.stashes.length - 1];
  // спящие группы: «z z z» над серединой — их можно обойти
  const camps = {};
  for (const z of R.zombies) if (z.idle && z.camp !== undefined){ const c = camps[z.camp] || (camps[z.camp] = [0, 0, 0]); c[0] += z.x; c[1] += z.y; c[2]++; }
  for (const k in camps){ const c = camps[k]; list.push({ x: c[0] / c[2], y: c[1] / c[2], h: 2.6, html: 'z z z', cls: 'zz' }); }
  if (ws && !ws.opened && (ws.kind === 'workshop' || !ws.kind)) list.push({ x: ws.x, y: ws.y, h: 2.6, html: UI.icon('wrench') + 'Мастерская' + (R.opts.demo ? ' · диск!' : '') });
  if (R.phase === 'play' && (!R.truck.state || R.truck.state === 'parked') && (R.t < 8 || R.truck.inZone)) list.push({ x: R.truck.x, y: R.truck.y, h: 2.8, html: UI.icon('truck') + (R.truck.inZone ? 'Стой — заводим!' : 'стой рядом — домой'), cls: 'go' });
  if (window.RaidX) RaidX.labels(R, list);
  UI.worldLabels(list);
}

// --- действия кнопок ---
function act(a, arg){
  Sfx.init(); if (a !== 'noop') Sfx.play('tap');
  log('input', 'tap', a + (arg !== undefined ? ':' + arg : ''));
  const R = G.R, M = G.M;
  // экраны базы: действие меты → тост, звук, строка журнала, сейв, перерисовка
  const r = Base.act(a, arg, M);
  if (r){
    if (r.log) log('event', r.log[0], r.log[1]);
    if (r.msg) UI.toast(r.msg, r.ok ? 1600 : 2200, !r.ok);
    if (!r.ok && !r.quiet) Sfx.play('bagFull');
    if (r.sfx) Base.sfx(r.sfx);
    if (r.ok && !r.quiet) save();
    renderOver(); return;
  }
  switch (a){
    case 'open': {
      const sc = String(arg || ''); if (!sc) break;
      if (Base.isScreen(sc)) openOver(sc); else goto(sc);
      break;
    }
    case 'close': closeOver(); break;
    case 'settings': openOver('settings'); break;
    case 'closeSettings': closeOver(); break;
    case 'mute': G.settings.muted = !G.settings.muted; applySettings(); save(); renderOver(); break;
    case 'rm': G.settings.reducedMotion = !G.settings.reducedMotion; applySettings(); save(); renderOver(); break;
    case 'demo': fadeTo(() => startRaid('sawmill', CFG.DEMO_SEED, { demo: true })); break;
    case 'give': { const g = {}; for (const k in RES) g[k] = 10; g.tokens = 20; give(g); UI.toast('+10 каждого ресурса, +20 ' + icon2('token')); renderOver(); break; }
    case 'unlock': unlockAll(); UI.toast('Открыто: чертежи изучены, высадки и двери открыты'); renderOver(); break;
    case 'abandon': if (R && R.phase === 'play'){ R.hero.hp = 0; R.phase = 'dead'; closeOver(); log('event', 'abandon', ''); phaseCheck(); } break;
    case 'reset': if (!G.resetArm){ G.resetArm = true; renderOver(); } else reset(); break;
    case 'bag': if (R && G.base === 'raid' && R.phase === 'play' && !G.over) openOver('bag'); break;
    case 'bagSel': case 'bagfullSel': G.sel = +arg; renderOver(); break;
    case 'drop': if (R){ const ok = raidCommand(R, { type: 'drop', uid: +arg }); handleEvents(); if (!ok) UI.toast('Выбросить пока нельзя'); G.sel = null; renderOver(); } break;
    case 'closeBag': closeOver(); break;
    case 'rotate': if (R){
      const it = R.bag.items.find(q => q.uid === +arg), B = R.bag; if (!it) break;
      const a = it.cells[0], r = 1 - (it.rot || 0);
      // у края поворот не влезает — пробуем сдвинуть якорь на ряд вверх или клетку влево
      const tries = [a, a - B.cols, a % B.cols ? a - 1 : -1].filter(c => c >= 0);
      let ok = false; for (const c of tries){ if (raidCommand(R, { type: 'bagMove', uid: it.uid, cell: c, rot: r })){ ok = true; break; } }
      handleEvents(); if (!ok) UI.toast('Повернуть некуда', 1000); G.sel = it.uid; renderOver();
    } break;
    case 'upgrade': cmd({ type: 'upgrade', i: +arg }); break;
    case 'swap': bagCmd({ type: 'bag', action: 'swap', uid: +arg }); break;
    case 'leave': bagCmd({ type: 'bag', action: 'leave' }); break;
    case 'home': fadeTo(() => enterFarm()); break;
    case 'go': {
      const g = MAPS[arg] ? arg : 'sawmill', d = (M.world && M.world.drop && M.world.drop[g]) || 0;
      log('event', 'go', g + ' drop=' + d); fadeTo(() => startRaid(g)); break;
    }
    case 'closeMap': case 'closeBench': closeOver(); break;
    case 'kit': case 'kitMap': if (typeof selectKit === 'function' && selectKit(M, arg)){ save(); log('event', 'loadout', 'kit ' + arg); renderOver(); } break;
    case 'noop': UI.toast('Пока закрыто'); break;
    // тап по кнопке действия во дворе или по бейджу объекта, у которого стоишь
    case 'farmAct': { const info = G.F && G.base === 'farm' && G.F.act && G.F.act.id === arg ? actInfo(arg) : null;
      if (!info) break;
      if (info.lock){ UI.toast(info.why || 'Пока нельзя', 2200, true); log('event', 'buildLocked', arg + ' ' + (info.why || '')); }
      else farmAct(arg);
      break; }
  }
}
// перекладка вещи в рюкзаке (палец или «Повернуть»): команда ядра bagMove, неудача — короткий тост
function bagMoveUI(uid, cell, rot){
  const R = G.R; if (!R) return false;
  const ok = raidCommand(R, { type: 'bagMove', uid, cell, rot }); handleEvents();
  if (!ok) UI.toast('Сюда не встанет', 1000);
  G.sel = uid; renderOver(); return ok;
}
function fadeTo(fn){
  if (G.settings.reducedMotion){ fn(); return; }
  UI.fade(true); setTimeout(() => { fn(); UI.fade(false); }, 180);
}

// --- цикл: rAF + сторож setInterval, абсолютное время, фиксированный шаг ядра, стоп-кадр через timeScale ---
function stepClock(dt){
  G.vt += dt;
  if (G.timers.length){ const due = G.timers.filter(t => t.at <= G.vt); if (due.length){ G.timers = G.timers.filter(t => t.at > G.vt); for (const t of due){ try { t.fn(); } catch (e) {} } } }
  if (G.ending && !G.over && G.vt - G.ending.at >= (G.ending.kind === 'won' ? APP.END_WON_S : APP.END_DEAD_S)) finishNow();
  FX.update(G.vt, dt);
}
function frame(){
  const now = performance.now();
  if (document.hidden){ G.last = now; return; }        // свернули: рейд, таймеры и завершение вывоза стоят (приёмка Codex)
  let dt = (now - G.last) / 1000; G.last = now;
  if (!(dt > 0.001)) return;
  if (dt > 0.1) dt = 0.1;                                // после паузы вкладки не догоняем
  G.frameMs.push(dt * 1000); if (G.frameMs.length > APP.FPS_N) G.frameMs.shift();
  const ts = now < G.freezeUntil ? 0 : G.speed, sdt = dt * ts;
  if (!G.over && !document.hidden){
    G.acc += sdt; let n = 0;
    while (G.acc >= CFG.DT && n < APP.MAX_SUB){
      if (G.base === 'raid') tickRaid(); else tickFarm();
      G.acc -= CFG.DT; n++;
      if (G.over || (G.R && G.base === 'raid' && G.R.phase !== 'play')){ G.acc = 0; break; }
    }
    if (n >= APP.MAX_SUB) G.acc = 0;
  }
  stepClock(sdt);
  draw(G.acc / CFG.DT, sdt);
}
function draw(alpha, dt){
  Render.resize();
  if (G.base === 'raid' && G.R){
    const R = G.R;
    Render.syncRaid(R, Math.min(1, alpha), G.vt, dt || 0);
    UI.raid(R, G.vt); raidLabels(R);
    if (window.RaidX) RaidX.frame(R, G.vt, dt || 0);
    let near = 0; for (const z of R.zombies) if (Math.abs(z.x - R.hero.x) + Math.abs(z.y - R.hero.y) < ACFG.HORDE_NEAR * 1.3) near++;
    Sfx.horde(R.phase === 'play' ? near : 0);
    const disc = R.shots.find(s => s.type === 'disc'); Sfx.discSet(!!disc && R.phase === 'play', disc ? Math.hypot(disc.x - R.hero.x, disc.y - R.hero.y) : 0);
  } else if (G.F){
    Render.syncFarm(G.F, G.M, G.vt, dt || 0, Date.now());
    UI.farm(G.M, G.F); farmLabels();
  }
  UI.updateFloats(G.vt);
  Render.render();
}
function drive(sec){
  const n = Math.max(1, Math.round((+sec || 0) / CFG.DT)); G.driving = true;
  try {
    for (let i = 0; i < n; i++){
      if (!G.over){ if (G.base === 'raid') tickRaid(); else tickFarm(); }
      stepClock(CFG.DT);
    }
  } finally { G.driving = false; }
  G.acc = 0; Render.snapCamera(); draw(0, Math.min(0.1, n * CFG.DT));
  return state();
}

// --- дебаг-хук и читы ---
const copy = o => o === undefined || o === null ? o : JSON.parse(JSON.stringify(o));
function state(){
  const R = G.R, M = G.M, T = R && R.truck;
  return {
    screen: screen(), base: G.base, phase: R ? R.phase : null, map: R ? R.mapId : null,
    hp: R ? Math.round(R.hero.hp) : null, t: R ? +R.t.toFixed(2) : 0, zombies: R ? R.zombies.length : 0, level: R ? R.hero.level : null,
    bag: R ? R.bag.items.map(it => ({ id: it.id, n: it.n, cells: it.cells.slice() })) : [],
    store: Object.assign({}, M.store), built: Object.assign({}, M.built), paid: copy(M.paid), kits: M.kits ? Object.assign({}, M.kits) : undefined, kit: M.kit,
    rations: M.rations, ripe: ripeCount(M, Date.now()), stats: Object.assign({}, M.stats),
    tokens: M.tokens || 0, parts: copy(M.parts || {}), bp: copy(M.bp || {}), made: copy(M.made || {}), loadout: copy(M.loadout || null), contacts: copy(M.contacts || {}),
    world: copy(M.world || {}), cons: R ? copy(R.cons || []) : copy(M.cons || {}),
    zone: R && R.zone !== undefined ? R.zone : null, depth: R && R.depthMax !== undefined ? R.depthMax : null,
    truck: T ? { state: T.state || (T.inZone ? 'loading' : 'parked'), pad: T.pad !== undefined ? T.pad : null, backIn: T.backAt !== undefined && T.state === 'away' ? +Math.max(0, T.backAt - R.t).toFixed(1) : 0 } : null,
    boss: R && R.boss ? { type: R.boss.type, hp: Math.round(R.boss.hp), state: R.boss.state } : null, hazards: R && R.hazards ? R.hazards.length : 0,
    result: G.result ? { outcome: G.result.outcome, gained: G.result.gained, lost: G.result.lost, parts: G.result.parts || G.result.uniq, lostParts: G.result.lostParts, key: G.result.key, newDrop: G.result.newDrop, contact: G.result.contact } : null,
    farm: G.F && G.base === 'farm' ? { x: +G.F.hero.x.toFixed(2), y: +G.F.hero.y.toFixed(2), flying: FX.flying(), w: FARM.w, calling: G.F.calling ? G.F.calling.id : null, pending: Object.keys(G.F.pending), near: G.F.act ? G.F.act.id : null } : null,
    quest: typeof questNow === 'function' ? (questNow(M) || { id: null }).id : null, questI: M.quest ? M.quest.i : 0,
    bot: G.botPolicy, god: G.god, speed: G.speed, muted: G.settings.muted, heard: Object.assign({}, G.settings.heard || {}),
  };
}
// give({ wood, metal, cloth, bolts, elec, tokens, parts: { disc: 1 } | ['disc'] })
function give(r){
  r = r || {}; const M = G.M;
  for (const k in RES) M.store[k] = (M.store[k] || 0) + (+r[k] || 0);
  if (r.tokens) M.tokens = (M.tokens || 0) + (+r.tokens || 0);
  if (r.parts){ M.parts = M.parts || {}; const p = Array.isArray(r.parts) ? r.parts.reduce((o, id) => (o[id] = (o[id] || 0) + 1, o), {}) : r.parts; for (const id in p) M.parts[id] = (M.parts[id] || 0) + (+p[id] || 0); }
  save(); log('event', 'cheatGive', JSON.stringify(r)); if (G.over) renderOver();
  return { store: Object.assign({}, M.store), tokens: M.tokens || 0, parts: Object.assign({}, M.parts || {}) };
}
function unlockAll(){
  const M = G.M;
  if (typeof unlockAllMeta === 'function'){ try { unlockAllMeta(M); } catch (e) { log('event', 'metaError', 'unlockAllMeta: ' + e.message); } }
  if (M.kits && typeof KITS !== 'undefined') for (const k in KITS) M.kits[k] = true;
  M.unlockAll = true; save(); log('event', 'cheatUnlock', ''); if (G.over) renderOver();
}
function spawnHorde(n, type, x, y){
  const R = G.R; if (!R || typeof spawnZombie !== 'function') return 0;
  const map = MAPS[R.mapId], H = R.hero; type = ENEMIES[type] ? type : 'walker'; n = n || 10;
  const cx = x === undefined ? H.x : +x, cy = y === undefined ? H.y : +y, near = x !== undefined;
  for (let i = 0; i < n; i++){
    const a = i / n * Math.PI * 2, r = near ? (n > 1 ? 1 + (i % 3) * 0.8 : 0) : 8 + (i % 4) * 1.5;
    spawnZombie(R, type, Math.max(1, Math.min(map.w - 1, cx + Math.cos(a) * r)), Math.max(1, Math.min(map.h - 1, cy + Math.sin(a) * r)));
  }
  handleEvents(); log('event', 'cheatSpawn', type + ' n=' + n); return R.zombies.length;
}
// телепорт героя (дебаг, кадры): в рейде — по карте ядра, во дворе — по двору
function tp(x, y){
  if (G.base === 'raid' && G.R){ const H = G.R.hero; H.x = +x; H.y = +y; H._px = H.x; H._py = H.y; }
  else if (G.F){ G.F.hero.x = +x; G.F.hero.y = +y; }
  Render.snapCamera(); log('event', 'tp', (+x).toFixed(1) + ',' + (+y).toFixed(1)); return state();
}
// показать опасный приём у героя (для кадров): hazard ядра через addHazard, без урона
function hazard(kind){
  const R = G.R; if (!R || typeof addHazard !== 'function'){ log('event', 'cheatHazard', 'нет addHazard'); return null; }
  const H = R.hero; kind = kind || 'log';
  const shape = kind === 'charge' || kind === 'rails' ? { type: 'lane', x: H.x - 6, y: H.y + 1.5, ax: 1, ay: 0, w: 2.2, len: 12 }
    : kind === 'scream' ? { type: 'ring', x: H.x, y: H.y + 3, r0: 0, r1: 6 } : { type: 'circle', x: H.x + 1.5, y: H.y + 2.5, r: kind === 'burst' ? 3 : 2.4 };
  const h = addHazard(R, { id: 'dbg' + (R.nextId || 0), kind, shape, tellAt: R.t, hitAt: R.t + 1.4, endAt: R.t + 1.8, dmg: 0, src: 'debug' });
  handleEvents(); log('event', 'cheatHazard', kind); return h || true;
}
function fps(){
  const a = G.frameMs.slice(); if (!a.length) return { avg: 0, p95: 0, n: 0 };
  const s = a.slice().sort((x, y) => x - y);
  return { avg: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2), p95: +s[Math.min(s.length - 1, Math.floor(s.length * 0.95))].toFixed(2), n: a.length };
}
function reset(){
  try { localStorage.removeItem(APP.SAVE_KEY); } catch (e) {}
  G.M = createMeta(Date.now()); metaTick(G.M, Date.now());
  G.settings.heard = {};
  G.R = null; G.result = null; G.unload = null; G.resetArm = false; G.botPolicy = null; G.god = false; G.speed = 1; G.held = null;
  enterFarm(); log('event', 'reset', ''); return state();
}
window.DO_VOROT = {
  state, goto, drive, cmd, give, unlockAll, spawnHorde, tp, hazard, fps, reset, G,
  spawn(type, n, x, y){ return spawnHorde(n || 1, type, x, y); },
  ui(action, arg){ act(action, arg); return state(); },
  startRaid(mapId, seed, opts){ startRaid(mapId, seed, opts); return state(); },
  setInput(mx, my){ G.held = (mx === null || mx === undefined) ? null : { mx: +mx || 0, my: +my || 0 }; },
  bot(policy){ G.botPolicy = policy || null; log('event', 'bot', String(policy)); },
  god(on){ G.god = on !== false; },
  speed(x){ G.speed = Math.max(0, Number.isFinite(+x) ? +x : 1); },
  R: () => G.R, M: () => G.M, F: () => G.F,
  journal: () => G.journal.slice(),
  version: APP.VERSION,
};

// --- старт ---
function boot(){
  load(); UI.init();
  Render.init(document.getElementById('game'));
  applySettings();
  Sfx.setLog((k, n, i) => log(k, n, i));
  Input.attach(document.getElementById('game'), document.getElementById('joy'), { onFirst: () => Sfx.init(), onDown: () => log('input', 'touch', '') });
  log('event', 'boot', APP.VERSION + ' three r' + THREE.REVISION);
  const h = location.hash.slice(1);
  enterFarm();
  if (h && h !== 'farm') goto(h);
  Render.warmup();
  draw(0, 0);
  G.last = performance.now();
  const loop = () => { frame(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  setInterval(() => { if (performance.now() - G.last > 60) frame(); }, 40);
  window.addEventListener('hashchange', () => goto(location.hash));
  window.addEventListener('resize', () => setTimeout(() => Render.resize(), 130));
  window.addEventListener('orientationchange', () => setTimeout(() => Render.resize(), 150));
  setInterval(() => Render.resize(), 800);
  document.addEventListener('visibilitychange', () => { if (document.hidden){ save(); Input.release(); log('event', 'hidden', ''); } else { G.last = performance.now(); G.acc = 0; } });
  // GLB: игра уже идёт на заглушках; пришли модели — пересобираем пулы и текущую сцену
  if (window.Assets && Assets.loadAll){
    const mf = new URLSearchParams(location.search).get('models') || 'assets/models/manifest.json';   // ?models=… — другой манифест для QA
    Assets.loadAll(mf, (d, t, id) => log('event', 'assetLoaded', d + '/' + t + ' ' + id)).then(() => {
      const ids = ['hero', 'zombie_walker', 'zombie_runner', 'zombie_loader', 'truck', 'stash_crate', 'sawmill_machine', 'item_disc'].filter(id => Assets.has(id));
      log('event', 'assetsReady', 'glb=' + ids.join(','));
      if (ids.length){ Render.reloadModels(); if (G.base === 'raid' && G.R) Render.buildRaid(G.R); else if (G.F) Render.buildFarm(G.F, G.M); Render.warmup(); }
    }).catch(e => log('event', 'assetsFail', String(e && e.message)));
  }
}
boot();
