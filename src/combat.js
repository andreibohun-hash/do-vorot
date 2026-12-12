'use strict';
/* ЯДРО */
// «До ворот» — ядро, часть «Бой»: основное оружие (бита, топор, гвоздомёт-очередь), вещи рюкзака, снаряды,
// перки за уровень, постоянные модификации оружия, расходники. Исполняется после src/core.js в одном блоке
// (игра — <script>, sim/test — core-load.mjs). Стыки с ядром — PLAN.md «Стыки ядра»: combatInit, combatTick,
// combatOnHurt, combatOnKill, combatCommand. До сведения с новым ядром — защитные умолчания (R.setup || {}).
Object.assign(CFG, {
  CHARGE_T: 5,                // секунд без жетона до сброса заряда
  CHARGE_AXE_ARC: 1.4,        // ширина усиленного взмаха топора
  CHARGE_AXE_REACH: 0.6,      // добавка дальности усиленного взмаха, м
  EXEC_HEAVY: 0.18,           // Палач дополнительно добивает грузчиков с этого запаса здоровья
  RAM_RANGE: 5,               // длина полосы Тарана, м
  STREAK_GAP: 2.0,            // серия попаданий рвётся, если оружие не попадало столько секунд, с
  PERK_FX_GAP: 0.9,           // событие perk одного перка — не чаще, с (оболочка показывает всплывашку)
  RING_R: 2.4,                // «окружение»: зомби ближе этого (от края тела), м …
  RING_N: 3,                  // … и их не меньше стольких …
  RING_GAP: 3.9,              // … и пустой сектор между ними не шире, рад (≈225°: со всех сторон, а не куча спереди)
  HEAVY_MASS: 4,              // «тяжёлый враг»: масса от этой (грузчик) или boss
  LOWHP: 0.4,                 // «низкое здоровье»: доля hpMax (перк «Ярость» 2-го уровня — +0,1)
});

// cells — сколько клеток рюкзака; shape — смещения клеток [dx,dy] от якоря (поворот меняет dx↔dy); uniq — местная уникальная вещь.
// stats — числа вещи. Поведение в рейде — функции в EQUIP (ключ = id вещи). proj — вещь пускает снаряды (на неё действует пружина).
// target — текст «цель эффекта» для карточки; affects — на кого из соседей по рюкзаку действует ('proj' или список id), см. bagAffects.
// kind: 'weapon'|'gear'|'mod' — работают в рейде; 'part' — деталь для базы (гибель теряет); 'key' — ключ; 'intel' — сведения.
// part: true — эпическая деталь (диск и катушка — детали и одновременно работают в рейде, как в v0.2).
const ITEMS = {
  bat:     { name: 'Бита',              cells: 0, shape: [],            kind: 'weapon', desc: 'Основное оружие. Всегда в руке.', target: 'Ближние зомби в секторе перед героем' },
  disc:    { name: 'Зубчатый диск',     cells: 2, shape: [[0,0],[1,0]], kind: 'weapon', part: true, uniq: 'sawmill', kit: 'sawyer', proj: true, desc: 'Летит сквозь ряд и возвращается к герою.',
             target: 'Зомби на линии броска, на обратном пути — те, что между диском и героем',
             stats: { dmg: 8, pierce: 3, speed: 14, range: 7, curl: 3.5, back: 13, steer: 5, hitR: 0.5, knock: 0.15, cd: 1.0, catchR: 0.9, maxAge: 4, bounceV: 0.85, bounceRange: 5 } },
  coil:    { name: 'Тяговая катушка',   cells: 1, shape: [[0,0]],       kind: 'gear',   part: true, uniq: 'depot',   kit: 'collector', desc: 'Тянет подбираемое издалека; долетевший предмет бьёт искрой ближайшего.',
             target: 'Жетоны, ресурсы и вещи вокруг героя; искра — в ближайшего зомби',
             stats: { r: 6, minR: 1.2, speed: 10, dmg: 7, sparkR: 6, cd: 0.5, queue: 6, chainR: 3.5 } },
  pneumo:  { name: 'Пневмоблок',        cells: 1, shape: [[0,0]],       kind: 'part',   desc: 'Довези домой — у ворот появится гвоздомёт.', target: 'Навсегда открывает гвоздомёт' },
  axehead: { name: 'Пожарный топор',    cells: 1, shape: [[0,0]],       kind: 'part',   desc: 'Довези с поста — сможешь взять у ворот.', target: 'Навсегда открывает топор' },
  key_firepost: { name: 'Ключ от пожарного поста', cells: 1, shape: [[0,0]], kind: 'key', desc: 'Из диспетчерской депо. Вывезешь — пост на лесопилке откроется навсегда.', target: 'Дверь пожарного поста лесопилки' },
  freqlog: { name: 'Журнал частот',     cells: 1, shape: [[0,0]],       kind: 'intel',  desc: 'Частоты лесничества. Вывезешь — рация поймает второй контакт.', target: 'Рация на базе: второй контакт' },
  nailgun: { name: 'Гвоздомёт',         cells: 1, shape: [[0,0]],       kind: 'weapon', proj: true, desc: 'Стреляет гвоздями в ближайшего.', target: 'Ближайший зомби до 9 м',
             stats: { dmg: 9, cd: 0.8, range: 9, speed: 24, ttl: 0.6, pierce: 0, hitR: 0.25, knock: 0.2, bounceR: 6 } },
  spring:  { name: 'Пружина',           cells: 1, shape: [[0,0]],       kind: 'mod', affects: 'proj', desc: 'Соседний снаряд получает один отскок.',
             target: 'Соседний по рюкзаку снаряд диска: +1 отскок к следующему зомби' },
  washer:  { name: 'Магнитная шайба',   cells: 1, shape: [[0,0]],       kind: 'mod', affects: ['coil'], desc: 'Шире радиус подбора.',
             target: 'Радиус подбора героя +40%; соседняя катушка тянет ещё на 60% дальше, искра перескакивает на второго', stats: { pickR: 1.4, coilR: 1.6, chain: 1 } },
  lamp:    { name: 'Фонарь',            cells: 1, shape: [[0,0]],       kind: 'gear',   desc: 'Луч замедляет зомби перед героем.', target: 'Зомби в луче перед героем',
             stats: { len: 6, arc: 0.9, slow: 0.45 } },
  alarm:   { name: 'Карманный будильник', cells: 1, shape: [[0,0]],     kind: 'gear',   desc: 'Брошенный, ненадолго собирает зомби у себя.',
             target: 'Зомби до 11 м от брошенного будильника; у самого будильника они стоят и получают двойной урон',
             stats: { cd: 9, ring: 5, r: 11, throw: 6, fly: 0.5, need: 3, near: 7, daze: 2.2, dazeMul: 2 } },
};
// Общие находки (обе карты): вес выпадения. Падают из тайников (CFG.FIND_STASH), мастерской (CFG.FIND_WORKSHOP) и грузчика (всегда).
const FINDS = { lamp: 2, alarm: 2, spring: 2, washer: 2 };

