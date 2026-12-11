'use strict';
/* ЯДРО */
// ---------------------------------------------------------------------------
// «До ворот» — детерминированное ядро: рейд (фиксированный шаг CFG.DT) и мета фермы.
// Без DOM, THREE и Math.random: этот же блок исполняют игра (src/app.js), sim.mjs и test.mjs.
// Координаты: метры, x — вправо, y — «вглубь карты» (от машины к мастерской). В сцене: X = x, Z = -y.
// Контракт (PLAN.md §Контракт): формы R и M, имена функций и событий только расширяются.
// Этап 1A (тред «Ядро», 11.12): давление по времени, поле путей, бита с толчком, опыт и улучшения,
// тайники и мастерская с гарантией, диск-бумеранг, рюкзак с перекладкой, паёк, вывоз, мета, боты.
// ---------------------------------------------------------------------------
const CFG = {
  DT: 1 / 60,                 // шаг симуляции рейда, с
  // герой
  HERO_HP: 100,               // здоровье героя
  HERO_SPEED: 3.2,            // скорость героя, м/с (бегун чуть быстрее — от него не убежать, его надо бить)
  HERO_R: 0.45,               // радиус героя, м
  HERO_MASS: 3,               // «вес» героя при расталкивании (ходок = 1): толпа тормозит, но не сносит
  PICK_R: 1.6,                // радиус подбора вещей и ресурсов, м
  MAGNET_R: 2.4,              // с какого расстояния опыт летит к герою, м
  MAGNET_SPEED: 11,           // скорость полёта опыта, м/с
  XP_TAKE_R: 0.55,            // опыт засчитывается, когда долетел на это расстояние, м
  // бита
  BAT_RANGE: 1.9,             // дальность биты, м (от края тела зомби)
  BAT_ARC: 2.2,               // сектор удара, рад
  BAT_CD: 0.65,               // пауза между ударами, с
  BAT_DMG: 10,                // урон биты
  BAT_KNOCK: 0.3,             // отброс обычного удара, м (скольжение, а не телепорт; замах зомби не сбивает)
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
  // зомби и волны (график волн — таблица WAVES)
  Z_MAX: 90,                  // потолок живых зомби
  CAMP_AGGRO: 8,              // спящая группа просыпается, когда герой ближе, м
  Z_REACH: 0.3,               // зазор до тела героя, с которого зомби начинает замах, м
  Z_LUNGE: 0.5,               // укус достаёт, если после замаха герой отошёл не дальше, м
  HURT_SLOW: 0.45,            // укус замедляет героя на эту долю…
  HURT_SLOW_T: 0.35,          // …на столько секунд
  BOT_THINK: 0.15,            // бот меняет решение не чаще, с (реакция пальца)
  Z_SPEED_VAR: 0.2,           // разброс скорости зомби (±половина), доля
  SPAWN_SPREAD: 0.7,          // разброс пачки у точки входа, м (растёт с размером пачки)
  WARN_LEAD: 1.5,             // событие warn до входа обычной пачки, с (тень и звук)
  WARN_LEAD_BIG: 3.5,         // то же для первых бегунов, грузчика и орды, с
  NAV_CELL: 1,                // клетка поля путей, м
  NAV_EVERY: 0.25,            // пересчёт поля путей к герою, с
  NAV_PAD: 0.5,               // запас от стены для проходимости клетки, м
  // тайники, мастерская, пикап
  STASH_TIME: 0.7,            // сколько стоять у тайника, с
  STASH_R: 2.2,               // радиус обыска, м
  WORKSHOP_TIME: 3.0,         // сколько стоять у мастерской, с (снять диск со станка — заметный риск)
  STASH_N: [3, 5],            // обычная точка: столько местного ресурса (от и до)
  WORKSHOP_N: [8, 10],         // мастерская: ресурс всегда
  DROP_READY: 0.35,           // выпавшее можно подобрать через, с
  IGNORE_AWAY: 4,             // оставленное/выброшенное снова подбирается, когда герой отошёл дальше радиуса подбора на столько, м
  UNIQ_HOVER: 0.6,            // уник зависает над мастерской, с
  FIND_HOVER: 0.45,           // редкая находка на миг зависает над тайником, с
  FIND_STASH: 0.3,            // шанс находки в обычном тайнике
  FIND_WORKSHOP: 0.5,         // шанс находки в мастерской (кроме уника)
  LOADER_RES: 2,              // грузчик роняет столько местного ресурса (и находку всегда)
  NOISE_WAKE_R: 16,           // шум станка будит спящие группы в этом радиусе, м
  NOISE_HORDE: 2.0,           // и вызывает орду: размер обычной пачки × столько
  NOISE_LEAD: 2.5,            // предупреждение об орде шума, с
  NOISE_RUNNERS: 0.5,         // доля бегунов в орде шума (погоня до машины)
  TRUCK_TIME: 2.0,            // сколько заводится пикап, с
  UNIQ_CHANCE: 0.35,          // шанс уника в мастерской
  UNIQ_PITY: 2,               // после стольких пустых мастерских подряд уник гарантирован
  UNIQ_DUP_RES: 4,            // повторный вывоз открытого уника = столько местного ресурса
  // рюкзак и опыт
  STACK: 4,                   // ресурсов в клетке рюкзака
  BAG_COLS: 3, BAG_ROWS: 3,   // рюкзак; багажная рама добавляет ряд
  XP_BASE: 5, XP_GROW: 1.35,  // опыт до уровня: BASE * GROW^(level-1)
  // ферма
  CROP_MS: 120000,            // созревание пайка, мс настенного времени
  POCKET: 1,                  // пайков в кармане (спелое сверх этого ждёт на грядке)
  RATION_HEAL: 45,            // лечение пайком при низком здоровье
  RATION_AT: 0.3,             // доля здоровья, при которой паёк срабатывает сам
  DEMO_SEED: 20261211,        // сид демонстрации: диск в первой мастерской
};

