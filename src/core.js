'use strict';
/* ЯДРО */
// ---------------------------------------------------------------------------
// «До ворот» — детерминированное ядро: рейд (фиксированный шаг CFG.DT), мир за воротами.
// Без DOM, THREE и Math.random: этот же блок исполняют игра (src/app.js), sim.mjs и тесты.
// Ядро — четыре файла одного блока (порядок загрузки): core.js (рейд, мир) → combat.js (бой) → meta.js (мета) → bots.js.
// Координаты: метры, x — вправо, y — «вглубь карты» (от ворот к глубокой цели). В сцене: X = x, Z = -y.
// Контракт — PLAN.md §Контракт ядра (формы R, MAPS, события, raidOutcome). Владелец файла — тред «Мир».
// v0.4 — пикап по вызову, трофеи на поясе, выбор у шкафа,
// тайники crate/cabinet, двери и ключ, короткие пути, давление от глубины, крикун, пухляк, мини-боссы и R.hazards.
// ---------------------------------------------------------------------------
const CFG = {
  DT: 1 / 60,                 // шаг симуляции рейда, с
  // Запас импульсов учитывается отдельно от клеток сумки.
  PULSE_FIRST: 8, PULSE_REPEAT: 4, PULSE_STORE: 16, PULSE_SUPPLY: 6,
  PULSE_RANGE: 8, PULSE_CD: 0.75, PULSE_DMG: 18,
  // герой
  HERO_HP: 100,               // здоровье героя (без улучшений базы; база — R.setup.hero.hpMax)
  HERO_SPEED: 3.6,            // скорость героя, м/с (0.3.2: было 3,2 — бег читался тяжёлым; бегун по-прежнему быстрее — его надо бить)
  HERO_R: 0.45,               // радиус героя, м
  HERO_MASS: 3,               // «вес» героя при расталкивании (ходок = 1): толпа тормозит, но не сносит
  PICK_R: 1.6,                // радиус подбора вещей и ресурсов, м
  MAGNET_R: 2.4,              // с какого расстояния опыт летит к герою, м
  MAGNET_SPEED: 11,           // скорость полёта опыта, м/с
  XP_TAKE_R: 0.55,            // опыт засчитывается, когда долетел на это расстояние, м
  // бита (числа v0.2; основное оружие v0.3 — у «Боя» в combat.js)
  BAT_RANGE: 1.9,             // дальность биты, м (от края тела зомби)
  BAT_ARC: 2.2,               // сектор удара, рад
  BAT_CD: 0.65,               // пауза между ударами, с
  BAT_DMG: 10,                // урон биты
  BAT_KNOCK: 0.3,             // отброс обычного удара, м
  BAT_HEAVY_EVERY: 4,         // каждый N-й удар сильный (стоп-кадр, вибрация)
  BAT_HEAVY_DMG: 1.6,         // множитель урона сильного удара
  BAT_HEAVY_KNOCK: 1.6,       // отброс сильного удара, м (сбивает замах, толкает соседа)
  BAT_MAX_HITS: 2,            // сколько зомби бита задевает за замах (ближние первыми); сильный удар — на одного больше
  HITSTOP: 0.045,             // стоп-кадр сильного попадания, с (оболочка: timeScale)
  HIT_VIB: 30,                // вибрация сильного попадания, мс
  HIT_SHAKE: 0.22,            // толчок камеры вдоль удара, м
  KNOCK_DECAY: 9,             // затухание скорости отброса, 1/с (путь = v0 / KNOCK_DECAY)
  SHOVE_V: 3,                 // от какой скорости отброса зомби толкает соседа, м/с
  SHOVE_SHARE: 0.6,           // доля толчка, переданная второму зомби
  SHOVE_DMG: 4,               // урон второму зомби от толчка
  // зомби и волны (график волн — таблица WAVES, глубина — DEPTH)
  Z_MAX: 90,                  // потолок живых зомби
  CAMP_AGGRO: 8,              // спящая группа просыпается, когда герой ближе, м
  Z_REACH: 0.3,               // зазор до тела героя, с которого зомби начинает замах, м
  Z_LUNGE: 0.5,               // укус достаёт, если после замаха герой отошёл не дальше, м
  HURT_SLOW: 0.3,             // укус замедляет героя на эту долю… (0.3.2: было 0,45 на 0,35 с — короче и мягче)
  HURT_SLOW_T: 0.25,          // …на столько секунд
  BOT_THINK: 0.15,            // бот меняет решение не чаще, с (реакция пальца)
  Z_SPEED_VAR: 0.2,           // разброс скорости зомби (±половина), доля
  SPAWN_SPREAD: 0.7,          // разброс пачки у точки входа, м (растёт с размером пачки)
  WARN_LEAD: 1.5,             // событие warn до входа обычной пачки, с (тень и звук)
  WARN_LEAD_BIG: 3.5,         // то же для первых бегунов, грузчика, орды и подмоги, с
  NAV_CELL: 1,                // клетка поля путей, м
  NAV_EVERY: 0.25,            // пересчёт поля путей к герою, с
  NAV_PAD: 0.5,               // запас от стены для проходимости клетки, м
  SPAWN_FAR: 40,              // вход дальше этого (по пути) почти не выбирается, м — пачки приходят из зоны героя и соседних
  // тайники, мастерская
  STASH_GRACE: 0.2,           // сколько хранить прогресс вне круга, с
  FIRST_WOOD: 4,              // досок в ближнем ящике лесопилки
  MILL_MIN_BOLTS: 6,          // минимум крепежа в шкафу цеха лесопилки
  STASH_TIME: 0.7,            // сколько стоять у сундука, с
  CABINET_TIME: 1.1,          // сколько стоять у шкафа (ключницы, поста), с
  STASH_R: 2.2,               // радиус обыска, м
  WORKSHOP_TIME: 3.0,         // сколько стоять у станка/мастерской, с (снять деталь — заметный риск)
  WORKSHOP_N: [8, 10],        // станок/мастерская: ресурса всегда (от и до)
  DROP_READY: 0.35,           // выпавшее можно подобрать через, с
  IGNORE_AWAY: 4,             // оставленное/выброшенное снова подбирается, когда герой отошёл дальше радиуса подбора на столько, м
  UNIQ_HOVER: 0.6,            // деталь зависает над источником, с
  FIND_HOVER: 0.45,           // находка на миг зависает над тайником, с
  FIND_STASH: 0.3,            // шанс вещи-находки в обычном тайнике
  FIND_WORKSHOP: 0.5,         // шанс вещи-находки у станка (кроме детали)
  LOADER_RES: 2,              // грузчик роняет столько местного ресурса (и находку всегда)
  NOISE_WAKE_R: 16,           // шум станка будит спящие группы в этом радиусе, м
  NOISE_HORDE: 2.0,           // и вызывает орду: размер обычной пачки × столько
  NOISE_LEAD: 2.5,            // предупреждение об орде шума, с
  NOISE_RUNNERS: 0.5,         // доля бегунов в орде шума
  // детали (эпические компоненты): шансы и гарантия
  PART_SRC: 0.15,             // шанс детали у её источника (станок лесопилки-1, мастерская депо-1, шкаф ремзоны)
  PART_NEED_MUL: 1.8,         // множитель шанса, если деталь в R.setup.need (нужна базе)
  PART_PITY: 4,               // после стольких пустых открытий источника (R.setup.pity[part]) деталь гарантирована
  BOSS_PART: 0.6,             // шанс детали с мини-босса
  BOSS_PACK_INTERVAL: 2,      // множитель интервала обычных подкреплений, пока идёт бой с боссом
  BOSS_REST: 25,              // после победы подкреплений нет до окончания одной подачи, с
  BOSS_RES: [10, 14],         // ресурса с мини-босса (по профилю его зоны)
  // пикап и площадки
  TRUCK_TIME: 2,              // погрузка внутри зоны, с
  TRUCK_CALL: 10,             // подача к воротам, с
  TRUCK_DEEP: 25,             // подача к боковому въезду, с
  PAD_CALL_T: 1.0,            // сколько стоять на пустой открытой площадке, чтобы вызвать пикап, с
  // двери и короткие пути
  DOOR_R: 1.4,                // дверь «слышит» героя ближе этого к её прямоугольнику, м
  DOOR_TIME: 1.5,             // сколько стоять у двери с ключом, с
  DOOR_NAG: 5,                // событие doorLocked не чаще, с
  SHORTCUT_T: 0.8,            // сколько стоять у начала короткого пути, с
  // опасные приёмы
  HAZ_LEAD_MIN: 0.9,          // предупреждение о приёме не короче, с (обойти шагом: 3,2 м/с × 0,9 с ≈ 2,9 м)
  // рюкзак и опыт
  STACK: 4,                   // ресурсов в клетке рюкзака (база: R.setup.hero.stack)
  BAG_COLS: 3, BAG_ROWS: 3,   // рюкзак (база: R.setup.hero.bagCols/bagRows)
  XP_BASE: 5, XP_GROW: 1.35,  // опыт до уровня: BASE * GROW^(level-1)
  // ферма
  CROP_MS: 120000,            // созревание пайка, мс настенного времени
  POCKET: 1,                  // пайков в кармане (спелое сверх этого ждёт на грядке)
  RATION_HEAL: 45,            // лечение пайком при низком здоровье
  RATION_AT: 0.3,             // доля здоровья, при которой паёк срабатывает сам
  DEMO_SEED: 20261211,        // сид демонстрации: деталь в первом станке/мастерской
};