// Основное оружие — одно на рейд (R.setup.weapon), в руке, не занимает рюкзак. Поведение — WEAPON_TICK[id].
//  bat    — быстрый автоудар по ближнему, каждый N-й сильный (числа биты — в CFG.BAT_*, как в v0.2).
//  axe    — замах заметен (wind), удар широкий и медленный, всегда тяжёлый (стоп-кадр, сильный отброс, сбивает замах);
//           раненого (здоровье ниже exec после удара) добивает; боссов не добивает.
//  nailer — очередь гвоздей в ближайшего, пока есть лента (mag), затем перезарядка (reload); свойство последнего гвоздя — перк.
const WEAPONS = {
  bat:    { name: 'Бита', desc: 'Быстрые удары по ближнему, каждый четвёртый — сильный.',
            stats: { dmg: 10, cd: 0.65, range: 1.9, arc: 2.2, hits: 2, heavyEvery: 4 } },   // справка; действуют CFG.BAT_*
  axe:    { name: 'Пожарный топор', desc: 'Медленный широкий взмах: отбрасывает всех перед собой и добивает раненых.',
            stats: { dmg: 18, cd: 1.15, wind: 0.22, range: 2.2, arc: 3.3, hits: 5, knock: 1.3, exec: 0.3, slack: 0.4 } },
            // wind — замах до удара, с; slack — удар достаёт дальше дальности старта замаха на столько, м
  nailer: { name: 'Гвоздомёт-очередь', desc: 'Очередь гвоздей в ближайшего, потом перезарядка. Последний гвоздь ленты — особый.',
            stats: { dmg: 6, mag: 8, rate: 0.1, reload: 1.8, range: 8, speed: 26, ttl: 0.42, hitR: 0.25, knock: 0.12, spread: 0.07, idleReload: 1.0 } },
            // rate — пауза между гвоздями, с; idleReload — без цели столько секунд с неполной лентой → перезарядка
};
// Стартовая оснастка (вещь рюкзака, одна): выбирается на базе, кладётся в рюкзак в combatInit.
const GEAR = {
  disc: { name: 'Зубчатый диск',   desc: ITEMS.disc.desc },
  coil: { name: 'Тяговая катушка', desc: ITEMS.coil.desc },
};
// Постоянные модификации (оружейный стенд): 2 слота на оружие, по 2–3 варианта. mul/add — правки R.mods (как у перков).
const WMODS = {
  bat_tape:    { weapon: 'bat',    slot: 'grip',   name: 'Обмотка рукояти',     desc: 'Удары чаще на 12%',                                 mul: { batCd: 0.88 } },
  bat_long:    { weapon: 'bat',    slot: 'grip',   name: 'Удлинённая бита',     desc: 'Достаёт на 0,4 м дальше, сектор чуть уже',           add: { batRange: 0.4 }, mul: { batArc: 0.88 } },
  bat_nails:   { weapon: 'bat',    slot: 'head',   name: 'Гвозди в бите',       desc: 'Урон +20%, замах дольше на 10%',                                         mul: { batDmg: 1.2, batCd: 1.1 } },
  bat_lead:    { weapon: 'bat',    slot: 'head',   name: 'Свинцовый сердечник', desc: 'Сильный удар: урон и отброс +35%',                  mul: { batHeavyDmg: 1.35, knock: 1.35 } },
  bat_wire:    { weapon: 'bat',    slot: 'head',   name: 'Колючая проволока',   desc: 'Задевает за взмах на одного зомби больше',           add: { batHits: 1 } },
  axe_short:   { weapon: 'axe',    slot: 'haft',   name: 'Короткое топорище',   desc: 'Взмах на 20% быстрее, сектор уже',                   mul: { axeCd: 0.8, axeArc: 0.85 } },
  axe_long:    { weapon: 'axe',    slot: 'haft',   name: 'Длинное топорище',    desc: 'Достаёт на 0,5 м дальше, сектор шире',               add: { axeRange: 0.5 }, mul: { axeArc: 1.15 } },
  axe_hook:    { weapon: 'axe',    slot: 'blade',  name: 'Крюк на обухе',       desc: 'Добивает раненых с большего здоровья (+10%)',        add: { axeExec: 0.1 } },
  axe_heavy:   { weapon: 'axe',    slot: 'blade',  name: 'Утяжелённый обух',    desc: 'Отброс +40%, урон +10%',                             mul: { axeKnock: 1.4, axeDmg: 1.1 } },
  nlr_drum:    { weapon: 'nailer', slot: 'mag',    name: 'Барабан',             desc: 'Лента +5 гвоздей, перезарядка на 20% дольше',        add: { nlrMag: 5 }, mul: { nlrReload: 1.2 } },
  nlr_clip:    { weapon: 'nailer', slot: 'mag',    name: 'Быстрая кассета',     desc: 'Перезарядка на 35% быстрее',                         mul: { nlrReload: 0.65 } },
  nlr_choke:   { weapon: 'nailer', slot: 'barrel', name: 'Направляющий ствол',  desc: 'Урон +15%, бьёт на 1,5 м дальше, кучнее',            mul: { nlrDmg: 1.15, nlrSpread: 0.4 }, add: { nlrRange: 1.5 } },
  nlr_spread:  { weapon: 'nailer', slot: 'barrel', name: 'Раструб',             desc: 'Каждый выстрел — два гвоздя врозь, урон гвоздя −30%', mul: { nlrDmg: 0.7 }, add: { nlrPair: 1 } },
};
// Расходники (лаборатория): R.cons = [{ id, n }], команда combatCommand(R, { type: 'cons', i }).
const CONS = {
  firebomb: { name: 'Огнесмесь',   desc: 'Бросок в гущу: круг огня жжёт и тормозит зомби несколько секунд. Героя не жжёт.',
              stats: { throw: 6, r: 2.6, fly: 0.45, burn: 5, dps: 16, tickT: 0.25, slow: 0.35 } },
  stim:     { name: 'Стимулятор',  desc: 'Сразу +30 здоровья, 8 с — удары чаще на 30% и бег быстрее на 20%.',
              stats: { heal: 30, time: 8, cd: 0.7, speed: 1.2 } },
};