function mulberry32(seed){
  let a = seed >>> 0;
  return function(){
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- контент: декларативные таблицы ---
const RES = {
  wood:  { name: 'Доски' },
  metal: { name: 'Металл' },
};
// cells — сколько клеток рюкзака; shape — смещения клеток [dx,dy] от якоря (поворот меняет dx↔dy); uniq — местная уникальная вещь.
// stats — числа вещи. Поведение в рейде — функции в EQUIP (ключ = id вещи). proj — вещь пускает снаряды (на неё действует пружина).
// target — текст «цель эффекта» для карточки; affects — на кого из соседей по рюкзаку действует ('proj' или список id), см. bagAffects.
const ITEMS = {
  bat:     { name: 'Бита',              cells: 0, shape: [],            kind: 'weapon', desc: 'Основное оружие. Всегда в руке.', target: 'Ближние зомби в секторе перед героем' },
  disc:    { name: 'Зубчатый диск',     cells: 2, shape: [[0,0],[1,0]], kind: 'weapon', uniq: 'sawmill', kit: 'sawyer', proj: true, desc: 'Летит сквозь ряд и возвращается к герою.',
             target: 'Зомби на линии броска, на обратном пути — те, что между диском и героем',
             stats: { dmg: 8, pierce: 3, speed: 14, range: 7, curl: 3.5, back: 13, steer: 5, hitR: 0.5, knock: 0.15, cd: 1.0, catchR: 0.9, maxAge: 4, bounceV: 0.85, bounceRange: 5 } },
  coil:    { name: 'Тяговая катушка',   cells: 1, shape: [[0,0]],       kind: 'gear',   uniq: 'depot',   kit: 'collector', desc: 'Тянет подбираемое издалека; долетевший предмет бьёт искрой ближайшего.',
             target: 'Опыт, ресурсы и вещи вокруг героя; искра — в ближайшего зомби',
             stats: { r: 6, minR: 1.2, speed: 10, dmg: 7, sparkR: 6, cd: 0.5, queue: 6, chainR: 3.5 } },
  nailgun: { name: 'Гвоздомёт',         cells: 1, shape: [[0,0]],       kind: 'weapon', proj: true, desc: 'Стреляет гвоздями в ближайшего.', target: 'Ближайший зомби до 9 м',
             stats: { dmg: 9, cd: 0.8, range: 9, speed: 24, ttl: 0.6, pierce: 0, hitR: 0.25, knock: 0.2, bounceR: 6 } },
  spring:  { name: 'Пружина',           cells: 1, shape: [[0,0]],       kind: 'mod', affects: 'proj', desc: 'Соседний снаряд получает один отскок.',
             target: 'Соседний по рюкзаку снаряд (диск, гвоздомёт): +1 отскок к следующему зомби' },
  washer:  { name: 'Магнитная шайба',   cells: 1, shape: [[0,0]],       kind: 'mod', affects: ['coil'], desc: 'Шире радиус подбора.',
             target: 'Радиус подбора героя +40%; соседняя катушка тянет ещё на 60% дальше, искра перескакивает на второго', stats: { pickR: 1.4, coilR: 1.6, chain: 1 } },
  lamp:    { name: 'Фонарь',            cells: 1, shape: [[0,0]],       kind: 'gear',   desc: 'Луч замедляет зомби перед героем.', target: 'Зомби в луче перед героем',
             stats: { len: 6, arc: 0.9, slow: 0.45 } },
  alarm:   { name: 'Карманный будильник', cells: 1, shape: [[0,0]],     kind: 'gear',   desc: 'Брошенный, ненадолго собирает зомби у себя.',
             target: 'Зомби до 11 м от брошенного будильника; у самого будильника они стоят и получают двойной урон',
             stats: { cd: 9, ring: 5, r: 11, throw: 6, fly: 0.5, need: 3, near: 7, daze: 2.2, dazeMul: 2 } },
};
// Общие находки (обе карты): вес выпадения. Падают из тайников (CFG.FIND_STASH), мастерской (CFG.FIND_WORKSHOP) и грузчика (всегда).
const FINDS = { nailgun: 3, lamp: 2, alarm: 2, spring: 2, washer: 2 };
// mass — вес при расталкивании; knockMul — сколько отброса принимает; stagger — сколько стоит после удара, с; windup — замах до укуса, с.
const ENEMIES = {
  walker: { name: 'Ходок',   hp: 20,  speed: 1.7,  r: 0.45, dmg: 8,  cd: 0.9, xp: 1, mass: 1, knockMul: 1,    stagger: 0.2,  windup: 0.25 },
  runner: { name: 'Бегун',   hp: 12,  speed: 4.0,  r: 0.40, dmg: 6,  cd: 0.8, xp: 2, mass: 0.8, knockMul: 1.2, stagger: 0.25, windup: 0.22 },
  loader: { name: 'Грузчик', hp: 160, speed: 1.15, r: 0.85, dmg: 22, cd: 1.4, xp: 8, mass: 6, knockMul: 0.2,  stagger: 0.12, windup: 0.5 },
};
const KITS = {
  bat:       { name: 'Бита',     items: [] },
  sawyer:    { name: 'Пильщик',  items: ['disc'] },
  collector: { name: 'Сборщик',  items: ['coil'] },
};
// График давления (по времени рейда, с): точки [t, значение], между ними — линейно.
// every — пауза между пачками; size — размер пачки; runner — доля бегунов (с runnersAt); hp — множитель здоровья.
// Грузчик: впервые в loaderAt, далее каждые loaderEvery. Орда: с hordeAt каждые hordeEvery, пачка × hordeMul с одной стороны.
const WAVES = {
  first: 2.0,
  every:  [[0, 4.0], [30, 3.2], [60, 2.6], [90, 2.2], [150, 1.8], [240, 1.4]],
  size:   [[0, 2],   [30, 3],   [60, 4.5], [90, 5.5], [150, 7],   [240, 9]],
  runner: [[30, 0.2], [90, 0.3], [180, 0.4]],
  hp:     [[0, 1],   [60, 1.2], [120, 1.5], [180, 1.9], [240, 2.4]],
  runnersAt: 30, loaderAt: 120, loaderEvery: 45, hordeAt: 150, hordeEvery: 30, hordeMul: 2.5,
  minDist: 14,                // не входить ближе к герою (по пути), м — за кадром (обзор ~9,5 м по ширине)
  wakeAt: 150,                // спящие группы (camps) просыпаются все разом
};
// Карта: прямоугольник w×h; walls — прямоугольники-препятствия {x,y,w,h,kind} (левый нижний угол; kind — модель: 'stack' штабель, 'tram' вагон;
// двери и проходы — разрывы между прямоугольниками); stashes — обычные точки ресурса; workshop — дальняя мастерская;
// spawns — откуда входят зомби (край или проём), after — точка открывается с этой секунды рейда; waves — свой график вместо WAVES.
// truck: x,y — центр пикапа; bw×bh — кузов (препятствие, стоит вдоль нижнего края); w×h — зона погрузки вокруг бортов (с центром в x,y).
// camps — спящие группы ходоков {x,y,n}: стоят, пока герой не подойдёт на CAMP_AGGRO, их не ударят или не настанет wakeAt.
// loose — россыпь местного ресурса на земле {x,y,n} (глубже по карте — ранний выход её не берёт).
function tramLine(x, segs){ return segs.map(([y0, y1]) => ({ x, y: y0, w: 3.2, h: y1 - y0, kind: 'tram' })); }
const MAPS = {
  sawmill: {
    name: 'Лесопилка', res: 'wood', uniq: 'disc', w: 40, h: 72,
    hero: { x: 20, y: 13 }, truck: { x: 20, y: 5, w: 8.4, h: 5.6, bw: 5.2, bh: 2.4 },
    stashes: [ { x: 8, y: 27 }, { x: 32, y: 40 } ],
    workshop: { x: 20, y: 64 },
    walls: [ { x: 4, y: 14, w: 10, h: 3 }, { x: 26, y: 14, w: 10, h: 3 }, { x: 14, y: 30, w: 3, h: 12 }, { x: 23, y: 30, w: 3, h: 12 }, { x: 4, y: 50, w: 12, h: 3 }, { x: 24, y: 50, w: 12, h: 3 } ].map(w => Object.assign(w, { kind: 'stack' })),
    spawns: [ { x: 0, y: 36 }, { x: 40, y: 36 }, { x: 20, y: 72 }, { x: 6, y: 72 }, { x: 34, y: 72 }, { x: 0, y: 22, after: 45 }, { x: 40, y: 22, after: 45 } ],
    camps: [ { x: 10, y: 32, n: 3 }, { x: 20, y: 37, n: 4 }, { x: 30, y: 45, n: 3 }, { x: 33, y: 26, n: 2 }, { x: 14, y: 59, n: 3 }, { x: 26, y: 60, n: 3 }, { x: 20, y: 47, n: 3 } ],
    loose: [ { x: 27, y: 45, n: 5 }, { x: 13, y: 46, n: 5 }, { x: 20, y: 56, n: 5 } ],
    arena: { x: 20, y: 46 },        // точка боя для ботов 'hold' и 'kite' (стенд связок)
  },
  // Депо: три линии вагонов вдоль путей (x ≈ 9, 20.4, 31.8), поперечные проходы на y 29–32.5 и 45–48.5, боковые двери — короткие
  // разрывы в линии. Ворота и пикап — снизу; мастерская над вагонами. Обратно две дороги: левый и правый междупутья.
  depot: {
    name: 'Трамвайное депо', res: 'metal', uniq: 'coil', w: 44, h: 72,
    hero: { x: 22, y: 12 }, truck: { x: 22, y: 5, w: 8.4, h: 5.6, bw: 5.2, bh: 2.4 },
    stashes: [ { x: 16, y: 25 }, { x: 40, y: 41 } ],
    workshop: { x: 27, y: 64 },
    walls: [].concat(
      tramLine(9,    [[16, 21], [23.4, 29], [32.5, 45], [48.5, 58]]),
      tramLine(20.4, [[16, 23], [25.4, 29], [32.5, 39], [41.4, 45], [48.5, 58]]),
      tramLine(31.8, [[16, 29], [32.5, 37], [39.4, 45], [48.5, 53], [55.4, 60]])),   // двери — разрывы 2,4 м
    spawns: [ { x: 0, y: 40 }, { x: 44, y: 40 }, { x: 22, y: 72 }, { x: 4, y: 72 }, { x: 40, y: 72 }, { x: 0, y: 22, after: 45 }, { x: 44, y: 22, after: 45 } ],
    camps: [ { x: 16, y: 31, n: 3 }, { x: 5, y: 38, n: 3 }, { x: 27, y: 35, n: 3 }, { x: 39, y: 47, n: 3 }, { x: 16, y: 55, n: 3 }, { x: 22, y: 61, n: 3 }, { x: 35, y: 64, n: 3 } ],
    loose: [ { x: 27, y: 31, n: 5 }, { x: 28, y: 47, n: 5 }, { x: 38, y: 53, n: 5 } ],
    arena: { x: 26, y: 47 },
  },
};
// Постройки фермы. cost — цена; have — сколько ресурса уже лежит у стройки при первом запуске.
// Цены 3A подняты под новую добычу (поход до мастерской ≈ 25 ед.): рама ≈ 1 хороший рейд в депо, второй ряд — к 10–13 мин сеанса.
const BUILDS = {
  bed1: { name: 'Грядка',            cost: { wood: 8 },            have: { wood: 4 } },
  rack: { name: 'Багажная рама',     cost: { metal: 20 } },
  bed2: { name: 'Второй ряд грядки', cost: { wood: 30, metal: 16 }, needs: 'bed1' },
};
// Улучшения за уровень (до конца рейда). max — сколько раз можно взять; needs — предлагается, только если вещь в рюкзаке.
// mul/add — правки R.mods; hero — правки героя (hpMax, heal).
const UPGRADES = [
  { id: 'bat_dmg',    name: 'Тяжёлая бита',    desc: 'Урон биты +25%',                         max: 3, mul: { batDmg: 1.25 } },
  { id: 'bat_speed',  name: 'Быстрый замах',   desc: 'Удары чаще на 15%',                      max: 3, mul: { batCd: 0.85 } },
  { id: 'hero_hp',    name: 'Плотная куртка',  desc: 'Здоровье +25 и лечение на 25',           max: 3, hero: { hpMax: 25, heal: 25 } },
  { id: 'bat_arc',    name: 'Широкий замах',   desc: 'Сектор шире на треть, бита достаёт дальше', max: 2, mul: { batArc: 1.3 }, add: { batRange: 0.4, batHits: 1 } },
  { id: 'bat_heavy',  name: 'Через раз',       desc: 'Сильный удар чаще, отброс +40%',          max: 2, add: { heavyEvery: -1 }, mul: { knock: 1.4 } },
  { id: 'boots',      name: 'Лёгкие сапоги',   desc: 'Скорость бега +10%',                     max: 2, mul: { speed: 1.1 } },
  { id: 'pockets',    name: 'Широкие карманы', desc: 'Радиус подбора +60%',                    max: 2, mul: { pickR: 1.6 } },
  { id: 'hands',      name: 'Ловкие руки',     desc: 'Обыск тайников и мастерской на 35% быстрее', max: 1, mul: { search: 0.65 } },
  { id: 'disc_dmg',   name: 'Острые зубья',    desc: 'Диск: урон +40%',                        max: 3, needs: 'disc', mul: { discDmg: 1.4 } },
  { id: 'disc_range', name: 'Дальний бросок',  desc: 'Диск: летит на 30% дальше и прорезает на 2 зомби больше', max: 2, needs: 'disc', mul: { discRange: 1.3 }, add: { discPierce: 2 } },
  { id: 'disc_cd',    name: 'Быстрая поимка',  desc: 'Диск: бросок сразу после поимки, возврат быстрее', max: 2, needs: 'disc', mul: { discCd: 0.5, discBack: 1.25 } },
  { id: 'nail_rate',  name: 'Скорострел',      desc: 'Гвоздомёт: стреляет на 30% чаще',        max: 2, needs: 'nailgun', mul: { nailCd: 0.7 } },
  { id: 'nail_pierce',name: 'Длинные гвозди',  desc: 'Гвоздомёт: гвоздь прошивает ещё одного, урон +20%', max: 2, needs: 'nailgun', add: { nailPierce: 1 }, mul: { nailDmg: 1.2 } },
  { id: 'coil_range', name: 'Длинная обмотка', desc: 'Катушка: тянет на 40% дальше',           max: 2, needs: 'coil', mul: { coilR: 1.4 } },
  { id: 'coil_spark', name: 'Злая искра',      desc: 'Катушка: искра перескакивает ещё на одного, урон +25%', max: 2, needs: 'coil', add: { sparkChain: 1 }, mul: { sparkDmg: 1.25 } },
  { id: 'lamp_wide',  name: 'Яркая лампа',     desc: 'Фонарь: луч длиннее и шире, замедление сильнее', max: 2, needs: 'lamp', mul: { lampLen: 1.3, lampArc: 1.3 }, add: { lampSlow: 0.12 } },
  { id: 'alarm_long', name: 'Громкий звонок',  desc: 'Будильник: звенит дольше, бросок чаще',  max: 2, needs: 'alarm', mul: { alarmRing: 1.4, alarmCd: 0.75 } },
  { id: 'spring_more',name: 'Тугая пружина',   desc: 'Пружина: соседний снаряд отскакивает ещё раз', max: 2, needs: 'spring', add: { bounce: 1 } },
];
const MODS0 = { batDmg: 1, batCd: 1, batArc: 1, batRange: 0, batHits: 0, heavyEvery: 0, knock: 1, speed: 1, pickR: 1, search: 1,
                discDmg: 1, discRange: 1, discCd: 1, discBack: 1, discPierce: 0,
                nailCd: 1, nailDmg: 1, nailPierce: 0, coilR: 1, sparkChain: 0, sparkDmg: 1, lampLen: 1, lampArc: 1, lampSlow: 0,
                alarmRing: 1, alarmCd: 1, bounce: 0 };

// --- мелочи ---
function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
function lerpTable(tab, t){                        // кусочно-линейная таблица [[t, v], ...]
  if (t <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++) if (t < tab[i][0]){ const a = tab[i - 1], b = tab[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); }
  return tab[tab.length - 1][1];
}
function angWrap(a){ return Math.atan2(Math.sin(a), Math.cos(a)); }
function rndInt(R, lo, hi){ return lo + Math.floor(R.rnd() * (hi - lo + 1)); }

// --- мета: ферма, склад, комплекты (сохраняется оболочкой целиком как JSON) ---
function createMeta(nowMs){
  return fixMeta({
    v: 1,
    store: { wood: 0, metal: 0 },                 // склад
    paid: { bed1: { wood: 4 } },                  // уже внесено в стройки (4 доски лежат у грядки с первого запуска)
    built: { bed1: false, rack: false, bed2: false },
    crops: [],                                    // [{ readyAt }] — по одному на ряд грядки, настенное время; спелое ждёт сбора
    rations: 0,                                   // пайков в кармане (до CFG.POCKET)
    kits: { bat: true, sawyer: false, collector: false },
    kit: 'bat',                                   // выбранный стартовый комплект
    pity: { sawmill: 0, depot: 0 },               // пустых мастерских подряд
    stats: { raids: 0, extracts: 0, deaths: 0 },
    seedCounter: 1,                               // сид следующего рейда
    uniqs: { disc: 0, coil: 0 },                  // сколько раз уник вывезен (верстак показывает найденное)
  });
}
// Достроить недостающие поля (старый сейв, ручной JSON). Возвращает тот же M.
function fixMeta(M){
  M.store = M.store || {}; for (const r in RES) M.store[r] = M.store[r] || 0;
  M.paid = M.paid || {}; M.built = M.built || {}; for (const b in BUILDS) M.built[b] = !!M.built[b];
  M.crops = M.crops || []; M.rations = M.rations || 0;
  M.kits = M.kits || {}; for (const k in KITS) M.kits[k] = !!M.kits[k]; M.kits.bat = true;
  if (!M.kits[M.kit]) M.kit = 'bat';
  M.pity = M.pity || {}; for (const m in MAPS) M.pity[m] = M.pity[m] || 0;
  M.stats = M.stats || {}; for (const s of ['raids', 'extracts', 'deaths']) M.stats[s] = M.stats[s] || 0;
  M.seedCounter = M.seedCounter || 1;
  M.uniqs = M.uniqs || {}; for (const id in ITEMS) if (ITEMS[id].uniq) M.uniqs[id] = M.uniqs[id] || 0;
  return M;
}
function bedRows(M){ return (M.built.bed1 ? 1 : 0) + (M.built.bed2 ? 1 : 0); }
function metaTick(M, nowMs){                      // подсадить недостающие ряды; созревание — сравнение readyAt с nowMs
  const rows = bedRows(M);
  while (M.crops.length < rows) M.crops.push({ readyAt: nowMs + CFG.CROP_MS });
  return M;
}
function ripeCount(M, nowMs){ return M.crops.filter(c => c.readyAt <= nowMs).length; }
function harvest(M, nowMs){                        // пройти по грядке: спелое → в карман (до CFG.POCKET), ряд сажается заново
  let got = 0;
  for (const c of M.crops){ if (c.readyAt <= nowMs && M.rations < CFG.POCKET){ M.rations++; got++; c.readyAt = nowMs + CFG.CROP_MS; } }
  return got;
}
function buildNeed(M, id){                         // сколько ещё не хватает до постройки: { wood, metal }
  const B = BUILDS[id], paid = M.paid[id] || {}, need = {};
  for (const r in B.cost){ const n = B.cost[r] - (paid[r] || 0); if (n > 0) need[r] = n; }
  return need;
}
function canBuild(M, id){
  const B = BUILDS[id]; if (!B || M.built[id]) return false;
  if (B.needs && !M.built[B.needs]) return false;
  const need = buildNeed(M, id);
  for (const r in need) if ((M.store[r] || 0) < need[r]) return false;
  return true;
}
function build(M, id, nowMs){
  if (!canBuild(M, id)) return false;
  const need = buildNeed(M, id);
  for (const r in need){ M.store[r] -= need[r]; }
  M.paid[id] = Object.assign({}, BUILDS[id].cost);
  M.built[id] = true; metaTick(M, nowMs); return true;
}
// Подойти к стройке: со склада перелетает сколько есть (частичный взнос в M.paid).
// → null (нечего внести или стройка недоступна) | { paid:{res:n}, built } — та же форма, что у payBuild в app.js оболочки.
function payBuild(M, id, nowMs){
  const B = BUILDS[id]; if (!B || M.built[id] || (B.needs && !M.built[B.needs])) return null;
  const need = buildNeed(M, id), paid = {}; let any = false;
  for (const r in need){ const k = Math.min(need[r], M.store[r] || 0); if (k > 0){ M.store[r] -= k; M.paid[id] = M.paid[id] || {}; M.paid[id][r] = (M.paid[id][r] || 0) + k; paid[r] = k; any = true; } }
  if (!any) return null;
  if (!Object.keys(buildNeed(M, id)).length){ M.built[id] = true; metaTick(M, nowMs); return { paid, built: true }; }
  return { paid, built: false };
}
// Ближайшая постройка, которой нужен этот ресурс (для карты у ворот), или null.
function nextBuildFor(M, res){
  for (const id in BUILDS){ if (!M.built[id] && BUILDS[id].cost[res] && buildNeed(M, id)[res]) return id; }
  return null;
}
function mapInfo(M, mapId){
  const map = MAPS[mapId], I = ITEMS[map.uniq];
  return { id: mapId, name: map.name, res: map.res, uniq: map.uniq, kit: I.kit, kitOpen: !!M.kits[I.kit], pity: M.pity[mapId] || 0, nextBuild: nextBuildFor(M, map.res) };
}
function selectKit(M, kit){ if (M.kits[kit]){ M.kit = kit; return true; } return false; }

// --- поле путей: сетка проходимости (кэш по карте, стены статичны) и Дейкстра от цели ---
const NAV = {};
const NAV_INF = 0x3fffffff;
function navGrid(mapId){
  if (NAV[mapId]) return NAV[mapId];
  const map = MAPS[mapId], c = CFG.NAV_CELL, cols = Math.ceil(map.w / c), rows = Math.ceil(map.h / c), pad = CFG.NAV_PAD;
  const blocked = new Uint8Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++){
    const x = (i + 0.5) * c, y = (j + 0.5) * c;
    for (const w of mapSolids(map)) if (x > w.x - pad && x < w.x + w.w + pad && y > w.y - pad && y < w.y + w.h + pad){ blocked[j * cols + i] = 1; break; }
  }
  return (NAV[mapId] = { mapId, c, cols, rows, blocked, goals: new Map() });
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
function navGoalField(g, x, y){                    // поле к неподвижной цели (тайник, машина) — считается один раз на карту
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
  if (dk <= 14 || (dk < NAV_INF && dk * 0.1 * g.c <= e * 1.06 + 0.7)){ NAV_OUT.x = ex / e; NAV_OUT.y = ey / e; return NAV_OUT; }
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

// --- рейд ---
// R.phase: 'play' | 'levelup' (ждёт raidCommand upgrade) | 'bagfull' (ждёт raidCommand bag) | 'won' | 'dead'
// opts: { demo, pity, god, noSpawn, items:[id] } — demo (или seed = CFG.DEMO_SEED): уник в первой мастерской; god — без урона; noSpawn — без волн.
function createRaid(M, mapId, seed, opts){
  fixMeta(M);
  const map = MAPS[mapId], rows = CFG.BAG_ROWS + (M.built.rack ? 1 : 0), kit = M.kits[M.kit] ? M.kit : 'bat';
  opts = opts || {};
  const R = {
    mapId, seed, opts, rnd: mulberry32(seed), tick: 0, t: 0, phase: 'play', nextId: 1,
    hero: { x: map.hero.x, y: map.hero.y, vx: 0, vy: 0, face: Math.PI / 2, aim: Math.PI / 2, hp: CFG.HERO_HP, hpMax: CFG.HERO_HP,
            xp: 0, level: 1, xpNext: CFG.XP_BASE, swingAt: -9, swings: 0, hurtAt: -9, rations: M.rations, kit },
    zombies: [],      // { id, type, x, y, face, hp, hpMax, hitAt, atkAt, slow, kx, ky, windAt, spd, idle?, camp? } — idle: спит в группе
    shots: [],        // { id, type:'disc', uid, x, y, vx, vy, phase:'out'|'back', age, path:[[x,y],…] } — path: предсказанная дуга
    pickups: [],      // { id, kind:'xp'|'res'|'item', res|item, n, x, y, vx, vy, bornAt, readyAt, hoverUntil?, from?, ignore?, mag? }
    stashes: map.stashes.map((s, i) => ({ id: i, kind: 'stash', x: s.x, y: s.y, progress: 0, opened: false }))
      .concat([{ id: map.stashes.length, kind: 'workshop', x: map.workshop.x, y: map.workshop.y, progress: 0, opened: false }]),
    truck: { x: map.truck.x, y: map.truck.y, w: map.truck.w, h: map.truck.h, body: truckBody(map), stand: { x: map.truck.x, y: map.truck.y + map.truck.bh / 2 + 0.9 }, progress: 0, inZone: false },
    bag: { cols: CFG.BAG_COLS, rows, items: [] },   // items: { uid, id, n, cells:[row*cols+col], rot, from:'kit'|'raid' }
    upgrades: [],     // взятые id (по порядку)
    choice: null,     // 'levelup': [3 строки UPGRADES]; 'bagfull': { pickup, kind, id, n, fits:false }
    spawnAt: WAVES.first, kills: 0, uniqFound: null,
    incoming: [],     // предупреждённые пачки: { id, kind, x, y, at, n } — тени/звук до входа
    mods: Object.assign({}, MODS0), upLv: {},
    pity: opts.pity != null ? opts.pity : (M.pity[mapId] || 0),
    demo: !!opts.demo || seed === CFG.DEMO_SEED,
    dir: null, nav: navGrid(mapId), navDist: null, navAt: -9,
    stats: { dmgTaken: 0, swings: 0, batHits: 0, discHits: 0, shoves: 0, xp: 0, rationsUsed: 0, spawned: 0, maxZ: 0, killsBy: {}, bagFulls: 0, sparks: 0, finds: 0 },
    lamp: null,       // луч фонаря { uid, x, y, a, len, arc } или null
    alarms: [],       // звенящие будильники (те же объекты, что в shots)
    sparkQ: 0, sparkAt: 0,
    events: [],       // события тика; оболочка забирает и очищает (R.events.length = 0)
    result: null,     // сводка finishRaid (повторный вызов не начисляет второй раз)
  };
  const W = map.waves || WAVES;
  R.dir = { packAt: W.first, loaderAt: W.loaderAt, hordeAt: W.hordeAt, runnersSeen: false };
  R.navDist = new Int32Array(R.nav.cols * R.nav.rows);
  for (const id of KITS[kit].items) bagPut(R, id, 1, 'kit');
  for (const id of (opts.items || [])) bagPut(R, id, 1, 'kit');   // дебаг/сим: стартовые вещи сверх комплекта (в находки не идут)
  if (!opts.noSpawn) for (const l of (map.loose || [])) R.pickups.push({ id: R.nextId++, kind: 'res', res: map.res, n: l.n, x: l.x, y: l.y, bornAt: 0, readyAt: 0, loose: true });
  if (!opts.noSpawn) (map.camps || []).forEach((c, ci) => {
    for (let i = 0; i < c.n; i++){
      const a = i * 2.39996 + R.rnd(), rr = 0.9 * Math.sqrt(i + 0.5);
      const z = spawnZombie(R, 'walker', c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr);
      z.idle = true; z.camp = ci; z.face = R.rnd() * 6.283;
    }
  });
  R.events.length = 0;                             // стартовые группы — часть карты, не «вход»
  return R;
}
function emit(R, type, data){ const e = data || {}; e.type = type; e.t = R.t; R.events.push(e); return e; }

// --- рюкзак ---
function bagUsed(R, skipUid){ const used = new Set(); for (const it of R.bag.items) if (it.uid !== skipUid) for (const c of it.cells) used.add(c); return used; }
function bagFree(R){ return bagUsed(R); }        // каркас: имя сохранено (возвращает занятые клетки)
function shapeCells(B, id, cell, rot){             // клетки фигуры с якорем cell и поворотом rot (0/1) или null
  const shape = RES[id] ? [[0, 0]] : ITEMS[id].shape, cx = cell % B.cols, cy = (cell - cx) / B.cols, out = [];
  for (const [a, b] of shape){ const x = cx + (rot ? b : a), y = cy + (rot ? a : b); if (x < 0 || y < 0 || x >= B.cols || y >= B.rows) return null; out.push(y * B.cols + x); }
  return out;
}
function bagFindSpot(R, id, used){                 // первая подходящая позиция (сначала без поворота) → { cells, rot } | null
  const B = R.bag, total = B.cols * B.rows;
  for (const rot of (ITEMS[id].shape.length > 1 ? [0, 1] : [0]))
    for (let c = 0; c < total; c++){ const cells = shapeCells(B, id, c, rot); if (cells && cells.every(k => !used.has(k))) return { cells, rot }; }
  return null;
}
// Сколько единиц id поместится (ресурс — штук, вещь — 0/1).
function bagRoom(R, id){
  const B = R.bag, used = bagUsed(R), free = B.cols * B.rows - used.size;
  if (RES[id]){ let room = free * CFG.STACK; for (const it of B.items) if (it.id === id) room += CFG.STACK - it.n; return room; }
  if (!ITEMS[id].shape.length) return 1;
  return bagFindSpot(R, id, used) ? 1 : 0;
}
// Положить сколько влезет. → сколько не поместилось (0 — всё).
function bagPut(R, id, n, from){
  const B = R.bag; n = n || 1;
  if (RES[id]){
    for (const it of B.items){ if (it.id === id && it.n < CFG.STACK){ const k = Math.min(n, CFG.STACK - it.n); it.n += k; n -= k; if (!n) return 0; } }
    const used = bagUsed(R), total = B.cols * B.rows;
    for (let c = 0; c < total && n > 0; c++){ if (used.has(c)) continue; const k = Math.min(n, CFG.STACK); B.items.push({ uid: R.nextId++, id, n: k, cells: [c], rot: 0, from: 'raid' }); n -= k; }
    return n;
  }
  if (!ITEMS[id].shape.length) return 0;
  for (; n > 0; n--){ const spot = bagFindSpot(R, id, bagUsed(R)); if (!spot) return n; B.items.push({ uid: R.nextId++, id, n: 1, cells: spot.cells, rot: spot.rot, from: from || 'raid' }); }
  return 0;
}
// Положить целиком или ничего (каркасная сигнатура). → true, если поместилось.
function bagAdd(R, id, n, from){ n = n || 1; if (bagRoom(R, id) < n) return false; bagPut(R, id, n, from); return true; }
function bagHas(R, id){ return R.bag.items.some(it => it.id === id); }
function bagCount(R, id){ let n = 0; for (const it of R.bag.items) if (it.id === id) n += it.n; return n; }
function bagItem(R, uid){ return R.bag.items.find(it => it.uid === uid) || null; }
function bagNeighbors(R, uid){                     // вещи в соседних клетках (по стороне) — для пружины и подсветки
  const B = R.bag, it = bagItem(R, uid); if (!it) return [];
  const near = new Set();
  for (const c of it.cells){ const x = c % B.cols, y = (c - x) / B.cols; for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < B.cols && ny < B.rows) near.add(ny * B.cols + nx); } }
  return B.items.filter(o => o.uid !== uid && o.cells.some(c => near.has(c)));
}
// Переложить вещь: якорь в cell, поворот rot (по умолчанию прежний, затем другой). Одноклеточные соседи меняются местами.
function bagMoveItem(R, uid, cell, rot){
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
              bornAt: R.t, readyAt: R.t + CFG.DROP_READY, ignore: true, from: it.from };
  if (res) p.res = it.id; else p.item = it.id;
  R.pickups.push(p);
  emit(R, 'drop', { uid, id: it.id, n: it.n, pid: p.id, x: p.x, y: p.y });
  return p;
}