function mulberry32(seed){
  let a = seed >>> 0;
  function random(){
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  random.state = () => a;
  return random;
}

// --- контент: декларативные таблицы ---
// acc — винительный падеж для «не хватает …».
const RES = {
  wood:  { name: 'Доски',     acc: 'досок' },
  metal: { name: 'Металл',    acc: 'металла' },
  cloth: { name: 'Ткань',     acc: 'ткани' },
  bolts: { name: 'Крепёж',    acc: 'крепежа' },
  elec:  { name: 'Электрика', acc: 'электрики' },
};

// mass — вес при расталкивании; knockMul — сколько отброса принимает; stagger — сколько стоит после удара, с; windup — замах до укуса, с.
// Крикун: keep — держит дистанцию, м; castT — замах крика (z.cast), с; castCd — пауза между криками, с; screamR — радиус крика, м;
//         haste/hasteT — ускорение идущих (доля) и сколько длится, с. Сильный удар во время замаха срывает крик.
// Пухляк: после смерти запал fuse с (hazard 'burst'), взрыв радиусом burstR бьёт героя на burstDmg и зомби на burstZ.
// Боссы: boss — мини-босс (спит до входа на арену MAPS[].boss.r); every — пауза между приёмами [от, до], с; moves — его приёмы.
const ENEMIES = {
  walker:   { name: 'Ходок',    hp: 20,  speed: 1.7,  r: 0.45, dmg: 8,  cd: 0.9, xp: 1, mass: 1,   knockMul: 1,    stagger: 0.2,  windup: 0.25 },
  runner:   { name: 'Бегун',    hp: 12,  speed: 4.3,  r: 0.40, dmg: 6,  cd: 0.8, xp: 2, mass: 0.8, knockMul: 1.2,  stagger: 0.25, windup: 0.22 },
  loader:   { name: 'Грузчик',  hp: 160, speed: 1.15, r: 0.85, dmg: 22, cd: 1.4, xp: 8, mass: 6,   knockMul: 0.2,  stagger: 0.12, windup: 0.5 },
  screamer: { name: 'Крикун',   hp: 26,  speed: 2.3,  r: 0.42, dmg: 5,  cd: 1.2, xp: 4, mass: 0.9, knockMul: 1.1,  stagger: 0.3,  windup: 0.3,
              keep: 6.5, castT: 1.3, castCd: 9, screamR: 11, haste: 0.35, hasteT: 4 },
  bloater:  { name: 'Пухляк',   hp: 36,  speed: 1.35, r: 0.62, dmg: 10, cd: 1.1, xp: 3, mass: 2.2, knockMul: 0.6,  stagger: 0.2,  windup: 0.35,
              fuse: 1.1, burstR: 2.6, burstDmg: 22, burstZ: 30 },
  foreman:  { name: 'Бригадир', boss: true, hp: 460, speed: 1.75, r: 1.0, dmg: 9, cd: 1.6, xp: 30, mass: 14, knockMul: 0.05, stagger: 0.05, windup: 0.45,
              every: [3.2, 4.4], moves: ['charge', 'log'], whistle: [0.66, 0.33] },
  driver:   { name: 'Вожатый',  boss: true, hp: 680, speed: 1.55, r: 1.0, dmg: 14, cd: 1.6, xp: 30, mass: 14, knockMul: 0.05, stagger: 0.05, windup: 0.5,
              every: [2.6, 3.6], moves: ['rails', 'punch'] },
};
// Приёмы боссов (через R.hazards): lead — предупреждение (≥ CFG.HAZ_LEAD_MIN), hit — сколько бьёт, dmg — урон герою.
// charge — рывок по полосе w×len к герою; log — бревно в круг r у героя; rails — разряд по рельсам (полосы шириной w вдоль рельсов арены);
// punch — «компостер» в круг r вокруг босса; whistle — свисток: подмога n пачкой с края арены (с предупреждением warn).
const BOSS_MOVES = {
  charge:  { lead: 1.0,  hit: 0.55, dmg: 26, w: 1.8, len: 10 },
  log:     { lead: 1.1,  hit: 0.2,  dmg: 24, r: 2.2, throwR: 9 },
  rails:   { lead: 1.25, hit: 0.5,  dmg: 22, w: 1.3, n: 3 },
  punch:   { lead: 0.95, hit: 0.18, dmg: 28, r: 2.7 },
  whistle: { n: 4, runners: 0.35 },
};

// Давление по времени рейда (с): точки [t, значение], между ними — линейно. Мягче v0.2: время растянуто ~в 1,7 раза,
// основная опасность — глубина (DEPTH). every — пауза между пачками; size — размер пачки; runner — доля бегунов (с runnersAt);
// hp — множитель здоровья. Грузчик: впервые в loaderAt, далее каждые loaderEvery. Орда: с hordeAt каждые hordeEvery, пачка × hordeMul.
const WAVES = {
  first: 2.0,
  every:  [[0, 4.5], [60, 3.8], [120, 3.3], [200, 2.9], [320, 2.5], [480, 2.0], [600, 1.5], [720, 1.1]],
  size:   [[0, 2],   [60, 2.6], [120, 3.2], [200, 3.8], [320, 4.6], [480, 5.6], [600, 7.5], [720, 10]],
  runner: [[40, 0.15], [150, 0.25], [300, 0.35], [600, 0.45]],
  hp:     [[0, 1],   [100, 1.12], [200, 1.3], [300, 1.55], [420, 1.85], [600, 2.6], [720, 3.4]],
  runnersAt: 40, loaderAt: 150, loaderEvery: 60, hordeAt: 240, hordeEvery: 45, hordeMul: 2.2,
  minDist: 14,                // не входить ближе к герою (по пути), м — за кадром (обзор ~9,5 м по ширине)
  wakeAt: 200,                // спящие группы зоны 1 просыпаются все разом (дальние зоны — только от героя, шума и крика)
};
// Глубина: опасность и ценность по зоне героя. size/hp/every — множители пачек; scream/bloat — доли крикунов и пухляков в пачке;
// loot — множитель добычи тайников зоны; hp применяется и к спящим группам зоны.
const DEPTH = [
  { size: 1.0,  hp: 1.0,  every: 1.0,  scream: 0,    bloat: 0,    loot: 1.0 },
  { size: 1.1,  hp: 1.2,  every: 1.0,  scream: 0.025, bloat: 0.05, loot: 1.6 },
  { size: 1.3,  hp: 1.45, every: 0.9,  scream: 0.06, bloat: 0.09, loot: 2.2 },
];
// Добыча тайника по виду: n — ресурса [от, до] до множителя глубины; time — обыск, с.
const STASH_KINDS = {
  crate:    { n: [3, 5], time: 'STASH_TIME' },
  cabinet:  { n: [4, 6], time: 'CABINET_TIME' },
  workshop: { n: [8, 10], time: 'WORKSHOP_TIME' },
  keybox:   { n: [0, 0], time: 'CABINET_TIME' },
  firepost: { n: [4, 5], time: 'CABINET_TIME' },
};
// Особые вещи мира — запасное описание, пока «Бой» не добавил их в ITEMS (combat.js). Форма та же.
const WORLD_ITEMS = {
  disc:         { name: 'Зубчатый диск',      cells: 2, shape: [[0, 0], [1, 0]], kind: 'part' },
  coil:         { name: 'Тяговая катушка',    cells: 1, shape: [[0, 0]], kind: 'part' },
  pneumo:       { name: 'Пневмоблок',         cells: 1, shape: [[0, 0]], kind: 'part' },
  axehead:      { name: 'Пожарный топор',     cells: 1, shape: [[0, 0]], kind: 'part' },
  key_firepost: { name: 'Ключ пожарного поста', cells: 1, shape: [[0, 0]], kind: 'key' },
  freqlog:      { name: 'Журнал частот',      cells: 1, shape: [[0, 0]], kind: 'intel' },
};
const PART_IDS = ['disc', 'coil', 'pneumo', 'axehead'];
function itemDef(id){
  const I = typeof ITEMS !== 'undefined' ? ITEMS[id] : null;
  return I || WORLD_ITEMS[id] || { name: id, cells: 1, shape: [[0, 0]], kind: 'misc' };
}
function isPart(id){ const I = itemDef(id); return I.kind === 'part' || !!I.part || PART_IDS.includes(id); }

// Реплики рации (событие radio). who — кто говорит: 'driver' шофёр пикапа · 'ranger' рация лесничества · 'marta' Марта.
const RADIO = {
  truckIdle:    { who: 'driver', text: 'Остановись у знака, когда будешь готов.' },
  truckCall:    { who: 'driver', text: 'Понял, еду к тебе. Держись.' },
  truckArrive:  { who: 'driver', text: 'Подъехал. Прыгай в кузов!' },
  zone_sawmill_1: { who: 'driver', text: 'Цех. Там тесно — смотри двери.' },
  zone_sawmill_2: { who: 'driver', text: 'Погрузочная линия. Говорят, там Бригадир.' },
  zone_depot_1:   { who: 'driver', text: 'Ремзона. Диспетчерская справа, у стены.' },
  zone_depot_2:   { who: 'driver', text: 'Подстанция. Рельсы под током — гляди под ноги.' },
  doorLocked_firepost: { who: 'ranger', text: 'Пост заперт. Ключ — в диспетчерской депо.' },
  doorOpen_firepost:   { who: 'ranger', text: 'Пост открыт. Топор и журнал в шкафу.' },
  keyFound:     { who: 'driver', text: 'Ключ от пожарного поста! Довези его до дома.' },
  partFound:    { who: 'driver', text: 'Редкая деталь! Не потеряй по дороге.' },
  bossWake_foreman: { who: 'driver', text: 'Бригадир! Отходи с полосы, когда он пригнётся.' },
  bossWake_driver:  { who: 'driver', text: 'Вожатый! Сходи с рельсов, когда загудит.' },
  bossDown:     { who: 'driver', text: 'Свалил его! Теперь заберу тебя и отсюда.' },
  padOpen:      { who: 'driver', text: 'Площадка свободна. У знака вызови пикап.' },
  scream:       { who: 'driver', text: 'Крикун! Бей его первым.' },
};

// Карта группы (контракт MAPS — PLAN.md). Прямоугольники — левый нижний угол {x,y,w,h}. zones — три зоны вглубь (y0..y1),
// gates — проём в заборе между зонами (стены забора — в walls). Старые поля v0.2 (hero, truck, res, uniq) выводятся ниже для оболочки.
function W_(x, y, w, h, kind){ return { x, y, w, h, kind }; }
function O_(x, y, r, kind){ return { x, y, r, kind }; }
function tram(x, y0, y1){ return W_(x, y0, 3.2, y1 - y0, 'tram'); }
function pad(id, x, y, zone, unlock){ return { id, x, y, w: 8.4, h: 5.6, bw: 5.2, bh: 2.4, zone, unlock }; }
const MAPS = {
  // Лесопилка 44×164. Зона 1 — двор у ручья (лес, брод слева, мостик справа, штабели вразброс), в конце — станок и пожарный пост.
  // Зона 2 — цех (две двери, станки, транспортёр) и двор справа; слева узкая тропа к лотку домой. Зона 3 — погрузочная линия.
  sawmill: {
    name: 'Лесопилка', w: 44, h: 164,
    zones: [
      { id: 'yard',  name: 'Двор у ручья',       y0: 0,   y1: 54,  res: { wood: 1 },                         mark: { x: 5, y: 48, kind: 'water_tower' } },
      { id: 'mill',  name: 'Цех',                y0: 54,  y1: 110, res: { wood: 0.6, bolts: 0.4 },           mark: { x: 24, y: 103, kind: 'chimney' } },
      { id: 'dock',  name: 'Погрузочная линия',  y0: 110, y1: 164, res: { bolts: 0.45, cloth: 0.4, elec: 0.15 }, mark: { x: 38, y: 150, kind: 'crane' } },
    ],
    walls: [
      // зона 1: штабели и бревна разной длины, вразброс
      W_(12, 14, 6, 2.2, 'logs'), W_(27, 11, 3, 5, 'stack'), W_(33, 18, 7, 2, 'logs'), W_(15, 30, 2.4, 6, 'stack'),
      W_(21, 35, 8, 2.4, 'logs'), W_(31, 40, 2.6, 4, 'stack'), W_(7, 42, 5, 3, 'stack'),
      // пожарный пост (дверь — doors.firepost)
      W_(35, 44, 0.6, 7, 'shed'), W_(42.4, 44, 0.6, 7, 'shed'), W_(35, 50.4, 8, 0.6, 'shed'), W_(35, 44, 2.5, 0.6, 'shed'), W_(40.5, 44, 2.5, 0.6, 'shed'),
      // забор 1→2, проём x 18–24
      W_(0, 53, 18, 1.4, 'fence'), W_(24, 53, 20, 1.4, 'fence'),
      // зона 2: цех x 6–30, y 62–96, двери на юге (x 15–19) и на севере (x 20–24)
      W_(6, 62, 0.8, 34, 'shed'), W_(29.2, 62, 0.8, 34, 'shed'), W_(6, 62, 9, 0.8, 'shed'), W_(19, 62, 11, 0.8, 'shed'),
      W_(6, 95.2, 14, 0.8, 'shed'), W_(24, 95.2, 6, 0.8, 'shed'),
      W_(9, 66, 4, 3, 'machine'), W_(20, 66, 3, 4, 'machine'), W_(11, 75, 3.5, 3, 'machine'), W_(22, 80, 4, 2.5, 'machine'),
      W_(9, 86, 3, 4, 'machine'), W_(17, 89, 4, 3, 'machine'),
      W_(14.5, 69, 1.2, 9, 'conveyor'), W_(16, 80, 1.2, 7, 'conveyor'),
      // двор цеха справа
      W_(33, 75, 6, 2, 'logs'), W_(39, 94, 2.4, 5, 'stack'), W_(32, 102, 7, 2.2, 'logs'),
      // забор 2→3, проём x 28–33
      W_(0, 109, 28, 1.4, 'fence'), W_(33, 109, 11, 1.4, 'fence'),
      // зона 3: рампа, платформы, бревна
      W_(3, 116, 3, 30, 'dock'), W_(11, 149, 9, 3, 'dock'), W_(31, 121, 9, 3, 'dock'),
      W_(9, 130, 2.4, 6, 'logs'), W_(24, 148, 6, 2, 'logs'), W_(39, 136, 2.6, 5, 'logs'),
    ],
    rounds: [
      O_(4, 8, 0.8, 'tree'), O_(7, 13, 0.7, 'tree'), O_(3, 19, 0.9, 'tree'), O_(39, 9, 0.8, 'tree'), O_(41, 15, 0.7, 'tree'), O_(36, 13, 0.6, 'tree'),
      O_(5, 31, 0.8, 'tree'), O_(9, 35, 0.7, 'tree'), O_(3, 38, 0.9, 'tree'), O_(40, 30, 0.8, 'tree'), O_(37, 37, 0.7, 'tree'), O_(42, 41, 0.6, 'tree'),
      O_(16, 21, 0.6, 'tree'), O_(28, 31, 0.7, 'tree'), O_(13, 49, 0.7, 'tree'), O_(12, 9, 0.4, 'stump'), O_(31, 17, 0.45, 'stump'), O_(24, 29, 0.4, 'stump'),
      O_(5, 48, 1.3, 'pole'),
      O_(42, 60, 0.7, 'tree'), O_(34, 84, 0.6, 'tree'), O_(42, 100, 0.8, 'tree'), O_(31.5, 65, 0.45, 'stump'), O_(2, 70, 0.6, 'tree'), O_(3, 84, 0.5, 'tree'),
      O_(24, 103, 1.1, 'pole'),
      O_(15, 127, 0.5, 'barrel'), O_(30, 142, 0.5, 'barrel'), O_(16, 143, 0.5, 'barrel'), O_(17, 144.1, 0.5, 'barrel'),
      O_(36, 148, 0.5, 'pole'), O_(40, 148, 0.5, 'pole'), O_(36, 152, 0.5, 'pole'), O_(40, 152, 0.5, 'pole'),
    ],
    // ручей поперёк двора: брод слева (мельче — меньше тормозит), мостик — разрыв x 29–33
    water: [ { x: 0, y: 24, w: 8, h: 3, slow: 0.5 }, { x: 8, y: 24, w: 5, h: 3, slow: 0.2 }, { x: 13, y: 24, w: 16, h: 3, slow: 0.5 }, { x: 33, y: 24, w: 11, h: 3, slow: 0.5 } ],
    bridges: [ { x: 29, y: 23.4, w: 4, h: 4.2 } ],
    gates: [ { id: 'g1', x: 18, y: 53, w: 6, h: 1.4, from: 0, to: 1 }, { id: 'g2', x: 28, y: 109, w: 5, h: 1.4, from: 1, to: 2 } ],
    doors: [ { id: 'firepost', x: 37.5, y: 44, w: 3, h: 0.6, key: 'firepost' } ],
    pads: [ pad('gate', 22, 5, 0, 'start'), pad('dock', 33, 159, 2, 'boss') ],
    drops: [ { pad: 0, hero: { x: 22, y: 11 } }, { pad: 1, hero: { x: 33, y: 153.5 } } ],
    stashes: [
      { id: 'yard_crate',   x: 9,  y: 18,  zone: 0, kind: 'crate' },
      { id: 'yard_cabinet', x: 36, y: 32,  zone: 0, kind: 'cabinet' },
      { id: 'yard_crate2',  x: 18, y: 40,  zone: 0, kind: 'crate' },
      { id: 'saw',          x: 28, y: 47,  zone: 0, kind: 'workshop', part: 'disc' },
      { id: 'firepost',     x: 39, y: 48.2, zone: 0, kind: 'firepost', door: 'firepost' },
      { id: 'mill_cabinet', x: 26, y: 71,  zone: 1, kind: 'cabinet' },
      { id: 'mill_crate',   x: 10, y: 92.5, zone: 1, kind: 'crate' },
      { id: 'mill_crate2',  x: 38, y: 68,  zone: 1, kind: 'crate' },
      { id: 'mill_crate3',  x: 36, y: 89,  zone: 1, kind: 'crate' },
      { id: 'dock_crate',   x: 8,  y: 155, zone: 2, kind: 'crate' },
      { id: 'dock_cabinet', x: 42, y: 129, zone: 2, kind: 'cabinet' },
      { id: 'dock_crate2',  x: 24, y: 158, zone: 2, kind: 'crate' },
    ],
    shortcuts: [ { id: 'chute', kind: 'chute', from: { x: 3, y: 103, r: 1.4 }, to: { x: 15, y: 9 }, time: 4.5 } ],
    boss: { type: 'foreman', x: 22, y: 135, r: 8 },
    spawns: [
      { x: 0, y: 12, zone: 0 }, { x: 44, y: 14, zone: 0 }, { x: 0, y: 33, zone: 0 }, { x: 44, y: 40, zone: 0 }, { x: 0, y: 47, zone: 0, after: 40 }, { x: 44, y: 52, zone: 0, after: 40 },
      { x: 0, y: 58, zone: 1 }, { x: 44, y: 58, zone: 1 }, { x: 44, y: 84, zone: 1 }, { x: 0, y: 90, zone: 1 }, { x: 44, y: 107, zone: 1 }, { x: 0, y: 107, zone: 1 },
      { x: 0, y: 112, zone: 2 }, { x: 44, y: 118, zone: 2 }, { x: 0, y: 148, zone: 2 }, { x: 44, y: 146, zone: 2 }, { x: 14, y: 164, zone: 2 }, { x: 44, y: 162, zone: 2 },
    ],
    camps: [
      { x: 14, y: 19, n: 2, zone: 0 }, { x: 31, y: 30, n: 3, zone: 0 }, { x: 9, y: 38.5, n: 2, zone: 0 }, { x: 24, y: 43, n: 3, zone: 0 },
      { x: 18, y: 72, n: 3, zone: 1 }, { x: 10, y: 82, n: 3, zone: 1 }, { x: 25, y: 88, n: 3, zone: 1 }, { x: 37, y: 64, n: 3, zone: 1 },
      { x: 37, y: 82, n: 3, zone: 1, mix: { screamer: 1 } }, { x: 12, y: 101, n: 3, zone: 1 },
      { x: 12, y: 122, n: 3, zone: 2 }, { x: 34, y: 130, n: 3, zone: 2, mix: { bloater: 1 } }, { x: 8.5, y: 145, n: 4, zone: 2, mix: { screamer: 1 } },
      { x: 36, y: 140, n: 3, zone: 2, mix: { bloater: 1 } },
    ],
    loose: [ { x: 21, y: 31, n: 4, zone: 0 }, { x: 26, y: 76, n: 4, zone: 1 }, { x: 41, y: 80, n: 5, zone: 1 }, { x: 13, y: 140, n: 5, zone: 2 }, { x: 31, y: 146, n: 5, zone: 2 } ],
    arena: { x: 22, y: 31 },        // точка боя для ботов 'hold' и 'kite' (стенд связок), зона 1
  },
  // Депо 46×164. Зона 1 — двор: вагоны на путях вразнобой, боковые двери — разрывы, один вагон загнан поперёк. В конце — мастерская.
  // Зона 2 — ремзона: наклонный состав лесенкой (щели 2 м между вагонами), смотровая яма, диспетчерская с ключницей; дрезина домой.
  // Зона 3 — подстанция и кольцо: рельсы под током (Вожатый бьёт по ним), будка.
  depot: {
    name: 'Трамвайное депо', w: 46, h: 164,
    zones: [
      { id: 'yard',    name: 'Двор депо',       y0: 0,   y1: 54,  res: { metal: 1 },                           mark: { x: 43, y: 49, kind: 'water_tower' } },
      { id: 'repair',  name: 'Ремзона',         y0: 54,  y1: 110, res: { metal: 0.5, cloth: 0.3, elec: 0.2 },  mark: { x: 24, y: 101, kind: 'mast' } },
      { id: 'station', name: 'Подстанция',      y0: 110, y1: 164, res: { elec: 0.6, metal: 0.4 },              mark: { x: 40, y: 141.5, kind: 'substation' } },
    ],
    walls: [
      // зона 1: вагоны на четырёх путях, отрезки разной длины, двери-разрывы 2,4 м
      tram(4, 14, 22), tram(4, 24.4, 33), tram(4, 40, 47),
      tram(12.5, 17, 27.5), tram(12.5, 29.9, 36), tram(12.5, 43, 50),
      tram(26, 15, 21), tram(26, 27, 38.5), tram(26, 40.9, 46),
      tram(36.5, 12, 24), tram(36.5, 26.4, 31), tram(36.5, 37, 49),
      W_(18.5, 31, 5, 3.2, 'tram'),
      // забор 1→2, проём x 20–26
      W_(0, 53, 20, 1.4, 'fence'), W_(26, 53, 20, 1.4, 'fence'),
      // зона 2: наклонный состав лесенкой
      W_(3, 60, 6, 3.2, 'tram'), W_(7.6, 65.2, 6, 3.2, 'tram'), W_(12.2, 70.4, 6, 3.2, 'tram'), W_(16.8, 75.6, 6, 3.2, 'tram'),
      W_(21.4, 80.8, 6, 3.2, 'tram'), W_(26, 86, 6, 3.2, 'tram'),
      W_(36, 62, 3, 13, 'pit'),
      // диспетчерская x 34–43, y 90–99, двери открыты: снизу x 37–40 и слева y 94–96.6
      W_(34, 90, 0.6, 4, 'booth'), W_(34, 96.6, 0.6, 2.4, 'booth'), W_(42.4, 90, 0.6, 9, 'booth'), W_(34, 98.4, 9, 0.6, 'booth'), W_(34, 90, 3, 0.6, 'booth'), W_(40, 90, 3, 0.6, 'booth'),
      // забор 2→3, проём x 12–17
      W_(0, 109, 12, 1.4, 'fence'), W_(17, 109, 29, 1.4, 'fence'),
      // зона 3: подстанция, будка
      W_(36, 138, 8, 7, 'substation'), W_(3, 124, 5, 4, 'booth'),
    ],
    rounds: [
      O_(20, 24, 0.5, 'barrel'), O_(21.1, 25, 0.5, 'barrel'), O_(32, 44, 0.5, 'barrel'), O_(9.5, 37, 0.5, 'barrel'), O_(43, 21, 0.5, 'barrel'),
      O_(43, 49, 1.2, 'pole'),
      O_(41, 79, 0.5, 'barrel'), O_(30, 95, 0.5, 'barrel'), O_(24, 101, 0.5, 'pole'),
      O_(38, 124, 0.9, 'barrel'), O_(41, 127, 0.9, 'barrel'), O_(8, 118, 0.3, 'pole'), O_(36, 118, 0.3, 'pole'), O_(8, 152, 0.3, 'pole'), O_(38, 152, 0.3, 'pole'),
    ],
    water: [],
    rails: [10, 14, 18, 22, 26, 30, 34].map(x => ({ x, y0: 116, y1: 155 })),   // рельсы арены Вожатого (для картинки и разряда)
    gates: [ { id: 'g1', x: 20, y: 53, w: 6, h: 1.4, from: 0, to: 1 }, { id: 'g2', x: 12, y: 109, w: 5, h: 1.4, from: 1, to: 2 } ],
    doors: [],
    pads: [ pad('gate', 23, 5, 0, 'start'), pad('ring', 31, 159, 2, 'boss') ],
    drops: [ { pad: 0, hero: { x: 23, y: 11 } }, { pad: 1, hero: { x: 31, y: 153.5 } } ],
    stashes: [
      { id: 'yard_crate',     x: 10, y: 25,  zone: 0, kind: 'crate' },
      { id: 'yard_cabinet',   x: 32, y: 19,  zone: 0, kind: 'cabinet' },
      { id: 'yard_crate2',    x: 43, y: 35,  zone: 0, kind: 'crate' },
      { id: 'shop',           x: 21, y: 47,  zone: 0, kind: 'workshop', part: 'coil' },
      { id: 'repair_crate',   x: 22, y: 64,  zone: 1, kind: 'crate' },
      { id: 'repair_crate2',  x: 41, y: 70,  zone: 1, kind: 'crate' },
      { id: 'repair_cabinet', x: 8,  y: 96,  zone: 1, kind: 'cabinet', part: 'pneumo' },
      { id: 'keybox',         x: 38.5, y: 96, zone: 1, kind: 'keybox', key: 'key_firepost' },
      { id: 'station_cabinet', x: 5, y: 146, zone: 2, kind: 'cabinet' },
      { id: 'station_crate',  x: 41, y: 116, zone: 2, kind: 'crate' },
      { id: 'station_crate2', x: 16, y: 159, zone: 2, kind: 'crate' },
    ],
    shortcuts: [ { id: 'handcar', kind: 'handcar', from: { x: 29, y: 105, r: 1.4 }, to: { x: 30, y: 9 }, time: 5 } ],
    boss: { type: 'driver', x: 22, y: 135, r: 8 },
    spawns: [
      { x: 0, y: 12, zone: 0 }, { x: 46, y: 14, zone: 0 }, { x: 0, y: 36, zone: 0 }, { x: 46, y: 30, zone: 0 }, { x: 0, y: 48, zone: 0, after: 40 }, { x: 46, y: 46, zone: 0, after: 40 },
      { x: 0, y: 57, zone: 1 }, { x: 46, y: 58, zone: 1 }, { x: 46, y: 80, zone: 1 }, { x: 0, y: 88, zone: 1 }, { x: 46, y: 106, zone: 1 }, { x: 0, y: 106, zone: 1 },
      { x: 0, y: 114, zone: 2 }, { x: 46, y: 118, zone: 2 }, { x: 0, y: 140, zone: 2 }, { x: 46, y: 150, zone: 2 }, { x: 10, y: 164, zone: 2 }, { x: 44, y: 164, zone: 2 },
    ],
    camps: [
      { x: 10, y: 32, n: 2, zone: 0 }, { x: 32, y: 28, n: 3, zone: 0 }, { x: 21, y: 38, n: 3, zone: 0 }, { x: 42, y: 45, n: 2, zone: 0 },
      { x: 28, y: 66, n: 3, zone: 1 }, { x: 12, y: 82, n: 3, zone: 1 }, { x: 40, y: 83, n: 3, zone: 1, mix: { screamer: 1 } }, { x: 20, y: 97, n: 3, zone: 1 },
      { x: 30, y: 101, n: 3, zone: 1, mix: { runner: 1 } },
      { x: 9, y: 99, n: 3, zone: 1, mix: { screamer: 1 } },
      { x: 16, y: 104, n: 2, zone: 1, mix: { bloater: 1 } },
      { x: 11, y: 121, n: 3, zone: 2 }, { x: 33, y: 129, n: 3, zone: 2, mix: { bloater: 1 } }, { x: 18, y: 157, n: 4, zone: 2, mix: { screamer: 1 } },
      { x: 42, y: 152, n: 3, zone: 2 },
    ],
    loose: [ { x: 31, y: 34, n: 4, zone: 0 }, { x: 31, y: 76, n: 4, zone: 1 }, { x: 10, y: 104, n: 4, zone: 1 }, { x: 13, y: 140, n: 5, zone: 2 }, { x: 30, y: 146, n: 5, zone: 2 } ],
    arena: { x: 20, y: 40 },
  },
  // Оба пути ведут к одному запасу и дрезине. Эстакаду от нижней дороги отделяет длинная яма.
  industry: {
    name:'Промзона', w:44, h:100,
    zones:[
      {id:'entry',name:'Проходная',y0:0,y1:28,res:{metal:1},mark:{x:4,y:23,kind:'water_tower'}},
      {id:'fork',name:'Эстакада и нижний путь',y0:28,y1:64,res:{metal:0.6,bolts:0.4},mark:{x:22,y:46,kind:'crane'}},
      {id:'return',name:'Погрузочный двор',y0:64,y1:100,res:{elec:0.6,cloth:0.4},mark:{x:38,y:88,kind:'mast'}}
    ],
    walls:[
      W_(3,12,6,5,'booth'), W_(35,11,4,8,'tram'),
      W_(0,27,6,1,'fence'), W_(38,27,6,1,'fence'),
      W_(18,27,8,32,'pit'), W_(4,31,2,23,'fence'), W_(14,31,1,7,'fence'), W_(14,49,1,7,'fence'),
      W_(7,46,6,3,'booth'), W_(31,46,7,3,'stack'), W_(28,31,3,7,'tram'), W_(38,53,4,5,'stack'),
      W_(0,63,18,1,'fence'), W_(26,63,18,1,'fence'),
      W_(5,70,6,7,'booth'), W_(34,71,5,3,'stack'), W_(31,85,3,8,'tram'), W_(7,88,7,4,'stack')
    ],
    rounds:[O_(16,20,0.5,'barrel'),O_(40,41,0.6,'pole'),O_(18,75,0.5,'barrel'),O_(27,86,0.6,'pole')],
    water:[], rails:[{x:22,y0:74,y1:96}],
    gates:[{id:'g1',x:6,y:27,w:32,h:1,from:0,to:1},{id:'g2',x:18,y:63,w:8,h:1,from:1,to:2}],
    doors:[], pads:[pad('gate',22,5,0,'start')], drops:[{pad:0,hero:{x:22,y:11}}],
    stashes:[
      {id:'entry_crate',x:13,y:19,zone:0,kind:'crate'}, {id:'entry_crate2',x:31,y:19,zone:0,kind:'crate'},
      {id:'garage',x:10,y:44,zone:1,kind:'cabinet'}, {id:'warehouse',x:34,y:44,zone:1,kind:'cabinet'},
      {id:'supply',x:22,y:72,zone:2,kind:'cabinet'}
    ],
    shortcuts:[{id:'industry_handcar',kind:'handcar',from:{x:22,y:84,r:1.4},to:{x:22,y:9},time:5}],
    boss:null,
    spawns:[
      {x:0,y:8,zone:0},{x:44,y:22,zone:0},{x:0,y:25,zone:0},
      {x:0,y:29,zone:1},{x:44,y:34,zone:1},{x:0,y:57,zone:1},{x:44,y:61,zone:1},
      {x:0,y:67,zone:2},{x:44,y:82,zone:2},{x:24,y:100,zone:2}
    ],
    camps:[
      {x:24,y:22,n:3,zone:0},
      {x:10,y:36,n:3,zone:1,mix:{screamer:1}}, {x:10,y:54,n:3,zone:1,mix:{screamer:1}},
      {x:34,y:34,n:8,zone:1,mix:{runner:7}}, {x:29,y:43,n:10,zone:1,mix:{runner:9}},
      {x:40,y:44,n:10,zone:1,mix:{runner:9}}, {x:34,y:53,n:8,zone:1,mix:{runner:7}},
      {x:25,y:76,n:3,zone:2,mix:{bloater:1}}, {x:18,y:86,n:3,zone:2,mix:{runner:1}}
    ],
    loose:[], arena:{x:22,y:18}
  },
};
// Поля v0.2 для оболочки до сведения: hero — высадка 0, truck — площадка 0, res — главный ресурс зоны 1, uniq — деталь станка зоны 1.
for (const id in MAPS){
  const m = MAPS[id], p0 = m.pads[0];
  m.hero = m.drops[0].hero; m.truck = { x: p0.x, y: p0.y, w: p0.w, h: p0.h, bw: p0.bw, bh: p0.bh };
  m.res = Object.keys(m.zones[0].res)[0]; const ws = m.stashes.find(s => s.kind === 'workshop'); m.uniq = ws ? ws.part : null;
  m.workshop = ws ? { x: ws.x, y: ws.y } : null;
}

// --- мелочи ---
function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
function lerpTable(tab, t){                        // кусочно-линейная таблица [[t, v], ...]
  if (t <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++) if (t < tab[i][0]){ const a = tab[i - 1], b = tab[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); }
  return tab[tab.length - 1][1];
}
function angWrap(a){ return Math.atan2(Math.sin(a), Math.cos(a)); }
function rndInt(R, lo, hi){ return lo + Math.floor(R.rnd() * (hi - lo + 1)); }
function zoneAt(map, y){ const Z = map.zones; for (let i = 0; i < Z.length; i++) if (y < Z[i].y1) return i; return Z.length - 1; }
function waterSlow(map, x, y){
  const Wt = map.water; if (!Wt || !Wt.length) return 0;
  for (const w of Wt) if (x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h) return w.slow;
  return 0;
}

// --- твёрдое: стены, закрытые двери, круглые препятствия, кузов пикапа ---
// mapSolids(map) — статичные прямоугольники карты (стены + все двери закрыты); для рейда — R.solids (двери по состоянию, кузов по пикапу).
function mapSolids(map){
  if (map._solids) return map._solids;
  let s = map.walls.slice();
  if (map.doors) s = s.concat(map.doors.map(d => ({ x: d.x, y: d.y, w: d.w, h: d.h, kind: 'door', door: d.id })));
  if (map.truck && !map.pads) s.push(truckBody(map));            // ферма оболочки (FARM) — кузов как раньше
  return (map._solids = s);
}
function truckBody(map){ const T = map.truck; return { x: T.x - T.bw / 2, y: T.y - T.bh / 2, w: T.bw, h: T.bh, kind: 'truck' }; }
function padBody(p){ return { x: p.x - p.bw / 2, y: p.y - p.bh / 2, w: p.bw, h: p.bh, kind: 'truck' }; }
function raidSolids(R){                            // пересобрать R.solids (дверь открылась, пикап встал или уехал)
  const map = MAPS[R.mapId], open = new Set(R.doors.filter(d => d.open).map(d => d.id));
  const s = map.walls.slice();
  for (const d of R.doors) if (!open.has(d.id)) s.push({ x: d.x, y: d.y, w: d.w, h: d.h, kind: 'door', door: d.id });
  if (R.truck && R.truck.state === 'parked') s.push(R.truck.body);
  R.solids = s; R.solidGrid = solidGrid(s, map.rounds || [], map.w, map.h);
}
// Сетка 4×4 м: какие прямоугольники и круги задевают клетку — столкновения не перебирают всю карту.
const SG = 4;
function solidGrid(rects, rounds, w, h){
  const cols = Math.ceil(w / SG) + 1, rows = Math.ceil(h / SG) + 1, cells = new Array(cols * rows);
  for (let i = 0; i < cells.length; i++) cells[i] = { r: [], o: [] };
  const put = (x0, y0, x1, y1, key, v) => {
    const i0 = clamp(Math.floor(x0 / SG), 0, cols - 1), i1 = clamp(Math.floor(x1 / SG), 0, cols - 1), j0 = clamp(Math.floor(y0 / SG), 0, rows - 1), j1 = clamp(Math.floor(y1 / SG), 0, rows - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) cells[j * cols + i][key].push(v);
  };
  for (const r of rects) put(r.x - 1.2, r.y - 1.2, r.x + r.w + 1.2, r.y + r.h + 1.2, 'r', r);
  for (const o of rounds) put(o.x - o.r - 1.2, o.y - o.r - 1.2, o.x + o.r + 1.2, o.y + o.r + 1.2, 'o', o);
  return { cols, rows, cells };
}
function gridCell(G, x, y){ return G.cells[clamp(Math.floor(y / SG), 0, G.rows - 1) * G.cols + clamp(Math.floor(x / SG), 0, G.cols - 1)]; }
// Вытолкнуть круг из препятствий и границ. obj — рейд R (по его R.solids) или карта (статичные стены; ферма оболочки).
function collideWalls(obj, p, r){
  const map = obj.mapId ? MAPS[obj.mapId] : obj;
  let rects, rounds;
  if (obj.solidGrid && r <= 1.2){ const c = gridCell(obj.solidGrid, p.x, p.y); rects = c.r; rounds = c.o; }
  else { rects = obj.solids || mapSolids(map); rounds = map.rounds || []; }
  for (const w of rects){
    if (p.x < w.x - r || p.x > w.x + w.w + r || p.y < w.y - r || p.y > w.y + w.h + r) continue;
    const nx = Math.max(w.x, Math.min(p.x, w.x + w.w)), ny = Math.max(w.y, Math.min(p.y, w.y + w.h));
    let dx = p.x - nx, dy = p.y - ny; const d = Math.hypot(dx, dy);
    if (d < r && d > 1e-6){ p.x = nx + dx / d * r; p.y = ny + dy / d * r; }
    else if (d <= 1e-6){                           // центр внутри стены — к ближней грани
      const l = p.x - w.x, rr = w.x + w.w - p.x, b = p.y - w.y, t = w.y + w.h - p.y, m = Math.min(l, rr, b, t);
      if (m === l) p.x = w.x - r; else if (m === rr) p.x = w.x + w.w + r; else if (m === b) p.y = w.y - r; else p.y = w.y + w.h + r;
    }
  }
  for (const o of rounds){
    const dx = p.x - o.x, dy = p.y - o.y, min = o.r + r, d2 = dx * dx + dy * dy;
    if (d2 >= min * min) continue;
    const d = Math.sqrt(d2);
    if (d > 1e-6){ p.x = o.x + dx / d * min; p.y = o.y + dy / d * min; } else p.x = o.x + min;
  }
  p.x = Math.max(r, Math.min(map.w - r, p.x)); p.y = Math.max(r, Math.min(map.h - r, p.y));
}
// Точка внутри препятствия. obj — рейд R или карта (старые вызовы «Боя»: inWall(MAPS[id], x, y)).
function inWall(obj, x, y){
  const map = obj.mapId ? MAPS[obj.mapId] : obj, rects = obj.solids || mapSolids(map);
  for (const w of rects) if (x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h) return true;
  for (const o of (map.rounds || [])) if ((x - o.x) * (x - o.x) + (y - o.y) * (y - o.y) < o.r * o.r) return true;
  return false;
}

// --- поле путей: сетка проходимости (кэш по карте и набору открытых дверей) и Дейкстра от цели ---
const NAV = {};
const NAV_INF = 0x3fffffff;
function navGrid(mapId, openDoors){
  const key = mapId + '|' + (openDoors || []).slice().sort().join(',');
  if (NAV[key]) return NAV[key];
  const map = MAPS[mapId], c = CFG.NAV_CELL, cols = Math.ceil(map.w / c), rows = Math.ceil(map.h / c), pad = CFG.NAV_PAD;
  const blocked = new Uint8Array(cols * rows), open = new Set(openDoors || []);
  const rects = mapSolids(map).filter(w => !(w.door && open.has(w.door)));
  for (const w of rects){
    const i0 = Math.max(0, Math.floor((w.x - pad) / c)), i1 = Math.min(cols - 1, Math.floor((w.x + w.w + pad) / c));
    const j0 = Math.max(0, Math.floor((w.y - pad) / c)), j1 = Math.min(rows - 1, Math.floor((w.y + w.h + pad) / c));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++){
      const x = (i + 0.5) * c, y = (j + 0.5) * c;
      if (x > w.x - pad && x < w.x + w.w + pad && y > w.y - pad && y < w.y + w.h + pad) blocked[j * cols + i] = 1;
    }
  }
  for (const o of (map.rounds || [])){
    const rr = o.r + pad * 0.6, i0 = Math.max(0, Math.floor((o.x - rr) / c)), i1 = Math.min(cols - 1, Math.floor((o.x + rr) / c));
    const j0 = Math.max(0, Math.floor((o.y - rr) / c)), j1 = Math.min(rows - 1, Math.floor((o.y + rr) / c));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++){ const x = (i + 0.5) * c - o.x, y = (j + 0.5) * c - o.y; if (x * x + y * y < rr * rr) blocked[j * cols + i] = 1; }
  }
  return (NAV[key] = { mapId, key, c, cols, rows, blocked, goals: new Map() });
}
function navCell(g, x, y){ return clamp(Math.floor(y / g.c), 0, g.rows - 1) * g.cols + clamp(Math.floor(x / g.c), 0, g.cols - 1); }
const NAV_BK = [];                                 // корзины Дейкстры по стоимости (рёбра 10 и 14 → 15 корзин по кругу)
for (let i = 0; i < 15; i++) NAV_BK.push([]);
function navField(g, tx, ty, dist){                // стоимость пути (10 = клетка прямо, 14 = по диагонали) от каждой клетки до цели
  const n = g.cols * g.rows, cols = g.cols, rows = g.rows, B = g.blocked; dist = dist || new Int32Array(n); dist.fill(NAV_INF);
  const s = navCell(g, tx, ty); dist[s] = 0;
  for (const b of NAV_BK) b.length = 0;
  NAV_BK[0].push(s); let left = 1;
  for (let d = 0; left > 0; d++){
    const bucket = NAV_BK[d % 15];
    while (bucket.length){
      const i = bucket.pop(); left--;
      if (dist[i] !== d) continue;
      const ci = i % cols, cj = (i - ci) / cols;
      for (let dj = -1; dj <= 1; dj++){
        const nj = cj + dj; if (nj < 0 || nj >= rows) continue;
        for (let di = -1; di <= 1; di++){
          if (!di && !dj) continue;
          const ni = ci + di; if (ni < 0 || ni >= cols) continue;
          const k = nj * cols + ni; if (B[k]) continue;
          if (di && dj && (B[cj * cols + ni] || B[nj * cols + ci])) continue;   // без срезания углов
          const nd = d + (di && dj ? 14 : 10);
          if (nd < dist[k]){ dist[k] = nd; NAV_BK[nd % 15].push(k); left++; }
        }
      }
    }
  }
  return dist;
}
function navGoalField(g, x, y){                    // поле к неподвижной цели (тайник, площадка) — считается один раз на сетку
  const k = navCell(g, x, y); let f = g.goals.get(k);
  if (!f){ f = navField(g, (k % g.cols + 0.5) * g.c, (Math.floor(k / g.cols) + 0.5) * g.c); g.goals.set(k, f); }
  return f;
}
// Направление от (x,y) к цели (tx,ty) по полю dist. Прямая видимость (путь ≈ прямой) — прямо к цели.
const NAV_OUT = { x: 0, y: 0 };
function navDir(g, dist, x, y, tx, ty){
  const ex = tx - x, ey = ty - y, e = Math.hypot(ex, ey);
  const ci = clamp(Math.floor(x / g.c), 0, g.cols - 1), cj = clamp(Math.floor(y / g.c), 0, g.rows - 1), dk = dist[cj * g.cols + ci];
  if (e < 1e-4){ NAV_OUT.x = 0; NAV_OUT.y = 0; return NAV_OUT; }
  if (dk <= 14 || (dk < NAV_INF && dk * 0.1 * g.c <= e * 1.06 + 0.7)){
    // прямо — только если шаг вперёд не упирается в препятствие (иначе угол штабеля держит, как магнит)
    const ux = ex / e, uy = ey / e, ax = x + ux * 0.9, ay = y + uy * 0.9;
    if (dk <= 14 || !g.blocked[navCell(g, ax, ay)]){ NAV_OUT.x = ux; NAV_OUT.y = uy; return NAV_OUT; }
  }
  let best = dk, bi = -1, bj = -1; const B = g.blocked, cols = g.cols, self = B[cj * cols + ci];
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++){
    if (!di && !dj) continue;
    const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= cols || nj >= g.rows) continue;
    const k = nj * cols + ni;
    if (!self && di && dj && (B[cj * cols + ni] || B[nj * cols + ci])) continue;
    if (dist[k] < best){ best = dist[k]; bi = ni; bj = nj; }
  }
  if (bi < 0){ NAV_OUT.x = ex / e; NAV_OUT.y = ey / e; return NAV_OUT; }
  const px = (bi + 0.5) * g.c - x, py = (bj + 0.5) * g.c - y, pl = Math.hypot(px, py) || 1;
  NAV_OUT.x = px / pl; NAV_OUT.y = py / pl; return NAV_OUT;
}
function navLen(g, dist, x, y){ const d = dist[navCell(g, x, y)]; return d >= NAV_INF ? Infinity : d * 0.1 * g.c; }   // длина пути, м