// Перки за уровень (до конца рейда). max — сколько раз можно взять; needs — только если вещь в рюкзаке; weapon — только с этим
// основным оружием; melee — только с битой или топором; excl — группа взаимоисключающих (взял один — остальные не предлагаются).
// tag — ситуация: line толпа в линии · surround окружение · heavy тяжёлый враг · lowhp низкое здоровье · streak серия попаданий ·
// weapon оружие · item вещь рюкзака · util добытчик. mul/add — правки R.mods; hero — правки героя (hpMax, heal).
// Поведение ситуационных перков — в коде боя по R.upLv[id] (perkLv), числа — в desc и рядом с кодом.
const UPGRADES = [
  // бита
  { id: 'bat_dmg',    name: 'Тяжёлая бита',    desc: 'Урон биты +25%',                          max: 3, tag: 'weapon', weapon: 'bat', mul: { batDmg: 1.25 } },
  { id: 'bat_speed',  name: 'Быстрый замах',   desc: 'Удары чаще на 15%',                       max: 3, tag: 'weapon', weapon: 'bat', mul: { batCd: 0.85 } },
  { id: 'bat_arc',    name: 'Широкий замах',   desc: 'Сектор шире на треть, бита достаёт дальше', max: 2, tag: 'weapon', weapon: 'bat', mul: { batArc: 1.3 }, add: { batRange: 0.4, batHits: 1 } },
  { id: 'bat_heavy',  name: 'Через раз',       desc: 'Каждый третий удар сильный, отброс +40%',           max: 2, tag: 'line',   weapon: 'bat', add: { heavyEvery: -1 }, mul: { knock: 1.4 } },
  { id: 'bat_ram',    name: 'Таран',           desc: 'Сильный удар прошибает линию: бьёт всех в полосе 5 м перед героем и сбивает крик', max: 2, tag: 'line', weapon: 'bat' },
  { id: 'bat_spin',   name: 'Карусель',        desc: 'В окружении (3+ вплотную с разных сторон) удар круговой: бьёт всех вокруг, до 6, урон −25%', max: 2, tag: 'surround', weapon: 'bat' },
  // топор
  { id: 'axe_dmg',    name: 'Заточка',         desc: 'Топор: урон +25%',                        max: 3, tag: 'weapon', weapon: 'axe', mul: { axeDmg: 1.25 } },
  { id: 'axe_exec',   name: 'Палач',           desc: 'Добивает ниже 42% здоровья, грузчиков — ниже 60%. Не действует на боссов.', max: 2, tag: 'weapon', weapon: 'axe', add: { axeExec: 0.12 } },
  { id: 'axe_quake',  name: 'Обух о землю',    desc: 'В окружении взмах ещё и отталкивает всех вокруг и тормозит их на 1 с', max: 2, tag: 'surround', weapon: 'axe' },
  { id: 'axe_haste',  name: 'Разгон',          desc: 'Убийство или добивание ускоряет следующий взмах на 40%', max: 1, tag: 'streak', weapon: 'axe' },
  // гвоздомёт-очередь
  { id: 'nlr_mag',    name: 'Длинная лента',   desc: 'Гвоздомёт: лента +3 гвоздя',              max: 2, tag: 'weapon', weapon: 'nailer', add: { nlrMag: 3 } },
  { id: 'nlr_reload', name: 'Ловкая перезарядка', desc: 'Гвоздомёт: перезарядка на 30% быстрее', max: 2, tag: 'weapon', weapon: 'nailer', mul: { nlrReload: 0.7 } },
  { id: 'nlr_rate',   name: 'Скорая очередь',  desc: 'Гвоздомёт: гвозди летят на 25% чаще',      max: 2, tag: 'weapon', weapon: 'nailer', mul: { nlrRate: 0.75 } },
  { id: 'nlr_pierce', name: 'Длинные гвозди',  desc: 'Гвоздомёт: гвоздь прошивает ещё одного, урон +15%', max: 2, tag: 'line', weapon: 'nailer', add: { nlrPierce: 1 }, mul: { nlrDmg: 1.15 } },
  { id: 'nlr_last_spike', name: 'Последний — костыль', desc: 'Последний гвоздь ленты — стальной костыль: прошивает всю линию, урон ×4, отброс', max: 1, tag: 'line',     weapon: 'nailer', excl: 'last' },
  { id: 'nlr_last_fan',   name: 'Последний — веер',    desc: 'Последний гвоздь ленты — веер из 8 гвоздей во все стороны',                  max: 1, tag: 'surround', weapon: 'nailer', excl: 'last' },
  { id: 'nlr_last_shock', name: 'Последний — заряд',   desc: 'Последний гвоздь ленты взрывается: 2,2 м вокруг, тяжёлым урон ×2, тормозит', max: 1, tag: 'heavy',    weapon: 'nailer', excl: 'last' },
  // ситуации (любое оружие)
  { id: 'line_brace', name: 'Упор',            desc: 'Удар по тому, кто прямо перед героем: урон и отброс +30%; укусы спереди слабее на 20%', max: 2, tag: 'line', melee: true },
  { id: 'heavy_breaker', name: 'Колун',        desc: 'Урон по тяжёлым (грузчик, боссы) +50%',   max: 2, tag: 'heavy' },
  { id: 'heavy_stagger', name: 'Подсечка',     desc: 'Каждое 3-е попадание по тяжёлому сбивает его замах и тормозит на 70% на 1,2 с', max: 1, tag: 'heavy' },
  { id: 'lowhp_rage', name: 'Ярость',          desc: 'Здоровье ниже 40%: урон +50%, удары чаще на 25% (2-й уровень — ниже 50%, урон +70%)', max: 2, tag: 'lowhp' },
  { id: 'lowhp_leech', name: 'Второе дыхание', desc: 'Убийство при здоровье ниже половины лечит на 3 (+3 за уровень)', max: 2, tag: 'lowhp' },
  { id: 'ring_thorns', name: 'Отмашка',        desc: 'Укусили — герой отталкивает всех в 2,4 м и бьёт на 8 (+8 за уровень); раз в 1,2 с', max: 2, tag: 'surround' },
  { id: 'ring_guard', name: 'Спиной к стене',  desc: 'В окружении (3+ вплотную с разных сторон) укусы слабее на 25% (+15% за уровень)', max: 2, tag: 'surround' },
  { id: 'streak_chain', name: 'Серия',         desc: 'Каждое попадание подряд — урон +4% (до +40%); рвётся от паузы 2 с или укуса', max: 2, tag: 'streak' },
  { id: 'streak_heal', name: 'Кураж',          desc: 'Каждое 10-е попадание серии лечит на 5 (+3 за уровень)', max: 2, tag: 'streak' },
  // добытчик и здоровье
  { id: 'hero_hp',    name: 'Плотная куртка',  desc: 'Здоровье +25 и лечение на 25',            max: 3, tag: 'util', hero: { hpMax: 25, heal: 25 } },
  { id: 'boots',      name: 'Лёгкие сапоги',   desc: 'Скорость бега +10%',                      max: 2, tag: 'util', mul: { speed: 1.1 } },
  { id: 'pockets',    name: 'Широкие карманы', desc: 'Радиус подбора +60%',                     max: 2, tag: 'util', mul: { pickR: 1.6 } },
  { id: 'hands',      name: 'Ловкие руки',     desc: 'Обыск тайников и мастерской на 35% быстрее', max: 1, tag: 'util', mul: { search: 0.65 } },
  // вещи рюкзака
  { id: 'disc_dmg',   name: 'Острые зубья',    desc: 'Диск: урон +40%',                         max: 3, tag: 'item', needs: 'disc', mul: { discDmg: 1.4 } },
  { id: 'disc_range', name: 'Дальний бросок',  desc: 'Диск: летит на 30% дальше и прорезает на 2 зомби больше', max: 2, tag: 'item', needs: 'disc', mul: { discRange: 1.3 }, add: { discPierce: 2 } },
  { id: 'disc_cd',    name: 'Быстрая поимка',  desc: 'Диск: бросок сразу после поимки, возврат быстрее', max: 2, tag: 'item', needs: 'disc', mul: { discCd: 0.5, discBack: 1.25 } },
  { id: 'nail_rate',  name: 'Скорострел',      desc: 'Гвоздомёт: стреляет на 30% чаще',         max: 2, tag: 'item', needs: 'nailgun', mul: { nailCd: 0.7 } },
  { id: 'nail_pierce',name: 'Длинные гвозди',  desc: 'Гвоздомёт: гвоздь прошивает ещё одного, урон +20%', max: 2, tag: 'item', needs: 'nailgun', add: { nailPierce: 1 }, mul: { nailDmg: 1.2 } },
  { id: 'coil_range', name: 'Длинная обмотка', desc: 'Катушка: тянет на 40% дальше',            max: 2, tag: 'item', needs: 'coil', mul: { coilR: 1.4 } },
  { id: 'coil_spark', name: 'Злая искра',      desc: 'Катушка: искра перескакивает ещё на одного, урон +25%', max: 2, tag: 'item', needs: 'coil', add: { sparkChain: 1 }, mul: { sparkDmg: 1.25 } },
  { id: 'lamp_wide',  name: 'Яркая лампа',     desc: 'Фонарь: луч длиннее и шире, замедление сильнее', max: 2, tag: 'item', needs: 'lamp', mul: { lampLen: 1.3, lampArc: 1.3 }, add: { lampSlow: 0.12 } },
  { id: 'alarm_long', name: 'Громкий звонок',  desc: 'Будильник: звенит дольше, бросок чаще',   max: 2, tag: 'item', needs: 'alarm', mul: { alarmRing: 1.4, alarmCd: 0.75 } },
  { id: 'spring_more',name: 'Тугая пружина',   desc: 'Пружина: соседний снаряд отскакивает ещё раз', max: 2, tag: 'item', needs: 'spring', add: { bounce: 1 } },
];
const MODS0 = { batDmg: 1, batCd: 1, batArc: 1, batRange: 0, batHits: 0, heavyEvery: 0, batHeavyDmg: 1, knock: 1, speed: 1, pickR: 1, search: 1,
                axeDmg: 1, axeCd: 1, axeArc: 1, axeRange: 0, axeExec: 0, axeKnock: 1,
                nlrDmg: 1, nlrMag: 0, nlrReload: 1, nlrRate: 1, nlrPierce: 0, nlrRange: 0, nlrSpread: 1, nlrPair: 0,
                discDmg: 1, discRange: 1, discCd: 1, discBack: 1, discPierce: 0,
                nailCd: 1, nailDmg: 1, nailPierce: 0, coilR: 1, sparkChain: 0, sparkDmg: 1, lampLen: 1, lampArc: 1, lampSlow: 0,
                alarmRing: 1, alarmCd: 1, bounce: 0 };

