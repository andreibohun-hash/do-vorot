'use strict';
// raidx.js — расширение рейда v0.3 (владелец — тред «Рейд-оболочка»): всё новое в рейде поверх render/fx/juice.
// Мир из MAPS[id] (зоны с материалом земли, стены по kind, круглые препятствия, вода с бродом и мостом, тропа, ориентиры,
// горловины-ворота, двери, площадки пикапа, тайники, короткие пути), пикап «уехал / вернулся / едет», опасные приёмы
// R.hazards, босс, крикун и пухляк, оружие в руке, перки, расходники, рация и HUD рейда.
// app.js зовёт пять точек: start(R) при входе в рейд, event(e, R, vt) на каждое событие ядра, frame(R, vt, dt) каждый кадр,
// labels(R, list) — дописать подписи в мире, end() при выходе на ферму. render.js зовёт buildWorld / buildTruck / truckSync /
// swingS, если карта v0.3 (есть MAPS[id].zones). Всё с защитными умолчаниями: на старом ядре точки ничего не делают.
// Координаты ядра: x вправо, y вглубь; в сцене X = x, Z = −y. Время эффектов — визуальные часы vt (замирают на стоп-кадре).
const XCFG = {
  TEX_M: 4,             // текстура земли повторяется каждые столько метров
  PATH_W: 1.7,          // ширина тропы, м
  TRUCK_OFF: 34,        // куда уезжает пикап от площадки, м (за край карты)
  TRUCK_ARRIVE_S: 2.4,  // последний отрезок приезда задним ходом, с
  TRUCK_LEAVE_S: 3.2,   // отъезд после высадки, с
  GATE_OPEN_R: 7,       // ворота горловины распахиваются, когда герой ближе, м
  GATE_OPEN_S: 0.75,    // время распахивания, с
  DOOR_OPEN_S: 0.9,     // дверь поста открывается, с
  HAZ_POOL: 18,         // предупреждений на земле одновременно
  ZONE_PLAQUE_S: 1.7,   // плашка зоны на экране, с (компактная, над боем не висит)
  RADIO_S: 2.6,         // пузырь рации: база, с (+ на длину текста); 0.3.2: 3,4 → 2,6
  RADIO_CH_S: 0.028,    // + с на символ
  RADIO_DUP_S: 12,      // одинаковая реплика рации не повторяется в течение, с
  // 0.3.2 «с учётом попапов ничего не видно»: все сообщения рейда — в одну очередь, по одному, в полосе под верхним HUD
  // (не над героем); в бою (рядом зомби) — полупрозрачнее и короче
  NOTE_S: 1.5,          // сколько держится сообщение, с (крупное — BIG_S; при очереди — короче)
  NOTE_BIG_S: 1.8,
  NOTE_MIN_S: 0.9,      // нижний предел при длинной очереди
  NOTE_Q: 4,            // длина очереди: лишнее старое выкидывается
  FIGHT_R: 6,           // «в бою»: бодрствующий зомби ближе, м
  XP_STREAK_S: 0.7,     // окно серии опыта, с
  FIND_FREEZE_MS: 220,  // редкая находка: зависание кадра, мс
  FIND_CARD_S: 2.2,     // карточка редкой находки, с
  AXE_SWING_S: 0.42,    // замах топора на экране, с (бита — RCFG.SWING_S)
  NAIL_AIM_S: 0.7,      // сколько гвоздомёт держится у плеча после выстрела, с
  EDGE_PAD: 24,         // отступ указателей края, px
};
// Материал земли зоны по группе и индексу (MAPS[id].zones[i].ground, если ядро задало, — важнее)
const XGROUND = { sawmill: ['grass', 'concrete', 'planks'], depot: ['gravel', 'pit', 'slabs'], industry: ['slabs', 'concrete', 'gravel'] };
const XOUTSIDE = { sawmill: 0x6f6a5c, depot: 0x5e6670, industry: 0x5a4a40 };
// v0.4 этап 4: Промзона — ржавый тон земли (поверх тех же текстур), эстакада и нижний путь размечены
const XTINT = { industry: 0xd9b89a };
// подписи тайников Промзоны (id из ядра): что внутри и зачем идти
const XSTASH = { garage: ['garage', 'Гараж', 'импульсник · заряды'], warehouse: ['warehouse', 'Склад', 'заряды'], supply: ['ammo', 'Снабжение', 'заряды по пути'] };
// Цвета приёмов: красный — босс, жёлтый — крик, ядовитый — взрыв пухляка, голубой — ток, рыжий — огонь
const XHAZ = { charge: 0xff4a2a, log: 0xff6a2a, punch: 0xff3a3a, rails: 0x5fe0ff, scream: 0xffd23a, burst: 0xc6e83a, fire: 0xff8a2a };
const XNAMES = { foreman: 'Бригадир', driver: 'Вожатый', screamer: 'Крикун', bloater: 'Пухляк' };
// что делает босс — подпись у спящего (справка оболочки; правила в ядре)
const BOSS_TELL = { foreman: 'рывок по прямой и бревно — уходи вбок', driver: 'разряд по рельсам — не стой на путях' };
const XWHO = { driver: 'Водитель', ranger: 'Лесничий', marta: 'Марта', doc: 'Док' };   // кто говорит по рации (RADIO[id].who)