// --- стартовые условия рейда ---
// R.setup — от «Меты» (raidSetup в meta.js). Пока её нет или поля не хватает — защитные умолчания (setupFix).
function setupFix(S, M, mapId){
  S = S || {};
  const H = S.hero || {};
  S.weapon = S.weapon || 'bat';
  S.gear = S.gear || []; S.wmods = S.wmods || []; S.cons = S.cons || [];
  S.hero = { hpMax: H.hpMax || CFG.HERO_HP, dmgMul: H.dmgMul != null ? H.dmgMul : 1, bagRows: H.bagRows || CFG.BAG_ROWS, bagCols: H.bagCols || CFG.BAG_COLS, stack: H.stack || CFG.STACK };
  S.rations = S.rations != null ? S.rations : (M && M.rations) || 0;
  S.drop = S.drop || 0; S.drops = S.drops || 0;
  S.keys = S.keys || {}; S.doors = S.doors || {}; S.claimed = S.claimed || {};
  S.need = S.need || []; S.pity = S.pity || {};
  return S;
}
function setupDefault(M, mapId){                   // мета v0.2 (до сведения с «Метой»): комплект и рама из старых полей M
  if (typeof fixMeta === 'function') fixMeta(M);
  const kits = typeof KITS !== 'undefined' ? KITS : null, kit = kits && M.kits && M.kits[M.kit] ? M.kit : 'bat';
  return { gear: kits && kits[kit] ? kits[kit].items.slice() : [], rations: M.rations || 0,
           hero: { bagRows: CFG.BAG_ROWS + (M.built && M.built.rack ? 1 : 0) }, pity: Object.assign({}, M.pity || {}) };
}