// Билды ботов (зовут боты «Мира» и sim-builds.mjs): prio — порядок взятия перков; чего нет в выборе — первый по тегам tags, иначе 0.
const BOT_BUILDS = {
  bat_line:  { weapon: 'bat',    name: 'Бита · строй',    prio: ['bat_ram', 'bat_heavy', 'line_brace', 'bat_dmg', 'heavy_breaker', 'bat_ram', 'bat_heavy', 'line_brace', 'bat_dmg', 'hero_hp'], tags: ['line', 'heavy', 'weapon'] },
  bat_ring:  { weapon: 'bat',    name: 'Бита · в кольце', prio: ['bat_spin', 'lowhp_rage', 'ring_guard', 'ring_thorns', 'lowhp_leech', 'bat_spin', 'lowhp_rage', 'ring_guard', 'bat_speed', 'ring_thorns', 'hero_hp'], tags: ['surround', 'lowhp', 'weapon'] },
  axe_exec:  { weapon: 'axe',    name: 'Топор · палач',   prio: ['axe_exec', 'axe_haste', 'heavy_breaker', 'axe_exec', 'heavy_stagger', 'streak_chain', 'heavy_breaker', 'streak_heal', 'hero_hp'], tags: ['heavy', 'streak', 'weapon'] },
  axe_ring:  { weapon: 'axe',    name: 'Топор · обух',    prio: ['axe_quake', 'ring_guard', 'ring_thorns', 'axe_quake', 'lowhp_rage', 'axe_dmg', 'ring_guard', 'hero_hp'], tags: ['surround', 'lowhp', 'weapon'] },
  nlr_spike: { weapon: 'nailer', name: 'Гвоздомёт · костыль', prio: ['nlr_last_spike', 'nlr_pierce', 'nlr_mag', 'nlr_pierce', 'nlr_reload', 'streak_chain', 'nlr_mag', 'hero_hp'], tags: ['line', 'weapon'] },
  nlr_fan:   { weapon: 'nailer', name: 'Гвоздомёт · веер',    prio: ['nlr_last_fan', 'nlr_reload', 'nlr_rate', 'ring_guard', 'nlr_reload', 'ring_thorns', 'nlr_rate', 'hero_hp'], tags: ['surround', 'weapon'] },
  nlr_shock: { weapon: 'nailer', name: 'Гвоздомёт · заряд',   prio: ['nlr_last_shock', 'heavy_breaker', 'nlr_reload', 'heavy_stagger', 'heavy_breaker', 'nlr_mag', 'hero_hp'], tags: ['heavy', 'weapon'] },
  // смешанный игрок: держится своего оружия, берёт здоровье и полезное вещам рюкзака
  auto:      { name: 'Смешанный', prio: ['disc_dmg', 'bat_dmg', 'axe_dmg', 'nlr_reload', 'hero_hp', 'coil_spark', 'bat_speed', 'axe_exec', 'nlr_mag', 'nail_rate', 'disc_cd', 'lowhp_rage', 'bat_heavy',
                                     'streak_chain', 'nail_pierce', 'bat_arc', 'coil_range', 'boots', 'disc_range', 'spring_more', 'alarm_long', 'lamp_wide', 'hands', 'pockets'], tags: ['weapon', 'item', 'util'] },
};
// Индекс перка в R.choice для билда build (id из BOT_BUILDS или объект { prio, tags }); незнакомый билд — 'auto'.
function botPickUpgrade(R, build){
  const B = typeof build === 'object' && build ? build : (BOT_BUILDS[build] || BOT_BUILDS.auto), ch = R.choice || [];
  if (!ch.length) return 0;
  const taken = {};                                  // prio с повторами: id, встреченный k-й раз, ждёт k-го уровня
  for (const id of B.prio || []){
    taken[id] = (taken[id] || 0) + 1;
    if (taken[id] <= (R.upLv[id] || 0)) continue;
    const i = ch.findIndex(u => u.id === id); if (i >= 0) return i;
  }
  for (const tg of B.tags || []){ const i = ch.findIndex(u => u.tag === tg); if (i >= 0) return i; }
  return 0;
}