const RaidX = (() => {
  let W = null;                                  // мир текущего рейда
  let hud = null;                                // DOM рейда (создаётся один раз)
  let hz = null;                                 // пул предупреждений на земле (в сцене, переживает рейды)
  const rnd0 = mulberry32(0x7261696e);           // визуальный разброс (PROTO-BASE §5)
  const V = new THREE.Vector3();
  const has = id => !!(window.Assets && Assets.has && Assets.has(id));
  const clamp01 = k => k < 0 ? 0 : k > 1 ? 1 : k;
  const ease = k => EASE.out(k), easeBack = k => EASE.back(k, 1.7);   // общий набор изингов (assets.js)
  const P = (g, c, p, r, s) => ({ g, c, p, r, s });
  const bx = (w, h, d) => Models.box(+w.toFixed(2), +h.toFixed(2), +d.toFixed(2));
  const cy = (rt, rb, h, n) => Models.cyl(+rt.toFixed(2), +rb.toFixed(2), +h.toFixed(2), n);
  const J = () => typeof Juice !== 'undefined' && Juice.puff ? Juice : null;
  const rm = () => !!(Render.reducedMotion);
  function sfx(n, o){ if (typeof Sfx !== 'undefined') Sfx.play(n, o); }
  function vib(p){ if (typeof Sfx !== 'undefined') Sfx.vibrate(p); }
  function glog(kind, name, info){ if (typeof Game !== 'undefined') Game.log(kind, name, info); }
  function fxlog(name, dur, info){ if (typeof Game !== 'undefined' && Game.fx) Game.fx(name, dur, info); }

  // ==================================================================================================================
  // Текстуры земли: холст 256 px на XCFG.TEX_M метров, рисуется один раз на материал, повторяется по зоне.
  // ==================================================================================================================
  const TEX = {};
  function canvas(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  const hex = (c, a) => 'rgba(' + ((c >> 16) & 255) + ',' + ((c >> 8) & 255) + ',' + (c & 255) + ',' + (a === undefined ? 1 : a) + ')';
  function groundTex(kind){
    if (TEX[kind]) return TEX[kind];
    const c = canvas(256, 256), g = c.getContext('2d'), r = mulberry32(kind.length * 7919 + kind.charCodeAt(0));
    const fill = (col) => { g.fillStyle = hex(col); g.fillRect(0, 0, 256, 256); };
    const blots = (n, cols, s0, s1, a) => { for (let i = 0; i < n; i++){ g.fillStyle = hex(cols[i % cols.length], a); const s = s0 + r() * (s1 - s0); g.beginPath(); g.ellipse(r() * 256, r() * 256, s, s * (0.5 + r() * 0.6), r() * 3, 0, 6.3); g.fill(); } };
    if (kind === 'grass'){
      fill(0x92ad5e); blots(40, [0x86a253, 0x9fba68, 0x8aa858], 10, 34, 0.55); blots(8, [0xa48e62], 6, 14, 0.35);
      for (let i = 0; i < 900; i++){ const x = r() * 256, y = r() * 256; g.strokeStyle = hex(r() < 0.5 ? 0x7a9748 : 0xb0c879, 0.8); g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 3 - r() * 4); g.stroke(); }
    } else if (kind === 'concrete' || kind === 'pit'){
      fill(kind === 'pit' ? 0x99958c : 0xb2ada2); blots(30, [0xa7a296, 0xbcb7ab], 8, 30, 0.5);
      for (let i = 0; i < 1400; i++){ g.fillStyle = hex(r() < 0.5 ? 0x8f8b82 : 0xc8c3b8, 0.6); g.fillRect(r() * 256, r() * 256, 1.5, 1.5); }
      g.strokeStyle = hex(0x6f6b64, 0.7); g.lineWidth = 2; for (const p of [0, 128]){ g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(256, p); g.stroke(); }
      blots(kind === 'pit' ? 9 : 4, [0x4a4640], 8, 26, kind === 'pit' ? 0.35 : 0.18);    // масляные пятна
      g.strokeStyle = hex(0x6f6b64, 0.5); g.lineWidth = 1; for (let i = 0; i < 4; i++){ let x = r() * 256, y = r() * 256; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++){ x += (r() - 0.5) * 30; y += (r() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
    } else if (kind === 'planks'){
      for (let row = 0; row < 8; row++){
        const y = row * 32, tone = [0xb08a5e, 0xb89366, 0xa98458, 0xb48e62][row % 4]; g.fillStyle = hex(tone); g.fillRect(0, y, 256, 32);
        for (let i = 0; i < 26; i++){ g.strokeStyle = hex(0x9c6f3e, 0.35); g.lineWidth = 1; const yy = y + 3 + r() * 26; g.beginPath(); g.moveTo(r() * 256, yy); g.lineTo(r() * 256, yy + (r() - 0.5) * 2); g.stroke(); }
        g.fillStyle = hex(0x6e5034, 0.55); g.fillRect(0, y + 30, 256, 2);
        const off = (row % 2) * 96 + r() * 20; for (let x = off; x < 256 + 96; x += 192){ g.fillRect(x % 256, y, 2, 30); g.fillStyle = hex(0x3a3a3a, 0.6); g.fillRect((x % 256) + 5, y + 6, 2, 2); g.fillRect((x % 256) + 5, y + 22, 2, 2); g.fillStyle = hex(0x6e5034, 0.55); }
      }
    } else if (kind === 'gravel'){
      fill(0x8d8577); blots(24, [0x857d70, 0x989081], 10, 30, 0.5);
      for (let i = 0; i < 2600; i++){ g.fillStyle = hex([0x6f685c, 0xa59d8e, 0x7e776b, 0xb3ab9b, 0x5f594f][i % 5], 0.85); const s = 1 + r() * 2.4; g.beginPath(); g.ellipse(r() * 256, r() * 256, s, s * 0.8, r() * 3, 0, 6.3); g.fill(); }
    } else if (kind === 'slabs'){
      fill(0x5f6a58);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++){ const t = [0xa4a89c, 0x9ba093, 0xaeb2a5, 0x979c8f][(i * 2 + j) % 4]; g.fillStyle = hex(t); g.fillRect(i * 128 + 3, j * 128 + 3, 122, 122);
        for (let k = 0; k < 200; k++){ g.fillStyle = hex(r() < 0.5 ? 0x8a8e82 : 0xbfc3b6, 0.6); g.fillRect(i * 128 + 3 + r() * 122, j * 128 + 3 + r() * 122, 1.5, 1.5); } }
      blots(10, [0x6f8a4a], 3, 7, 0.55);                                                    // мох в швах
    } else if (kind === 'path'){
      g.clearRect(0, 0, 256, 256);
      const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(150,118,80,0)'); gr.addColorStop(0.22, 'rgba(150,118,80,0.85)'); gr.addColorStop(0.78, 'rgba(150,118,80,0.85)'); gr.addColorStop(1, 'rgba(150,118,80,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 500; i++){ const y = 40 + r() * 176; g.fillStyle = hex(r() < 0.5 ? 0x7d6142 : 0xbfa27a, 0.5); g.fillRect(r() * 256, y, 2, 2); }
      g.strokeStyle = 'rgba(110,84,56,0.35)'; g.lineWidth = 3; for (const y of [96, 160]){ g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 256; x += 32) g.lineTo(x, y + Math.sin(x * 0.05) * 4); g.stroke(); }   // колеи
    } else if (kind === 'water'){
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 70; i++){ g.strokeStyle = 'rgba(200,235,245,0.9)'; g.lineWidth = 1.5 + r() * 2; const x = r() * 256, y = r() * 256, l = 14 + r() * 30; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3, x + l, y); g.stroke(); }
      for (let i = 0; i < 40; i++){ g.fillStyle = 'rgba(150,190,205,0.5)'; g.beginPath(); g.ellipse(r() * 256, r() * 256, 6 + r() * 14, 3 + r() * 5, 0, 0, 6.3); g.fill(); }
    } else if (kind === 'pad'){
      g.fillStyle = 'rgba(70,70,72,0.85)'; g.fillRect(0, 0, 256, 256);
      g.setLineDash([22, 14]); g.strokeStyle = '#f2c21c'; g.lineWidth = 12; g.strokeRect(12, 12, 232, 232); g.setLineDash([]);
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(70, 110, 80, 44); g.fillRect(150, 92, 38, 62); g.beginPath(); g.arc(96, 162, 14, 0, 6.3); g.arc(166, 162, 14, 0, 6.3); g.fill();
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    if ('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return (TEX[kind] = t);
  }
  const CLONES = [];   // клоны текстур земли текущего мира: освобождаются при следующей сборке и в end()
  function texClone(kind){ const t = groundTex(kind).clone(); t.needsUpdate = true; CLONES.push(t); return t; }
  function freeClones(){ for (const t of CLONES) t.dispose(); CLONES.length = 0; }
  function texRepeat(kind, rx, ry){ const t = texClone(kind); t.repeat.set(rx, ry); return t; }
  // Табличка с надписью (ворота зоны, лоток): холст → плоскость
  // Текстура таблички — одна на надпись (кэш SIGN): надписей фиксированное число, рейд их не создаёт заново (утечка +1 текстура за рейд, QA 11.12)
  const SIGN = {};
  function signMesh(text, w, h, bg, fg){
    const key = [text, w, h, bg, fg].join('|');
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: SIGN[key] || (SIGN[key] = signTex(text, w, h, bg, fg)) }));
  }
  function signTex(text, w, h, bg, fg){
    const c = canvas(512, Math.round(512 * h / w)), g = c.getContext('2d');
    g.fillStyle = hex(bg); g.fillRect(0, 0, c.width, c.height); g.strokeStyle = hex(0x2b2219); g.lineWidth = 14; g.strokeRect(7, 7, c.width - 14, c.height - 14);
    g.fillStyle = hex(fg); g.font = '900 ' + Math.round(c.height * 0.52) + 'px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = Math.round(c.height * 0.52); while (g.measureText(text).width > c.width - 50 && fs > 20){ fs -= 4; g.font = '900 ' + fs + 'px Nunito, system-ui, sans-serif'; }
    g.fillText(text, c.width / 2, c.height / 2 + 4);
    const t = new THREE.CanvasTexture(c); if ('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // ==================================================================================================================
  // Стены по kind: склейка примитивов в один меш (длинная сторона — вдоль X), свой материал на стену (для гашения).
  // ==================================================================================================================
  const WALL_H = { pit: 0.1, substation: 2.6, stack: 1.9, logs: 1.4, shed: 3.0, machine: 1.6, conveyor: 1.2, tram: 2.7, fence: 1.45, dock: 1.15, booth: 2.7, wagon: 2.6, container: 2.6, platform: 0.7, crate: 1.5 };
  function wallParts(kind, L, S, r, depot){
    const p = [];
    if (kind === 'stack'){
      const n = Math.max(1, Math.round(L / 2.3)), l = L / n;
      for (let i = 0; i < n; i++){
        const h = 1.2 + r() * 0.8, layers = Math.max(3, Math.round(h / 0.17)), x0 = -L / 2 + (i + 0.5) * l, sh = (r() - 0.5) * 0.2;
        for (let k = 0; k < layers; k++) p.push(P(bx(l * 0.95, 0.15, S * 0.92), [0xd59b4d, 0xe8c07c, 0xc98c40][(k + i) % 3], [x0 + sh + (r() - 0.5) * 0.08, 0.08 + k * 0.17, (r() - 0.5) * 0.06]));
        for (let k = 2; k < layers; k += 3) for (const sx of [-0.35, 0.35]) p.push(P(bx(0.08, 0.03, S * 0.96), 0x7a5232, [x0 + sh + sx * l, 0.17 * k - 0.01, 0]));
      }
    } else if (kind === 'logs'){
      const segs = Math.max(1, Math.round(L / 5)), sl = L / segs;
      for (let s = 0; s < segs; s++){
        const k0 = Math.max(1, Math.min(4, Math.floor(S / 0.55))), rr = S / (2 * k0), x0 = -L / 2 + (s + 0.5) * sl, ll = sl * (0.88 + r() * 0.1);
        for (let row = 0; row < k0; row++) for (let i = 0; i < k0 - row; i++){
          const z = -S / 2 + rr + i * 2 * rr + row * rr, y = rr + row * rr * 1.72, lr = rr * (0.9 + r() * 0.12);
          p.push(P(cy(lr, lr, ll, 10), [0x8a5a32, 0x9c6a3a, 0x7a4f2c][(i + row) % 3], [x0 + (r() - 0.5) * 0.2, y, z], [0, 0, Math.PI / 2]));
          for (const e of [-1, 1]) p.push(P(cy(lr * 0.85, lr * 0.85, 0.03, 10), 0xe0b27a, [x0 + e * ll / 2, y, z], [0, 0, Math.PI / 2]));
        }
      }
    } else if (kind === 'shed' && S < 1.6){   // стена цеха / поста: кирпич или доска, без кровли
      const H = 2.9, col = depot ? 0x9a5a44 : 0x9c4a32;
      p.push(P(bx(L, H, S), col, [0, H / 2, 0])); p.push(P(bx(L + 0.06, 0.18, S + 0.12), depot ? 0xd9cbb0 : 0xe8dcc0, [0, H, 0]));
      for (let x = -L / 2 + 1.5; x < L / 2 - 1; x += 3) p.push(P(bx(0.24, H, S + 0.06), shade(col, 0.82), [x, H / 2, 0]));
    } else if (kind === 'pit'){              // смотровая яма: проём в полу, кромка в полоску, рельсы над ней
      p.push(P(bx(L, 0.04, S), 0x1e1c1a, [0, 0.02, 0]));
      for (const e of [-1, 1]){ p.push(P(bx(L + 0.3, 0.12, 0.18), 0x3e434a, [0, 0.14, e * (S / 2 - 0.25)])); }
      for (let x = -L / 2 + 0.2; x < L / 2; x += 0.5) for (const e of [-1, 1]) p.push(P(bx(0.25, 0.06, 0.12), (Math.round(x * 2) % 2) ? 0x2b2b2b : 0xf2c21c, [x, 0.07, e * (S / 2 + 0.06)]));
      for (const e of [-1, 1]) p.push(P(bx(0.12, 0.06, S + 0.4), 0xf2c21c, [e * (L / 2 + 0.06), 0.07, 0]));
    } else if (kind === 'substation'){       // подстанция: трансформаторы, изоляторы, ограждение
      const n = Math.max(1, Math.round(L / 2.6));
      for (let i = 0; i < n; i++){ const x = -L / 2 + (i + 0.5) * L / n; p.push(P(bx(L / n * 0.7, 2.0, S * 0.55), 0x7f8a72, [x, 1.0, 0])); for (const z of [-0.5, 0, 0.5]) p.push(P(cy(0.1, 0.16, 0.9, 7), 0xf0ece0, [x, 2.45, z * S * 0.4]));
        for (let k = 0; k < 5; k++) p.push(P(bx(0.06, 1.6, S * 0.5), 0x5f6a58, [x - L / n * 0.36 - 0.03, 0.9, (k - 2) * S * 0.1])); }
      for (const e of [-1, 1]) p.push(P(bx(L, 1.6, 0.05), 0x9aa4ad, [0, 0.8, e * S / 2])); for (const e of [-1, 1]) p.push(P(bx(0.05, 1.6, S), 0x9aa4ad, [e * L / 2, 0.8, 0]));
      for (let x = -L / 2; x <= L / 2 + 0.01; x += 1.2) for (const e of [-1, 1]) p.push(P(bx(0.08, 1.7, 0.08), 0x6d7277, [x, 0.85, e * S / 2]));
    } else if (kind === 'shed'){
      const H = 2.9, th = 0.5, col = depot ? 0x9a5a44 : 0x9c4a32, trim = depot ? 0xd9cbb0 : 0xe8dcc0;
      p.push(P(bx(L, H, S), col, [0, H / 2, 0]));
      for (const z of [-S / 2, S / 2]) p.push(P(bx(L + 0.4, 0.14, S / 2 / Math.cos(th) + 0.25), 0x6d7277, [0, H + S / 4 * Math.tan(th), z / 2], [z > 0 ? th : -th, 0, 0]));
      p.push(P(bx(Math.min(1.6, L * 0.3), 2.1, 0.06), 0x3a2e24, [L * 0.15, 1.05, S / 2 + 0.03]));
      for (let x = -L / 2 + 1.4; x < L / 2 - 1; x += 2.6) p.push(P(bx(0.9, 0.7, 0.05), 0x9fc4d4, [x, 1.9, S / 2 + 0.03]));
      for (const x of [-L / 2, L / 2]) p.push(P(bx(0.16, H + 0.05, S + 0.05), trim, [x, H / 2, 0]));
    } else if (kind === 'machine'){
      p.push(P(bx(L, 0.85, S), 0x5d6b5a, [0, 0.43, 0])); p.push(P(bx(L * 1.02, 0.1, S * 1.02), 0x9aa4ad, [0, 0.9, 0]));
      const br = Math.min(0.75, S * 0.42); p.push(P(cy(br, br, 0.06, 20), 0xcfd3d6, [L * 0.1, 0.95, 0], [Math.PI / 2, 0, 0]));
      p.push(P(bx(0.8, 0.7, Math.min(0.8, S * 0.6)), 0x6e7d4f, [-L / 2 + 0.6, 1.3, 0]));
      for (let x = -L / 2 + 0.2; x < L / 2 - 0.1; x += 0.5) p.push(P(bx(0.25, 0.12, 0.03), (Math.round(x * 2) % 2) ? 0x2b2b2b : 0xf2c21c, [x + 0.12, 0.12, S / 2 + 0.02]));
    } else if (kind === 'conveyor'){
      for (let x = -L / 2 + 0.3; x <= L / 2 - 0.2; x += 1.6) for (const z of [-S * 0.4, S * 0.4]) p.push(P(bx(0.1, 0.92, 0.1), 0x4e565b, [x, 0.46, z]));
      for (const z of [-S / 2, S / 2]) p.push(P(bx(L, 0.16, 0.08), 0xf2c21c, [0, 0.98, z * 0.95]));
      p.push(P(bx(L, 0.06, S * 0.85), 0x2e2e30, [0, 0.93, 0]));
      for (const e of [-1, 1]) p.push(P(cy(0.14, 0.14, S * 0.88, 10), 0x9aa4ad, [e * L / 2, 0.92, 0], [Math.PI / 2, 0, 0]));
      for (let i = 0, n = Math.floor(L / 2.5); i < n; i++){ const x = -L / 2 + 1 + i * 2.5 + r() * 0.6; if (r() < 0.5) p.push(P(bx(0.55, 0.35, 0.45), 0xc8a26a, [x, 1.14, (r() - 0.5) * 0.2], [0, r(), 0])); else p.push(P(cy(0.16, 0.16, Math.min(S * 0.8, 1.1), 8), 0x9c6a3a, [x, 1.12, 0], [Math.PI / 2, 0, 0])); }
    } else if (kind === 'fence'){
      const n = Math.max(1, Math.round(L / 1.6));
      for (let i = 0; i <= n; i++) p.push(P(bx(0.14, 1.45, 0.14), depot ? 0x5f6870 : 0x7a5a3a, [-L / 2 + i * L / n, 0.72, 0]));
      if (depot) for (let i = 0; i < n; i++) p.push(P(bx(L / n - 0.06, 1.3, 0.05), i % 2 ? 0x8d969e : 0x7f8890, [-L / 2 + (i + 0.5) * L / n, 0.7, 0]));
      else { for (const y of [0.45, 1.1]) p.push(P(bx(L, 0.12, 0.06), 0x9c7448, [0, y, 0.06])); for (let x = -L / 2 + 0.15; x < L / 2; x += 0.28) p.push(P(bx(0.2, 1.15 + r() * 0.15, 0.04), r() < 0.5 ? 0xb08654 : 0xa07646, [x, 0.6, 0.1])); }
    } else if (kind === 'dock' || kind === 'platform'){
      const H = kind === 'dock' ? 1.1 : 0.65;
      p.push(P(bx(L, H, S), 0xb9b3a7, [0, H / 2, 0])); p.push(P(bx(L + 0.08, 0.1, S + 0.08), 0x8f8a80, [0, H, 0]));
      for (let x = -L / 2 + 0.25; x < L / 2; x += 0.5) p.push(P(bx(0.25, 0.16, 0.03), (Math.round(x * 2) % 2) ? 0x2b2b2b : 0xf2c21c, [x, H - 0.1, S / 2 + 0.02]));
      for (let x = -L / 2 + 1.2; x < L / 2 - 0.5; x += 3) p.push(P(bx(0.3, 0.45, 0.16), 0x2b2b2b, [x, H * 0.5, S / 2 + 0.08]));
    } else if (kind === 'booth'){
      const col = depot ? 0xc9d2d9 : 0xe6d7b8;
      p.push(P(bx(L, 2.4, S), col, [0, 1.2, 0])); p.push(P(bx(L * 0.86, 0.6, S + 0.03), 0x9fc4d4, [0, 1.6, 0]));
      p.push(P(bx(L + 0.4, 0.16, S + 0.4), depot ? 0x4f6f8f : 0x9c4a32, [0, 2.5, 0]));
    } else if (kind === 'wagon' || kind === 'container'){
      const col = [0x9a4a32, 0x4f6f8f, 0x5f7f55, 0x8a7a4a][Math.floor(r() * 4)];
      p.push(P(bx(L, 2.3, S), col, [0, 1.35, 0])); p.push(P(bx(L + 0.1, 0.12, S + 0.1), 0x5f6870, [0, 2.55, 0]));
      for (let x = -L / 2 + 0.25; x < L / 2; x += 0.5) p.push(P(bx(0.05, 2.2, S + 0.04), 0x000000, [x, 1.35, 0], null, null)), p[p.length - 1].c = shade(col, 0.8);
      if (kind === 'wagon') for (const x of [-L / 2 + 1, L / 2 - 1]) p.push(P(bx(1.4, 0.4, S * 0.9), 0x2b2b2d, [x, 0.25, 0]));
    } else {   // неизвестный вид — штабель ящиков
      const n = Math.max(1, Math.round(L / 1.2));
      for (let i = 0; i < n; i++){ const h = 0.8 + r() * 0.8; p.push(P(bx(L / n * 0.9, h, S * 0.85), [0xc8a26a, 0xa78452, 0xb89260][i % 3], [-L / 2 + (i + 0.5) * L / n, h / 2, (r() - 0.5) * 0.1], [0, (r() - 0.5) * 0.2, 0])); }
    }
    return p;
  }
  // GLB под габарит: w — по X, d — по Z сцены, h — высота (null — пропорционально)
  function fitGLB(o, w, d, h){
    o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3());
    const kx = w / (sz.x || 1), kz = d / (sz.z || 1), ky = h ? h / (sz.y || 1) : Math.min(kx, kz);
    o.scale.set(o.scale.x * kx, o.scale.y * ky, o.scale.z * kz); return o;
  }
  function shade(c, k){ return ((Math.round(((c >> 16) & 255) * k) << 16) | (Math.round(((c >> 8) & 255) * k) << 8) | Math.round((c & 255) * k)); }
  function wallMesh(kind, w, r, depot, ctx){
    const L = Math.max(w.w, w.h), S = Math.min(w.w, w.h), alongX = w.w >= w.h;
    let o;
    const GLBW = { tram: 'tram', stack: 'lumber_stack', conveyor: 'conveyor', logs: 'log_pile', substation: 'substation' };
    if (GLBW[kind] && has(GLBW[kind])) o = ctx.tileWall(GLBW[kind], w, WALL_H[kind]);
    else if (kind === 'tram'){ o = Models.make('tram'); o.scale.set(L, 1, S); o.rotation.y = alongX ? 0 : Math.PI / 2; const g = new THREE.Group(); g.add(o); o = g; }
    else {
      const geo = Models.merge(wallParts(kind, L, S, r, depot)); const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
      m.rotation.y = alongX ? 0 : Math.PI / 2; o = new THREE.Group(); o.add(m);
    }
    return o;
  }

  // ==================================================================================================================
  // Круглые препятствия и ориентиры
  // ==================================================================================================================
  function roundParts(kind, depot){
    if (kind === 'tree') return [P(cy(0.2, 0.28, 1.7, 7), 0x7a5232, [0, 0.85, 0]), P(Models.sph(1.0, 8), 0x6f9a3c, [0, 2.3, 0]), P(Models.sph(0.75, 8), 0x86ad48, [0.45, 2.85, 0.25]), P(Models.sph(0.65, 7), 0x5f8a34, [-0.4, 2.7, -0.3])];
    if (kind === 'stump') return [P(cy(0.42, 0.5, 0.5, 9), 0x7a5232, [0, 0.25, 0]), P(cy(0.38, 0.38, 0.03, 9), 0xe0b27a, [0, 0.51, 0])];
    if (kind === 'barrel') return [P(cy(0.42, 0.42, 1.0, 12), 0xffffff, [0, 0.5, 0]), P(cy(0.44, 0.44, 0.06, 12), 0x666666, [0, 0.25, 0]), P(cy(0.44, 0.44, 0.06, 12), 0x666666, [0, 0.75, 0]), P(cy(0.36, 0.36, 0.02, 12), 0x444444, [0, 1.0, 0])];
    if (kind === 'pole') return depot
      ? [P(cy(0.13, 0.17, 5.2, 7), 0x5f6870, [0, 2.6, 0]), P(bx(1.8, 0.12, 0.12), 0x5f6870, [0.6, 4.9, 0]), P(cy(0.06, 0.06, 0.25, 6), 0xf0ece0, [1.3, 4.75, 0])]
      : [P(cy(0.12, 0.16, 5.0, 7), 0x7a5a3a, [0, 2.5, 0]), P(bx(0.12, 0.1, 1.4), 0x7a5a3a, [0, 4.6, 0]), P(cy(0.05, 0.05, 0.2, 6), 0xf0ece0, [0, 4.75, 0.55]), P(cy(0.05, 0.05, 0.2, 6), 0xf0ece0, [0, 4.75, -0.55])];
    return [P(new THREE.DodecahedronGeometry(0.55), 0x8f8a80, [0, 0.35, 0], null, [1, 0.7, 1])];
  }
  // ориентиры зон: высокие, контрастные, с красным огнём наверху
  function markParts(kind){
    const p = [];
    if (kind === 'water_tower'){
      for (const [x, z] of [[1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2]]) p.push(P(bx(0.25, 7.2, 0.25), 0x6d4a2a, [x * 0.92, 3.6, z * 0.92], [z * 0.04, 0, -x * 0.04]));
      for (const y of [2.5, 5]) for (const r of [0, Math.PI / 2]) p.push(P(bx(2.6, 0.12, 0.12), 0x6d4a2a, [0, y, 0], [0, r, 0]));
      p.push(P(cy(1.9, 1.9, 2.6, 16), 0x9c6a30, [0, 8.5, 0])); for (const y of [7.6, 8.5, 9.4]) p.push(P(cy(1.95, 1.95, 0.1, 16), 0x4e565b, [0, y, 0]));
      p.push(P(new THREE.ConeGeometry(2.15, 1.3, 16), 0x5a6066, [0, 10.45, 0])); return { parts: p, top: 11.2 };
    }
    if (kind === 'chimney' || kind === 'pipe'){
      p.push(P(bx(3, 1.4, 3), 0x8a5040, [0, 0.7, 0])); p.push(P(cy(0.9, 1.3, 15, 14), 0x9a5a44, [0, 8.9, 0]));
      for (const [y, c] of [[14.2, 0xf0ece0], [15.0, 0xc23a2a], [15.8, 0xf0ece0]]) p.push(P(cy(0.97, 0.97, 0.8, 14), c, [0, y, 0]));
      return { parts: p, top: 16.6 };
    }
    if (kind === 'crane'){
      p.push(P(bx(2.2, 0.5, 2.2), 0x8f8a80, [0, 0.25, 0])); p.push(P(bx(0.9, 13, 0.9), 0xe0b030, [0, 7, 0]));
      for (let y = 1; y < 13; y += 1.3) p.push(P(bx(0.95, 0.08, 1.2), 0x2b2b2b, [0, y, 0], [0.7, 0, 0]));
      p.push(P(bx(14, 0.6, 0.7), 0xe0b030, [4.5, 13.6, 0])); p.push(P(bx(1.4, 1.2, 1.2), 0x4f6f8f, [0.6, 12.6, 0.9])); p.push(P(bx(2.2, 1.0, 1.0), 0x5f6870, [-3, 13.2, 0]));
      p.push(P(bx(0.12, 2.6, 0.12), 0xe0b030, [0, 15.2, 0])); return { parts: p, top: 16.6, hook: [10, 13.3] };
    }
    if (kind === 'substation'){
      for (const x of [-2.4, 0, 2.4]){ p.push(P(bx(1.6, 1.8, 1.4), 0x7f8a72, [x, 0.9, 0])); for (const z of [-0.4, 0, 0.4]) p.push(P(cy(0.08, 0.12, 0.8, 7), 0xf0ece0, [x, 2.2, z])); }
      p.push(P(bx(0.7, 12, 0.7), 0x6d7277, [0, 6, -1.6])); for (const y of [9.5, 11.3]) p.push(P(bx(5, 0.25, 0.3), 0x6d7277, [0, y, -1.6]));
      for (let y = 1; y < 12; y += 1.2) p.push(P(bx(0.75, 0.06, 0.06), 0x2b2b2b, [0, y, -1.6], [0, 0, 0.6]));
      return { parts: p, top: 12.4 };
    }
    if (kind === 'dispatch' || kind === 'tower'){
      p.push(P(bx(3.2, 3.6, 3.2), 0xc9d2d9, [0, 1.8, 0])); p.push(P(bx(3.6, 2, 3.6), 0x9fc4d4, [0, 4.6, 0])); p.push(P(bx(4, 0.3, 4), 0x4f6f8f, [0, 5.75, 0])); p.push(P(cy(0.05, 0.05, 3, 5), 0x2b2b2b, [1, 7.3, 1]));
      return { parts: p, top: 8.8 };
    }
    // мачта освещения (по умолчанию)
    p.push(P(bx(0.55, 14, 0.55), 0x7f8890, [0, 7, 0])); for (let y = 1; y < 14; y += 1.1) p.push(P(bx(0.6, 0.06, 0.06), 0x2b2b2b, [0, y, 0.28], [0, 0, 0.7]));
    p.push(P(bx(2.4, 0.9, 0.4), 0x4e565b, [0, 14.3, 0])); for (const x of [-0.8, 0, 0.8]) p.push(P(bx(0.55, 0.55, 0.05), 0xfff2b0, [x, 14.3, 0.22]));
    return { parts: p, top: 15 };
  }

  // ==================================================================================================================
  // Сборка мира: Render.buildRaid → RaidX.buildWorld(R, ctx). Строится один раз на рейд; переход зон сцену не трогает.
  // ==================================================================================================================
  function zoneIndex(map, v){ if (typeof v === 'number') return v; const i = (map.zones || []).findIndex(z => z.id === v); return i < 0 ? 0 : i; }
  function groundOf(mapId, map, i){ const z = map.zones[i] || {}; return z.ground || (XGROUND[mapId] || XGROUND.sawmill)[Math.min(2, i)] || 'concrete'; }
  function inRect(x, y, r, pad){ pad = pad || 0; return x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad; }
  function blocked(map, x, y, pad){
    for (const w of map.walls || []) if (inRect(x, y, w, pad)) return true;
    for (const w of map.water || []) if (inRect(x, y, w, pad)) return true;
    for (const c of map.rounds || []) if (Math.hypot(c.x - x, c.y - y) < c.r + pad) return true;
    return false;
  }
  // Промзона: эстакада слева (стальной настил, перила, опоры к котловану), нижний путь справа (тёмный асфальт, лужи),
  // таблички развилки и шевроны вглубь. Только примитивы и подписи — без новых моделей.
  function industryDecor(G, map, ctx){
    const fork = (map.zones || [])[1] || { y0: 28, y1: 64 }, y0 = fork.y0 + 1, y1 = fork.y1 - 1, pit = (map.walls || []).find(w => w.kind === 'pit') || { x: 18, w: 8 };
    const Lx0 = 6, Lx1 = pit.x, Rx0 = pit.x + pit.w, Rx1 = Math.min(map.w - 4, Rx0 + 12), len = y1 - y0, cyM = -(y0 + len / 2);
    const deck = ctx.plane(Lx1 - Lx0, len, 0x8a939b, (Lx0 + Lx1) / 2, cyM, 0.012); deck.material.transparent = true; deck.material.opacity = 0.9; G.add(deck);
    for (let y = y0 + 1; y < y1; y += 1.2) G.add(ctx.plane(Lx1 - Lx0, 0.08, 0x5f6870, (Lx0 + Lx1) / 2, -y, 0.016));   // рифление настила
    const low = ctx.plane(Rx1 - Rx0, len, 0x4a4640, (Rx0 + Rx1) / 2, cyM, 0.012); low.material.transparent = true; low.material.opacity = 0.85; G.add(low);
    for (let k = 0; k < 5; k++){ const pw = 1.4 + (k % 3) * 0.6; const pm = ctx.plane(pw, pw * 0.6, 0x5d7f8f, Rx0 + 2 + (k * 3.7) % (Rx1 - Rx0 - 3), -(y0 + 3 + k * len / 5), 0.018); pm.material.transparent = true; pm.material.opacity = 0.5; G.add(pm); }
    const parts = [];
    for (let y = y0; y <= y1; y += 2){ parts.push(P(bx(0.12, 1.1, 0.12), 0xe0b030, [Lx1 - 0.2, 0.55, -y])); parts.push(P(bx(0.5, 1.6, 0.5), 0x7f8890, [Lx1 + 0.35, 0.3, -y])); }   // перила и опоры у котлована
    parts.push(P(bx(0.08, 0.1, len), 0xe0b030, [Lx1 - 0.2, 1.05, cyM])); parts.push(P(bx(0.08, 0.1, len), 0x2b2b2b, [Lx1 - 0.2, 0.75, cyM]));
    for (let y = y0; y <= y1; y += 2.5) parts.push(P(bx(0.6, 0.04, 0.3), 0xe0b030, [Rx0 + 0.5, 0.02, -y], [0, 0.6, 0]));   // жёлто-чёрная кромка нижнего пути
    const pm_ = new THREE.Mesh(Models.merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true })); G.add(pm_);
    // шевроны вглубь: на обоих путях
    const chevG = new THREE.Group();
    for (const [x, c] of [[(Lx0 + Lx1) / 2, 0xffd23a], [(Rx0 + Rx1) / 2, 0xff9a3a]]) for (let y = y0 + 3; y < y1 - 2; y += 6){
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.6, 3), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.55, depthWrite: false }));
      m.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); m.position.set(x, 0.02, -y); chevG.add(m); }
    G.add(chevG);
    // таблички у входа в развилку и за тайниками (дальше от камеры: при обыске спереди и сбоку не перекрывают героя)
    const sign = (text, x, y, w, bg) => { const g = new THREE.Group(); const sg = signMesh(text, w, 0.8, bg, 0xfff4dc); sg.position.set(0, 3.1, 0); sg.rotation.x = -0.25; g.add(sg);
      for (const e of [-1, 1]) g.add(Models.mesh(bx(0.14, 3, 0.14), 0x3e434a, [e * (w / 2 - 0.2), 1.5, 0])); g.position.set(x, 0, -y); G.add(g);
      if (W) (W.signs || (W.signs = [])).push({ g, x, y, hw: w / 2 }); };
    sign('ЭСТАКАДА', (Lx0 + Lx1) / 2, fork.y0 + 1.5, 4.6, 0x4f6f8f);
    sign('НИЖНИЙ ПУТЬ', (Rx0 + Rx1) / 2, fork.y0 + 1.5, 5.4, 0x8a5226);
    for (const s of map.stashes || []){ const X = XSTASH[s.id]; if (X) sign(X[1].toUpperCase(), s.x, s.y + 1.6, X[1].length * 0.55 + 1.2, s.id === 'garage' ? 0x2ec4b3 : 0x5f6b7a); }
  }
  function buildWorld(R, ctx){
    freeClones();
    const map = MAPS[R.mapId], ind = R.mapId === 'industry', depot = R.mapId === 'depot' || ind, G = ctx.group, r = mulberry32((R.seed ^ 0x3a7d) >>> 0), S = ctx.S;
    W = { R, mapId: R.mapId, map, G, depot, gates: [], doors: [], pads: [], stashes: [], shortcuts: [], marks: [], water: [], waterTex: [], arena: null, boss: null,
      truck: { awayT: 0, lastBeep: -9, pose: null }, rides: {}, flyers: [], fires: {}, reload: null, aimAt: -9, recoilAt: -9, gone: {}, zoneSeen: {} };
    const outside = XOUTSIDE[R.mapId] || 0x6f6a5c;
    ctx.scene.fog.color.setHex(outside); ctx.renderer.setClearColor(outside);
    ctx.scene.fog.near = 60; ctx.scene.fog.far = 110;
    G.add(ctx.plane(map.w + 80, map.h + 80, outside, map.w / 2, -map.h / 2, -0.02));
    // --- земля зон ---
    map.zones.forEach((z, i) => {
      const y0 = z.y0 !== undefined ? z.y0 : i * map.h / map.zones.length, y1 = z.y1 !== undefined ? z.y1 : (i + 1) * map.h / map.zones.length, h = y1 - y0, kind = groundOf(R.mapId, map, i);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(map.w, h), new THREE.MeshLambertMaterial({ map: texRepeat(kind, map.w / XCFG.TEX_M, h / XCFG.TEX_M), color: XTINT[R.mapId] || 0xffffff }));
      m.rotation.x = -Math.PI / 2; m.position.set(map.w / 2, 0, -(y0 + h / 2)); G.add(m);
      // крупные пятна поверх текстуры — у зоны нет «обоев»
      for (let k = 0; k < 10; k++){ const pw = 3 + r() * 6, ph = 3 + r() * 7, pc = shade(kind === 'grass' ? 0x92ad5e : kind === 'planks' ? 0xb98a55 : kind === 'gravel' ? 0x8d8577 : 0xa8a398, 0.9 + r() * 0.16);
        const pm = new THREE.Mesh(new THREE.CircleGeometry(1, 14), new THREE.MeshLambertMaterial({ color: pc, transparent: true, opacity: 0.35, depthWrite: false })); pm.rotation.x = -Math.PI / 2; pm.scale.set(pw / 2, ph / 2, 1); pm.position.set(pw / 2 + r() * (map.w - pw), 0.004, -(y0 + ph / 2 + r() * Math.max(0.1, h - ph))); G.add(pm); }
      W.zoneSeen[i] = false;
    });
    // --- рельсы под вагонами (депо): вдоль длинной стороны каждой стены-вагона, с продолжением ---
    const railM = new THREE.MeshLambertMaterial({ color: 0x3e434a }), sleeperM = new THREE.MeshLambertMaterial({ color: 0x6b5a46 });
    const rails = (map.walls || []).filter(w => (w.kind === 'tram' || w.kind === 'wagon') && Math.max(w.w, w.h) > 4.5);
    if (rails.length || map.rails){
      const seen = new Set(), list = (map.rails || []).map(q => ({ alongY: true, c: q.x, a0: q.y0, a1: q.y1 }));
      for (const w of rails){ const alongY = w.h > w.w, c = alongY ? w.x + w.w / 2 : w.y + w.h / 2, zi = zoneOfY(map, w.y + w.h / 2), z = map.zones[zi];
        const a0 = alongY ? Math.max(z.y0 || 0, w.y - 4) : Math.max(0, w.x - 4), a1 = alongY ? Math.min(z.y1 || map.h, w.y + w.h + 4) : Math.min(map.w, w.x + w.w + 4);
        const key = (alongY ? 'y' : 'x') + c.toFixed(1) + ':' + a0.toFixed(0); if (seen.has(key)) continue; seen.add(key); list.push({ alongY, c, a0, a1 }); }   // путь — у вагона и чуть дальше, не через всю зону
      const sl = new THREE.InstancedMesh(bx(2.3, 0.06, 0.26), sleeperM, 600); let n = 0; const d = new THREE.Object3D();
      for (const q of list){
        const len = q.a1 - q.a0, mid = (q.a0 + q.a1) / 2;
        for (const off of [-0.72, 0.72]){ const m = new THREE.Mesh(bx(q.alongY ? 0.12 : len, 0.1, q.alongY ? len : 0.12), railM); m.position.set(q.alongY ? q.c + off : mid, 0.08, -(q.alongY ? mid : q.c + off)); G.add(m); }
        for (let a = q.a0 + 0.4; a < q.a1 && n < 600; a += 0.75){ d.position.set(q.alongY ? q.c : a, 0.03, -(q.alongY ? a : q.c)); d.rotation.set(0, q.alongY ? 0 : Math.PI / 2, 0); d.updateMatrix(); sl.setMatrixAt(n++, d.matrix); }
      }
      sl.count = n; G.add(sl);
    }
    // --- вода: русло, рябь, брод с камнями, мост в разрыве ---
    for (const w of map.water || []){
      const ford = (w.slow || 0.5) <= 0.4;
      const bank = new THREE.Mesh(new THREE.PlaneGeometry(w.w + 1.0, w.h + 1.0), new THREE.MeshLambertMaterial({ color: depot ? 0x4f4a42 : 0x6e5a3e })); bank.rotation.x = -Math.PI / 2; bank.position.set(w.x + w.w / 2, 0.006, -(w.y + w.h / 2)); G.add(bank);
      const t = texRepeat('water', w.w / 3, w.h / 3); W.waterTex.push(t);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w.w, w.h), new THREE.MeshLambertMaterial({ color: ford ? 0x86c3cf : 0x4f97b0, map: t, transparent: true, opacity: 0.92 }));
      m.rotation.x = -Math.PI / 2; m.position.set(w.x + w.w / 2, 0.014, -(w.y + w.h / 2)); G.add(m);
      if (ford){ const alongX = w.w >= w.h, n = Math.max(3, Math.round((alongX ? w.h : w.w) / 0.7));
        const st = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.3), new THREE.MeshLambertMaterial({ color: 0x9a968c }), n * 2); const d = new THREE.Object3D(); let k = 0;
        for (let lane = 0; lane < 2; lane++) for (let i = 0; i < n; i++){ const a = (i + 0.5) / n, x = alongX ? w.x + w.w * (0.35 + lane * 0.3) + (r() - 0.5) * 0.4 : w.x + a * w.w, y = alongX ? w.y + a * w.h : w.y + w.h * (0.35 + lane * 0.3) + (r() - 0.5) * 0.4;
          d.position.set(x, 0.05, -y); d.rotation.set(r(), r() * 3, 0); d.scale.set(1 + r() * 0.4, 0.35, 1 + r() * 0.4); d.updateMatrix(); st.setMatrixAt(k++, d.matrix); }
        st.count = k; G.add(st); }
      if (!depot){ // камыш по берегам
        const n = Math.round((w.w + w.h) / 1.5), rd = new THREE.InstancedMesh(bx(0.06, 0.9, 0.06), new THREE.MeshLambertMaterial({ color: 0x6f8a3c }), n); const d = new THREE.Object3D(); let k = 0;
        for (let i = 0; i < n; i++){ const side = r() < 0.5, along = w.w >= w.h, a = r(); const x = along ? w.x + a * w.w : (side ? w.x - 0.3 : w.x + w.w + 0.3), y = along ? (side ? w.y - 0.3 : w.y + w.h + 0.3) : w.y + a * w.h;
          if (blocked(map, x, y, 0.2) && !inRect(x, y, w, 0.5)) continue; d.position.set(x, 0.45, -y); d.rotation.set((r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4); d.scale.set(1, 0.6 + r() * 0.7, 1); d.updateMatrix(); rd.setMatrixAt(k++, d.matrix); }
        rd.count = k; G.add(rd); }
    }
    for (const b of (map.bridges ? map.bridges.map(q => Object.assign({ alongY: q.h >= q.w }, q)) : bridgeGaps(map.water || []))) G.add(has('bridge') ? bridgeGLB(b) : bridgeMesh(b, depot));
    // --- тропа: от высадки через горловины к боссу; по ней читается путь вглубь ---
    const path = pathPoints(R, map); if (path.length > 1) G.add(pathMesh(path, r));
    // --- мелочь на земле по материалу (трава, щепа, гравий, болты, мох) ---
    scatterDecor(G, map, R.mapId, r);
    // --- забор по краю с проёмами у входов волн ---
    G.add(fenceMesh(map, depot));
    // --- дороги выезда от площадок ---
    for (const pd of map.pads || []){ const q = padPose(map, pd), L = XCFG.TRUCK_OFF + 6, road = ctx.plane(q.alongY ? 3.8 : L, q.alongY ? L : 3.8, depot ? 0x7d7f7c : 0x9b8562, q.x + (q.alongY ? 0 : q.dx * L / 2), -(q.y + (q.alongY ? q.dy * L / 2 : 0)), 0.003); road.material.transparent = true; road.material.opacity = 0.85; G.add(road); }
    // --- стены ---
    for (const w of map.walls || []){
      const kind = w.kind || (depot ? 'tram' : 'stack'), o = wallMesh(kind, w, r, depot, ctx);
      o.position.set(w.x + w.w / 2, 0, -(w.y + w.h / 2)); G.add(o);
      const mats = []; o.traverse(m => { if (m.isMesh){ const src = m.material; m.material = src.clone(); m.material.onBeforeCompile = src.onBeforeCompile; m.material.customProgramCacheKey = src.customProgramCacheKey; m.material.transparent = true; mats.push(m.material); } });
      S.walls.push({ w, h: WALL_H[kind] || 1.8, mats, fade: 1 });
    }
    if (ind) industryDecor(G, map, ctx);
    // --- круглые препятствия: один InstancedMesh на вид ---
    const marks = map.zones.map(z => z.mark).filter(Boolean), byKind = {};
    for (const c of map.rounds || []){ if (c.kind === 'pole' && marks.some(m => Math.hypot(m.x - c.x, m.y - c.y) < 1.6)) continue; (byKind[c.kind] || (byKind[c.kind] = [])).push(c); }   // столб под ориентиром — сам ориентир
    const BARREL = [0xc23a2a, 0x4f6f8f, 0x8a6d4c, 0x5f7f55, 0xd9a12c];
    for (const k in byKind){
      const list = byKind[k], glb = has(k === 'tree' ? 'tree' : k === 'stump' ? 'log_pile' : '__none');
      if (k === 'tree'){   // деревья — по одному мешу со своим материалом: крона между камерой и героем гасится, как здание
        const geo = glb ? null : Models.merge(roundParts('tree', depot));
        for (const c of list){
          const o = glb ? Models.make('tree') : new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
          const sc = glb ? 0.62 + c.r * 0.4 : 0.75 + c.r * 0.6; o.position.set(c.x, 0, -c.y); o.rotation.y = r() * 6.28; o.scale.set(sc, sc * (0.9 + r() * 0.3), sc); G.add(o);
          const mats = []; o.traverse(m => { if (m.isMesh){ m.material = m.material.clone(); m.material.transparent = true; if (!glb) m.material.color.setRGB(0.85 + r() * 0.25, 0.9 + r() * 0.2, 0.85 + r() * 0.2); mats.push(m.material); } });
          const cw = glb ? 1.5 : 1.1; S.walls.push({ w: { x: c.x - cw * sc, y: c.y - 0.6, w: 2 * cw * sc, h: 1.2 }, h: (glb ? 4.2 : 3.4) * sc, mats, fade: 1, round: true });
        }
        continue;
      }
      const geo = Models.merge(roundParts(k, depot)), im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), list.length), d = new THREE.Object3D(), col = new THREE.Color();
      list.forEach((c, i) => { const s = k === 'tree' ? 0.75 + c.r * 0.6 : k === 'pole' ? 1 : c.r / (k === 'barrel' ? 0.42 : k === 'stump' ? 0.46 : 0.5); d.position.set(c.x, 0, -c.y); d.rotation.set(0, r() * 6.28, 0); d.scale.set(s, k === 'tree' ? s * (0.9 + r() * 0.3) : k === 'pole' ? 1 : s, s); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
        col.setHex(k === 'barrel' ? BARREL[Math.floor(r() * BARREL.length)] : 0xffffff); if (k === 'tree') col.setRGB(0.85 + r() * 0.25, 0.9 + r() * 0.2, 0.85 + r() * 0.2); im.setColorAt(i, col); });
      G.add(im);
    }
    // --- ориентиры ---
    for (const z of map.zones){ const mk = z.mark; if (!mk) continue;
      const q = markParts(mk.kind), MARK_GLB = { water_tower: [1.7, 11.2], crane: [1.9, 9.6] };
      let m;
      if (MARK_GLB[mk.kind] && has(mk.kind)){ m = Models.make(mk.kind); m.scale.multiplyScalar(MARK_GLB[mk.kind][0]); q.top = MARK_GLB[mk.kind][1]; q.hook = null; }   // ориентир крупнее модели: виден издалека
      else m = new THREE.Mesh(Models.merge(q.parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
      m.position.set(mk.x, 0, -mk.y); m.rotation.y = (r() - 0.5) * 0.6; G.add(m);
      const lamp = new THREE.Mesh(Models.sph(0.22, 8), new THREE.MeshBasicMaterial({ color: 0xff3020 })); lamp.position.set(mk.x, q.top, -mk.y); G.add(lamp);
      let hook = null; if (q.hook){ hook = new THREE.Group(); hook.position.set(mk.x + q.hook[0] * Math.cos(m.rotation.y), q.hook[1], -mk.y - q.hook[0] * Math.sin(-m.rotation.y)); hook.add(Models.mesh(Models.cyl(0.03, 0.03, 6, 5), 0x2b2b2b, [0, -3, 0])); hook.add(Models.mesh(Models.box(0.9, 0.6, 0.9), 0xc8a26a, [0, -6.3, 0])); G.add(hook); }
      W.marks.push({ mk, lamp, hook, ph: r() * 6 }); }
    // --- горловины: столбы, створки, табличка следующей зоны ---
    (map.gates || []).forEach((g, i) => W.gates.push(buildGate(G, map, g, i, depot)));
    // --- двери (пост): рама, решётка, замок, кольцо прогресса ---
    (map.doors || []).forEach((d, i) => W.doors.push(buildDoor(G, map, d, i, depot)));
    // --- площадки пикапа ---
    (map.pads || []).forEach((pd, i) => W.pads.push(buildPad(G, map, pd, i)));
    // --- тайники ---
    R.stashes.forEach((s, i) => { const st = buildStash(G, map, s, i, depot, r); S.stashes.push(st); W.stashes.push(st); });
    // --- короткие пути ---
    (map.shortcuts || []).forEach((sc, i) => W.shortcuts.push(buildShortcut(G, sc, i, depot)));
    // --- арена босса: пунктирный круг краской ---
    if (map.boss){ const b = map.boss, n = 28, parts = [];
      for (let i = 0; i < n; i += 1){ if (i % 2) continue; const a = i / n * Math.PI * 2; parts.push(P(bx(b.r * Math.PI * 2 / n, 0.02, 0.35), 0xc23a2a, [Math.cos(a) * b.r, 0.02, Math.sin(a) * b.r], [0, -a + Math.PI / 2, 0])); }
      const m = new THREE.Mesh(Models.merge(parts), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false })); m.position.set(b.x, 0.01, -b.y); G.add(m); W.arena = m; }
    ensureHazards(ctx.scene);
    // вещи с GLB — по одной в пул заранее: первая выпавшая деталь не грузит текстуру посреди рейда
    if (typeof ITEMS !== 'undefined') for (const id of Object.keys(ITEMS)){ const mid = id === 'key_firepost' ? 'item_key' : 'item_' + id; if (!has(mid)) continue; const o = Render.take(mid); o.userData.poolId = mid; o.traverse(m => { if (m.material && m.material.map && ctx.renderer.initTexture) try { ctx.renderer.initTexture(m.material.map); } catch (e) {} }); Render.give(mid, o); }
    // все текстуры мира — в GPU сразу: ориентир или GLB глубоко в карте не подвешивает кадр при первом показе
    if (ctx.renderer.initTexture) G.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) for (const k of ['map', 'normalMap', 'emissiveMap', 'alphaMap']) if (m[k] && m[k].image) try { ctx.renderer.initTexture(m[k]); } catch (e) {} });
    glog('fx.start', 'worldBuilt', 'map=' + R.mapId + ' walls=' + (map.walls || []).length + ' rounds=' + (map.rounds || []).length + ' gates=' + W.gates.length + ' pads=' + W.pads.length + ' meshes=' + G.children.length);
    glog('fx.end', 'worldBuilt', '');
  }
  function zoneOfY(map, y){ const z = map.zones || []; for (let i = 0; i < z.length; i++) if (y >= (z[i].y0 || 0) && y < (z[i].y1 === undefined ? 1e9 : z[i].y1)) return i; return Math.max(0, z.length - 1); }
  function bridgeGaps(water){
    const out = [];
    for (const a of water) for (const b of water){
      if (a === b) continue;
      if (Math.abs(a.y - b.y) < 0.5 && Math.abs(a.h - b.h) < 0.5){ const g = b.x - (a.x + a.w); if (g > 0.5 && g < 6) out.push({ x: a.x + a.w, y: a.y - 0.6, w: g, h: a.h + 1.2, alongY: true }); }
      if (Math.abs(a.x - b.x) < 0.5 && Math.abs(a.w - b.w) < 0.5){ const g = b.y - (a.y + a.h); if (g > 0.5 && g < 6) out.push({ x: a.x - 0.6, y: a.y + a.h, w: a.w + 1.2, h: g, alongY: false }); }
    }
    return out;
  }
  function bridgeMesh(b, depot){
    const p = [], L = b.alongY ? b.h : b.w, S = b.alongY ? b.w : b.h;
    for (let a = -L / 2 + 0.13; a < L / 2; a += 0.27) p.push(P(bx(0.22, 0.08, S), [0xb08654, 0xa07646, 0xbf9058][Math.round(a * 7) % 3 & 3] || 0xb08654, [a, 0.2, 0]));
    for (const e of [-1, 1]){ p.push(P(bx(L, 0.1, 0.12), 0x7a5a3a, [0, 0.95, e * S / 2])); for (let a = -L / 2; a <= L / 2 + 0.01; a += L / 3) p.push(P(bx(0.12, 0.9, 0.12), 0x7a5a3a, [a, 0.5, e * S / 2])); }
    p.push(P(bx(L, 0.12, 0.18), 0x6d4a2a, [0, 0.1, -S / 2 + 0.2])); p.push(P(bx(L, 0.12, 0.18), 0x6d4a2a, [0, 0.1, S / 2 - 0.2]));
    const m = new THREE.Mesh(Models.merge(p), new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.position.set(b.x + b.w / 2, 0, -(b.y + b.h / 2)); m.rotation.y = b.alongY ? Math.PI / 2 : 0; return m;
  }
  function bridgeGLB(b){   // мост GLB: длина 3,2 вдоль Z файла; арку приплющиваем — по мосту ходят
    const o = Models.make('bridge'), g = new THREE.Group(); g.add(o);
    if (!b.alongY) o.rotation.y = Math.PI / 2;
    fitGLB(g, b.w, b.h, 0.75); g.position.set(b.x + b.w / 2, 0, -(b.y + b.h / 2)); return g;
  }
  function pathPoints(R, map){
    const pts = [], pad0 = (map.pads || [])[0], drop = (map.drops || [])[0];
    if (drop && drop.hero) pts.push([drop.hero.x, drop.hero.y]); else if (pad0) pts.push([pad0.x, pad0.y + 3]); else pts.push([R.hero.x, R.hero.y]);
    const gates = (map.gates || []).slice().sort((a, b) => a.y - b.y);
    for (const g of gates){ pts.push([g.x + g.w / 2, g.y - 2]); pts.push([g.x + g.w / 2, g.y + g.h + 2]); }
    if (map.boss) pts.push([map.boss.x, map.boss.y - map.boss.r * 0.6]);
    return pts;
  }
  function pathMesh(pts, r){
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, 0, y)), false, 'centripetal');
    const len = curve.getLength(), n = Math.max(8, Math.round(len / 0.8)), pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++){
      const t = i / n, p = curve.getPointAt(t), tg = curve.getTangentAt(t), nx = -tg.z, ny = tg.x, w = XCFG.PATH_W * (0.85 + 0.25 * Math.sin(i * 0.37) + 0.1 * Math.sin(i * 1.3));
      const jx = Math.sin(i * 0.21) * 0.25;
      pos.push(p.x + nx * w / 2 + jx * nx, 0.008, -(p.z + ny * w / 2 + jx * ny), p.x - nx * w / 2 + jx * nx, 0.008, -(p.z - ny * w / 2 + jx * ny));
      uv.push(t * len / 3, 1, t * len / 3, 0);
      if (i < n){ const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const t = texClone('path');
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.renderOrder = 0; return m;
  }
  function scatterDecor(G, map, mapId, r){
    const d = new THREE.Object3D(), col = new THREE.Color();
    const kinds = { grass: [bx(0.05, 0.32, 0.05), 0x7a9748, 260, 3], concrete: [bx(0.5, 0.04, 0.12), 0xc8a26a, 90, 1], planks: [cy(0.04, 0.04, 0.05, 6), 0x6d6f73, 120, 1],
      gravel: [new THREE.DodecahedronGeometry(0.14), 0x8f877a, 220, 1], pit: [bx(0.6, 0.02, 0.6), 0x2b2925, 40, 1], slabs: [bx(0.2, 0.08, 0.2), 0x6f8a4a, 120, 1] };
    map.zones.forEach((z, i) => {
      const kind = groundOf(mapId, map, i), q = kinds[kind]; if (!q) return;
      const y0 = z.y0 || 0, y1 = z.y1 === undefined ? map.h : z.y1, n = Math.round(q[2] * (y1 - y0) / 55);
      const im = new THREE.InstancedMesh(q[0], new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: kind === 'pit', opacity: kind === 'pit' ? 0.45 : 1 }), n * q[3]); let k = 0;
      for (let j = 0; j < n; j++){
        const x = 0.6 + r() * (map.w - 1.2), y = y0 + 0.5 + r() * (y1 - y0 - 1); if (blocked(map, x, y, 0.3)) continue;
        for (let b = 0; b < q[3]; b++){ d.position.set(x + (r() - 0.5) * 0.35, kind === 'grass' ? 0.12 : 0.02, -(y + (r() - 0.5) * 0.35)); d.rotation.set(kind === 'grass' ? (r() - 0.5) * 0.6 : 0, r() * 6.28, kind === 'grass' ? (r() - 0.5) * 0.6 : 0); d.scale.setScalar(0.7 + r() * 0.7); d.updateMatrix(); im.setMatrixAt(k, d.matrix);
          col.setHex(q[1]).multiplyScalar(0.8 + r() * 0.4); im.setColorAt(k, col); k++; }
      }
      im.count = k; G.add(im);
    });
  }
  function fenceMesh(map, depot){
    const gap = (x, y) => (map.spawns || []).some(s => Math.hypot(s.x - x, s.y - y) < 2.6) || (map.pads || []).some(p => { const q = padPose(map, p); return Math.hypot(q.edgeX - x, q.edgeY - y) < 3.2; });
    const pts = [];
    for (let x = 0.5; x < map.w; x += 1.6) for (const y of [0, map.h]) if (!gap(x, y)) pts.push([x, y]);
    for (let y = 0.5; y < map.h; y += 1.6) for (const x of [0, map.w]) if (!gap(x, y)) pts.push([x, y]);
    const geo = Models.merge([P(bx(0.22, 1.3, 0.22), depot ? 0x6a7178 : 0x8b6b45, [0, 0.65, 0]), P(bx(0.08, 0.08, 1.6), depot ? 0x5f6870 : 0x7a5a3a, [0, 1.0, 0.8])]);
    const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), pts.length), d = new THREE.Object3D();
    pts.forEach(([x, y], i) => { d.position.set(x, 0, -y); d.rotation.set(0, (x === 0 || x === map.w) ? 0 : Math.PI / 2, 0); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    return im;
  }
  // Поза пикапа на площадке: кузов (bw×bh) в центре, морда к ближнему краю карты (туда уезжает, оттуда сдаёт назад)
  function padPose(map, pd){
    const bw = pd.bw || 5.2, bh = pd.bh || 2.4, alongY = bh > bw, x = pd.x, y = pd.y;
    let dx = 0, dy = 0;
    if (alongY) dy = y < map.h / 2 ? -1 : 1; else dx = x <= map.w / 2 ? -1 : 1;
    return { x, y, alongY, dx, dy, yaw: Math.atan2(dy, dx), edgeX: dx ? (dx < 0 ? 0 : map.w) : x, edgeY: dy ? (dy < 0 ? 0 : map.h) : y };
  }
  function buildGate(G, map, g, i, depot){
    const alongX = g.w >= g.h, cx = g.x + g.w / 2, cyy = g.y + g.h / 2, span = alongX ? g.w : g.h, grp = new THREE.Group();
    grp.position.set(cx, 0, -cyy); grp.rotation.y = alongX ? 0 : Math.PI / 2; G.add(grp);
    const postC = depot ? 0x5f6870 : 0x6d4a2a, leafC = depot ? 0x8d969e : 0xb08654;
    for (const e of [-1, 1]){ grp.add(Models.mesh(Models.box(0.4, 3.4, 0.4), postC, [e * (span / 2 + 0.2), 1.7, 0])); grp.add(Models.mesh(Models.box(0.6, 0.2, 0.6), 0xf2c21c, [e * (span / 2 + 0.2), 3.45, 0])); }
    const toI = zoneIndex(map, g.to), name = ((map.zones[toI] || {}).name || 'Глубже').toUpperCase();
    const sign = signMesh(name, Math.min(span + 0.6, 5.5), 0.8, depot ? 0x4f6f8f : 0x9c4a32, 0xfff4dc); sign.position.set(0, 3.55, 0.05); sign.rotation.x = -0.25; grp.add(sign);
    const leaves = [];
    for (const e of [-1, 1]){
      const piv = new THREE.Group(); piv.position.set(e * span / 2, 0, 0); grp.add(piv);
      const lw = span / 2 - 0.05, parts = [P(bx(lw, 0.12, 0.08), postC, [-e * lw / 2, 0.3, 0]), P(bx(lw, 0.12, 0.08), postC, [-e * lw / 2, 1.9, 0]), P(bx(lw * 1.08, 0.1, 0.06), postC, [-e * lw / 2, 1.1, 0], [0, 0, e * 0.55])];
      for (let x = 0.12; x < lw; x += depot ? 0.22 : 0.3) parts.push(P(bx(depot ? 0.05 : 0.22, 1.9, 0.05), leafC, [-e * x, 1.1, 0.03]));
      if (has('gate_big')){ const lf = Models.make('gate_big'), hold = new THREE.Group(); lf.rotation.y = Math.PI / 2; hold.add(lf); fitGLB(hold, lw, 0.35, 2.4); hold.position.set(-e * lw / 2, 0, 0); piv.add(hold); }
      else piv.add(new THREE.Mesh(Models.merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true })));
      leaves.push({ piv, e });
    }
    return { g, i, grp, leaves, open: 0, openAt: -1, cx, cy: cyy, toI, fromI: zoneIndex(map, g.from), name };
  }
  function buildDoor(G, map, d, i, depot){
    const alongX = d.w >= d.h, span = alongX ? d.w : d.h, grp = new THREE.Group(); grp.position.set(d.x + d.w / 2, 0, -(d.y + d.h / 2)); grp.rotation.y = alongX ? 0 : Math.PI / 2; G.add(grp);
    for (const e of [-1, 1]) grp.add(Models.mesh(Models.box(0.22, 2.5, 0.3), 0x8a2a20, [e * (span / 2 + 0.05), 1.25, 0]));
    grp.add(Models.mesh(Models.box(span + 0.5, 0.25, 0.32), 0x8a2a20, [0, 2.55, 0]));
    const piv = new THREE.Group(); piv.position.set(-span / 2 + 0.06, 0, 0); grp.add(piv);
    const parts = [P(bx(span - 0.12, 0.1, 0.06), 0x3a3d40, [span / 2 - 0.06, 0.12, 0]), P(bx(span - 0.12, 0.1, 0.06), 0x3a3d40, [span / 2 - 0.06, 2.3, 0]), P(bx(span - 0.12, 0.08, 0.06), 0x3a3d40, [span / 2 - 0.06, 1.2, 0])];
    for (let x = 0.1; x < span - 0.1; x += 0.18) parts.push(P(bx(0.04, 2.2, 0.04), 0x4e565b, [x, 1.2, 0]));
    piv.add(new THREE.Mesh(Models.merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true })));
    const lock = new THREE.Group(); lock.add(Models.mesh(Models.box(0.2, 0.22, 0.1), 0xe0b23c, [0, 0, 0])); lock.add(Models.mesh(Models.tor(0.08, 0.02), 0xcfd3d6, [0, 0.13, 0])); lock.position.set(span - 0.25, 1.2, 0.08); piv.add(lock);
    const ring = FX.makeProgressRing(1.3, 0xffd36b); ring.position.set(d.x + d.w / 2, 0.03, -(d.y + d.h / 2 - 1.1)); ring.visible = false; G.add(ring);
    return { d, i, grp, piv, lock, ring, openAt: -1, rattleAt: -9, span };
  }
  function buildPad(G, map, pd, i){
    const grp = new THREE.Group(), q = padPose(map, pd); grp.position.set(pd.x, 0, -pd.y); G.add(grp);
    const tex = texClone('pad');
    const m = new THREE.Mesh(new THREE.PlaneGeometry(pd.w, pd.h), new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.rotation.z = q.alongY ? Math.PI / 2 : 0; m.position.y = 0.012; grp.add(m);
    const call = FX.makeProgressRing(1.6, 0x7fe0d4); call.position.set(pd.x, 0.035, -pd.y); call.visible = false; G.add(call);
    return { pd, i, grp, call, q, shownAt: -1 };
  }
  function buildStash(G, map, s, i, depot, r){
    const def = (map.stashes || [])[i] || {}, kind = s.kind || def.kind || 'crate';
    const id = kind === 'workshop' ? (depot ? 'workbench' : 'sawmill_machine') : kind === 'cabinet' ? 'cabinet' : kind === 'keybox' ? 'keybox' : kind === 'firepost' ? 'firepost' : (depot ? 'metal_crate' : 'stash_crate');
    const o = id === 'keybox' ? Models.stub(id) : Models.make(id); o.position.set(s.x, 0, -s.y);
    let open2 = null;
    if (kind === 'cabinet' && o.userData.glb){ open2 = Models.stub('cabinet'); open2.visible = false; o.add(open2); open2.scale.setScalar(1 / (o.scale.x || 1)); }   // GLB закрыт; открытый пустой — заглушка с распахнутыми дверцами
    let yaw = (r() - 0.5) * 0.6;
    if (kind === 'cabinet' || kind === 'keybox') yaw = -Math.PI / 2;
    if (kind === 'firepost'){ const dr = (map.doors || []).find(d => d.id === (s.door || def.door)) || (map.doors || [])[0]; yaw = dr ? Math.atan2((dr.y + dr.h / 2) - s.y, (dr.x + dr.w / 2) - s.x) : -Math.PI / 2; }
    if (kind === 'workshop') yaw = 0;
    o.rotation.y = yaw; G.add(o);
    const ws = kind === 'workshop', big = ws || kind === 'firepost';
    const ring = FX.makeProgressRing(big ? 2.2 : CFG.STASH_R || 1.5, big ? 0xffd36b : PAL.ring); ring.position.set(s.x, 0.03, -s.y); G.add(ring);
    const glow = FX.makeGlowDisc(big ? 2.6 : 1.6, big ? 0xffc04a : 0xfff0c8); glow.position.set(s.x, 0.02, -s.y); G.add(glow);
    return { s, o, ring, glow, half: false, openAt: -1, kind, idx: i, goneAt: -1, emptyAt: -1, open2 };
  }
  function chuteH(u){ return u < 0.85 ? 3.3 - 0.6 * u / 0.85 : 2.7 - 2.3 * (u - 0.85) / 0.15; }   // высота лотка по доле пути
  function buildShortcut(G, sc, i, depot){
    const f = sc.from, t = sc.to, dx = t.x - f.x, dy = t.y - f.y, L = Math.hypot(dx, dy), a = Math.atan2(dy, dx), grp = new THREE.Group();
    grp.position.set(f.x, 0, -f.y); grp.rotation.y = a; G.add(grp);
    const parts = [];
    if (sc.kind === 'handcar'){
      for (const z of [-0.72, 0.72]) parts.push(P(bx(L, 0.1, 0.1), 0x3e434a, [L / 2, 0.1, z]));
      for (let x = 0.3; x < L; x += 0.75) parts.push(P(bx(0.26, 0.06, 2.2), 0x6b5a46, [x, 0.03, 0]));
    } else {
      // лоток-эстакада: идёт над заборами и штабелями, у конца спускается к земле
      const n = Math.max(1, Math.round(L / 2));
      for (let k = 0; k < n; k++){ const x0 = k * L / n, x1 = (k + 1) * L / n, x = (x0 + x1) / 2, ha = chuteH(x0 / L), hb = chuteH(x1 / L), h = (ha + hb) / 2, tilt = Math.atan2(ha - hb, x1 - x0), sl = Math.hypot(x1 - x0, ha - hb) + 0.03;
        parts.push(P(bx(sl, 0.08, 1.0), 0x9aa4ad, [x, h, 0], [0, 0, -tilt])); for (const z of [-0.5, 0.5]) parts.push(P(bx(sl, 0.32, 0.05), 0xf2c21c, [x, h + 0.16, z], [0, 0, -tilt]));
        if (k % 2 === 0) for (const z of [-0.45, 0.45]) parts.push(P(bx(0.12, h, 0.12), 0x4e565b, [x, h / 2, z])); }
      for (let k = 0; k < 7; k++) parts.push(P(bx(0.45, 0.45 * (k + 1), 1.0), 0x8f8a80, [-3.0 + k * 0.45, 0.225 * (k + 1), 0]));   // лестница на лоток
    }
    grp.add(new THREE.Mesh(Models.merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true })));
    const disk = new THREE.Mesh(new THREE.RingGeometry((f.r || 1.2) - 0.18, f.r || 1.2, 32), new THREE.MeshBasicMaterial({ color: 0x7fe0d4, transparent: true, opacity: 0.6, depthWrite: false })); disk.rotation.x = -Math.PI / 2; disk.position.set(f.x, 0.03, -f.y); G.add(disk);
    const ring = FX.makeProgressRing((f.r || 1.2) + 0.3, 0x7fe0d4); ring.position.set(f.x, 0.035, -f.y); ring.visible = false; G.add(ring);
    const sign = signMesh(sc.kind === 'handcar' ? 'ДРЕЗИНА → ДВОР' : 'ЛОТОК → ДВОР', 2.4, 0.5, 0x2aa39a, 0xffffff); sign.position.set(f.x, 2.2, -f.y + 0.2); sign.rotation.x = -0.3; G.add(sign);
    let veh = null;
    if (sc.kind === 'handcar'){ veh = Models.make('handcar'); veh.position.set(f.x, 0, -f.y); veh.rotation.y = a; G.add(veh); }
    else { veh = new THREE.Group(); veh.add(Models.mesh(Models.box(1.1, 0.25, 0.8), 0xb08654, [0, 0.12, 0])); veh.visible = false; G.add(veh); }
    return { sc, i, grp, ring, disk, veh, a, L, done: false };
  }

  // ==================================================================================================================
  // Пикап v0.3: уехал → метка с таймером → вернулся задним ходом; вызов на другую площадку → едет → приехал.
  // ==================================================================================================================
  function buildTruck(R, truck, zone){ if (W){ W.truck.tr = truck; W.truck.zone = zone; W.truck.zw = R.truck.w || 8; W.truck.zh = R.truck.h || 5; } }
  function padOfTruck(R){ const map = MAPS[R.mapId], T = R.truck; return (map.pads || [])[T.pad || 0] || { x: T.x, y: T.y, w: T.w, h: T.h, bw: 5.2, bh: 2.4 }; }
  function truckSync(R, vt, dt, tr, zone, ex){
    if (!W) return null;
    const T = R.truck, map = MAPS[R.mapId], pd = padOfTruck(R), q = padPose(map, pd), B = T.body;
    const px = B ? B.x + B.w / 2 : q.x, py = B ? B.y + B.h / 2 : q.y;
    let x = px, y = py, vis = true, moving = 0, rev = false;
    const D = XCFG.TRUCK_OFF;
    if (ex){ const u = vt - ex.at - 0.3, d = u > 0 ? 0.5 * 7 * u * u : 0; x = px + q.dx * d; y = py + q.dy * d; moving = u > 0 ? 1 : 0; }
    else if (T.state === 'away'){
      const lu = (R.t - W.truck.awayT) / XCFG.TRUCK_LEAVE_S, back = T.backAt !== undefined ? T.backAt : 1e9, au = 1 - (back - R.t) / XCFG.TRUCK_ARRIVE_S;
      if (lu >= 0 && lu < 1){ const d = D * lu * lu; x = px + q.dx * d; y = py + q.dy * d; moving = 1; }
      else if (au > 0 && au <= 1){ const d = D * (1 - ease(au)); x = px + q.dx * d; y = py + q.dy * d; moving = 1; rev = true; }
      else vis = false;
    } else if (T.state === 'coming'){
      const eta = T.eta !== undefined ? T.eta : R.t + 5, au = 1 - (eta - R.t) / XCFG.TRUCK_ARRIVE_S;
      if (au > 0){ const d = D * (1 - ease(au)); x = px + q.dx * d; y = py + q.dy * d; moving = 1; rev = true; } else vis = false;
    }
    tr.visible = vis; tr.position.set(x, 0, -y); tr.rotation.y = q.alongY ? (q.dy < 0 ? -Math.PI / 2 : Math.PI / 2) : (q.dx < 0 ? Math.PI : 0);
    // фары и задние огни в движении; колёса крутятся; пыль; писк заднего хода
    const Pp = tr.userData.parts;
    if (Pp && moving && !ex && Render.setBeams) Render.setBeams(Pp, 1);   // едет (отъезд, задний ход к площадке, вызов) — фары вперёд вдоль машины
    if (Pp && moving && !ex){ for (const h of Pp.heads){ if (Pp.glbLights) h.visible = true; else if (h.material.emissive){ h.material.emissive.setHex(0xffe08a); h.material.emissiveIntensity = 1; } } for (const t of Pp.tails){ if (Pp.glbLights) t.visible = true; else if (t.material.emissive){ t.material.emissive.setHex(0xff2a10); t.material.emissiveIntensity = 0.9; } } }
    if (Pp && Pp.wheels && moving){ W.truck.wr = (W.truck.wr || 0) + dt * 9 * (rev ? -1 : 1); for (const w of Pp.wheels) w.rotation.y = W.truck.wr; }
    if (moving && vis && J() && !rm() && (W.truck.dustK = (W.truck.dustK || 0) + 1) % 3 === 0) J().puff(x + q.dx * (rev ? -2.6 : -2.6), 0.3, y + q.dy * -2.6, 0xd8c8a8, 1.1, 0.7, 0, 0.6, 0, 0.45);
    if (rev && vis && R.phase === 'play' && vt - W.truck.lastBeep > 0.55){ W.truck.lastBeep = vt; if (Math.hypot(R.hero.x - x, R.hero.y - y) < 26) sfx('revBeep'); }
    // зона погрузки — на площадке пикапа
    if (zone){ zone.position.set(T.x, 0.025, -T.y); if (T.w && W.truck.zw) zone.scale.set(T.w / W.truck.zw, 1, T.h / W.truck.zh); }
    W.truck.pose = { x, y, vis, moving, rev };
    return { x, y, vis, alongY: q.alongY };
  }

  // ==================================================================================================================
  // Опасные приёмы на земле: один шейдер на полосу / круг / кольцо, пул мешей в сцене.
  // ==================================================================================================================
  const HZ_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const HZ_FS = `uniform float uProg, uHit, uType, uR0, uT, uLen, uSweep, uAmp; uniform vec3 uCol; varying vec2 vUv;
    void main(){
      float a = 0.0; float pulse = 0.8 + 0.2 * sin(uT * (7.0 + uProg * 22.0));
      if (uType < 0.5){
        float u = vUv.x, v = abs(vUv.y - 0.5) * 2.0;
        float edge = smoothstep(0.78, 0.9, v);
        float ends = 1.0 - smoothstep(0.0, 0.02, min(u, 1.0 - u));
        float fill = mix(uProg * 0.36, step(u, uProg) * 0.42, uSweep);
        float hatch = step(0.55, fract(u * uLen * 0.8 - v * 0.9 - uT * 1.6)) * 0.14;
        a = 0.12 + hatch + fill + (edge + ends) * 0.75 * pulse;
      } else {
        vec2 p = vUv * 2.0 - 1.0; float d = length(p); if (d > 1.0) discard;
        float r0 = uType > 1.5 ? uR0 : 0.0; if (d < r0 - 0.01) discard;
        float edge = smoothstep(0.88, 0.97, d) + (r0 > 0.0 ? 1.0 - smoothstep(r0, r0 + 0.07, d) : 0.0);
        float fill = step(d, r0 + (1.0 - r0) * uProg) * 0.42;
        float hatch = step(0.55, fract(atan(p.y, p.x) * 2.5 + d * 3.0 - uT * 1.2)) * 0.12;
        a = 0.12 + hatch + fill + edge * 0.8 * pulse;
      }
      vec3 c = mix(uCol, vec3(1.0, 0.98, 0.9), uHit * 0.75);
      a = max(a, uHit * 0.85);
      gl_FragColor = vec4(c, clamp(a * uAmp, 0.0, 0.9));
    }`;
  function ensureHazards(scene){
    if (hz) return;
    const lane = new THREE.PlaneGeometry(1, 1); lane.translate(0.5, 0, 0); const circ = new THREE.PlaneGeometry(1, 1);
    hz = { lane, circ, list: [] };
    for (let i = 0; i < XCFG.HAZ_POOL; i++){
      const mat = new THREE.ShaderMaterial({ vertexShader: HZ_VS, fragmentShader: HZ_FS, transparent: true, depthWrite: false,
        uniforms: { uProg: { value: 0 }, uHit: { value: 0 }, uType: { value: 0 }, uR0: { value: 0 }, uT: { value: 0 }, uLen: { value: 1 }, uSweep: { value: 1 }, uAmp: { value: 1 }, uCol: { value: new THREE.Color() } } });
      const m = new THREE.Mesh(circ, mat); m.rotation.x = -Math.PI / 2; const g = new THREE.Group(); g.add(m); g.visible = false; g.renderOrder = 3; m.renderOrder = 3; scene.add(g);
      hz.list.push({ g, m, mat, id: null });
    }
  }
  function syncHazards(R, vt){
    if (!hz) return;
    const list = R.hazards || [], used = new Set();
    for (const h of list){
      if (!h || !h.shape) continue;
      let slot = hz.list.find(q => q.id === h.id) || hz.list.find(q => q.id === null || !used.has(q.id) && !list.some(x => x && x.id === q.id));
      if (!slot) continue; used.add(h.id);
      if (slot.id !== h.id){ slot.id = h.id; slot.hitShown = false; }
      const s = h.shape, U = slot.mat.uniforms, t = R.t, tell = h.tellAt !== undefined ? h.tellAt : t, hit = h.hitAt !== undefined ? h.hitAt : t;
      U.uT.value = vt; U.uCol.value.setHex(XHAZ[h.kind] || 0xff4a2a); U.uAmp.value = h.kind === 'scream' ? 0.45 : 1;   // крик героя не бьёт — подсказка, а не стена
      U.uProg.value = hit > tell ? clamp01((t - tell) / (hit - tell)) : 1;
      U.uHit.value = t >= hit ? Math.max(h.kind === 'fire' || h.kind === 'rails' ? 0.3 + 0.15 * Math.sin(vt * 30) : 0, 1 - (t - hit) / 0.28) : 0;
      if (h.kind === 'fire'){ U.uHit.value = 0.25 + 0.15 * Math.sin(vt * 23 + h.id); U.uProg.value = 1; }
      slot.g.visible = true;
      if (s.type === 'lane'){
        slot.m.geometry = hz.lane; U.uType.value = 0; U.uLen.value = s.len || 1; U.uSweep.value = h.kind === 'charge' ? 1 : 0;   // рывок бежит по полосе, ток — вся полоса разом
        slot.g.position.set(s.x, 0.15, -s.y); slot.g.rotation.set(0, Math.atan2(s.ay != null ? s.ay : 0, s.ax != null ? s.ax : 1), 0); slot.m.scale.set(s.len || 1, s.w || 1, 1);
      } else {
        slot.m.geometry = hz.circ; const r1 = s.type === 'ring' ? s.r1 : s.r; U.uType.value = s.type === 'ring' ? 2 : 1; U.uR0.value = s.type === 'ring' ? (s.r0 || 0) / Math.max(0.01, r1) : 0;
        slot.g.position.set(s.x, 0.15, -s.y); slot.g.rotation.set(0, 0, 0); slot.m.scale.set(r1 * 2, r1 * 2, 1);
      }
      // огонь: языки пламени; ток: искры по полосе
      const j = J();
      if (j && h.kind === 'fire' && (W.fires[h.id] = (W.fires[h.id] || 0) + 1) % 2 === 0){ const rr = (s.r || 1.5) * Math.sqrt(rnd0()), a = rnd0() * 6.28; j.puff(s.x + Math.cos(a) * rr, 0.2, s.y + Math.sin(a) * rr, rnd0() < 0.5 ? 0xffa030 : 0xff6a1a, 0.7, 0.45, 0, 2.2, 0, 0.8); }
      if (j && h.kind === 'rails' && t >= hit && rnd0() < 0.5 && s.type === 'lane'){ const u = rnd0() * (s.len || 1); j.star(s.x + (s.ax != null ? s.ax : 1) * u, 0.3, s.y + (s.ay != null ? s.ay : 0) * u, 0x9fe8ff, 0.6, 0.15); }
    }
    for (const q of hz.list) if (q.id !== null && !used.has(q.id)){ q.id = null; q.g.visible = false; }
    // запал пухляка: тело лежит и раздувается, мигает красным до взрыва (ядро уже убрало зомби из R.zombies)
    if (W){
      W.fuses = W.fuses || new Map();
      for (const h of list){
        if (!h || h.kind !== 'burst' || R.t >= h.hitAt || R.zombies.some(z => z.id === h.src)) continue;
        let o = W.fuses.get(h.id);
        if (!o){ o = Models.make('zombie_bloater'); o.rotation.set(0, (h.id * 1.3) % 6.28, -1.35); o.userData.s0 = RCFG.CHAR_SCALE_RAID || RCFG.CHAR_SCALE; Render.raidG.add(o); W.fuses.set(h.id, o); }
        const k = clamp01((R.t - h.tellAt) / Math.max(0.01, h.hitAt - h.tellAt)), sw = 1 + 0.35 * k + (rm() ? 0 : 0.06 * Math.sin(vt * (10 + 30 * k)));
        o.position.set(h.shape.x, 0.35, -h.shape.y); o.scale.set(o.userData.s0 * sw, o.userData.s0 * sw, o.userData.s0 * sw);
        Models.flash(o, Math.sin(vt * (8 + 36 * k)) > 0 ? 0.5 + 0.5 * k : 0.05, 0xff3020);
        const tk = Math.floor(R.t * (3 + 12 * k)); if (tk !== o.userData.tk){ o.userData.tk = tk; sfx('fuseTick', { k }); }
      }
      for (const [id, o] of W.fuses) if (!list.some(h => h && h.id === id && R.t < h.hitAt)){ Render.raidG.remove(o); Render.disposeObj(o); W.fuses.delete(id); }
    }
  }

  // ==================================================================================================================
  // HUD рейда (DOM поверх сцены): глубина и зона, пикап, рация, босс, расходники, редкая находка, указатели края.
  // ==================================================================================================================
  function mk(tag, cls, parent, html){ const e = document.createElement(tag); e.className = cls; if (html !== undefined) e.innerHTML = html; parent.appendChild(e); return e; }
  function setH(e, key, html){ if (e['_' + key] !== html){ e['_' + key] = html; e.innerHTML = html; } }
  function showE(e, on){ const v = on ? '' : 'none'; if (e.style.display !== v) e.style.display = v; }
  const TRUCK_SVG = '<svg viewBox="0 0 40 26" width="26" height="18"><rect x="1" y="9" width="24" height="10" rx="2" fill="#fff"/><rect x="16" y="3" width="12" height="16" rx="2" fill="#f1e7d2"/><rect x="27" y="10" width="11" height="9" rx="2" fill="#f1e7d2"/><circle cx="9" cy="21" r="4" fill="#2b2219"/><circle cx="31" cy="21" r="4" fill="#2b2219"/></svg>';
  const SKULL_SVG = '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="#fff" d="M12 2C6.5 2 3 5.6 3 10.2c0 2.6 1.2 4.6 3 5.8V20h3v-2h2v2h2v-2h2v2h3v-4c1.8-1.2 3-3.2 3-5.8C21 5.6 17.5 2 12 2z"/><circle cx="8.5" cy="11" r="2.2" fill="#2b2219"/><circle cx="15.5" cy="11" r="2.2" fill="#2b2219"/></svg>';
  const RADIO_SVG = '<svg viewBox="0 0 24 24" width="26" height="26"><rect x="4" y="8" width="16" height="13" rx="2" fill="#5a6a3a" stroke="#2b2219" stroke-width="1.6"/><rect x="7" y="11" width="6" height="6" rx="1" fill="#2b2219"/><circle cx="16.5" cy="14" r="2" fill="#e0b23c"/><path d="M8 8 L17 2" stroke="#2b2219" stroke-width="1.6"/></svg>';
  function ensureHud(){
    if (hud) return hud;
    const frame = document.getElementById('frame'), layer = document.getElementById('layer');
    hud = {};
    hud.mid = mk('div', 'rx-mid', frame);
    hud.depth = mk('div', 'rx-chip rx-depth', hud.mid);
    hud.truck = mk('div', 'rx-chip rx-truck', hud.mid);
    hud.boss = mk('div', 'rx-boss', frame, '<span class="rx-skull">' + UI.icon('skull') + '</span><div class="rx-bw"><b></b><div class="rx-bar"><i></i></div></div>');
    hud.bossName = hud.boss.querySelector('b'); hud.bossFill = hud.boss.querySelector('.rx-bar i');
    hud.plaque = mk('div', 'rx-plaque', frame);
    hud.radio = mk('div', 'rx-radio', frame, '<div class="rx-ava">' + RADIO_SVG + '</div><div class="rx-bub"><b></b><span></span></div>');
    hud.cons = mk('div', 'rx-cons', frame);
    // этап 4: импульсник — отдельная кнопка огня поверх обычного оружия; один тап — вкл/выкл, остаток зарядов на кнопке
    hud.fire = mk('button', 'btn-round rx-fire', frame, UI.icon('pulse') + '<b>0</b><span class="rx-fs">выкл</span>');
    hud.fire.addEventListener('click', e => { e.stopPropagation(); fireToggle(); });
    hud.fire.addEventListener('pointerdown', e => e.stopPropagation());
    hud.find = mk('div', 'rx-find', frame);
    hud.note = mk('div', 'rx-note', frame);
    hud.quest = mk('div', 'rx-chip rx-quest', hud.mid); hud.mid.insertBefore(hud.quest, hud.truck);   // строка задания — под зоной
    hud.reload = mk('div', 'rx-reload', frame, '<span>Перезарядка</span><div class="rx-bar"><i></i></div>');
    hud.pad = mk('div', 'edge rx-edge rx-pad', layer, UI.icon('truck'));
    hud.pass = mk('div', 'edge rx-edge rx-pass', layer, UI.icon('gate') + '<b></b>');
    hud.bossE = mk('div', 'edge rx-edge rx-bossE', layer, UI.icon('skull'));
    hud.goalE = mk('div', 'edge rx-edge rx-goalE', layer, '<b></b>');   // §6: маршрут к цели — указатель у края, пока цель вне кадра
    hud.cons.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; e.stopPropagation(); useCons(+b.dataset.i); });
    hud.cons.addEventListener('pointerdown', e => e.stopPropagation());
    for (const k of ['mid', 'boss', 'plaque', 'radio', 'cons', 'find', 'reload', 'pad', 'pass', 'bossE', 'note', 'quest', 'goalE', 'fire']) showE(hud[k], false);
    hud.radioQ = []; hud.radioUntil = 0; hud.plaqueUntil = 0; hud.findUntil = 0; hud.noteQ = []; hud.noteUntil = 0; hud.xpN = 0; hud.xpAt = -9;
    hud.frame = frame;
    return hud;
  }
  function fireToggle(){
    const R = typeof Game !== 'undefined' ? Game.raid() : null; if (!R || R.phase !== 'play' || !R.hasPulse) return;
    if (typeof Sfx !== 'undefined') Sfx.init();
    glog('input', 'tap', 'fire');
    const ok = Game.cmd({ type: 'fire' });
    if (!ok){ sfx('bagFull'); if ((R.ammo || 0) <= 0 && hud && hud.fire){ hud.fire.classList.remove('out'); void hud.fire.offsetWidth; hud.fire.classList.add('out'); } }
    glog('event', 'fireToggle', (ok ? 'ok' : 'no') + ' on=' + !!R.firing + ' ammo=' + (R.ammo || 0));
  }
  function useCons(i){
    const R = typeof Game !== 'undefined' ? Game.raid() : null; if (!R || R.phase !== 'play') return;
    if (typeof Sfx !== 'undefined') Sfx.init();
    glog('input', 'tap', 'cons:' + i);
    const ok = Game.cmd({ type: 'cons', i });
    if (!ok){ sfx('tap'); note('Сейчас нельзя', { bad: true, s: 0.9 }); }
  }
  function placeEdge(e, p){
    const s = Render.size(), pad = XCFG.EDGE_PAD, cx = s.w / 2, cyy = s.h / 2;
    let vx = p.sx - cx, vy = p.sy - cyy; if (p.z > 1){ vx = -vx; vy = -vy; }
    const kx = vx ? ((vx > 0 ? s.w - pad : pad) - cx) / vx : 1e9, ky = vy ? ((vy > 0 ? s.h - pad - 110 : pad + 130) - cyy) / vy : 1e9;
    const k = Math.min(Math.abs(kx), Math.abs(ky)), x = cx + vx * k, y = cyy + vy * k;
    e.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; e.style.setProperty('--a', Math.atan2(vy, vx).toFixed(3) + 'rad');
  }
  function offscreen(p){ const s = Render.size(); return p.z > 1 || p.sx < 8 || p.sx > s.w - 8 || p.sy < 90 || p.sy > s.h - 80; }
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function zoneInfo(R){
    const map = MAPS[R.mapId], n = (map.zones || []).length || 1, zi = R.zone !== undefined ? R.zone : 0;
    return { n, zi, name: ((map.zones || [])[zi] || {}).name || map.name || '' };
  }
  function syncHud(R, vt){
    const h = ensureHud(), play = R.phase === 'play', v3 = !!(W && MAPS[R.mapId].zones);
    showE(h.mid, v3);
    if (v3){
      const zi = zoneInfo(R); let dots = ''; for (let i = 0; i < zi.n; i++) dots += '<i class="' + (i <= zi.zi ? 'on' : '') + (i === zi.zi ? ' cur' : '') + '"></i>';
      setH(h.depth, 'd', '<span>' + zi.name + '</span><span class="rx-dots">' + dots + '</span>');
      // пикап — одна строка, меняется по событию (§6): «через 8 с» → «ждёт» → «в круге · 2 с»; idle — «вызови у знака»
      const T = R.truck, TS = typeof Game !== 'undefined' && Game.truck ? Game.truck(R) : { state: T.state, left: 0, inZone: T.inZone, load: T.progress || 0 };
      let txt = '', cls = 'rx-chip rx-truck';
      if (TS.inZone && TS.state === 'parked'){ txt = 'в круге · ' + Math.max(0, Math.ceil((1 - TS.load) * (CFG.TRUCK_TIME || 2))) + ' с'; cls += ' loading'; }
      else if (TS.state === 'away'){ txt = mmss(TS.left); cls += ' away'; }
      else if (TS.state === 'coming'){ txt = 'через ' + Math.ceil(TS.left) + ' с'; cls += ' coming'; }
      else if (TS.state === 'parked'){ txt = 'ждёт'; cls += ' parked'; }
      else if (TS.state === 'idle'){ txt = ''; cls += ' idle'; }
      setH(h.truck, 't', TRUCK_SVG + '<span>' + txt + '</span>'); if (h.truck.className !== cls) h.truck.className = cls;
      showE(h.truck, !!txt);
      if (h.truckPulseUntil > vt){ if (!h.truck.classList.contains('pulse')) h.truck.classList.add('pulse'); } else h.truck.classList.remove('pulse');
    }
    // цель — одна короткая строка (§6, raidGoal ядра): «Ключ · Ремзона» → «К дрезине» → «К машине»; босс вытесняет её своей полосой
    let ql = null; try { ql = v3 && typeof Game !== 'undefined' && Game.goal ? Game.goal() : null; } catch (er) { ql = null; }
    const bossFight = !!(R.boss && R.boss.state === 'fight' && play);
    // §6 «одна строка про пикап»: цели ядра про машину (coming/parked/truck) уже сказаны чипом пикапа — строку цели не дублируем (стрелка к машине остаётся)
    const truckGoal = !!(ql && /^(coming|parked|truck)$/.test(ql.id));
    showE(h.quest, !!(ql && ql.text) && !bossFight && !truckGoal);
    if (ql && ql.text){
      const cnt = ql.need > 1 ? '<strong class="rx-qn">' + Math.min(ql.have, ql.need) + '/' + ql.need + '</strong>' : '';
      setH(h.quest, 'q', (ql.icon ? '<i class="rx-qi">' + (String(ql.icon).indexOf('<') >= 0 ? ql.icon : UI.icon(ql.icon)) + '</i>' : '') + '<span>' + String(ql.text).replace(/</g, '&lt;') + '</span>' + cnt + (ql.k != null && ql.need > 1 ? '<em><b style="width:' + Math.round(clamp01(ql.k) * 100) + '%"></b></em>' : ''));
      // смена цели (подобрал, выбросил, сел на дрезину, вызвал машину): строка вспыхивает, старая реплика рации уходит
      const gk = ql.id + '|' + ql.text;
      if (h.goalKey !== undefined && h.goalKey !== gk){ h.quest.classList.remove('flip'); void h.quest.offsetWidth; h.quest.classList.add('flip'); h.radioQ.length = 0; h.radioUntil = Math.min(h.radioUntil, vt); fxlog('goalChange', 0.35, gk); }
      h.goalKey = gk;
    }
    h.goal = ql;
    // бой рядом: сообщения и рация полупрозрачнее (класс на кадре)
    let fight = false; if (play) for (const z of R.zombies){ if (!z.idle && Math.abs(z.x - R.hero.x) < XCFG.FIGHT_R && Math.abs(z.y - R.hero.y) < XCFG.FIGHT_R){ fight = true; break; } }
    if (h.frame && h.fight !== fight){ h.fight = fight; h.frame.classList.toggle('rx-fight', fight); }
    // очередь сообщений: по одному; в очереди — короче
    if (bossFight && h.noteQ.length) h.noteQ = h.noteQ.filter(q => q.kind === 'big' || q.kind === 'find' || q.bad);   // §6: в бою с боссом бытовое молчит
    if (vt >= h.noteUntil && h.noteQ.length){ const m = h.noteQ.shift(); showNote(m, vt); }
    showE(h.note, vt < h.noteUntil);
    if (h.xpC) showE(h.xpC, vt < (h.xpCUntil || 0));
    // босс
    const B = R.boss, bossOn = !!(B && B.state === 'fight' && play);
    if (h.frame) h.frame.classList.toggle('rx-bossbar', bossOn);
    showE(h.boss, bossOn);
    if (bossOn){ const k = Math.round(clamp01(B.hp / (B.hpMax || 1)) * 100); setH(h.bossName, 'n', XNAMES[B.type] || B.type); if (h.bossK !== k){ h.bossK = k; h.bossFill.style.width = k + '%'; } }
    // плашка зоны, рация, находка — по времени
    showE(h.plaque, vt < h.plaqueUntil);
    if (bossFight && h.radioQ.length) h.radioQ.length = 0;
    if (vt >= h.radioUntil && h.radioQ.length){ const m = h.radioQ.shift(); h.radioTruck = !!m.truck; h.radio.querySelector('b').textContent = m.who || 'Рация'; setH(h.radio.firstChild, 'a', radioAva(m.who)); h.radio.querySelector('span').textContent = m.text || ''; h.radioUntil = vt + (XCFG.RADIO_S + (m.text || '').length * XCFG.RADIO_CH_S) * (h.radioQ.length ? 0.75 : 1); h.radio.classList.remove('in'); void h.radio.offsetWidth; h.radio.classList.add('in'); sfx('radio', { len: (m.text || '').length }); }
    showE(h.radio, vt < h.radioUntil && R.phase !== 'won');
    showE(h.find, vt < h.findUntil);
    // расходники
    const cons = R.cons || [];
    showE(h.cons, cons.length > 0 && play);
    // §6 «Лечусь на бегу»: места расходников как дома — порядок таблицы рецептов; израсходованная кнопка гаснет, но не уезжает
    if (cons.length){ const order = typeof RECIPES !== 'undefined' ? Object.keys(RECIPES) : [], idx = cons.map((c, i) => i).sort((a, b) => { const x = order.indexOf(cons[a].id), y = order.indexOf(cons[b].id); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || a - b; });
      const html = idx.map(i => { const c = cons[i]; return '<button class="btn-round rx-con' + (c.n > 0 ? '' : ' off') + '" data-i="' + i + '" data-id="' + c.id + '">' + UI.icon(c.id) + '<b>' + c.n + '</b></button>'; }).join(''); setH(h.cons, 'c', html); }
    // импульсник: кнопка видна, когда он при себе; на нуле серая, но бой и шаг не блокирует
    showE(h.fire, !!R.hasPulse && play);
    if (R.hasPulse){ const n = Math.max(0, R.ammo || 0), on = !!R.firing && n > 0, cls = 'btn-round rx-fire' + (on ? ' on' : '') + (n <= 0 ? ' empty' : '');
      setH(h.fire, 'f', UI.icon('pulse') + '<b>' + n + '</b><span class="rx-fs">' + (n <= 0 ? 'пусто' : on ? 'огонь' : 'выкл') + '</span>'); if (h.fire.className !== cls) h.fire.className = cls; }
    // перезарядка
    const rl = W && W.reload; showE(h.reload, !!rl && vt < rl.t1 && play);
    if (rl && vt < rl.t1){ const k = Math.round(clamp01((vt - rl.t0) / (rl.t1 - rl.t0)) * 100); if (h.rlK !== k){ h.rlK = k; h.reload.lastChild.firstChild.style.width = k + '%'; } }
    edges(R, vt, v3);
  }
  function edges(R, vt, v3){
    const h = hud, H = R.hero, play = R.phase === 'play';
    // площадка: где стоит / куда едет / куда вернётся пикап
    if (v3){
      const T = R.truck, p = Render.project(T.x, T.y, 1), on = play && offscreen(p);
      showE(h.pad, on); if (on){ placeEdge(h.pad, p); const c = 'edge rx-edge rx-pad ' + (T.state || ''); if (h.pad.className !== c) h.pad.className = c; }
    } else showE(h.pad, false);
    // проход глубже: ворота из текущей зоны вглубь
    let gate = null; if (v3 && W) for (const g of W.gates) if (g.fromI === (R.zone || 0) && g.toI > g.fromI){ gate = g; break; }
    if (gate && play){ const p = Render.project(gate.cx, gate.cy, 1), on = offscreen(p) && Math.hypot(gate.cx - H.x, gate.cy - H.y) > 6; showE(h.pass, on); if (on){ placeEdge(h.pass, p); setH(h.pass, 'p', UI.icon('gate') + '<b>' + (gate.toI + 1) + '</b>'); } }
    else showE(h.pass, false);
    // босс: виден, когда проснулся или герой в его зоне
    const map = MAPS[R.mapId], B = R.boss, bz = map.boss ? zoneOfY(map, map.boss.y) : -1;
    const bossTarget = B && B.state !== 'dead' && (B.state === 'fight' || (R.zone || 0) === bz) ? (bossZ(R) || map.boss) : null;
    if (bossTarget && play){ const p = Render.project(bossTarget.x, bossTarget.y, 1.5), on = offscreen(p); showE(h.bossE, on); if (on) placeEdge(h.bossE, p); }
    else showE(h.bossE, false);
    // цель за кадром: значок цели и метры у края (маршрут совпадает со строкой цели)
    const g = h.goal, tg = g && g.target;
    const choiceOn = W && W.choiceAt !== undefined && vt - W.choiceAt < 0.4;
    if (choiceOn){ showE(h.pass, false); showE(h.pad, false); }   // развилка у ключницы: значок прохода вглубь не закрывает «Дрезину»
    if (tg && play && !(R.boss && R.boss.state === 'fight') && !choiceOn){
      const p = Render.project(tg.x, tg.y, 1), on = offscreen(p); showE(h.goalE, on);
      if (on){ placeEdge(h.goalE, p); setH(h.goalE, 'g', UI.icon(g.icon || 'route') + '<b>' + Math.round(Math.hypot(tg.x - H.x, tg.y - H.y)) + ' м</b>'); }
    } else showE(h.goalE, false);
  }
  function bossZ(R){ const B = R.boss; if (!B) return null; for (const z of R.zombies) if (z.id === B.zid) return z; return null; }
  // Сообщение рейда: html, o = { kind: 'zone'|'find'|'big'|'', small — надстрочник, bad, s — длительность, key — без повторов }.
  // Одно на экране; новые ждут в очереди (короче, если очередь длинная). Полоса — под верхним HUD, по центру.
  function note(html, o){
    o = o || {}; const h = ensureHud(), vt = typeof Game !== 'undefined' && Game.vt ? Game.vt() : 0;
    if (o.key && (h.noteKey === o.key && vt < h.noteUntil || h.noteQ.some(q => q.key === o.key))) return;
    if (o.kind === 'zone') for (let i = h.noteQ.length - 1; i >= 0; i--) if (h.noteQ[i].kind === 'zone') h.noteQ.splice(i, 1);   // зона — только последняя
    h.noteQ.push(Object.assign({ html }, o));
    while (h.noteQ.length > XCFG.NOTE_Q) h.noteQ.splice(h.noteQ.findIndex(q => q.kind !== 'find' && q.kind !== 'big') >= 0 ? h.noteQ.findIndex(q => q.kind !== 'find' && q.kind !== 'big') : 0, 1);
    if (o.now && vt < h.noteUntil){ h.noteUntil = vt; }   // важное (находка) — сразу, прошлое уходит
  }
  function showNote(m, vt){
    const h = hud, big = m.kind === 'find' || m.kind === 'big';
    h.note.className = 'rx-note' + (m.kind ? ' k-' + m.kind : '') + (m.bad ? ' bad' : '');
    h.note.innerHTML = (m.small ? '<small>' + m.small + '</small>' : '') + '<div class="rx-nb">' + m.html + '</div>';
    h.note.classList.remove('in'); void h.note.offsetWidth; h.note.classList.add('in');
    const base = m.s || (big ? XCFG.NOTE_BIG_S : XCFG.NOTE_S), q = h.noteQ.length;
    h.noteUntil = vt + Math.max(Math.min(base, XCFG.NOTE_MIN_S), base * (q ? Math.max(0.6, 1 - q * 0.15) : 1)) * (h.fight && !big ? 0.85 : 1);
    h.noteKey = m.key || null;
  }
  function plaque(R, e, vt){
    const zi = zoneInfo(R), n = zi.n, d = (e.zone !== undefined ? e.zone : zi.zi) + 1;   // depth ядра — индекс самой глубокой зоны, на плашке — номер текущей
    note('<b>' + (e.name || zi.name) + '</b>', { kind: 'zone', small: (e.first ? 'Новая зона · ' : '') + 'глубина ' + d + '/' + n, s: XCFG.ZONE_PLAQUE_S * (e.first ? 1 : 0.7) });
  }
  function findCard(id, vt, title){
    note(UI.icon(id) + '<b>' + (typeof nameOf === 'function' ? nameOf(id) : id) + '</b>', { kind: 'find', small: title || 'Редкая находка', s: XCFG.FIND_CARD_S * 0.8, now: true });
  }
  // жетон опыта долетел (juice.js): вспышка полосы опыта и счётчик серии «+N» рядом с ней
  function xpPing(){
    const h = ensureHud(), vt = typeof Game !== 'undefined' && Game.vt ? Game.vt() : 0, bar = document.getElementById('xpBar'); if (!bar) return;
    h.xpN = vt - h.xpAt < XCFG.XP_STREAK_S ? h.xpN + 1 : 1; h.xpAt = vt;
    bar.classList.remove('rx-xpf'); void bar.offsetWidth; bar.classList.add('rx-xpf');
    if (!h.xpC || h.xpC.parentNode !== bar.parentNode){ h.xpC = mk('div', 'rx-xps', bar.parentNode); }
    if (h.xpN >= 2){ h.xpC.textContent = '×' + h.xpN; h.xpC.classList.remove('in'); void h.xpC.offsetWidth; h.xpC.classList.add('in'); h.xpCUntil = vt + 0.9; h.xpC.style.setProperty('--hue', Math.min(1, h.xpN / 12).toFixed(2)); }
  }
  // надпись над героем уходит вбок: не закрывает героя и ближний бой (смещение к свободной стороне кадра)
  let floatSide = 1;
  function floatBy(html, P, vt){ if (typeof UI === 'undefined') return; floatSide = -floatSide; UI.float(html, P.x + 1.0 * floatSide, P.y + 2.5, vt); }   // выше круга ближнего боя и в сторону
  // §6: про пикап говорит одна строка наверху — реплики водителя (truck*) схлопываются: новая вытесняет ждущую и звучащую;
  // одинаковая реплика в пределах RADIO_DUP_S не повторяется
  function radioSay(who, text, id){
    const h = ensureHud(), vt = typeof Game !== 'undefined' && Game.vt ? Game.vt() : 0, truck = /^truck/.test(id || '');
    if (h.lastSay && h.lastSay.text === text && vt - h.lastSay.at < XCFG.RADIO_DUP_S) return;
    h.lastSay = { text, at: vt };
    if (truck){ h.radioQ = h.radioQ.filter(q => !q.truck); if (h.radioTruck && vt < h.radioUntil) h.radioUntil = vt; }
    if (h.radioQ.length < 4) h.radioQ.push({ who, text, truck });
  }
  // портрет в пузыре рации: Марта и Док — их иконки, остальные (водитель, лесничий) — сама рация
  function radioAva(who){ const id = { 'Марта': 'marta', 'Док': 'doc' }[who]; return id ? UI.icon(id) : UI.icon('radio'); }

  // ==================================================================================================================
  // Оружие в руке: топор и гвоздомёт — на том же узле, что бита (стабы и GLB-герой с костью кисти).
  // ==================================================================================================================
  function armWeapon(R){
    const hero = Render.S.hero; if (!hero) return;
    const ud = hero.userData, bat = (ud.parts && ud.parts.bat) || ud.bat; if (!bat || !bat.parent) return;
    if (!ud.rxW || ud.rxW.parent !== bat.parent){
      const axe = Models.stub('item_axe'), nail = Models.stub('item_nailer'), k = bat.scale.x || 1;
      if (ud.parts && ud.parts.bat){ axe.position.set(0.46, -0.56, 0); axe.rotation.set(Math.PI / 2, 0, 0); nail.position.set(0.22, -0.62, 0); nail.rotation.set(0, 0, 0); }
      else if (ud.grip){                              // 0.3.1: топор — в хвате (как бита), гвоздомёт — вдоль кисти, как пистолет
        const kg = ud.grip.scale.x || 1; axe.position.set(0, 0.42, 0); axe.rotation.set(0, 0, Math.PI / 2);
        nail.position.set(0, 0.12 * kg, 0.04 * kg); nail.rotation.set(0, 0, Math.PI / 2); nail.scale.setScalar(kg * 1.2);
        ud.grip.add(axe); ud.grip.parent.add(nail); ud.rxW = { axe, nail, parent: bat.parent }; }
      else { axe.position.set(0, 0.46 * k, 0); axe.rotation.set(0, 0, Math.PI / 2); axe.scale.setScalar(k); nail.position.set(0, 0.12 * k, 0.04 * k); nail.rotation.set(0, 0, Math.PI / 2); nail.scale.setScalar(k * 1.2); }
      if (!ud.rxW) { bat.parent.add(axe, nail); ud.rxW = { axe, nail, parent: bat.parent }; }
    }
    const w = R.weapon || 'bat';
    bat.visible = w === 'bat'; ud.rxW.axe.visible = w === 'axe'; ud.rxW.nail.visible = w === 'nailer';
  }
  function swingS(R){ return R && R.weapon === 'axe' ? XCFG.AXE_SWING_S : RCFG.SWING_S; }
  // §5–7: контур цели героя (R.targetId ядра) и заряд особого удара у ног героя (R.hero.xp / xpNext). Контур — и в «Меньше движения».
  let mark = null;
  function ensureMarks(){
    if (mark && mark.tgt.parent === Render.scene) return mark;
    const ringM = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
    const tgt = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 28), ringM); tgt.rotation.x = -Math.PI / 2; tgt.renderOrder = 3;
    const chgM = new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    // кольцо заряда: одна штатная форма на полный круг (100 секторов от π/2 с возрастанием угла), доля — setDrawRange
    const chgGeo = new THREE.RingGeometry(0.9, 1.06, 100, 1, Math.PI / 2, Math.PI * 2); chgGeo.setDrawRange(0, 0);
    const chg = new THREE.Mesh(chgGeo, chgM); chg.rotation.x = -Math.PI / 2; chg.renderOrder = 3;
    tgt.visible = chg.visible = false; Render.scene.add(tgt, chg);
    mark = { tgt, chg, k: -1, full: false }; return mark;
  }
  function syncMarks(R, vt){
    const m = ensureMarks(), H = R.hero, play = R.phase === 'play';
    const z = play && R.targetId != null ? R.zombies.find(q => q.id === R.targetId) : null;
    m.tgt.visible = !!z;
    if (z){ const E = typeof ENEMIES !== 'undefined' && ENEMIES[z.type], r = (E && E.r) || 0.5; m.tgt.position.set(z.x, 0.05, -z.y); m.tgt.scale.setScalar(Math.max(0.8, r / 0.45)); m.tgt.material.color.setHex(z.type === 'screamer' ? 0xffd23a : 0xffe08a); }
    const nx = H.xpNext || 0, k = nx > 0 ? clamp01((H.xp || 0) / nx) : 0, chargeOn = play && nx > 0 && typeof goalList === 'function';   // старое ядро: xp — опыт уровня, кольцо не рисуем
    m.chg.visible = chargeOn && k > 0.02;
    if (m.chg.visible){
      const kk = Math.round(k * 20) / 20;
      if (m.k !== kk){ m.k = kk; m.chg.geometry.setDrawRange(0, 6 * Math.round(100 * Math.max(0.02, kk))); }
      m.chg.position.set(H.x, 0.06, -H.y);
      const full = k >= 0.999; m.chg.material.opacity = full ? (rm() ? 0.95 : 0.65 + 0.3 * Math.sin(vt * 9)) : 0.75;
      m.chg.material.color.setHex(full ? 0xfff0a0 : 0xffd36b);
      if (full && !m.full){ sfx('chargeReady'); fxlog('chargeReady', 0.3, ''); }
      m.full = full;
    } else m.full = false;
  }
  // ---- §7 «Свой ритм для каждого оружия» (v0.4 этап 3): то, что видно ДО удара. Только чтение состояния ядра. ----
  // бита: деления до сильного удара (H.swings % every), готовый «Таран» — полоса через ближайшую цель;
  // топор: зарубка «Разгона» (W.haste); гвоздомёт: остаток ленты дугой, последний гвоздь другой формы, на перезарядке гаснет;
  // катушка: край притяжения (coilR из ядра), с шайбой рядом — двойной край.
  // у каждого приёма свой вид срабатывания (§7 «как понять, что сработало»): полоса, кольцо, зарубка, линия, веер
  const PERK_LOOK = { _: { c: 0xffd36b, cls: 'gold' },
    bat_ram: { c: 0xff9a3a, cls: 'ram' }, bat_heavy: { c: 0xffd23a, cls: 'heavy' }, bat_spin: { c: 0x8fefff, cls: 'spin' },
    axe_exec: { c: 0xff4a3a, cls: 'exec' }, axe_haste: { c: 0x8fefff, cls: 'haste' }, axe_quake: { c: 0xc9ad80, cls: 'quake' },
    nlr_pierce: { c: 0xe6eef5, cls: 'pierce' }, nlr_last_spike: { c: 0xfff0a0, cls: 'spike' }, nlr_last_fan: { c: 0xffb070, cls: 'fan' } };
  function perkLook(e, H, j){
    const L = PERK_LOOK[e.id] || PERK_LOOK._, c = L.c, x = e.x !== undefined ? e.x : H.x, y = e.y !== undefined ? e.y : H.y;
    const line = (a, len, n) => { for (let i = 1; i <= n; i++){ const t = i / n * len; FX.ring(H.x + Math.cos(a) * t, H.y + Math.sin(a) * t, c, 0.2, 0.7, 0.28); } };
    switch (e.id){
      case 'bat_ram': line(e.aim || 0, e.len || 5, 5); if (j) j.streaks(H.x + Math.cos(e.aim || 0) * 2, 1, H.y + Math.sin(e.aim || 0) * 2, c, 10, 1.6, 0.3); break;
      case 'bat_heavy': FX.ring(H.x, H.y, c, 0.6, 2.2, 0.3); if (j) j.flashAt(H.x, 1.1, H.y, c, 1.4, 0.12); break;
      case 'bat_spin': FX.ring(H.x, H.y, c, (e.r || 2) * 0.5, (e.r || 2) * 1.15, 0.35); FX.ring(H.x, H.y, 0xffffff, (e.r || 2) * 0.9, (e.r || 2) * 1.05, 0.2);
        if (j) for (let i = 0; i < 10; i++){ const a = i / 10 * 6.28; j.star(H.x + Math.cos(a) * (e.r || 2), 0.9, H.y + Math.sin(a) * (e.r || 2), c, 0.5, 0.35, -Math.sin(a) * 4, 1, Math.cos(a) * 4); } break;
      case 'axe_exec': FX.ring(x, y, c, 1.2, 0.2, 0.3); if (j){ j.flashAt(x, 1.2, y, c, 1.6, 0.14); j.streaks(x, 1.2, y, c, 6, 1.2, 0.25); } break;
      case 'axe_haste': FX.ring(H.x, H.y, c, 0.5, 1.5, 0.25); if (j) j.streaks(H.x, 1.2, H.y, c, 8, 1.4, 0.22); break;
      case 'axe_quake': FX.ring(H.x, H.y, c, 0.4, e.r || 2.4, 0.4); FX.ring(H.x, H.y, 0xffffff, 0.3, (e.r || 2.4) * 0.7, 0.25);
        if (j) for (let i = 0; i < 12; i++){ const a = i / 12 * 6.28; j.puff(H.x + Math.cos(a) * 0.8, 0.3, H.y + Math.sin(a) * 0.8, 0xe8dcc6, 1.1, 0.6, Math.cos(a) * 3.5, 0.6, Math.sin(a) * 3.5, 0.6); } break;
      case 'nlr_pierce': if (j) j.flashAt(x, 1.0, y, c, 0.7, 0.08); break;
      case 'nlr_last_spike': line(e.aim || H.aim || 0, 9, 7); if (j) j.flashAt(H.x, 1.1, H.y, c, 1.5, 0.12); break;
      case 'nlr_last_fan': FX.ring(H.x, H.y, c, 0.3, 3.2, 0.3); if (j) for (let i = 0; i < 8; i++){ const a = i * Math.PI / 4; j.streaks(H.x + Math.cos(a) * 1.5, 1.1, H.y + Math.sin(a) * 1.5, c, 2, 1.2, 0.2); } break;
      default: FX.ring(H.x, H.y, c, 0.4, 2.6, 0.4); if (j) j.flash(c, 0.22, 0.35);
    }
  }
  let feel = null;
  function ensureFeel(){
    if (feel && feel.root.parent === Render.scene) return feel;
    const root = new THREE.Group(); root.renderOrder = 3;
    const mat = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    const flat = m => { m.rotation.x = -Math.PI / 2; m.renderOrder = 3; return m; };
    const pip = new THREE.CircleGeometry(0.11, 12), tri = new THREE.CircleGeometry(0.17, 3);
    const pips = []; for (let i = 0; i < 6; i++){ const m = flat(new THREE.Mesh(pip, mat(0xffffff))); root.add(m); pips.push(m); }
    const nails = []; for (let i = 0; i < 16; i++){ const m = flat(new THREE.Mesh(pip, mat(0xe6eef5))); m.scale.setScalar(0.7); root.add(m); nails.push(m); }
    const lastN = flat(new THREE.Mesh(tri, mat(0xfff0a0))); root.add(lastN);
    const lane = flat(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(0xff9a3a))); lane.material.opacity = 0.22; lane.material.blending = THREE.AdditiveBlending; root.add(lane);
    const notch = flat(new THREE.Mesh(new THREE.RingGeometry(1.12, 1.3, 24, 1, -0.35, 0.7), mat(0x8fefff))); root.add(notch);
    const coil = flat(new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64), mat(0x9fe8ff))); coil.material.opacity = 0.28; root.add(coil);
    const coil2 = flat(new THREE.Mesh(new THREE.RingGeometry(0.94, 0.955, 64), mat(0x9fe8ff))); coil2.material.opacity = 0.2; root.add(coil2);
    Render.scene.add(root);
    feel = { root, pips, nails, lastN, lane, notch, coil, coil2 }; return feel;
  }
  function syncFeel(R, vt){
    const f = ensureFeel(); f.root.visible = true; const H = R.hero, Wst = R.wstate, play = R.phase === 'play' && !H.ride, red = rm();
    for (const m of f.pips) m.visible = false; for (const m of f.nails) m.visible = false;
    f.lastN.visible = f.lane.visible = f.notch.visible = f.coil.visible = f.coil2.visible = false;
    if (!play || !Wst || typeof perkLv !== 'function') return;
    const a = H.aim != null ? H.aim : (H.face || 0), side = a + Math.PI * 0.75;   // ряд делений — сбоку-сзади героя, не под целью
    const put = (m, k, n, r, c) => { const t = side + (k - (n - 1) / 2) * 0.32; m.position.set(H.x + Math.cos(t) * r, 0.07, -(H.y + Math.sin(t) * r)); if (c !== undefined) m.material.color.setHex(c); m.visible = true; };
    if (R.weapon === 'bat'){
      const every = Math.max(2, CFG.BAT_HEAVY_EVERY + ((R.mods && R.mods.heavyEvery) || 0)), done = (H.swings || 0) % every, ready = done === every - 1 || (H.xpNext > 0 && H.xp >= H.xpNext);
      for (let k = 0; k < Math.min(every, f.pips.length); k++){ const on = k < done, last = k === every - 1; put(f.pips[k], k, every, 1.25, last ? (ready ? 0xffd23a : 0x7a5a2a) : on ? 0xffffff : 0x55606e); f.pips[k].scale.setScalar(last ? 1.35 : 1); }
      // «Таран» готов (следующий удар сильный и приём в паре): полоса той же длины, что бьёт ядро
      const lv = perkLv(R, 'bat_ram');
      if (lv && ready){ const len = (CFG.RAM_RANGE || 5) + 2 * (lv - 1), ux = Math.cos(a), uy = Math.sin(a);
        f.lane.visible = true; f.lane.scale.set(len, 1.2, 1); f.lane.position.set(H.x + ux * len / 2, 0.05, -(H.y + uy * len / 2)); f.lane.rotation.set(-Math.PI / 2, 0, a);
        f.lane.material.opacity = red ? 0.3 : 0.18 + 0.1 * Math.sin(vt * 8); }
    } else if (R.weapon === 'axe'){
      if (Wst.haste > 0){ f.notch.visible = true; f.notch.position.set(H.x, 0.07, -H.y); f.notch.rotation.set(-Math.PI / 2, 0, a); f.notch.material.opacity = red ? 0.9 : 0.6 + 0.35 * Math.sin(vt * 12); }
    } else if (R.weapon === 'nailer'){
      const mag = Wst.mag || 8, left = Math.max(0, Wst.ammo || 0), reload = R.t < (Wst.reloadUntil || 0), n = Math.min(mag, f.nails.length);
      const lastKind = perkLv(R, 'nlr_last_spike') ? 0xfff0a0 : perkLv(R, 'nlr_last_fan') ? 0xffb070 : 0xcfd8e0;
      for (let k = 0; k < n - 1; k++) put(f.nails[k], k, n, 1.2, reload ? 0x3a434e : k < left - 1 ? 0xe6eef5 : 0x3a434e);
      // последний — треугольник своего цвета (костыль — жёлтый, веер — оранжевый); на перезарядке всё гаснет
      put(f.lastN, n - 1, n, 1.2, reload ? 0x3a434e : left >= 1 ? lastKind : 0x3a434e); f.lastN.rotation.set(-Math.PI / 2, 0, a);
      f.lastN.scale.setScalar(left === 1 && !reload && !red ? 1.2 + 0.25 * Math.sin(vt * 14) : 1);
      if (mark && mark.tgt) mark.tgt.material.opacity = reload ? 0.25 : 0.85;   // §7: на перезарядке гаснет прицел
    }
    const it = R.bag && R.bag.items.find(q => q.id === 'coil');
    if (it && typeof coilR === 'function'){
      const r = coilR(R, it), pair = typeof bagNeighbors === 'function' && bagNeighbors(R, it.uid).some(o => o.id === 'washer');
      f.coil.visible = true; f.coil.position.set(H.x, 0.05, -H.y); f.coil.scale.setScalar(r); f.coil.material.opacity = pair ? 0.4 : 0.26;
      if (pair){ f.coil2.visible = true; f.coil2.position.copy(f.coil.position); f.coil2.scale.setScalar(r); }
    }
  }
  let axeArc = null;
  function axeSwingFx(H, aim, hits, vt, pre){
    if (!axeArc){
      const st = (typeof WEAPONS !== 'undefined' && WEAPONS.axe && WEAPONS.axe.stats) || {}, range = st.range || (CFG.BAT_RANGE || 2) * 1.2, arc = st.arc || Math.min(Math.PI * 1.4, (CFG.BAT_ARC || 2.2) * 1.3);
      const m = new THREE.Mesh(new THREE.RingGeometry(0.6, range, 28, 1, -arc / 2, arc), new THREE.MeshBasicMaterial({ color: 0xffb070, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      m.rotation.x = -Math.PI / 2; axeArc = new THREE.Group(); axeArc.add(m); Render.scene.add(axeArc); axeArc.userData.m = m;
    }
    // pre — замах (§7 «за 0,22 с замаха показать дугу»): тусклая дуга растёт, удар — яркая вспышка той же дуги
    axeArc.position.set(H.x, 0.08, -H.y); axeArc.rotation.y = aim; axeArc.visible = true; axeArc.userData.at = vt; axeArc.userData.pre = !!pre; axeArc.userData.base = pre ? 0.3 : hits ? 0.75 : 0.35;
    axeArc.userData.m.material.color.setHex(pre ? 0xfff2d0 : hits ? 0xffb070 : 0xd9c8b0);
  }

  // ==================================================================================================================
  // Точки app.js
  // ==================================================================================================================
  function start(R){
    ensureHud();
    hud.radioQ.length = 0; hud.radioUntil = 0; hud.plaqueUntil = 0; hud.findUntil = 0; hud.truckPulseUntil = 0; hud.bossK = -1; hud.noteQ.length = 0; hud.noteUntil = 0; hud.xpN = 0; hud.xpCUntil = 0;
    for (const k of ['boss', 'plaque', 'radio', 'find', 'reload', 'note']) showE(hud[k], false);
    if (W && W.R !== R) W = null;                 // мир строится в buildRaid; без зон (старое ядро) — W пуст
    armWeapon(R);
    if (W){ W.truck.awayT = 0; if (R.truck && R.truck.state === 'away') hud.truckPulseUntil = 2; }
  }
  function end(){
    if (feel) feel.root.visible = false;
    if (mark){ mark.tgt.visible = false; mark.chg.visible = false; }
    if (hud){ for (const k of ['mid', 'boss', 'plaque', 'radio', 'cons', 'find', 'reload', 'pad', 'pass', 'bossE', 'note', 'quest', 'goalE', 'fire']) showE(hud[k], false); if (hud.xpC) showE(hud.xpC, false); hud.noteQ.length = 0; hud.noteUntil = 0; if (hud.frame) hud.frame.classList.remove('rx-fight', 'rx-bossbar'); hud.fight = false; }
    if (hz) for (const q of hz.list){ q.id = null; q.g.visible = false; }
    if (axeArc) axeArc.visible = false;
    freeClones();
    W = null;
  }
  function stashOf(R, id){ return W && W.stashes.find(q => q.s.id === id); }
  function event(e, R, vt){
    const H = R.hero, j = J();
    switch (e.type){
      case 'zone': plaque(R, e, vt); sfx('zone', { first: e.first }); if (e.first) vib(15); fxlog('zonePlaque', XCFG.ZONE_PLAQUE_S, 'zone=' + e.zone); break;
      case 'radio': if (e.id === 'truckIdle' && W && W.pads.length) break;   // §6: про вызов говорит знак у площадки, без реплики
        radioSay(XWHO[e.who] || e.who, e.text || (typeof RADIO !== 'undefined' && RADIO[e.id] && (RADIO[e.id].text || RADIO[e.id])) || '', e.id); break;
      case 'truckAway': if (W) W.truck.awayT = R.t; sfx('truckAway'); if (hud) hud.truckPulseUntil = vt + 2; fxlog('truckLeave', XCFG.TRUCK_LEAVE_S, 'back=' + (e.backAt || 0).toFixed(1)); break;
      case 'truckBack': sfx('truckBack'); vib([20, 30, 20]); if (hud) hud.truckPulseUntil = vt + 2.5; break;   // §6: строка пикапа сама сменится на «ждёт» — отдельного сообщения нет
      case 'truckCall': sfx('radio', { len: 10 }); if (hud) hud.truckPulseUntil = vt + 2;  break;
      case 'truckArrive': sfx('truckArrive'); if (hud) hud.truckPulseUntil = vt + 2; break;
      case 'padOpen': { sfx('padOpen'); vib([20, 40, 20]); note('<b>Новая высадка!</b>', { kind: 'big' }); const p = W && W.pads[e.pad]; if (p){ p.shownAt = vt; FX.ring(p.pd.x, p.pd.y, 0x7fe0d4, 1, 6, 0.8); } fxlog('padReveal', 0.8, 'pad=' + e.pad); break; }
      case 'doorLocked': { sfx('doorLocked'); const d = W && W.doors.find(q => q.d.id === e.id); if (d) d.rattleAt = vt; note('Заперто. Нужен ключ' + (e.key === 'firepost' || e.key === 'key_firepost' ? ' — он в диспетчерской депо' : ''), { bad: true, key: 'locked' }); break; }
      case 'doorOpen': { sfx('doorOpen'); vib(25); const d = W && W.doors.find(q => q.d.id === e.id); if (d){ d.openAt = vt; FX.burst(d.d.x + d.d.w / 2, 1, d.d.y + d.d.h / 2, 0xe0b23c, 10, 4); } fxlog('doorSwing', XCFG.DOOR_OPEN_S, 'id=' + e.id); break; }
      case 'stashGone': { const st = stashOf(R, e.id); if (st && st.goneAt < 0) st.goneAt = vt; sfx('stashGone'); break; }
      case 'stashEmpty': { const st = stashOf(R, e.id); if (st && st.emptyAt < 0) st.emptyAt = vt; sfx('stashEmpty'); break; }
      case 'keyFound': findCard(e.id || 'key_firepost', vt, 'Ключ найден'); sfx('keyFound'); vib([20, 30, 20]); if (j) j.flash(0xffd36b, 0.35, 0.5); break;
      case 'partFound': {
        if (typeof G !== 'undefined' && G && !G.driving) G.freezeUntil = performance.now() + XCFG.FIND_FREEZE_MS;   // зависание кадра
        findCard(e.id, vt); sfx('partFound'); vib([30, 50, 30, 50, 60]);
        if (j){ j.flash(0xffd36b, 0.6, 0.9, 0.25); for (let i = 0; i < 14; i++){ const a = i / 14 * 6.28; j.star(H.x, 1.2, H.y, i % 2 ? 0xffd36b : 0xffffff, 0.8, 0.8, Math.cos(a) * 3, 3 + (i % 3), Math.sin(a) * 3); } j.streaks(H.x, 1.2, H.y, 0xfff0b0, 12, 1.6, 0.5); }
        FX.ring(H.x, H.y, 0xffd36b, 0.6, 6, 0.9); W && (W.findBeam = { at: vt, x: H.x, y: H.y });
        fxlog('rareFind', XCFG.FIND_CARD_S, e.id + ' src=' + (e.src || '')); break;
      }
      case 'hazard': sfx('hazardTell', { kind: e.kind, lead: e.lead }); if (e.kind !== 'fire') fxlog('hazardTell', e.lead || 1, e.kind); break;
      case 'hazardHit': {
        sfx('hazardHit', { kind: e.kind });
        const hh = (R.hazards || []).find(q => q.id === e.id), s = hh && hh.shape;
        if (s && e.kind !== 'fire'){ const cx = s.type === 'lane' ? s.x + (s.ax != null ? s.ax : 1) * (s.len || 0) / 2 : s.x, cyy = s.type === 'lane' ? s.y + (s.ay != null ? s.ay : 0) * (s.len || 0) / 2 : s.y;
          FX.burst(cx, 0.4, cyy, e.kind === 'rails' ? 0x9fe8ff : 0xc9ad80, 14, 5); if (j) j.puff(cx, 0.3, cyy, 0xe8dcc0, 2.2, 0.6, 0, 1, 0, 0.6); Render.shake(0.6, 0.6); }
        if (e.dmg > 0){ vib(40); Render.shake(1, 0); }
        break;
      }
      case 'bossWake': { note('<b>' + (XNAMES[e.type] || 'Босс') + '</b>', { kind: 'big', small: 'Проснулся' }); sfx('bossWake'); vib([40, 60, 40]); Render.shake(1, 1); if (j) j.flash(0xd8402c, 0.45, 0.8); fxlog('bossWake', 1.6, e.type); break; }
      case 'bossAttack': sfx('bossAttack', { kind: e.kind }); break;
      case 'bossDown': {
        sfx('bossDown'); vib([60, 40, 60]); note('<b>' + (XNAMES[e.type] || 'Босс') + ' повержен!</b>', { kind: 'big', now: true });
        const z = W && W.boss; if (z){ FX.burst(z.x, 1.2, z.y, 0xffd36b, 22, 6); if (j){ j.flash(0xffd36b, 0.5, 0.9); j.streaks(z.x, 1.5, z.y, 0xfff0b0, 14, 2.2, 0.6); } }
        if (typeof G !== 'undefined' && G && !G.driving) G.freezeUntil = performance.now() + 160;
        fxlog('bossDown', 2, e.type + ' part=' + (e.part || '')); break;
      }
      case 'scream': FX.ring(e.x, e.y, 0xffd23a, 0.6, e.r || 8, 0.55); FX.ring(e.x, e.y, 0xfff0a0, 0.3, (e.r || 8) * 0.7, 0.4); sfx('scream'); if (j) j.streaks(e.x, 1.8, e.y, 0xffe070, 10, 1.4, 0.35); break;
      case 'burst': {
        FX.burst(e.x, 0.8, e.y, 0xc6e83a, 26, 7); FX.ring(e.x, e.y, 0xd8f070, 0.5, e.r || 3, 0.4); sfx('burst'); vib(50);
        if (j){ for (let i = 0; i < 10; i++){ const a = i / 10 * 6.28; j.puff(e.x, 0.6, e.y, i % 2 ? 0xb8d05a : 0x9ed65a, 1.6, 0.8, Math.cos(a) * 4, 1.5, Math.sin(a) * 4, 0.8); } j.stain(e.x, e.y, (e.r || 3) * 1.4, 0x8fae3a); j.flash(0xc6e83a, 0.3, 0.5); }
        if (Math.hypot(e.x - H.x, e.y - H.y) < 14) Render.shake(1, 1);
        break;
      }
      case 'shortcut': { const sc = W && W.shortcuts.find(q => q.sc.id === e.id); if (e.phase === 'start'){ sfx('shortcut', { kind: sc ? sc.sc.kind : 'chute' }); fxlog('ride', sc ? sc.sc.time || 2 : 2, e.id); } else { sfx('shortcutEnd'); if (sc) sc.done = true; FX.burst(H.x, 0.3, H.y, 0xc9ad80, 8, 2); } break; }
      case 'cons': {
        if (e.id === 'firebomb'){ sfx('consThrow'); if (W) W.flyers.push({ at: vt, dur: 0.42, x0: H.x, y0: H.y, x1: e.x !== undefined ? e.x : H.x, y1: e.y !== undefined ? e.y : H.y, o: null }); }
        else if (e.id === 'stim'){ sfx('stim'); FX.ring(H.x, H.y, 0x7fe05a, 0.4, 3, 0.5); if (j){ j.flash(0x7fe05a, 0.35, 0.6); for (let i = 0; i < 8; i++) j.star(H.x, 1.2, H.y, 0x9ff07a, 0.6, 0.6, Math.cos(i) * 2, 3, Math.sin(i) * 2); } floatBy(UI.icon('stim') + ' стимулятор', H, vt); }
        break;
      }
      case 'perk': {   // сработал приём (§2 «В бою подсвечиваем сработавший приём»): имя у героя, вспышка, свой звук
        sfx('perk'); perkLook(e, H, j);
        const nm_ = typeof Game !== 'undefined' && Game.skillName ? Game.skillName(e.id) : e.id;
        if (typeof UI !== 'undefined' && (!W || vt - (W.perkFloatAt || -9) > 0.6)){ if (W) W.perkFloatAt = vt; floatBy('<span class="pk pk-' + (PERK_LOOK[e.id] || PERK_LOOK._).cls + '">★ ' + nm_ + '</span>', H, vt); }
        if (e.x !== undefined && e.ax !== undefined){ FX.ring(e.x, e.y, 0xfff0a0, 0.3, 1.6, 0.3); }
        fxlog('skillFire', 0.4, String(e.id));
        break;
      }
      // этап 4: импульсник — луч к цели, остаток зарядов; находка; вкл/выкл
      case 'pulse': {
        if (Number.isFinite(e.tx)){ FX.zap([[e.x, e.y], [e.tx, e.ty]], 0.12); if (j){ j.flashAt(e.tx, 1.0, e.ty, 0x8fefff, 0.9, 0.1); j.flashAt(e.x, 1.1, e.y, 0xcff8ff, 0.6, 0.06); } }
        sfx('pulse', { last: e.left === 0 }); if (e.left === 0 && hud && hud.fire){ hud.fire.classList.remove('out'); void hud.fire.offsetWidth; hud.fire.classList.add('out'); }   // пусто — вспышка на самой кнопке, без длинной подписи у героя
        break;
      }
      case 'ammo': { sfx('item'); floatBy(UI.icon('ammo') + '+' + (e.n || 0) + ' заряд' + ((e.n || 0) % 10 === 1 && (e.n || 0) % 100 !== 11 ? '' : ((e.n || 0) % 10 >= 2 && (e.n || 0) % 10 <= 4 && ((e.n || 0) % 100 < 10 || (e.n || 0) % 100 >= 20) ? 'а' : 'ов')), H, vt); break; }
      case 'firing': { sfx(e.on ? 'pulseOn' : 'pulseOff'); fxlog('firing', 0.2, e.on ? 'on' : 'off'); break; }
      case 'pulseFound': { note('<b>Импульсник!</b>', { kind: 'big', small: 'Кнопка огня — справа. Заряды тратятся только при выстреле' }); sfx('uniq'); vib([30, 40, 30]); if (Number.isFinite(e.x)) FX.ring(e.x, e.y, 0x8fefff, 0.4, 3, 0.5); fxlog('pulseFound', 1.2, ''); break; }
      case 'interrupt': {   // крик сорван: кольцо резко сжимается к крикуну
        const z = R.zombies.find(q => q.id === e.id) || e;
        if (Number.isFinite(z.x)){ FX.ring(z.x, z.y, 0xffd23a, 2.4, 0.2, 0.22); if (j) j.streaks(z.x, 1.6, z.y, 0xfff0a0, 8, 1.0, 0.25); }
        break;
      }
      case 'reload': if (W) W.reload = { t0: vt, t1: vt + (e.time || 1) }; sfx('reload', { time: e.time }); break;
      case 'burstShot': {
        if (W){ W.aimAt = vt; W.recoilAt = vt; }
        sfx('nailBurst', { last: e.last });
        const a = H.aim || H.face || 0, mx = H.x + Math.cos(a) * 0.9, my = H.y + Math.sin(a) * 0.9;
        if (j){ j.flashAt(mx, 1.15, my, e.last ? 0xfff0a0 : 0xffe8c0, e.last ? 1.2 : 0.6, 0.08); if (e.last){ j.streaks(mx, 1.15, my, 0xfff0a0, 6, 0.9, 0.2); } }
        if (e.last){ FX.ring(mx, my, 0xfff0a0, 0.2, 1.4, 0.2); Render.shake(Math.cos(a) * 0.5, -Math.sin(a) * 0.5); }
        break;
      }
      // §7: замах топора — свой низкий звук и дуга заранее (раньше звучал как подготовка крика)
      case 'windup': if (W){ W.wind = { t0: R.t, t1: R.t + (e.time || 0.3), aim: e.aim }; } sfx('axeWind'); axeSwingFx(H, e.aim, 0, vt, true); break;
      case 'execute': {   // топор добивает раненого: тяжёлый удар, брызги, короткий стоп-кадр
        sfx('axeHit'); if (j){ j.chunks(e.x, 1.0, e.y, e.x - H.x, e.y - H.y, 9, 6, [0x93a383, 0x748566, 0x9ed65a], 0.16); j.streaks(e.x, 1.1, e.y, 0xffe0b0, 8, 1.6, 0.25); j.droplets(e.x, 1.1, e.y, e.x - H.x, e.y - H.y, 8, 5); }
        FX.ring(e.x, e.y, 0xffd0a0, 0.3, 2, 0.25); Render.shake(1, 0.5); if (typeof Game !== 'undefined' && Game.hitstop) Game.hitstop(APP.HITSTOP_KILL_MS, 'execute');
        break;
      }
      case 'swing':
        if (W) W.wind = null;
        // §7: один тяжёлый акцент за взмах топора — звук, дуга, толчок камеры, стоп-кадр (самый сильный за взмах берёт app)
        if (R.weapon === 'axe'){ sfx(e.hits > 0 ? 'axeSwing' : 'axeWhiff'); axeSwingFx(H, e.aim, e.hits, vt); if (e.hits > 0){ Render.shake(Math.cos(e.aim) * 1.2, -Math.sin(e.aim) * 1.2); if (typeof Game !== 'undefined' && Game.hitstop) Game.hitstop(APP.HITSTOP_BIG_MS, 'axe hits=' + e.hits); } }
        break;
      case 'hit':
        if (R.weapon === 'axe' && e.src !== 'nail' && j){ if (!W || W.axeHitAt !== R.tick){ sfx('axeHit'); if (W) W.axeHitAt = R.tick; } j.chunks(e.x, 1.0, e.y, e.x - H.x, e.y - H.y, 5, 4.5, [0x93a383, 0x748566, 0x9ed65a], 0.14); j.streaks(e.x, 1.1, e.y, 0xffd0a0, 4, 1.0, 0.16); }
        break;
      default: break;
    }
  }
  function frame(R, vt, dt){
    syncHud(R, vt);
    try { syncMarks(R, vt); } catch (e) {}
    try { syncFeel(R, vt); } catch (e) {}
    if (!W || W.R !== R) { if (hz && hz.list.some(q => q.id !== null)) syncHazards(R, vt); return; }
    armWeapon(R);
    syncHazards(R, vt);
    // вывески Промзоны на столбах: скрыть целиком, только пока герой стоит под щитом или вплотную за ним
    // (камера с юга под RCFG.PITCH: щит на высоте 2,7–3,5 закрывает фигуру с кольцом до ~2,6 м за собой)
    if (W.signs) for (const q of W.signs){ const d = R.hero.y - q.y, on = !(Math.abs(R.hero.x - q.x) < q.hw + 0.8 && d > -0.6 && d < 2.9); if (q.g.visible !== on) q.g.visible = on; }
    const H = R.hero, S = Render.S, red = rm();
    // вода течёт
    for (const t of W.waterTex) t.offset.y = (t.offset.y + dt * 0.12) % 1;
    // ориентиры: огонь мигает, крюк крана качается
    for (const m of W.marks){ m.lamp.visible = Math.sin(vt * 3 + m.ph) > -0.2; if (m.hook && !red) m.hook.rotation.z = Math.sin(vt * 0.7 + m.ph) * 0.06; }
    // ворота горловин распахиваются при подходе
    for (const g of W.gates){
      if (g.openAt < 0){ const near = Math.hypot(g.cx - H.x, g.cy - H.y) < XCFG.GATE_OPEN_R, seen = R.gates && R.gates[g.i] && R.gates[g.i].seen; if (near || seen){ g.openAt = seen && !near ? vt - 9 : vt; if (near){ sfx('gateOpen'); fxlog('gateOpen', XCFG.GATE_OPEN_S, g.g.id || g.i); if (J()) J().puff(g.cx, 0.3, g.cy, 0xe8dcc0, 2.4, 0.7, 0, 0.6, 0, 0.6); } } }
      const k = g.openAt < 0 ? 0 : red ? 1 : easeBack((vt - g.openAt) / XCFG.GATE_OPEN_S);
      for (const L of g.leaves) L.piv.rotation.y = -L.e * k * 1.75;
    }
    // двери: прогресс открытия, тряска замка, распахивание
    for (const d of W.doors){
      const st = (R.doors || [])[d.i] || {}; const open = !!st.open;
      if (open && d.openAt < 0) d.openAt = vt - 9;
      d.ring.visible = !open && (st.progress || 0) > 0; if (d.ring.visible) FX.setProgressRing(d.ring, st.progress);
      const k = d.openAt < 0 ? 0 : red ? 1 : easeBack((vt - d.openAt) / XCFG.DOOR_OPEN_S);
      d.piv.rotation.y = k * 1.9;
      const rt = vt - d.rattleAt; d.lock.rotation.z = rt < 0.5 && !red ? Math.sin(rt * 50) * 0.35 * (1 - rt / 0.5) : 0;
      d.lock.visible = !(d.openAt >= 0 && vt - d.openAt > 0.25); if (d.openAt >= 0 && vt - d.openAt < 0.25){ d.lock.position.y = 1.2 - (vt - d.openAt) * 4; }
    }
    // площадки: появление, вызов
    for (const p of W.pads){
      const st = (R.pads || [])[p.i] || { open: p.pd.unlock !== 'boss' }; p.grp.visible = !!st.open;
      if (st.open && p.shownAt >= 0){ const u = (vt - p.shownAt) / 0.6; p.grp.scale.setScalar(u < 1 && !red ? easeBack(u) : 1); }
      const c = st.calling; p.call.visible = !!c && st.open; if (p.call.visible) FX.setProgressRing(p.call, typeof c === 'number' ? c : 0.5 + 0.5 * Math.sin(vt * 6));
    }
    // тайники: сундук исчезает, шкаф открыт и пуст
    for (const st of W.stashes){
      const s = R.stashes[st.idx] || st.s; st.s = s;
      if (st.kind === 'cabinet' || st.kind === 'firepost' || st.kind === 'keybox'){
        if (st.open2 && s.opened){ st.open2.visible = true; for (const c of st.o.userData.body ? [st.o.userData.body] : []) c.visible = false; }
        const Pp = st.open2 && s.opened ? st.open2.userData.parts : st.o.userData.parts;
        if (Pp && Pp.doorL){ const k = s.opened ? (st.openAt < 0 ? 1 : ease((vt - st.openAt) / 0.35)) : (s.progress >= 0.5 ? 0.12 + Math.sin(vt * 40) * 0.03 : 0); Pp.doorL.rotation.y = -k * 1.8; Pp.doorR.rotation.y = k * 1.8; }
        const empty = s.empty || (st.kind === 'cabinet' && s.opened && st.openAt >= 0 && vt - st.openAt > 0.3);
        if (Pp && Pp.loot) Pp.loot.visible = !empty;
        if (s.empty){ st.ring.visible = false; st.glow.visible = false; }
      }
      if (s.gone){
        if (st.goneAt < 0) st.goneAt = vt - 9;
        const u = (vt - st.goneAt) / 0.35;
        if (u >= 1){ st.o.visible = false; } else { const sq = u < 0.35 ? EASE.squash(u / 0.35, 0.3) : [1, 1], k = Math.max(0.01, 1 - EASE.inBack(u, 2)); st.o.scale.set(k * sq[0], k * sq[1], k * sq[0]); st.o.position.y = -u * 0.2; if (J() && !st.puffed){ st.puffed = true; J().puff(s.x, 0.4, s.y, 0xe8dcc0, 2, 0.6, 0, 1, 0, 0.6); FX.burst(s.x, 0.4, s.y, W.depot ? 0xb8c0c8 : 0xd59b4d, 10, 3); } }
        st.ring.visible = false; st.glow.visible = false;
      }
    }
    // короткие пути: кольцо ожидания, поездка (тележка / дрезина под героем)
    const ride = H.ride;
    for (const sc of W.shortcuts){
      const st = (R.shortcuts || [])[sc.i] || {}; sc.ring.visible = !ride && (st.progress || 0) > 0; if (sc.ring.visible) FX.setProgressRing(sc.ring, st.progress);
      const riding = ride && ride.id === sc.sc.id;
      if (riding){
        const u = clamp01((R.t - ride.t0) / Math.max(0.01, ride.t1 - ride.t0)), hx = S.hero.position.x, hy = -S.hero.position.z;
        if (sc.sc.kind === 'handcar'){ sc.veh.position.set(hx, 0, -hy); const L = sc.veh.userData.parts && sc.veh.userData.parts.lever; if (L) L.rotation.z = Math.sin(vt * 9) * 0.4; S.hero.position.y = 0.62; }
        else { const h = chuteH(u) + 0.12; sc.veh.visible = true; sc.veh.position.set(hx, h, -hy); sc.veh.rotation.y = sc.a; S.hero.position.y = h + 0.22; if (S.heroMark) S.heroMark.position.y = 0.03; }
        if (J() && !red && Math.floor(vt * 20) % 2 === 0) J().puff(hx, 0.4, hy, 0xe8dcc0, 0.8, 0.4, 0, 0.3, 0, 0.4);
      } else if (sc.sc.kind !== 'handcar') sc.veh.visible = false;
      else if (sc.done){ sc.veh.position.set(sc.sc.to.x, 0, -sc.sc.to.y); }
    }
    // особые враги: замах крика, запал пухляка, босс спит / замахивается
    let bossPose = null;
    for (const z of R.zombies){
      const o = S.zmap.get(z.id); if (!o) continue;
      if (z.boss || (R.boss && z.id === R.boss.zid)){ W.boss = z; bossPose = o; }
      const c = z.cast; if (!c) continue;
      const k = c.until > c.at ? clamp01((R.t - c.at) / (c.until - c.at)) : 0;
      if (z.type === 'screamer' || c.kind === 'scream'){
        o.rotation.z = 0.15 + k * 0.45; Models.flash(o, 0.25 + 0.5 * k * (0.5 + 0.5 * Math.sin(vt * 30)), 0xffd23a);
        if (!c._tell){ c._tell = true; sfx('screamWind'); FX.ring(z.x, z.y, 0xffd23a, 0.4, 2, 0.35); }
      } else if (z.type === 'bloater' || c.kind === 'fuse'){
        const s = o.userData.baseS || o.scale.x, sw = 1 + 0.22 * k + (red ? 0 : 0.05 * Math.sin(vt * (12 + 30 * k)));
        o.scale.set(s * sw, s * (1 + 0.12 * k), s * sw);
        const blink = Math.sin(vt * (8 + 40 * k)) > 0; Models.flash(o, blink ? 0.6 + 0.4 * k : 0.05, 0xff3020);
        const tk = Math.floor(R.t * (3 + 12 * k)); if (tk !== c._tk){ c._tk = tk; sfx('fuseTick', { k }); }
      }
    }
    if (bossPose && W.boss){
      const z = W.boss, B = R.boss || {};
      if (B.state === 'sleep'){ bossPose.rotation.z = -0.35 + Math.sin(vt * 0.8) * 0.04; bossPose.position.y = -0.05; }
      // замах приёма: ищем своё предупреждение
      const hh = (R.hazards || []).find(q => q.src === z.id && R.t < q.hitAt);
      if (hh){ const k = clamp01((R.t - hh.tellAt) / Math.max(0.01, hh.hitAt - hh.tellAt)); bossPose.rotation.z = (hh.kind === 'charge' ? -0.45 : 0.35) * ease(k); Models.flash(bossPose, 0.06 + 0.22 * k * (0.5 + 0.5 * Math.sin(vt * 25)), 0xff6a2a); bossPose.scale.y = (bossPose.userData.baseS || bossPose.scale.x) * (1 + 0.06 * k); }
      Render.addShadow(z.x, z.y, 2.6);
    }
    // полёт огнесмеси: дуга, бутылка вращается; на земле — вспышка
    for (let i = W.flyers.length - 1; i >= 0; i--){
      const f = W.flyers[i]; if (!f.o){ f.o = Models.make('item_firebomb'); Render.S && Render.raidG.add(f.o); }
      const u = (vt - f.at) / f.dur;
      if (u >= 1){ Render.raidG.remove(f.o); Render.disposeObj(f.o); W.flyers.splice(i, 1); sfx('fireIgnite'); FX.burst(f.x1, 0.3, f.y1, 0xff8a2a, 16, 4); if (J()){ J().flashAt(f.x1, 0.6, f.y1, 0xffb050, 2.2, 0.2); for (let k = 0; k < 8; k++){ const a = k / 8 * 6.28; J().puff(f.x1, 0.3, f.y1, 0xff8a2a, 1.2, 0.6, Math.cos(a) * 2.5, 2, Math.sin(a) * 2.5, 0.8); } } continue; }
      f.o.position.set(f.x0 + (f.x1 - f.x0) * u, 1.2 + Math.sin(u * Math.PI) * 2.2 - u * 0.9, -(f.y0 + (f.y1 - f.y0) * u)); f.o.rotation.set(u * 10, 0, u * 7);
    }
    // замах топора (windup ядра «Боя»)
    const wd = W.wind; S.windK = wd && R.t < wd.t1 + 0.05 ? clamp01((R.t - wd.t0) / Math.max(0.01, wd.t1 - wd.t0)) : 0; S.windAim = wd ? wd.aim : undefined;
    // гвоздомёт у плеча, отдача
    S.aimK = R.weapon === 'nailer' ? clamp01(1 - (vt - W.aimAt) / XCFG.NAIL_AIM_S) * 1 : 0;
    S.recoilK = clamp01(1 - (vt - W.recoilAt) / 0.13);                 // отдача каждого гвоздя: ствол вверх, плечо назад (assets.js nailKick)
    const rl = W.reload; S.reloadK = R.weapon === 'nailer' && rl && vt < rl.t1 ? clamp01((vt - rl.t0) / Math.max(0.01, rl.t1 - rl.t0)) : null;   // поза перезарядки
    if (R.weapon === 'nailer' && S.hero && !S.hero.userData.glb){ const Pp = S.hero.userData.parts; if (Pp && Pp.armR && S.aimK > 0.05){ Pp.armR.rotation.set(0, 0, 1.45 * Math.min(1, S.aimK * 2) - 0.25 * S.recoilK); Pp.armL.rotation.set(0.3, 0, 1.2 * Math.min(1, S.aimK * 2)); } }
    // дуга топора гаснет
    if (axeArc && axeArc.visible){ const A = axeArc.userData, u = (vt - A.at) / (A.pre ? 0.3 : 0.22);
      if (A.pre){ if (u >= 1) axeArc.visible = false; else { A.m.material.opacity = A.base * (0.3 + 0.7 * u); axeArc.scale.setScalar(0.7 + 0.3 * u); } }
      else if (u >= 1) axeArc.visible = false; else { A.m.material.opacity = A.base * (1 - u); axeArc.scale.setScalar(0.9 + 0.15 * u); } }
    // луч редкой находки
    if (W.findBeam){ const u = (vt - W.findBeam.at) / 1.6; if (!W.findBeam.b){ W.findBeam.b = FX.beamTake(); } const b = W.findBeam.b; if (u >= 1){ FX.beamFree(b); W.findBeam = null; } else { b.position.set(H.x, 1.6, -H.y); b.scale.set(1.6, 2.2, 1.6); b.material.opacity = 0.5 * (1 - u); } }
  }
  function labels(R, list){
    if (!W) return;
    const T = R.truck, map = MAPS[R.mapId], H = R.hero;
    // прежние подписи app.js под старую карту: «Пикап · стой рядом» — только когда пикап стоит; «Мастерская» — только над мастерской
    for (let i = list.length - 1; i >= 0; i--){ const L = list[i], s = String(L.html || '');
      if (/^Пикап|^Стой — заводим/.test(s) && (typeof goalList === 'function' || (T.state && T.state !== 'parked'))) list.splice(i, 1);
      else if (/^Мастерская/.test(s)) list.splice(i, 1); }
    if (R.phase !== 'play') return;
    if (T.state === 'away'){ const pd = padOfTruck(R); list.push({ x: pd.x, y: pd.y, h: 1.6, html: UI.icon('truck') + mmss((T.backAt || 0) - R.t), cls: 'rx-away' }); }
    else if (T.state === 'coming'){ const pd = padOfTruck(R); list.push({ x: pd.x, y: pd.y, h: 1.6, html: UI.icon('truck') + 'едет ' + mmss((T.eta || 0) - R.t), cls: 'go' }); }
    // открытые площадки без машины: вызов
    for (const p of W.pads){ const st = (R.pads || [])[p.i] || {}; if (!st.open || ((T.pad || 0) === p.i && T.state !== 'idle')) continue; if (Math.hypot(p.pd.x - H.x, p.pd.y - H.y) < 16) list.push({ x: p.pd.x, y: p.pd.y, h: 1.4, html: UI.icon('truck') + (st.calling ? 'вызываем…' : 'встань — вызвать'), cls: st.calling ? 'go' : '' }); }
    for (const d of W.doors){ const st = (R.doors || [])[d.i] || {}; if (st.open || Math.hypot(d.d.x - H.x, d.d.y - H.y) > 12) continue; const key = R.setup && R.setup.keys && R.setup.keys[d.d.key] || (typeof Game !== 'undefined' && Game.hasKey ? Game.hasKey(R) : R.bag && R.bag.items.some(it => /^key/.test(it.id))); list.push({ x: d.d.x + d.d.w / 2, y: d.d.y + d.d.h / 2, h: 2.9, html: key ? UI.icon('door') + 'стой — открыть' : UI.icon('lock') + 'ключ в депо', cls: key ? 'go' : 'rx-lock' }); }
    for (const st of W.stashes){ const s = st.s; if (Math.hypot(s.x - H.x, s.y - H.y) > 13) continue;
      if (st.kind === 'workshop' && !s.opened) list.push({ x: s.x, y: s.y, h: 2.6, html: UI.icon('wrench') + 'Мастерская' + (R.opts && R.opts.demo ? ' · диск!' : '') });
      else if (st.kind === 'cabinet' && (s.empty || (s.opened && st.openAt >= 0))) list.push({ x: s.x, y: s.y, h: 2.3, html: 'пусто', cls: 'rx-empty' });
      else if (XSTASH[s.id] && !s.opened){ const X = XSTASH[s.id], again = s.id === 'garage' && !!(R.setup && R.setup.hasPulse);
        list.push({ x: s.x, y: s.y, h: 2.6, html: UI.icon(X[0]) + X[1] + '<small>' + (again ? 'заряды' : X[2]) + '</small>', cls: s.id === 'garage' ? 'go' : '' }); }
      else if (st.kind === 'keybox' && !s.opened) list.push({ x: s.x, y: s.y, h: 2.4, html: UI.icon('key_firepost') + 'Ключница' });
      else if (st.kind === 'firepost' && !s.opened) list.push({ x: s.x, y: s.y, h: 2.4, html: UI.icon('axehead') + 'Пожарный щит' }); }
    for (const sc of W.shortcuts){ const f = sc.sc.from; if (!H.ride && Math.hypot(f.x - H.x, f.y - H.y) < 10) list.push({ x: f.x, y: f.y, h: 2.8, html: UI.icon('truck') + (sc.sc.kind === 'handcar' ? 'Дрезина' : 'Лоток') + ' домой', cls: 'go' }); }
    // §5 «Как показать выбор в депо»: ключ на поясе — у ключницы два указателя: к шкафу (риск, крикун) и к дрезине (домой)
    // шкаф ремзоны — по id (во дворе депо есть второй, yard_cabinet); пустой/открытый — указателя нет, остаётся дрезина
    const kb = W.stashes.find(q => q.kind === 'keybox'), cab0 = W.stashes.find(q => q.s.id === 'repair_cabinet') || W.stashes.find(q => q.kind === 'cabinet' && q.s.part), cab = cab0 && !cab0.s.opened && !cab0.s.empty && !cab0.s.gone ? cab0 : null;
    const hasKey = typeof Game !== 'undefined' && Game.hasKey ? Game.hasKey(R) : false;
    if (kb && kb.s.opened && hasKey && Math.hypot(kb.s.x - H.x, kb.s.y - H.y) < 16){
      const hc = W.shortcuts.find(q => q.sc.kind === 'handcar'), sx = Render.project(kb.s.x, kb.s.y, 2).sx;
      const side = P2 => { const p = Render.project(P2.x, P2.y, 2); return p.sx < sx - 4 ? '← ' : ''; }, tail = P2 => { const p = Render.project(P2.x, P2.y, 2); return p.sx >= sx - 4 ? ' →' : ''; };
      // Главная развилка: подпись — от героя в сторону цели, как можно дальше (до 5,5 м), но целиком в кадре
      // (подбираем отступ по проекции: от 5,5 до 1,5 м; ни один не влез — 1,5 м, у самого героя)
      const sz = Render.size ? Render.size() : { w: 390, h: 844 }, MX = 78, MY = 70;
      const anchor = (P2, h0) => { const d = Math.hypot(P2.x - H.x, P2.y - H.y) || 1, ux = (P2.x - H.x) / d, uy = (P2.y - H.y) / d;
        for (let k = Math.min(5.5, d * 0.6); k >= 1.5; k -= 0.5){ const x = H.x + ux * k, y = H.y + uy * k, p = Render.project(x, y, h0); if (p.on && p.sx >= MX && p.sx <= sz.w - MX && p.sy >= MY && p.sy <= sz.h - MY * 2) return { x, y }; }
        return { x: H.x + ux * 1.5, y: H.y + uy * 1.5 }; };
      // стрелка — по экранному направлению от подписи к цели (8 сторон), приз шкафа словом
      const ARR = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'], arrow = (from, h0, to) => { const a = Render.project(from.x, from.y, h0), b = Render.project(to.x, to.y, 1); const ang = Math.atan2(b.sy - a.sy, b.sx - a.sx); return ARR[((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8]; };
      const PRIZE = { pneumo: 'гвоздомёт', axehead: 'топор', disc: 'диск', coil: 'катушка' }, part = cab ? (cab.s.part || map.cabinetPart || 'pneumo') : null;
      if (cab){ const P2 = { x: cab.s.x, y: cab.s.y }, a = anchor(P2, 3.4);
        list.push({ x: a.x, y: a.y, h: 3.4, html: '<b class="rx-arr">' + arrow(a, 3.4, P2) + '</b> Шкаф · ' + UI.icon(part) + (PRIZE[part] || '') + '<small class="rx-scr">крикун</small>', cls: 'rx-risk' }); }
      if (hc){ const f = hc.sc.from, a = anchor(f, 1.6);
        list.push({ x: a.x, y: a.y, h: 1.6, html: '<b class="rx-arr">' + arrow(a, 1.6, f) + '</b> ' + UI.icon('truck') + 'Дрезина домой', cls: 'go' }); }
      W.choiceAt = Game && Game.vt ? Game.vt() : 0;   // пока видна развилка, краевой указатель цели («14 м») не рисуем — он перекрывал дрезину
    }
    const B = R.boss, bz = W.boss || (map.boss && { x: map.boss.x, y: map.boss.y });
    // §7 «До арены показать разряд или рывок»: у спящего — чем бьёт; в бою — где выход (ближайшая открытая площадка или дрезина)
    if (B && B.state === 'sleep' && bz && Math.hypot(bz.x - H.x, bz.y - H.y) < 22) list.push({ x: bz.x, y: bz.y, h: 3.8, html: UI.icon('skull') + (XNAMES[B.type] || 'Босс') + ' · z z z<small>' + (BOSS_TELL[B.type] || 'красное на земле — уйди') + '</small>', cls: 'rx-boss' });
    if (B && B.state === 'fight'){
      let best = null, bd = 1e9;
      for (const p of W.pads){ const st = (R.pads || [])[p.i] || {}; if (!st.open) continue; const d = Math.hypot(p.pd.x - H.x, p.pd.y - H.y); if (d < bd){ bd = d; best = { x: p.pd.x, y: p.pd.y, t: 'выход · пикап' }; } }
      for (const sc of W.shortcuts){ const f = sc.sc.from, d = Math.hypot(f.x - H.x, f.y - H.y); if (d < bd){ bd = d; best = { x: f.x, y: f.y, t: 'выход · ' + (sc.sc.kind === 'handcar' ? 'дрезина' : 'лоток') }; } }
      if (best && bd > 4) list.push({ x: best.x, y: best.y, h: 2.2, html: UI.icon('truck') + best.t, cls: 'go rx-exit' });
    }
  }
  // для кадров и проверок: состояние оболочки рейда
  function debug(){ return W ? { map: W.mapId, gates: W.gates.map(g => +(g.openAt >= 0)), doors: W.doors.map(d => +(d.openAt >= 0)), pads: W.pads.map(p => p.grp.visible), hazards: hz ? hz.list.filter(q => q.id !== null).length : 0, slots: hz ? hz.list.filter(q => q.id !== null).map(q => ({ id: q.id, vis: q.g.visible, pos: q.g.position.toArray().map(v => +v.toFixed(1)), ry: +q.g.rotation.y.toFixed(2), sc: q.m.scale.toArray(), lane: q.m.geometry === hz.lane, type: q.mat.uniforms.uType.value, prog: +q.mat.uniforms.uProg.value.toFixed(2), inScene: !!q.g.parent })) : [], truck: W.truck.pose } : null; }
  return { start, event, frame, labels, end, buildWorld, buildTruck, truckSync, swingS, debug, radioSay, note, floatBy, xpPing, fireToggle };
})();
window.RaidX = RaidX;