// --- рейд ---
// R.phase: 'play' | 'levelup' (ждёт raidCommand upgrade) | 'bagfull' (ждёт raidCommand bag) | 'won' | 'dead'
// opts: { drop, demo, god, noSpawn, noBoss, items:[id], setup:{…} (поверх raidSetup — сим и тесты), build (боту) }
//   drop — индекс высадки (по умолчанию R.setup.drop); demo (или seed = CFG.DEMO_SEED) — деталь в первом станке; god — без урона;
//   noSpawn — без волн, спящих групп и россыпи; noBoss — без мини-босса.
function createRaid(M, mapId, seed, opts){
  if (!canTravel(M,mapId)) return null;
  const map = MAPS[mapId];
  opts = opts || {};
  let S = typeof raidSetup === 'function' ? raidSetup(M, mapId) : setupDefault(M, mapId);
  if (opts.setup) S = Object.assign({}, S, opts.setup);
  S = setupFix(S, M, mapId);
  const drops = map.drops, request = opts.drop ?? S.drop;
  const drop = Number.isInteger(request) && request >= 0 && request <= S.drops && drops[request] ? request : 0;
  S.drop = drop;
  S.priority = M.quest?.selected === 'doc' ? 'freqlog' : 'axehead';
  const d0 = drops[drop];
  const R = {
    hasPulse:!!S.hasPulse, ammo:S.ammo, ammoFound:0, ammoSpent:0, firing:false, pulseAt:0,
    mapId, seed, opts, setup: S, hasKey: false, trophy: null, targetId: null, rewards: [], rnd: mulberry32(seed), tick: 0, t: 0, phase: 'play', nextId: 1,
    hero: { x: d0.hero.x, y: d0.hero.y, vx: 0, vy: 0, face: Math.PI / 2, aim: Math.PI / 2, hp: S.hero.hpMax, hpMax: S.hero.hpMax,
            xp: 0, level: 1, xpNext: CFG.XP_BASE, swingAt: -9, swings: 0, hurtAt: -9, rations: S.rations, ride: null },
    zombies: [],      // { id, type, x, y, face, hp, hpMax, hitAt, atkAt, slow, kx, ky, windAt, spd, idle?, camp?, cast?, boss?, hasteUntil? }
    shots: [],        // снаряды «Боя»
    pickups: [],      // { id, kind:'xp'|'res'|'item', res|item, n, x, y, vx, vy, bornAt, readyAt, hoverUntil?, from?, ignore?, mag?, stash?, src? }
    stashes: map.stashes.map(s => ({ id: s.id, kind: s.kind, x: s.x, y: s.y, zone: s.zone, progress: 0, opened: false, gone: false, empty: false, part: s.part || null, door: s.door || null })),
    doors: (map.doors || []).map(d => ({ id: d.id, x: d.x, y: d.y, w: d.w, h: d.h, key: d.key, open: !!S.doors[d.id], progress: 0, nagAt: -99 })),
    gates: map.gates.map(g => ({ id: g.id, seen: false })),
    pads: map.pads.map((p, i) => ({ id: p.id, x: p.x, y: p.y, w: p.w, h: p.h, zone: p.zone, open: p.unlock === 'start' || S.drops >= i || i === drop, calling: 0 })),
    shortcuts: (map.shortcuts || []).map(s => ({ id: s.id, kind: s.kind, progress: 0, riding: false })),
    hazards: [],      // { id, kind, shape, tellAt, hitAt, endAt, dmg, src, hitsHero, hitsZombies, every?, dmgZ? }
    boss: null,
    zone: zoneAt(map, d0.hero.y), depthMax: zoneAt(map, d0.hero.y), drop,
    weapon: S.weapon, cons: S.cons.map(c => ({ id: c.id, n: c.n })),
    bag: { cols: S.hero.bagCols, rows: S.hero.bagRows, stack: S.hero.stack, items: [] },   // items: { uid, id, n, cells:[row*cols+col], rot, from:'kit'|'raid' }
    upgrades: [],     // взятые id (по порядку)
    choice: null,     // 'levelup': [3 строки UPGRADES]; 'bagfull': { pickup, kind, id, n, fits:false }
    spawnAt: WAVES.first, kills: 0, uniqFound: null,
    incoming: [],     // предупреждённые пачки: { id, kind, x, y, at, n } — тени/звук до входа
    mods: Object.assign({}, typeof MODS0 !== 'undefined' ? MODS0 : {}), upLv: {},
    demo: !!opts.demo || seed === CFG.DEMO_SEED,
    world: { boss: false, padOpened: null, doorsOpened: [], stashes: [], seen: [] },   // seen — запертые двери, которые герой видел (карта у ворот)
    partFrom: {},     // источник детали: id детали → id тайника | 'boss'
    stats: { dmgTaken: 0, swings: 0, batHits: 0, discHits: 0, shoves: 0, xp: 0, rationsUsed: 0, spawned: 0, maxZ: 0, killsBy: {}, bagFulls: 0, sparks: 0, finds: 0,
             zoneT: [0, 0, 0], hazardHits: 0, screams: 0, bursts: 0, rides: 0 },
    lamp: null, alarms: [], sparkQ: 0, sparkAt: 0,
    events: [],       // события тика; оболочка забирает и очищает (R.events.length = 0)
    result: null,     // сводка finishRaid (повторный вызов не начисляет второй раз)
  };
  R.pity = S.pity;                                  // совместимость v0.2
  const p0 = map.pads[map.drops[drop].pad];
  R.truck = { state: 'idle', pad: map.drops[drop].pad, x: p0.x, y: p0.y, w: p0.w, h: p0.h, body: padBody(p0),
              stand: { x: p0.x, y: p0.y + p0.bh / 2 + 0.9 }, backAt: 0, eta: 0, progress: 0, inZone: false, armed: false };
  R.dir = { packAt: WAVES.first, loaderAt: WAVES.loaderAt, hordeAt: WAVES.hordeAt, runnersSeen: false };
  R.nav = navGrid(mapId, R.doors.filter(d => d.open).map(d => d.id));
  R.navDist = new Int32Array(R.nav.cols * R.nav.rows); R.navAt = -9;
  raidSolids(R);
  R.gates.forEach((g, i) => { if (map.gates[i].to <= R.zone) g.seen = true; });
  if (typeof combatInit === 'function') combatInit(R);
  else for (const id of S.gear) bagPut(R, id, 1, 'kit');
  for (const id of (opts.items || [])) bagPut(R, id, 1, 'kit');   // дебаг/сим: стартовые вещи сверх оснастки (в находки не идут)
  if (!opts.noSpawn) for (const l of (map.loose || [])) R.pickups.push({ id: R.nextId++, kind: 'res', res: zoneMainRes(map, l.zone || 0), n: l.n, x: l.x, y: l.y, bornAt: 0, readyAt: 0, loose: true });
  if (!opts.noSpawn) map.camps.forEach((c, ci) => {
    const kinds = []; for (const k in (c.mix || {})) for (let i = 0; i < c.mix[k]; i++) kinds.push(k);
    while (kinds.length < c.n) kinds.unshift('walker');
    kinds.forEach((type, i) => {
      const a = i * 2.39996 + R.rnd(), rr = 0.9 * Math.sqrt(i + 0.5);
      const z = spawnZombie(R, type, c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr);
      z.idle = true; z.camp = ci; z.face = R.rnd() * 6.283;
    });
  });
  if (!opts.noBoss && map.boss){
    const z = spawnZombie(R, map.boss.type, map.boss.x, map.boss.y);
    z.idle = true; z.boss = true; z.camp = -1; z.face = -Math.PI / 2;
    R.boss = { zid: z.id, type: z.type, hp: z.hp, hpMax: z.hpMax, state: 'sleep', nextAt: 0, whistled: 0 };
  }
  // ключница: ключ уже дома или дверь открыта — пусто с начала; пожарный пост за дверью
  for (const s of R.stashes) if (s.kind === 'keybox' && (S.keys.firepost || S.doors.firepost)){ s.opened = true; s.empty = true; s.progress = 1; }
  R.events.length = 0;                             // стартовые группы — часть карты, не «вход»
  startProgress(M, R);
  radio(R, 'truckIdle');
  emit(R, 'zone', { zone: R.zone, name: map.zones[R.zone].name, depth: R.depthMax, first: true });
  return R;
}
function emit(R, type, data){ const e = data || {}; e.type = type; e.t = R.t; R.events.push(e); return e; }
function radio(R, id){ const L = RADIO[id]; if (!L) return null; return emit(R, 'radio', { id, who: L.who, text: L.text }); }
function zoneMainRes(map, zi){ const r = map.zones[zi].res; let best = null, bw = -1; for (const k in r) if (r[k] > bw){ bw = r[k]; best = k; } return best; }

// --- рюкзак ---
function bagUsed(R, skipUid){ const used = new Set(); for (const it of R.bag.items) if (it.uid !== skipUid) for (const c of it.cells) used.add(c); return used; }
function bagFree(R){ return bagUsed(R); }        // каркас: имя сохранено (возвращает занятые клетки)
function bagStack(R){ return R.bag.stack || CFG.STACK; }
function shapeCells(B, id, cell, rot){             // клетки фигуры с якорем cell и поворотом rot (0/1) или null
  const shape = RES[id] ? [[0, 0]] : itemDef(id).shape, cx = cell % B.cols, cy = (cell - cx) / B.cols, out = [];
  for (const [a, b] of shape){ const x = cx + (rot ? b : a), y = cy + (rot ? a : b); if (x < 0 || y < 0 || x >= B.cols || y >= B.rows) return null; out.push(y * B.cols + x); }
  return out;
}
function bagFindSpot(R, id, used){                 // первая подходящая позиция (сначала без поворота) → { cells, rot } | null
  const B = R.bag, total = B.cols * B.rows;
  for (const rot of (itemDef(id).shape.length > 1 ? [0, 1] : [0]))
    for (let c = 0; c < total; c++){ const cells = shapeCells(B, id, c, rot); if (cells && cells.every(k => !used.has(k))) return { cells, rot }; }
  return null;
}
// Сколько единиц id поместится (ресурс — штук, вещь — 0/1).
function bagRoom(R, id){
  if (id === 'key_firepost') return R.hasKey ? 0 : 1;
  const B = R.bag, used = bagUsed(R), free = B.cols * B.rows - used.size, st = bagStack(R);
  if (RES[id]){ let room = free * st; for (const it of B.items) if (it.id === id) room += st - it.n; return room; }
  if (!itemDef(id).shape.length) return 1;
  return bagFindSpot(R, id, used) ? 1 : 0;
}
// Положить сколько влезет. → сколько не поместилось (0 — всё).
function bagPut(R, id, n, from){
  if (id === 'key_firepost'){ R.hasKey = true; return 0; }
  const B = R.bag, st = bagStack(R); n = n || 1;
  if (RES[id]){
    for (const it of B.items){ if (it.id === id && it.n < st){ const k = Math.min(n, st - it.n); it.n += k; n -= k; if (!n) return 0; } }
    const used = bagUsed(R), total = B.cols * B.rows;
    for (let c = 0; c < total && n > 0; c++){ if (used.has(c)) continue; const k = Math.min(n, st); B.items.push({ uid: R.nextId++, id, n: k, cells: [c], rot: 0, from: 'raid' }); n -= k; }
    return n;
  }
  if (!itemDef(id).shape.length) return 0;
  for (; n > 0; n--){ const spot = bagFindSpot(R, id, bagUsed(R)); if (!spot) return n; B.items.push({ uid: R.nextId++, id, n: 1, cells: spot.cells, rot: spot.rot, from: from || 'raid' }); }
  return 0;
}
// Положить целиком или ничего. → true, если поместилось.
function bagAdd(R, id, n, from){ n = n || 1; if (bagRoom(R, id) < n) return false; bagPut(R, id, n, from); return true; }
function bagHas(R, id){ return id === "key_firepost" ? R.hasKey : R.bag.items.some(it => it.id === id); }
function bagCount(R, id){ if (id === 'key_firepost') return Number(R.hasKey); let n = 0; for (const it of R.bag.items) if (it.id === id) n += it.n; return n; }
function bagItem(R, uid){ return R.bag.items.find(it => it.uid === uid) || null; }
function bagNeighbors(R, uid){                     // вещи в соседних клетках (по стороне) — для пружины и подсветки
  const B = R.bag, it = bagItem(R, uid); if (!it) return [];
  const near = new Set();
  for (const c of it.cells){ const x = c % B.cols, y = (c - x) / B.cols; for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < B.cols && ny < B.rows) near.add(ny * B.cols + nx); } }
  return B.items.filter(o => o.uid !== uid && o.cells.some(c => near.has(c)));
}
// Переложить вещь: якорь в cell, поворот rot (по умолчанию прежний, затем другой). Одноклеточные соседи меняются местами.
function bagMoveItem(R, uid, cell, rot){
  if (!Number.isInteger(cell) || (rot != null && rot !== 0 && rot !== 1)) return false;
  const B = R.bag, it = bagItem(R, uid); if (!it) return false;
  const rots = rot != null ? [rot] : (it.cells.length > 1 ? [it.rot || 0, 1 - (it.rot || 0)] : [0]);
  for (const r of rots){
    const cells = shapeCells(B, it.id, cell, r); if (!cells) continue;
    const others = B.items.filter(o => o !== it && o.cells.some(c => cells.includes(c)));
    if (others.some(o => o.cells.length > 1)) continue;
    const freed = it.cells.filter(c => !cells.includes(c)), usedOther = bagUsed(R, it.uid);
    for (const o of others) usedOther.delete(o.cells[0]);
    const spare = freed.filter(c => !usedOther.has(c));
    if (spare.length < others.length) continue;
    others.forEach((o, i) => { o.cells = [spare[i]]; });
    it.cells = cells; it.rot = r; return true;
  }
  return false;
}
// Вынуть вещь из рюкзака на землю у героя (ждёт, пока герой отойдёт, чтобы не подобраться обратно).
function bagDrop(R, uid){
  const it = bagItem(R, uid); if (!it) return null;
  R.bag.items = R.bag.items.filter(o => o !== it);
  R.shots = R.shots.filter(s => s.uid !== uid);
  const H = R.hero, a = H.face + Math.PI, res = !!RES[it.id];
  const p = { id: R.nextId++, kind: res ? 'res' : 'item', n: it.n, x: H.x + Math.cos(a) * 0.7, y: H.y + Math.sin(a) * 0.7, vx: Math.cos(a) * 1.5, vy: Math.sin(a) * 1.5,
              bornAt: R.t, readyAt: R.t + CFG.DROP_READY, ignore: true, noPrompt:true, from: it.from, src: it.src };
  if (res) p.res = it.id; else p.item = it.id;
  R.pickups.push(p);
  emit(R, 'drop', { uid, id: it.id, n: it.n, pid: p.id, x: p.x, y: p.y });
  return p;
}