// --- зомби, урон ---
function spawnZombie(R, type, x, y){
  const E = ENEMIES[type], W = MAPS[R.mapId].waves || WAVES, hp = Math.round(E.hp * lerpTable(W.hp, R.t));
  const z = { id: R.nextId++, type, x, y, face: 0, hp, hpMax: hp, hitAt: -9, stunAt: -9, atkAt: 0, slow: 0, kx: 0, ky: 0, windAt: 0,
              spd: E.speed * (1 - CFG.Z_SPEED_VAR / 2 + CFG.Z_SPEED_VAR * R.rnd()), shoved: true };
  collideWalls(MAPS[R.mapId], z, E.r);
  R.zombies.push(z); R.stats.spawned++; emit(R, 'spawn', { id: z.id, kind: type, x: z.x, y: z.y }); return z;
}
// Урон и отброс. dx,dy — единичное направление отброса; knock — путь отброса, м.
function damageZombie(R, z, dmg, dx, dy, knock, heavy, src){
  if (z.hp <= 0) return false;
  if (z.dazedUntil > R.t) dmg *= ITEMS.alarm.stats.dazeMul;   // стоит у будильника — режется чище
  const E = ENEMIES[z.type]; z.hp -= dmg; z.hitAt = R.t; if (src !== 'disc') z.stunAt = R.t; if (heavy || knock * E.knockMul >= 1) z.windAt = 0;   // пила режет на ходу, не оглушает
  const v = knock * E.knockMul * CFG.KNOCK_DECAY; z.kx = dx * v; z.ky = dy * v; z.shoved = false;
  const kill = z.hp <= 0;
  const e = emit(R, 'hit', { id: z.id, kind: z.type, x: z.x, y: z.y, dx, dy, dmg, kill, heavy: !!heavy, src });
  if (heavy){ e.stop = CFG.HITSTOP; e.vib = CFG.HIT_VIB; e.shake = CFG.HIT_SHAKE; }
  if (kill){
    R.kills++; if (R.stats.killsBy) R.stats.killsBy[src] = (R.stats.killsBy[src] || 0) + 1;
    // опыт от искры катушка сама не тянет — иначе разряды кормили бы сами себя
    R.pickups.push({ id: R.nextId++, kind: 'xp', n: E.xp, x: z.x, y: z.y, vx: dx * 1.2, vy: dy * 1.2, bornAt: R.t, readyAt: R.t + 0.25, noPull: src === 'spark' || undefined });
    if (z.type === 'loader') dropLoot(R, z.x, z.y, MAPS[R.mapId].res, CFG.LOADER_RES, pickFind(R));
  }
  return kill;
}
function collideWalls(map, p, r){                 // вытолкнуть круг из прямоугольников и границ карты
  for (const w of mapSolids(map)){
    if (p.x < w.x - r || p.x > w.x + w.w + r || p.y < w.y - r || p.y > w.y + w.h + r) continue;
    const nx = Math.max(w.x, Math.min(p.x, w.x + w.w)), ny = Math.max(w.y, Math.min(p.y, w.y + w.h));
    let dx = p.x - nx, dy = p.y - ny; const d = Math.hypot(dx, dy);
    if (d < r && d > 1e-6){ p.x = nx + dx / d * r; p.y = ny + dy / d * r; }
    else if (d <= 1e-6){                           // центр внутри стены — к ближней грани
      const l = p.x - w.x, rr = w.x + w.w - p.x, b = p.y - w.y, t = w.y + w.h - p.y, m = Math.min(l, rr, b, t);
      if (m === l) p.x = w.x - r; else if (m === rr) p.x = w.x + w.w + r; else if (m === b) p.y = w.y - r; else p.y = w.y + w.h + r;
    }
  }
  p.x = Math.max(r, Math.min(map.w - r, p.x)); p.y = Math.max(r, Math.min(map.h - r, p.y));
}
// Твёрдое на карте: стены и кузов пикапа (кэш на объекте карты).
function truckBody(map){ const T = map.truck; return { x: T.x - T.bw / 2, y: T.y - T.bh / 2, w: T.bw, h: T.bh, kind: 'truck' }; }
function mapSolids(map){ return map._solids || (map._solids = map.walls.concat([truckBody(map)])); }
function inWall(map, x, y){ for (const w of mapSolids(map)) if (x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h) return true; return false; }

