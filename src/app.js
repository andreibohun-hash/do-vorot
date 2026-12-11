'use strict';
// app.js — оболочка «До ворот»: состояние G, сейв, экраны (goto), цикл с фиксированным шагом от абсолютного времени,
// события ядра → эффект + звук + журнал [game], ферма (ходьба, стройка, грядка, верстак, ворота), дебаг-хук window.DO_VOROT.

/* TUNE — временные переопределения баланса ядра. Каждое перечислено в отчёте треда; сводит ведущий в core.js. */
const TUNE = {
};
for (const k in TUNE) CFG[k] = TUNE[k];
/* КОНЕЦ TUNE */

const APP = {
  SAVE_KEY: 'do-vorot.v1',   // localStorage: { M, settings }
  MAX_SUB: 8,                // лимит подшагов ядра за кадр (защита от спирали)
  HITSTOP_MS: 45,            // стоп-кадр на сильном ударе (DESIGN «Ощущение в руке»)
  END_WON_S: 2.2,            // от хлопка двери до экрана итога, с
  END_DEAD_S: 1.5,           // от гибели до экрана итога, с
  FARM_R: 1.9,               // радиус взаимодействия на ферме, м
  FARM_DWELL: 0.4,           // сколько постоять у ворот/верстака/стройки, с
  FLY_S: 0.55,               // перелёт материала на ферме, с
  FLY_GAP: 0.07,             // интервал между летящими досками, с
  FPS_N: 120,                // окно замера кадра
  FARM_SPEED: 5.0,           // скорость героя во дворе, м/с (в рейде — CFG.HERO_SPEED ядра; дома шагаем легче)
  BIRD_EVERY: [4, 9],        // птица во дворе раз в столько секунд
};
// Двор фермы по эталону art/key_farm_390.jpg: та же система координат, что у карт ядра (x вправо, y вглубь);
// walls — для collideWalls ядра. Ворота сверху, верстак в центре, грядки слева, пикап и склад справа.
const FARM = {
  w: 13, h: 20,
  hero: { x: 6.5, y: 8.5 }, back: { x: 9.1, y: 8.8 },
  gate: { x: 6.5, y: 20 }, gateZone: { x: 6.5, y: 18.2 },
  shed: { x: 0.4, y: 15.9, w: 3.4, h: 3.2 }, tower: { x: 11.7, y: 17.9 },
  truck: { x: 10.9, y: 11.6 }, wood: { x: 10.5, y: 6.2 }, metal: { x: 10.7, y: 3.6 },
  bench: { x: 6.5, y: 12.6 }, benchZone: { x: 6.5, y: 10.9 },
  sites: { bed1: { x: 2.3, y: 11.2, w: 2.1, h: 3.6 }, bed2: { x: 2.3, y: 5.9, w: 2.1, h: 3.0 }, rack: { x: 6.5, y: 4.6, w: 1.7, h: 1.7 } },
  walls: [
    { x: 0.4, y: 15.9, w: 3.4, h: 3.2 },       // сарай
    { x: 11.0, y: 17.1, w: 1.5, h: 1.6 },      // бак
    { x: 9.8, y: 9.1, w: 2.2, h: 5 },          // пикап
    { x: 5.35, y: 12.15, w: 2.3, h: 0.95 },    // верстак
    { x: 9.8, y: 5.75, w: 1.45, h: 0.9 },      // штабель досок
    { x: 10.05, y: 3.1, w: 1.3, h: 1.0 },      // ящик металла
    { x: 4.4, y: 19.8, w: 0.4, h: 0.4 }, { x: 8.2, y: 19.8, w: 0.4, h: 0.4 },   // столбы ворот
  ],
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
const Game = { log, fx: fxLog, act: (a, arg) => act(a, arg), raid: () => G.R, shot: t => { if (!['disc', 'nail', 'spark', 'alarm'].includes(t)) Sfx.play('shot', { info: t }); }, bagMove: (uid, cell, rot) => bagMoveUI(uid, cell, rot) };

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
  else if (n === 'result-won' || n === 'result-dead') UI.open('result', G.result);
  else if (n === 'settings') UI.open('settings', G);
  else if (n === 'map') UI.open('map', G.M);
  else if (n === 'bench') UI.open('bench', G.M);
}
function closeOver(){ const was = G.over; G.over = null; UI.close(); G.resetArm = false; if (was){ log('screen', G.base, 'from=' + was); setHash(G.base); } }