// --- зомби, урон ---
function spawnZombie(R, type, x, y){
  const map = MAPS[R.mapId], E = ENEMIES[type] || ENEMIES.walker; type = ENEMIES[type] ? type : 'walker';
  const hp = Math.round(E.boss ? E.hp : E.hp * lerpTable(WAVES.hp, R.t) * DEPTH[zoneAt(map, y)].hp);
  const z = { id: R.nextId++, type, x, y, face: 0, hp, hpMax: hp, hitAt: -9, stunAt: -9, atkAt: 0, slow: 0, kx: 0, ky: 0, windAt: 0,
              spd: E.speed * (E.boss ? 1 : 1 - CFG.Z_SPEED_VAR / 2 + CFG.Z_SPEED_VAR * R.rnd()), shoved: true, cast: null, castAt: 0, hasteUntil: 0 };
  if (type === 'screamer') z.castAt = 2 + R.rnd() * 2;
  collideWalls(R.solids ? R : map, z, E.r);
  R.zombies.push(z); R.stats.spawned++; emit(R, 'spawn', { id: z.id, kind: type, x: z.x, y: z.y }); return z;
}
// Урон и отброс. dx,dy — единичное направление отброса; knock — путь отброса, м.
function damageZombie(R, z, dmg, dx, dy, knock, heavy, src){
  if (z.hp <= 0) return false;
  if (z.dazedUntil > R.t && typeof ITEMS !== 'undefined' && ITEMS.alarm) dmg *= ITEMS.alarm.stats.dazeMul;   // стоит у будильника — режется чище
  const E = ENEMIES[z.type]; z.hp -= dmg; z.hitAt = R.t; if (src !== 'disc') z.stunAt = R.t; if (heavy || knock * E.knockMul >= 1) z.windAt = 0;
  if (heavy && z.cast && z.cast.kind === 'scream') cancelCast(R, z);   // сильный удар срывает крик
  const v = knock * E.knockMul * CFG.KNOCK_DECAY; z.kx = dx * v; z.ky = dy * v; z.shoved = false;
  if (z.idle) wakeOne(R, z);
  const kill = z.hp <= 0;
  if (z.boss && R.boss) R.boss.hp = Math.max(0, z.hp);
  const e = emit(R, 'hit', { id: z.id, kind: z.type, x: z.x, y: z.y, dx, dy, dmg, kill, heavy: !!heavy, src });
  if (heavy){ e.stop = CFG.HITSTOP; e.vib = CFG.HIT_VIB; e.shake = CFG.HIT_SHAKE; }
  if (kill){
    R.kills++; if (R.stats.killsBy) R.stats.killsBy[src] = (R.stats.killsBy[src] || 0) + 1;
    if (z.cast) cancelCast(R, z);
    // опыт от искры катушка сама не тянет — иначе разряды кормили бы сами себя
    R.pickups.push({ id: R.nextId++, kind: 'xp', n: E.xp, x: z.x, y: z.y, vx: dx * 1.2, vy: dy * 1.2, bornAt: R.t, readyAt: R.t + 0.25, noPull: src === 'spark' || undefined });
    if (z.type === 'loader') dropLoot(R, z.x, z.y, zoneMainRes(MAPS[R.mapId], zoneAt(MAPS[R.mapId], z.y)), CFG.LOADER_RES, pickFind(R));
    if (z.type === 'bloater') bloaterFuse(R, z);
    if (z.boss) bossDown(R, z);
    if (typeof combatOnKill === 'function') combatOnKill(R, z, src);
  }
  return kill;
}

// --- опасные приёмы с предупреждением (R.hazards; общий для мира и «Боя») ---
// h: { kind, shape, hitAt | lead, endAt | hit, dmg, src?, hitsHero (по умолчанию true), hitsZombies (false), dmgZ?, every?, knock? }
// До hitAt — предупреждение (оболочка рисует), с hitAt до endAt бьёт: героя один раз (every — повторно через every с), зомби — каждого раз.
function addHazard(R, h){
  h.id = R.nextId++;
  h.tellAt = h.tellAt != null ? h.tellAt : R.t;
  if (h.hitAt == null) h.hitAt = R.t + (h.lead != null ? h.lead : CFG.HAZ_LEAD_MIN);
  if (h.endAt == null) h.endAt = h.hitAt + (h.hit != null ? h.hit : 0.2);
  if (h.hitsHero == null) h.hitsHero = !h.friendly;              // friendly (огнесмесь героя) героя не бьёт
  if (h.hitsZombies == null) h.hitsZombies = false;
  h.heroAt = -99; h.hitZ = h.every ? new Map() : new Set();
  R.hazards.push(h);
  emit(R, 'hazard', { id: h.id, kind: h.kind, shape: h.shape, lead: h.hitAt - R.t, src: h.src });
  return h;
}
function inShape(sh, x, y, r){
  if (sh.type === 'circle'){ const dx = x - sh.x, dy = y - sh.y, m = sh.r + r; return dx * dx + dy * dy <= m * m; }
  if (sh.type === 'ring'){ const d = Math.hypot(x - sh.x, y - sh.y); return d >= sh.r0 - r && d <= sh.r1 + r; }
  if (sh.type === 'lane'){
    const px = x - sh.x, py = y - sh.y, t = px * sh.ax + py * sh.ay, q = Math.abs(px * sh.ay - py * sh.ax);
    const t0 = sh.from != null ? sh.from : 0, t1 = sh.to != null ? sh.to : sh.len;
    return t >= t0 - r && t <= t1 + r && q <= sh.w / 2 + r;
  }
  return false;
}
function hazardsTick(R){
  if (!R.hazards.length) return;
  const H = R.hero, t = R.t;
  for (const h of R.hazards){
    if (t < h.hitAt || t > h.endAt) continue;
    // Состояние приёма полностью в данных, чтобы продолжить после JSON.
    if (h.kind === 'burst' && h.hitsZombies && !h.fired){
      h.fired = true; R.stats.bursts++; emit(R,'burst',{id:h.src,x:h.shape.x,y:h.shape.y,r:h.shape.r});
    }
    if (h.kind === 'charge' && !h.debug){
      const k = clamp((t-h.hitAt)/(h.endAt-h.hitAt),0,1), d = h.shape.len*k;
      h.liveShape = { ...h.shape, from:Math.max(0,d-1.6), to:d+0.6 };
    }
    if (h.onTick) h.onTick(R, h);
    const sh = h.liveShape || h.shape;
    if (h.hitsHero && !H.ride && (h.heroAt < 0 || (h.every && t - h.heroAt >= h.every)) && inShape(sh, H.x, H.y, CFG.HERO_R)){
      h.heroAt = t; R.stats.hazardHits++;
      emit(R, 'hazardHit', { id: h.id, kind: h.kind, dmg: h.dmg });
      hurtHero(R, h.dmg, h);
    }
    if (h.hitsZombies){
      for (const z of R.zombies){
        if (z.hp <= 0 || z.id === h.src || z.boss && h.kind !== 'fire' && h.kind !== 'burst') continue;
        const last = h.every ? h.hitZ.get(z.id) : (h.hitZ.has(z.id) ? t : undefined);
        if (last != null && (!h.every || t - last < h.every)) continue;
        if (!inShape(sh, z.x, z.y, ENEMIES[z.type].r)) continue;
        if (h.every) h.hitZ.set(z.id, t); else h.hitZ.add(z.id);
        const cx = sh.x != null ? sh.x : z.x, dx = z.x - cx, dy = z.y - (sh.y != null ? sh.y : z.y), dl = Math.hypot(dx, dy) || 1;
        damageZombie(R, z, h.dmgZ != null ? h.dmgZ : h.dmg, dx / dl, dy / dl, h.knock || 0, false, h.kind);
      }
    }
  }
  R.hazards = R.hazards.filter(h => t <= h.endAt && !h.dead);
}

// --- крикун, пухляк ---
function cancelCast(R, z){
  if (z.cast?.kind === 'scream') emit(R, 'interrupt', { id:z.id, x:z.x, y:z.y, kind:'scream' });
  if (z.cast && z.cast.hz){ const h = R.hazards.find(q => q.id === z.cast.hz); if (h) h.dead = true; }
  z.cast = null; z.castAt = R.t + ENEMIES[z.type].castCd * 0.6;
}
function screamerTick(R, z, d, dx, dy){             // → true, если сам решил движение в этот тик
  const E = ENEMIES.screamer, H = R.hero, dt = CFG.DT;
  if (z.cast){
    z.face = Math.atan2(dy, dx);
    if (R.t >= z.cast.until){                      // крик: спящие в радиусе просыпаются, идущие ускоряются
      const r = E.screamR; z.cast = null; z.castAt = R.t + E.castCd; R.stats.screams++;
      for (const o of R.zombies){
        if (o === z || o.boss || Math.hypot(o.x - z.x, o.y - z.y) > r) continue;
        if (o.idle) wakeOne(R, o);
        o.hasteUntil = R.t + E.hasteT;
      }
      emit(R, 'scream', { id: z.id, x: z.x, y: z.y, r });
    }
    return true;
  }
  if (R.t >= z.castAt && d < E.screamR + 2){
    const h = addHazard(R, { kind: 'scream', shape: { type: 'circle', x: z.x, y: z.y, r: E.screamR }, lead: E.castT, hit: 0.05, dmg: 0, src: z.id, hitsHero: false });
    z.cast = { kind: 'scream', at: R.t, until: R.t + E.castT, hz: h.id };
    if (!R.screamSeen){ R.screamSeen = true; radio(R, 'scream'); }
    return true;
  }
  if (d < E.keep - 1.2 && d > 1e-3){               // держит дистанцию: отходит от героя
    const sp = z.spd * (1 - (z.slow || 0)) * waterMul(R, z);
    const ux = -dx / d, uy = -dy / d, nx = z.x + ux * sp * dt, ny = z.y + uy * sp * dt;
    if (!inWall(R, nx, ny)){ z.x = nx; z.y = ny; z.face = Math.atan2(dy, dx); return true; }
  }
  if (d < E.keep + 0.8){ z.face = Math.atan2(dy, dx); return true; }
  return false;
}
function bloaterFuse(R, z){
  const E = ENEMIES.bloater;
  z.cast = { kind: 'burst', at: R.t, until: R.t + E.fuse };
  addHazard(R, { kind: 'burst', shape: { type: 'circle', x: z.x, y: z.y, r: E.burstR }, lead: E.fuse, hit: 0.12, dmg: E.burstDmg, dmgZ: E.burstZ,
                 src: z.id, hitsHero: true, hitsZombies: true, knock: 1.2 });
}
function waterMul(R, z){ return 1 - waterSlow(MAPS[R.mapId], z.x, z.y); }

// --- мини-боссы ---
function bossTick(R){
  const B = R.boss; if (!B || B.state === 'dead') return;
  const z = R.zombies.find(q => q.id === B.zid); if (!z) return;
  const map = MAPS[R.mapId], A = map.boss, E = ENEMIES[z.type], H = R.hero, dt = CFG.DT;
  B.hp = z.hp;
  if (B.state === 'sleep'){
    if (z.idle && Math.hypot(H.x - A.x, H.y - A.y) > A.r && z.hitAt < 0) return;
    B.state = 'fight'; z.idle = false; B.nextAt = R.t + 1.6; R.stats.bossAt = R.t;
    // поле type занято именем события — тип босса в boss/kind
    emit(R, 'bossWake', { boss: z.type, kind: z.type }); radio(R, 'bossWake_' + z.type);
  }
  if (z.kx || z.ky){ const kf = Math.exp(-CFG.KNOCK_DECAY * dt); z.x += z.kx * dt; z.y += z.ky * dt; z.kx *= kf; z.ky *= kf; if (z.kx * z.kx + z.ky * z.ky < 0.01){ z.kx = 0; z.ky = 0; } }
  // свисток Бригадира: подмога на порогах здоровья
  if (E.whistle && B.whistled < E.whistle.length && z.hp < z.hpMax * E.whistle[B.whistled] && !z.cast){
    B.whistled++;
    const M = BOSS_MOVES.whistle, kinds = []; for (let i = 0; i < M.n; i++) kinds.push(R.rnd() < M.runners ? 'runner' : 'walker');
    const a = Math.atan2(H.y - A.y, H.x - A.x) + Math.PI + (R.rnd() - 0.5), px = clamp(A.x + Math.cos(a) * (A.r + 3), 1, map.w - 1), py = clamp(A.y + Math.sin(a) * (A.r + 3), 1, map.h - 1);
    schedulePackAt(R, 'whistle', kinds, CFG.WARN_LEAD_BIG, px, py);
    emit(R, 'bossAttack', { kind: 'whistle' });
  }
  const dx = H.x - z.x, dy = H.y - z.y, d = Math.hypot(dx, dy), reach = E.r + CFG.HERO_R + CFG.Z_REACH;
  // приём в работе: замах (стоит) или рывок (едет по полосе)
  if (z.cast){
    if (z.cast.kind === 'charge' && R.t >= z.cast.hitAt){
      const k = clamp((R.t - z.cast.hitAt) / (z.cast.endAt - z.cast.hitAt), 0, 1), sh = z.cast.lane;
      z.x = sh.x + sh.ax * sh.len * k; z.y = sh.y + sh.ay * sh.len * k;
    }
    if (R.t >= z.cast.endAt){ z.cast = null; B.nextAt = R.t + E.every[0] + R.rnd() * (E.every[1] - E.every[0]); }
    return;
  }
  // поводок: дальше края арены не уходит
  const fromA = Math.hypot(z.x - A.x, z.y - A.y), heroFar = Math.hypot(H.x - A.x, H.y - A.y) > A.r + 7;
  if (R.t >= B.nextAt && !heroFar && d < 13 && !z.windAt){ bossMove(R, z, B, E); return; }
  if (z.windAt){
    z.face = Math.atan2(dy, dx);
    if (R.t - z.windAt >= E.windup){ z.windAt = 0; z.atkAt = R.t + E.cd; if (d < reach + CFG.Z_LUNGE) hurtHero(R, E.dmg, z); }
    return;
  }
  if (d < reach && R.t >= z.atkAt && !heroFar){ z.windAt = R.t; emit(R, 'zAttack', { id: z.id, kind: z.type }); return; }
  if (d < E.r + CFG.HERO_R + 0.05) return;
  let tx = H.x, ty = H.y;
  if (heroFar){ tx = A.x; ty = A.y; if (fromA < 1) return; }
  const v = heroFar ? navDir(R.nav, navGoalField(R.nav, A.x, A.y), z.x, z.y, A.x, A.y) : navDir(R.nav, R.navDist, z.x, z.y, tx, ty);
  const sp = z.spd * (1 - (z.slow || 0) * 0.5);
  z.x += v.x * sp * dt; z.y += v.y * sp * dt; z.face = Math.atan2(v.y, v.x);
}
function bossMove(R, z, B, E){
  const H = R.hero, map = MAPS[R.mapId], A = map.boss, dx = H.x - z.x, dy = H.y - z.y, d = Math.hypot(dx, dy) || 1;
  let kind = E.moves[B.moveI = ((B.moveI == null ? Math.floor(R.rnd() * 2) : B.moveI + 1 + (R.rnd() < 0.3 ? 1 : 0)) % E.moves.length)];
  if (kind === 'charge' && d < 3) kind = 'log';
  if (kind === 'punch' && d > 6) kind = 'rails';
  const M = BOSS_MOVES[kind], src = z.id;
  let h;
  if (kind === 'charge'){
    const ax = dx / d, ay = dy / d, len = Math.min(M.len, d + 3);
    const lane = { type: 'lane', x: z.x, y: z.y, ax, ay, w: M.w, len };
    h = addHazard(R, { kind, shape: lane, lead: M.lead, hit: M.hit, dmg: M.dmg, src });
    z.cast = { kind, at: R.t, hitAt: h.hitAt, endAt: h.endAt, lane, hz: h.id };
  } else if (kind === 'log'){
    const tx = clamp(H.x, 1, map.w - 1), ty = clamp(H.y, 1, map.h - 1);
    h = addHazard(R, { kind, shape: { type: 'circle', x: tx, y: ty, r: M.r }, lead: M.lead, hit: M.hit, dmg: M.dmg, src, hitsZombies: true, dmgZ: 40 });
    z.cast = { kind, at: R.t, hitAt: h.hitAt, endAt: h.hitAt + 0.25, hz: h.id };
  } else if (kind === 'rails'){
    const rails = (map.rails || []).map(r => r.x).sort((a, b) => Math.abs(a - H.x) - Math.abs(b - H.x)).slice(0, M.n);
    if (!rails.length) rails.push(H.x);
    let first = null;
    for (const rx of rails){
      const hz = addHazard(R, { kind, shape: { type: 'lane', x: rx, y: A.y - A.r - 12, ax: 0, ay: 1, w: M.w, len: 2 * A.r + 24 }, lead: M.lead, hit: M.hit, dmg: M.dmg, src, hitsZombies: true, dmgZ: 30 });
      first = first || hz;
    }
    h = first; z.cast = { kind, at: R.t, hitAt: h.hitAt, endAt: h.endAt, hz: h.id };
  } else {
    h = addHazard(R, { kind, shape: { type: 'circle', x: z.x, y: z.y, r: M.r }, lead: M.lead, hit: M.hit, dmg: M.dmg, src });
    z.cast = { kind, at: R.t, hitAt: h.hitAt, endAt: h.endAt, hz: h.id };
  }
  z.face = Math.atan2(dy, dx);
  emit(R, 'bossAttack', { kind, id: h.id });
}
function bossDown(R, z){
  const B = R.boss, map = MAPS[R.mapId]; if (!B || B.state === 'dead') return;
  B.state = 'dead'; B.hp = 0; R.world.boss = true;
  R.dir.packAt=Math.max(R.dir.packAt,R.t+CFG.BOSS_REST);
  for (const h of R.hazards) if (h.src === z.id) h.dead = true;
  const zi = zoneAt(map, z.y), n = rndInt(R, CFG.BOSS_RES[0], CFG.BOSS_RES[1]);
  let part = null;
  const trophy = z.type === 'foreman' ? 'cable' : 'suspension';
  if (!R.setup.trophies[trophy]) R.trophy = trophy;
  if (R.rnd() < CFG.BOSS_PART){ part = bossPart(R, z.type); }
  spill(R, null, z.x, z.y, lootSplit(R, zi, n), part ? [part] : [], 'boss');
  let padI = null;
  map.pads.forEach((p, i) => { if (p.unlock === 'boss'){ const P = R.pads[i]; if (!P.open){ P.open = true; padI = i; R.world.padOpened = i; } } });
  emit(R, 'bossDown', { boss: z.type, kind: z.type, part, trophy: R.trophy, pad: padI });
  radio(R, 'bossDown');
  if (padI != null){ emit(R, 'padOpen', { pad: padI }); radio(R, 'padOpen'); }
}
// Какая деталь с босса: из его таблицы — сначала нужные базе (R.setup.need), иначе любая из таблицы.
const BOSS_PARTS = { foreman: ['disc'], driver: ['coil', 'pneumo'] };
function bossPart(R, type){
  const list = BOSS_PARTS[type] || [], need = list.filter(p => R.setup.need.includes(p));
  const pool = need.length ? need : list; if (!pool.length) return null;
  return pool[Math.floor(R.rnd() * pool.length)];
}