// --- волны ---
function pickSpawn(R){
  const map = MAPS[R.mapId], W = map.waves || WAVES, g = R.nav, cand = [];
  let sum = 0;
  for (const s of map.spawns){
    if ((s.after || 0) > R.t) continue;
    const d = R.navDist[navCell(g, s.x, s.y)] * 0.1 * g.c;
    const w = d < W.minDist ? 0.04 : d > 48 ? 0.4 : 1; cand.push([s, w]); sum += w;
  }
  let r = R.rnd() * sum;
  for (const [s, w] of cand){ r -= w; if (r <= 0) return s; }
  return cand[cand.length - 1][0];
}
function schedulePack(R, kind, kinds, lead, at){
  const s = pickSpawn(R), H = R.hero;
  const P = { id: R.nextId++, kind, kinds, x: s.x, y: s.y, at: at != null ? at : R.t + lead, n: kinds.length };
  R.incoming.push(P);
  emit(R, 'warn', { kind, zkind: kinds.includes('loader') ? 'loader' : kinds.includes('runner') ? 'runner' : 'walker', n: P.n, x: s.x, y: s.y,
                    dir: Math.atan2(s.y - H.y, s.x - H.x), lead: P.at - R.t, at: P.at, pid: P.id });
  return P;
}
function spawnPack(R, P){
  const map = MAPS[R.mapId];
  for (let i = 0; i < P.kinds.length; i++){
    if (R.zombies.length >= CFG.Z_MAX) break;
    const a = i * 2.39996 + R.rnd() * 0.5, rr = CFG.SPAWN_SPREAD * Math.sqrt(i + R.rnd());
    let x = clamp(P.x + Math.cos(a) * rr, 0.5, map.w - 0.5), y = clamp(P.y + Math.sin(a) * rr, 0.5, map.h - 0.5);
    if (inWall(map, x, y)){ x = P.x; y = P.y; }
    spawnZombie(R, P.kinds[i], x, y);
  }
}
function directorTick(R){
  if (R.opts.noSpawn) return;
  const W = MAPS[R.mapId].waves || WAVES, D = R.dir, t = R.t;
  if (t >= D.packAt){
    const n = Math.max(1, Math.round(lerpTable(W.size, t) * (0.8 + 0.4 * R.rnd())));
    const share = t >= W.runnersAt ? lerpTable(W.runner, t) : 0, kinds = [];
    for (let i = 0; i < n; i++) kinds.push(R.rnd() < share ? 'runner' : 'walker');
    const firstRun = !D.runnersSeen && kinds.includes('runner'); if (firstRun) D.runnersSeen = true;
    schedulePack(R, firstRun ? 'runner' : 'pack', kinds, firstRun ? CFG.WARN_LEAD_BIG : CFG.WARN_LEAD);
    D.packAt = t + lerpTable(W.every, t) * (0.85 + 0.3 * R.rnd()); R.spawnAt = D.packAt;
  }
  if (t >= D.loaderAt - CFG.WARN_LEAD_BIG){
    schedulePack(R, 'loader', ['loader'], 0, D.loaderAt); D.loaderAt += W.loaderEvery;
  }
  if (t >= D.hordeAt - CFG.WARN_LEAD_BIG){
    const n = Math.round(lerpTable(W.size, t) * W.hordeMul), share = lerpTable(W.runner, t), kinds = [];
    for (let i = 0; i < n; i++) kinds.push(R.rnd() < share ? 'runner' : 'walker');
    schedulePack(R, 'horde', kinds, 0, D.hordeAt); D.hordeAt += W.hordeEvery;
  }
  if (R.incoming.length){
    for (const P of R.incoming) if (P.at <= t){ spawnPack(R, P); P.done = true; }
    R.incoming = R.incoming.filter(P => !P.done);
  }
}
// Дебаг: пачка сразу (у точки x,y или у выбранного входа). Для хука spawnHorde.
function debugSpawn(R, type, n, x, y){
  const kinds = []; for (let i = 0; i < (n || 1); i++) kinds.push(type || 'walker');
  if (x == null){ const s = pickSpawn(R); x = s.x; y = s.y; }
  spawnPack(R, { kinds, x, y });
}