// --- стыки с ядром ---
function perkLv(R, id){ return (R.upLv && R.upLv[id]) || 0; }
function isHeavy(z){ const E = ENEMIES[z.type] || {}; return !!(z.boss || E.boss || (E.mass || 0) >= CFG.HEAVY_MASS); }
function weaponId(R){ return WEAPONS[R.weapon] ? R.weapon : 'bat'; }
// Дальность основного оружия (для ботов: на каком расстоянии стоять и бить).
function weaponReach(R){
  const w = weaponId(R), m = R.mods;
  if (w === 'axe') return WEAPONS.axe.stats.range + m.axeRange;
  if (w === 'nailer') return WEAPONS.nailer.stats.range + m.nlrRange;
  return CFG.BAT_RANGE + m.batRange;
}
// Начало рейда: оружие, моды (сброс к MODS0 + постоянные модификации), оснастка, расходники, состояние оружия.
// Ядро зовёт в конце createRaid; повторный вызов безопасен (моды пересобираются, вещи не дублируются).
function combatInit(R){
  const S = R.setup || {};
  R.weapon = WEAPONS[S.weapon] ? S.weapon : 'bat';
  R.mods = Object.assign({}, R.mods || {}, MODS0);
  R.upLv = {}; R.upgrades = [];
  for (const id of (S.skills || []).slice(0,CFG.META_SKILLS)){
    const u=UPGRADES.find(u=>u.id===id);
    if (u && SKILLS[R.weapon].includes(id) && !R.upLv[id] && upgradeOk(R,u)) applyUpgrade(R,u);
  }
  const wm = [], slots = {};
  for (const id of S.wmods || []){
    const W = WMODS[id]; if (!W || W.weapon !== R.weapon || slots[W.slot]) continue;
    slots[W.slot] = id; wm.push(id); applyMods(R, W);
  }
  for (const id of S.gear || []) if (GEAR[id] && ITEMS[id] && !bagHas(R, id)) bagPut(R, id, 1, 'kit');
  if (!R.cons || (!R.cons.length && (S.cons || []).length)) R.cons = (S.cons || []).filter(c => CONS[c.id] && c.n > 0).map(c => ({ id: c.id, n: c.n }));
  const ns = WEAPONS.nailer.stats;
  R.wstate = {
    weapon: R.weapon, wmods: wm,
    swingAt: -9, windAt: 0, windAim: 0, haste: 0,                   // бита и топор (замах топора: windAt > 0)
    ammo: ns.mag + R.mods.nlrMag, mag: ns.mag + R.mods.nlrMag, nextAt: 0, reloadUntil: 0, idleAt: 0, shot: 0,   // гвоздомёт
    streak: 0, streakAt: -9, rage: false,                            // ситуации
    thornsAt: -9, stimUntil: 0, fires: [],
    perkAt: {}, killsBy: {}, dmgBy: {},                              // события perk; профиль для sim-builds
    // ядро уже зовёт хуки? (до сведения — нет: тогда бой сам читает события тика, см. lazyHooks)
    hookHurt: /combatOnHurt/.test(String(hurtHero)), hookKill: /combatOnKill/.test(String(damageZombie)), evN: 0,
  };
  return R.wstate;
}
function applyMods(R, u){
  if (u.mul) for (const k in u.mul) R.mods[k] = (R.mods[k] == null ? 1 : R.mods[k]) * u.mul[k];
  if (u.add) for (const k in u.add) R.mods[k] = (R.mods[k] || 0) + u.add[k];
}
// Ядро зовёт перед вычитанием урона героя (после R.setup.hero.dmgMul). Возвращает урон, который вычесть (перки могут уменьшить).
function combatOnHurt(R, dmg, src){
  const W = R.wstate || combatInit(R), H = R.hero;
  let out = dmg;
  const g = perkLv(R, 'ring_guard');
  if (g && ringCount(R) >= CFG.RING_N){ out = dmg * (1 - 0.25 - 0.15 * (g - 1)); perkFx(R, 'ring_guard', H.x, H.y, { cut: dmg - out }); }
  const br = perkLv(R, 'line_brace');                 // «Упор»: укус из сектора удара (±60° от H.aim) слабее
  if (br && src && typeof src === 'object' && src.x != null && Math.abs(angWrap(Math.atan2(src.y - H.y, src.x - H.x) - H.aim)) < 1.05){
    const o = out; out *= 1 - 0.2 * br; perkFx(R, 'line_brace', H.x, H.y, { cut: o - out });
  }
  if (W.streak >= 3 && perkLv(R, 'streak_chain')) perkFx(R, 'streak_break', H.x, H.y, { n: W.streak });
  W.streak = 0;
  const th = perkLv(R, 'ring_thorns');
  if (th && R.t - W.thornsAt >= 1.2){
    W.thornsAt = R.t; let n = 0;
    for (const z of R.zombies){
      if (z.idle || z.hp <= 0) continue;
      const dx = z.x - H.x, dy = z.y - H.y, d = Math.hypot(dx, dy) || 1e-6;
      if (d - ENEMIES[z.type].r > 2.4) continue;
      wHit(R, z, 8 * th, dx / d, dy / d, 1.4, false, 'thorns', 'thorns'); n++;
    }
    if (n) perkFx(R, 'ring_thorns', H.x, H.y, { n, r: 2.4 });
  }
  return out;
}
// Ядро зовёт при убийстве (src — источник урона, как в damageZombie).
function combatOnKill(R, z, src){
  const W = R.wstate || combatInit(R), H = R.hero;
  const lv = perkLv(R, 'lowhp_leech');
  if (lv && H.hp > 0 && H.hp < H.hpMax * 0.5){ H.hp = Math.min(H.hpMax, H.hp + 3 * lv); perkFx(R, 'lowhp_leech', H.x, H.y, { heal: 3 * lv }); }
}
// Команды боя (ядро передаёт из raidCommand): { type: 'cons', i } — расходник R.cons[i]. → true, если применён.
function combatCommand(R, cmd){
  if (!cmd || cmd.type !== 'cons' || R.phase !== 'play') return false;
  const W = R.wstate || combatInit(R), c = (R.cons || [])[cmd.i];
  if (!c || c.n <= 0 || !CONS[c.id]) return false;
  const H = R.hero;
  const hp=H.hp;
  if (c.id === 'firebomb'){
    const S = CONS.firebomb.stats, map = MAPS[R.mapId];
    let best = null, bn = 0;                         // точка: зомби, вокруг которого больше всего других в радиусе огня
    for (const z of R.zombies){
      if (z.idle || z.hp <= 0 || Math.hypot(z.x - H.x, z.y - H.y) > S.throw + S.r * 0.5) continue;
      let n = 0; for (const o of R.zombies) if (!o.idle && Math.hypot(o.x - z.x, o.y - z.y) < S.r) n++;
      if (n > bn || (n === bn && best && z.id < best.id)){ bn = n; best = z; }
    }
    let tx = best ? best.x : H.x + Math.cos(H.face) * 4, ty = best ? best.y : H.y + Math.sin(H.face) * 4;
    const d = Math.hypot(tx - H.x, ty - H.y); if (d > S.throw){ tx = H.x + (tx - H.x) / d * S.throw; ty = H.y + (ty - H.y) / d * S.throw; }
    tx = clamp(tx, 0.5, map.w - 0.5); ty = clamp(ty, 0.5, map.h - 0.5);
    const h = { id: R.nextId++, kind: 'fire', shape: { type: 'circle', x: tx, y: ty, r: S.r }, tellAt: R.t, hitAt: R.t + S.fly, endAt: R.t + S.fly + S.burn,
                dmg: 0, src: 'hero', friendly: true, zdps: S.dps, burnAt: R.t + S.fly };
    if (typeof addHazard === 'function') addHazard(R, h); else { (R.hazards || (R.hazards = [])).push(h); emit(R, 'hazard', { id: h.id, kind: h.kind, shape: h.shape, lead: S.fly }); }
    W.fires.push(h); c.tx = tx; c.ty = ty;
  } else if (c.id === 'stim'){
    const S = CONS.stim.stats;
    H.hp = Math.min(H.hpMax, H.hp + S.heal);
    if (!(W.stimUntil > R.t)) R.mods.speed *= S.speed;
    W.stimUntil = R.t + S.time;
  }
  c.n--;
  raidProgress(R,'consUsed');
  emit(R, 'cons', { id: c.id, heal:H.hp-hp, x: H.x, y: H.y, left: c.n, tx: c.tx, ty: c.ty });   // tx,ty — куда летит огнесмесь
  delete c.tx; delete c.ty;
  return true;
}
// Заметное срабатывание перка → событие perk { id, x, y, … } (не чаще CFG.PERK_FX_GAP на id).
function perkFx(R, id, x, y, extra){
  const W = R.wstate; if (R.t - (W.perkAt[id] != null ? W.perkAt[id] : -99) < CFG.PERK_FX_GAP) return null;
  W.perkAt[id] = R.t; return emit(R, 'perk', Object.assign({ id, x, y }, extra || {}));
}
// Сколько зомби вплотную (ближе RING_R от края тела) — 0, если все они с одной стороны (пустой сектор шире RING_GAP):
// куча спереди — это «толпа в линии», а не окружение.
function ringCount(R){
  const H = R.hero, a = [];
  for (const z of R.zombies){ if (z.idle || z.hp <= 0) continue; if (Math.hypot(z.x - H.x, z.y - H.y) - ENEMIES[z.type].r < CFG.RING_R) a.push(Math.atan2(z.y - H.y, z.x - H.x)); }
  if (a.length < 2) return a.length;
  a.sort((x, y) => x - y);
  let gap = a[0] + Math.PI * 2 - a[a.length - 1];
  for (let i = 1; i < a.length; i++) gap = Math.max(gap, a[i] - a[i - 1]);
  return gap > CFG.RING_GAP ? 0 : a.length;
}
function rageOn(R){
  const lv = perkLv(R, 'lowhp_rage'), H = R.hero;
  return lv > 0 && H.hp < H.hpMax * (CFG.LOWHP + 0.1 * (lv - 1));
}
// Множитель паузы оружия: ярость, стимулятор.
function cdMul(R){ const W = R.wstate; return (rageOn(R) ? 0.75 : 1) * (W.stimUntil > R.t ? CONS.stim.stats.cd : 1); }
// Множитель урона попадания оружием по z: ярость, серия, тяжёлый враг, упор (ang — угол от линии удара, melee — бита/топор).
function wMul(R, z, melee, ang){
  const W = R.wstate; let k = 1;
  const rg = perkLv(R, 'lowhp_rage'); if (rg && rageOn(R)) k *= 1.5 + 0.2 * (rg - 1);
  const s = perkLv(R, 'streak_chain'); if (s && W.streak > 0 && R.t - W.streakAt < CFG.STREAK_GAP) k *= 1 + Math.min(W.streak, 10) * 0.04 * s;
  const b = perkLv(R, 'heavy_breaker'); if (b && isHeavy(z)) k *= 1 + 0.5 * b;
  const br = perkLv(R, 'line_brace'); if (br && melee && Math.abs(ang || 0) < 0.35) k *= 1 + 0.3 * br;
  return k;
}
// Попадание с учётом: профиль (tag), серия, подсечка. src уходит в damageZombie (оболочка различает 'bat','axe','nailer').
function wHit(R, z, dmg, dx, dy, knock, heavy, src, tag){
  const W = R.wstate, hp0 = Math.max(0, z.hp);
  const kill = damageZombie(R, z, dmg, dx, dy, knock, heavy, src);
  W.dmgBy[tag] = (W.dmgBy[tag] || 0) + Math.min(dmg, hp0);
  if (kill){ W.killsBy[tag] = (W.killsBy[tag] || 0) + 1; if (!W.hookKill) combatOnKill(R, z, src); }
  return kill;
}
// Учёт попадания основным оружием: серия (и «Кураж»), «Подсечка».
function weaponHitNote(R, z){
  if (R.wstate.wmods.length) raidProgress(R,'modHit');
  const W = R.wstate, H = R.hero;
  if (R.t - W.streakAt > CFG.STREAK_GAP) W.streak = 0;
  W.streak++; W.streakAt = R.t;
  if (W.streak === 10 && perkLv(R, 'streak_chain')) perkFx(R, 'streak_chain', H.x, H.y, { n: W.streak });
  const hl = perkLv(R, 'streak_heal');
  if (hl && W.streak % 10 === 0 && H.hp > 0){ const heal = 5 + 3 * (hl - 1); H.hp = Math.min(H.hpMax, H.hp + heal); perkFx(R, 'streak_heal', H.x, H.y, { heal, n: W.streak }); }
  if (perkLv(R, 'heavy_stagger') && isHeavy(z) && z.hp > 0){
    z.wHits = (z.wHits || 0) + 1;
    if (z.wHits % 3 === 0){ z.windAt = 0; z.wslow = 0.7; z.wslowUntil = R.t + 1.2; perkFx(R, 'heavy_stagger', z.x, z.y, { zid: z.id }); }
  }
}

