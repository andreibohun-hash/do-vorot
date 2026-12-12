'use strict';
// app.js — оболочка «До ворот»: состояние G, сейв, экраны (goto), цикл с фиксированным шагом от абсолютного времени,
// события ядра → эффект + звук + журнал [game], ферма (ходьба, стройка, грядка, верстак, ворота), дебаг-хук window.DO_VOROT.

/* TUNE — временные переопределения баланса ядра. Каждое перечислено в отчёте треда; сводит ведущий в core.js. */
const TUNE = {
};
for (const k in TUNE) CFG[k] = TUNE[k];
/* КОНЕЦ TUNE */

const APP = {
  VERSION: 'v0.4.0 · 12.12.2026', // показывается в настройках и в хуке DO_VOROT.version — по ней сверяют выкладку
  SAVE_KEY: 'do-vorot.v4',   // localStorage: { M, settings, lastRes } — v0.4
  OLD_KEY: 'do-vorot.v3',    // прежний сейв: не читаем и не трогаем
  BAD_KEY: 'do-vorot.v4.bad',// повреждённая запись v4 откладывается сюда, игра стартует с чистого профиля
  RAID_KEY: 'do-vorot.v4.raid', // начатая вылазка: saveRaid(R) ядра + id; перезагрузка возобновляет её на паузе
  RAID_SAVE_S: 4,            // как часто во время вылазки записывать её продолжение, с игрового времени
  MAX_SUB: 8,                // лимит подшагов ядра за кадр (защита от спирали)
  HITSTOP_MS: 45,            // стоп-кадр на попадании (§7: 45 мс обычный удар, 90 мс добивание; за взмах — самый сильный)
  HITSTOP_KILL_MS: 90,       // стоп-кадр на добивании
  HITSTOP_BIG_MS: 70,        // тяжёлый удар топора без добивания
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
  WALK_ARRIVE: 0.45,         // «нажал — герой пошёл»: дошёл до цели ближе этого, м
  WALK_SPEED_K: 1.0,         // доля скорости двора при ходьбе по нажатию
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
  base: 'farm', over: null, R: null, M: null, F: null, settings: { muted: false, reducedMotion: false, noVibe: false, seenKit: {} },
  lastRes: null, paused: false, kitFrom: null, raidSavedT: -9, bootSrc: '',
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
const Game = { questLine: () => questLine(), goal: () => G.R ? Pact.goal(G.R) : null, hasKey: R => Pact.hasKey(R), truck: R => Pact.truck(R), hitstop: (ms, why) => hitstop(ms, why), skillName: id => skillName(id), temporary: id => Pact.temporary(id), log, fx: fxLog, later: (sec, fn) => later(sec, fn), cmd: c => cmd(c), vt: () => G.vt, act: (a, arg) => act(a, arg), raid: () => G.R, shot: t => { if (!['disc', 'nail', 'spark', 'alarm'].includes(t)) Sfx.play('shot', { info: t }); }, bagMove: (uid, cell, rot) => bagMoveUI(uid, cell, rot) };

// --- Договор §9: правила ↔ экран. Есть функция ядра — зовём её; нет (ядро ещё старое) — прежнее поведение.
// Правила наград, проверки ресурсов и счётчик цели здесь не повторяются: только чтение, нормализация и вызов команд. ---
const hasFn = n => typeof window[n] === 'function';
function pcall(name, dflt, ...a){ if (!hasFn(name)) return dflt; try { const r = window[name](...a); return r === undefined ? dflt : r; } catch (e) { log('event', 'coreError', name + ': ' + e.message); return dflt; } }
// цель в любом виде → { id, icon, text, sub, have, need, k (0..1|null), target {x,y}|null, done }
function normGoal(g){
  if (!g) return null;
  const pr = g.progress && typeof g.progress === 'object' ? g.progress : null;
  const have = g.have !== undefined ? +g.have || 0 : pr ? +pr.have || 0 : 0, need = g.need !== undefined ? +g.need || 0 : pr ? +pr.need || 0 : 0;
  const k = need > 0 ? Math.max(0, Math.min(1, have / need)) : typeof g.progress === 'number' ? g.progress : null;
  return { id: g.id, icon: g.icon || 'route', text: g.text || '', sub: g.sub || '', have, need, k, target: g.target && Number.isFinite(g.target.x) ? g.target : null, done: !!g.done, active: g.active, where: g.where || null, raw: g };
}
const Pact = {
  // короткая строка цели в поле: raidGoal ядра; на старом ядре — задание с учётом рюкзака
  goal(R){
    if (hasFn('raidGoal')) return normGoal(pcall('raidGoal', null, G.M, R));
    const q = questLine(); return q ? normGoal({ id: q.id, icon: q.icon, text: q.text, have: q.have, need: q.need, progress: q.progress }) : null;
  },
  // список целей двора (§8): goalList ядра, иначе одно текущее задание
  goals(M){
    if (hasFn('goalList')) return (pcall('goalList', [], M) || []).map(normGoal).filter(Boolean);
    const q = typeof questNow === 'function' ? questNow(M) : null; return q ? [Object.assign(normGoal(q), { active: true })] : [];
  },
  activeGoal(M){ const l = Pact.goals(M); return l.find(g => g.active) || l.find(g => !g.done) || null; },
  // этап 4: дороги. canTravel ядра; без него — открыто всё, кроме industry (до подвески — M.world.nextRoad)
  canTravel(M, g){ if (!MAPS[g]) return false; if (hasFn('canTravel')) return !!pcall('canTravel', false, M, g); return g !== 'industry' || !!(M.world && M.world.nextRoad); },
  travelWhy(M, g){ const I = hasFn('mapInfo') ? pcall('mapInfo', null, M, g) : null; return (I && (I.why || I.reason)) || (g === 'industry' ? 'Дорога в Промзону закрыта: вывези подвеску Вожатого из Депо' : 'Дорога закрыта'); },
  selectGoal(M, id){ return hasFn('selectGoal') ? !!pcall('selectGoal', false, M, id) : false; },
  // обмен при полном рюкзаке: { uids, loss } | null. Старое ядро: одна выбранная вещь (или наименьшая пачка ресурса)
  swapPlan(R, uid){
    if (hasFn('bagSwapPlan')) return pcall('bagSwapPlan', null, R, uid);
    const B = R.bag; let it = uid !== undefined && uid !== null ? B.items.find(q => q.uid === uid) : null;
    if (!it) it = B.items.filter(q => RES[q.id] && q.from !== 'kit').sort((a, b) => a.n - b.n)[0];
    if (!it || it.from === 'kit') return null;
    const loss = {}; loss[it.id] = it.n || 1; return { uids: [it.uid], loss, legacy: true };
  },
  swap(R, plan){
    if (!plan || !plan.uids || !plan.uids.length) return false;
    if (!plan.legacy && hasFn('bagSwapPlan')) return raidCommand(R, { type: 'bag', action: 'swap', uids: plan.uids.slice() });
    let ok = false; for (const u of plan.uids){ if (R.phase !== 'bagfull') break; ok = raidCommand(R, { type: 'bag', action: 'swap', uid: u }) || ok; }
    return ok || R.phase === 'play';
  },
  skills(M, w){ return pcall('skillOptions', [], M, w) || []; },
  setSkills(M, w, ids){ return !!pcall('setSkills', false, M, w, ids); },
  saveRaid(R){ return hasFn('saveRaid') ? pcall('saveRaid', null, R) : null; },
  restoreRaid(M, d){ return hasFn('restoreRaid') ? pcall('restoreRaid', null, M, d) : null; },
  hasKey(R){ return R.hasKey !== undefined ? !!R.hasKey : R.bag.items.some(it => /^key/.test(it.id)); },
  // пикап: новое ядро idle/coming/parked (+ eta, progress), старое away/coming/parked (+ backAt)
  truck(R){ const T = R.truck || {}, st = T.state || 'parked'; const eta = st === 'coming' ? T.eta : st === 'away' ? T.backAt : null;
    return { state: st, left: eta != null ? Math.max(0, eta - R.t) : 0, load: T.inZone ? Math.min(1, T.progress || 0) : 0, inZone: !!T.inZone }; },
  // временные вещи этой вылазки (исчезают дома): находки рюкзака, кроме стартовых, деталей и ключей
  temporary(id){ return typeof FINDS !== 'undefined' && !!FINDS[id]; },
};
// имя приёма для всплывающей надписи: skillOptions ядра → перк старого ядра → id
function skillName(id){
  const w = G.R && G.R.weapon || (G.M.loadout && G.M.loadout.weapon) || 'bat';
  const o = (Pact.skills(G.M, w) || []).find(q => q.id === id); if (o && o.name) return o.name;
  const U = typeof UPGRADES !== 'undefined' ? (Array.isArray(UPGRADES) ? UPGRADES.find(u => u.id === id) : UPGRADES[id]) : null;
  return (U && U.name) || id;
}
// Стоп-кадр: один самый сильный отклик на пакет событий шага/взмаха (45 обычный, 70 тяжёлый, 90 добивание).
// Пока handleEvents разбирает пакет, запросы (из app.js и из raidx через Game.hitstop) копятся в hsPend; в конце — один вызов
// с одним performance.now(). Вне пакета — сразу. G.driving (бот/прогон) — без пауз.
let hsPend = null;
function hitstop(ms, why){
  if (G.driving || !(ms > 0)) return;
  if (hsPend){ hsPend.n++; if (ms > hsPend.ms){ hsPend.ms = ms; hsPend.why = why || ''; } return; }
  applyHitstop(ms, why, 1);
}
function applyHitstop(ms, why, n){ const until = performance.now() + ms; if (until > G.freezeUntil){ G.freezeUntil = until; fxLog('hitstop', ms / 1000, (why || '') + (n > 1 ? ' of=' + n : '')); } }
function vibe(p){ if (!G.settings.noVibe) Sfx.vibrate(p); }

// --- сейв ---
function merge(base, saved){
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return saved === undefined ? base : saved;
  const out = Array.isArray(base) ? [] : Object.assign({}, base);
  for (const k in saved) out[k] = (base && typeof base[k] === 'object' && base[k] && !Array.isArray(base[k])) ? merge(base[k], saved[k]) : saved[k];
  return out;
}
function save(){ try { localStorage.setItem(APP.SAVE_KEY, JSON.stringify({ M: G.M, settings: G.settings, lastRes: G.lastRes })); } catch (e) {} }
// Загрузка: v4 → через fixMeta; нет v4 — чистая v4 (do-vorot.v3 не читаем и не трогаем);
// повреждённая v4 откладывается в BAD_KEY, игра стартует с чистого профиля и не падает.
function load(){
  let raw = null, s = null; G.bootSrc = 'new';
  try { raw = localStorage.getItem(APP.SAVE_KEY); } catch (e) {}
  if (raw){ try { s = JSON.parse(raw); G.bootSrc = 'v4'; } catch (e) { s = null; G.bootSrc = 'bad'; try { localStorage.setItem(APP.BAD_KEY, raw); } catch (er) {} } }
  // без do-vorot.v4 — чистая v4
  G.M = null;
  if (s && s.M && typeof s.M === 'object' && !Array.isArray(s.M)){
    try { const copy = JSON.parse(JSON.stringify(s.M)); const r = typeof fixMeta === 'function' ? fixMeta(copy) : merge(createMeta(Date.now()), copy); G.M = r && typeof r === 'object' ? r : copy; }
    catch (e) { G.M = null; G.bootSrc = 'bad'; try { localStorage.setItem(APP.BAD_KEY, raw || JSON.stringify(s)); } catch (er) {} }
  }
  if (!G.M) G.M = createMeta(Date.now());
  if (s && s.settings && typeof s.settings === 'object') G.settings = Object.assign(G.settings, s.settings);
  const sk = G.settings.seenKit; if (!sk || typeof sk !== 'object' || Array.isArray(sk)) G.settings.seenKit = {};   // валидное пустое по умолчанию
  if (s && s.lastRes && G.bootSrc === 'v4') G.lastRes = s.lastRes;
  try { metaTick(G.M, Date.now()); } catch (e) {}
  if (G.bootSrc === 'new' || G.bootSrc === 'bad') save();   // чистая v4 записана сразу
}
function applySettings(){
  Sfx.setMuted(G.settings.muted); if (Sfx.setVibe) Sfx.setVibe(!G.settings.noVibe); Render.setReducedMotion(G.settings.reducedMotion); FX.setReduced(G.settings.reducedMotion);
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
  else if (n === 'pause') UI.open('pause', R, { goal: R ? Pact.goal(R) : null, truck: R ? Pact.truck(R) : null, key: R ? Pact.hasKey(R) : false });
  else if (Base.isScreen(n)) UI.openHtml(Base.render(n, G.M), n);   // экраны базы: перерисовка того же экрана не сбрасывает прокрутку
}
function closeOver(){ const was = G.over; G.over = null;
  UI.close(); G.resetArm = false; if (was){ log('screen', G.base, 'from=' + was); setHash(G.base); } }

const BASE_ALIAS = { map: () => gateTarget(), bench: () => 'bench-' + benchTab(), workbench: () => 'bench-' + benchTab() };
function goto(s, fromBoot){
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
  // этап 4: garage / warehouse — развилка Промзоны (закрытая дорога — тост с причиной, остаёмся во дворе)
  if (/^boss-/.test(s) || s === 'firepost' || s === 'dispatch' || s === 'garage' || s === 'warehouse'){
    const g = s === 'firepost' ? 'sawmill' : s === 'dispatch' ? 'depot' : s === 'garage' || s === 'warehouse' ? 'industry' : s.slice(5);
    if (!startRaid(MAPS[g] ? g : 'sawmill')) return state();
    const map = MAPS[G.R.mapId], R = G.R;
    let pt = null;
    if (s.startsWith('boss-') && map.boss) pt = { x: map.boss.x, y: map.boss.y - (map.boss.r || 8) - 1.5 };
    else if (s === 'garage' || s === 'warehouse'){ const st = (R.stashes || []).find(q => q.id === s); if (st) pt = { x: st.x, y: st.y - 2.2 }; }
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
    case 'pause': ensureRaid(); pauseRaid('goto'); break;
    case 'bagfull': {
      ensureRaid(); const R = G.R, res = Object.keys(RES)[0];
      while (bagAdd(R, res, CFG.STACK)) {}
      // настоящая находка в R.pickups — иначе ядро отвергнет обмен (как при подборе в поле)
      const item = ITEMS.disc ? 'disc' : Object.keys(ITEMS)[0], pk = { id: R.nextId++, kind: 'item', item, n: 1, x: R.hero.x + 1, y: R.hero.y, bornAt: R.t, readyAt: R.t, from: 'raid' };
      R.pickups.push(pk);
      R.phase = 'bagfull'; R.choice = { pickup: pk, kind: 'item', id: item, n: 1, fits: false, cells: (ITEMS[item] && ITEMS[item].cells) || 1 };
      openOver('bagfull'); break;
    }
    case 'result-won': case 'result-dead': {
      // перезагрузка на итоге: показываем итог именно той вылазки (по номеру); учебный пример — только по прямому вызову
      const kind = s.slice(7), real = G.result && G.result.outcome === kind ? G.result : lastResult();
      if (real && real.outcome === kind){ G.result = real; openOver(s); break; }
      if (fromBoot){ log('event', 'resultSkip', 'нет итога ' + kind); setHash(G.base); break; }
      G.result = kind === 'won'
        ? { outcome: 'won', group: 'depot', t: 412, kills: 96, level: 7, depth: 2, gained: { wood: 0, metal: 18, cloth: 6, bolts: 0, elec: 4 }, lost: {}, parts: ['pneumo'], lostParts: [], key: 'key_firepost', lostKey: null, newDrop: 1, doorOpened: [], contact: null, blueprints: [], notes: [], unlocked: ['nailer'], temporary: ['alarm'], preview: true }
        : { outcome: 'dead', group: 'depot', t: 288, kills: 61, level: 5, depth: 1, gained: {}, lost: { metal: 14, bolts: 5, cloth: 2 }, parts: [], lostParts: [], key: null, lostKey: 'key_firepost', newDrop: null, doorOpened: [], contact: null, blueprints: [], notes: [], temporary: ['lamp'], preview: true };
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
  // этап 4: закрытая дорога (canTravel ядра) — createRaid вернёт null; остаёмся во дворе с причиной
  if (!Pact.canTravel(M, mapId)){ UI.toast(Pact.travelWhy(M, mapId), 2600, true); log('event', 'travelLocked', mapId); if (G.base !== 'farm') enterFarm(); return null; }
  const R0 = createRaid(M, mapId, seed, opts);
  if (!R0){ UI.toast('Туда пока не проехать', 2200, true); log('event', 'travelLocked', mapId + ' null'); if (G.base !== 'farm') enterFarm(); return null; }
  if (G.over) closeOver();
  G.mapPick = null; G.dropPick = null;   // выехали: ручные указания прошлого шага больше не действуют
  enterRaid(R0, 'raidStart', 'map=' + mapId + ' seed=' + seed + ' drop=' + opts.drop + (opts.demo ? ' demo' : ''));
  if (MAPS[mapId].res && G.R && !G.R.truck.state) later(0.4, () => { if (G.base === 'raid' && G.R && G.R.t < 3) UI.toast(icon2(MAPS[mapId].res) + ' в ящиках · пикап у въезда', 1800); });   // v0.2; в v0.3 о пикапе говорит рация
  return G.R;
}
// общий вход в рейд: новый (createRaid) или продолженный после перезагрузки (restoreRaid)
function enterRaid(R, ev, info){
  const M = G.M;
  if (G.over) closeOver();
  G.R = R; G.raidSavedT = R.t || 0;
  if (ev === 'raidStart') G.swapFull = false;
  G.base = 'raid'; G.acc = 0; G.ending = null; G.result = null; G.botPolicy = null; G.god = false; G.half = {}; G.xpStreak = 0; G.paused = false; G.walk = null;
  FX.clear(); UI.clearFloats(); Sfx.hordeReset();
  Render.buildRaid(G.R); UI.setMode('raid');
  if (window.RaidX) RaidX.start(G.R);
  log('screen', 'raid', R.mapId); setHash('raid'); log('event', ev, info + ' weapon=' + (G.R.weapon || (M.loadout && M.loadout.weapon) || M.kit) + ' goal=' + ((Pact.goal(R) || {}).id || '-'));
  handleEvents();
  Base.radioHide();
  return R;
}
// --- продолжение вылазки после перезагрузки (§9: saveRaid / restoreRaid ядра). Без этих функций — ничего не пишем. ---
function raidSaveNow(why){
  const R = G.R; if (!R || G.base !== 'raid' || (R.opts && R.opts.demo) || R.phase === 'won' || R.phase === 'dead' || G.ending) return false;
  const data = Pact.saveRaid(R); if (!data) return false;
  try { localStorage.setItem(APP.RAID_KEY, JSON.stringify({ id: R.setup && R.setup.raidId, map: R.mapId, t: +(R.t || 0).toFixed(2), data })); } catch (e) { return false; }
  G.raidSavedT = R.t; if (why) log('event', 'raidSave', why + ' t=' + (R.t || 0).toFixed(1));
  save(); return true;
}
function raidSaveClear(){ try { localStorage.removeItem(APP.RAID_KEY); } catch (e) {} }
function raidResume(){
  let d = null; try { d = JSON.parse(localStorage.getItem(APP.RAID_KEY) || 'null'); } catch (e) { raidSaveClear(); return false; }
  if (!d || !d.data) return false;
  const rec = G.M.receipts && d.id != null && G.M.receipts[d.id];
  if (rec || (d.id != null && G.M.seedCounter != null && d.id !== G.M.seedCounter)){ raidSaveClear(); log('event', 'raidResumeSkip', 'id=' + d.id); return false; }   // вылазка уже подсчитана
  const R = Pact.restoreRaid(G.M, d.data);
  if (!R || !R.hero || !MAPS[R.mapId]){ raidSaveClear(); log('event', 'raidResumeFail', 'id=' + d.id); return false; }
  enterRaid(R, 'raidResume', 'map=' + R.mapId + ' t=' + (R.t || 0).toFixed(1));
  Render.snapCamera();
  if (R.phase === 'play') pauseRaid('reload'); else phaseCheck();   // перезагрузка на обмене или выборе — тот же экран
  return true;
}
function pauseRaid(why){
  const R = G.R; if (!R || G.base !== 'raid' || R.phase !== 'play' || G.ending) return false;
  if (G.over && G.over !== 'pause') return false;
  G.paused = true; Input.release(); openOver('pause'); log('event', 'pause', why || ''); return true;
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
  if (R.phase === 'play' && R.t - G.raidSavedT >= APP.RAID_SAVE_S) raidSaveNow();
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
    commitEnding();   // итог засчитывается сразу: скрытие или перезагрузка во время анимации не вернут к прежнему бою
    if (R.phase === 'won') fxLog('extractDrive', APP.END_WON_S, 'cargo=' + Object.keys(RES).map(r => r + bagCount(R, r)).join(','));
    else fxLog('heroFall', APP.END_DEAD_S, '');
  }
}
// засчитать вылазку в момент победы/гибели (finishRaid ядра идемпотентен): сводка, номер итога, сейв, стереть продолжение
function commitEnding(){
  const R = G.R, M = G.M, kind = G.ending.kind; if (G.ending.sum) return G.ending.sum;
  // уник v0.2, который не доехал (старое ядро; в v0.3 это lostParts сводки)
  let lostUniq = null;
  if (kind === 'dead' && typeof KITS !== 'undefined' && M.kit) for (const it of R.bag.items) if (ITEMS[it.id] && ITEMS[it.id].uniq && !(KITS[M.kit].items || []).includes(it.id)) lostUniq = it.id;
  // временные вещи этой вылазки (на старом ядре сводка их не знает): что лежало в рюкзаке и пропадёт дома
  const temps = []; for (const it of R.bag.items) if (it.from !== 'kit' && Pact.temporary(it.id) && !temps.includes(it.id)) temps.push(it.id);
  const sum = finishRaid(M, R, Date.now()) || { outcome: kind, group: R.mapId, t: R.t, gained: {}, lost: {} };
  if (!sum.lostParts && lostUniq) sum.lostUniq = lostUniq;
  if (!sum.temporary && temps.length) sum.temporaryLocal = temps;
  if (sum.raidId === undefined && R.setup && R.setup.raidId != null) sum.raidId = R.setup.raidId;
  // был обмен при полной сумке: один раз на ступень — рама (+ряд), когда рама есть — стяжки (больше в пачке)
  if (G.swapFull && typeof HERO_UPS !== 'undefined'){
    const lvl = (M.hero && M.hero.bag) || 0, id = lvl === 0 ? 'frame' : lvl === 1 ? 'straps' : null, u = id && HERO_UPS[id], tips = G.settings.tips || (G.settings.tips = {});
    if (u && !tips[id]){ tips[id] = true; sum.bagTip = { id, icon: id === 'frame' ? 'rack' : 'straps', text: 'Рюкзак был полон · ' + u.name + ': ' + (u.desc || '') }; }
  }
  G.swapFull = false;
  if (kind === 'won'){
    const parts = (sum.parts || (sum.uniq ? [sum.uniq] : [])).slice();
    G.unload = { res: Object.assign({}, sum.gained || {}), parts, key: sum.key || null };
    if (!Base.has('goals') && MAPS[R.mapId] && MAPS[R.mapId].res){ const hint = UI.nearestNeed(M, MAPS[R.mapId].res); if (hint) sum.buildHint = 'Дома: ' + hint + '.'; }
  } else G.unload = null;
  G.result = sum; G.lastRes = { id: sum.raidId != null ? sum.raidId : null, outcome: sum.outcome || kind, group: sum.group || R.mapId, local: sum.raidId == null ? sum : null };
  G.ending.sum = sum;
  raidSaveClear(); save();
  try { history.replaceState(null, '', '#result-' + (kind === 'won' ? 'won' : 'dead')); } catch (e) {}   // перезагрузка во время анимации — сразу итог
  log('event', kind === 'won' ? 'raidWon' : 'raidLost', JSON.stringify({ raidId: sum.raidId, gained: sum.gained, lost: sum.lost, parts: sum.parts || sum.uniq, lostParts: sum.lostParts, key: sum.key, lostKey: sum.lostKey, newDrop: sum.newDrop, contact: sum.contact, unlocked: sum.unlocked, temporary: sum.temporary || sum.temporaryLocal, trophy: sum.trophy, lostTrophy: sum.lostTrophy }));
  return sum;
}
function finishNow(){
  const R = G.R, kind = G.ending.kind, sum = commitEnding();
  Sfx.hordeReset();
  openOver(kind === 'won' ? 'result-won' : 'result-dead');
  if (sum.newDrop !== null && sum.newDrop !== undefined){ later(0.4, () => { Sfx.play('levelup'); Sfx.vibrate([20, 40, 20]); }); fxLog('newDrop', 1.2, (sum.group || R.mapId) + ' ' + sum.newDrop); }
}
// итог по сохранённому номеру вылазки (§9 «хранить номер действительного итога»): из M.receipts ядра, иначе null
function lastResult(){
  const L = G.lastRes; if (!L) return null;
  const rec = L.id != null && G.M.receipts ? G.M.receipts[L.id] : null;
  if (rec) return Object.assign({ raidId: L.id }, rec);
  return L.local || null;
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
  if (hsPend){ handleBatch(evs, R); return; }   // вложенный разбор (действие внутри события) — тот же пакет
  hsPend = { ms: 0, why: '', n: 0 };
  try { handleBatch(evs, R); } finally { const p = hsPend; hsPend = null; if (p.ms > 0 && !G.driving) applyHitstop(p.ms, p.why, p.n); }
}
function handleBatch(evs, R){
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
      // §7: один тяжёлый отклик за взмах — стоп-кадр берёт самый сильный (45 мс попадание, 90 мс добивание), вибрация одна
      if (R.weapon !== 'axe') Sfx.play(e.heavy ? 'swingHeavy' : 'swing');
      if (e.hits > 0){ hitstop(e.heavy ? APP.HITSTOP_BIG_MS : APP.HITSTOP_MS, 'hits=' + e.hits + (e.heavy ? ' heavy' : '')); if (e.heavy) Sfx.vibrate(18); }
      break;
    case 'hit': Sfx.play('hit', { heavy: e.heavy }); if (e.kill){ Sfx.play('kill'); if (e.src !== 'nail' && e.src !== 'spark') hitstop(APP.HITSTOP_KILL_MS, 'kill'); } break;
    case 'heroHurt': Sfx.play('hurt'); Sfx.vibrate(25); break;
    // §7: вклад защиты, сорванный крик, сработавший приём — видно и слышно
    case 'armor': if (e.saved > 0 || e.n > 0){ Sfx.play('armor'); flt(icon2('guards') + '−' + Math.round(e.saved || e.n) + ' щитки', H); } break;
    case 'interrupt': Sfx.play('screamCut'); Sfx.vibrate(20); { const z = R.zombies.find(q => q.id === e.id) || e; if (Number.isFinite(z.x)) flt('<b>Крик сорван!</b>', z); } fxLog('screamCut', 0.3, 'id=' + (e.id || '')); break;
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
      if (e.res && e.n > 0) later(0.3, () => flt('+' + e.n + ' ' + icon2(e.res), s));   // склад зарядов и т. п.: без «+0 ?», заряды — своим событием ammo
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
  G.base = 'farm'; G.R = null; G.ending = null; G.botPolicy = null; G.acc = 0; G.walk = null; G.paused = false;
  Input.resetShape();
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
    FX.fly(Render.farmFlyId(p), from, [L.bench.x, L.bench.y + 0.4, 1.9], 0.8, 0.5 + i * APP.FLY_GAP, () => { F.incomingParts[p]--; Sfx.play('uniq'); if (!hasFn('goalList') && !G.over && p !== u.key) UI.toast(icon2(p) + ' ' + Base.nm(p) + ' — на верстаке'); log('event', 'partHome', p); });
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
  if (id === 'gate'){ Sfx.play('gate'); openOver(gateTarget()); return true; }
  if (id === 'bench'){ openOver('bench-' + benchTab()); return true; }
  if (ready){ if (S.act && !F.calling){ openOver(S.act); return true; } return false; }
  if (S && !M.built[id]){ farmPay(id); return true; }
  return false;
}
// итог открыт, а награда за повторного босса ещё не выбрана (выбор — и в квитанции ядра, на случай повторного открытия)
function bossPickOpen(){
  const r = G.result; if (!r || r.outcome !== 'won' || !/^result-/.test(G.over || '') || !Array.isArray(r.rewardOptions) || !r.rewardOptions.length) return false;
  const rec = G.M.receipts && r.raidId != null ? G.M.receipts[r.raidId] : null;
  return !(r.rewardChoice || (rec && rec.rewardChoice)) && !(r.preview);
}
// куда смотреть на карте у ворот: группа из текущего задания
function questGroup(){ const q = Pact.activeGoal(G.M) || Base.call('questNow', null, G.M) || freeGoal(); return q && q.where && q.where.group; }
// Свободная вылазка (все цели goalList закрыты): короткая рекомендация по состоянию — без новых заданий и выплат.
// Промзона закрыта → подвеска Вожатого; открыта без импульсника → гараж; запас пуст → склад зарядов; иначе — выбор маршрута.
function freeGoal(){
  if (!hasFn('goalList')) return null;
  const M = G.M, gl = Pact.goals(M); if (!gl.length || gl.some(g => !g.done)) return null;
  const ind = !!MAPS.industry, open = ind && Pact.canTravel(M, 'industry');
  let r;
  if (ind && !open) r = { id: 'free:susp', icon: 'truck', text: 'Подвеска Вожатого', sub: 'Депо · откроет Промзону', group: 'depot' };
  else if (open && !(M.made && M.made.pulse)) r = { id: 'free:garage', icon: 'garage', text: 'Гараж · импульсник', sub: 'Промзона · эстакада слева', group: 'industry' };
  else if (open && !((M.ammo || 0) > 0)) r = { id: 'free:ammo', icon: 'ammo', text: 'Склад зарядов', sub: 'Промзона · нижний путь справа', group: 'industry' };
  else r = { id: 'free:any', icon: 'gate', text: 'Свободная вылазка', sub: 'Выбери маршрут', group: null };
  return { id: r.id, icon: r.icon, text: r.text, sub: r.sub, free: true, have: 0, need: 0, where: r.group ? { obj: 'gate', group: r.group } : { obj: 'gate' } };
}
// Шаг цели — не только id: место, участок, что везти и для чего (у «stand» шаг меняется: доски → металл в депо).
function stepKey(g){ if (!g) return ''; const w = g.where || {}; return [g.id, w.obj || '', w.group || '', w.zone == null ? '' : w.zone, w.res || w.item || w.part || '', w.then || '', w.contact || ''].join('|'); }
function curStep(){ return stepKey(Pact.activeGoal(G.M) || freeGoal()); }
// Ворота и кнопка «К воротам»: место текущего шага. Ручной выбор вкладки/высадки на карте (G.mapPick) живёт, пока шаг тот же,
// и стирается успешным выездом — старое указание не переназначает новый шаг.
function gatePick(){
  const step = curStep(), p = G.mapPick;
  if (p && p.step === step && MAPS[p.g]) return { g: p.g, manual: true };
  const g = questGroup();
  return { g: MAPS[g] ? g : (MAPS[Base.S.group] ? Base.S.group : 'sawmill'), manual: false, goal: !!MAPS[g] };
}
function gateGroup(){ return gatePick().g; }
// Явно местная цель: высадка под её участок — начало для первого участка, боковая — только для дальнего и если открыта.
// Высадку, выбранную игроком на этом шаге (G.dropPick), не трогаем.
function autoDrop(g){
  const ag = Pact.activeGoal(G.M), w = ag && ag.where; if (!w || w.group !== g) return;
  const step = stepKey(ag); if (G.dropPick && G.dropPick.g === g && G.dropPick.step === step) return;
  const I = Base.call('mapInfo', null, G.M, g); if (!I || !Array.isArray(I.drops) || !Array.isArray(I.zones)) return;
  const cur = I.drop || 0, z = w.zone || 0, last = I.zones.length - 1, side = I.drops.find(d => d.index === 1);
  const want = z >= last && z > 0 && side && side.open ? 1 : 0;
  if (want !== cur && (Base.act('setDrop', g + ':' + want, G.M) || {}).ok){ log('event', 'autoDrop', g + ' ' + cur + '→' + want + ' step=' + ag.id); save(); }
}
function gateTarget(){ const P = gatePick(); if (!P.manual && P.goal) autoDrop(P.g); return 'map-' + P.g; }
// подпись и значок кнопки действия для зоны id
function actInfo(id){
  const M = G.M, F = G.F, S = FARM.sites[id];
  if (id === 'gate') return { icon: 'gate', label: 'Вылазка', go: true };
  if (id === 'bench') return { icon: 'wrench', label: 'Верстак', dot: benchTodo(M) };
  if (S && M.built[id] && !F.pending[id]) return { icon: SITE_ICON[id] || id, label: id === 'radio' ? 'Рация' : id === 'stand' ? 'Стенд' : id === 'lab' ? 'Лаборатория' : BUILDS[id].name };
  const op = F.pending[id] ? { ok: true } : siteOpen(M, id);
  if (!op.ok) return { icon: SITE_ICON[id] || id, label: BUILDS[id].name, lock: true, why: op.why };
  // §5: трата только по явной команде — на кнопке ровно то, что уйдёт со склада («Вложить 4 доски»)
  const need = buildNeed(M, id), pay = {}; for (const r in need){ const n = Math.min(need[r] || 0, M.store[r] || 0); if (n > 0) pay[r] = n; }
  const can = Object.keys(pay).length > 0, left = Object.keys(need).filter(r => (need[r] || 0) > (pay[r] || 0)).map(r => ((need[r] || 0) - (pay[r] || 0)) + ' ' + UI.icon(r)).join(' ');
  return { icon: SITE_ICON[id] || id, label: can ? (id === 'radio' ? 'Чинить · ' : 'Вложить ') + Object.keys(pay).map(r => pay[r] + UI.icon(r)).join(' ') : BUILDS[id].name, build: true,
    sub: can ? BUILDS[id].name + (left ? ' · ещё ' + left : ' · хватает') : 'Не хватает: ' + left, poor: !can };
}
// куда ведёт главная кнопка, когда рядом ничего нет: место текущей цели (§5 «Нажал — герой пошёл»)
const GO_TO = { gate: 'К воротам', bench: 'К верстаку', radio: 'К рации', bed1: 'К грядке', bed2: 'К грядке', yard2: 'На задний двор', stand: 'К стенду', lab: 'К лаборатории' };
function goalObj(){
  const g = Pact.activeGoal(G.M) || freeGoal(), w = g && g.where; if (!w) return null;
  const obj = w.obj || (w.group ? 'gate' : null); return obj && questPoint(obj) ? { obj, g } : null;
}
// «нажал — герой пошёл»: путь по сетке двора к объекту; ручное движение отменяет путь; дошёл — то же, что нажатие у объекта
function farmGo(id){
  const F = G.F; if (!F || G.base !== 'farm' || G.over) return false;
  const P = questPoint(id); if (!P) return false;
  const z = farmZones().find(q => q.id === (P.zone || id));
  const tg = z ? { x: z.x, y: z.y } : { x: P.x, y: P.y - 1.2 };
  G.walk = { id: P.zone || id, x: tg.x, y: tg.y, at: G.vt }; F.path = null;
  log('event', 'farmGo', G.walk.id); return true;
}
function tickFarm(){
  const F = G.F, M = G.M; if (!F) return; const h = F.hero;
  // во дворе тихо, изредка птица — контраст с гулом орды
  F.birdAt -= CFG.DT; if (F.birdAt <= 0){ F.birdT = (F.birdT || 0) + 1; F.birdAt = APP.BIRD_EVERY[0] + ((F.birdT * 2654435761) >>> 0) % 1000 / 1000 * (APP.BIRD_EVERY[1] - APP.BIRD_EVERY[0]); if (!G.driving) Sfx.play('bird'); }
  const manual = G.held || Input.vec();
  let inp = manual;
  if (G.goalFirst && Math.hypot(manual.mx || 0, manual.my || 0) > 0.05) G.goalFirst = false;
  if (G.walk && (Math.hypot(manual.mx || 0, manual.my || 0) > 0.05 || G.botPolicy)){ log('event', 'farmGoCancel', G.walk.id); G.walk = null; }
  if (G.walk && !F.calling){
    const W = G.walk, d0 = Math.hypot(W.x - h.x, W.y - h.y);
    if (d0 < APP.WALK_ARRIVE || (F.act && F.act.id === W.id && d0 < 1.2)){ G.walk = null; inp = { mx: 0, my: 0 }; log('event', 'farmGoArrive', W.id); later(0.05, () => { if (G.F === F && F.act && F.act.id === W.id){ const i = actInfo(W.id); if (!i.lock && !i.build) farmAct(W.id); } }); }
    else { const aim = botSteer(h, W), dx = aim.x - h.x, dy = aim.y - h.y, d = Math.hypot(dx, dy); inp = d < 1e-3 ? { mx: 0, my: 0 } : { mx: dx / d * APP.WALK_SPEED_K, my: dy / d * APP.WALK_SPEED_K }; }
  } else if (!G.botPolicy && !G.held) inp = Input.shape(manual, CFG.DT);   // §7: одна кривая шага во дворе и в бою, полный бег с 28 px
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
          // v0.4: при бездействии ничего не открывается само (плейтест 12.12: стоял рядом — открылся верстак); только нажатие или приход по нажатию
          void info;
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
  const F = G.F, M = G.M; if (!F || F.calling || typeof claimQuest !== 'function') return;
  // под листом базы (покупка, заказ) награда показывается сразу тостом — счётчики и доступность покупки не ждут закрытия окна
  const sheet = G.over && Base.isScreen(G.over); if (G.over && !sheet) return;
  const Q = F.quest; if (G.vt < Q.claimAt) return;
  if (!hasFn('goalList')){ const q = questNow(M); if (!q || !q.done) return; }   // новое ядро: claimQuest сам отдаёт уведомление или null
  const r = claimQuest(M); if (!r || !r.id) return;
  Q.doneAt = G.vt; Q.reward = r.reward; Q.doneId = r.id; Q.claimAt = G.vt + (sheet ? 0.3 : APP.QUEST_GAP_S);
  Sfx.play('levelup'); Sfx.vibrate([15, 30, 15]);
  fxLog('questDone', APP.QUEST_GAP_S, r.id + ' ' + JSON.stringify(r.reward));
  log('event', 'quest', 'done ' + r.id + ' → ' + ((Pact.activeGoal(M) || {}).id || 'конец'));
  if (sheet){ UI.toast(UI.icon('xp') + ' Цель выполнена' + rewardHtml(r.reward), 2200); renderOver(); }
  else UI.questDone(r.reward);
  save();
}
function rewardHtml(rw){ const k = Object.keys(rw || {}).filter(x => rw[x]); return k.length ? ' · ' + k.map(x => '+' + rw[x] + ' ' + UI.icon(x === 'tokens' ? 'token' : x)).join(' ') : ''; }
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
  if (!hasFn('goalList') && list.some(b => b.state === 'known' && (b.kind === 'weapon' || b.kind === 'gear') && !Base.call('isMade', false, G.M, b.made || b.item || b.id.replace(/^bp_/, '')))) return 'make';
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
  const before = { rations: M.rations, skills: openSkills() };
  const r = payBuild(M, id, Date.now());
  if (!r){
    if (!M.built[id]){ const need = buildNeed(M, id); UI.toast('Не хватает: ' + Object.keys(need).map(k => need[k] + ' ' + icon2(k)).join(' ')); }
    return;
  }
  log('event', 'buildPay', id + ' ' + JSON.stringify(r.paid) + (r.built ? ' built' : ''));
  const inc = F.incomingSite[id] = F.incomingSite[id] || {}; let i = 0;
  if (r.built) F.pending[id] = true;
  const done = () => { delete F.pending[id]; builtMoment(id, before); };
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
// открытые приёмы текущего оружия (для сообщения «Таран готов»)
function openSkills(){ const w = (G.M.loadout && G.M.loadout.weapon) || 'bat'; return (Pact.skills(G.M, w) || []).filter(o => o.open !== false).map(o => o.id); }
function builtMoment(id, before){
  const F = G.F, s = FARM.sites[id];
  F.rise[id] = G.vt; Sfx.play('build'); if (typeof Juice !== 'undefined') Juice.built(s); Sfx.vibrate(20);
  later(0.35, () => Sfx.play('plank')); later(0.6, () => Sfx.play('plank'));
  fxLog('buildRise', APP.RISE_S, id);
  if (id === 'yard2'){ F.yardAt = G.vt; fxLog('yardExpand', APP.YARD_S, 'w=' + FARM.w1); later(0.2, () => Sfx.play('gate')); }
  if (id === 'radio'){ F.radioFixAt = G.vt; F.callAt = G.vt + APP.RADIO_FIX_S + APP.CALL_DELAY_S; fxLog('radioFix', APP.RADIO_FIX_S, ''); later(APP.RADIO_FIX_S * 0.7, () => Base.sfx('radioOn')); }
  // §8: что дала стройка — сразу и словами (паёк, приём), иначе прежняя подсказка
  const got = [];
  if (before && G.M.rations > before.rations) got.push(icon2('ration') + ' Паёк в кармане');
  if (before){ const fresh = openSkills().filter(sid => !before.skills.includes(sid)); if (fresh.length) got.push((fresh.length > 1 ? 'Приёмы открыты: ' : 'Приём открыт: ') + fresh.map(sid => '<b>' + skillName(sid) + '</b>').join(', ')); }
  if (id === 'radio' && Pact.skills(G.M, (G.M.loadout && G.M.loadout.weapon) || 'bat').some(o => o.open !== false && !o.on)) got.push('пару приёмов меняй у рации');
  UI.toast(BUILDS[id].name + ' — готово! ' + (got.length ? got.join(' · ') : buildPerk(id)), got.length ? 3200 : undefined);
  G.goalFirst = true;
  log('event', 'built', id + (got.length ? ' ' + got.length + ' news' : ''));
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
  list.push({ x: L.gate.x, y: L.gate.y - 0.5, h: 3.2, html: UI.icon('gate') + 'Ворота', cls: 'go', act: tap('gate'), obj: 'gate' });
  list.push({ x: L.bench.x, y: L.bench.y, h: 2.9, html: UI.icon('wrench') + 'Верстак' + (benchTodo(M) ? '<span class="dot">' + benchTodo(M) + '</span>' : ''), act: tap('bench'), obj: 'bench' });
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
        list.push({ x: s.x, y: s.y, h: id === 'lab' ? 2.9 : 2.3, html: UI.icon(SITE_ICON[id] || id) + tag, cls: id === 'radio' && F.calling ? 'go' : '', act: tap(id), obj: id });
      } else if (id === 'rack') list.push({ x: s.x, y: s.y, h: 2.2, html: UI.icon('rack') + '<span class="ck"></span>', cls: '' });
      continue;
    }
    const op = F.pending[id] ? { ok: true } : siteOpen(M, id);   // пока материалы летят — это стройка, не замок
    if (!op.ok){ list.push({ x: s.x, y: s.y, h: 1.5, html: UI.icon('lock') + UI.icon(SITE_ICON[id] || id), cls: 'lock', act: tap(id), obj: id }); continue; }
    const paid = M.paid[id] || {}, inc = F.incomingSite[id] || {};
    // стройка: значок постройки, полоса оплаченного и сколько ещё каждого ресурса
    let got = 0, all = 0; const left = Object.keys(B.cost).map(r => { const n = Math.max(0, (paid[r] || 0) - (inc[r] || 0)); got += Math.min(n, B.cost[r]); all += B.cost[r]; return B.cost[r] - n > 0 ? UI.icon(r) + (B.cost[r] - n) : ''; }).join('');
    list.push({ x: s.x, y: s.y, h: id === 'radio' ? 2.0 : 1.5, html: UI.icon(SITE_ICON[id] || id) + '<span class="mini"><i style="width:' + Math.round(got / Math.max(1, all) * 100) + '%"></i></span>' + left, cls: 'build', act: tap(id), obj: id });
  }
  // кольцо отсчёта авто-открытия — на бейдже объекта, у которого стоишь
  const autoOk = false;   // кольца отсчёта нет: авто-открытия убраны
  const k = A && autoOk && A.armed && A.dwell > 0 ? Math.min(1, A.dwell / (A.id === 'gate' ? APP.GATE_DWELL : APP.FARM_DWELL)) : 0;
  for (const l of list) if (l.act){ l.cls = (l.cls ? l.cls + ' ' : '') + 'near'; l.k = k; }
  for (const l of list) if (!l.act && l.obj){ l.act = l.obj; l.go = true; l.cls = (l.cls ? l.cls + ' ' : '') + 'far'; }   // вывеска вдали: нажал — герой идёт
  UI.worldLabels(list, F.hero);
  // кнопка действия под большим пальцем
  const q = typeof questNow === 'function' ? questNow(M) : null, go = goalObj(), qp = go ? questPoint(go.obj) : q && q.where ? questPoint(q.where.obj) : null;
  // одна главная кнопка (§5): у объекта — его действие; вдали — «К воротам» и т.п. к месту цели; идёшь по нажатию — «Иду…»
  // после успешного действия кнопка ведёт к новой цели, пока игрок сам не сдвинулся (не к соседнему объекту)
  const goalFirst = G.goalFirst && qp && (!A || A.id !== qp.zone);
  if (A && !F.calling && !FX.flying() && !goalFirst){ const info = actInfo(A.id); UI.farmAction(Object.assign({ id: A.id, k, quest: !!(qp && qp.zone === A.id) }, info)); }
  else if (!F.calling && G.walk) UI.farmAction({ id: G.walk.id, act: 'farmStop', icon: SITE_ICON[G.walk.id] || G.walk.id, label: (GO_TO[G.walk.id] || 'Иду') + '…', sub: 'Проведи пальцем — пойдёшь сам', walking: true });
  else if (!F.calling && qp && !FX.flying()) UI.farmAction({ id: qp.zone, act: 'farmGo', icon: qp.zone === 'gate' ? 'gate' : SITE_ICON[qp.zone] || 'route', label: GO_TO[qp.zone] || 'Идти', sub: go && go.g ? go.g.text : '', go: qp.zone === 'gate', quest: true });
  else UI.farmAction(null);
  // трекер задания (вместо строки цели); цепочка пройдена — прежняя подсказка целей
  let fallback = '';
  if (!q){
    const gl = Base.call('goals', null, M);
    if (gl && gl.length) fallback = gl[0].text + (gl[0].where ? ' · ' + gl[0].where : '');
    else if (ripeCount(M, now) > 0 && M.rations < cap) fallback = 'Паёк созрел — пройди по грядке';
    else fallback = 'Ворота — выбрать вылазку';
  }
  // плашка цели (§8): активная цель из goalList ядра; на старом ядре — текущее задание цепочки
  // счётчик таблички — сколько целей выполнено (0/7 … 7/7), а не позиция текущей; подпись — коротко: что и где (без участка)
  const ag = go ? go.g : null, gl = Pact.goals(M), doneN = gl.filter(g => g.done).length;
  const shortSub = t => String(t || '').split(' · ').slice(0, 2).join(' · ');
  const pq = ag ? { id: ag.id + (ag.free ? ':' + doneN : ''), i: doneN - 1, total: gl.length, icon: ag.icon, text: ag.text, sub: shortSub(ag.sub), progress: ag.need > 1 ? { have: Math.min(ag.have, ag.need), need: ag.need } : null } : q;
  UI.questPlaque(pq, fallback, F.calling ? 'hide' : '');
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
  // §6: про погрузку говорит одна строка пикапа наверху; подпись у машины — только как подсказка в начале
  if (R.phase === 'play' && (!R.truck.state || R.truck.state === 'parked') && R.t < 8 && !R.truck.inZone) list.push({ x: R.truck.x, y: R.truck.y, h: 2.8, html: UI.icon('truck') + 'встань в круг — домой', cls: 'go' });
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
    if (r.ok && !r.quiet){ save(); G.goalFirst = true; }
    if (r.ok && a === 'setDrop'){ const g = String(arg).split(':')[0]; G.mapPick = { g, step: curStep() }; G.dropPick = { g, step: curStep() }; }
    if (r.ok && r.close){ G.mapPick = null; G.dropPick = null; closeOver(); if (G.F && G.F.quest) G.F.quest.claimAt = Math.min(G.F.quest.claimAt, G.vt); if (typeof questTick === 'function') questTick(); return; }
    renderOver(); if (r.ok && !r.quiet && G.F && G.F.quest) { G.F.quest.claimAt = Math.min(G.F.quest.claimAt, G.vt); questTick(); } return;
  }
  switch (a){
    case 'open': {
      const sc = String(arg || ''); if (!sc) break;
      if (/^map-/.test(sc) && G.over && /^map-/.test(G.over) && sc !== G.over) G.mapPick = { g: sc.slice(4), step: curStep() };   // вкладка сменена руками
      if (Base.isScreen(sc)) openOver(sc); else goto(sc);
      break;
    }
    case 'close': closeOver(); break;
    case 'goals': if (Base.isScreen('goals') && G.base === 'farm'){ if (G.walk) G.walk = null; openOver('goals'); } break;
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
    // обмен при полном рюкзаке (§5 «Обмен»): одна команда по плану ядра; arg — выбранная своя вещь (или пусто — план ядра)
    case 'swap': if (R && R.phase === 'bagfull'){
      const plan = Pact.swapPlan(R, arg !== undefined && arg !== '' ? +arg : (G.sel !== null && G.sel !== undefined ? G.sel : undefined));
      const before = JSON.stringify(R.bag.items.map(q => [q.uid, q.n]));
      const ok = plan && Pact.swap(R, plan); handleEvents();
      log('event', 'bagSwap', (ok ? 'ok ' : 'fail ') + JSON.stringify(plan || null));
      if (ok) G.swapFull = true;   // §3 стр. 18: был обмен при полной сумке — в итогах одна подсказка о раме/стяжках
      if (!ok && R.phase === 'bagfull'){ UI.toast('Не помещается — выбери другую вещь', 1600, true); if (JSON.stringify(R.bag.items.map(q => [q.uid, q.n])) !== before) log('event', 'bagSwapDirty', ''); renderOver(); }
      else if (R.phase === 'play' && G.over === 'bagfull') closeOver();
      else if (R.phase === 'bagfull') renderOver();
      phaseCheck();
    } break;
    case 'leave': bagCmd({ type: 'bag', action: 'leave' }); break;
    case 'resume': if (G.over === 'pause'){ G.paused = false; closeOver(); G.last = performance.now(); G.acc = 0; log('event', 'resume', ''); } break;
    case 'home': if (bossPickOpen()){ act('toBossPick'); break; } fadeTo(() => enterFarm()); break;
    // итог повторного босса: награда не выбрана — прокрутить к выбору, подсветить и сказать словами
    case 'toBossPick': {
      const el = document.getElementById('bossPick');
      if (el){ el.scrollIntoView({ block: 'center', behavior: G.settings.reducedMotion ? 'auto' : 'smooth' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
      UI.toast('Сначала выбери награду за босса — потом домой', 2200); log('event', 'bossPickNudge', el ? 'scroll' : 'none'); break; }
    // итог: следующее действие выполняется сразу (§6): взять вещь в руку, к посту, повторить вылазку
    case 'equip': { const w = String(arg || ''), isW = typeof WEAPONS !== 'undefined' && WEAPONS[w];
      const ok = Base.call('setLoadout', false, M, isW ? { weapon: w } : { gear: w });
      if (ok !== false && ok){ save(); Sfx.play('latch'); UI.toast(icon2(w) + ' ' + Base.nm(w) + (isW ? ' — в руке' : ' — в рюкзаке на старте'), 1800); log('event', 'loadout', (isW ? 'weapon ' : 'gear ') + w); if (G.result) G.result.equipped = w; renderOver(); }
      else UI.toast('Пока нельзя взять', 1600, true);
      break; }
    case 'toPlace': { const g = MAPS[arg] ? arg : 'sawmill'; Base.S.group = g; fadeTo(() => { enterFarm(); openOver('map-' + g); }); break; }
    case 'retry': {   // arg: группа или «группа:высадка» (после троса — сразу с бокового въезда)
      const [a0, d0] = String(arg || '').split(':'), g = MAPS[a0] ? a0 : (G.result && G.result.group) || 'sawmill', drop = d0 !== undefined && d0 !== '' ? +d0 : null;
      if (drop !== null) Base.act('setDrop', g + ':' + drop, G.M);
      log('event', 'retry', g + (drop !== null ? ' drop=' + drop : '')); fadeTo(() => { G.unload = null; enterFarm(); startRaid(g); }); break; }
    case 'farmGo': if (G.F && G.base === 'farm' && !G.over){ if (G.F.act && G.F.act.id === arg) act('farmAct', arg); else farmGo(arg); } break;
    case 'farmStop': if (G.walk){ log('event', 'farmGoCancel', G.walk.id); G.walk = null; } break;
    case 'kit': if (Base.isScreen('kit')){ G.kitFrom = G.over && G.over !== 'kit' ? G.over : G.kitFrom || 'farm'; openOver('kit'); } break;
    case 'kitBack': { const f = G.kitFrom; G.kitFrom = null; if (f && f !== 'farm' && Base.isScreen(f)) openOver(f); else closeOver(); break; }
    case 'vibe': G.settings.noVibe = !G.settings.noVibe; applySettings(); save(); if (!G.settings.noVibe) Sfx.vibrate(30); renderOver(); break;
    case 'go': {
      const g = MAPS[arg] ? arg : 'sawmill', d = (M.world && M.world.drop && M.world.drop[g]) || 0;
      log('event', 'go', g + ' drop=' + d); fadeTo(() => startRaid(g)); break;
    }
    case 'closeMap': case 'closeBench': closeOver(); break;
    case 'kitMap': if (typeof selectKit === 'function' && selectKit(M, arg)){ save(); log('event', 'loadout', 'kit ' + arg); renderOver(); } break;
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
    hp: R ? Math.round(R.hero.hp) : null, t: R ? +R.t.toFixed(2) : 0, zombies: R ? R.zombies.length : 0, level: R && !hasFn('goalList') ? R.hero.level : null, charge: R && hasFn('goalList') ? { have: Math.round(R.hero.xp || 0), need: R.hero.xpNext || 0 } : null,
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
    // v0.4 (§9): цель, ключ, пикап, пауза, продолжение, номер итога, ходьба по нажатию
    pulse: R ? { has: !!R.hasPulse, ammo: R.ammo || 0, firing: !!R.firing } : (G.M.made && G.M.made.pulse ? { has: true, ammo: G.M.ammo || 0 } : null),
    goal: R ? copy(Pact.goal(R) && (({ id, text, have, need, target }) => ({ id, text, have, need, target }))(Pact.goal(R))) : (g => g ? { id: g.id, text: g.text, have: g.have, need: g.need } : null)(Pact.activeGoal(M)),
    hasKey: R ? Pact.hasKey(R) : null, truckV4: R ? Pact.truck(R) : null, paused: !!G.paused, raidSaved: (() => { try { return !!localStorage.getItem(APP.RAID_KEY); } catch (e) { return false; } })(),
    lastResult: G.lastRes ? { id: G.lastRes.id, outcome: G.lastRes.outcome } : null, walk: G.walk ? G.walk.id : null, boot: G.bootSrc, vibe: !G.settings.noVibe,
    loadoutSkills: copy((M.loadout && M.loadout.skills) || null),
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
  // сброс записывает чистую v4; продолжение вылазки — стереть
  G.M = createMeta(Date.now()); metaTick(G.M, Date.now());
  G.settings.heard = {}; G.settings.seenKit = {}; G.settings.tips = {};   // полный сброс: «новое» снова новое
  G.R = null; G.result = null; G.lastRes = null; G.unload = null; G.resetArm = false; G.botPolicy = null; G.god = false; G.speed = 1; G.held = null; G.paused = false; G.walk = null;
  raidSaveClear(); save();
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
  // v0.4: продолжение вылазки и пауза — для приёмки (§9 этап 1)
  saveRaid(){ return raidSaveNow('hook'); }, resume(){ return raidResume(); }, pause(){ return pauseRaid('hook'); },
  farmGo(id){ return farmGo(id); }, goals: () => copy(Pact.goals(G.M).map(g => { const o = Object.assign({}, g); delete o.raw; return o; })),
  swapPlan(uid){ return G.R ? copy(Pact.swapPlan(G.R, uid)) : null; },
  // этап 4: огонь импульсника (как тап по кнопке), доступность дороги
  fire(){ if (window.RaidX && RaidX.fireToggle) RaidX.fireToggle(); return state(); },
  canTravel(g){ return { open: Pact.canTravel(G.M, g), why: Pact.canTravel(G.M, g) ? '' : Pact.travelWhy(G.M, g) }; },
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
  if (!raidResume() && h && h !== 'farm') goto(h, true);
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
  // свернули: сейв и продолжение вылазки; вернулись — бой на паузе (§6 «Возврат»), во дворе — как было
  document.addEventListener('visibilitychange', () => {
    if (document.hidden){ save(); raidSaveNow('hidden'); Input.release(); log('event', 'hidden', ''); }
    else { G.last = performance.now(); G.acc = 0; if (G.base === 'raid' && !G.botPolicy) pauseRaid('visible'); }
  });
  window.addEventListener('pagehide', () => { save(); raidSaveNow('pagehide'); });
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