// --- зомби: шаг, расталкивание ---
function zombiesTick(R){
  const dt = CFG.DT, H = R.hero, g = R.nav, dist = R.navDist, kf = Math.exp(-CFG.KNOCK_DECAY * dt);
  const W = MAPS[R.mapId].waves || WAVES;
  R.alarms = R.shots.filter(s => s.type === 'alarm' && s.phase === 'ring');
  if (R.campsAwake !== true && R.t >= W.wakeAt){ R.campsAwake = true; for (const z of R.zombies) if (z.idle) wakeZombie(R, z); }
  for (const z of R.zombies){
    const E = ENEMIES[z.type];
    if (z.idle){
      if (z.hitAt > 0 || Math.hypot(H.x - z.x, H.y - z.y) < CFG.CAMP_AGGRO) wakeCamp(R, z.camp);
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
    if (R.alarms.length && d > reach + 1){            // будильник: идут к звону, у самого будильника стоят
      let al = null, ad = 1e9; for (const s of R.alarms){ const q = Math.hypot(s.x - z.x, s.y - z.y); if (q < s.r && q < ad){ ad = q; al = s; } }
      if (al){
        if (ad < ITEMS.alarm.stats.daze){ z.dazedUntil = R.t + 0.25; continue; }
        const sp = z.spd * (1 - (z.slow || 0)); z.x += (al.x - z.x) / ad * sp * dt; z.y += (al.y - z.y) / ad * sp * dt; z.face = Math.atan2(al.y - z.y, al.x - z.x); continue;
      }
    }
    if (d < reach && R.t >= z.atkAt){ z.windAt = R.t; emit(R, 'zAttack', { id: z.id, kind: z.type }); continue; }
    if (d < E.r + CFG.HERO_R + 0.05) continue;      // вплотную — ждёт кулдауна
    const v = navDir(g, dist, z.x, z.y, H.x, H.y), sp = z.spd * (1 - (z.slow || 0));
    z.x += v.x * sp * dt; z.y += v.y * sp * dt; z.face = Math.atan2(v.y, v.x);
  }
}
function wakeZombie(R, z){ z.idle = false; emit(R, 'wake', { id: z.id, camp: z.camp }); }
function wakeCamp(R, ci){ for (const o of R.zombies) if (o.idle && o.camp === ci) wakeZombie(R, o); }
function hurtHero(R, dmg, z){
  const H = R.hero; if (R.opts.god) return;
  H.hp -= dmg; H.hurtAt = R.t; R.stats.dmgTaken += dmg;
  emit(R, 'heroHurt', { dmg, by: z.type, id: z.id, hp: H.hp, dx: H.x - z.x, dy: H.y - z.y });
}
const SEP_GRID = new Map();
function separate(R){                              // расталкивание тел (и герой), передача толчка соседу
  const Z = R.zombies, n = Z.length, H = R.hero, cs = 1.8, G = SEP_GRID;
  G.clear();
  for (let i = 0; i < n; i++){ const z = Z[i], k = Math.floor(z.x / cs) + Math.floor(z.y / cs) * 64; let a = G.get(k); if (!a){ a = []; G.set(k, a); } a.push(i); }
  for (let i = 0; i < n; i++){
    const a = Z[i], cx = Math.floor(a.x / cs), cy = Math.floor(a.y / cs);
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++){
      const list = G.get(cx + ox + (cy + oy) * 64); if (!list) continue;
      for (const j of list) if (j > i) pushPair(R, a, Z[j]);
    }
  }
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

// --- бита ---
function batTick(R){
  const H = R.hero, m = R.mods, cd = CFG.BAT_CD * m.batCd, range = CFG.BAT_RANGE + m.batRange;
  if (R.t - H.swingAt < cd) return;
  let near = null, nearD = 1e9;
  for (const z of R.zombies){ const d = Math.hypot(z.x - H.x, z.y - H.y) - ENEMIES[z.type].r; if (d < nearD){ nearD = d; near = z; } }
  if (!near || nearD > range) return;
  H.swingAt = R.t; H.swings++; R.stats.swings++; H.aim = Math.atan2(near.y - H.y, near.x - H.x);
  const every = Math.max(2, CFG.BAT_HEAVY_EVERY + m.heavyEvery), heavy = H.swings % every === 0, arc = CFG.BAT_ARC * m.batArc;
  const hitList = [];
  for (const z of R.zombies){
    const dx = z.x - H.x, dy = z.y - H.y, d = Math.hypot(dx, dy) || 1e-6;
    if (d - ENEMIES[z.type].r > range) continue;
    if (z !== near && Math.abs(angWrap(Math.atan2(dy, dx) - H.aim)) > arc / 2) continue;
    hitList.push([d, z, dx / d, dy / d]);
  }
  hitList.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id);
  const maxHits = CFG.BAT_MAX_HITS + m.batHits + (heavy ? 1 : 0), dmg = CFG.BAT_DMG * m.batDmg * (heavy ? CFG.BAT_HEAVY_DMG : 1), knock = (heavy ? CFG.BAT_HEAVY_KNOCK : CFG.BAT_KNOCK) * m.knock;
  let hits = 0;
  for (const [, z, dx, dy] of hitList.slice(0, maxHits)){ damageZombie(R, z, dmg, dx, dy, knock, heavy, 'bat'); hits++; }
  R.stats.batHits += hits;
  const e = emit(R, 'swing', { aim: H.aim, heavy, hits, arc, range, target: near.id });
  if (heavy && hits){ e.stop = CFG.HITSTOP; e.vib = CFG.HIT_VIB; e.shake = CFG.HIT_SHAKE; }
}

// --- вещи в рейде: EQUIP[id](R, bagItem) вызывается каждый тик, пока вещь в рюкзаке ---
const EQUIP = { disc: discTick, nailgun: nailTick, coil: coilTick, lamp: lampTick, alarm: alarmTick };   // пружина и шайба — пассивные
// Движение диска (чистая функция: та же для полёта и для предсказанной дуги). → 'turn' | 'catch' | null
function discMove(s, hx, hy, dt, S, m){
  s.age += dt;
  if (s.phase === 'out'){
    s.vx += s.ax * dt; s.vy += s.ay * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.vx * s.dx + s.vy * s.dy <= 0){           // остановился — разворот, боковая закрутка даёт дугу
      s.phase = 'back'; s.vx = -s.dy * S.curl * s.spin; s.vy = s.dx * S.curl * s.spin; return 'turn';
    }
    return null;
  }
  const ex = hx - s.x, ey = hy - s.y, e = Math.hypot(ex, ey) || 1e-6, vb = S.back * m.discBack, k = Math.min(1, S.steer * dt);
  s.vx += (ex / e * vb - s.vx) * k; s.vy += (ey / e * vb - s.vy) * k;
  s.x += s.vx * dt; s.y += s.vy * dt;
  if (Math.hypot(hx - s.x, hy - s.y) < S.catchR || s.age > S.maxAge) return 'catch';
  return null;
}
function discAim(R, range, x, y, skip){            // направление от (x,y) (по умолчанию от героя), где на линии броска больше всего зомби
  const H = R.hero, near = []; if (x == null){ x = H.x; y = H.y; }
  for (const z of R.zombies){ if (z.idle || (skip && skip[z.id])) continue; const d = Math.hypot(z.x - x, z.y - y); if (d < range) near.push([d, z]); }   // спящих не будит
  if (!near.length) return null;
  near.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id);
  let best = null, bestS = -1;
  for (const [d, t] of near.slice(0, 10)){
    const ux = (t.x - x) / (d || 1), uy = (t.y - y) / (d || 1); let cnt = 0, far = 0;
    for (const [, z] of near){ const px = z.x - x, py = z.y - y, along = px * ux + py * uy; if (along < 0 || along > range) continue; if (Math.abs(px * uy - py * ux) < 0.7 + ENEMIES[z.type].r){ cnt++; if (along > far) far = along; } }
    const sc = cnt - d * 0.02; if (sc > bestS){ bestS = sc; best = { x: ux, y: uy, n: cnt, far: Math.max(far, d) }; }
  }
  return best;
}
function discBounce(R, s, S){                       // отскок диска к самой плотной линии от его точки → true, если было куда
  const t = discAim(R, S.bounceRange, s.x, s.y, s.hits); if (!t) return false;
  const ux = t.x, uy = t.y, v0 = S.speed * S.bounceV, A = v0 * v0 / (2 * Math.max(t.far + 1, 3));
  s.phase = 'out'; s.vx = ux * v0; s.vy = uy * v0; s.ax = -ux * A; s.ay = -uy * A; s.dx = ux; s.dy = uy; s.bounce--; s.nHit = 0; s.age = Math.min(s.age, 1.5);
  emit(R, 'bounce', { id: s.id, src: 'disc', x: s.x, y: s.y, n: t.n });
  return true;
}
function discTick(R, it){
  const S = ITEMS.disc.stats, m = R.mods, H = R.hero, dt = CFG.DT;
  let s = null; for (const x of R.shots) if (x.uid === it.uid){ s = x; break; }
  if (!s){
    if (R.t < (it.readyAt || 0)) return;
    const range = S.range * m.discRange, aim = discAim(R, range); if (!aim) return;
    const v0 = S.speed * Math.sqrt(m.discRange), A = v0 * v0 / (2 * range);
    it.spin = -(it.spin || -1);
    s = { id: R.nextId++, type: 'disc', uid: it.uid, x: H.x, y: H.y, vx: aim.x * v0, vy: aim.y * v0, ax: -aim.x * A, ay: -aim.y * A, dx: aim.x, dy: aim.y,
          spin: it.spin, phase: 'out', age: 0, hits: {}, path: [], bounce: springBounces(R, it.uid) };
    R.shots.push(s);
    emit(R, 'discThrow', { id: s.id, uid: it.uid, x: H.x, y: H.y, aim: Math.atan2(aim.y, aim.x), n: aim.n });
  }
  let res = discMove(s, H.x, H.y, dt, S, m);
  if (res === 'turn' && s.bounce > 0 && discBounce(R, s, S)) res = null;   // пружина: вместо возврата — отскок
  if (res === 'turn'){ s.hits = {}; s.nHit = 0; emit(R, 'discReturn', { id: s.id, x: s.x, y: s.y }); }
  if (res === 'catch'){
    s.dead = true; it.readyAt = R.t + S.cd * m.discCd;
    emit(R, 'discCatch', { id: s.id, uid: it.uid, x: H.x, y: H.y }); return;
  }
  if (s.phase === 'out' && inWall(MAPS[R.mapId], s.x, s.y)){   // в штабель — сразу назад (обратно летит поверх)
    s.phase = 'back'; s.vx = -s.vx * 0.3; s.vy = -s.vy * 0.3; s.hits = {}; s.nHit = 0; emit(R, 'discReturn', { id: s.id, x: s.x, y: s.y, wall: true });
  }
  const sp = Math.hypot(s.vx, s.vy) || 1, pierce = S.pierce + (m.discPierce || 0);
  for (const z of R.zombies){
    if (s.nHit >= pierce) break;
    if (z.hp <= 0 || s.hits[z.id]) continue;
    const E = ENEMIES[z.type]; if (Math.abs(z.x - s.x) > 1.5 || Math.abs(z.y - s.y) > 1.5) continue;
    if (Math.hypot(z.x - s.x, z.y - s.y) < S.hitR + E.r){
      s.hits[z.id] = 1; if (!(z.dazedUntil > R.t)) s.nHit = (s.nHit || 0) + 1; R.stats.discHits++;   // стоящих у будильника режет, не тормозя
      damageZombie(R, z, S.dmg * m.discDmg, s.vx / sp, s.vy / sp, S.knock, false, 'disc');
    }
  }
  if (s.phase === 'out' && s.nHit >= pierce && s.bounce > 0) discBounce(R, s, S);   // пружина: застрял в ряду — отскок к следующему
  if (R.tick % 3 === 0) s.path = discPredict(s, H.x, H.y, S, m);
}
function discPredict(s, hx, hy, S, m){             // дуга вперёд (герой стоит): точки каждые 2 тика, до поимки
  const p = { x: s.x, y: s.y, vx: s.vx, vy: s.vy, ax: s.ax, ay: s.ay, dx: s.dx, dy: s.dy, spin: s.spin, phase: s.phase, age: s.age }, out = [[s.x, s.y]];
  for (let i = 0; i < 120; i++){
    const r = discMove(p, hx, hy, CFG.DT, S, m);
    if (i % 2 === 1) out.push([p.x, p.y]);
    if (r === 'catch') { out.push([hx, hy]); break; }
  }
  return out;
}