function giveCharge(R,n){
  const H=R.hero;
  H.xp=R.opts.cards ? H.xp+n : Math.min(H.xpNext,H.xp+n);
  H.chargeUntil=R.t+CFG.CHARGE_T;
}
function useCharge(R){
  const H=R.hero;
  if (R.opts.cards || H.xp<H.xpNext) return false;
  H.xp=0;
  emit(R,'charged',{weapon:R.weapon,x:H.x,y:H.y});
  return true;
}
// Проверяем прямую до цели, включая закрытые двери и кузов. Крик в замахе важнее расстояния.
function clearAim(R,z){
  const H=R.hero, dx=z.x-H.x, dy=z.y-H.y;
  for (const w of R.solids){
    if (Math.max(H.x,z.x)<=w.x || Math.min(H.x,z.x)>=w.x+w.w ||
        Math.max(H.y,z.y)<=w.y || Math.min(H.y,z.y)>=w.y+w.h) continue;
    const ax=(w.x-H.x)/(dx||1e-12), bx=(w.x+w.w-H.x)/(dx||1e-12);
    const ay=(w.y-H.y)/(dy||1e-12), by=(w.y+w.h-H.y)/(dy||1e-12);
    if (Math.max(Math.min(ax,bx),Math.min(ay,by))<Math.min(Math.max(ax,bx),Math.max(ay,by))) return false;
  }
  for (const o of MAPS[R.mapId].rounds){
    const t=clamp(((o.x-H.x)*dx+(o.y-H.y)*dy)/(dx*dx+dy*dy||1),0,1);
    if ((H.x+t*dx-o.x)**2+(H.y+t*dy-o.y)**2 < o.r*o.r) return false;
  }
  return true;
}
function weaponTarget(R,range,ram=false,aim=null,arc=null){
  const H=R.hero;
  let best=null, dist=Infinity, priority=false;
  for (const z of R.zombies){
    if (z.idle || z.hp<=0) continue;
    const dx=z.x-H.x,dy=z.y-H.y,d=Math.hypot(dx,dy)-(R.weapon==='nailer'?0:ENEMIES[z.type].r);
    const urgent=z.cast?.kind==='scream';
    if (d>(ram && urgent?CFG.RAM_RANGE:range) || (priority && !urgent) || (urgent===priority && d>=dist)) continue;
    if (aim!=null && Math.abs(angWrap(Math.atan2(dy,dx)-aim))>arc/2) continue;
    if (!clearAim(R,z)) continue;
    best=z; dist=d; priority=urgent;
  }
  R.targetId=best?.id ?? null;
  return best;
}

// Вспомогательный слот не меняет цель, темп и приёмы основного оружия.
// Расходуем один заряд только при попадании по доступной живой цели.
function pulseTick(R){
  if (!R.firing || !R.ammo || !R.hasPulse || R.t<R.pulseAt) return;
  const H=R.hero;
  let target=null,dist=CFG.PULSE_RANGE;
  for (const z of R.zombies){
    if (z.idle || z.hp<=0) continue;
    const d=Math.hypot(H.x-z.x,H.y-z.y);
    if (d<=dist && clearAim(R,z)){ target=z; dist=d; }
  }
  if (!target) return;
  const {x:tx,y:ty}=target;
  R.ammo--; R.ammoSpent++; R.pulseAt=R.t+CFG.PULSE_CD;
  emit(R,'pulse',{x:H.x,y:H.y,tx,ty,left:R.ammo});
  damageZombie(R,target,CFG.PULSE_DMG,(tx-H.x)/(dist||1),(ty-H.y)/(dist||1),0,false,'pulse');
  if (!R.ammo){ R.firing=false; emit(R,'firing',{on:false}); }
}

// Тик боя: вызывается из stepRaid (core.js) после движения зомби и до подбора.
function combatTick(R){
  if (!R.wstate) combatInit(R);
  const W = R.wstate;
  if (R.events.length < W.evN) W.evN = 0;
  R.lamp = null;
  for (const z of R.zombies){ z.slow = z.wslowUntil > R.t ? z.wslow : 0; }
  if (W.stimUntil && R.t >= W.stimUntil){ R.mods.speed /= CONS.stim.stats.speed; W.stimUntil = 0; emit(R, 'perk', { id: 'stim_end', x: R.hero.x, y: R.hero.y }); }
  const rage = rageOn(R);
  if (rage !== W.rage){ W.rage = rage; if (rage) perkFx(R, 'lowhp_rage', R.hero.x, R.hero.y); }
  firesTick(R);
  WEAPON_TICK[weaponId(R)](R);
  for (const it of R.bag.items){ const f = EQUIP[it.id]; if (f) f(R, it); }
  shotsTick(R);
  pulseTick(R);
  R.shots = R.shots.filter(s => !s.dead && (s.wpn || R.bag.items.some(it => it.uid === s.uid)));
  if (!W.hookHurt || !W.hookKill) lazyHooks(R);
}
// Пока ядро не зовёт combatOnHurt/combatOnKill (до сведения), бой сам читает события тика: укусы и чужие убийства.
// Урон уже вычтен — уменьшение от перков возвращается лечением.
function lazyHooks(R){
  const W = R.wstate;
  for (let i = W.evN; i < R.events.length; i++){
    const e = R.events[i];
    if (e.wSeen) continue;
    if (e.type === 'heroHurt' && !W.hookHurt){ e.wSeen = true; const out = combatOnHurt(R, e.dmg, e.by); if (out < e.dmg) R.hero.hp += e.dmg - out; }
    else if (e.type === 'hit' && e.kill && !W.hookKill && !OWN_SRC[e.src]){ e.wSeen = true; combatOnKill(R, { id: e.id, type: e.kind, x: e.x, y: e.y }, e.src); }
  }
  W.evN = R.events.length;
}
const OWN_SRC = { bat: 1, axe: 1, nailer: 1, thorns: 1, fire: 1 };   // эти убийства бой учитывает сам (wHit)
// Огнесмесь: круг огня бьёт зомби каждые tickT и тормозит их; героя не трогает (friendly).
function firesTick(R){
  const W = R.wstate; if (!W.fires.length) return;
  const S = CONS.firebomb.stats;
  for (const h of W.fires){
    if (R.t < h.hitAt || R.t >= h.endAt) continue;
    const c = h.shape;
    for (const z of R.zombies){ if (z.hp > 0 && Math.hypot(z.x - c.x, z.y - c.y) < c.r + ENEMIES[z.type].r * 0.5) z.slow = Math.max(z.slow || 0, S.slow); }
    if (R.t + 1e-9 < h.burnAt) continue;
    h.burnAt = R.t + S.tickT;
    for (const z of R.zombies){
      if (z.hp <= 0 || Math.hypot(z.x - c.x, z.y - c.y) >= c.r + ENEMIES[z.type].r * 0.5) continue;
      if (z.idle) wakeZombie(R, z);
      wHit(R, z, h.zdps * S.tickT, 0, 0, 0, false, 'fire', 'fire');
    }
  }
  W.fires = W.fires.filter(h => R.t < h.endAt);
}