// --- волны ---
function pickSpawn(R){
  const map = MAPS[R.mapId], W = WAVES, g = R.nav, cand = [];
  let sum = 0;
  for (const s of map.spawns){
    if ((s.after || 0) > R.t) continue;
    if (s.zone != null && Math.abs(s.zone - R.zone) > 1) continue;
    const d = R.navDist[navCell(g, s.x, s.y)] * 0.1 * g.c;
    const w = d < W.minDist ? 0.04 : d > CFG.SPAWN_FAR ? 0.06 : 1; cand.push([s, w]); sum += w;
  }
  if (!cand.length) return map.spawns[0];
  let r = R.rnd() * sum;
  for (const [s, w] of cand){ r -= w; if (r <= 0) return s; }
  return cand[cand.length - 1][0];
}
function schedulePack(R, kind, kinds, lead, at){ const s = pickSpawn(R); return schedulePackAt(R, kind, kinds, lead, s.x, s.y, at); }
function schedulePackAt(R, kind, kinds, lead, x, y, at){
  const H = R.hero;
  const P = { id: R.nextId++, kind, kinds, x, y, at: at != null ? at : R.t + lead, n: kinds.length };
  R.incoming.push(P);
  const zk = ['loader', 'bloater', 'screamer', 'runner'].find(k => kinds.includes(k)) || 'walker';
  emit(R, 'warn', { kind, zkind: zk, n: P.n, x, y, dir: Math.atan2(y - H.y, x - H.x), lead: P.at - R.t, at: P.at, pid: P.id });
  return P;
}
function spawnPack(R, P){
  const map = MAPS[R.mapId];
  for (let i = 0; i < P.kinds.length; i++){
    if (R.zombies.length >= CFG.Z_MAX) break;
    const a = i * 2.39996 + R.rnd() * 0.5, rr = CFG.SPAWN_SPREAD * Math.sqrt(i + R.rnd());
    let x = clamp(P.x + Math.cos(a) * rr, 0.5, map.w - 0.5), y = clamp(P.y + Math.sin(a) * rr, 0.5, map.h - 0.5);
    if (inWall(R, x, y)){ x = P.x; y = P.y; }
    spawnZombie(R, P.kinds[i], x, y);
  }
}
function packKinds(R, n, share){
  const D = DEPTH[R.zone], kinds = [];
  for (let i = 0; i < n; i++){
    const r = R.rnd();
    kinds.push(r < D.scream ? 'screamer' : r < D.scream + D.bloat ? 'bloater' : R.rnd() < share ? 'runner' : 'walker');
  }
  return kinds;
}
function directorTick(R){
  if (R.opts.noSpawn) return;
  const W = WAVES, D = R.dir, t = R.t, Dp = DEPTH[R.zone];
  if (t >= D.packAt){
    const n = Math.max(1, Math.round(lerpTable(W.size, t) * Dp.size * (0.8 + 0.4 * R.rnd())));
    const share = t >= W.runnersAt ? lerpTable(W.runner, t) : 0, kinds = packKinds(R, n, share);
    const firstRun = !D.runnersSeen && kinds.includes('runner'); if (firstRun) D.runnersSeen = true;
    schedulePack(R, firstRun ? 'runner' : 'pack', kinds, firstRun ? CFG.WARN_LEAD_BIG : CFG.WARN_LEAD);
    const interval=Dp.every*(R.boss?.state==='fight' ? CFG.BOSS_PACK_INTERVAL : 1);
    D.packAt = t + lerpTable(W.every, t) * interval * (0.85 + 0.3 * R.rnd()); R.spawnAt = D.packAt;
  }
  if (t >= D.loaderAt - CFG.WARN_LEAD_BIG){
    const kinds = ['loader']; if (R.zone >= 2) kinds.push('walker', 'walker');
    schedulePack(R, 'loader', kinds, 0, D.loaderAt); D.loaderAt += W.loaderEvery * (R.zone >= 1 ? 0.8 : 1);
  }
  if (t >= D.hordeAt - CFG.WARN_LEAD_BIG){
    const n = Math.round(lerpTable(W.size, t) * Dp.size * W.hordeMul), kinds = packKinds(R, n, lerpTable(W.runner, t));
    schedulePack(R, 'horde', kinds, 0, D.hordeAt); D.hordeAt += W.hordeEvery;
  }
  if (R.incoming.length){
    for (const P of R.incoming) if (P.at <= t){ spawnPack(R, P); P.done = true; }
    R.incoming = R.incoming.filter(P => !P.done);
  }
}
// Дебаг: пачка сразу (у точки x,y или у выбранного входа). Для хука spawn.
function debugSpawn(R, type, n, x, y){
  const kinds = []; for (let i = 0; i < (n || 1); i++) kinds.push(type || 'walker');
  if (x == null){ const s = pickSpawn(R); x = s.x; y = s.y; }
  spawnPack(R, { kinds, x, y });
}
// Дебаг: показать приём у героя (хук hazard(kind), кадры).
function debugHazard(R, kind){
  const H = R.hero, M = BOSS_MOVES[kind] || {};
  const shape = kind === 'charge' || kind === 'rails' ? { type: 'lane', x: H.x - 5, y: H.y, ax: 1, ay: 0, w: M.w || 1.6, len: 10 }
              : { type: 'circle', x: H.x, y: H.y, r: M.r || (kind === 'scream' ? ENEMIES.screamer.screamR : kind === 'burst' ? ENEMIES.bloater.burstR : 2.4) };
  return addHazard(R, { kind, shape, lead: M.lead || 1.2, hit: M.hit || 0.2, dmg: 0, hitsHero: false, debug: true });
}

// --- зомби: шаг, расталкивание ---
function zombiesTick(R){
  const dt = CFG.DT, H = R.hero, g = R.nav, dist = R.navDist, kf = Math.exp(-CFG.KNOCK_DECAY * dt), map = MAPS[R.mapId];
  R.alarms = R.shots.filter(s => s.type === 'alarm' && s.phase === 'ring');
  if (R.campsAwake !== true && R.t >= WAVES.wakeAt){ R.campsAwake = true; for (const z of R.zombies) if (z.idle && !z.boss && zoneAt(map, z.y) === 0) wakeOne(R, z); }
  const alarmStats = R.alarms.length && typeof ITEMS !== 'undefined' && ITEMS.alarm ? ITEMS.alarm.stats : null;
  for (const z of R.zombies){
    if (z.boss) continue;                           // bossTick
    const E = ENEMIES[z.type];
    if (z.idle){
      const ax = H.x - z.x, ay = H.y - z.y;
      if (z.hitAt > 0 || ax * ax + ay * ay < CFG.CAMP_AGGRO * CFG.CAMP_AGGRO) wakeCamp(R, z.camp);
      else continue;
    }
    if (z.kx || z.ky){ z.x += z.kx * dt; z.y += z.ky * dt; z.kx *= kf; z.ky *= kf; if (z.kx * z.kx + z.ky * z.ky < 0.01){ z.kx = 0; z.ky = 0; } }
    const dx = H.x - z.x, dy = H.y - z.y, d = Math.hypot(dx, dy), reach = E.r + CFG.HERO_R + CFG.Z_REACH;
    const stag = R.t - z.stunAt < E.stagger;
    if (z.windAt){                                  // замах: стоит, через windup кусает, если герой рядом
      z.face = Math.atan2(dy, dx);
      if (R.t - z.windAt >= E.windup){
        z.windAt = 0; z.atkAt = R.t + E.cd;
        if (d < reach + CFG.Z_LUNGE) hurtHero(R, E.dmg, z);
      }
      continue;
    }
    if (stag) continue;
    if (alarmStats && d > reach + 1){               // будильник: идут к звону, у самого будильника стоят
      let al = null, ad = 1e9; for (const s of R.alarms){ const q = Math.hypot(s.x - z.x, s.y - z.y); if (q < s.r && q < ad){ ad = q; al = s; } }
      if (al){
        if (ad < alarmStats.daze){ z.dazedUntil = R.t + 0.25; continue; }
        const sp = z.spd * (1 - (z.slow || 0)); z.x += (al.x - z.x) / ad * sp * dt; z.y += (al.y - z.y) / ad * sp * dt; z.face = Math.atan2(al.y - z.y, al.x - z.x); continue;
      }
    }
    if (z.type === 'screamer' && screamerTick(R, z, d, dx, dy)) continue;
    if (d < reach && R.t >= z.atkAt){ z.windAt = R.t; emit(R, 'zAttack', { id: z.id, kind: z.type }); continue; }
    if (d < E.r + CFG.HERO_R + 0.05) continue;      // вплотную — ждёт кулдауна
    const v = navDir(g, dist, z.x, z.y, H.x, H.y);
    let sp = z.spd * (1 - (z.slow || 0)) * (z.hasteUntil > R.t ? 1 + ENEMIES.screamer.haste : 1);
    if (map.water.length) sp *= 1 - waterSlow(map, z.x, z.y);
    z.x += v.x * sp * dt; z.y += v.y * sp * dt; z.face = Math.atan2(v.y, v.x);
  }
}
function wakeOne(R, z){ if (!z.idle) return; z.idle = false; emit(R, 'wake', { id: z.id, camp: z.camp }); }
function wakeZombie(R, z){ wakeOne(R, z); }
function wakeCamp(R, ci){ for (const o of R.zombies) if (o.idle && o.camp === ci && ci != null && ci >= 0) wakeOne(R, o); }
// Урон герою. src — зомби, опасный приём (hazard) или строка. До вычитания: × R.setup.hero.dmgMul, затем combatOnHurt «Боя»
// (вернул число — это новый урон).
function hurtHero(R, dmg, src){
  const H = R.hero; if (R.opts.god || H.ride) return;
  const raw = dmg;
  dmg *= R.setup && R.setup.hero ? R.setup.hero.dmgMul : 1;
  if (dmg < raw) emit(R, 'armor', { saved: raw-dmg, survived: raw >= H.hp && dmg < H.hp, x:H.x, y:H.y });
  if (typeof combatOnHurt === 'function'){ const r = combatOnHurt(R, dmg, src); if (typeof r === 'number') dmg = r; }
  if (!(dmg > 0)) return;
  H.hp -= dmg; H.hurtAt = R.t; R.stats.dmgTaken += dmg;
  const s = src && typeof src === 'object' ? src : {}, sx = s.shape ? s.shape.x : s.x, sy = s.shape ? s.shape.y : s.y;
  emit(R, 'heroHurt', { dmg, by: s.type || s.kind || src, id: s.id, hp: H.hp, dx: sx != null ? H.x - sx : 0, dy: sy != null ? H.y - sy : 0 });
}
const SEP_GRID = new Map();
function separate(R){                              // расталкивание тел (и герой), передача толчка соседу
  const Z = R.zombies, n = Z.length, H = R.hero, cs = 1.8, G = SEP_GRID;
  G.clear();
  for (let i = 0; i < n; i++){ const z = Z[i]; if (z.idle && !z.boss) continue; const k = Math.floor(z.x / cs) + Math.floor(z.y / cs) * 64; let a = G.get(k); if (!a){ a = []; G.set(k, a); } a.push(i); }
  for (let i = 0; i < n; i++){
    const a = Z[i]; if (a.idle && !a.boss) continue;
    const cx = Math.floor(a.x / cs), cy = Math.floor(a.y / cs);
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++){
      const list = G.get(cx + ox + (cy + oy) * 64); if (!list) continue;
      for (const j of list) if (j > i) pushPair(R, a, Z[j]);
    }
  }
  if (H.ride) return;
  const cx = Math.floor(H.x / cs), cy = Math.floor(H.y / cs);
  for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++){
    const list = G.get(cx + ox + (cy + oy) * 64); if (!list) continue;
    for (const j of list) pushPair(R, H, Z[j]);
  }
}
function pushPair(R, a, b){
  const ra = a.type ? ENEMIES[a.type].r : CFG.HERO_R, rb = ENEMIES[b.type].r, min = ra + rb;
  let dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
  if (d2 >= min * min) return;
  let d = Math.sqrt(d2);
  if (d < 1e-5){ const ang = ((a.id || 0) * 7 + b.id * 13) % 628 / 100; dx = Math.cos(ang); dy = Math.sin(ang); d = 1; }
  else { dx /= d; dy /= d; }
  const ma = a.type ? ENEMIES[a.type].mass : CFG.HERO_MASS, mb = ENEMIES[b.type].mass, ov = min - Math.min(d, min), sa = ov * mb / (ma + mb), sb = ov * ma / (ma + mb);
  a.x -= dx * sa; a.y -= dy * sa; b.x += dx * sb; b.y += dy * sb;
  if (a.type){ shove(R, a, b, dx, dy); shove(R, b, a, -dx, -dy); }
}
function shove(R, a, b, dx, dy){                   // a летит от удара и врезается в b → b получает часть толчка
  if (a.shoved) return;
  const v2 = a.kx * a.kx + a.ky * a.ky; if (v2 < CFG.SHOVE_V * CFG.SHOVE_V) return;
  if (a.kx * dx + a.ky * dy <= 0) return;
  a.shoved = true; R.stats.shoves++;
  const s = CFG.SHOVE_SHARE * ENEMIES[b.type].knockMul, ix = a.kx * s, iy = a.ky * s, v = Math.sqrt(v2);
  emit(R, 'shove', { id: b.id, from: a.id, kind: b.type, x: b.x, y: b.y });
  damageZombie(R, b, CFG.SHOVE_DMG, a.kx / v, a.ky / v, 0, false, 'shove');   // knock 0: толчок задаём ниже
  b.kx = ix; b.ky = iy; b.shoved = true;            // передача одна: второй зомби дальше не толкает
  a.kx *= 0.5; a.ky *= 0.5;
}