// --- находки и катушка ---
function nearestZombie(R, x, y, maxD, skip){
  let best = null, bd = maxD;
  for (const z of R.zombies){ if (z.idle || z.hp <= 0 || (skip && skip[z.id])) continue; const d = Math.hypot(z.x - x, z.y - y); if (d < bd){ bd = d; best = z; } }
  return best;
}
function springBounces(R, uid){                      // отскоков у снаряда вещи uid: по пружине на соседа (+ улучшение «Тугая пружина»)
  const n = bagNeighbors(R, uid).filter(o => o.id === 'spring').length;
  return n ? n + R.mods.bounce : 0;
}
function nailTick(R, it){
  const S = ITEMS.nailgun.stats, m = R.mods, H = R.hero;
  if (R.t < (it.readyAt || 0)) return;
  const z = nearestZombie(R, H.x, H.y, S.range); if (!z) return;
  const d = Math.hypot(z.x - H.x, z.y - H.y) || 1, ux = (z.x - H.x) / d, uy = (z.y - H.y) / d;
  it.readyAt = R.t + S.cd * m.nailCd;
  const s = { id: R.nextId++, type: 'nail', uid: it.uid, x: H.x, y: H.y, vx: ux * S.speed, vy: uy * S.speed, age: 0, ttl: S.ttl,
              pierce: S.pierce + m.nailPierce, bounce: springBounces(R, it.uid), hits: {} };
  R.shots.push(s);
  emit(R, 'nailFire', { id: s.id, uid: it.uid, x: H.x, y: H.y, aim: Math.atan2(uy, ux) });
}
function coilR(R, it){ return ITEMS.coil.stats.r * pickMul(R) * R.mods.coilR * (bagNeighbors(R, it.uid).some(o => o.id === 'washer') ? ITEMS.washer.stats.coilR : 1); }
function coilTick(R, it){
  const S = ITEMS.coil.stats, H = R.hero, r = coilR(R, it), pr = CFG.PICK_R * pickMul(R);
  for (const p of R.pickups){
    if (p.pull || p.dead || p.ignore || p.noPull || R.t < (p.readyAt || 0)) continue;
    if (p.kind === 'xp' && p.mag) continue;
    const d = Math.hypot(p.x - H.x, p.y - H.y);
    if (d < r && d > (p.kind === 'xp' ? S.minR : pr)){ p.pull = it.uid; }
  }
  // разряды: не чаще S.cd, очередь не длиннее S.queue
  if (R.sparkQ > 0 && R.t >= (R.sparkAt || 0)){
    R.sparkQ--; R.sparkAt = R.t + S.cd;
    const z = nearestZombie(R, H.x, H.y, S.sparkR); if (!z) return;
    const chain = [[H.x, H.y]], hit = {}; let cur = z, n = 1 + R.mods.sparkChain + (bagNeighbors(R, it.uid).some(o => o.id === 'washer') ? ITEMS.washer.stats.chain : 0);
    while (cur && n-- > 0){
      hit[cur.id] = 1; chain.push([cur.x, cur.y]);
      const px = cur.x, py = cur.y, dx = cur.x - H.x, dy = cur.y - H.y, dl = Math.hypot(dx, dy) || 1;
      const kill = damageZombie(R, cur, S.dmg * R.mods.sparkDmg, dx / dl, dy / dl, 0.25, false, 'spark');
      R.stats.sparks++;
      emit(R, 'spark', { id: cur.id, x: H.x, y: H.y, tx: px, ty: py, kill });
      cur = nearestZombie(R, px, py, S.chainR, hit);
    }
    R.shots.push({ id: R.nextId++, type: 'spark', uid: it.uid, x: H.x, y: H.y, tx: z.x, ty: z.y, chain, age: 0, ttl: 0.18 });
  }
}
function sparkQueue(R){ if (!bagHas(R, 'coil')) return; R.sparkQ = Math.min(ITEMS.coil.stats.queue, (R.sparkQ || 0) + 1); }
function lampTick(R, it){
  const S = ITEMS.lamp.stats, m = R.mods, H = R.hero, len = S.len * m.lampLen, arc = S.arc * m.lampArc, slow = Math.min(0.8, S.slow + m.lampSlow);
  R.lamp = { uid: it.uid, x: H.x, y: H.y, a: H.face, len, arc };
  for (const z of R.zombies){
    const dx = z.x - H.x, dy = z.y - H.y, d = Math.hypot(dx, dy);
    if (d < len && Math.abs(angWrap(Math.atan2(dy, dx) - H.face)) < arc / 2) z.slow = Math.max(z.slow || 0, slow);
  }
}
function alarmTick(R, it){
  const S = ITEMS.alarm.stats, m = R.mods, H = R.hero, map = MAPS[R.mapId];
  if (R.t < (it.readyAt || 0) || R.shots.some(s => s.uid === it.uid)) return;
  let n = 0, cx = 0, cy = 0;
  for (const z of R.zombies){ if (z.idle) continue; const d = Math.hypot(z.x - H.x, z.y - H.y); if (d < S.near + 2){ cx += z.x; cy += z.y; if (d < S.near) n++; } }
  if (n < S.need) return;
  const all = R.zombies.filter(z => !z.idle && Math.hypot(z.x - H.x, z.y - H.y) < S.near + 2).length;
  cx /= all; cy /= all;
  let ux = cx - H.x, uy = cy - H.y; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
  let dist = S.throw, tx = H.x + ux * dist, ty = H.y + uy * dist;
  while (dist > 1 && (inWall(map, tx, ty) || tx < 0.5 || ty < 0.5 || tx > map.w - 0.5 || ty > map.h - 0.5)){ dist -= 0.5; tx = H.x + ux * dist; ty = H.y + uy * dist; }
  const s = { id: R.nextId++, type: 'alarm', uid: it.uid, x: H.x, y: H.y, sx: H.x, sy: H.y, tx, ty, phase: 'fly', age: 0, fly: S.fly, until: 0, r: S.r };
  R.shots.push(s);
  emit(R, 'alarmThrow', { id: s.id, uid: it.uid, x: H.x, y: H.y, tx, ty });
}
// Полёт и попадания снарядов, кроме диска (у диска своя функция): гвоздь, искра, будильник.
function shotsTick(R){
  const dt = CFG.DT, map = MAPS[R.mapId];
  for (const s of R.shots){
    if (s.dead || s.type === 'disc') continue;
    s.age += dt;
    if (s.type === 'spark'){ if (s.age > s.ttl) s.dead = true; continue; }
    if (s.type === 'alarm'){
      if (s.phase === 'fly'){
        const k = Math.min(1, s.age / s.fly); s.x = s.sx + (s.tx - s.sx) * k; s.y = s.sy + (s.ty - s.sy) * k; s.z = Math.sin(k * Math.PI) * 1.6;
        if (k >= 1){ s.phase = 'ring'; s.z = 0; s.until = R.t + ITEMS.alarm.stats.ring * R.mods.alarmRing; emit(R, 'alarmRing', { id: s.id, x: s.x, y: s.y, until: s.until, r: s.r }); }
      } else if (R.t >= s.until){
        s.dead = true; const it = bagItem(R, s.uid); if (it) it.readyAt = R.t + ITEMS.alarm.stats.cd * R.mods.alarmCd;
        emit(R, 'alarmEnd', { id: s.id, x: s.x, y: s.y });
      }
      continue;
    }
    if (s.type === 'nail'){
      const S = ITEMS.nailgun.stats;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.age > s.ttl || inWall(map, s.x, s.y) || s.x < 0 || s.y < 0 || s.x > map.w || s.y > map.h){ s.dead = true; continue; }
      for (const z of R.zombies){
        if (z.hp <= 0 || s.hits[z.id] || Math.abs(z.x - s.x) > 1.3 || Math.abs(z.y - s.y) > 1.3) continue;
        if (Math.hypot(z.x - s.x, z.y - s.y) > S.hitR + ENEMIES[z.type].r) continue;
        s.hits[z.id] = 1; const sp = Math.hypot(s.vx, s.vy) || 1;
        damageZombie(R, z, S.dmg * R.mods.nailDmg, s.vx / sp, s.vy / sp, S.knock, false, 'nail');
        if (s.bounce > 0){
          const t = nearestZombie(R, s.x, s.y, S.bounceR, s.hits);
          if (t){ const d = Math.hypot(t.x - s.x, t.y - s.y) || 1; s.vx = (t.x - s.x) / d * S.speed; s.vy = (t.y - s.y) / d * S.speed; s.age = 0; s.bounce--;
                  emit(R, 'bounce', { id: s.id, src: 'nail', x: s.x, y: s.y, to: t.id }); break; }
        }
        if (s.pierce > 0){ s.pierce--; continue; }
        s.dead = true; break;
      }
    }
  }
}
// Кому из соседей по рюкзаку вещь uid даёт эффект (подсветка при перекладке) → [uid]
function bagAffects(R, uid){
  const it = bagItem(R, uid), A = it && ITEMS[it.id] && ITEMS[it.id].affects; if (!A) return [];
  return bagNeighbors(R, uid).filter(o => ITEMS[o.id] && (A === 'proj' ? ITEMS[o.id].proj : A.includes(o.id))).map(o => o.uid);
}
// Обратное: какие соседи дают эффект вещи uid → [uid]
function bagAffectedBy(R, uid){ return bagNeighbors(R, uid).filter(o => bagAffects(R, o.uid).includes(uid)).map(o => o.uid); }

// --- подбор ---
function pickMul(R){ return R.mods.pickR * (bagHas(R, 'washer') ? ITEMS.washer.stats.pickR : 1); }
function pickupsTick(R){
  const H = R.hero, dt = CFG.DT, pm = pickMul(R), pr = CFG.PICK_R * pm, mr = CFG.MAGNET_R * pm, damp = Math.exp(-6 * dt);
  for (const p of R.pickups){
    if (p.dead) continue;
    if (p.pull){                                     // катушка тянет: летит к герою по прямой
      const d0 = Math.hypot(H.x - p.x, H.y - p.y), k = Math.min(1, ITEMS.coil.stats.speed * dt / (d0 || 1));
      p.x += (H.x - p.x) * k; p.y += (H.y - p.y) * k; p.vx = 0; p.vy = 0;
    } else if (p.vx || p.vy){ p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= damp; p.vy *= damp; if (Math.abs(p.vx) + Math.abs(p.vy) < 0.05){ p.vx = 0; p.vy = 0; } }
    const d = Math.hypot(p.x - H.x, p.y - H.y);
    if (p.ignore && d > pr + CFG.IGNORE_AWAY) p.ignore = false;
    if (R.t < (p.readyAt || 0)) continue;
    if (p.kind === 'xp'){
      if (!p.mag && d < mr) p.mag = true;
      if (p.mag){
        const k = Math.min(1, CFG.MAGNET_SPEED * dt / (d || 1)); p.x += (H.x - p.x) * k; p.y += (H.y - p.y) * k; p.vx = 0; p.vy = 0;
        if (Math.hypot(p.x - H.x, p.y - H.y) < CFG.XP_TAKE_R){ H.xp += p.n; R.stats.xp += p.n; p.dead = true; emit(R, 'pickup', { kind: 'xp', n: p.n, pid: p.id, pulled: !!p.pull }); if (p.pull) sparkQueue(R); }
      }
      continue;
    }
    if (p.ignore || d > pr) continue;
    const pulled = p.pull;
    if (!tryPickup(R, p)){ p.pull = false; break; }   // рюкзак полон → фаза bagfull
    if (pulled) sparkQueue(R);
  }
  R.pickups = R.pickups.filter(p => !p.dead);
}
// Положить находку. → true, если всё влезло; иначе фаза bagfull с выбором.
function tryPickup(R, p){
  const id = p.res || p.item, room = bagRoom(R, id);
  if (p.kind === 'res'){
    const k = Math.min(room, p.n);
    if (k > 0){ bagPut(R, id, k); p.n -= k; emit(R, 'pickup', { kind: 'res', id, n: k, pid: p.id, left: p.n }); }
    if (!p.n){ p.dead = true; return true; }
  } else if (room > 0){
    bagPut(R, id, 1, p.from || 'raid'); p.dead = true; if (FINDS[id] && p.from !== 'kit') R.stats.finds++;
    const it = R.bag.items[R.bag.items.length - 1];
    emit(R, 'pickup', { kind: 'item', id, n: 1, pid: p.id, uid: it.uid }); return true;
  }
  R.phase = 'bagfull'; R.stats.bagFulls++;
  R.choice = { pickup: p, kind: p.kind, id, n: p.n || 1, fits: false, cells: RES[id] ? 1 : ITEMS[id].cells };
  emit(R, 'bagFull', { pid: p.id, kind: p.kind, id, n: p.n || 1 });
  return false;
}
function levelCheck(R){
  const H = R.hero;
  if (R.phase !== 'play' || H.xp < H.xpNext) return;
  H.xp -= H.xpNext; H.level++; H.xpNext = Math.round(CFG.XP_BASE * Math.pow(CFG.XP_GROW, H.level - 1));
  R.phase = 'levelup'; R.choice = rollUpgrades(R); emit(R, 'levelup', { level: H.level, choice: R.choice.map(u => u.id) });
}
function upgradeOk(R, u){ return (R.upLv[u.id] || 0) < (u.max || 1) && (!u.needs || bagHas(R, u.needs)); }
function rollUpgrades(R){                          // 3 разных; улучшения собранных вещей вдвое вероятнее
  const pool = UPGRADES.filter(u => upgradeOk(R, u)), out = [];
  while (out.length < 3 && pool.length){
    let sum = 0; for (const u of pool) sum += u.needs ? 2 : 1;
    let r = R.rnd() * sum, k = 0;
    for (; k < pool.length - 1; k++){ r -= pool[k].needs ? 2 : 1; if (r <= 0) break; }
    out.push(pool[k]); pool.splice(k, 1);
  }
  return out;
}
function applyUpgrade(R, u){
  R.upgrades.push(u.id); R.upLv[u.id] = (R.upLv[u.id] || 0) + 1;
  if (u.mul) for (const k in u.mul) R.mods[k] *= u.mul[k];
  if (u.add) for (const k in u.add) R.mods[k] += u.add[k];
  if (u.hero){ const H = R.hero; if (u.hero.hpMax){ H.hpMax += u.hero.hpMax; } if (u.hero.heal) H.hp = Math.min(H.hpMax, H.hp + u.hero.heal); }
}