// --- бита ---
function batTick(R){
  const H = R.hero, m = R.mods, W = R.wstate, cd = CFG.BAT_CD * m.batCd * cdMul(R), range = CFG.BAT_RANGE + m.batRange;
  const every = Math.max(2, CFG.BAT_HEAVY_EVERY + m.heavyEvery);
  const heavy = (H.swings+1)%every===0 || (!R.opts.cards && H.xp>=H.xpNext);
  const near=weaponTarget(R,range,heavy && !!perkLv(R,'bat_ram'));
  if (!near || R.t - H.swingAt < cd) return;
  if (heavy) useCharge(R);
  H.swingAt = R.t; H.swings++; R.stats.swings++; H.aim = Math.atan2(near.y - H.y, near.x - H.x);
  if (heavy && perkLv(R,'bat_heavy')) perkFx(R,'bat_heavy',H.x,H.y);
  const spinLv = perkLv(R, 'bat_spin'), spin = spinLv > 0 && ringCount(R) >= CFG.RING_N;
  const arc = spin ? Math.PI * 2 : CFG.BAT_ARC * m.batArc;
  const hitList = [];
  for (const z of R.zombies){
    const dx = z.x - H.x, dy = z.y - H.y, d = Math.hypot(dx, dy) || 1e-6, ang = angWrap(Math.atan2(dy, dx) - H.aim);
    if (z.idle || z.hp<=0 || d - ENEMIES[z.type].r > range + (spin ? 0.3 : 0) || !clearAim(R,z)) continue;
    if (!spin && z !== near && Math.abs(ang) > arc / 2) continue;
    hitList.push([d, z, dx / d, dy / d, ang]);
  }
  hitList.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id);
  const maxHits = spin ? 4 + 2 * spinLv + m.batHits : CFG.BAT_MAX_HITS + m.batHits + (heavy ? 1 : 0);
  const dmg0 = CFG.BAT_DMG * m.batDmg * (heavy ? CFG.BAT_HEAVY_DMG * m.batHeavyDmg : 1), knock0 = (heavy ? CFG.BAT_HEAVY_KNOCK : CFG.BAT_KNOCK) * m.knock;
  const tag = spin ? 'bat:spin' : heavy ? 'bat:heavy' : 'bat', spinK = spin ? 0.75 : 1;   // круговой удар слабее прицельного
  let hits = 0; const hit = {};
  for (const [, z, dx, dy, ang] of hitList.slice(0, maxHits)){
    const brace = perkLv(R, 'line_brace') && Math.abs(ang) < 0.35 ? 1 + 0.3 * perkLv(R, 'line_brace') : 1;
    wHit(R, z, dmg0 * spinK * wMul(R, z, true, ang), dx, dy, knock0 * brace, heavy, 'bat', tag); hit[z.id] = 1; hits++; weaponHitNote(R, z);
  }
  if (spin && hits) perkFx(R, 'bat_spin', H.x, H.y, { n: hits, r: range });
  let ram = 0;
  const ramLv = perkLv(R, 'bat_ram');
  if (heavy && ramLv){                                // «Таран»: полоса перед героем, всем — урон сильного удара и отброс вдоль удара
    const len = CFG.RAM_RANGE + 2 * (ramLv - 1), ux = Math.cos(H.aim), uy = Math.sin(H.aim);
    for (const z of R.zombies){
      if (hit[z.id] || z.idle || z.hp <= 0) continue;
      const px = z.x - H.x, py = z.y - H.y, along = px * ux + py * uy, perp = Math.abs(px * uy - py * ux);
      if (along < 0 || along > len + ENEMIES[z.type].r || perp > 0.6 + ENEMIES[z.type].r || !clearAim(R,z)) continue;
      wHit(R, z, dmg0 * wMul(R, z, true, 0), ux, uy, knock0, true, 'bat', 'bat:ram'); ram++; weaponHitNote(R, z);
    }
    perkFx(R, 'bat_ram', H.x, H.y, { aim: H.aim, len, w: 1.2, n: ram });
  }
  R.stats.batHits += hits + ram;
  const e = emit(R, 'swing', { weapon: 'bat', aim: H.aim, heavy, hits: hits + ram, arc, range, target: near.id, spin: spin || undefined, ram: ram || undefined });
  if (heavy && hits + ram){ e.stop = CFG.HITSTOP; e.vib = CFG.HIT_VIB; e.shake = CFG.HIT_SHAKE; }
}

// --- топор: замах (событие windup) → широкий тяжёлый удар; раненых добивает ---
function axeTick(R){
  const H = R.hero, m = R.mods, W = R.wstate, S = WEAPONS.axe.stats, range = S.range + m.axeRange;
  if (W.windAt){
    if (R.t - W.windAt + 1e-9 < S.wind) return;
    W.windAt = 0; axeStrike(R, range + S.slack + (W.charged?CFG.CHARGE_AXE_REACH:0)); W.charged=false; return;
  }
  const cd = S.cd * m.axeCd * cdMul(R) * (W.haste > 0 ? 0.6 : 1);
  const near=weaponTarget(R,range);
  if (!near || R.t - W.swingAt < cd) return;
  W.charged=useCharge(R);
  if (W.haste > 0){ W.haste--; perkFx(R, 'axe_haste', H.x, H.y, { left: W.haste }); }
  W.windAt = R.t; W.swingAt = R.t + S.wind; W.windAim = Math.atan2(near.y - H.y, near.x - H.x); H.aim = W.windAim;
  emit(R, 'windup', { weapon: 'axe', aim: W.windAim, charged:W.charged, time: S.wind, target: near.id });
}
function axeStrike(R, reach){
  const H = R.hero, m = R.mods, W = R.wstate, S = WEAPONS.axe.stats, arc = S.arc * m.axeArc * (W.charged?CFG.CHARGE_AXE_ARC:1);
  H.swingAt = R.t; H.swings++; R.stats.swings++;
  // прицел подправляется к ближнему в секторе (замах заметен, но мимо стоящего рядом не промахиваемся)
  const near=weaponTarget(R,reach,false,W.windAim,arc);
  H.aim = near ? Math.atan2(near.y - H.y, near.x - H.x) : W.windAim;
  const ring = ringCount(R), quake = perkLv(R, 'axe_quake') > 0 && ring >= CFG.RING_N;
  const hitList = [];
  for (const z of R.zombies){
    if (z.hp <= 0) continue;
    const dx = z.x - H.x, dy = z.y - H.y, d = Math.hypot(dx, dy) || 1e-6, ang = angWrap(Math.atan2(dy, dx) - H.aim);
    if (z.idle || d - ENEMIES[z.type].r > reach || Math.abs(ang) > arc / 2 || !clearAim(R,z)) continue;
    hitList.push([d, z, dx / d, dy / d, ang]);
  }
  hitList.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id);
  const dmg0 = S.dmg * m.axeDmg, knock0 = S.knock * m.axeKnock, exec = S.exec + m.axeExec;
  let hits = 0, execs = 0, kills = 0; const hit = {};
  for (const [, z, dx, dy, ang] of hitList.slice(0, S.hits)){
    const kill = wHit(R, z, dmg0 * wMul(R, z, true, ang), dx, dy, knock0 * (perkLv(R, 'line_brace') && Math.abs(ang) < 0.35 ? 1 + 0.3 * perkLv(R, 'line_brace') : 1), true, 'axe', 'axe');
    hits++; hit[z.id] = 1; weaponHitNote(R, z);
    if (kill) kills++;
    if (!kill && z.hp > 0 && z.hp < z.hpMax * (exec + (z.type==='loader' && perkLv(R,'axe_exec') ? CFG.EXEC_HEAVY : 0)) && !(z.boss || (ENEMIES[z.type] || {}).boss)){
      wHit(R, z, z.hp + 1, dx, dy, 0, false, 'axe', 'axe:exec'); execs++;
      emit(R, 'execute', { id: z.id, x: z.x, y: z.y });
      if (perkLv(R,'axe_exec')) perkFx(R,'axe_exec',z.x,z.y);
    }
  }
  let pushed = 0;
  if (quake){                                         // «Обух о землю»: круг 2,2 м (+0,4 за уровень) — отброс и торможение всем, кого не задел взмах
    const lv = perkLv(R, 'axe_quake'), r = 2.2 + 0.4 * (lv - 1);
    for (const z of R.zombies){
      if (z.hp <= 0 || z.idle) continue;
      const dx = z.x - H.x, dy = z.y - H.y, d = Math.hypot(dx, dy) || 1e-6; if (d - ENEMIES[z.type].r > r) continue;
      z.wslow = 0.5; z.wslowUntil = R.t + 1; z.windAt = 0;
      if (!hit[z.id]){ wHit(R, z, 4 * lv, dx / d, dy / d, 1.2, false, 'axe', 'axe:quake'); pushed++; }
    }
    perkFx(R, 'axe_quake', H.x, H.y, { r, n: pushed });
  }
  if (kills+execs && perkLv(R,'axe_haste')){
    W.haste=1; perkFx(R,'axe_haste',H.x,H.y,{left:1});
  }
  R.stats.batHits += hits;
  const e = emit(R, 'swing', { weapon: 'axe', aim: H.aim, heavy: true, hits, arc, range: reach, execs: execs || undefined, quake: quake || undefined });
  if (hits){ e.stop = CFG.HITSTOP * 1.3; e.vib = CFG.HIT_VIB; e.shake = CFG.HIT_SHAKE * 1.2; }
}