// --- подбор ---
function pickMul(R){ return (R.mods.pickR || 1) * (bagHas(R, 'washer') && typeof ITEMS !== 'undefined' && ITEMS.washer ? ITEMS.washer.stats.pickR : 1); }
function pickupsTick(R){
  const H = R.hero, dt = CFG.DT, pm = pickMul(R), pr = CFG.PICK_R * pm, mr = CFG.MAGNET_R * pm, damp = Math.exp(-6 * dt);
  const coilSpeed = typeof ITEMS !== 'undefined' && ITEMS.coil && ITEMS.coil.stats ? ITEMS.coil.stats.speed : 10;
  let picked = false;
  for (const p of R.pickups){
    if (p.dead) continue;
    if (p.pull){                                     // катушка тянет: летит к герою по прямой
      const d0 = Math.hypot(H.x - p.x, H.y - p.y), k = Math.min(1, coilSpeed * dt / (d0 || 1));
      p.x += (H.x - p.x) * k; p.y += (H.y - p.y) * k; p.vx = 0; p.vy = 0;
    } else if (p.vx || p.vy){ p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= damp; p.vy *= damp; if (Math.abs(p.vx) + Math.abs(p.vy) < 0.05){ p.vx = 0; p.vy = 0; } }
    if (H.ride) continue;
    const d = Math.hypot(p.x - H.x, p.y - H.y);
    if (p.ignore){
      // После отказа не зовём игрока к той же кучке заново. Катушка тоже ждёт места.
      p.noPrompt=true;
      if (d>pr+CFG.IGNORE_AWAY) p.leftArea=true;
      if (!p.leftArea || bagRoom(R,p.item||p.res)<(p.n||1)) continue;
      p.ignore=false;
    }
    if (R.t < (p.readyAt || 0)) continue;
    if (p.kind === 'xp'){
      if (!p.mag && d < mr) p.mag = true;
      if (p.mag){
        const k = Math.min(1, CFG.MAGNET_SPEED * dt / (d || 1)); p.x += (H.x - p.x) * k; p.y += (H.y - p.y) * k; p.vx = 0; p.vy = 0;
        if (Math.hypot(p.x - H.x, p.y - H.y) < CFG.XP_TAKE_R){ giveCharge(R,p.n); R.stats.xp += p.n; p.dead = true; emit(R, 'pickup', { kind: 'xp', n: p.n, pid: p.id, pulled: !!p.pull }); if (p.pull && typeof sparkQueue === 'function') sparkQueue(R); }
      }
      continue;
    }
    if (p.ignore || d > pr) continue;
    const pulled = p.pull;
    if (!tryPickup(R, p)){ p.pull = false; break; }   // рюкзак полон → фаза bagfull
    picked = true;
    if (pulled && typeof sparkQueue === 'function') sparkQueue(R);
  }
  R.pickups = R.pickups.filter(p => !p.dead);
  if (picked) stashLootCheck(R);
}
// Положить находку. → true, если всё влезло; иначе фаза bagfull с выбором.
function tryPickup(R, p){
  const id = p.res || p.item, room = bagRoom(R, id);
  if (id === 'key_firepost'){
    if (!R.hasKey){ R.hasKey = true; emit(R,'keyFound',{id}); radio(R,'keyFound'); }
    emit(R,'pickup',{kind:'item', id, n:1, pid:p.id}); p.dead = true;
    return true;
  }
  if (p.kind === 'res'){
    const k = Math.min(room, p.n);
    if (k > 0){ bagPut(R, id, k); p.n -= k; emit(R, 'pickup', { kind: 'res', id, n: k, pid: p.id, left: p.n }); }
    if (!p.n){ p.dead = true; return true; }
  } else if (room > 0){
    bagPut(R, id, 1, p.from || 'raid'); p.dead = true;
    const it = R.bag.items[R.bag.items.length - 1]; if (p.src) it.src = p.src;
    if (typeof FINDS !== 'undefined' && FINDS[id] && p.from !== 'kit') R.stats.finds++;
    emit(R, 'pickup', { kind: 'item', id, n: 1, pid: p.id, uid: it.uid });
    if (p.from !== 'kit'){
      const I = itemDef(id);
      if (I.kind === 'key') emit(R, 'keyFound', { id }), radio(R, 'keyFound');
      else if (isPart(id) && p.src){ R.partFrom[id] = p.src; emit(R, 'partFound', { id, src: p.src }); radio(R, 'partFound'); }
    }
    return true;
  }
  // Приоритет у редкой находки. Россыпь и обычное сырьё не останавливают бой.
  const source=p.stash || p.src;
  if (p.noPrompt || (source && R.decided?.[source]) || (p.kind==='res' && !p.stash) ||
      !bagSwapPlan({bag:R.bag,phase:'bagfull',choice:{pickup:p}})){
    p.ignore=true; p.noPrompt=true; p.pull=false; p.leftArea=true;
    return true;
  }
  if (source) (R.decided ||= {})[source]=true;
  R.phase = 'bagfull'; R.stats.bagFulls++;
  R.choice = { pickup: p, kind: p.kind, id, n: p.n || 1, fits: false, cells: RES[id] ? 1 : itemDef(id).cells };
  emit(R, 'bagFull', { pid: p.id, kind: p.kind, id, n: p.n || 1 });
  return false;
}

// --- тайники ---
// crate — после того как весь его лут подобран, исчезает (gone, событие stashGone); cabinet/keybox/firepost/workshop — остаётся,
// видно, что пуст (empty, stashEmpty). Повторной выдачи нет: тайник открывается один раз за рейд.
function stashLootCheck(R){
  for (const s of R.stashes){
    if (!s.opened || s.gone || s.empty) continue;
    if (R.pickups.some(p => p.stash === s.id)) continue;
    if (s.kind === 'crate'){ s.gone = true; emit(R, 'stashGone', { id: s.id }); }
    else { s.empty = true; emit(R, 'stashEmpty', { id: s.id }); }
  }
}
function stashesTick(R){
  const H = R.hero, map = MAPS[R.mapId], dt = CFG.DT;
  if (H.ride) return;
  for (const s of R.stashes){
    if (s.opened) continue;
    if (s.door){ const d = R.doors.find(q => q.id === s.door); if (d && !d.open) continue; }
    const inR = Math.hypot(s.x - H.x, s.y - H.y) < CFG.STASH_R, K = STASH_KINDS[s.kind] || STASH_KINDS.crate, need = CFG[K.time] * (R.mods.search || 1);
    if (!inR){
      if (s.progress > 0 && R.t - s.lastIn > CFG.STASH_GRACE + 1e-9){
        s.progress = 0; emit(R, 'stashCancel', { id: s.id, kind: s.kind });
      }
      continue;
    }
    s.lastIn = R.t;
    if (s.progress === 0){
      emit(R, 'stashStart', { id: s.id, kind: s.kind, time: need });
      if (s.kind === 'workshop' && !R.noiseDone) workshopNoise(R, s);
    }
    s.progress += dt / need;
    if (s.progress >= 1 - 1e-9) openStash(R, s, map);
  }
}
// Станок шумит: просыпаются группы рядом, с тыла идёт орда (раз за рейд, с предупреждением).
function workshopNoise(R, s){
  R.noiseDone = true;
  for (const z of R.zombies) if (z.idle && !z.boss && Math.hypot(z.x - s.x, z.y - s.y) < CFG.NOISE_WAKE_R) wakeCamp(R, z.camp);
  const n = Math.round(lerpTable(WAVES.size, R.t) * CFG.NOISE_HORDE), kinds = [];
  for (let i = 0; i < n; i++) kinds.push(R.rnd() < CFG.NOISE_RUNNERS ? 'runner' : 'walker');
  schedulePack(R, 'horde', kinds, CFG.NOISE_LEAD).noise = true;
}
function pickFind(R){
  if (typeof FINDS === 'undefined') return null;
  let sum = 0; for (const id in FINDS) sum += FINDS[id];
  if (!sum) return null;
  let r = R.rnd() * sum; for (const id in FINDS){ r -= FINDS[id]; if (r <= 0) return id; }
  return Object.keys(FINDS)[0];
}
// Разбить n ресурса зоны по её профилю: основной по весу + (если n ≥ 4) второй — около трети пачки.
function lootSplit(R, zi, n){
  const prof = MAPS[R.mapId].zones[zi].res, keys = Object.keys(prof);
  const roll = (skip) => { let sum = 0; for (const k of keys) if (k !== skip) sum += prof[k]; let r = R.rnd() * sum; for (const k of keys){ if (k === skip) continue; r -= prof[k]; if (r <= 0) return k; } return keys.find(k => k !== skip); };
  const a = roll(null);
  if (keys.length < 2 || n < 4) return [[a, n]];
  const b = roll(a), kb = Math.max(1, Math.round(n * (0.25 + 0.2 * R.rnd())));
  return [[a, n - kb], [b, kb]];
}
// Высыпать лут: список ресурсов [[res, n]] и вещей [id]; stash — id тайника (для gone/empty), src — источник детали.
function spill(R, s, x, y, list, items, src){
  const H = R.hero, a = Math.atan2(H.y - y, H.x - x);
  list.forEach(([res, n], i) => {
    if (n <= 0) return;
    const b = a + (i - (list.length - 1) / 2) * 0.7;
    R.pickups.push({ id: R.nextId++, kind: 'res', res, n, x, y, vx: Math.cos(b) * 6, vy: Math.sin(b) * 6, bornAt: R.t, readyAt: R.t + CFG.DROP_READY, src, stash: s ? s.id : undefined });
  });
  const firstItem=R.pickups.length;
  items.forEach((id, i) => {
    if (!id) return;
    const part = isPart(id), b = a + (i % 2 ? -0.9 : 0.9) * (1 + Math.floor(i / 2) * 0.5), hov = part ? CFG.UNIQ_HOVER : CFG.FIND_HOVER;
    R.pickups.push({ id: R.nextId++, kind: 'item', item: id, n: 1, x, y, vx: Math.cos(b) * 3.5, vy: Math.sin(b) * 3.5, bornAt: R.t,
                     hoverUntil: R.t + hov, readyAt: R.t + hov + 0.1, from: 'raid', stash: s ? s.id : undefined, src: part || itemDef(id).kind === 'key' || itemDef(id).kind === 'intel' ? src : undefined });
  });
  if (src==='boss' && R.pickups.length>firstItem){
    const prizes=R.pickups.splice(firstItem);
    for (const p of R.pickups) if (p.src===src) p.readyAt=prizes[0].readyAt;
    R.pickups.unshift(...prizes);
  }
}
function dropLoot(R, x, y, res, n, item){          // грузчик (v0.2): ресурс и находка
  spill(R, null, x, y, n ? [[res, n]] : [], item ? [item] : [], 'loader');
  emit(R, 'loot', { x, y, res, n, item });
}
function partChance(R, part){
  if (part === 'pneumo' && R.setup.need.includes(part)) return 1;
  if (R.demo && !R.demoDone) return 1;
  const P = R.setup.pity, src = MAPS[R.mapId].stashes.find(s => s.part === part);   // гарантия: счётчик по детали или (мета v0.3) по группе для станка зоны 1
  if ((P[part] || 0) >= CFG.PART_PITY || (src && src.kind === 'workshop' && (P[R.mapId] || 0) >= CFG.PART_PITY)) return 1;
  return Math.min(1, CFG.PART_SRC * (R.setup.need.includes(part) ? CFG.PART_NEED_MUL : 1));
}
function openStash(R, s, map){
  s.opened = true; s.progress = 1; R.world.stashes.push(s.id);
  if (R.mapId==='industry' && ['garage','warehouse','supply'].includes(s.id)){
    const first=s.id==='garage' && !R.hasPulse;
    if (first){
      R.hasPulse=true;
      emit(R,'pulseFound',{x:s.x,y:s.y});
    }
    const n=first ? CFG.PULSE_FIRST : s.id==='garage' ? CFG.PULSE_REPEAT : s.id==='warehouse' ? CFG.PULSE_STORE : CFG.PULSE_SUPPLY;
    R.ammo+=n; R.ammoFound+=n;
    emit(R,'ammo',{id:s.id,n,left:R.ammo});
    emit(R,'stashOpen',{id:s.id,kind:s.kind,res:null,n:0,loot:[],items:[],zone:s.zone,ammo:n});
    stashLootCheck(R);
    return;
  }
  const K = STASH_KINDS[s.kind] || STASH_KINDS.crate, Dp = DEPTH[s.zone] || DEPTH[0], S = R.setup;
  let n = K.n[1] > 0 ? Math.round(rndInt(R, K.n[0], K.n[1]) * (s.kind === 'workshop' ? 1 : Dp.loot)) : 0;
  if (R.mapId === 'sawmill' && s.id === 'yard_crate') n = CFG.FIRST_WOOD;
  let list = n ? lootSplit(R, s.zone, n) : [];
  if (s.id==='mill_cabinet'){
    const bolts=list.find(([r])=>r==='bolts');
    const extra=Math.max(0,CFG.MILL_MIN_BOLTS-(bolts?.[1]||0));
    if (bolts) bolts[1]+=extra;
    else if (extra) list.push(['bolts',extra]);
    n+=extra;
  }
  // У бокового въезда в депо всегда есть электрика, до рельсов идти не обязательно.
  if (s.id==='station_crate2' && !list.some(([r])=>r==='elec')) list=[['elec',n]];
  const items = []; let part = null, find = null;
  if (s.part){
    if (s.kind === 'workshop') R.uniqRolled = true;
    if (R.rnd() < partChance(R, s.part)){ part = s.part; items.push(part); if (s.kind === 'workshop'){ R.uniqFound = part; R.demoDone = true; } }
    R.partTry = R.partTry || {}; R.partTry[s.part] = part ? 'found' : (R.partTry[s.part] || 'empty');
  }
  if (s.kind === 'keybox'){
    if (!S.keys.firepost && !S.doors.firepost) items.push('key_firepost');
  } else if (s.kind === 'firepost'){
    if (!S.claimed.axehead) items.push('axehead');
    if (!S.claimed.freqlog) items.push('freqlog');
    list = items.length ? [] : [['cloth', 3], ['elec', 2]];   // топор и журнал вывезены — обычный запас ткани и электрики
    n = list.reduce((a, l) => a + l[1], 0);
  } else if (R.rnd() < (s.kind === 'workshop' ? CFG.FIND_WORKSHOP : CFG.FIND_STASH)){
    find = pickFind(R); if (find) items.push(find);
  }
  const start = R.pickups.length;
  spill(R, s, s.x, s.y, list, items, s.id);
  // Сначала предлагаем постоянную вещь, даже если сырьё обычно падает быстрее.
  if (part || s.kind === 'firepost'){
    const loot = R.pickups.splice(start);
    const important = p => p.item && (isPart(p.item) || p.item === 'freqlog');
    const at = Math.max(...loot.filter(important).map(p=>p.readyAt));
    for (const p of loot) p.readyAt = Math.max(at, p.readyAt);
    loot.sort((a,b)=>Number(b.item===S.priority)-Number(a.item===S.priority));
    R.pickups.push(...loot.filter(important), ...loot.filter(p=>!important(p)));
  }
  const res = list.length ? list[0][0] : null;
  emit(R, 'stashOpen', { id: s.id, kind: s.kind, res, n, loot: list.map(l => ({ id: l[0], n: l[1] })), items, part, uniq: part, find, zone: s.zone });
  if (!list.length && !items.length){ s.empty = true; emit(R, 'stashEmpty', { id: s.id }); }
}

// --- двери ---
function doorsTick(R){
  const H = R.hero, dt = CFG.DT; if (H.ride || !R.doors.length) return;
  for (const d of R.doors){
    if (d.open) continue;
    const nx = clamp(H.x, d.x, d.x + d.w), ny = clamp(H.y, d.y, d.y + d.h), near = Math.hypot(H.x - nx, H.y - ny) < CFG.DOOR_R + CFG.HERO_R;
    if (!near){ d.progress = 0; continue; }
    if (R.setup.keys[d.key]){
      d.progress += dt / CFG.DOOR_TIME;
      if (d.progress >= 1){
        d.open = true; d.progress = 1; R.world.doorsOpened.push(d.id);
        R.nav = navGrid(R.mapId, R.doors.filter(q => q.open).map(q => q.id)); R.navCellAt = -1; R.navAt = -9; raidSolids(R);
        emit(R, 'doorOpen', { id: d.id }); radio(R, 'doorOpen_' + d.id);
      }
    } else if (R.t - d.nagAt >= CFG.DOOR_NAG){
      d.nagAt = R.t; if (!R.world.seen.includes(d.id)) R.world.seen.push(d.id);
      emit(R, 'doorLocked', { id: d.id, key: d.key }); radio(R, 'doorLocked_' + d.id);
    }
  }
}

// --- короткие пути (односторонние): постоял в from → едет в to ---
function shortcutsTick(R){
  const H = R.hero, map = MAPS[R.mapId], dt = CFG.DT;
  if (H.ride){
    const r = H.ride, k = clamp((R.t - r.t0) / (r.t1 - r.t0), 0, 1);
    H.x = r.fromX + (r.toX - r.fromX) * k; H.y = r.fromY + (r.toY - r.fromY) * k; H.vx = 0; H.vy = 0;
    if (k >= 1){ const sc = R.shortcuts.find(s => s.id === r.id); if (sc){ sc.riding = false; sc.progress = 0; } H.ride = null; emit(R, 'shortcut', { id: r.id, phase: 'end' }); }
    return;
  }
  (map.shortcuts || []).forEach((def, i) => {
    const sc = R.shortcuts[i], inR = Math.hypot(H.x - def.from.x, H.y - def.from.y) < def.from.r;
    if (!inR){ sc.progress = 0; return; }
    sc.progress += dt / CFG.SHORTCUT_T;
    if (sc.progress >= 1){
      sc.riding = true; R.stats.rides++; R.world.seen.push(def.id);
      H.ride = { id: def.id, t0: R.t, t1: R.t + def.time, fromX: H.x, fromY: H.y, toX: def.to.x, toY: def.to.y };
      emit(R, 'shortcut', { id: def.id, phase: 'start' });
    }
  });
}