// --- тайники и пикап ---
function stashesTick(R){
  const H = R.hero, map = MAPS[R.mapId], dt = CFG.DT;
  for (const s of R.stashes){
    if (s.opened) continue;
    const inR = Math.hypot(s.x - H.x, s.y - H.y) < CFG.STASH_R, need = (s.kind === 'workshop' ? CFG.WORKSHOP_TIME : CFG.STASH_TIME) * R.mods.search;
    if (!inR){ if (s.progress > 0){ s.progress = 0; emit(R, 'stashCancel', { id: s.id, kind: s.kind }); } continue; }
    if (s.progress === 0){
      emit(R, 'stashStart', { id: s.id, kind: s.kind, time: need });
      if (s.kind === 'workshop' && !R.noiseDone) workshopNoise(R, s);
    }
    s.progress += dt / need;
    if (s.progress >= 1) openStash(R, s, map);
  }
}
// Станок шумит: просыпаются группы рядом, с тыла идёт орда (раз за рейд, с предупреждением).
function workshopNoise(R, s){
  const W = MAPS[R.mapId].waves || WAVES; R.noiseDone = true;
  for (const z of R.zombies) if (z.idle && Math.hypot(z.x - s.x, z.y - s.y) < CFG.NOISE_WAKE_R) wakeCamp(R, z.camp);
  const n = Math.round(lerpTable(W.size, R.t) * CFG.NOISE_HORDE), share = CFG.NOISE_RUNNERS, kinds = [];
  for (let i = 0; i < n; i++) kinds.push(R.rnd() < share ? 'runner' : 'walker');
  schedulePack(R, 'horde', kinds, CFG.NOISE_LEAD).noise = true;
}
function pickFind(R){
  let sum = 0; for (const id in FINDS) sum += FINDS[id];
  let r = R.rnd() * sum; for (const id in FINDS){ r -= FINDS[id]; if (r <= 0) return id; }
  return 'nailgun';
}
function dropLoot(R, x, y, res, n, item){
  const a = R.rnd() * 6.283;
  if (n) R.pickups.push({ id: R.nextId++, kind: 'res', res, n, x, y, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, bornAt: R.t, readyAt: R.t + CFG.DROP_READY });
  if (item) R.pickups.push({ id: R.nextId++, kind: 'item', item, n: 1, x, y, vx: -Math.cos(a) * 3, vy: -Math.sin(a) * 3, bornAt: R.t,
                             hoverUntil: R.t + CFG.FIND_HOVER, readyAt: R.t + CFG.FIND_HOVER + 0.1, from: 'raid' });
  emit(R, 'loot', { x, y, res, n, item });
}
function openStash(R, s, map){
  const H = R.hero; s.opened = true; s.progress = 1;
  const range = s.kind === 'workshop' ? CFG.WORKSHOP_N : CFG.STASH_N, n = rndInt(R, range[0], range[1]);
  const a = Math.atan2(H.y - s.y, H.x - s.x);           // выскакивает в сторону героя
  R.pickups.push({ id: R.nextId++, kind: 'res', res: map.res, n, x: s.x, y: s.y, vx: Math.cos(a) * 6, vy: Math.sin(a) * 6, bornAt: R.t, readyAt: R.t + CFG.DROP_READY });
  let uniq = null;
  if (s.kind === 'workshop' && !R.uniqRolled){
    R.uniqRolled = true;
    const roll = R.rnd();
    if (R.demo || R.pity >= CFG.UNIQ_PITY || roll < CFG.UNIQ_CHANCE){
      uniq = map.uniq; R.uniqFound = uniq;
      const b = a + 0.9;
      R.pickups.push({ id: R.nextId++, kind: 'item', item: uniq, n: 1, x: s.x, y: s.y, vx: Math.cos(b) * 3.5, vy: Math.sin(b) * 3.5, bornAt: R.t,
                       hoverUntil: R.t + CFG.UNIQ_HOVER, readyAt: R.t + CFG.UNIQ_HOVER + 0.1, from: 'raid' });
    }
  }
  let find = null;
  if (R.rnd() < (s.kind === 'workshop' ? CFG.FIND_WORKSHOP : CFG.FIND_STASH)){
    find = pickFind(R); const b = a - 0.9;
    R.pickups.push({ id: R.nextId++, kind: 'item', item: find, n: 1, x: s.x, y: s.y, vx: Math.cos(b) * 3, vy: Math.sin(b) * 3, bornAt: R.t,
                     hoverUntil: R.t + CFG.FIND_HOVER, readyAt: R.t + CFG.FIND_HOVER + 0.1, from: 'raid' });
  }
  emit(R, 'stashOpen', { id: s.id, kind: s.kind, res: map.res, n, uniq, find, pity: s.kind === 'workshop' ? R.pity : undefined });
}
function truckTick(R, moving){
  const H = R.hero, T = R.truck, inside = Math.abs(H.x - T.x) < T.w / 2 && Math.abs(H.y - T.y) < T.h / 2;
  if (!inside) T.armed = false; else if (moving) T.armed = true;      // мотор заводит только сам вошедший герой: толпа не «впихнёт» стоящего
  const inZone = inside && T.armed;
  if (inZone && !T.inZone) emit(R, 'truckStart', { time: CFG.TRUCK_TIME });
  if (!inZone && T.inZone) emit(R, 'truckCancel', { progress: T.progress });
  T.inZone = inZone; T.progress = inZone ? T.progress + CFG.DT / CFG.TRUCK_TIME : 0;
  if (T.progress >= 1){ T.progress = 1; R.phase = 'won'; emit(R, 'extract', { t: R.t, wood: bagCount(R, 'wood'), metal: bagCount(R, 'metal'), uniq: R.uniqFound }); return true; }
  return false;
}
function rationDeath(R){
  const H = R.hero;
  if (H.hp <= H.hpMax * CFG.RATION_AT && H.rations > 0){
    H.rations--; R.stats.rationsUsed++; H.hp = Math.min(H.hpMax, Math.max(H.hp, 0) + CFG.RATION_HEAL); emit(R, 'ration', { hp: H.hp });
  }
  if (H.hp <= 0){ H.hp = 0; R.phase = 'dead'; emit(R, 'death', { t: R.t, wood: bagCount(R, 'wood'), metal: bagCount(R, 'metal'), uniq: R.uniqFound }); return true; }
  return false;
}

// Один тик рейда. input: { mx, my } — желаемое направление, длина 0..1. Вне phase 'play' ничего не делает.
function stepRaid(R, input){
  if (R.phase !== 'play') return R;
  const dt = CFG.DT, map = MAPS[R.mapId], H = R.hero;
  R.tick++; R.t = R.tick * dt;

  // герой
  let mx = input ? input.mx || 0 : 0, my = input ? input.my || 0 : 0; const ml = Math.hypot(mx, my);
  if (ml > 1){ mx /= ml; my /= ml; }
  const sp = CFG.HERO_SPEED * R.mods.speed * (R.t - H.hurtAt < CFG.HURT_SLOW_T ? 1 - CFG.HURT_SLOW : 1);
  H.vx = mx * sp; H.vy = my * sp;
  H.x += H.vx * dt; H.y += H.vy * dt;
  if (ml > 0.05) H.face = Math.atan2(my, mx);

  // поле путей к герою и волны
  if (R.t - R.navAt >= CFG.NAV_EVERY - 1e-9){ const c = navCell(R.nav, H.x, H.y); if (c !== R.navCellAt){ navField(R.nav, H.x, H.y, R.navDist); R.navCellAt = c; } R.navAt = R.t; }
  directorTick(R);

  // зомби, тела, стены
  zombiesTick(R);
  separate(R);
  collideWalls(map, H, CFG.HERO_R);
  for (const z of R.zombies) collideWalls(map, z, ENEMIES[z.type].r);
  if (R.zombies.length > R.stats.maxZ) R.stats.maxZ = R.zombies.length;
  if (rationDeath(R)) return R;

  // оружие
  batTick(R);
  R.lamp = null; for (const z of R.zombies) z.slow = 0;
  for (const it of R.bag.items){ const f = EQUIP[it.id]; if (f) f(R, it); }
  shotsTick(R);
  R.shots = R.shots.filter(s => !s.dead && R.bag.items.some(it => it.uid === s.uid));
  R.zombies = R.zombies.filter(z => z.hp > 0);

  // подбор, опыт, тайники, пикап
  pickupsTick(R);
  levelCheck(R);
  stashesTick(R);
  truckTick(R, ml > 0.05);
  return R;
}