function goto(s){
  s = String(s || '').replace(/^#/, '');
  if (s === 'unlock'){ unlockAll(); s = 'farm'; }
  if (s.startsWith('raid')){
    const m = s.split('-')[1];
    if (m === 'demo') startRaid('sawmill', CFG.DEMO_SEED, { demo: true });
    else startRaid(MAPS[m] ? m : 'sawmill');
    return state();
  }
  const ensureRaid = () => { if (!G.R || G.base !== 'raid' || G.R.phase === 'won' || G.R.phase === 'dead') startRaid('sawmill'); if (G.over) closeOver(); };
  switch (s){
    case 'farm': enterFarm(); break;
    case 'map': case 'bench': case 'workbench': if (G.base !== 'farm') enterFarm(); openOver(s === 'map' ? 'map' : 'bench'); break;
    case 'settings': openOver('settings'); break;
    case 'levelup': ensureRaid(); if (G.R.phase === 'play'){ G.R.phase = 'levelup'; G.R.choice = UPGRADES.slice(0, 3); } openOver('levelup'); break;
    case 'bag': ensureRaid(); openOver('bag'); break;
    case 'bagfull': {
      ensureRaid(); const R = G.R;
      while (bagAdd(R, MAPS[R.mapId].res, CFG.STACK)) {}
      R.phase = 'bagfull'; R.choice = { pickup: { id: R.nextId++, kind: 'item', item: 'nailgun', n: 1, x: R.hero.x + 1, y: R.hero.y }, fits: false };
      openOver('bagfull'); break;
    }
    case 'result-won': case 'result-dead': {
      const kind = s.slice(7);
      if (!G.result || G.result.outcome !== kind) G.result = kind === 'won'
        ? { outcome: 'won', mapId: 'sawmill', gained: { wood: 7, metal: 0 }, lost: { wood: 0, metal: 0 }, uniq: 'disc', unlockedKit: 'sawyer', dup: false, t: 131, kills: 42, preview: true }
        : { outcome: 'dead', mapId: 'sawmill', gained: { wood: 0, metal: 0 }, lost: { wood: 6, metal: 0 }, uniq: null, lostUniq: 'disc', t: 158, kills: 37, preview: true };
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
  opts = Object.assign({ pity: (M.pity && M.pity[mapId]) || 0 }, opts || {});
  if (seed === undefined || seed === null) seed = (Math.imul(M.seedCounter || 1, 2654435761) ^ (mapId === 'depot' ? 0x5bd1e995 : 0)) >>> 0;
  if (G.over) closeOver();
  G.R = createRaid(M, mapId, seed, opts);
  G.base = 'raid'; G.acc = 0; G.ending = null; G.result = null; G.botPolicy = null; G.god = false; G.half = {}; G.xpStreak = 0;
  FX.clear(); UI.clearFloats(); Sfx.hordeReset();
  Render.buildRaid(G.R); UI.setMode('raid');
  log('screen', 'raid', mapId); setHash('raid'); log('event', 'raidStart', 'map=' + mapId + ' seed=' + seed + ' kit=' + M.kit + (opts.demo ? ' demo' : ''));
  handleEvents();
  later(0.4, () => { if (G.base === 'raid' && G.R && G.R.t < 3) UI.toast(icon2(MAPS[mapId].res) + ' в ящиках · пикап у въезда', 1800); });
  return G.R;
}
const icon2 = id => UI.icon(id).replace('<img ', '<img style="width:22px;height:22px;vertical-align:-5px" ');
function snapshot(R){
  const H = R.hero; H._px = H.x; H._py = H.y;
  for (const z of R.zombies){ z._px = z.x; z._py = z.y; }
  for (const s of R.shots){ s._px = s.x; s._py = s.y; }
}
function tickRaid(){
  const R = G.R; if (!R || R.phase !== 'play') return;
  const inp = G.botPolicy ? botInput(R, G.botPolicy) : (G.held || Input.vec());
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
    if (G.botPolicy){ raidCommand(R, { type: 'upgrade', i: typeof botUpgrade === 'function' ? botUpgrade(R) : 0 }); handleEvents(); }
    else if (!G.lvlWait){ G.lvlWait = true; later(typeof Juice === 'undefined' ? 0 : Juice.LEVEL_DELAY, () => { G.lvlWait = false; if (G.R === R && R.phase === 'levelup' && G.over !== 'levelup') openOver('levelup'); }); }   // вспышка уровня, затем карточки
  } else if (R.phase === 'bagfull' && G.over !== 'bagfull'){
    if (G.botPolicy) botBagfull(R);
    else openOver('bagfull');
  } else if ((R.phase === 'won' || R.phase === 'dead') && !G.ending){
    G.ending = { kind: R.phase, at: G.vt };
    if (R.phase === 'won') fxLog('extractDrive', APP.END_WON_S, 'cargo=' + bagCount(R, 'wood') + 'w/' + bagCount(R, 'metal') + 'm');
    else fxLog('heroFall', APP.END_DEAD_S, '');
  }
}
function finishNow(){
  const R = G.R, M = G.M, kind = G.ending.kind;
  // уник, который не доехал (для экрана гибели)
  let lostUniq = null;
  if (kind === 'dead') for (const it of R.bag.items) if (ITEMS[it.id] && ITEMS[it.id].uniq && !(KITS[M.kit].items || []).includes(it.id)) lostUniq = it.id;
  const sum = finishRaid(M, R, Date.now());
  sum.lostUniq = lostUniq;
  if (kind === 'won'){
    const res = MAPS[R.mapId].res, hint = UI.nearestNeed(M, res);
    if (hint) sum.buildHint = 'Дома: ' + hint + '.';
    G.unload = { wood: sum.gained.wood || 0, metal: sum.gained.metal || 0, uniq: sum.uniq };
  } else G.unload = null;
  G.result = sum; save();
  log('event', kind === 'won' ? 'raidWon' : 'raidLost', JSON.stringify({ gained: sum.gained, lost: sum.lost, uniq: sum.uniq, kit: sum.unlockedKit }));
  Sfx.hordeReset();
  openOver(kind === 'won' ? 'result-won' : 'result-dead');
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
  }
}
function evInfo(e){ const o = {}; for (const k in e) if (k !== 'type' && k !== 't' && typeof e[k] !== 'object') o[k] = typeof e[k] === 'number' ? +e[k].toFixed(2) : e[k]; return JSON.stringify(o); }
function onEventFeel(e, R){
  const H = R.hero;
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
      else if (e.kind === 'res'){ Sfx.play(e.id === 'metal' ? 'metal' : 'wood'); UI.float('+' + e.n + ' ' + icon2(e.id), H.x, H.y, G.vt); }
      else { Sfx.play('item'); UI.float(icon2(e.id) + ' ' + nameOf(e.id), H.x, H.y, G.vt); Sfx.vibrate(20); }
      break;
    case 'levelup': Sfx.play('levelup'); Sfx.vibrate(15); break;
    case 'upgrade': Sfx.play('tap'); break;
    case 'stashStart': Sfx.play('stashTick'); break;
    case 'stashOpen': {
      Sfx.play('stashOpen', { res: e.res }); fxLog('stashLid', 0.21, 'id=' + e.id);
      const s = R.stashes.find(q => q.id === e.id) || H;
      later(0.3, () => UI.float('+' + e.n + ' ' + icon2(e.res), s.x, s.y, G.vt));
      if (e.uniq){
        Sfx.play('uniq'); Sfx.vibrate([20, 40, 20]); fxLog('uniqHover', 0.25 + RCFG.UNIQ_HOVER_S + 0.22, e.uniq);
        later(0.25 + RCFG.UNIQ_HOVER_S + 0.22, () => { if (e.uniq === 'disc') Sfx.play('discRoll'); else Sfx.play('metal'); });
        later(0.5, () => UI.toast(icon2(e.uniq) + ' ' + nameOf(e.uniq) + '! Вывезешь — откроется комплект.'));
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
    case 'ration': Sfx.play('ration'); UI.float(icon2('ration') + ' +' + CFG.RATION_HEAL, H.x, H.y, G.vt); break;
    case 'death': Sfx.play('death'); Sfx.vibrate(200); break;
    case 'discCatch': Sfx.play('discCatch'); break;
    case 'discThrow': Sfx.play('discThrow'); break;
    case 'discReturn': Sfx.play('discReturn', { wall: e.wall }); break;
    case 'warn': Sfx.play(e.zkind === 'loader' ? 'spawnLoader' : e.zkind === 'runner' ? 'spawnRunner' : 'warn'); if (e.zkind === 'loader') UI.toast('Грузчик идёт! Тяжёлый — держи дистанцию'); break;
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
    case 'loot': if (e.item){ Sfx.play('item'); later(0.3, () => UI.toast(icon2(e.item) + ' ' + nameOf(e.item) + ' — находка!', 1400)); } else if (e.n) later(0.25, () => UI.float('+' + e.n + ' ' + icon2(e.res), e.x, e.y, G.vt)); break;
    case 'bagFull': Sfx.play('bagFull'); Sfx.vibrate(15); break;
    case 'bagLeave': case 'bagMove': Sfx.play('tap'); break;
    default: break;
  }
}

// --- ферма ---
function createFarm(fromTruck){
  const p = fromTruck ? FARM.back : FARM.hero;
  return { layout: FARM, speed: APP.FARM_SPEED, birdAt: 2, hero: { x: p.x, y: p.y, vx: 0, vy: 0, face: fromTruck ? Math.PI : -Math.PI / 2 }, zones: {}, incoming: { wood: 0, metal: 0 }, incomingSite: {}, pending: {} };
}
function enterFarm(){
  if (G.over) closeOver();
  const fromTruck = !!G.unload;
  G.base = 'farm'; G.R = null; G.ending = null; G.botPolicy = null; G.acc = 0;
  metaTick(G.M, Date.now());
  G.F = createFarm(fromTruck);
  FX.clear(); UI.clearFloats(); Sfx.hordeReset();
  if (G.unload) startUnload(G.unload);
  Render.buildFarm(G.F, G.M); UI.setMode('farm');
  G.unload = null; save();
  setHash('farm'); log('screen', 'farm', 'store=' + G.M.store.wood + 'w/' + G.M.store.metal + 'm');
}
// выгрузка: груз из кузова перелетает на склад, уник — на верстак
function startUnload(u){
  const F = G.F, L = FARM, from = [L.truck.x, L.truck.y + 1.4, 1.3]; let i = 0;
  F.incoming.wood = u.wood; F.incoming.metal = u.metal;
  for (const r of ['wood', 'metal']) for (let k = 0; k < u[r]; k++, i++){
    const base = G.M.store[r] - u[r], to = r === 'wood' ? [L.wood.x, L.wood.y, 0.3 + Math.floor((base + k) / 4) * 0.105] : [L.metal.x, L.metal.y, 0.4];
    FX.fly(r === 'wood' ? 'res_wood' : 'res_metal', from, to, APP.FLY_S, 0.35 + i * APP.FLY_GAP, () => { F.incoming[r] = Math.max(0, F.incoming[r] - 1); Sfx.play(r === 'wood' ? 'plank' : 'metal'); });
  }
  if (u.uniq) FX.fly('item_' + u.uniq, from, [L.bench.x, L.bench.y + 0.4, 1.9], 0.8, 0.5 + i * APP.FLY_GAP, () => { Sfx.play('uniq'); UI.toast(icon2(u.uniq) + ' ' + nameOf(u.uniq) + ' — на верстаке'); });
  if (i || u.uniq) fxLog('unload', 0.35 + i * APP.FLY_GAP + APP.FLY_S, 'wood=' + u.wood + ' metal=' + u.metal);
}
function farmZones(){
  const L = FARM, z = [{ id: 'gate', x: L.gateZone.x, y: L.gateZone.y, r: 2.2 }, { id: 'bench', x: L.benchZone.x, y: L.benchZone.y, r: APP.FARM_R }];
  for (const id in L.sites){ const s = L.sites[id]; z.push({ id, x: s.x, y: s.y, r: id === 'rack' ? APP.FARM_R : Math.max(s.w, s.h) / 2 + 0.6 }); }
  return z;
}
function tickFarm(){
  const F = G.F, M = G.M, h = F.hero; if (!F) return;
  // во дворе тихо, изредка птица — контраст с гулом орды
  F.birdAt -= CFG.DT; if (F.birdAt <= 0){ F.birdT = (F.birdT || 0) + 1; F.birdAt = APP.BIRD_EVERY[0] + ((F.birdT * 2654435761) >>> 0) % 1000 / 1000 * (APP.BIRD_EVERY[1] - APP.BIRD_EVERY[0]); if (!G.driving) Sfx.play('bird'); }
  let inp = G.held || Input.vec();
  if (G.botPolicy){ let tg = farmBotTarget(G.botPolicy);
    // обход верстака: цель выше него, герой ниже и напротив — сначала в сторону
    const B = FARM.bench; if (tg && tg.y > B.y + 0.5 && h.y < B.y + 0.8 && Math.abs(h.x - B.x) < 2.2 && tg !== FARM.benchZone) tg = { x: B.x - 2.8, y: B.y + 1.2 };
    if (tg){ const dx = tg.x - h.x, dy = tg.y - h.y, d = Math.hypot(dx, dy); inp = d < 0.3 ? { mx: 0, my: 0 } : { mx: dx / d, my: dy / d }; } }
  let mx = inp.mx || 0, my = inp.my || 0; const ml = Math.hypot(mx, my); if (ml > 1){ mx /= ml; my /= ml; }
  h.vx = mx * APP.FARM_SPEED; h.vy = my * APP.FARM_SPEED; h.x += h.vx * CFG.DT; h.y += h.vy * CFG.DT;
  collideWalls(FARM, h, CFG.HERO_R); if (ml > 0.05) h.face = Math.atan2(my, mx);
  const now = Date.now();
  for (const z of farmZones()){
    const st = F.zones[z.id] || (F.zones[z.id] = { dwell: 0, lock: false });
    const inside = Math.hypot(h.x - z.x, h.y - z.y) < z.r;
    if (!inside){ st.dwell = 0; st.lock = false; continue; }
    if (z.id === 'bed1' || z.id === 'bed2'){
      if (M.built[z.id] && !F.pending[z.id]){ const got = harvest(M, now); if (got){ Sfx.play('harvest'); if (typeof Juice !== 'undefined') Juice.harvest(h.x, h.y); UI.float('+' + got + ' ' + icon2('ration'), h.x, h.y, G.vt); log('event', 'harvest', 'got=' + got + ' rations=' + M.rations); save(); } continue; }
    }
    if (st.lock) continue;
    // верстак открывается, только если остановился рядом: путь к воротам идёт мимо него
    if (z.id === 'bench' && Math.hypot(h.vx, h.vy) > 0.5){ st.dwell = 0; continue; }
    st.dwell += CFG.DT;
    if (st.dwell < APP.FARM_DWELL) continue;
    st.lock = true;
    if (z.id === 'gate'){ Sfx.play('gate'); openOver('map'); }
    else if (z.id === 'bench') openOver('bench');
    else farmPay(z.id);
  }
}
function farmPay(id){
  const F = G.F, M = G.M, L = FARM, s = L.sites[id];
  const r = payBuild(M, id, Date.now());
  if (!r){
    const B = BUILDS[id];
    if (!M.built[id]){ const need = buildNeed(M, id); UI.toast(B.needs && !M.built[B.needs] ? 'Сначала — ' + BUILDS[B.needs].name.toLowerCase() : 'Не хватает: ' + Object.keys(need).map(k => need[k] + ' ' + icon2(k)).join(' ')); }
    return;
  }
  log('event', 'buildPay', id + ' ' + JSON.stringify(r.paid) + (r.built ? ' built' : ''));
  const inc = F.incomingSite[id] = F.incomingSite[id] || {}; let i = 0;
  if (r.built) F.pending[id] = true;
  for (const res in r.paid){
    inc[res] = (inc[res] || 0) + r.paid[res];
    const from = res === 'wood' ? [L.wood.x, L.wood.y, 0.3 + Math.floor((M.store.wood || 0) / 4) * 0.105] : [L.metal.x, L.metal.y, 0.6];
    for (let k = 0; k < r.paid[res]; k++, i++){
      FX.fly(res === 'wood' ? 'res_wood' : 'res_metal', from, [s.x, s.y - s.h / 2 + 0.35 + (k % 4) * 0.28, 0.2], APP.FLY_S, i * APP.FLY_GAP, () => {
        inc[res] = Math.max(0, inc[res] - 1); Sfx.play(res === 'wood' ? 'plank' : 'metal');
        if (r.built && Object.values(inc).every(v => !v)){ delete F.pending[id]; Sfx.play('build'); if (typeof Juice !== 'undefined') Juice.built(s); Sfx.vibrate(20); UI.toast(BUILDS[id].name + ' — готово! ' + buildPerk(id)); log('event', 'built', id); }
      });
    }
  }
  fxLog('buildFly', i * APP.FLY_GAP + APP.FLY_S, id + ' n=' + i);
  save();
}
function buildPerk(id){ return id === 'bed1' ? 'Паёк созреет за ' + Math.round(CFG.CROP_MS / 60000) + ' мин.' : id === 'rack' ? 'Рюкзак +1 ряд.' : id === 'bed2' ? 'Два пайка в запасе.' : ''; }
function farmBotTarget(p){
  const M = G.M, L = FARM;
  if (p === 'gate') return L.gateZone;
  if (p === 'bench') return L.benchZone;
  if (p === 'harvest') return L.sites.bed2 && M.built.bed2 && !M.built.bed1 ? L.sites.bed2 : L.sites.bed1;
  if (p === 'build'){ for (const id of ['bed1', 'rack', 'bed2']){ const B = BUILDS[id]; if (M.built[id] || (B.needs && !M.built[B.needs])) continue; const need = buildNeed(M, id); if (Object.keys(need).some(r => (M.store[r] || 0) > 0)) return L.sites[id]; } return null; }
  return null;
}
// подписи над объектами фермы и подсказка внизу
function farmLabels(){
  const M = G.M, F = G.F, L = FARM, now = Date.now(), list = [];
  list.push({ x: L.gate.x, y: L.gate.y - 0.5, h: 3.2, html: 'Ворота · на вылазку', cls: 'go' });
  list.push({ x: L.bench.x, y: L.bench.y, h: 2.9, html: 'Верстак · ' + KITS[M.kit].name });
  const sw = Math.max(0, M.store.wood - F.incoming.wood), sm = Math.max(0, M.store.metal - F.incoming.metal);
  list.push({ x: L.wood.x, y: L.wood.y, h: 1.6, html: UI.icon('wood') + ' ' + sw });
  list.push({ x: L.metal.x, y: L.metal.y, h: 1.6, html: UI.icon('metal') + ' ' + sm });
  for (const id in L.sites){
    const s = L.sites[id], B = BUILDS[id];
    if (M.built[id] && !F.pending[id]){
      if (id === 'rack'){ list.push({ x: s.x, y: s.y, h: 2.2, html: B.name + ' ✓', cls: 'ok' }); continue; }
      const i = id === 'bed1' ? 0 : 1, c = M.crops[i]; if (!c) continue;
      const left = Math.max(0, c.readyAt - now);
      list.push({ x: s.x, y: s.y, h: 1.4, html: left ? UI.icon('ration') + ' ' + Math.floor(left / 60000) + ':' + String(Math.floor(left / 1000) % 60).padStart(2, '0') : UI.icon('ration') + ' готов — пройди', cls: left ? '' : 'ok' });
      continue;
    }
    if (B.needs && !M.built[B.needs]) continue;
    const paid = M.paid[id] || {}, inc = F.incomingSite[id] || {};
    const parts = Object.keys(B.cost).map(r => Math.max(0, (paid[r] || 0) - (inc[r] || 0)) + '/' + B.cost[r] + ' ' + UI.icon(r)).join(' ');
    list.push({ x: s.x, y: s.y, h: 1.5, html: B.name + ' ' + parts });
  }
  UI.worldLabels(list);
  // подсказка
  let hint = '';
  if (FX.flying()) hint = '';
  else {
    const site = ['bed1', 'rack', 'bed2'].find(id => { const B = BUILDS[id]; if (M.built[id] || (B.needs && !M.built[B.needs])) return false; const need = buildNeed(M, id); return Object.keys(need).some(r => (M.store[r] || 0) > 0); });
    if (site) hint = 'К «' + BUILDS[site].name + '» — материалы перелетят';
    else if (ripeCount(M, now) > 0 && M.rations < Math.max(1, bedRows(M))) hint = 'Паёк созрел — пройди по грядке';
    else hint = 'Ворота — выбрать вылазку';
  }
  UI.hint(hint);
}
function raidLabels(R){
  const list = [], ws = R.stashes[R.stashes.length - 1];
  // спящие группы: «z z z» над серединой — их можно обойти
  const camps = {};
  for (const z of R.zombies) if (z.idle && z.camp !== undefined){ const c = camps[z.camp] || (camps[z.camp] = [0, 0, 0]); c[0] += z.x; c[1] += z.y; c[2]++; }
  for (const k in camps){ const c = camps[k]; list.push({ x: c[0] / c[2], y: c[1] / c[2], h: 2.6, html: 'z z z', cls: 'zz' }); }
  if (ws && !ws.opened) list.push({ x: ws.x, y: ws.y, h: 2.6, html: 'Мастерская' + (R.opts.demo ? ' · диск!' : '') });
  if (R.phase === 'play' && (R.t < 8 || R.truck.inZone)) list.push({ x: R.truck.x, y: R.truck.y, h: 2.8, html: R.truck.inZone ? 'Стой — заводим!' : 'Пикап · стой рядом = уехать', cls: 'go' });
  UI.worldLabels(list);
}

// --- действия кнопок ---
function act(a, arg){
  Sfx.init(); if (a !== 'noop') Sfx.play('tap');
  log('input', 'tap', a + (arg !== undefined ? ':' + arg : ''));
  const R = G.R, M = G.M;
  switch (a){
    case 'settings': openOver('settings'); break;
    case 'closeSettings': closeOver(); break;
    case 'mute': G.settings.muted = !G.settings.muted; applySettings(); save(); renderOver(); break;
    case 'rm': G.settings.reducedMotion = !G.settings.reducedMotion; applySettings(); save(); renderOver(); break;
    case 'demo': fadeTo(() => startRaid('sawmill', CFG.DEMO_SEED, { demo: true })); break;
    case 'give': give({ wood: 10, metal: 10 }); UI.toast('+10 ' + icon2('wood') + ' +10 ' + icon2('metal')); renderOver(); break;
    case 'unlock': unlockAll(); UI.toast('Все комплекты открыты'); renderOver(); break;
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
    case 'go': fadeTo(() => startRaid(arg)); break;
    case 'closeMap': case 'closeBench': closeOver(); break;
    case 'kit': case 'kitMap': if (selectKit(M, arg)){ save(); log('event', 'kit', arg); renderOver(); } break;
    case 'noop': UI.toast('Пока закрыто — вывези уник, и комплект откроется'); break;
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
function state(){
  const R = G.R, M = G.M;
  return {
    screen: screen(), base: G.base, phase: R ? R.phase : null, map: R ? R.mapId : null,
    hp: R ? Math.round(R.hero.hp) : null, t: R ? +R.t.toFixed(2) : 0, zombies: R ? R.zombies.length : 0, level: R ? R.hero.level : null,
    bag: R ? R.bag.items.map(it => ({ id: it.id, n: it.n, cells: it.cells.slice() })) : [],
    store: Object.assign({}, M.store), built: Object.assign({}, M.built), paid: JSON.parse(JSON.stringify(M.paid)), kits: Object.assign({}, M.kits), kit: M.kit,
    rations: M.rations, ripe: ripeCount(M, Date.now()), stats: Object.assign({}, M.stats),
    result: G.result ? { outcome: G.result.outcome, gained: G.result.gained, lost: G.result.lost, uniq: G.result.uniq, unlockedKit: G.result.unlockedKit } : null,
    farm: G.F && G.base === 'farm' ? { x: +G.F.hero.x.toFixed(2), y: +G.F.hero.y.toFixed(2), flying: FX.flying() } : null,
    bot: G.botPolicy, god: G.god, speed: G.speed, muted: G.settings.muted,
  };
}
function give(r){ r = r || {}; for (const k in RES) G.M.store[k] = (G.M.store[k] || 0) + (+r[k] || 0); save(); log('event', 'cheatGive', JSON.stringify(r)); return Object.assign({}, G.M.store); }
function unlockAll(){ for (const k in KITS) G.M.kits[k] = true; G.M.unlockAll = true; save(); log('event', 'cheatUnlock', ''); }
function spawnHorde(n, type){
  const R = G.R; if (!R || typeof spawnZombie !== 'function') return 0;
  const map = MAPS[R.mapId], H = R.hero; type = ENEMIES[type] ? type : 'walker';
  for (let i = 0; i < (n || 10); i++){
    const a = i / n * Math.PI * 2, r = 8 + (i % 4) * 1.5;
    spawnZombie(R, type, Math.max(1, Math.min(map.w - 1, H.x + Math.cos(a) * r)), Math.max(1, Math.min(map.h - 1, H.y + Math.sin(a) * r)));
  }
  handleEvents(); return R.zombies.length;
}
function fps(){
  const a = G.frameMs.slice(); if (!a.length) return { avg: 0, p95: 0, n: 0 };
  const s = a.slice().sort((x, y) => x - y);
  return { avg: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2), p95: +s[Math.min(s.length - 1, Math.floor(s.length * 0.95))].toFixed(2), n: a.length };
}
function reset(){
  try { localStorage.removeItem(APP.SAVE_KEY); } catch (e) {}
  G.M = createMeta(Date.now()); metaTick(G.M, Date.now());
  G.R = null; G.result = null; G.unload = null; G.resetArm = false; G.botPolicy = null; G.god = false; G.speed = 1; G.held = null;
  enterFarm(); log('event', 'reset', ''); return state();
}
window.DO_VOROT = {
  state, goto, drive, cmd, give, unlockAll, spawnHorde, fps, reset, G,
  startRaid(mapId, seed, opts){ startRaid(mapId, seed, opts); return state(); },
  setInput(mx, my){ G.held = (mx === null || mx === undefined) ? null : { mx: +mx || 0, my: +my || 0 }; },
  bot(policy){ G.botPolicy = policy || null; log('event', 'bot', String(policy)); },
  god(on){ G.god = on !== false; },
  speed(x){ G.speed = Math.max(0, Number.isFinite(+x) ? +x : 1); },
  R: () => G.R, M: () => G.M,
  journal: () => G.journal.slice(),
};

// --- старт ---
function boot(){
  load(); UI.init();
  Render.init(document.getElementById('game'));
  applySettings();
  Sfx.setLog((k, n, i) => log(k, n, i));
  Input.attach(document.getElementById('game'), document.getElementById('joy'), { onFirst: () => Sfx.init(), onDown: () => log('input', 'touch', '') });
  log('event', 'boot', 'three r' + THREE.REVISION);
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