// --- зоны и горловины ---
function zoneTick(R){
  const map = MAPS[R.mapId], zi = zoneAt(map, R.hero.y);
  R.stats.zoneT[zi] += CFG.DT;
  if (zi === R.zone) return;
  R.zone = zi;
  const first = zi > R.depthMax; if (first) R.depthMax = zi;
  map.gates.forEach((g, i) => { if (g.to === zi && !R.gates[i].seen){ R.gates[i].seen = true; } });
  emit(R, 'zone', { zone: zi, name: map.zones[zi].name, depth: R.depthMax, first });
  if (first) radio(R, 'zone_' + R.mapId + '_' + zi);
}

// --- пикап и площадки ---
// idle → вызов на доступной площадке → coming → parked. Дальняя площадка требует больше времени.
function truckDelay(i){ return i === 0 ? CFG.TRUCK_CALL : CFG.TRUCK_DEEP; }
function truckPark(R, i){
  const p = MAPS[R.mapId].pads[i], T = R.truck;
  T.state = 'parked'; T.pad = i; T.x = p.x; T.y = p.y; T.w = p.w; T.h = p.h; T.body = padBody(p); T.stand = { x: p.x, y: p.y + p.bh / 2 + 0.9 };
  raidSolids(R);
}
function truckTick(R, moving){
  const H = R.hero, T = R.truck, map = MAPS[R.mapId], dt = CFG.DT;
  if (T.state === 'coming' && R.t + 1e-9 >= T.eta){ truckPark(R, T.pad); emit(R, 'truckArrive', { pad: T.pad }); radio(R, 'truckArrive'); }
  R.pads.forEach((P, i) => {
    const on = !H.ride && Math.abs(H.x - P.x) < P.w / 2 && Math.abs(H.y - P.y) < P.h / 2;
    if (!on || moving || !P.open || T.state === 'coming' || (T.state === 'parked' && T.pad === i)){ P.calling = 0; return; }
    P.calling += dt / CFG.PAD_CALL_T;
    if (P.calling < 1 - 1e-9) return;
    P.calling = 0;
    const p = map.pads[i];
    Object.assign(T, {state:'coming', pad:i, eta:R.t + truckDelay(i), x:p.x, y:p.y, w:p.w, h:p.h, body:padBody(p),
      stand:{x:p.x,y:p.y+p.bh/2+0.9}, armed:true});
    raidSolids(R);
    emit(R, 'truckCall', {pad:i, eta:T.eta}); radio(R, 'truckCall');
  });
  const inside = !H.ride && Math.abs(H.x - T.x) < T.w / 2 && Math.abs(H.y - T.y) < T.h / 2;
  if (!inside) T.armed = false; else if (moving) T.armed = true;      // мотор заводит только сам вошедший герой: толпа не «впихнёт» стоящего
  const inZone = inside && T.armed && T.state === 'parked';
  if (inZone && !T.inZone) emit(R, 'truckStart', { time: CFG.TRUCK_TIME });
  if (!inZone && T.inZone) emit(R, 'truckCancel', { progress: T.progress });
  T.inZone = inZone; T.progress = inZone ? T.progress + dt / CFG.TRUCK_TIME : 0;
  if (T.progress >= 1 - 1e-9){
    T.progress = 1; R.phase = 'won';
    const O = raidOutcome(R);
    emit(R, 'extract', { t: R.t, cargo: O.cargo, depth: R.depthMax, pad: T.pad, wood: bagCount(R, 'wood'), metal: bagCount(R, 'metal'), uniq: R.uniqFound });
    return true;
  }
  return false;
}
function rationDeath(R){
  const H = R.hero;
  if (H.hp <= H.hpMax * CFG.RATION_AT && H.rations > 0){
    H.rations--; R.stats.rationsUsed++; H.hp = Math.min(H.hpMax, Math.max(H.hp, 0) + CFG.RATION_HEAL); emit(R, 'ration', { hp: H.hp });
  }
  if (H.hp <= 0){
    H.hp = 0; R.phase = 'dead';
    const O = raidOutcome(R);
    emit(R, 'death', { t: R.t, cargo: O.cargo, depth: R.depthMax, wood: bagCount(R, 'wood'), metal: bagCount(R, 'metal'), uniq: R.uniqFound });
    return true;
  }
  return false;
}

// Итог рейда — единственное, что читает finishRaid «Меты» (PLAN.md §raidOutcome). Груз — всё, что в рюкзаке (from: 'kit' — стартовое).
// pity: открыт ли станок/мастерская (источник детали зоны 1) и что из него выпало; partTries: { деталь: 'found'|'empty' } — все открытые источники.
function raidOutcome(R){
  const res = {}; for (const r in RES) res[r] = bagCount(R, r);
  const items = []; for (const it of R.bag.items) if (!RES[it.id]) items.push({ id: it.id, n: it.n, from: it.from, src: it.src || R.partFrom[it.id] || null });
  if (R.hasKey) items.push({id:'key_firepost', n:1, from:'raid', src:'keybox'});
  const ws = R.stashes.find(s => s.kind === 'workshop');
  return {
    hasPulse:R.hasPulse, ammoSpent:R.ammoSpent, ammoFound:R.ammoFound,
    trophy:R.trophy, rewards:R.rewards, taken:R.setup.cons, weapon:R.weapon, weaponKills:R.stats.killsBy[R.weapon] || 0,
    outcome: R.phase === 'won' ? 'won' : 'dead', group: R.mapId, t: R.t, kills: R.kills, level: R.hero.level, depth: R.depthMax, drop: R.drop,
    cargo: { res, items },
    world: { ...R.world, boss: !!R.world.boss, padOpened: R.world.padOpened, doorsOpened: R.world.doorsOpened.slice(), stashes: R.world.stashes.slice(), seen: R.world.seen.slice() },
    raidId: R.setup.raidId != null ? R.setup.raidId : null,
    cons: R.cons.map(c => ({ id: c.id, n: c.n })), rations: R.hero.rations,
    pity: { workshop: !!(ws && ws.opened), part: ws && ws.opened && R.uniqFound ? R.uniqFound : null },
    partTries: Object.assign({}, R.partTry || {}),
  };
}

// Один тик рейда. input: { mx, my } — желаемое направление, длина 0..1. Вне phase 'play' ничего не делает.
function stepRaid(R, input){
  if (R.phase !== 'play') return R;
  const dt = CFG.DT, map = MAPS[R.mapId], H = R.hero;
  R.tick++; R.t = R.tick * dt;

  if (!R.opts.cards && H.xp && H.chargeUntil<=R.t) H.xp=0;
  // герой (во время поездки по короткому пути ведёт shortcutsTick)
  let mx = input ? input.mx || 0 : 0, my = input ? input.my || 0 : 0; const ml = Math.hypot(mx, my);
  if (ml > 1){ mx /= ml; my /= ml; }
  if (!H.ride){
    const sp = CFG.HERO_SPEED * (R.mods.speed || 1) * (R.t - H.hurtAt < CFG.HURT_SLOW_T ? 1 - CFG.HURT_SLOW : 1) * (1 - waterSlow(map, H.x, H.y));
    H.vx = mx * sp; H.vy = my * sp;
    H.x += H.vx * dt; H.y += H.vy * dt;
    if (ml > 0.05) H.face = Math.atan2(my, mx);
  }
  shortcutsTick(R);

  // поле путей к герою и волны
  if (R.t - R.navAt >= CFG.NAV_EVERY - 1e-9){ const c = navCell(R.nav, H.x, H.y); if (c !== R.navCellAt){ navField(R.nav, H.x, H.y, R.navDist); R.navCellAt = c; } R.navAt = R.t; }
  directorTick(R);

  // зомби, боссы, приёмы, тела, стены
  zombiesTick(R);
  bossTick(R);
  hazardsTick(R);
  separate(R);
  if (!H.ride) collideWalls(R, H, CFG.HERO_R);
  for (const z of R.zombies) if (!z.idle || z.boss) collideWalls(R, z, ENEMIES[z.type].r);
  if (R.zombies.length > R.stats.maxZ) R.stats.maxZ = R.zombies.length;
  if (rationDeath(R)) return R;

  // оружие
  if (typeof combatTick === 'function' && !H.ride) combatTick(R);   // src/combat.js: основное оружие, вещи рюкзака, снаряды
  hazardsTick(R);                                  // приёмы, поставленные боем в этот тик (огнесмесь)
  R.zombies = R.zombies.filter(z => z.hp > 0);
  if (rationDeath(R)) return R;

  // подбор, опыт, тайники, двери, зоны, пикап
  pickupsTick(R);
  if (R.phase !== 'play') return R;
  if (R.opts.cards) levelCheck(R);
  stashesTick(R);
  doorsTick(R);
  zoneTick(R);
  truckTick(R, ml > 0.05);
  return R;
}

// Решение для всей находки. Проверка на копии списка, без вынимания предметов из реальной сумки.
// Запрещены автоматическая потеря экипировки и замена пачки на тот же ресурс.
function bagSwapPlan(R,uid){
  const p = R.choice?.pickup;
  if (R.phase !== 'bagfull' || !p || p.dead) return null;
  const id = p.res || p.item, n = p.n || 1, rows = R.bag.items;
  if (bagRoom(R,id) >= n) return null;
  const stacks = rows.filter(it=>RES[it.id] && it.id !== id);
  const max = RES[id] ? Math.ceil(n / bagStack(R)) : itemDef(id).cells;
  let best = null, cost = Infinity;
  function search(i,removed,total){
    if (total >= cost) return;
    if (removed.length === max || (!RES[id] && removed.length)){
      const uids = removed.map(it=>it.uid);
      if (uid == null || uids.includes(uid)){
        const bag = {...R.bag, items:rows.filter(it=>!uids.includes(it.uid))};
        if (bagRoom({bag},id) >= n){
          const loss = {};
          for (const it of removed) loss[it.id] = (loss[it.id] || 0) + it.n;
          best = {uids,loss}; cost = total; return;
        }
      }
    }
    if (removed.length < max) for (; i < stacks.length; i++) search(i+1,removed.concat(stacks[i]),total+stacks[i].n);
  }
  search(0,[],0);
  return best;
}
function bagSwap(R,uids){
  if (!Array.isArray(uids) || !uids.length || new Set(uids).size !== uids.length) return false;
  const p = R.choice.pickup;
  if (!R.pickups.includes(p) || p.dead || p.ignore) return false;
  // Допустим как минимальный план, так и явно выбранная игроком конкретная пачка.
  if (!uids.some(uid=>{
    const plan = bagSwapPlan(R,uid);
    return plan && plan.uids.length === uids.length && plan.uids.every(u=>uids.includes(u));
  })) return false;
  for (const uid of uids) bagDrop(R,uid);
  return bagRetake(R);
}

// Команды вне тика:
//  { type:'upgrade', i }                       — выбор улучшения (фаза levelup)
//  { type:'bag', action:'leave' }              — оставить находку на земле (фаза bagfull)
//  { type:'bag', action:'swap', uids }         — вынуть подтверждённые пачки на землю и взять находку
//  { type:'bag', action:'take' }               — попробовать взять находку (после перекладки)
//  { type:'drop', uid }                        — вынуть вещь на землю (play/bagfull)
//  { type:'bagMove', uid, cell, rot? }         — переложить (play/levelup/bagfull)
//  { type:'cons', i }                          — расходник (передаётся combatCommand «Боя»)
function raidCommand(R, cmd){
  if (cmd.type==='fire' && R.phase==='play' && R.hasPulse && R.ammo>0){
    R.firing=!R.firing; emit(R,'firing',{on:R.firing}); return true;
  }
  if (cmd.type === 'upgrade' && R.phase === 'levelup'){
    const u = R.choice[cmd.i]; if (!u) return false;
    applyUpgrade(R, u); R.choice = null; R.phase = 'play'; emit(R, 'upgrade', { id: u.id, lv: R.upLv[u.id] });
    levelCheck(R); return true;
  }
  if (cmd.type === 'bag' && R.phase === 'bagfull'){
    const p = R.choice.pickup;
    if (cmd.action === 'leave'){ p.ignore = true; p.noPrompt=true; p.pull=false; R.choice = null; R.phase = 'play'; emit(R, 'bagLeave', { pid: p.id, id: p.res || p.item }); return true; }
    if (cmd.action === 'swap') return bagSwap(R,cmd.uids ?? [cmd.uid]);
    if (cmd.action === 'take') return bagRetake(R);
    return false;
  }
  if (cmd.type === 'drop' && (R.phase === 'play' || R.phase === 'bagfull')){
    if (!bagDrop(R, cmd.uid)) return false;
    if (R.phase === 'bagfull') bagRetake(R);
    return true;
  }
  if (cmd.type === 'bagMove' && (R.phase === 'play' || R.phase === 'levelup' || R.phase === 'bagfull')){
    if (!bagMoveItem(R, cmd.uid, cmd.cell, cmd.rot)) return false;
    emit(R, 'bagMove', { uid: cmd.uid, cell: cmd.cell });
    if (R.phase === 'bagfull') bagRetake(R);
    return true;
  }
  if (cmd.type === 'cons' && R.phase === 'play' && typeof combatCommand === 'function') return !!combatCommand(R, cmd);
  return false;
}
function bagRetake(R){                             // в фазе bagfull: влезла ли находка теперь
  const p = R.choice.pickup;
  if (p.dead || bagRoom(R,p.item || p.res) < (p.n || 1)) return false;
  R.phase = 'play'; R.choice = null;
  if (tryPickup(R, p)){ R.pickups = R.pickups.filter(q => !q.dead); stashLootCheck(R); return true; }
  return false;                                    // всё ещё не влезает — снова bagfull (choice обновлён)
}
// Снимок активного рейда. Без производных сеток, событий уже показанного кадра и ссылки на двор.
// Контрольная сумма нужна для отбраковки оборванных/испорченных локальных данных.
function raidChecksum(s){
  let h=2166136261;
  for (let i=0;i<s.length;i++) h=Math.imul(h^s.charCodeAt(i),16777619);
  return h >>> 0;
}
function saveRaid(R){
  if (!R || !['play','bagfull'].includes(R.phase) || !R.rnd?.state) return null;
  const {nav,navDist,solids,solidGrid,events,rnd,...live} = R;
  const data = JSON.stringify({...live, rng:rnd.state()}, (k,v) =>
    v instanceof Set || v instanceof Map ? Array.from(v) : v);
  return {v:4,raidId:R.setup.raidId,checksum:raidChecksum(data),data};
}
function restoreRaid(M,s){
  try {
    if (s?.v!==4 || s.raidId!==M.seedCounter || M.receipts?.[s.raidId] || typeof s.data!=='string' || raidChecksum(s.data)!==s.checksum) return null;
    const R=JSON.parse(s.data), map=MAPS[R.mapId];
    if (!canTravel(M,R.mapId) || !['play','bagfull'].includes(R.phase) || R.setup.raidId!==s.raidId ||
        !Number.isInteger(R.rng) || R.t!==R.tick*CFG.DT || !Number.isFinite(R.hero.x+R.hero.y+R.hero.hp) ||
        !['idle','coming','parked'].includes(R.truck.state) || !R.pads[R.truck.pad] ||
        !R.zombies.every(z=>ENEMIES[z.type] && Number.isFinite(z.x+z.y+z.hp))) return null;
    // Снимки первых сборок v4 ещё не содержали вспомогательный слот.
    R.setup.ammo??=0; R.ammo??=0; R.ammoFound??=0; R.ammoSpent??=0;
    R.hasPulse??=false; R.firing??=false; R.pulseAt??=0;
    if (![R.setup.ammo,R.ammo,R.ammoFound,R.ammoSpent].every(n=>Number.isSafeInteger(n) && n>=0) ||
        R.ammo!==R.setup.ammo+R.ammoFound-R.ammoSpent || R.setup.ammo!==M.ammo ||
        (R.firing && (!R.ammo || !R.hasPulse))) return null;
    R.rnd=mulberry32(R.rng); delete R.rng; R.events=[]; R.pity=R.setup.pity;
    if (R.phase==='bagfull'){
      const p=R.pickups.find(p=>p.id===R.choice.pickup.id);
      if (!p || p.dead || p.ignore) return null;
      R.choice.pickup=p;
    }
    for (const h of R.hazards) h.hitZ=h.every ? new Map(h.hitZ) : new Set(h.hitZ);
    R.wstate.fires=R.wstate.fires.map(f=>R.hazards.find(h=>h.id===f.id) || f);
    raidSolids(R);
    const g=R.nav=navGrid(R.mapId,R.doors.filter(d=>d.open).map(d=>d.id));
    const i=R.navCellAt;
    R.navDist=i>=0 ? navField(g,(i%g.cols+0.5)*g.c,(Math.floor(i/g.cols)+0.5)*g.c) : new Int32Array(g.cols*g.rows);
    if (R.bot) restoreBotPlan(R);
    raidProfiles.set(R,M);
    return R;
  } catch { return null; }
}
/* КОНЕЦ ЯДРА */