// Команды вне тика:
//  { type:'upgrade', i }                       — выбор улучшения (фаза levelup)
//  { type:'bag', action:'leave' }              — оставить находку на земле (фаза bagfull)
//  { type:'bag', action:'swap', uid }          — вынуть свою вещь uid на землю и взять находку
//  { type:'bag', action:'take' }               — попробовать взять находку (после перекладки)
//  { type:'drop', uid }                        — вынуть вещь на землю (play/bagfull)
//  { type:'bagMove', uid, cell, rot? }         — переложить (play/levelup/bagfull)
function raidCommand(R, cmd){
  if (cmd.type === 'upgrade' && R.phase === 'levelup'){
    const u = R.choice[cmd.i]; if (!u) return false;
    applyUpgrade(R, u); R.choice = null; R.phase = 'play'; emit(R, 'upgrade', { id: u.id, lv: R.upLv[u.id] });
    levelCheck(R); return true;
  }
  if (cmd.type === 'bag' && R.phase === 'bagfull'){
    const p = R.choice.pickup;
    if (cmd.action === 'leave'){ p.ignore = true; R.choice = null; R.phase = 'play'; emit(R, 'bagLeave', { pid: p.id, id: p.res || p.item }); return true; }
    if (cmd.action === 'swap'){ if (!bagDrop(R, cmd.uid)) return false; return bagRetake(R); }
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
  return false;
}
function bagRetake(R){                             // в фазе bagfull: влезла ли находка теперь
  const p = R.choice.pickup;
  R.phase = 'play'; R.choice = null;
  if (tryPickup(R, p)){ R.pickups = R.pickups.filter(q => !q.dead); return true; }
  return false;                                    // всё ещё не влезает — снова bagfull (choice обновлён)
}

// Итог рейда → мета. Вывоз: ресурсы на склад, уник открывает комплект один раз (повтор = UNIQ_DUP_RES ресурса). Гибель: добыча рейда пропадает.
// Повторный вызов на тот же R возвращает ту же сводку и ничего не начисляет.
function finishRaid(M, R, nowMs){
  if (R.result) return R.result;
  fixMeta(M);
  const out = { outcome: R.phase, mapId: R.mapId, gained: { wood: 0, metal: 0 }, lost: { wood: 0, metal: 0 }, uniq: null, unlockedKit: null, dup: false,
                t: R.t, kills: R.kills, level: R.hero.level, items: R.bag.items.map(it => ({ id: it.id, n: it.n, from: it.from })), workshop: false, pity: 0 };
  M.stats.raids++; M.rations = Math.min(CFG.POCKET, R.hero.rations); M.seedCounter++;
  const ws = R.stashes.find(s => s.kind === 'workshop');
  out.workshop = ws.opened;
  if (ws.opened) M.pity[R.mapId] = R.uniqFound ? 0 : (M.pity[R.mapId] || 0) + 1;
  out.pity = M.pity[R.mapId];
  const bucket = R.phase === 'won' ? out.gained : out.lost;
  for (const r in RES) bucket[r] = bagCount(R, r);
  if (R.phase === 'won'){
    M.stats.extracts++;
    for (const it of R.bag.items){
      const I = ITEMS[it.id]; if (!I || !I.uniq || it.from === 'kit') continue;
      out.uniq = it.id; M.uniqs[it.id] = (M.uniqs[it.id] || 0) + 1;
      if (!M.kits[I.kit]){ M.kits[I.kit] = true; out.unlockedKit = I.kit; }
      else { out.dup = true; out.gained[MAPS[I.uniq].res] += CFG.UNIQ_DUP_RES; }
    }
    for (const r in RES) M.store[r] += out.gained[r];
  } else {
    M.stats.deaths++;
    for (const it of R.bag.items) if (ITEMS[it.id] && ITEMS[it.id].uniq && it.from !== 'kit') out.lostUniq = it.id;
  }
  metaTick(M, nowMs);
  R.result = out;
  return out;
}

// --- боты для симулятора и хука bot(policy) ---
// policy: 'idle' (нулевой ввод) | 'early' (ближний тайник → машина) | 'both' (оба тайника → машина)
//       | 'hold' (держится у MAPS[].arena и бьётся до гибели) | 'kite' (кружит у MAPS[].arena, не останавливаясь) — стенды связок
//       | 'workshop' (тайники, мастерская, машина — идёт до конца) | 'careful' (то же, но при низком здоровье без пайка бросает маршрут)
const BOT_UPG = ['disc_dmg', 'bat_dmg', 'bat_speed', 'hero_hp', 'coil_spark', 'nail_rate', 'disc_cd', 'nail_pierce', 'bat_arc', 'coil_range', 'boots', 'bat_heavy', 'disc_range', 'spring_more', 'alarm_long', 'lamp_wide', 'hands', 'pockets'];
function botRoute(R, policy){
  const T = R.truck, st = R.stashes.filter(s => s.kind === 'stash').slice().sort((a, b) => Math.hypot(a.x - T.x, a.y - T.y) - Math.hypot(b.x - T.x, b.y - T.y));
  if (policy === 'hold' || policy === 'kite') return [];
  if (policy === 'early') return [st[0]];
  if (policy === 'both') return st;
  return st.concat(R.stashes.filter(s => s.kind === 'workshop'));
}
function botInput(R, policy){
  if (policy === 'idle' || !policy) return { mx: 0, my: 0 };
  const B0 = R.botMemo;
  if (B0 && R.t - B0.t < CFG.BOT_THINK - 1e-9 && R.phase === 'play') return B0.v;
  const v = botDecide(R, policy); R.botMemo = { t: R.t, v }; return v;
}
function botDecide(R, policy){
  const H = R.hero, T = R.truck, g = R.nav, dt = CFG.DT;
  if (policy === 'kite') return botKite(R);
  const B = R.bot || (R.bot = { route: botRoute(R, policy), abort: false, fightT: 0, pushT: 0, declined: {} });
  if (policy === 'careful' && !B.abort && H.hp < H.hpMax * 0.3 && H.rations === 0) B.abort = true;
  let goal = null, stand = 0;
  // добыча на земле поблизости (не в бегстве)
  let pd = B.abort ? 3 : 9;
  for (const p of R.pickups){ if (p.kind === 'xp' || p.ignore || p.dead || B.declined[p.id] || (p.hoverUntil && R.t < p.hoverUntil - 0.3) || (p.kind === 'res' && !bagRoom(R, p.res))) continue; const d = Math.hypot(p.x - H.x, p.y - H.y); if (d < pd){ pd = d; goal = p; } }
  if (!goal && !B.abort){ const s = B.route.find(s => !s.opened); if (s){ goal = s; stand = CFG.STASH_R * 0.45; } }
  if (!goal && policy === 'hold'){ const a = MAPS[R.mapId].arena; goal = { x: a.x, y: a.y }; stand = 3; }
  if (!goal){ goal = T.stand; stand = 0.3; }
  // угрозы рядом
  let nz = null, nd = 1e9, cnt = 0, cx = 0, cy = 0;
  for (const z of R.zombies){
    if (z.idle || z.dazedUntil > R.t) continue;      // спящие и стоящие у будильника не идут к герою
    const d = Math.hypot(z.x - H.x, z.y - H.y) - ENEMIES[z.type].r;
    if (d < nd){ nd = d; nz = z; }
    if (d < 4){ cnt++; cx += z.x; cy += z.y; }
  }
  // бой: держать дистанцию биты, отступать от вплотную подошедших; через 6 с боя — прорыв к цели на 2,5 с
  const brave = policy === 'hold' || (!B.abort && H.hp > H.hpMax * 0.4 && goal !== T.stand);
  if (B.pushT > 0) B.pushT -= dt;
  if (brave && cnt && B.pushT <= 0){
    B.fightT += dt;
    if (B.fightT > 6){ B.fightT = 0; B.pushT = 2.5; }
    else {
      cx /= cnt; cy /= cnt;
      const ax = H.x - cx, ay = H.y - cy, al = Math.hypot(ax, ay) || 1;
      if (nd < 0.75) return { mx: ax / al, my: ay / al };          // слишком близко — шаг назад
      if (nd < CFG.BAT_RANGE + R.mods.batRange + 0.2) return { mx: 0, my: 0 };   // бита достаёт — стоять
      if (cnt <= 2 && nz && nz.type !== 'loader'){ const ux = nz.x - H.x, uy = nz.y - H.y, ul = Math.hypot(ux, uy) || 1; return { mx: ux / ul * 0.5, my: uy / ul * 0.5 }; }
      return { mx: 0, my: 0 };
    }
  } else B.fightT = Math.max(0, B.fightT - dt * 0.5);
  // опыт рядом, если вокруг спокойно
  if (!B.abort && goal.kind !== 'stash' && goal.kind !== 'workshop'){
    let best = null, bd = 4;
    for (const p of R.pickups){ if (p.kind !== 'xp') continue; const d = Math.hypot(p.x - H.x, p.y - H.y); if (d < bd && !R.zombies.some(z => !z.idle && Math.hypot(z.x - p.x, z.y - p.y) < 2.2)){ bd = d; best = p; } }
    if (best){ goal = best; stand = 0; }
  }
  const dx = goal.x - H.x, dy = goal.y - H.y, d = Math.hypot(dx, dy);
  let vx = 0, vy = 0;
  if (d > stand){ const v = navDir(g, navGoalField(g, goal.x, goal.y), H.x, H.y, goal.x, goal.y); vx = v.x; vy = v.y; }
  // уклон от зомби рядом
  let ax = 0, ay = 0;
  for (const z of R.zombies){
    if (z.idle) continue;
    const zx = H.x - z.x, zy = H.y - z.y, zd = Math.hypot(zx, zy), rr = z.type === 'loader' ? 4 : 2.6;
    if (zd < rr && zd > 1e-3){ const w = (rr - zd) / rr * (z.type === 'loader' ? 1.6 : 1); ax += zx / zd * w; ay += zy / zd * w; }
  }
  const atStash = stand > 0 && d <= CFG.STASH_R * 0.8 && goal !== T.stand;
  const k = atStash ? 0.35 : 0.9;
  vx += ax * k; vy += ay * k;
  const l = Math.hypot(vx, vy);
  return l < 0.05 ? { mx: 0, my: 0 } : { mx: vx / Math.max(1, l), my: vy / Math.max(1, l) };
}
// Круговой кайт у арены: герой не стоит, толпа тянется следом; опыт остаётся позади (катушке), диск на возврате цепляет другую группу.
function botKite(R){
  const H = R.hero, a = MAPS[R.mapId].arena, rad = 4.5, g = R.nav;
  const dx = H.x - a.x, dy = H.y - a.y, d = Math.hypot(dx, dy);
  let vx, vy;
  if (d > rad + 3){ const v = navDir(g, navGoalField(g, a.x, a.y), H.x, H.y, a.x, a.y); vx = v.x; vy = v.y; }
  else { const ux = dx / (d || 1), uy = dy / (d || 1); vx = -uy + ux * (rad - d) * 0.6; vy = ux + uy * (rad - d) * 0.6; }
  let ax = 0, ay = 0;
  for (const z of R.zombies){
    if (z.idle || z.dazedUntil > R.t) continue;
    const zx = H.x - z.x, zy = H.y - z.y, zd = Math.hypot(zx, zy), rr = z.type === 'loader' ? 3.5 : 2.2;
    if (zd < rr && zd > 1e-3){ const w = (rr - zd) / rr; ax += zx / zd * w; ay += zy / zd * w; }
  }
  vx += ax * 0.8; vy += ay * 0.8;
  const l = Math.hypot(vx, vy) || 1; return { mx: vx / l, my: vy / l };
}
function botUpgrade(R){
  for (const id of BOT_UPG){ const i = R.choice.findIndex(u => u.id === id); if (i >= 0) return i; }
  return 0;
}
function botBag(R){                                // у станка: уник важнее пачки ресурса; оружие-находка — вместо самой маленькой пачки; прочее — оставить
  const c = R.choice, res = R.bag.items.filter(it => RES[it.id]).sort((a, b) => a.n - b.n || a.uid - b.uid);
  const want = c.kind === 'item' && (ITEMS[c.id].uniq || (ITEMS[c.id].kind === 'weapon' && res.length && res[0].n <= 2));
  if (want && res.length) return { type: 'bag', action: 'swap', uid: res[0].uid };
  if (R.bot) R.bot.declined[c.pickup.id] = 1;
  return { type: 'bag', action: 'leave' };
}
function runBot(M, mapId, seed, policy, maxSec, opts){
  const R = createRaid(M, mapId, seed, opts);
  const maxTicks = Math.round((maxSec || 300) / CFG.DT);
  let guard = 0;
  while (R.tick < maxTicks && R.phase !== 'won' && R.phase !== 'dead'){
    if (R.phase === 'levelup') raidCommand(R, { type: 'upgrade', i: botUpgrade(R) });
    else if (R.phase === 'bagfull'){ if (!raidCommand(R, botBag(R)) || ++guard > 50) raidCommand(R, { type: 'bag', action: 'leave' }); }
    else stepRaid(R, botInput(R, policy));
    if (R.opts.onEvents) R.opts.onEvents(R.events);
    R.events.length = 0;
  }
  return R;
}
/* КОНЕЦ ЯДРА */