// --- гвоздомёт-очередь: лента mag гвоздей с паузой rate, затем перезарядка; последний гвоздь — по перку группы excl 'last' ---
function nailerTick(R){
  const H = R.hero, m = R.mods, W = R.wstate, S = WEAPONS.nailer.stats, mag = S.mag + m.nlrMag;
  W.mag = mag; if (W.ammo > mag) W.ammo = mag;
  if (W.reloadUntil){
    if (R.t + 1e-9 < W.reloadUntil){ R.targetId=null; return; }
    W.reloadUntil = 0; W.ammo = mag; W.shot = 0;
  }
  const range = S.range + m.nlrRange, z = weaponTarget(R,range);
  if (R.t + 1e-9 < W.nextAt) return;
  if (!z){
    if (W.ammo < mag && R.t - W.idleAt >= S.idleReload) nailerReload(R);   // пауза без целей — дозарядиться
    return;
  }
  W.idleAt = R.t;
  const i = mag - W.ammo, last = W.ammo === 1;
  const d = Math.hypot(z.x - H.x, z.y - H.y) || 1, a0 = Math.atan2(z.y - H.y, z.x - H.x);
  const off = S.spread * m.nlrSpread * ((i % 3) - 1);            // детерминированный разброс: -, 0, + по кругу
  H.aim = a0;
  const charged=useCharge(R);
  const lastKind = last || charged ? (perkLv(R, 'nlr_last_spike') ? 'spike' : perkLv(R, 'nlr_last_fan') ? 'fan' : perkLv(R, 'nlr_last_shock') ? 'shock' : charged ? 'spike' : null) : null;
  const dmg = S.dmg * m.nlrDmg;
  if (lastKind === 'fan'){
    for (let k = 0; k < 8; k++) nailShot(R, a0 + k * Math.PI / 4, { dmg: dmg * 1.5, pierce: m.nlrPierce, tag: 'nailer:fan' });
    perkFx(R, 'nlr_last_fan', H.x, H.y, { n: 8 });
  } else if (lastKind === 'spike'){
    nailShot(R, a0, { dmg: dmg * 4, pierce: 99, knock: 1.2, heavy: true, hitR: 0.4, ttl: S.ttl * 1.5, big: 'spike', tag: 'nailer:spike' });
    perkFx(R, 'nlr_last_spike', H.x, H.y, { aim: a0 });
  } else if (lastKind === 'shock'){
    nailShot(R, a0, { dmg, pierce: 0, big: 'shock', tag: 'nailer:shock' });
  } else {
    nailShot(R, a0 + off, { dmg, pierce: m.nlrPierce, tag: 'nailer' });
    if (m.nlrPair) nailShot(R, a0 + off + (i % 2 ? 0.16 : -0.16), { dmg, pierce: m.nlrPierce, tag: 'nailer' });
  }
  W.ammo--; W.shot++;
  emit(R, 'burstShot', { i, n: mag, last, charged, aim: a0, x: H.x, y: H.y, kind: lastKind || undefined });
  W.nextAt = R.t + S.rate * m.nlrRate * cdMul(R);
  if (W.ammo <= 0) nailerReload(R);
}
function nailerReload(R){
  const W = R.wstate, time = WEAPONS.nailer.stats.reload * R.mods.nlrReload * cdMul(R);
  W.reloadUntil = R.t + time; W.ammo = 0; emit(R, 'reload', { time });
}
function nailShot(R, a, o){
  const H = R.hero, S = WEAPONS.nailer.stats;
  const s = { id: R.nextId++, type: 'nail', wpn: true, src: 'nailer', uid: 0, x: H.x, y: H.y, vx: Math.cos(a) * S.speed, vy: Math.sin(a) * S.speed, age: 0,
              ttl: o.ttl || S.ttl, pierce: o.pierce || 0, bounce: 0, hits: {}, dmg: o.dmg, knock: o.knock != null ? o.knock : S.knock, hitR: o.hitR || S.hitR,
              heavy: !!o.heavy, big: o.big, tag: o.tag };
  R.shots.push(s); return s;
}
// «Последний — заряд»: взрыв гвоздя
function nailShock(R, s){
  const r = 2.2; let n = 0;
  for (const z of R.zombies){
    if (z.hp <= 0) continue;
    const dx = z.x - s.x, dy = z.y - s.y, d = Math.hypot(dx, dy) || 1e-6; if (d - ENEMIES[z.type].r > r) continue;
    const k = isHeavy(z) ? 2 : 1;
    z.wslow = 0.5; z.wslowUntil = R.t + 1.5;
    wHit(R, z, 18 * k * R.mods.nlrDmg * wMul(R, z, false, 0), dx / d, dy / d, 0.9, isHeavy(z), 'nailer', 'nailer:shock'); n++;
    if (isHeavy(z)) z.windAt = 0;
  }
  emit(R, 'burst', { id: s.id, x: s.x, y: s.y, r, src: 'nailer' });
  perkFx(R, 'nlr_last_shock', s.x, s.y, { r, n });
}
const WEAPON_TICK = { bat: batTick, axe: axeTick, nailer: nailerTick };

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
      const S = ITEMS.nailgun.stats, hitR = s.wpn ? s.hitR : S.hitR;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.age > s.ttl || inWall(R, s.x, s.y) || s.x < 0 || s.y < 0 || s.x > map.w || s.y > map.h){
        s.dead = true; if (s.big === 'shock' && !s.boom){ s.boom = true; nailShock(R, s); } continue;
      }
      for (const z of R.zombies){
        if (z.hp <= 0 || s.hits[z.id] || Math.abs(z.x - s.x) > 1.3 || Math.abs(z.y - s.y) > 1.3) continue;
        if (Math.hypot(z.x - s.x, z.y - s.y) > hitR + ENEMIES[z.type].r) continue;
        s.hits[z.id] = 1; const sp = Math.hypot(s.vx, s.vy) || 1;
        if (s.wpn){                                   // гвоздь основного оружия: числа на самом снаряде
          if (s.big === 'shock'){ s.dead = true; s.boom = true; nailShock(R, s); break; }
          wHit(R, z, s.dmg * wMul(R, z, false, 0), s.vx / sp, s.vy / sp, s.knock, s.heavy, 'nailer', s.tag); weaponHitNote(R, z);
          if (s.pierce > 0){ if (!s.big && perkLv(R,"nlr_pierce")) perkFx(R,"nlr_pierce",s.x,s.y); s.pierce--; continue; }
          s.dead = true; break;
        }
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

function levelCheck(R){
  const H = R.hero;
  if (R.phase !== 'play' || H.xp < H.xpNext) return;
  H.xp -= H.xpNext; H.level++; H.xpNext = Math.round(CFG.XP_BASE * Math.pow(CFG.XP_GROW, H.level - 1));
  R.phase = 'levelup'; R.choice = rollUpgrades(R); emit(R, 'levelup', { level: H.level, choice: R.choice.map(u => u.id) });
}
// Можно ли предложить перк: лимит, вещь в рюкзаке, оружие, ближний бой, взаимоисключение (excl).
function upgradeOk(R, u){
  if ((R.upLv[u.id] || 0) >= (u.max || 1)) return false;
  if (u.needs && !bagHas(R, u.needs)) return false;
  const w = weaponId(R);
  if (u.weapon && u.weapon !== w) return false;
  if (u.melee && w === 'nailer') return false;
  if (u.excl && UPGRADES.some(o => o.excl === u.excl && o.id !== u.id && R.upLv[o.id])) return false;
  return true;
}
function upgradeWeight(u){ return u.needs ? 2 : u.weapon ? 1.5 : u.tag === 'util' ? 0.8 : 1; }
function rollUpgrades(R){                          // 3 разных; перки вещей рюкзака вдвое вероятнее, своего оружия — в полтора раза
  const pool = UPGRADES.filter(u => upgradeOk(R, u)), out = [];
  while (out.length < 3 && pool.length){
    let sum = 0; for (const u of pool) sum += upgradeWeight(u);
    let r = R.rnd() * sum, k = 0;
    for (; k < pool.length - 1; k++){ r -= upgradeWeight(pool[k]); if (r <= 0) break; }
    out.push(pool[k]); pool.splice(k, 1);
  }
  return out;
}
function applyUpgrade(R, u){
  R.upgrades.push(u.id); R.upLv[u.id] = (R.upLv[u.id] || 0) + 1;
  applyMods(R, u);
  if (u.hero){ const H = R.hero; if (u.hero.hpMax){ H.hpMax += u.hero.hpMax; } if (u.hero.heal) H.hp = Math.min(H.hpMax, H.hp + u.hero.heal); }
}
/* КОНЕЦ ЯДРА */
