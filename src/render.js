'use strict';
// render.js — сцена three.js «До ворот»: камера, свет, модели (Models.make), рейд и ферма. Частицы и вспышки — fx.js.
// Координаты ядра: x вправо, y вглубь карты. В сцене X = x, Z = -y, Y — высота.
// Модель «смотрит» в +X (как у Assets.spawn), поворот rotation.y = угол ядра atan2(dy, dx).
const RCFG = {
  FOV: 34,             // вертикальный угол камеры, град
  PITCH: 53,           // наклон камеры от горизонта, град (ниже — фигуры выше на экране); 0.3.2: 50 → 53, камера выше
  SWING_S: 0.34,       // длительность удара битой на экране, с (от swingAt ядра); 4 варианта взмаха по очереди (assets.js SWINGS.bat)
  HEAVY_S: 0.46,       // сильный удар (каждый N-й) — двуручный, длиннее и тяжелее
  AXE_EXEC_S: 0.5,     // добивание топором сверху вниз
  PRE_S: 0.12,         // предзамах биты до готовности удара, с (удар в ядре мгновенный — заброс показываем заранее)
  PRE_REACH: 0.5,      // запас досягаемости для предзамаха, м
  STEP_RAD: 2.62,      // фаза шага героя на метр пути на бегу, рад: частота шагов от скорости ядра (0.3.2: 3,1 шага/с на 3,7 м/с — легче)
  WALK_CADENCE: 1.6,   // на шаге (малый наклон) шаги чаще на метр: короче шаг — тот же ритм ног
  ZSTEP_RAD: 2.8,      // то же у зомби (по фактической скорости, не по паспортной)
  ZRUN_FROM: 1.12,     // зомби бежит, если идёт быстрее своей скорости в столько раз (ускорение от крика), либо по hasteUntil
  ZRUN_RATE: 5,        // переход шаг ↔ бег у зомби, 1/с
  RECOIL_S: 0.3,       // отдача зомби от удара, с
  LUNGE_S: 0.3,        // выпад зомби при атаке, с
  GRIP_AXIS: [1, 0.35, 0], // ось оружия в кулаке при опущенной руке (оси героя: +X — вперёд, +Y — вверх)
  GRIP_PALM: 0.07,     // хват от запястья к середине ладони, м
  CHAR_SCALE: 1.2,     // герой и зомби крупнее метрики ядра: игрушечные пропорции, силуэт читается в 390 px (хитбоксы не меняются)
  CHAR_SCALE_RAID: 1.5, // 0.3.2: в рейде персонажи крупнее (обзор шире) — герой в кадре того же размера, что в 0.3.1 (≈ 60 px из 844); ферма — CHAR_SCALE
  VIEW_W: 10.5,        // сколько метров земли видно по ширине кадра в точке героя (рейд); 0.3.2: 9,3 → 10,5 («камеру повыше»), персонажи — CHAR_SCALE_RAID
  VIEW_W_CROWD: 1.4,   // отъезд при толпе рядом (до +1,4 м: от 7 бодрствующих зомби в 7 м, по 0,14 м на каждого)
  VIEW_W_BOSS: 1.8,    // отъезд в бою с боссом, м
  VIEW_W_RATE: 1.6,    // скорость отъезда и возврата, 1/с (экспонента — ease-out)
  VIEW_W_FARM: 11,     // то же на ферме: камера идёт за героем по двору 13 м
  VIEW_W_EXTRACT: 13,  // отъезд: камера отходит, видно машину, дорогу и оставленную орду
  EDGE_SLACK: 1.6,     // насколько камера может заглянуть за край карты, м
  HERO_SCREEN: 0.56,   // где по высоте кадра стоит герой (0 — верх, 1 — низ): со старта внизу виден пикап, вперёд — 14 м
  LEAD: 0.38,          // упреждение камеры по скорости героя, с (≈ 1,4 м на бегу)
  LEAD_RATE: 2.4,      // упреждение набирается и возвращается плавно, 1/с (не дёргается за пальцем)
  AHEAD: 0.6,          // постоянный сдвиг взгляда вглубь карты, м
  THREAT_KEEP_R: 5.5,  // §7: враг в замахе ближе этого и герой от него уходит — держать обоих в кадре, м
  THREAT_KEEP_K: 0.4,  // доля сдвига взгляда к врагу
  THREAT_KEEP_W: 1.2,  // насколько шире кадр в это время, м
  FOLLOW: 6.5,         // жёсткость следования камеры, 1/с
  YAW_RATE: 26,        // доворот корпуса героя за направлением, 1/с (0.3.2: было 16)
  BANK: 0.035,         // крен в повороте: рад на рад/с поворота (до ±0,16)
  ACC_LEAN: 0.022,     // наклон всем телом от разгона/торможения: рад на м/с² (до ±0,14)
  DUST_FROM: 0.62,     // пыль из-под ног — с этой доли скорости
  SHAKE: 0.25,         // амплитуда толчка камеры на сильном ударе, м
  SHAKE_MS: 120,       // длительность толчка, мс
  FADE_OPACITY: 0.25,  // прозрачность препятствия между камерой и героем
  DPR_MAX: 2,          // предел плотности пикселей
  POOL: { zombie_walker: 90, zombie_runner: 30, zombie_loader: 6, zombie_screamer: 8, zombie_bloater: 10, boss_foreman: 1, boss_driver: 1, xp: 90, res_wood: 16, res_metal: 16, res_cloth: 8, res_bolts: 8, res_elec: 8 },   // под Z_MAX ядра: пулы не растут по ходу игры
  CORPSE_S: 0.55,      // сколько лежит убитый зомби, с
  PICK_FLY_S: 0.16,    // подобранное летит к герою, с
  POP_S: 0.38,         // ресурс выскакивает из тайника, с
  XP_LIE: 0.42,        // жетон опыта лежит после выпадения, с (картинка; магнит ядра может начаться раньше — жетон ждёт)
  UNIQ_HOVER_S: 0.55,  // редкий дроп висит над мастерской, с
};

// Палитра «потёртые крашеные игрушки» (DESIGN.md · Арт)
const PAL = {
  jacket: 0xd9a12c, jacketDark: 0xa8781c, pants: 0x4b5868, skin: 0xe9b98c, glove: 0x8b5a2e, cap: 0xb8432f, boots: 0x3a3029,
  bat: 0xcf9a5c, pack: 0x7b5a3b, rack: 0x6d6f73,
  zSkin: 0x93a383, zSkinDark: 0x748566, zShirts: [0x5f6b7d, 0x6a7282, 0x56687a], zPants: 0x56584f, runner: 0x8f9c86, loader: 0x5f6b5a, loaderApron: 0x8a6d4c,
  truck: 0x2aa39a, truckDark: 0x1f7f78, hood: 0xf1e7d2, tire: 0x2b2b2d, chrome: 0xcfd3d6, glass: 0x2e3e48, headOff: 0xd9d2b0, headOn: 0xfff2b0, tail: 0xb3322c,
  wood: 0xd59b4d, woodDark: 0x9c6a30, woodLight: 0xe8c07c, metal: 0x9aa4ad, metalDark: 0x5f6870, copper: 0xc7773d,
  groundSaw: 0xc9ad80, groundSaw2: 0xb89a6c, groundDepot: 0x8b96a2, groundDepot2: 0x7b8693, rail: 0x3e434a, outside: 0x6f6a5c,
  enamel: 0x5f87a8, enamelLight: 0xe9e2cf, roof: 0x7d858c,
  grass: 0x9db56a, grass2: 0x8ea65e, soil: 0x7b5236, soilDark: 0x5e3d28, crop: 0x5fae4a, cropRipe: 0xe0b23c, fence: 0xc9b58f, house: 0xe6d7b8, houseRoof: 0xb0553c,
  xp: 0xbff05c, xpGold: 0xffc93c, xpCore: 0x52e6ff, xpGlow: 0x9fe8ff, ring: 0xfff4d6, threat: 0xe0533d, zone: 0x2aa39a,
};

const Models = (() => {
  const GC = {};
  const shared = g => { g.userData.shared = true; return g; };   // общая геометрия: не освобождать при смене сцены
  const box = (w, h, d) => GC['b' + w + ',' + h + ',' + d] || (GC['b' + w + ',' + h + ',' + d] = shared(new THREE.BoxGeometry(w, h, d)));
  const cyl = (rt, rb, h, n) => GC['c' + rt + ',' + rb + ',' + h + ',' + (n || 10)] || (GC['c' + rt + ',' + rb + ',' + h + ',' + (n || 10)] = shared(new THREE.CylinderGeometry(rt, rb, h, n || 10)));
  const sph = (r, n) => GC['s' + r + ',' + (n || 8)] || (GC['s' + r + ',' + (n || 8)] = shared(new THREE.SphereGeometry(r, n || 8, Math.max(4, (n || 8) - 2))));
  const tor = (r, t) => GC['t' + r + ',' + t] || (GC['t' + r + ',' + t] = shared(new THREE.TorusGeometry(r, t, 6, 14)));
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3(), C = new THREE.Color();

  // Склейка примитивов в одну геометрию с цветами вершин: один вызов отрисовки на зомби.
  // part: { g: геометрия, c: цвет, p: [x,y,z], r: [rx,ry,rz], s: [sx,sy,sz] }
  function merge(parts){
    const gs = []; let total = 0;
    for (const pt of parts){
      const g = pt.g.index ? pt.g.toNonIndexed() : pt.g.clone();
      E.set(...(pt.r || [0, 0, 0])); Q.setFromEuler(E); S.set(...(pt.s || [1, 1, 1])); P.set(...(pt.p || [0, 0, 0]));
      M4.compose(P, Q, S); g.applyMatrix4(M4); gs.push([g, pt.c]); total += g.attributes.position.count;
    }
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3); let o = 0;
    for (const [g, c] of gs){
      const n = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
      C.set(c); for (let i = 0; i < n; i++){ col[(o + i) * 3] = C.r; col[(o + i) * 3 + 1] = C.g; col[(o + i) * 3 + 2] = C.b; }
      o += n; g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeBoundingSphere(); return geo;
  }
  const MERGED = {};
  function mergedMesh(key, partsFn){
    const geo = MERGED[key] || (MERGED[key] = shared(merge(partsFn())));
    return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  }
  function mesh(g, c, p, r, extra){
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial(Object.assign({ color: c }, extra || {})));
    if (p) m.position.set(...p); if (r) m.rotation.set(...r); return m;
  }
  function pivot(p){ const g = new THREE.Group(); g.position.set(...p); return g; }

  // --- заглушки-примитивы: габарит как у будущей модели, смотрят в +X ---
  const STUBS = {
    hero(){
      const o = new THREE.Group(), body = new THREE.Group(); o.add(body);
      const legL = pivot([0, 0.82, -0.13]), legR = pivot([0, 0.82, 0.13]);
      for (const L of [legL, legR]){ L.add(mesh(box(0.2, 0.7, 0.2), PAL.pants, [0, -0.38, 0])); L.add(mesh(box(0.3, 0.14, 0.22), PAL.boots, [0.05, -0.76, 0])); body.add(L); }
      const torso = pivot([0, 0.8, 0]); body.add(torso);
      torso.add(mesh(box(0.38, 0.62, 0.58), PAL.jacket, [0, 0.33, 0]));
      torso.add(mesh(box(0.4, 0.12, 0.6), PAL.jacketDark, [0, 0.04, 0]));
      torso.add(mesh(sph(0.2, 10), PAL.skin, [0.02, 0.84, 0]));
      torso.add(mesh(box(0.34, 0.12, 0.36), PAL.cap, [0, 0.98, 0]));
      torso.add(mesh(box(0.2, 0.04, 0.3), PAL.cap, [0.2, 0.93, 0]));
      const pack = mesh(box(0.24, 0.5, 0.46), PAL.pack, [-0.31, 0.36, 0]); torso.add(pack);
      const rack = new THREE.Group(); rack.add(mesh(box(0.06, 0.62, 0.06), PAL.rack, [-0.46, 0.25, 0.22])); rack.add(mesh(box(0.06, 0.62, 0.06), PAL.rack, [-0.46, 0.25, -0.22]));
      rack.add(mesh(box(0.28, 0.18, 0.5), PAL.woodDark, [-0.36, -0.06, 0])); rack.visible = false; torso.add(rack);
      const armR = pivot([0, 0.58, 0.36]), armL = pivot([0, 0.58, -0.36]); armR.rotation.order = armL.rotation.order = 'YZX';
      for (const A of [armR, armL]){ A.add(mesh(box(0.16, 0.5, 0.16), PAL.jacket, [0, -0.24, 0])); A.add(mesh(box(0.24, 0.2, 0.24), PAL.glove, [0, -0.54, 0])); torso.add(A); }
      const bat = mesh(cyl(0.065, 0.04, 0.95, 8), PAL.bat, [0.42, -0.56, 0], [0, 0, -Math.PI / 2]); armR.add(bat);
      o.userData.parts = { body, legL, legR, torso, armR, armL, bat, rack, pack };
      return o;
    },
    zombie_walker(v){
      const k = (v || 0) % 3;
      return mergedMesh('zw' + k, () => [
        { g: box(0.2, 0.78, 0.2), c: PAL.zPants, p: [0, 0.39, -0.13] }, { g: box(0.2, 0.78, 0.2), c: PAL.zPants, p: [0.04, 0.39, 0.13], r: [0, 0, 0.12] },
        { g: box(0.36, 0.64, 0.56), c: PAL.zShirts[k], p: [0.03, 1.1, 0], r: [0.08, 0, -0.1] },
        { g: box(0.3, 0.32, 0.3), c: PAL.zSkin, p: [0.1, 1.58, 0.03], r: [0.2, 0.1, -0.15] },
        { g: box(0.08, 0.05, 0.22), c: 0x2d3326, p: [0.26, 1.62, 0.03] },
        { g: box(0.55, 0.14, 0.14), c: PAL.zSkinDark, p: [0.34, 1.26, 0.3], r: [0, 0.1, -0.12] }, { g: box(0.5, 0.14, 0.14), c: PAL.zSkinDark, p: [0.3, 1.2, -0.3], r: [0, -0.1, -0.25] },
      ]);
    },
    zombie_runner(){
      return mergedMesh('zr', () => [
        { g: box(0.17, 0.74, 0.17), c: PAL.zPants, p: [-0.12, 0.37, -0.12], r: [0, 0, 0.35] }, { g: box(0.17, 0.74, 0.17), c: PAL.zPants, p: [0.14, 0.37, 0.12], r: [0, 0, -0.35] },
        { g: box(0.3, 0.6, 0.44), c: 0x7a6a8a, p: [0.12, 1.02, 0], r: [0, 0, -0.42] },
        { g: box(0.26, 0.28, 0.26), c: PAL.runner, p: [0.38, 1.38, 0], r: [0, 0, -0.3] },
        { g: box(0.08, 0.05, 0.2), c: 0x2d3326, p: [0.52, 1.4, 0] },
        { g: box(0.14, 0.5, 0.12), c: PAL.runner, p: [-0.1, 1.05, 0.28], r: [0, 0, 0.9] }, { g: box(0.14, 0.5, 0.12), c: PAL.runner, p: [0.3, 0.95, -0.28], r: [0, 0, -0.9] },
      ]);
    },
    zombie_loader(){
      return mergedMesh('zl', () => [
        { g: box(0.36, 0.9, 0.36), c: PAL.zPants, p: [0, 0.45, -0.28] }, { g: box(0.36, 0.9, 0.36), c: PAL.zPants, p: [0, 0.45, 0.28] },
        { g: box(0.8, 1.05, 1.2), c: PAL.loader, p: [0, 1.4, 0] },
        { g: box(0.84, 0.8, 1.0), c: PAL.loaderApron, p: [0.05, 1.3, 0] },
        { g: box(0.38, 0.36, 0.38), c: PAL.zSkinDark, p: [0.14, 2.1, 0] },
        { g: box(0.1, 0.06, 0.26), c: 0x2d3326, p: [0.34, 2.14, 0] },
        { g: box(0.34, 1.0, 0.34), c: PAL.loader, p: [0.18, 1.15, 0.78], r: [0, 0, 0.25] }, { g: box(0.34, 1.0, 0.34), c: PAL.loader, p: [0.18, 1.15, -0.78], r: [0, 0, 0.25] },
        { g: box(0.42, 0.36, 0.42), c: PAL.zSkin, p: [0.32, 0.6, 0.82] }, { g: box(0.42, 0.36, 0.42), c: PAL.zSkin, p: [0.32, 0.6, -0.82] },
      ]);
    },
    truck(){
      const o = new THREE.Group(), body = new THREE.Group(); o.add(body);
      body.add(mesh(box(5.0, 0.35, 2.1), 0x3a3d40, [0, 0.6, 0]));
      body.add(mesh(box(1.7, 1.0, 2.0), PAL.truck, [0.45, 1.3, 0]));
      body.add(mesh(box(0.06, 0.5, 1.7), PAL.glass, [1.31, 1.48, 0]));
      body.add(mesh(box(1.72, 0.08, 2.04), PAL.hood, [0.45, 1.83, 0]));
      body.add(mesh(box(1.35, 0.6, 2.0), PAL.hood, [1.95, 1.05, 0]));
      body.add(mesh(box(0.14, 0.3, 2.14), PAL.chrome, [2.66, 0.8, 0]));
      body.add(mesh(box(2.3, 0.16, 2.1), PAL.truckDark, [-1.35, 0.86, 0]));
      body.add(mesh(box(2.3, 0.5, 0.1), PAL.truck, [-1.35, 1.15, 1.02])); body.add(mesh(box(2.3, 0.5, 0.1), PAL.truck, [-1.35, 1.15, -1.02]));
      body.add(mesh(box(0.1, 0.5, 2.1), PAL.truck, [-2.48, 1.15, 0]));
      const heads = [], tails = [];
      for (const z of [0.68, -0.68]){
        const h = mesh(box(0.08, 0.22, 0.34), PAL.headOff, [2.64, 1.12, z]); body.add(h); heads.push(h);
        const t = mesh(box(0.06, 0.2, 0.2), PAL.tail, [-2.53, 1.15, z * 1.25]); body.add(t); tails.push(t);
      }
      const cargo = new THREE.Group(); cargo.position.set(-1.35, 0.95, 0); body.add(cargo);
      const wheels = [];
      for (const [x, z] of [[1.65, 1.02], [1.65, -1.02], [-1.6, 1.02], [-1.6, -1.02]]){ const w = mesh(cyl(0.44, 0.44, 0.3, 14), PAL.tire, [x, 0.44, z], [Math.PI / 2, 0, 0]); o.add(w); wheels.push(w); }
      const beams = new THREE.Group(); beams.visible = false; body.add(beams);
      for (const z of [0.68, -0.68]){
        const b = new THREE.Mesh(new THREE.ConeGeometry(1.6, 9, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
        b.rotation.z = Math.PI / 2; b.position.set(2.7 + 4.5, 0.75, z); beams.add(b);
      }
      // световая балка на крыше кабины: при погрузке загорается (лучи — только у фар, вперёд вдоль машины)
      const bar = mesh(box(0.25, 0.14, 1.5), 0x3a3d40, [0.2, 1.93, 0]); body.add(bar);
      const barLamps = []; for (const z of [-0.5, 0, 0.5]){ const l = mesh(box(0.06, 0.12, 0.3), PAL.headOff, [0.06, 1.93, z]); body.add(l); barLamps.push(l); }
      o.userData.parts = { body, heads, tails, wheels, beams, cargo, barLamps };
      return o;
    },
    stash_crate(){ return crate(PAL.wood, PAL.woodDark); },
    metal_crate(){ return crate(PAL.metal, PAL.metalDark); },
    sawmill_machine(){
      const o = new THREE.Group();
      o.add(mesh(box(3.0, 0.9, 1.6), PAL.woodDark, [0, 0.45, 0]));
      o.add(mesh(box(3.1, 0.12, 1.7), PAL.wood, [0, 0.95, 0]));
      const saw = mesh(cyl(0.75, 0.75, 0.06, 24), PAL.chrome, [0.2, 1.05, 0], [Math.PI / 2, 0, 0]); o.add(saw);
      o.add(mesh(box(0.8, 0.7, 0.7), 0x6e7d4f, [-1.0, 1.3, 0.3]));
      o.add(mesh(box(0.3, 0.3, 1.7), PAL.metalDark, [0.2, 0.3, 0]));
      const lid = pivot([0.2, 1.05, 0]); lid.add(mesh(box(1.8, 0.1, 0.9), PAL.jacketDark, [0, 0.8, 0])); o.add(lid);
      o.userData.parts = { saw, lid }; return o;
    },
    lumber_stack(){ return mergedMesh('lumber', () => { const p = []; for (let i = 0; i < 6; i++) p.push({ g: box(1, 0.16, 1), c: i % 2 ? PAL.wood : PAL.woodLight, p: [0, 0.08 + i * 0.17, 0], s: [1, 1, 0.96 + (i % 2) * 0.04] }); return p; }); },
    tram(){
      const o = new THREE.Group();
      o.add(mesh(box(1, 0.5, 1), 0x3b3f44, [0, 0.25, 0], null));
      o.add(mesh(box(1, 1.3, 1), PAL.enamel, [0, 1.15, 0])); o.add(mesh(box(1.01, 0.5, 1.01), PAL.glass, [0, 2.0, 0])); o.add(mesh(box(1.02, 0.18, 1.02), PAL.enamelLight, [0, 2.32, 0]));
      o.add(mesh(box(0.9, 0.18, 0.96), PAL.roof, [0, 2.5, 0]));
      return o;
    },
    garden_bed(){
      const o = new THREE.Group();
      o.add(mesh(box(3, 0.2, 1.3), PAL.soil, [0, 0.12, 0]));
      for (const z of [0.68, -0.68]) o.add(mesh(box(3.2, 0.3, 0.12), PAL.wood, [0, 0.15, z]));
      for (const x of [1.56, -1.56]) o.add(mesh(box(0.12, 0.3, 1.48), PAL.woodDark, [x, 0.15, 0]));
      return o;
    },
    workbench(){
      const o = new THREE.Group();
      o.add(mesh(box(2.2, 0.12, 0.9), PAL.wood, [0, 0.95, 0]));
      for (const [x, z] of [[1, 0.38], [1, -0.38], [-1, 0.38], [-1, -0.38]]) o.add(mesh(box(0.1, 0.92, 0.1), PAL.woodDark, [x, 0.46, z]));
      o.add(mesh(box(0.1, 1.5, 2.3), PAL.woodDark, [-0.5, 1.75, 0]));
      return o;
    },
    item_disc(){
      return mergedMesh('disc', () => { const p = [{ g: cyl(0.34, 0.34, 0.05, 24), c: PAL.chrome, p: [0, 0.03, 0] }, { g: cyl(0.1, 0.1, 0.07, 10), c: PAL.copper, p: [0, 0.03, 0] }];
        for (let i = 0; i < 14; i++){ const a = i / 14 * Math.PI * 2; p.push({ g: box(0.1, 0.05, 0.07), c: PAL.metal, p: [Math.cos(a) * 0.38, 0.03, Math.sin(a) * 0.38], r: [0, -a + 0.5, 0] }); } return p; });
    },
    item_coil(){ return mergedMesh('coil', () => [{ g: cyl(0.12, 0.12, 0.32, 12), c: PAL.copper, p: [0, 0.2, 0] }, { g: cyl(0.22, 0.22, 0.05, 16), c: PAL.enamel, p: [0, 0.04, 0] }, { g: cyl(0.22, 0.22, 0.05, 16), c: PAL.enamel, p: [0, 0.38, 0] }]); },
    item_nailgun(){ return mergedMesh('nailgun', () => [{ g: box(0.42, 0.16, 0.14), c: 0xe08a2a, p: [0, 0.22, 0] }, { g: box(0.12, 0.24, 0.12), c: 0x3a3a3a, p: [-0.1, 0.08, 0], r: [0, 0, 0.3] }, { g: box(0.08, 0.08, 0.08), c: PAL.chrome, p: [0.24, 0.22, 0] }]); },
    item_spring(){ return mergedMesh('spring', () => [0, 1, 2, 3].map(i => ({ g: tor(0.1, 0.022), c: PAL.chrome, p: [0, 0.05 + i * 0.07, 0], r: [Math.PI / 2, 0, 0.15] }))); },
    item_washer(){ return mergedMesh('washer', () => [{ g: tor(0.14, 0.055), c: 0x8d6bb0, p: [0, 0.06, 0], r: [Math.PI / 2, 0, 0] }]); },
    item_lamp(){ return mergedMesh('lamp', () => [{ g: cyl(0.07, 0.07, 0.3, 10), c: 0x3d6a4a, p: [0, 0.07, 0], r: [0, 0, Math.PI / 2] }, { g: cyl(0.13, 0.08, 0.14, 12), c: 0x3d6a4a, p: [0.2, 0.09, 0], r: [0, 0, Math.PI / 2] }, { g: cyl(0.11, 0.11, 0.02, 12), c: 0xfff1a8, p: [0.28, 0.09, 0], r: [0, 0, Math.PI / 2] }]); },
    item_alarm(){ return mergedMesh('alarm', () => [{ g: cyl(0.15, 0.15, 0.09, 16), c: 0xc43c32, p: [0, 0.2, 0], r: [Math.PI / 2, 0, 0] }, { g: cyl(0.12, 0.12, 0.095, 16), c: 0xf4ecd8, p: [0.005, 0.2, 0], r: [Math.PI / 2, 0, 0] }, { g: sph(0.06), c: 0xd8b84a, p: [-0.09, 0.36, 0] }, { g: sph(0.06), c: 0xd8b84a, p: [0.09, 0.36, 0] }]); },
    res_wood(){ return mergedMesh('rwood', () => [0, 1, 2].map(i => ({ g: box(0.9, 0.09, 0.2), c: i === 1 ? PAL.woodLight : PAL.wood, p: [0, 0.05 + i * 0.095, (i - 1) * 0.05], r: [0, (i - 1) * 0.12, 0] }))); },
    res_metal(){ return mergedMesh('rmetal', () => [{ g: box(0.3, 0.22, 0.26), c: PAL.metal, p: [-0.12, 0.11, 0.06], r: [0, 0.4, 0] }, { g: box(0.26, 0.2, 0.3), c: PAL.metalDark, p: [0.16, 0.1, -0.04], r: [0, -0.3, 0] }, { g: cyl(0.08, 0.08, 0.4, 8), c: PAL.chrome, p: [0, 0.3, 0], r: [0, 0, Math.PI / 2] }]); },
    // опыт (0.3.2): золотой жетон-шестерёнка с бирюзовым ядром, стоит ребром к камере и крутится; светится (emissive) —
    // не сливается с зелёными останками, травой и пятнами слизи; ореол-спрайт добавляет render.js (xpHalo)
    xp(){
      const o = mergedMesh('xp2', () => { const p = [{ g: cyl(0.17, 0.17, 0.06, 18), c: PAL.xpGold, p: [0, 0, 0], r: [Math.PI / 2, 0, 0] },
        { g: cyl(0.085, 0.085, 0.085, 12), c: PAL.xpCore, p: [0, 0, 0], r: [Math.PI / 2, 0, 0] }];
        for (let i = 0; i < 8; i++){ const a = i / 8 * Math.PI * 2; p.push({ g: box(0.09, 0.08, 0.055), c: PAL.xpGold, p: [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0], r: [0, 0, a] }); }
        return p; });
      o.material.emissive.setHex(0x7a5200); o.position.y = 0.42; o.rotation.order = 'XYZ'; o.rotation.x = -0.9;   /* лицом к камере (наклон 53°), покачивается */ const g = new THREE.Group(); g.add(o); g.userData.coin = o; return g;
    },
    // --- v0.3: новые враги и боссы (заглушки до GLB; силуэт различим с 40 px) ---
    // крикун: тощий, вытянутый, голова запрокинута, пасть раскрыта, руки в стороны
    zombie_screamer(){
      return mergedMesh('zs', () => [
        { g: box(0.13, 0.92, 0.13), c: PAL.zPants, p: [0, 0.46, -0.1] }, { g: box(0.13, 0.92, 0.13), c: PAL.zPants, p: [0.03, 0.46, 0.1], r: [0, 0, 0.08] },
        { g: box(0.24, 0.72, 0.36), c: 0x8a7f6c, p: [-0.02, 1.27, 0], r: [0, 0, 0.12] },
        { g: box(0.1, 0.6, 0.1), c: PAL.zSkin, p: [0, 1.66, 0], r: [0, 0, 0.25] },
        { g: box(0.26, 0.36, 0.24), c: PAL.zSkin, p: [0.02, 1.98, 0], r: [0, 0, 0.45] },
        { g: box(0.16, 0.2, 0.18), c: 0x5a1a1a, p: [0.15, 1.95, 0], r: [0, 0, 0.45] },      // раскрытая пасть
        { g: box(0.06, 0.05, 0.2), c: 0xf2efe0, p: [0.2, 2.05, 0], r: [0, 0, 0.45] },
        { g: box(0.62, 0.09, 0.09), c: PAL.zSkinDark, p: [-0.02, 1.55, 0.42], r: [0.9, 0, 0.2] }, { g: box(0.62, 0.09, 0.09), c: PAL.zSkinDark, p: [-0.02, 1.55, -0.42], r: [-0.9, 0, 0.2] },
      ]);
    },
    // пухляк: шар на коротких ногах, маленькая голова, нарывы
    zombie_bloater(){
      return mergedMesh('zb', () => [
        { g: box(0.24, 0.5, 0.24), c: PAL.zPants, p: [0, 0.25, -0.26] }, { g: box(0.24, 0.5, 0.24), c: PAL.zPants, p: [0, 0.25, 0.26] },
        { g: sph(0.78, 14), c: 0xa4b56a, p: [0, 1.15, 0], s: [1, 0.92, 1.08] },
        { g: sph(0.62, 12), c: 0x8a6d4c, p: [0.12, 0.98, 0], s: [1, 0.7, 1.15] },            // тесная рубаха поперёк брюха
        { g: sph(0.2, 8), c: 0xd6e06a, p: [0.5, 1.45, 0.38] }, { g: sph(0.16, 8), c: 0xd6e06a, p: [0.6, 1.1, -0.42] }, { g: sph(0.14, 8), c: 0xd6e06a, p: [-0.2, 1.7, -0.3] },
        { g: box(0.26, 0.26, 0.26), c: PAL.zSkin, p: [0.15, 1.98, 0] },
        { g: box(0.42, 0.14, 0.14), c: PAL.zSkinDark, p: [0.45, 1.25, 0.72], r: [0, 0.3, -0.3] }, { g: box(0.42, 0.14, 0.14), c: PAL.zSkinDark, p: [0.45, 1.25, -0.72], r: [0, -0.3, -0.3] },
      ]);
    },
    // Бригадир: громадный, оранжевый жилет, жёлтая каска, кулаки-кувалды
    boss_foreman(){
      return mergedMesh('bf', () => [
        { g: box(0.42, 1.0, 0.42), c: 0x40485a, p: [0, 0.5, -0.34] }, { g: box(0.42, 1.0, 0.42), c: 0x40485a, p: [0.05, 0.5, 0.34] },
        { g: box(0.36, 0.18, 0.5), c: 0x3a3029, p: [0.08, 0.09, -0.34] }, { g: box(0.36, 0.18, 0.5), c: 0x3a3029, p: [0.13, 0.09, 0.34] },
        { g: box(0.9, 1.25, 1.45), c: 0x7a8466, p: [0, 1.62, 0], r: [0, 0, -0.08] },
        { g: box(0.94, 1.0, 1.5), c: 0xf07a1e, p: [0.02, 1.55, 0], r: [0, 0, -0.08] },        // жилет
        { g: box(0.96, 0.1, 1.52), c: 0xe8f070, p: [0.02, 1.4, 0], r: [0, 0, -0.08] }, { g: box(0.96, 0.1, 1.52), c: 0xe8f070, p: [0.02, 1.75, 0], r: [0, 0, -0.08] },
        { g: box(0.48, 0.46, 0.48), c: PAL.zSkinDark, p: [0.2, 2.5, 0] },
        { g: cyl(0.34, 0.38, 0.22, 12), c: 0xf2c21c, p: [0.2, 2.8, 0] }, { g: box(0.3, 0.04, 0.62), c: 0xf2c21c, p: [0.42, 2.7, 0] },   // каска
        { g: box(0.42, 1.2, 0.42), c: 0x7a8466, p: [0.18, 1.45, 0.98], r: [0, 0, 0.2] }, { g: box(0.42, 1.2, 0.42), c: 0x7a8466, p: [0.18, 1.45, -0.98], r: [0, 0, 0.2] },
        { g: box(0.58, 0.5, 0.58), c: PAL.zSkin, p: [0.36, 0.78, 1.04] }, { g: box(0.58, 0.5, 0.58), c: PAL.zSkin, p: [0.36, 0.78, -1.04] },
      ]);
    },
    // Вожатый: длинный тёмно-синий китель, фуражка с кокардой, рука-компостер
    boss_driver(){
      return mergedMesh('bd', () => [
        { g: box(0.36, 1.05, 0.36), c: 0x262b3a, p: [0, 0.52, -0.3] }, { g: box(0.36, 1.05, 0.36), c: 0x262b3a, p: [0.04, 0.52, 0.3] },
        { g: box(0.82, 1.6, 1.25), c: 0x2e4a7a, p: [0, 1.6, 0], r: [0, 0, -0.06] },           // китель до колен
        { g: box(0.1, 1.2, 0.08), c: 0xe0c060, p: [0.42, 1.65, 0.12] }, { g: box(0.1, 1.2, 0.08), c: 0xe0c060, p: [0.42, 1.65, -0.12] },   // пуговицы
        { g: box(0.44, 0.44, 0.44), c: PAL.zSkinDark, p: [0.16, 2.62, 0] },
        { g: cyl(0.32, 0.26, 0.2, 12), c: 0x1e2c4a, p: [0.16, 2.95, 0] }, { g: box(0.24, 0.05, 0.4), c: 0x141414, p: [0.36, 2.86, 0] },   // фуражка с козырьком
        { g: box(0.08, 0.1, 0.1), c: 0xf0c040, p: [0.42, 2.97, 0] },
        { g: box(0.36, 1.15, 0.36), c: 0x2e4a7a, p: [0.2, 1.55, 0.82], r: [0, 0, 0.3] }, { g: box(0.36, 1.15, 0.36), c: 0x2e4a7a, p: [0.24, 1.6, -0.82], r: [0, 0, 0.45] },
        { g: box(0.7, 0.5, 0.42), c: 0x9aa4ad, p: [0.56, 0.98, 0.9] }, { g: box(0.2, 0.16, 0.44), c: 0xd04030, p: [0.92, 1.04, 0.9] },   // компостер
        { g: box(0.44, 0.4, 0.44), c: PAL.zSkin, p: [0.62, 1.0, -0.92] },
      ]);
    },
    // --- v0.3: оружие и предметы ---
    item_axe(){ return mergedMesh('axe', () => [{ g: cyl(0.04, 0.05, 1.05, 8), c: 0xc8924e, p: [0, 0.03, 0], r: [0, 0, Math.PI / 2] }, { g: box(0.14, 0.34, 0.1), c: 0xd8322a, p: [0.42, 0.12, 0] }, { g: box(0.06, 0.4, 0.04), c: 0xe8eef2, p: [0.42, 0.28, 0] }, { g: box(0.1, 0.12, 0.08), c: 0x3a3a3a, p: [0.42, -0.05, 0] }]); },
    item_nailer(){ return mergedMesh('nailer', () => [{ g: box(0.5, 0.2, 0.16), c: 0x2c8fd0, p: [0, 0.24, 0] }, { g: box(0.12, 0.28, 0.12), c: 0x2b2b2b, p: [-0.12, 0.08, 0], r: [0, 0, 0.3] }, { g: box(0.14, 0.08, 0.3), c: 0xb0b8c0, p: [0.05, 0.12, 0] }, { g: cyl(0.04, 0.04, 0.16, 8), c: PAL.chrome, p: [0.32, 0.24, 0], r: [0, 0, Math.PI / 2] }]); },
    item_pneumo(){ return mergedMesh('pneumo', () => [{ g: cyl(0.13, 0.13, 0.46, 12), c: 0x4a8a5a, p: [0, 0.16, 0], r: [0, 0, Math.PI / 2] }, { g: box(0.22, 0.22, 0.22), c: PAL.metalDark, p: [0.3, 0.14, 0] }, { g: tor(0.12, 0.025), c: 0x2b2b2b, p: [-0.12, 0.32, 0], r: [0, 0, 0] }]); },
    item_axehead(){ return mergedMesh('axehead', () => [{ g: box(0.2, 0.46, 0.12), c: 0xd8322a, p: [0, 0.23, 0] }, { g: box(0.08, 0.5, 0.06), c: 0xe8eef2, p: [0.14, 0.25, 0] }, { g: box(0.14, 0.14, 0.14), c: 0x3a3a3a, p: [-0.12, 0.23, 0] }]); },
    item_key(){ return mergedMesh('key', () => [{ g: tor(0.12, 0.04), c: 0xe0b23c, p: [-0.2, 0.1, 0], r: [Math.PI / 2, 0, 0] }, { g: box(0.42, 0.06, 0.06), c: 0xe0b23c, p: [0.1, 0.1, 0] }, { g: box(0.06, 0.12, 0.06), c: 0xe0b23c, p: [0.26, 0.04, 0] }, { g: box(0.06, 0.09, 0.06), c: 0xe0b23c, p: [0.16, 0.05, 0] }, { g: box(0.16, 0.02, 0.24), c: 0xd04030, p: [-0.2, 0.1, 0.2] }]); },
    item_freqlog(){ return mergedMesh('freqlog', () => [{ g: box(0.36, 0.08, 0.48), c: 0x5a6a3a, p: [0, 0.05, 0] }, { g: box(0.32, 0.09, 0.44), c: 0xf4ecd8, p: [0.02, 0.05, 0] }, { g: box(0.04, 0.1, 0.48), c: 0x3a3029, p: [-0.17, 0.06, 0] }]); },
    item_firebomb(){ return mergedMesh('firebomb', () => [{ g: cyl(0.1, 0.12, 0.3, 10), c: 0x6a9a4a, p: [0, 0.15, 0] }, { g: cyl(0.04, 0.05, 0.12, 8), c: 0x6a9a4a, p: [0, 0.36, 0] }, { g: box(0.08, 0.16, 0.06), c: 0xf4ecd8, p: [0, 0.48, 0] }]); },
    item_stim(){ return mergedMesh('stim', () => [{ g: cyl(0.05, 0.05, 0.34, 8), c: 0xe8eef2, p: [0, 0.06, 0], r: [0, 0, Math.PI / 2] }, { g: cyl(0.04, 0.04, 0.2, 8), c: 0x7fe05a, p: [0.02, 0.06, 0], r: [0, 0, Math.PI / 2] }, { g: cyl(0.01, 0.01, 0.12, 6), c: PAL.chrome, p: [0.23, 0.06, 0], r: [0, 0, Math.PI / 2] }]); },
    res_cloth(){ return mergedMesh('rcloth', () => [{ g: box(0.62, 0.12, 0.4), c: 0x5f87a8, p: [0, 0.06, 0] }, { g: box(0.6, 0.12, 0.38), c: 0xc8b48a, p: [0.02, 0.18, 0], r: [0, 0.15, 0] }, { g: box(0.58, 0.1, 0.36), c: 0xb8432f, p: [-0.02, 0.29, 0], r: [0, -0.1, 0] }]); },
    res_bolts(){ return mergedMesh('rbolts', () => { const p = [{ g: box(0.48, 0.2, 0.34), c: 0x6d6f73, p: [0, 0.1, 0] }]; for (let i = 0; i < 6; i++) p.push({ g: cyl(0.035, 0.035, 0.14, 6), c: PAL.chrome, p: [-0.16 + (i % 3) * 0.16, 0.25, i < 3 ? -0.07 : 0.07], r: [0.4 * (i % 2 ? 1 : -1), 0, 0.3] }); return p; }); },
    res_elec(){ return mergedMesh('relec', () => [{ g: tor(0.17, 0.06), c: 0xd06a2a, p: [0, 0.07, 0], r: [Math.PI / 2, 0, 0] }, { g: tor(0.12, 0.05), c: 0x2a2a2a, p: [0, 0.16, 0], r: [Math.PI / 2, 0, 0] }, { g: sph(0.09, 8), c: 0xfff1a8, p: [0.22, 0.24, 0.1] }]); },
    radio(){ return mergedMesh('radio', () => [{ g: box(0.34, 0.24, 0.16), c: 0x5a6a3a, p: [0, 0.12, 0] }, { g: box(0.14, 0.14, 0.02), c: 0x2b2b2b, p: [0.05, 0.14, 0.085] }, { g: cyl(0.012, 0.012, 0.5, 5), c: 0x2b2b2b, p: [-0.12, 0.48, 0] }, { g: sph(0.03, 6), c: 0xd04030, p: [-0.12, 0.74, 0] }]); },
    cabinet(){
      const o = new THREE.Group(), c = 0x7f8a8f, dk = 0x4e565b;
      o.add(mesh(box(0.7, 1.9, 1.2), dk, [-0.05, 0.95, 0]));
      for (const y of [0.5, 1.0, 1.5]) o.add(mesh(box(0.6, 0.05, 1.1), 0x9aa4ad, [0, y, 0]));
      const loot = new THREE.Group(); loot.add(mesh(box(0.4, 0.3, 0.4), 0xc8b48a, [0, 0.67, -0.25]), mesh(box(0.36, 0.22, 0.3), PAL.copper, [0, 1.13, 0.3]), mesh(box(0.3, 0.3, 0.5), 0x5f87a8, [0, 1.67, 0])); o.add(loot);
      const doorL = pivot([0.31, 0, 0.6]), doorR = pivot([0.31, 0, -0.6]);
      doorL.add(mesh(box(0.06, 1.88, 0.6), c, [0, 0.95, -0.3])); doorR.add(mesh(box(0.06, 1.88, 0.6), c, [0, 0.95, 0.3]));
      doorL.add(mesh(box(0.05, 0.2, 0.04), 0x2b2b2b, [0.04, 1.0, -0.54])); doorR.add(mesh(box(0.05, 0.2, 0.04), 0x2b2b2b, [0.04, 1.0, 0.54]));
      o.add(doorL, doorR); o.userData.parts = { doorL, doorR, loot }; return o;
    },
    firepost(){   // пожарный щит: красная доска, топор и рация за решёткой (решётка — у двери, raidx)
      const o = new THREE.Group();
      o.add(mesh(box(0.2, 1.8, 1.6), 0xc23a2a, [-0.1, 0.9, 0]));
      o.add(mesh(box(0.06, 1.5, 1.4), 0xf4ecd8, [0.02, 0.95, 0]));
      const loot = new THREE.Group(); o.add(loot);
      const ax = make('item_axe'); ax.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 0.25); ax.position.set(0.1, 1.05, 0.25); ax.scale.setScalar(1.25); loot.add(ax);
      const rd = make('radio'); rd.position.set(0.12, 0.55, -0.4); rd.rotation.y = -Math.PI / 2; rd.scale.setScalar(1.3); loot.add(rd);
      o.userData.parts = { loot }; return o;
    },
    keybox(){
      const o = new THREE.Group();
      o.add(mesh(box(0.16, 0.9, 0.8), 0x8a6d4c, [0, 1.35, 0]));
      const loot = new THREE.Group(); o.add(loot);
      for (let i = 0; i < 4; i++){ const k = make('item_key'); k.rotation.set(0, 0, -Math.PI / 2); k.position.set(0.1, 1.55, -0.27 + i * 0.18); k.scale.setScalar(i === 1 ? 1.1 : 0.7); loot.add(k); }
      o.add(mesh(box(0.1, 1.0, 0.1), 0x5a4532, [-0.05, 0.45, 0]));
      o.userData.parts = { loot }; return o;
    },
    handcar(){
      const o = new THREE.Group();
      o.add(mesh(box(2.0, 0.18, 1.5), 0x6a5038, [0, 0.55, 0]));
      for (const [x, z] of [[0.65, 0.72], [0.65, -0.72], [-0.65, 0.72], [-0.65, -0.72]]) o.add(mesh(cyl(0.3, 0.3, 0.1, 12), 0x3a3d40, [x, 0.3, z], [Math.PI / 2, 0, 0]));
      o.add(mesh(box(0.18, 0.9, 0.18), 0x3a3d40, [0, 1.05, 0]));
      const lever = pivot([0, 1.5, 0]); lever.add(mesh(box(1.4, 0.08, 0.08), 0xc23a2a, [0, 0, 0])); lever.add(mesh(box(0.08, 0.08, 1.0), 0xc23a2a, [0.7, 0, 0])); lever.add(mesh(box(0.08, 0.08, 1.0), 0xc23a2a, [-0.7, 0, 0])); o.add(lever);
      o.userData.parts = { lever }; return o;
    },
    _unknown(){ return mesh(box(0.5, 0.5, 0.5), 0xd04cc0, [0, 0.25, 0]); },
  };
  function crate(c1, c2){
    const o = new THREE.Group();
    o.add(mesh(box(1.2, 0.62, 0.86), c1, [0, 0.31, 0]));
    for (const x of [0.45, -0.45]) o.add(mesh(box(0.1, 0.64, 0.88), c2, [x, 0.31, 0]));
    const lid = pivot([-0.6, 0.64, 0]); lid.add(mesh(box(1.24, 0.1, 0.9), c2, [0.62, 0.04, 0])); o.add(lid);
    o.userData.parts = { lid }; return o;
  }

  // Модель по id: GLB из Assets (если есть), иначе заглушка того же габарита. v — вариант заглушки (одежда зомби).
  // Оттенки одежды зомби для GLB — множитель цвета по варианту (орда не клоны)
  // холодные серо-синие и темнее: горчичная куртка героя — единственное тёплое пятно в толпе
  const ZTINT = [[0.66, 0.74, 0.9], [0.58, 0.66, 0.84], [0.72, 0.76, 0.86]];
  function make(id, v){
    let o = null;
    try { if (window.Assets && Assets.has && Assets.has(id)){ o = Assets.spawn(id); o.userData.glb = true; o.traverse(m => { if (m.geometry) m.geometry.userData.shared = true; }); } } catch (e) { o = null; }
    if (!o){ o = (STUBS[id] || STUBS._unknown)(v); o.userData.stub = true; }
    o.userData.id = id;
    const mats = [];
    o.traverse(m => {
      if (!m.isMesh) return;
      if (o.userData.glb && m.material && !m.material.userData._own){
        m.material = m.material.clone(); m.material.userData._own = true;
        // матовая крашеная игрушка: без бликов «под лаком»
        if ('roughness' in m.material){ m.material.roughness = 1; m.material.metalness = 0; m.material.envMapIntensity = 0; }
        if (/^zombie_/.test(id) && m.material.color){
          // облик (zombieLook) красит из базы: исходный цвет и карта запоминаются; до облика — прежний оттенок по варианту
          m.material.userData.baseColor = m.material.color.clone(); m.material.userData.srcMap = m.material.map || null; (o.userData.zmesh || (o.userData.zmesh = [])).push(m);
          if (m.material.map && !LOOKSRC[id]) LOOKSRC[id] = m.material.map;
          const t = ZTINT[(v || 0) % 3]; m.material.color.setRGB(m.material.color.r * t[0], m.material.color.g * t[1], m.material.color.b * t[2]);
        }
      }
      if (m.material && m.material.emissive) mats.push(m.material);
    });
    o.userData.mats = mats;
    if (o.userData.glb){
      // своя группа «тело» между корнем и узлом Assets: качания и тряску пишем в неё — разворот узла (yaw, у пикапа
      // хранится как (−π, 0, −π)) не трогаем, иначе модель переворачивается
      const pv = o.children[0], body = new THREE.Group(); o.remove(pv); body.add(pv); o.add(body);
      o.userData.body = body; o.userData.pivot = pv;
      if (id === 'hero') attachBat(o);
      if (id === 'item_disc') o = layFlat(o);
      if (id === 'truck') decorateTruck(o);
    }
    return o;
  }
  // --- облики зомби (0.3.1): у каждого вида 4 облика, выбор от id (lookOf). Облик = перекраска одежды (холст, один раз на вид и
  //     облик, кэш; кожа — оливковая, тон 42–85°, насыщенность ≥ 0,28 — не трогается), пропорции через кости (assets.js look),
  //     простой аксессуар на кости (одна общая геометрия на вид и общий материал на все). Узнаваемость вида (art/BRIEF.md)
  //     сохраняется: жилет крикуна остаётся оранжевым, брюхо пухляка — жёлтым (кожа), комбинезон — в фиолетовой гамме.
  // Правило перекраски: h/s/v — диапазоны пикселя (тон, град; насыщенность и яркость 0..1), H — новый тон, dH — сдвиг тона,
  // S0 + S·s — новая насыщенность, V — множитель яркости. Пиксель берёт первое подошедшее правило.
  const DENIM = { s: [0, 0.32], v: [0.15, 0.8] }, BROWN = { h: [8, 42], s: [0.3, 1], v: [0, 0.58] }, TAN = { h: [18, 48], s: [0.12, 1], v: [0.58, 1] };
  const RED = { h: [340, 22], s: [0.4, 1], v: [0.2, 1] }, ORANGE = { h: [12, 36], s: [0.55, 1], v: [0.5, 1] }, GRAY = { s: [0, 0.25], v: [0, 1] }, PURPLE = { h: [265, 350], s: [0.15, 1] };
  const R_ = (sel, tr) => Object.assign({}, sel, tr);
  const ZLOOKS = {
    walker: [{},
      { rules: [R_(DENIM, { H: 222, S0: 0.42, S: 0.3, V: 0.78 }), R_(BROWN, { S: 0.5, V: 0.62 }), R_(TAN, { H: 212, S0: 0.1, S: 0.2, V: 0.86 })], body: { head: 1.0, sh: 0.06, hunch: 0.12, h: 1.04 }, acc: 'cap', accC: 0x7a3a2e },
      { rules: [R_(DENIM, { S0: 0.02, S: 0.15, V: 0.98 }), R_(BROWN, { H: 26, S: 0.8, V: 0.85 }), R_(TAN, { H: 195, S0: 0.12, S: 0.2, V: 0.76 })], body: { head: 1.1, belly: 0.28, h: 0.95, hunch: -0.04 }, acc: 'bandage', accC: 0xe8e2d0 },
      { rules: [R_(DENIM, { H: 172, S0: 0.26, S: 0.3, V: 0.72 }), R_(BROWN, { S: 0.4, V: 0.45 }), R_(TAN, { S: 0.6, V: 0.9 })], body: { head: 0.92, sh: 0.13, hunch: 0.3, arm: 1.08 }, acc: 'pack', accC: 0x5f5a3a }],
    runner: [{},
      { rules: [R_(RED, { H: 214, S: 0.8, V: 0.8 })], body: { head: 0.92, h: 1.06, hunch: 0.1 }, acc: 'cap', accC: 0x2f4a6e },
      { rules: [R_(RED, { S: 0.15, V: 0.6 }), R_(TAN, { H: 38, S: 1.2, V: 0.75 })], body: { head: 1.08, sh: -0.08 }, acc: 'bandage', accC: 0xe8e2d0 },
      { rules: [R_(RED, { H: 24, S: 0.9, V: 0.72 }), R_(TAN, { H: 210, S0: 0.08, S: 0.2, V: 0.8 })], body: { hunch: 0.25, arm: 1.1, h: 1.03 }, acc: 'band', accC: 0xc03a2a }],
    loader: [{},
      { rules: [R_(ORANGE, { H: 6, S: 0.9, V: 0.85 }), R_(GRAY, { H: 215, S0: 0.22, S: 0.3, V: 0.95 })], body: { head: 0.9, sh: 0.1 } },
      { rules: [R_(ORANGE, { H: 200, S: 0.7, V: 0.8 }), R_(GRAY, { V: 0.8 })], body: { belly: 0.22, h: 0.96 }, acc: 'apron', accC: 0x6e4a2e },
      { rules: [R_(GRAY, { H: 30, S0: 0.3, S: 0.3, V: 0.9 }), R_(ORANGE, { H: 28, S: 0.6, V: 0.9 })], body: { head: 1.08, hunch: 0.2, sh: 0.05 } }],
    screamer: [{},
      { rules: [R_(BROWN, { H: 220, S0: 0.3, S: 0.3, V: 0.8 })], body: { h: 1.06, head: 0.94 }, acc: 'pack', accC: 0x4d5a44 },
      { rules: [R_(BROWN, { S: 0.2, V: 0.55 }), R_(GRAY, { H: 32, S0: 0.25, S: 0.2 })], body: { hunch: 0.22, sh: -0.06 }, acc: 'apron', accC: 0x5a4632 },
      { rules: [R_(ORANGE, { dH: -9, S: 1.05 }), R_(BROWN, { H: 0, S0: 0.3, S: 0.3, V: 0.6 })], body: { head: 1.1, h: 0.96, arm: 1.08 } }],
    bloater: [{},
      { rules: [R_(PURPLE, { H: 252, S: 1.0, V: 0.95 })], body: { head: 1.12 }, acc: 'bandage', accC: 0xe8e2d0 },
      { rules: [R_(PURPLE, { H: 328, S: 0.85, V: 0.85 })], body: { belly: 0.12, h: 0.94 }, acc: 'cap', accC: 0x3d6a4a },
      { rules: [R_(PURPLE, { S: 0.7, V: 0.62 })], body: { head: 0.9, h: 1.05 } }],
  };
  const lookOf = (id) => ((id >>> 0) + ((id >>> 0) >> 4)) % 4;           // соседние по id — разные облики; детерминированно
  const SKIN = { h0: 42, h1: 85, s: 0.28 };
  function recolor(img, rules){
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
    for (let i = 0; i < a.length; i += 4){
      const r = a[i] / 255, gg = a[i + 1] / 255, b = a[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), dd = mx - mn, s = mx ? dd / mx : 0, v = mx;
      let h = 0; if (dd){ h = mx === r ? ((gg - b) / dd) % 6 : mx === gg ? (b - r) / dd + 2 : (r - gg) / dd + 4; h *= 60; if (h < 0) h += 360; }
      if (h >= SKIN.h0 && h <= SKIN.h1 && s >= SKIN.s) continue;
      for (const R of rules){
        if (R.h && !(R.h[0] <= R.h[1] ? h >= R.h[0] && h <= R.h[1] : h >= R.h[0] || h <= R.h[1])) continue;
        if (R.s && (s < R.s[0] || s > R.s[1])) continue; if (R.v && (v < R.v[0] || v > R.v[1])) continue;
        const H = (R.H !== undefined ? R.H : h + (R.dH || 0) + 360) % 360, S = Math.max(0, Math.min(1, (R.S0 || 0) + s * (R.S !== undefined ? R.S : 1))), V = Math.min(1, v * (R.V || 1));
        const f = (n) => { const k = (n + H / 60) % 6; return V - V * S * Math.max(0, Math.min(k, 4 - k, 1)); };
        a[i] = f(5) * 255; a[i + 1] = f(3) * 255; a[i + 2] = f(1) * 255; break;
      }
    }
    g.putImageData(d, 0, 0); return c;
  }
  const LOOKTEX = {}, LOOKSRC = {};
  function lookTex(id, li, src){
    const key = id + ':' + li; if (LOOKTEX[key] !== undefined) return LOOKTEX[key];
    const L = (ZLOOKS[id.replace('zombie_', '')] || [])[li];
    if (!L || !L.rules || !src || !src.image){ LOOKTEX[key] = src || null; return LOOKTEX[key]; }
    const t = new THREE.CanvasTexture(recolor(src.image, L.rules)); t.flipY = src.flipY; t.colorSpace = src.colorSpace; t.anisotropy = src.anisotropy; t.wrapS = src.wrapS; t.wrapT = src.wrapT;
    return (LOOKTEX[key] = t);
  }
  // аксессуары: примитивы в осях корня модели, размеры — от коробки вершин кости (голова, грудь, таз, плечо)
  const ACC_MAT = new THREE.MeshLambertMaterial({ vertexColors: true }); ACC_MAT.userData.shared = true;
  const ACC_GEO = {};
  // Размеры — в осях корня модели (рост ≈ 1): макушка — срез вершин головы выше top − 0,09, ширина головы — срез ниже;
  // торс — вершины Spine…Spine2, таз — Hips/Spine. Голову у моделей бывает наклонена вперёд (грузчик) — центр берётся со среза.
  function accGeo(id, kind, c, rig){
    const key = id + ':' + kind + ':' + c; if (ACC_GEO[key] !== undefined) return ACC_GEO[key];
    const hb = rig.boneBox('Head'), ct = (b) => b.getCenter(new THREE.Vector3()), sz = (b) => b.getSize(new THREE.Vector3());
    let parts = null, bone = 'Head';
    if ((kind === 'cap' || kind === 'helmet' || kind === 'bandage' || kind === 'band') && hb){
      const top = hb.max.y, crown = rig.boneBox('Head', top - 0.05) || hb, brow = rig.boneBox('Head', top - 0.13, top - 0.07) || crown;
      const o = ct(crown), bs = sz(brow), bo = ct(brow), r = Math.max(0.03, Math.min(bs.x, bs.z) * 0.5);
      if (kind === 'cap') parts = [{ g: new THREE.SphereGeometry(r * 1.06, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), c, p: [o.x, top - 0.055, o.z], s: [1, 0.75, 1] },
        { g: box(r * 1.3, 0.012, r * 0.9), c, p: [bo.x, top - 0.05, bo.z + r * 1.15], r: [-0.12, 0, 0] }];
      else if (kind === 'helmet') parts = [{ g: new THREE.SphereGeometry(r * 1.16, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), c, p: [o.x, top - 0.065, o.z], s: [1, 0.85, 1] },
        { g: cyl(r * 1.36, r * 1.36, 0.012, 16), c, p: [o.x, top - 0.062, o.z] }, { g: box(r * 0.25, r * 0.5, r * 0.25), c: 0xd8d0c0, p: [o.x, top + r * 0.1, o.z] }];
      else parts = [{ g: new THREE.CylinderGeometry(r * 1.07, r * 1.07, kind === 'band' ? 0.035 : 0.05, 16, 1, true), c, p: [bo.x, top - 0.085, bo.z] }];
    } else if (kind === 'pack'){
      const tb = rig.boneBox(['Spine', 'Spine1', 'Spine2']), ls = rig.bonePos('LeftShoulder'), rs = rig.bonePos('RightShoulder'), s2 = rig.bonePos('Spine2') || rig.bonePos('Spine1');
      if (!tb || !s2) return (ACC_GEO[key] = null);
      const w = ls && rs ? Math.abs(ls.x - rs.x) : sz(tb).x * 0.8, h = Math.max(0.12, (s2.y - (rig.bonePos('Hips') || s2).y) * 1.1), z0 = tb.min.z;
      bone = 'Spine2';
      parts = [{ g: box(w * 0.9, h, w * 0.45), c, p: [ct(tb).x, s2.y - h * 0.6, z0 - w * 0.12] }, { g: box(w * 0.7, h * 0.32, w * 0.2), c: 0x4a4530, p: [ct(tb).x, s2.y - h * 0.95, z0 - w * 0.38] },
        { g: box(w * 0.14, h * 0.9, w * 0.5), c: 0x3a3524, p: [ct(tb).x + w * 0.3, s2.y - h * 0.5, z0 + w * 0.02] }, { g: box(w * 0.14, h * 0.9, w * 0.5), c: 0x3a3524, p: [ct(tb).x - w * 0.3, s2.y - h * 0.5, z0 + w * 0.02] }];
    } else if (kind === 'apron'){
      const tb = rig.boneBox(['Hips', 'Spine', 'Spine1']), hp = rig.bonePos('Hips'), s1 = rig.bonePos('Spine1') || rig.bonePos('Spine');
      if (!tb || !hp || !s1) return (ACC_GEO[key] = null);
      const w = sz(tb).x * 0.62, top = s1.y + 0.02, bot = hp.y - 0.12, z = tb.max.z + 0.008;
      bone = 'Spine';
      parts = [{ g: box(w, top - bot, 0.012), c, p: [ct(tb).x, (top + bot) / 2, z], r: [0.08, 0, 0] }, { g: box(w * 1.25, 0.018, 0.014), c: 0x3a2a1c, p: [ct(tb).x, top - 0.06, z + 0.004] }];
    }
    if (!parts) return (ACC_GEO[key] = null);
    const g = merge(parts); g.userData.shared = true; g.userData.bone = bone;
    return (ACC_GEO[key] = g);
  }
  // Облик на объект пула: текстура, оттенок, кости, аксессуар. Вызывается при выдаче зомби из пула (render take) и в прогреве.
  function zombieLook(o, id, zid, li){
    if (!o.userData.glb || !/^zombie_/.test(id)) return;
    const type = id.replace('zombie_', ''), looks = ZLOOKS[type] || [{}];
    li = li === undefined ? lookOf(zid) : li; const L = looks[li % looks.length] || {};
    const rig = rigOf(o);
    if (o.userData.lookId === li && o.userData.lookZid === zid) return;
    o.userData.lookId = li; o.userData.lookZid = zid;
    const t = ZTINT[(li + (zid >>> 3)) % 3], j = 0.94 + 0.12 * (((zid >>> 0) * 2654435761 >>> 24) / 255);   // свой оттенок и яркость
    for (const m of o.userData.zmesh || []){
      const mt = m.material, base = mt.userData.baseColor; if (!base) continue;
      mt.color.setRGB(base.r * t[0] * j, base.g * t[1] * j, base.b * t[2] * j);
      const src = mt.userData.srcMap; if (src){ const tx = lookTex(id, li % looks.length, src); if (tx && mt.map !== tx) mt.map = tx; }
    }
    // аксессуары: строятся один раз на объект (все варианты вида) на позе базы без пропорций, включается свой
    if (rig && !o.userData.acc){
      o.userData.acc = []; if (rig.look) rig.look(null);
      looks.forEach((Lk, k) => {
        if (!Lk.acc) return; const g = accGeo(id, Lk.acc, Lk.accC, rig); if (!g) return;
        const m = new THREE.Mesh(g, ACC_MAT); m.castShadow = false; m.visible = false; m.userData.look = k;
        if (rig.attach(g.userData.bone, m, new THREE.Matrix4())) o.userData.acc.push(m);
      });
    }
    if (rig && rig.look) rig.look(L.body || null);
    for (const m of o.userData.acc || []) m.visible = m.userData.look === li % looks.length;
    o.userData.lookH = (L.body && L.body.h) || 1;
  }
  // все текстуры обликов — сразу (прогрев: без подвисания при первом показе)
  function lookTextures(){ const out = []; for (const id in ZLOOKS){ const src = LOOKSRC['zombie_' + id]; if (!src) continue; for (let k = 1; k < ZLOOKS[id].length; k++){ const t = lookTex('zombie_' + id, k, src); if (t && t !== src) out.push(t); } } return out; }
  // Диск из Tripo стоит на ребре (плоскость XY): в полёте и на земле кладём плашмя, центр — в начало координат.
  function layFlat(o){
    const w = new THREE.Group(); w.add(o); o.rotation.x = -Math.PI / 2; w.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(w), c = bb.getCenter(new THREE.Vector3());
    o.position.set(-c.x, -bb.min.y, -c.z); w.userData = o.userData; w.userData.flat = o; return w;
  }
  // GLB-пикап: фары, габариты, балка с лучами и кузов для груза — по габаритам модели (морда в +X).
  function decorateTruck(o){
    o.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3()), mx = bb.max.x, mn = bb.min.x, hz = sz.z / 2, H = sz.y;
    const body = o.userData.body, heads = [], tails = [], barLamps = [];
    for (const z of [hz * 0.62, -hz * 0.62]){
      const h = mesh(box(0.08, 0.2, 0.32), PAL.headOn, [mx + 0.02, H * 0.42, z], null, { emissive: 0xffe08a, emissiveIntensity: 1 }); h.visible = false; o.add(h); heads.push(h);
      const t = mesh(box(0.06, 0.18, 0.2), PAL.tail, [mn - 0.02, H * 0.45, z * 1.1], null, { emissive: 0xff2a10, emissiveIntensity: 0.9 }); t.visible = false; o.add(t); tails.push(t);
    }
    for (const z of [-0.45, 0, 0.45]){ const l = mesh(box(0.08, 0.1, 0.26), PAL.headOn, [mn + sz.x * 0.55, H + 0.04, z], null, { emissive: 0xffe08a, emissiveIntensity: 1.2 }); l.visible = false; o.add(l); barLamps.push(l); }
    const mkCone = (r, l, op) => new THREE.Mesh(new THREE.ConeGeometry(r, l, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    const beams = new THREE.Group(); beams.visible = false; o.add(beams);
    for (const z of [hz * 0.62, -hz * 0.62]){ const c = mkCone(1.6, 9, 0.18); c.rotation.z = Math.PI / 2; c.position.set(mx + 4.5, H * 0.4, z); beams.add(c); }
    const cargo = new THREE.Group(); cargo.position.set(mn + sz.x * 0.28, H * 0.42, 0); o.add(cargo);
    o.userData.parts = { body, heads, tails, wheels: [], beams, cargo, barLamps, glbLights: true };
  }
  // GLB-герой: бита крепится к кости правой кисти (если модель привезла скелет без биты)
  function attachBat(o){
    let hand = null; o.traverse(b => { if (!hand && b.isBone && /right_?hand$/i.test(b.name.replace(/^mixamorig[:_]?/i, ''))) hand = b; });
    if (!hand){
      // модель без скелета: бита на своём узле у правого плеча, замах — поворот узла (см. swingPose)
      const piv = pivot([0, 1.05, 0.28]); const bat = mesh(cyl(0.065, 0.04, 0.95, 8), PAL.bat, [0.42, 0.1, 0], [0, 0, -Math.PI / 2 + 0.5]);
      piv.add(bat); o.add(piv); o.userData.batPivot = piv; o.userData.bat = bat; return;
    }
    // Хват (0.3.1): ось биты и топора — из кулака под углом к предплечью, как держат на самом деле (раньше бита продолжала
    // предплечье, как копьё, и взмах читался тычком). При опущенной руке оружие смотрит вперёд-вверх; лезвие топора (−X хвата) —
    // вперёд-вниз, по ходу рубящего удара. Единица хвата — метр модели (масштаб кисти погашен).
    o.updateMatrixWorld(true);
    const ws = new THREE.Vector3(); hand.getWorldScale(ws); const k = 1 / (ws.x || 1);
    const ax = new THREE.Vector3(...RCFG.GRIP_AXIS).normalize(), ex = new THREE.Vector3(ax.y, -ax.x, 0).negate(), ez = new THREE.Vector3().crossVectors(ex, ax);
    const qW = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, ax, ez)), qH = hand.getWorldQuaternion(new THREE.Quaternion());
    const grip = new THREE.Group(); grip.quaternion.copy(qH.invert().multiply(qW)); grip.scale.setScalar(k); grip.position.set(0, RCFG.GRIP_PALM * k, 0); hand.add(grip);
    const bat = mesh(cyl(0.065, 0.04, 0.95, 8), PAL.bat, [0, 0.36, 0]); grip.add(bat); o.userData.bat = bat; o.userData.grip = grip;
  }
  // Вспышка попадания: эмиссия цветом c с силой k (0 — выкл).
  function flash(o, k, c){ for (const m of o.userData.mats || []){ m.emissive.setHex(c || 0xffffff); m.emissiveIntensity = k; } }
  // Поза: для GLB с ригом — Assets.rig (idle(t) · walk(t, speed) · shamble(t, speed) · swing(k) · flinch(k)),
  // для заглушек — повороты частей. ph — накопленная фаза шага (рад), k — скорость 0..1 (для swing/flinch — доля 0..1).
  function pose(o, kind, ph, k){
    const ud = o.userData;
    if (ud.glb){
      try {
        if (ud.rig === undefined) ud.rig = (window.Assets && Assets.rig) ? Assets.rig(o) : null;
        const r = ud.rig;
        if (!r){
          // GLB без рига (первая партия): шаг читается покачиванием всей фигуры, замах — узлом биты
          const b = ud.body; if (!b) return;
          if (kind === 'walk' || kind === 'shamble'){ b.position.y = Math.abs(Math.sin(ph)) * 0.07 * k; b.rotation.z = Math.sin(ph) * 0.07 * k; b.rotation.x = kind === 'shamble' ? 0.12 : 0; }
          else if (kind === 'idle'){ b.position.y = 0; b.rotation.z = 0; b.rotation.x = 0; }
          if (ud.batPivot){
            if (kind === 'swing'){ const e = x => x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3), u = k, back = u > 0.75 ? (u - 0.75) / 0.25 : 0; ud.batPivot.rotation.set(0, (1.3 - e((u - 0.05) / 0.55) * 2.8) * (1 - back) + 0.5 * back, 0); b.rotation.y = (0.5 - e(u / 0.5) * 1.0) * (1 - back); }
            else { ud.batPivot.rotation.set(0, 0.5, 0.25); b.rotation.y = 0; }
          }
          return;
        }
        if (kind === 'swing' || kind === 'flinch') r[kind](k);
        else if (kind === 'idle') r.idle(ph / 6);
        else { const sp = Math.max(0.05, k); r[kind](ph / (6 * sp), sp); }
      } catch (e) { ud.rig = null; }
      return;
    }
    const P = ud.parts; if (!P || !P.legL) return;
    const s = Math.sin(ph) * k;
    P.legL.rotation.z = s * 0.7; P.legR.rotation.z = -s * 0.7;
    P.body.position.y = Math.abs(Math.cos(ph)) * 0.05 * k;
    if (kind !== 'swing'){ P.armL.rotation.set(0, 0, -s * 0.6); P.armR.rotation.set(0.15, -0.2, 0.4 + s * 0.3); P.torso.rotation.y = 0; }
  }
  // Риг assets.js нового образца (hero/zombie одним вызовом за кадр). false — у модели нет такого рига.
  function rigOf(o){ const ud = o.userData; if (!ud.glb) return null; if (ud.rig === undefined) ud.rig = (window.Assets && Assets.rig) ? Assets.rig(o) : null; return ud.rig; }
  function heroPose(o, st){ const r = rigOf(o); if (!r || !r.hero) return false; try { r.hero(st); } catch (e) { return false; } return true; }
  function zombiePose(o, st){ const r = rigOf(o); if (!r || !r.zombie) return false; try { r.zombie(st); } catch (e) { return false; } return true; }
  // Замах биты: u 0..1 по времени удара. Плечо (торс) опережает руку — DESIGN «Ощущение в руке».
  function swingPose(o, u, heavy){
    const P = o.userData.parts; if (!P || !P.torso) return;
    const ease = x => x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3);
    const tw = ease(u / 0.55), arm = ease((u - 0.12) / 0.55), back = u > 0.75 ? (u - 0.75) / 0.25 : 0;
    const wind = heavy ? 1.15 : 0.9;
    P.torso.rotation.y = (wind - tw * (wind + 0.8)) * (1 - back);
    P.armR.rotation.set(0, (1.2 - arm * 2.6) * (1 - back) - 0.2 * back, 1.45 * (1 - back) + 0.4 * back);
    P.armL.rotation.set(0, 0.4 - tw * 0.6, 1.0 * (1 - back));
  }
  // Заглушка по id даже при наличии GLB (оружие в руке: ось ручки у заглушки известна; открытый пустой шкаф)
  function stub(id, v){ const o = (STUBS[id] || STUBS._unknown)(v); o.userData.stub = true; o.userData.id = id; const mats = []; o.traverse(m => { if (m.isMesh && m.material && m.material.emissive) mats.push(m.material); }); o.userData.mats = mats; return o; }
  return { make, stub, flash, pose, swingPose, heroPose, zombiePose, rigOf, zombieLook, lookOf, lookTextures, ZLOOKS, merge, box, cyl, sph, tor, mesh };
})();

const Render = (() => {
  let renderer = null, scene, camera, raidG, farmG, mapG, poolG, container;
  let W = 0, H = 0;
  const cam = { x: 0, y: 0, ready: false, shakeX: 0, shakeY: 0, shakeAt: -1, shakeDur: 0, follow: null };
  const V3 = new THREE.Vector3();
  let reducedMotion = false;
  const S = { R: null, hero: null, zmap: new Map(), pmap: new Map(), smap: new Map(), stashes: [], truck: null, zone: null, walls: [], frame: 0, heroYaw: Math.PI / 2, extract: null, death: null, swing: null };
  const pools = {};
  let shadows = null, shadowN = 0;
  const MAXSH = 220;
  const dummy = new THREE.Object3D();

  function init(el){
    container = el;
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, RCFG.DPR_MAX));
    renderer.setClearColor(0x6f6a5c);
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x6f6a5c, 60, 95);
    camera = new THREE.PerspectiveCamera(RCFG.FOV, 0.46, 1, 200);
    scene.add(new THREE.HemisphereLight(0xfff3dc, 0x5a4b3c, 1.9));
    const sun = new THREE.DirectionalLight(0xfff0d8, 1.9); sun.position.set(-8, 20, 10); scene.add(sun);
    raidG = new THREE.Group(); farmG = new THREE.Group(); poolG = new THREE.Group(); scene.add(raidG, farmG, poolG);
    // тени-кляксы одним InstancedMesh
    const tex = blobTexture();
    shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.55, color: 0x000000 }), MAXSH);
    shadows.renderOrder = 1; shadows.frustumCulled = false; scene.add(shadows);
    if (typeof FX !== 'undefined') FX.init(scene);
    buildPools();
    resize();
  }
  function blobTexture(){
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 4, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t;
  }
  function resize(){
    if (!renderer) return;
    const w = container.clientWidth || 390, h = container.clientHeight || 844;
    if (w === W && h === H && renderer.domElement.width) return;
    W = w; H = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function setReducedMotion(on){ reducedMotion = !!on; }

  // --- пулы ---
  function buildPools(){
    for (const id in RCFG.POOL){ pools[id] = []; for (let i = 0; i < RCFG.POOL[id]; i++){ const o = Models.make(id === 'xp' ? 'xp' : id, i); if (/^zombie_/.test(id)) Models.zombieLook(o, id, i, i % 4); o.visible = false; poolG.add(o); pools[id].push(o); } }   // облики — заранее: аксессуары и текстуры прогреваются
  }
  function take(id, v){
    const p = pools[id] || (pools[id] = []);
    let o = p.pop(); if (!o){ o = Models.make(id, v); poolG.add(o); }
    o.visible = true; o.scale.setScalar(1); o.rotation.set(0, 0, 0); o.position.set(0, 0, 0); Models.flash(o, 0);
    return o;
  }
  function give(id, o){ o.visible = false; (pools[id] || (pools[id] = [])).push(o); }

  // Прогрев: все пулы и эффекты один раз рисуются в масштабе 0.001 у камеры, чтобы первый показ не дёргал кадр.
  function warmup(){
    const keep = [];
    poolG.traverse(o => { if (o.parent === poolG){ keep.push([o, o.visible, o.scale.x, o.position.clone()]); o.visible = true; o.scale.setScalar(0.001); o.position.set(cam.x, 0.5, -cam.y); } });
    if (typeof FX !== 'undefined') FX.warm(true, cam.x, cam.y);
    for (const t of Models.lookTextures()) renderer.initTexture(t);   // текстуры обликов зомби — в GPU сразу
    renderer.compile(scene, camera); renderer.render(scene, camera);
    for (const [o, v, s, p] of keep){ o.visible = v; o.scale.setScalar(s); o.position.copy(p); }
    if (typeof FX !== 'undefined') FX.warm(false);
    if (typeof Game !== 'undefined') Game.log('fx.start', 'warmup', 'pools=' + keep.length), Game.log('fx.end', 'warmup', '');
  }

  // --- карта рейда ---
  // Освободить объект: свои геометрии и материалы (общие из кэшей Models/FX остаются). Без этого каждый круг
  // «ферма → рейд» копил геометрии (приёмка Codex: +11 за цикл).
  function disposeObj(o){
    o.traverse(m => {
      if (!m.isMesh && !m.isLine) return;
      if (m.geometry && !(m.geometry.userData && m.geometry.userData.shared)) m.geometry.dispose();
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mt of mats) if (mt && !(mt.userData && mt.userData.shared)) mt.dispose();
    });
  }
  function removeAll(g, keep){ while (g.children.length > (keep || 0)){ const c = g.children[g.children.length - 1]; g.remove(c); disposeObj(c); } }
  function clearGroup(g){ removeAll(g, 0); }
  function plane(w, h, c, x, z, y){ const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ color: c })); m.rotation.x = -Math.PI / 2; m.position.set(x, y || 0, z); m.userData.ownGeo = true; return m; }
  function fitTo(o, w, d, h){
    const b = new THREE.Box3().setFromObject(o), sz = b.getSize(V3);
    o.scale.set(w / (sz.x || 1), h ? h / (sz.y || 1) : 1, d / (sz.z || 1));
  }
  // множитель цвета для всех материалов объекта (материалы у экземпляров свои — Models.make клонирует)
  function tint(o, t){ o.traverse(m => { if (m.isMesh && m.material && m.material.color) m.material.color.setRGB(m.material.color.r * t[0], m.material.color.g * t[1], m.material.color.b * t[2]); }); }
  // Перекраска текстуры: яркость пикселя × свой цвет (оттенок модели заменяется, детали текстуры остаются).
  // Простой множитель на насыщенной оранжевой текстуре почти не меняет тон — поэтому через шейдер.
  function recolor(o, hex, gain){
    const c = new THREE.Color(hex);
    o.traverse(m => {
      if (!m.isMesh || !m.material) return; const mt = m.material;
      mt.onBeforeCompile = sh => {
        sh.uniforms.uRecolor = { value: c }; sh.uniforms.uGain = { value: gain || 1.6 };
        sh.fragmentShader = 'uniform vec3 uRecolor; uniform float uGain;\n' + sh.fragmentShader.replace('#include <map_fragment>',
          '#include <map_fragment>\n diffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))) * uRecolor * uGain;');
      };
      mt.customProgramCacheKey = () => 'recolor';
      mt.needsUpdate = true;
    });
  }
  const WALL_TINT = { lumber_stack: [0xa4743f, 1.7], tram: [0x5f86ad, 1.7] };   // штабели — медово-коричневые, спокойнее земли; вагоны — выцветшая синяя эмаль
  // Стена из моделей: GLB-вагоны и штабели ставятся набором вдоль длинной стороны (не растягиваются), заглушка — одна по размеру.
  function tileWall(id, w, h){
    const probe = Models.make(id);
    if (!probe.userData.glb){ fitTo(probe, w.w, w.h, h); return probe; }
    probe.updateMatrixWorld(true); const sz = new THREE.Box3().setFromObject(probe).getSize(new THREE.Vector3());
    const mLong = Math.max(sz.x, sz.z), mShort = Math.min(sz.x, sz.z), modelAlongX = sz.x >= sz.z;
    const alongX = w.w >= w.h, L = alongX ? w.w : w.h, Sh = alongX ? w.h : w.w;
    const nL = Math.max(1, Math.round(L / mLong)), nS = Math.max(1, Math.round(Sh / mShort));
    const g = new THREE.Group(); let first = true;
    for (let i = 0; i < nL; i++) for (let j = 0; j < nS; j++){
      const o = first ? probe : Models.make(id); first = false; if (WALL_TINT[id]) recolor(o, WALL_TINT[id][0], WALL_TINT[id][1]);
      o.rotation.y = (modelAlongX === alongX ? 0 : Math.PI / 2) + ((i + j) % 2 ? Math.PI : 0);   // соседние — развёрнуты, ряд не выглядит копией
      o.scale.set(L / nL / mLong, 1, Sh / nS / mShort);
      if (modelAlongX !== alongX) o.scale.set(Sh / nS / mShort, 1, L / nL / mLong);
      const a = -L / 2 + (i + 0.5) * L / nL, b = -Sh / 2 + (j + 0.5) * Sh / nS;
      o.position.set(alongX ? a : b, 0, alongX ? b : a); g.add(o);
    }
    return g;
  }
  // Знак героя: светлое кольцо с тёмным контуром под ногами и горчичный маркер над головой.
  // Рисуются поверх толпы (depthTest выкл.) — героя находишь за полсекунды даже в 40 зомби вплотную.
  function heroMarker(){
    const g = new THREE.Group(), on = (m, o) => { m.material.depthTest = false; m.renderOrder = o; return m; };
    const mk = (r0, r1, c, op) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m; };
    g.add(on(mk(0.78, 0.98, 0x2b2219, 0.55), 5), on(mk(0.82, 0.94, 0xfff2c8, 0.95), 6));
    // маленький горчичный уголок-стрелка над головой с тонким тёмным контуром (кольцо под ногами — главный знак)
    const chev = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.22, 4), new THREE.MeshBasicMaterial({ color: 0xe9b23a, depthWrite: false }));
    chev.rotation.x = Math.PI; on(chev, 7); g.add(chev);
    const edge = new THREE.Mesh(new THREE.ConeGeometry(0.155, 0.26, 4), new THREE.MeshBasicMaterial({ color: 0x3a2c1e, depthWrite: false, side: THREE.BackSide })); on(edge, 6); chev.add(edge);
    g.userData.chev = chev; return g;
  }
  function buildLegacyMap(R, map, depot, rnd){
    const outside = depot ? 0x5e6670 : PAL.outside; scene.fog.color.setHex(outside); renderer.setClearColor(outside);
    raidG.add(plane(map.w + 60, map.h + 60, outside, map.w / 2, -map.h / 2, -0.02));
    raidG.add(plane(map.w, map.h, depot ? PAL.groundDepot : PAL.groundSaw, map.w / 2, -map.h / 2, 0));
    for (let i = 0; i < 26; i++){ const w = 2 + rnd() * 5, h = 2 + rnd() * 6; raidG.add(plane(w, h, depot ? PAL.groundDepot2 : PAL.groundSaw2, w / 2 + rnd() * (map.w - w), -(h / 2 + rnd() * (map.h - h)), 0.005 + i * 0.0002)); }
    if (depot){
      // рельсы вдоль колонн вагонов, через всю карту; шпалы — светлее бетона
      const cols = [...new Set(map.walls.filter(w => w.kind !== 'stack').map(w => +(w.x + w.w / 2).toFixed(1)))];
      for (const cx of cols){
        for (const dx of [-0.72, 0.72]) raidG.add(plane(0.16, map.h, PAL.rail, cx + dx, -map.h / 2, 0.014));
        raidG.add(plane(2.2, map.h, 0x6f7883, cx, -map.h / 2, 0.011));
      }
    }
    // въездная дорога за машиной — сторона выхода читается сразу
    // дорога выезда: от пикапа на запад за край карты — туда он уезжает
    const rx1 = map.truck.x + 3, rx0 = -16;
    raidG.add(plane(rx1 - rx0, 3.8, depot ? 0x7d7f7c : 0x9b8562, (rx0 + rx1) / 2, -map.truck.y, 0.01));
    // забор по краю с проёмами у точек входа зомби
    const fenceM = new THREE.MeshLambertMaterial({ color: depot ? 0x6a7178 : 0x8b6b45 });
    const gap = (x, y) => map.spawns.some(s => Math.hypot(s.x - x, s.y - y) < 2.6) || (x < 1 && Math.abs(y - map.truck.y) < 2.6);
    const post = Models.box(0.25, 1.2, 0.25);
    for (let x = 0.5; x < map.w; x += 1.5){ for (const y of [0, map.h]) if (!gap(x, y)){ const m = new THREE.Mesh(post, fenceM); m.position.set(x, 0.6, -y); raidG.add(m); } }
    for (let y = 0.5; y < map.h; y += 1.5){ for (const x of [0, map.w]) if (!gap(x, y)){ const m = new THREE.Mesh(post, fenceM); m.position.set(x, 0.6, -y); raidG.add(m); } }
    // проёмы входа: тёмные пятна
    for (const s of map.spawns) raidG.add(plane(3.6, 3.6, 0x3f3a33, s.x, -s.y, 0.015));
    // стены: штабели досок / вагоны
    for (const w of map.walls){
      const tram = w.kind === 'tram' || (depot && w.kind !== 'stack'), id = tram ? 'tram' : 'lumber_stack', h = tram ? 2.7 : 1.9;   // kind стены от ядра 3A, иначе по карте
      const o = tileWall(id, w, h); o.position.set(w.x + w.w / 2, 0, -(w.y + w.h / 2));
      // клон для гашения; onBeforeCompile (перекраска) clone() не переносит — копируем руками
      const mats = []; o.traverse(m => { if (m.isMesh){ const src = m.material; m.material = src.clone(); m.material.onBeforeCompile = src.onBeforeCompile; m.material.customProgramCacheKey = src.customProgramCacheKey; m.material.transparent = true; mats.push(m.material); } });
      raidG.add(o); S.walls.push({ w, h, mats, fade: 1 });
    }
    // спящие группы: тусклое кольцо радиуса пробуждения — видно, где обойти
    S.camps = [];   // спящие группы помечает оболочка подписью «z z z» (app.js raidLabels) и позой
    // тайники и мастерская
    for (const s of R.stashes){
      const ws = s.kind === 'workshop', o = Models.make(ws ? 'sawmill_machine' : (depot ? 'metal_crate' : 'stash_crate'));
      o.position.set(s.x, 0, -s.y); o.rotation.y = ws ? 0 : (rnd() - 0.5) * 0.6; raidG.add(o);
      const ring = FX.makeProgressRing(ws ? 2.2 : CFG.STASH_R, ws ? 0xffd36b : PAL.ring); ring.position.set(s.x, 0.03, -s.y); raidG.add(ring);
      const glow = FX.makeGlowDisc(ws ? 2.6 : 1.6, ws ? 0xffc04a : 0xfff0c8); glow.position.set(s.x, 0.02, -s.y); raidG.add(glow);
      S.stashes.push({ s, o, ring, glow, half: false, openAt: -1 });
    }
  }
  function buildRaid(R){
    S.R = R; clearGroup(raidG); S.walls.length = 0; S.stashes.length = 0;
    releaseRaid();
    S.extract = null; S.death = null; S.swing = null;
    const map = MAPS[R.mapId], depot = R.mapId === 'depot', rnd = mulberry32(R.seed ^ 0x5eed);
    // v0.3: карта-группа с зонами (MAPS[id].zones) — мир строит raidx.js из данных; старая карта — прежним путём
    const v3 = !!(map.zones && window.RaidX && RaidX.buildWorld);
    if (v3) RaidX.buildWorld(R, { group: raidG, S, rnd, tileWall, plane, recolor, scene, renderer });
    else buildLegacyMap(R, map, depot, rnd);
    // пикап и зона погрузки
    // Модель стоит у южного края зоны погрузки: свободная полоса зоны — у борта кузова, герой не «внутри» машины.
    // Пикап по R.truck.body ядра (кузов — препятствие, зона погрузки вокруг бортов). Мордой на запад, к дороге выезда;
    // балка на крыше светит на север, в толпу. Нет body (старое ядро) — у южного края зоны.
    const T = R.truck, B = T.body, truck = Models.make('truck');
    S.truckX = B ? B.x + B.w / 2 : T.x; S.truckY = B ? B.y + B.h / 2 : T.y - T.h / 2 - 0.7; S.truckAlongY = B ? B.h > B.w : false;
    truck.position.set(S.truckX, 0, -S.truckY); truck.rotation.y = S.truckAlongY ? -Math.PI / 2 : Math.PI; raidG.add(truck);
    S.truck = truck; S.zone = FX.makeZone(T.w || 8, T.h || 5); S.zone.position.set(T.x, 0.025, -T.y); raidG.add(S.zone);
    S.v3 = v3; if (v3) RaidX.buildTruck(R, truck, S.zone);
    // герой
    if (!S.hero){ S.hero = Models.make('hero'); poolG.add(S.hero); }
    if (FS.hero) FS.hero.visible = false;
    S.hero.visible = true; S.hero.rotation.set(0, Math.PI / 2, 0); S.hero.scale.setScalar(RCFG.CHAR_SCALE_RAID);
    // тёплое пятно под героем: в толпе за секунду видно, где ты
    S.heroMark = heroMarker(); raidG.add(S.heroMark);
    setRack(!!(R.bag && R.bag.rows > CFG.BAG_ROWS));
    cam.x = R.hero.x; cam.y = R.hero.y + RCFG.AHEAD; cam.ready = true; cam.follow = null;
    raidG.visible = true; farmG.visible = false;
  }
  // Пришли GLB: вернуть всё в пулы, выбросить пулы заглушек и собрать заново через Models.make.
  function reloadModels(){
    if (typeof FX !== 'undefined') FX.clear();
    for (const [, o] of S.pmap) releasePickup(o); S.pmap.clear();
    for (const [, o] of S.smap){ if (o.userData.trail) FX.trailFree(o.userData.trail); } S.smap.clear();
    S.zmap.clear();
    while (poolG.children.length) poolG.remove(poolG.children[0]);
    for (const k in pools) delete pools[k];
    S.hero = null; FS.hero = null;
    buildPools();
  }
  // вернуть все сущности рейда в пулы (выход на ферму, новый рейд)
  function releaseRaid(){
    for (const [, o] of S.zmap){ o.userData.deadAt = undefined; o.userData.killed = false; give(o.userData.poolId, o); } S.zmap.clear();
    for (const [, o] of S.pmap){ o.userData.goneAt = undefined; releasePickup(o); } S.pmap.clear();
    for (const [, o] of S.smap){ if (o.userData.trail){ FX.trailFree(o.userData.trail); o.userData.trail = null; } if (o.userData.path){ FX.pathFree(o.userData.path); o.userData.path = null; } give(o.userData.poolId, o); } S.smap.clear();
    if (S.hero) S.hero.visible = false;
    shadowN = 0; if (shadows) flushShadows();
  }
  function setRack(on){ const P = S.hero && S.hero.userData.parts; if (P && P.rack) P.rack.visible = on; }

  // --- синхронизация рейда с ядром (alpha — доля до следующего тика) ---
  const lerp = (a, b, t) => a + (b - a) * t;
  const ix = (e, a) => e._px === undefined ? e.x : lerp(e._px, e.x, a);
  const iy = (e, a) => e._py === undefined ? e.y : lerp(e._py, e.y, a);
  function angLerp(a, b, t){ let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; }
  const ZPOOL = { walker: 'zombie_walker', runner: 'zombie_runner', loader: 'zombie_loader', screamer: 'zombie_screamer', bloater: 'zombie_bloater', foreman: 'boss_foreman', driver: 'boss_driver' };
  const ZH = { walker: 1.0, runner: 0.95, loader: 1.0 };

  function syncRaid(R, alpha, vt, dt){
    S.frame++; shadowN = 0;
    const Hh = R.hero, hx = ix(Hh, alpha), hy = iy(Hh, alpha), hero = S.hero;
    // герой
    if (!S.extract){
      hero.visible = true; hero.position.set(hx, 0, -hy);
      let swS = window.RaidX && RaidX.swingS ? RaidX.swingS(R) : RCFG.SWING_S;   // топор машет дольше биты
      if (R.weapon === 'axe' && S.swingExec) swS = RCFG.AXE_EXEC_S; else if (R.weapon !== 'axe' && S.swingHeavy) swS = RCFG.HEAVY_S;
      const sw = R.t - Hh.swingAt, swinging = sw >= 0 && sw < swS;
      const target = swinging || S.aimK > 0.3 || S.windK > 0 || S.reloadK != null ? (S.windK > 0 && S.windAim !== undefined ? S.windAim : Hh.aim) : Hh.face;   // гвоздомёт: в очереди и перезарядке смотрит по прицелу
      const yaw0 = S.heroYaw;
      S.heroYaw = angLerp(S.heroYaw, target, swinging ? 1 : 1 - Math.exp(-dt * RCFG.YAW_RATE));
      hero.rotation.y = S.heroYaw; if (hero.rotation.order !== 'YXZ') hero.rotation.order = 'YXZ';   // крен и наклон — в осях героя
      const v = Math.hypot(Hh.vx, Hh.vy), sp = v / CFG.HERO_SPEED;
      const runK = Math.max(0, Math.min(1, (sp - 0.5) / 0.38));
      S.walkPh = (S.walkPh || 0) + dt * v * RCFG.STEP_RAD * (RCFG.WALK_CADENCE - (RCFG.WALK_CADENCE - 1) * runK);   // шаг от пройденного пути: на шаге чаще
      // 0.3.2: крен в повороте и наклон всем телом от разгона/торможения (сглажено; в ударе — слабее)
      if (dt > 0){
        let dy = S.heroYaw - yaw0; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        const yr = dy / dt, ac = (v - (S.hv || 0)) / dt; S.hv = v;
        const kk = 1 - Math.exp(-dt * 12), calm = reducedMotion || swinging ? 0.3 : 1;
        S.bank = (S.bank || 0) + (Math.max(-0.16, Math.min(0.16, -yr * RCFG.BANK * Math.min(1, sp * 1.4))) * calm - (S.bank || 0)) * kk;
        S.accLean = (S.accLean || 0) + (Math.max(-0.14, Math.min(0.14, ac * RCFG.ACC_LEAN)) * calm - (S.accLean || 0)) * kk;
      }
      // шаг: касание земли на фазе kπ — пыль из-под ноги и тихий звук шага в такт
      const stepN = Math.floor(S.walkPh / Math.PI);
      if (S.stepN !== undefined && stepN !== S.stepN && sp > 0.15 && R.phase === 'play'){
        const side = stepN % 2 ? 1 : -1, fx = Math.cos(S.heroYaw), fy = Math.sin(S.heroYaw);
        if (typeof Juice !== 'undefined' && Juice.step) Juice.step(hx - fy * side * 0.16 + fx * 0.1, hy + fx * side * 0.16 + fy * 0.1, sp, fx, fy, side);
      }
      S.stepN = stepN;
      // риг: ноги идут и во время удара, замах — синхронно со swingAt ядра в сторону aim
      // предзамах биты: за PRE_S до конца кулдауна, если цель в досягаемости — герой уже заносит следующий вариант
      let pre = 0, preVar = 0, preHeavy = false;
      if (!swinging && (R.weapon || 'bat') === 'bat' && R.phase === 'play' && typeof cdMul === 'function' && R.mods){
        const ready = Hh.swingAt + CFG.BAT_CD * (R.mods.batCd || 1) * cdMul(R), u = (R.t - (ready - RCFG.PRE_S)) / RCFG.PRE_S;
        if (u > 0){
          const reach = CFG.BAT_RANGE + (R.mods.batRange || 0) + RCFG.PRE_REACH;
          let near = false; for (const z of R.zombies){ if (z.hp > 0 && !z.idle && Math.hypot(z.x - Hh.x, z.y - Hh.y) - ((ENEMIES[z.type] || {}).r || 0.45) < reach){ near = true; break; } }
          if (near){ pre = Math.min(1, u); const n = (Hh.swings || 0) + 1, every = Math.max(2, CFG.BAT_HEAVY_EVERY + (R.mods.heavyEvery || 0)); preHeavy = n % every === 0; preVar = (n - Math.floor(n / every) - 1 + 400) % 4; }
        }
      }
      if (!Models.heroPose(hero, { ph: S.walkPh, amp: Math.min(1, sp), swing: swinging ? sw / swS : null, swingVar: S.swingVar || 0, swingId: Hh.swingAt, heavy: S.swingHeavy, exec: !!S.swingExec, pre, preVar, preHeavy,
          t: vt, weapon: R.weapon, aim: S.aimK || 0, recoil: S.recoilK || 0, windup: S.windK > 0 ? S.windK : null, windVar: S.windVar || 0, reload: S.reloadK != null ? S.reloadK : null,
          hurt: R.t - Hh.hurtAt, calm: reducedMotion, brake: S.accLean || 0 })){
        if (!swinging) Models.pose(hero, sp > 0.05 ? 'walk' : 'idle', S.walkPh, Math.min(1, sp));
        if (swinging){ if (hero.userData.glb) Models.pose(hero, 'swing', 0, sw / swS); else Models.swingPose(hero, sw / swS, S.swingHeavy); }
      }
      if (hero.userData.rig && hero.userData.grip && !hero.userData.gripSet && hero.userData.rig.setGrip){ hero.userData.rig.setGrip(hero.userData.grip); hero.userData.gripSet = true; }
      if (hero.userData.rig && hero.userData.rig.carry){ const c = R.bag.items.some(it => { const I = it.from === 'raid' && ITEMS[it.id]; return !!I && (I.uniq || I.part || I.kind === 'part'); }); if (c !== hero.userData.carrying){ hero.userData.carrying = c; hero.userData.rig.carry(c); } }
      const hurt = R.t - Hh.hurtAt; Models.flash(hero, hurt >= 0 && hurt < 0.12 ? 0.7 : 0, 0xff3020);
      if (R.phase === 'dead'){ const u = Math.min(1, (vt - (S.death || vt)) / 0.6); hero.rotation.z = -EASE.bounce(u) * 1.45; hero.rotation.x = 0; hero.position.y = u * 0.15; }
      else { hero.rotation.z = -(S.accLean || 0); hero.rotation.x = S.bank || 0; }
      addShadow(hx, hy, 0.95);
      if (S.heroMark){ S.heroMark.position.set(hx, 0.03, -hy); S.heroMark.visible = R.phase !== 'dead' && !S.extract; const ch = S.heroMark.userData.chev; ch.position.y = 2.55 + Math.sin(vt * 4) * 0.06; ch.rotation.y = vt * 1.5; }
      FX.lamp(R.phase === 'play' ? R.lamp : null);   // сектор луча фонаря из R.lamp ядра 3A
    }
    // зомби
    const fr = S.frame;
    for (const z of R.zombies){
      let o = S.zmap.get(z.id);
      if (!o){
        const pid = ZPOOL[z.type] || 'zombie_walker'; o = take(pid, z.id); o.userData.poolId = pid; o.userData.ph = (z.id * 1.7) % 6.28; o.userData.seed = z.id; o.userData.gait = 0; o.userData.baseS = 0;
        o.userData.lx = undefined; o.userData.vs = 0; o.userData.runK = 0;
        Models.zombieLook(o, pid, z.id);                                  // облик по id: текстура, кости, аксессуар (боссы — без)
        o.scale.setScalar(RCFG.CHAR_SCALE_RAID * (0.95 + ((z.id * 37) % 11) / 100) * (o.userData.lookH || 1)); S.zmap.set(z.id, o);
      }
      o.userData.seen = fr; o.userData.z = z;
      const x = ix(z, alpha), y = iy(z, alpha); o.position.set(x, 0, -y);
      o.rotation.y = angLerp(o.rotation.y, z.face, 1 - Math.exp(-dt * 10));
      const E = ENEMIES[z.type] || ENEMIES.walker, hitT = R.t - z.hitAt;
      const gait = o.userData.gait || (o.userData.gait = 0.8 + ((z.id * 53) % 41) / 100);   // своя походка по сиду
      const rigged = !!(o.userData.glb && Models.rigOf(o) && Models.rigOf(o).zombie);
      // фактическая скорость (сглаженная): шаг по пройденному пути, стоящий в толпе не «бежит на месте»; ускорение — бег
      const ud = o.userData; if (ud.lx === undefined){ ud.lx = x; ud.ly = y; }
      const mv = dt > 0 ? Math.hypot(x - ud.lx, y - ud.ly) / dt : 0; ud.lx = x; ud.ly = y;
      ud.vs += (Math.min(mv, E.speed * 2.2) - ud.vs) * (1 - Math.exp(-dt * 8));
      const runT = (z.hasteUntil > R.t || ud.vs > E.speed * RCFG.ZRUN_FROM * 1.15) ? 1 : 0; ud.runK += (runT - ud.runK) * (1 - Math.exp(-dt * RCFG.ZRUN_RATE));
      o.userData.ph += dt * (rigged ? Math.max(ud.vs, E.speed * 0.12) * RCFG.ZSTEP_RAD : E.speed * 3.2 + 2) * gait;
      const sv = o.userData.shoveAt !== undefined ? vt - o.userData.shoveAt : -1;   // толкнули соседом — качнулся
      const bend = (hitT >= 0 && hitT < 0.22 ? Math.sin(hitT / 0.22 * Math.PI) * 0.55 : 0) + (sv >= 0 && sv < 0.25 ? Math.sin(sv / 0.25 * Math.PI) * 0.3 : 0);
      const wt = z.windAt !== undefined ? R.t - z.windAt : -1, lunge = wt >= 0 && wt < 0.3 ? -Math.sin(wt / 0.3 * Math.PI) * 0.35 : 0;
      if (rigged){ o.rotation.x = 0; o.rotation.z = 0; o.position.y = 0; }   // наклоны, выпад и отдачу делает риг
      if (o.userData.hitHeavy && hitT >= 0 && hitT < 0.34 && !reducedMotion) o.position.y += 0.3 * Math.sin(Math.PI * EASE.out(hitT / 0.34));   // сильный удар подбрасывает: быстрый взлёт, мягкое падение
      else if (z.idle){ o.userData.ph -= dt * (E.speed * 3.2 + 2) * gait; o.rotation.z = -0.42 + Math.sin(vt * 0.9 + z.id) * 0.06 + bend; o.rotation.x = Math.sin(vt * 0.6 + z.id * 2) * 0.08; o.position.y = -0.08; }
      else { o.rotation.x = 0; o.rotation.z = Math.sin(o.userData.ph) * (0.05 + (z.id % 5) * 0.015) + bend + lunge; o.position.y = Math.abs(Math.sin(o.userData.ph)) * 0.06; }
      if (S.extract && !z.idle){
        // ядро стоит, а орда ещё тянется к пикапу — картинка, не геймплей
        if (o.userData.exX === undefined){ o.userData.exX = x; o.userData.exY = y; }
        const tx = S.truckX - o.userData.exX, ty = S.truckY + 2.5 - o.userData.exY, d = Math.hypot(tx, ty);
        if (d > 1.5){ o.userData.exX += tx / d * E.speed * 0.9 * dt; o.userData.exY += ty / d * E.speed * 0.9 * dt; }
        o.position.x = o.userData.exX; o.position.z = -o.userData.exY; o.rotation.y = Math.atan2(ty, tx);
      } else o.userData.exX = undefined;
      { const sq = hitT >= 0 && hitT < 0.1 ? 1 - 0.14 * Math.sin(hitT / 0.1 * Math.PI) : 1, base = o.userData.baseS || (o.userData.baseS = o.scale.x); o.scale.set(base / Math.sqrt(sq), base * sq, base / Math.sqrt(sq)); }
      if (z.slow > 0) o.position.y *= 0.5;
      Models.flash(o, hitT >= 0 && hitT < 0.1 ? 1.1 - hitT * 6 : 0);
      if (rigged){
        const rt = hitT >= 0 && hitT < RCFG.RECOIL_S ? hitT / RCFG.RECOIL_S : (sv >= 0 && sv < 0.25 ? sv / 0.25 * 0.6 : null);
        const zc = z.cast, cEnd = zc ? (zc.hitAt || zc.until || zc.at + 1) : 0;
        Models.zombiePose(o, { kind: z.type, ph: o.userData.ph, amp: z.idle ? 0 : Math.min(1.3, Math.max(0.18, ud.vs / E.speed)), run: ud.runK, idle: !!z.idle, t: vt, calm: reducedMotion,
          cast: zc ? Math.max(0, Math.min(1, (R.t - zc.at) / Math.max(0.01, cEnd - zc.at))) : null, castKind: zc ? zc.kind : null, castHit: !!(zc && zc.hitAt && R.t >= zc.hitAt),
          lunge: wt >= 0 && wt < RCFG.LUNGE_S ? wt / RCFG.LUNGE_S : null, recoil: rt, heavy: !!o.userData.hitHeavy && hitT < RCFG.RECOIL_S });
      } else if (o.userData.glb){ if (bend) Models.pose(o, 'flinch', 0, hitT / 0.22); else Models.pose(o, 'shamble', o.userData.ph, Math.min(1, E.speed / 2)); }
      addShadow(x, y, (E.r || 0.45) * 2.1);
    }
    for (const [id, o] of S.zmap){
      if (o.userData.seen === fr) continue;
      if (o.userData.deadAt === undefined) o.userData.deadAt = vt;
      const u = (vt - o.userData.deadAt) / RCFG.CORPSE_S;
      if (u >= 1 || !o.userData.killed){ o.userData.deadAt = undefined; o.userData.killed = false; S.zmap.delete(id); give(o.userData.poolId, o); continue; }
      o.rotation.z = -EASE.bounce(Math.min(1, u * 2.2)) * 1.4; o.position.y = -EASE.in(u) * 0.5; Models.flash(o, 0);
    }
    // подборы; притягиваемое катушкой (p.pull) — нить от героя
    FX.threadsBegin();
    for (const p of R.pickups){
      if (p.pull && R.phase === 'play') FX.thread(hx, hy, p.x, p.y);
      let o = S.pmap.get(p.id);
      if (!o){ o = takePickup(p, R); S.pmap.set(p.id, o); }
      o.userData.seen = fr; o.userData.p = p;
      placePickup(o, p, R, vt);
    }
    FX.threadsEnd();
    for (const [id, o] of S.pmap){
      if (o.userData.seen === fr) continue;
      if (o.userData.goneAt === undefined) o.userData.goneAt = vt;
      if (o.userData.kind === 'xp'){   // ядро засчитало — жетон долетает и «впитывается» (вспышка у груди, всплеск полосы опыта)
        const ud = o.userData; if (ud.magAt === undefined){ ud.magAt = vt; ud.lx = o.position.x; ud.ly = -o.position.z; ud.dur = 0.14; }
        if (R.phase === 'dead' || xpFly(o, hx, hy, vt) || vt - ud.goneAt > 0.6){ if (R.phase !== 'dead' && typeof Juice !== 'undefined' && Juice.xpIn) Juice.xpIn(hx, hy); ud.goneAt = undefined; S.pmap.delete(id); releasePickup(o); }
        continue;
      }
      const u = (vt - o.userData.goneAt) / RCFG.PICK_FLY_S;
      const near = Math.hypot(o.position.x - hx, -o.position.z - hy) < CFG.PICK_R * 2.5;
      if (u >= 1 || !near || R.phase === 'dead'){ o.userData.goneAt = undefined; S.pmap.delete(id); releasePickup(o); continue; }
      const e = EASE.inBack(u, 1.2);   // ресурс и вещь: короткий замах и рывок к герою, уменьшаясь (не линейно)
      o.position.x = lerp(o.position.x, hx, e); o.position.z = lerp(o.position.z, -hy, e); o.position.y = lerp(o.position.y, 1.2, EASE.out(u));
      o.scale.setScalar((o.userData.baseScale || 1) * (1 - EASE.in(u) * 0.7));
    }
    // снаряды
    for (const sh of R.shots){
      let o = S.smap.get(sh.id);
      if (!o){ o = takeShot(sh); S.smap.set(sh.id, o); }
      o.userData.seen = fr;
      const x = ix(sh, alpha), y = iy(sh, alpha); o.position.set(x, sh.z !== undefined ? 0.05 + sh.z : (o.userData.h || 0.9), -y);
      if (sh.type === 'alarm'){
        // будильник: дуга полёта по z, после падения — круг звона радиуса r, пульсирует
        if (sh.phase === 'ring' && sh.r){
          if (!o.userData.ringM || o.userData.ringR !== sh.r){ if (o.userData.ringM) o.remove(o.userData.ringM); const rm = new THREE.Mesh(new THREE.RingGeometry(sh.r - 0.15, sh.r, 48), new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, depthWrite: false, side: THREE.DoubleSide })); rm.rotation.x = -Math.PI / 2; o.add(rm); o.userData.ringM = rm; o.userData.ringR = sh.r; }
          const rm = o.userData.ringM, sc = 1 / (o.scale.x || 1); rm.visible = true; rm.scale.setScalar(sc * (0.96 + 0.04 * Math.sin(vt * 10))); rm.position.y = 0.02 * sc; rm.material.opacity = 0.35 + 0.25 * Math.sin(vt * 10);
          o.rotation.set(0, 0, Math.sin(vt * 40) * 0.15);
        } else { if (o.userData.ringM) o.userData.ringM.visible = false; o.rotation.set(vt * 8, vt * 5, 0); }
      }
      if (sh.type === 'spark' && sh.chain && sh.chain.length){ if (!o.userData.path){ o.userData.path = FX.pathTake(); o.userData.path.m.material.color.setHex(0x9fe8ff); o.userData.path.m.material.opacity = 0.9; } FX.pathSet(o.userData.path, sh.chain, x, y, 1.0, 0.06); }
      if (sh.type === 'disc'){ o.rotation.y += dt * 22; FX.trailPush(o.userData.trail, x, 0.9, -y); FX.pathSet(o.userData.path, sh.path, x, y); }
      else if (sh.type !== 'alarm' && sh.vx !== undefined) o.rotation.y = Math.atan2(sh.vy, sh.vx);
      if (o.userData.h > 0.3) addShadow(x, y, 0.5);
    }
    for (const [id, o] of S.smap){ if (o.userData.seen === fr) continue; S.smap.delete(id); if (o.userData.trail) FX.trailFree(o.userData.trail), o.userData.trail = null; if (o.userData.path) FX.pathFree(o.userData.path), o.userData.path = null; give(o.userData.poolId, o); }
    // спящие группы: кольцо видно, пока в группе кто-то спит; центр — по спящим
    // тени подхода: у точки входа растут тёмные пятна, пока пачка не вошла (R.incoming ядра)
    for (const P of R.incoming || []){
      const k = Math.max(0, Math.min(1, 1 - (P.at - R.t) / 3));
      for (let i = 0; i < Math.min(P.n || 3, 8); i++){ const a = i * 2.4 + R.t * 0.6; addShadow(P.x + Math.cos(a) * (1 + k), P.y + Math.sin(a) * (1 + k), 0.4 + 0.9 * k); }
    }
    // тайники
    for (const st of S.stashes){
      const s = st.s, P = st.o.userData.parts;
      FX.setProgressRing(st.ring, s.opened ? 0 : s.progress);
      st.ring.visible = !s.opened; st.glow.visible = !s.opened;
      st.glow.material.opacity = 0.18 + 0.1 * Math.sin(vt * 3 + s.id);
      if (!P || !P.lid){
        // GLB-тайник без отдельной крышки: качается целиком — рывок на середине обыска и второй при открытии
        let a = 0;
        if (s.opened){ const u = vt - st.openAt; a = st.openAt < 0 ? 0 : u < 0.09 ? 0.14 : u < 0.3 ? 0.14 * (1 - (u - 0.09) / 0.21) - Math.sin((u - 0.09) / 0.21 * Math.PI) * 0.18 : 0; }
        else if (s.progress >= 0.5) a = 0.07 + Math.sin(vt * 40) * 0.02;
        st.o.rotation.z = a;
      }
      if (P && P.lid){
        let a = 0;
        if (s.opened){ const u = vt - st.openAt; a = st.openAt < 0 ? 1.9 : u < 0.09 ? 0.45 * EASE.out(u / 0.09) : 0.45 + 1.45 * EASE.back((u - 0.09) / 0.22, 2); }   // щелчок, затем распах с перелётом
        else if (s.progress >= 0.5){ a = 0.32 + Math.sin(vt * 40) * 0.03; }
        P.lid.rotation.z = a;
      }
      if (P && P.saw) P.saw.rotation.y += dt * (s.opened ? 0 : 2 + s.progress * 30);
      if (!s.opened && s.progress > 0 && !reducedMotion){ st.o.position.x = s.x + Math.sin(vt * 55) * 0.02 * s.progress; } else st.o.position.x = s.x;
    }
    // пикап
    syncTruck(R, vt, dt);
    flushShadows();
    // камера
    if (!S.extract){
      // отъезд при толпе и боссе: бодрствующие зомби в 7 м и бой с боссом расширяют обзор (возврат — так же плавно)
      let near = 0; for (const z of R.zombies) if (!z.idle && Math.abs(z.x - Hh.x) < 7 && Math.abs(z.y - Hh.y) < 7) near++;
      const boss = !!(R.boss && R.boss.state === 'fight');
      let wide = RCFG.VIEW_W + Math.min(RCFG.VIEW_W_CROWD, Math.max(0, near - 6) * 0.14) + (boss ? RCFG.VIEW_W_BOSS : 0);
      // §7: пока открываю тайник — обзор не сужается (держим прежнюю ширину)
      if (R.stashes && R.stashes.some(s => !s.opened && !s.gone && s.progress > 0)) wide = Math.max(wide, cam.vw || wide);
      // §7: отступаю от врага в замахе — камера смещается к середине между ним и героем и отъезжает, пока удар не прошёл
      let fx = hx, fy = hy, lvx = Hh.vx, lvy = Hh.vy, thr = null, td = 1e9;
      for (const z of R.zombies){ if (!z.windAt || z.idle) continue; const dx = z.x - Hh.x, dy = z.y - Hh.y, d = Math.hypot(dx, dy); if (d > RCFG.THREAT_KEEP_R || d < 0.3) continue; if (dx * Hh.vx + dy * Hh.vy < 0 && d < td){ td = d; thr = z; } }
      if (thr && !reducedMotion){ fx = hx + (thr.x - hx) * RCFG.THREAT_KEEP_K; fy = hy + (thr.y - hy) * RCFG.THREAT_KEEP_K; lvx *= 0.2; lvy *= 0.2; wide += RCFG.THREAT_KEEP_W; }
      follow(fx, fy, lvx, lvy, dt, MAPS[R.mapId], reducedMotion ? RCFG.VIEW_W : wide);
    }
    else follow(S.truck.position.x * 0.7 + hx * 0.3, -S.truck.position.z + 3, 0, 0, dt, null, reducedMotion ? RCFG.VIEW_W : RCFG.VIEW_W_EXTRACT);
    applyCamera(vt);
    fadeWalls(hx, hy);
    if (typeof Juice !== 'undefined') Juice.afterSync(R, vt, dt);   // сочность поверх поз: смерть зомби, прыжок опыта
  }
  // Пикап: заводится — габариты и балка загораются, мотор качает кузов, лучи режут толпу; уехал — вниз по дороге.
  function syncTruck(R, vt, dt){
    const T = R.truck, tr = S.truck, P = tr.userData.parts, ex = S.extract;
    FX.setZone(S.zone, T.progress, T.inZone, vt);
    S.zone.visible = !ex && (!S.v3 || T.state === 'parked');
    const on = T.inZone || !!ex, k = ex ? 1 : T.inZone ? Math.min(1, T.progress) : 0;
    if (P){
      for (const h of P.heads){ if (P.glbLights){ h.visible = on; continue; } h.material.color.setHex(on ? PAL.headOn : PAL.headOff); h.material.emissive.setHex(on ? 0xffe08a : 0); h.material.emissiveIntensity = on ? 1 : 0; }
      for (const t of P.tails){ if (P.glbLights){ t.visible = on; continue; } t.material.emissive.setHex(on ? 0xff2a10 : 0); t.material.emissiveIntensity = on ? 0.9 : 0; }
      const bar = k > 0.25; for (const l of P.barLamps || []){ if (P.glbLights){ l.visible = bar; continue; } l.material.color.setHex(bar ? PAL.headOn : PAL.headOff); l.material.emissive.setHex(bar ? 0xffe08a : 0); l.material.emissiveIntensity = bar ? 1.2 : 0; }
      // лучи фар — вперёд вдоль машины от фар (0.3.1: прежние конусы балки били в бок): вывоз — полные; погрузка — разгораются
      // с отсчётом; стоит и ждёт — слабые. В движении (отъезд, задний ход, вызов) лучи включает RaidX.truckSync.
      const parked = !S.v3 || R.truck.state === 'parked';
      setBeams(P, ex ? 1 : T.inZone ? 0.45 + 0.55 * Math.min(1, k) : parked ? 0.3 : 0);
      const rumble = reducedMotion ? 0 : (ex ? 0.015 : T.inZone ? 0.012 + k * 0.035 : 0);
      P.body.position.y = rumble ? Math.abs(Math.sin(vt * 23)) * rumble : 0; P.body.rotation.x = rumble ? Math.sin(vt * 17) * rumble * 1.2 : 0;
    }
    if (S.v3){
      // v0.3: пикап уезжает, возвращается, едет на вызов — положение и поворот считает raidx.js по R.truck
      const q = RaidX.truckSync(R, vt, dt, tr, S.zone, ex);
      if (q && q.vis) addShadow(q.x, q.y, q.alongY ? 2.6 : 5.4, q.alongY ? 5.4 : 2.6);
      if (q){ S.truckX = q.x; S.truckY = q.y; S.truckAlongY = q.alongY; }
    } else if (ex){
      const u = vt - ex.at - 0.3;                                   // хлопок двери → пауза → разгон вниз по дороге
      const d = u > 0 ? 0.5 * 7 * u * u : 0, ax = S.truckAlongY ? 0 : -d, ay = S.truckAlongY ? -d : 0;
      tr.position.set(S.truckX + ax, 0, -(S.truckY + ay));
      if (u > 0 && !reducedMotion && S.frame % 2 === 0) FX.burst(S.truckX + ax + (S.truckAlongY ? 0 : 2.7), 0.2, S.truckY + ay + (S.truckAlongY ? 2.7 : (S.frame % 4 - 1.5) * 0.4), 0xc9ad80, 1, 1.2);
      addShadow(S.truckX + ax, S.truckY + ay, S.truckAlongY ? 2.6 : 5.4, S.truckAlongY ? 5.4 : 2.6);
    } else { tr.position.set(S.truckX, 0, -S.truckY); addShadow(S.truckX, S.truckY, S.truckAlongY ? 2.6 : 5.4, S.truckAlongY ? 5.4 : 2.6); }
    if (P) fillCargo(P.cargo, R);
  }
  // лучи фар: k — сила 0..1 (0 — выключены); фары и габариты горят вместе с лучами
  function setBeams(P, k){
    if (!P || !P.beams) return;
    P.beams.visible = k > 0.01; for (const b of P.beams.children) b.material.opacity = 0.18 * k;
    if (k > 0.01) for (const h of P.heads){ if (P.glbLights) h.visible = true; else { h.material.color.setHex(PAL.headOn); h.material.emissive.setHex(0xffe08a); h.material.emissiveIntensity = 1; } }
  }
  function fillCargo(g, R){
    let wood = 0, metal = 0, item = null;
    for (const it of R.bag.items){ if (it.id === 'wood') wood += it.n; else if (it.id === 'metal') metal += it.n; else if (ITEMS[it.id] && ITEMS[it.id].uniq) item = it.id; }
    const key = wood + ',' + metal + ',' + item; if (g.userData.key === key) return; g.userData.key = key;
    removeAll(g, 0);
    if (!S.extract) return;  // в кузове груз появляется в момент погрузки
    for (let i = 0; i < Math.min(8, Math.ceil(wood / 2)); i++){ const m = Models.make('res_wood'); m.position.set(-0.4 + (i % 2) * 0.8, Math.floor(i / 2) * 0.12, 0.3); g.add(m); }
    for (let i = 0; i < Math.min(4, Math.ceil(metal / 2)); i++){ const m = Models.make('res_metal'); m.position.set(-0.5 + i * 0.35, 0, -0.45); g.add(m); }
    if (item){ const m = Models.make('item_' + item); m.position.set(0.3, 0.3, -0.3); g.add(m); }
  }

  const PICK_MODEL = { wood: 'res_wood', metal: 'res_metal', cloth: 'res_cloth', bolts: 'res_bolts', elec: 'res_elec' };
  const ITEM_MODEL = { key_firepost: 'item_key', nailgun: 'item_nailgun' };   // id вещи ядра → id модели, если не совпадает с item_<id>
  function takePickup(p, R){
    let id, o;
    if (p.kind === 'xp'){ id = 'xp'; o = take('xp'); o.userData.baseScale = 1; xpHalo(o); o.userData.magAt = undefined; o.userData.lx = p.x; o.userData.ly = p.y; o.userData.trailAt = 0; }
    else if (p.kind === 'res'){ id = PICK_MODEL[p.res] || 'res_wood'; o = take(id); o.userData.baseScale = p.loose ? 1.6 : 1.25; o.userData.glow = FX.glowTake(p.loose ? 2.2 : 1.4, 0xfff0b8); }
    else { id = ITEM_MODEL[p.item] || 'item_' + p.item; o = take(id); o.userData.baseScale = 1.6; o.userData.trueScale = p.item === 'disc' ? 1.5 : 1.2; o.userData.glow = FX.glowTake(1.9, 0xffd36b); o.userData.beam = FX.beamTake(); }
    o.userData.poolId = id; o.userData.kind = p.kind;
    // откуда выскочил: ближайший тайник
    let src = null, best = 3.2;
    for (const st of S.stashes){ const d = Math.hypot(st.s.x - p.x, st.s.y - p.y); if (d < best){ best = d; src = st.s; } }
    o.userData.src = (src && R.t - p.bornAt < 0.6 + (p.hoverUntil ? p.hoverUntil - p.bornAt : 0)) ? { x: src.x, y: src.y, ws: src.kind === 'workshop' } : null;
    o.userData.spin = (p.id * 0.77) % 6.28;
    return o;
  }
  // ореол опыта: спрайт с аддитивным свечением (общий материал), всегда лицом к камере
  let xpHaloMat = null;
  function xpHalo(o){
    if (o.userData.halo) return;
    if (!xpHaloMat){ const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 1, 32, 32, 31);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(170,240,255,0.85)'); gr.addColorStop(0.6, 'rgba(255,200,80,0.3)'); gr.addColorStop(1, 'rgba(255,200,80,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64); xpHaloMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); }
    const h = new THREE.Sprite(xpHaloMat); h.scale.setScalar(0.95); h.position.y = 0.42; h.renderOrder = 2; o.add(h); o.userData.halo = h;
  }
  // полёт опыта к герою (картинка поверх магнита ядра): жетон лежит RCFG.XP_LIE, затем «замах» назад (inBack) и рывок
  // с ускорением к груди героя по дуге, за ним хвост искр; ядро засчитывает раньше — картинка догоняет в ветке «подобран»
  function xpFly(o, hx, hy, vt){
    const ud = o.userData, u = Math.min(1, (vt - ud.magAt) / ud.dur), e = EASE.inBack(u, 1.4);
    const x = ud.lx + (hx - ud.lx) * e, y = ud.ly + (hy - ud.ly) * e, h = 0.15 * Math.sin(Math.PI * u) + 0.75 * EASE.in(u);
    o.position.set(x, h, -y); o.scale.setScalar((o.userData.baseScale || 1) * (1 - 0.45 * EASE.in(u)) * (1 + 0.25 * Math.sin(Math.PI * Math.min(1, u * 2.5))));
    if (ud.coin) ud.coin.rotation.y += 0.5;
    if (typeof Juice !== 'undefined' && Juice.xpTrail && vt - ud.trailAt > 0.025 && u > 0.15 && u < 1){ ud.trailAt = vt; Juice.xpTrail(x, 0.42 + h, y); }
    return u >= 1;
  }
  function releasePickup(o){
    if (o.userData.glow) FX.glowFree(o.userData.glow), o.userData.glow = null;
    if (o.userData.beam) FX.beamFree(o.userData.beam), o.userData.beam = null;
    give(o.userData.poolId, o);
  }
  // Подбор: выскакивает из тайника (доски — плоской стопкой по дуге, металл — тяжело, низко, с отскоком);
  // редкий дроп (p.hoverUntil ядра) подлетает над мастерской и висит в настоящем игровом размере, потом падает.
  function placePickup(o, p, R, vt){
    const age = R.t - p.bornAt, src = o.userData.src, bs = o.userData.baseScale || 1;
    let x = p.x, y = p.y, h = 0, sc = bs;
    if (p.hoverUntil && R.t < p.hoverUntil + 0.25){
      const up = 0.2, sx = src ? src.x : p.x, sy = src ? src.y : p.y;
      if (age < up){ const u = age / up; h = 2.3 * (1 - (1 - u) * (1 - u)); x = lerp(sx, p.x, u * 0.3); y = lerp(sy, p.y, u * 0.3); }
      else if (R.t < p.hoverUntil){ h = 2.3 + Math.sin(vt * 6) * 0.06; x = lerp(sx, p.x, 0.3); y = lerp(sy, p.y, 0.3); }
      else { const u = (R.t - p.hoverUntil) / 0.25; h = 2.3 * (1 - u * u); x = lerp(sx, p.x, 0.3 + 0.7 * u); y = lerp(sy, p.y, 0.3 + 0.7 * u); }
      sc = o.userData.trueScale || bs; o.rotation.set(R.t < p.hoverUntil ? 0.35 : 0, vt * 2.2, 0);
    } else if (src && age < RCFG.POP_S){
      const u = age / RCFG.POP_S, heavy = p.res === 'metal';
      x = lerp(src.x, p.x, EASE.out(u)); y = lerp(src.y, p.y, EASE.out(u));
      h = heavy ? (u < 0.7 ? Math.sin(u / 0.7 * Math.PI) * 0.8 : Math.sin((u - 0.7) / 0.3 * Math.PI) * 0.18) : Math.sin(u * Math.PI) * 1.5;
    }
    if (p.kind === 'xp'){
      const ud = o.userData, hx = ix(R.hero, 1), hy = iy(R.hero, 1);
      if (!p.mag){ ud.lx = x; ud.ly = y; }
      else if (ud.magAt === undefined && R.t - p.bornAt >= RCFG.XP_LIE){ ud.magAt = vt; ud.dur = Math.max(0.16, Math.min(0.36, Math.hypot(hx - ud.lx, hy - ud.ly) / CFG.MAGNET_SPEED * 1.6)); }
      if (ud.magAt !== undefined){ if (xpFly(o, hx, hy, vt)) o.scale.setScalar(0.0001); if (ud.halo) ud.halo.material.opacity = 1; return; }
      x = ud.lx; y = ud.ly; h += 0.06 * Math.sin(vt * 4 + ud.spin);
      if (ud.coin) ud.coin.rotation.y = 0.55 * Math.sin(vt * 3 + ud.spin);
      if (ud.halo) ud.halo.scale.setScalar(0.85 + 0.15 * Math.sin(vt * 6 + ud.spin));
    }
    else if (!p.hoverUntil || R.t >= p.hoverUntil + 0.25){ h += 0.1 + 0.05 * Math.sin(vt * 3 + o.userData.spin); o.rotation.set(0, o.userData.spin + (p.kind === 'item' ? vt * 1.3 : 0), 0); }
    o.position.set(x, h, -y); o.scale.setScalar(sc);
    if (o.userData.glow){ o.userData.glow.position.set(x, 0.02, -y); o.userData.glow.material.opacity = 0.35 + 0.15 * Math.sin(vt * 4 + o.userData.spin); }
    if (o.userData.beam){ o.userData.beam.position.set(x, 1.6, -y); o.userData.beam.material.opacity = 0.22 + 0.08 * Math.sin(vt * 5); }
    if (p.kind !== 'xp') addShadow(x, y, 0.9 - Math.min(0.5, h * 0.15));
  }
  const SHOT_MODEL = { disc: 'item_disc', alarm: 'item_alarm' };
  function takeShot(sh){
    const id = SHOT_MODEL[sh.type] || (sh.type === 'nail' ? 'fx_nail' : sh.type === 'spark' ? 'fx_spark' : 'fx_shot');
    let o;
    if (id.startsWith('fx_')){ const p = pools[id] || (pools[id] = []); o = p.pop() || FX.shotMesh(sh.type); if (!o.parent) poolG.add(o); o.visible = true; }
    else o = take(id);
    o.userData.poolId = id; o.userData.h = sh.type === 'alarm' ? 0.05 : sh.type === 'disc' ? 0.9 : 1.0;
    if (sh.type === 'alarm') o.scale.setScalar(1.6);
    if (typeof Game !== 'undefined' && Game.shot) Game.shot(sh.type);   // звук появления снаряда (гвоздь, искра, будильник; диск — по событию)
    if (sh.type === 'disc'){ o.scale.setScalar(1.5); o.userData.trail = FX.trailTake(0xfff6d8); o.userData.path = FX.pathTake(); }
    return o;
  }

  // --- тени-кляксы ---
  function addShadow(x, y, d, d2){
    if (shadowN >= MAXSH) return;
    dummy.position.set(x, 0.03, -y); dummy.rotation.set(-Math.PI / 2, 0, 0); dummy.scale.set(d2 ? d : d, d2 || d, 1); dummy.updateMatrix();
    shadows.setMatrixAt(shadowN++, dummy.matrix);
  }
  function flushShadows(){ shadows.count = shadowN; shadows.instanceMatrix.needsUpdate = true; }

  // --- камера ---
  // Камера: цель — герой с упреждением по скорости и сдвигом вглубь; vw — ширина обзора в метрах (рейд/ферма/отъезд).
  // При cam.ready = false (новая сцена, ручной прогон drive) камера встаёт на цель сразу, без догоняния.
  function follow(hx, hy, vx, vy, dt, map, vw){
    vw = vw || RCFG.VIEW_W;
    // упреждение по ходу: копится и уходит плавно (ease-out), а не прыгает за вектором скорости
    const lk = cam.ready ? 1 - Math.exp(-dt * RCFG.LEAD_RATE) : 1;
    cam.lx = (cam.lx || 0) + (vx * RCFG.LEAD - (cam.lx || 0)) * lk; cam.ly = (cam.ly || 0) + (vy * RCFG.LEAD - (cam.ly || 0)) * lk;
    let gx = hx + cam.lx, gy = hy + cam.ly + RCFG.AHEAD;
    if (map){ const m = Math.min(map.w / 2, vw / 2 - RCFG.EDGE_SLACK); gx = Math.max(m, Math.min(map.w - m, gx)); }
    if (!cam.ready){ cam.x = gx; cam.y = gy; cam.vw = vw; cam.ready = true; }
    const k = 1 - Math.exp(-dt * RCFG.FOLLOW); cam.x += (gx - cam.x) * k; cam.y += (gy - cam.y) * k;
    cam.vw = (cam.vw || vw) + (vw - (cam.vw || vw)) * (1 - Math.exp(-dt * RCFG.VIEW_W_RATE));
  }
  function snapCamera(){ cam.ready = false; }
  function shake(dx, dy){
    if (reducedMotion) return;
    cam.shakeX = dx; cam.shakeY = dy; cam.shakeAt = performance.now(); cam.shakeDur = RCFG.SHAKE_MS;
  }
  function applyCamera(){
    const pitch = RCFG.PITCH * Math.PI / 180, vf = RCFG.FOV * Math.PI / 180;
    const hf = Math.atan(Math.tan(vf / 2) * camera.aspect);
    const dist = ((cam.vw || RCFG.VIEW_W) / 2) / Math.tan(hf);
    let sx = 0, sy = 0;
    if (cam.shakeAt > 0){ const u = (performance.now() - cam.shakeAt) / cam.shakeDur; if (u < 1){ const a = Math.sin(u * Math.PI * 3) * (1 - u) * RCFG.SHAKE; sx = cam.shakeX * a; sy = cam.shakeY * a; } else cam.shakeAt = -1; }
    // герой не в центре, а ниже: сдвигаем точку взгляда вглубь на долю видимой высоты
    const off = (RCFG.HERO_SCREEN - 0.5) * 2 * Math.tan(vf / 2) * dist / Math.sin(pitch);
    const tx = cam.x + sx, ty = cam.y + sy + off;
    camera.position.set(tx, Math.sin(pitch) * dist, -ty + Math.cos(pitch) * dist);
    camera.lookAt(tx, 0, -ty);
    camera.far = dist + 80; camera.near = Math.max(1, dist - 40); camera.updateProjectionMatrix();
  }
  // Гашение препятствия между камерой и героем: стена ближе к камере по y и перекрывает героя по x.
  function fadeWalls(hx, hy){
    const pitch = RCFG.PITCH * Math.PI / 180;
    for (const W of S.walls){
      const w = W.w, reach = W.h / Math.tan(pitch) + 0.9;
      const hide = hx > w.x - 1.0 && hx < w.x + w.w + 1.0 && hy > w.y && hy - (w.y + w.h) < reach && hy - w.y > 0.3 && !(hy < w.y + w.h && (hx < w.x || hx > w.x + w.w));
      const goal = hide ? RCFG.FADE_OPACITY : 1;
      W.fade += (goal - W.fade) * 0.25;
      for (const m of W.mats){ m.opacity = W.fade; m.depthWrite = W.fade > 0.95; }
    }
  }

  // --- события ядра → картинка ---
  function onRaidEvent(e, R, vt){
    const H = R.hero;
    switch (e.type){
      case 'hit': {
        const o = S.zmap.get(e.id); if (o && e.kill) o.userData.killed = true; if (o) o.userData.hitHeavy = !!e.heavy;
        FX.spark(e.x, 1.1, e.y, e.heavy);
        FX.burst(e.x, 1.0, e.y, e.kill ? 0x6f8a5a : 0x9fb08a, e.kill ? 10 : 4, e.heavy ? 5 : 3.2);
        if (e.kill) FX.burst(e.x, 0.3, e.y, 0xc9ad80, 6, 2);
        break;
      }
      case 'swing': {
        // вариант взмаха детерминирован номером удара (H.swings): у биты — по счёту обычных ударов (сильный — отдельный),
        // у топора — три широких по кругу, добивание (execs) — свой удар сверху
        if (e.weapon === 'axe'){ S.swingVar = ((H.swings || 1) - 1) % 3; S.swingExec = !!e.execs; S.swingHeavy = false; }
        else { const every = Math.max(2, CFG.BAT_HEAVY_EVERY + ((R.mods && R.mods.heavyEvery) || 0)), n = (H.swings || 1) - Math.floor((H.swings || 1) / every); S.swingVar = (n - 1 + 400) % 4; S.swingExec = false; S.swingHeavy = !!e.heavy; }
        FX.swingArc(H.x, H.y, e.aim, e.heavy, e.hits > 0, e.heavy || e.weapon === 'axe' ? -1 : S.swingVar);
        if (e.heavy && e.hits > 0) shake(Math.cos(e.aim), -Math.sin(e.aim)); break;
      }
      case 'windup': if (e.weapon === 'axe') S.windVar = (H.swings || 0) % 3; break;
      case 'heroHurt': FX.burst(H.x, 1.1, H.y, 0xe0533d, 5, 3); break;
      case 'pickup': if (e.kind !== 'xp') FX.ring(H.x, H.y, e.kind === 'item' ? 0xffd36b : 0xfff0c8, 0.6, 2.2, 0.35); break;
      case 'levelup': FX.ring(H.x, H.y, PAL.xp, 0.5, 4, 0.6); break;
      case 'stashOpen': {
        const st = S.stashes.find(q => q.s.id === e.id); if (st) st.openAt = vt;
        const s = st ? st.s : { x: H.x, y: H.y };
        FX.burst(s.x, 0.8, s.y, e.res === 'metal' ? 0xb8c0c8 : PAL.woodLight, 14, 4);
        FX.ring(s.x, s.y, e.uniq ? 0xffd36b : PAL.ring, 0.8, e.uniq ? 5 : 3, 0.5);
        break;
      }
      case 'stashStart': break;
      case 'ration': FX.ring(H.x, H.y, 0x7fd36b, 0.5, 2.5, 0.5); break;
      case 'spawn': FX.burst(e.x, 0.3, e.y, 0x6b5a46, e.kind === 'loader' ? 14 : 5, 1.6); break;
      case 'extract': S.extract = { at: vt }; S.hero.visible = false; S.truck.userData.parts && (S.truck.userData.parts.cargo.userData.key = null); break;
      case 'death': S.death = vt; FX.burst(H.x, 0.8, H.y, 0xe0533d, 16, 4); break;
      case 'shove': { FX.burst(e.x, 0.3, e.y, 0xc9ad80, 5, 1.8); const o = S.zmap.get(e.id); if (o) o.userData.shoveAt = vt; break; }
      case 'warn': FX.ring(e.x, e.y, PAL.threat, 1, 4, 0.9); break;
      case 'discCatch': FX.ring(H.x, H.y, 0xfff6d8, 0.4, 1.4, 0.25); break;
      case 'discReturn': FX.burst(e.x, 0.9, e.y, 0xffffff, 4, 2.5); break;
      case 'drop': FX.burst(e.x, 0.3, e.y, 0xc9ad80, 5, 1.5); break;
      case 'bounce': FX.spark(e.x, 0.9, e.y, false); break;
      case 'spark': FX.zap([[e.x, e.y], [e.tx, e.ty]], 0.18); break;
      case 'alarmRing': FX.ring(e.x, e.y, 0xff9a3c, 0.5, e.r || 6, 0.6); break;
      case 'loot': FX.ring(e.x, e.y, e.item ? 0xffd36b : PAL.ring, 0.6, 3, 0.5); break;
      default: break;
    }
  }
  function stashHalf(id){ const st = S.stashes.find(q => q.s.id === id); return st; }

  // --- проекция для HUD: мировая точка → пиксели кадра ---
  function project(x, y, h){
    V3.set(x, h || 0, -y).project(camera);
    return { sx: (V3.x + 1) / 2 * W, sy: (1 - V3.y) / 2 * H, on: Math.abs(V3.x) <= 1 && Math.abs(V3.y) <= 1 && V3.z < 1, nx: V3.x, ny: V3.y, z: V3.z };
  }
  function render(){ renderer.render(scene, camera); }
  function size(){ return { w: W, h: H }; }

  // --- ферма: двор по эталонному кадру art/key_farm_390.jpg ---
  // Забор, ворота сверху и дорога за ними; сарай слева вверху; верстак в центре; грядки слева; пикап справа; склад —
  // пять куч справа внизу (высота по числу на складе); рация внизу по центру; задний двор справа за забором x = w0:
  // после стройки yard2 забор отъезжает до w1, там стенд и лаборатория. Владелец раздела — «База-оболочка».
  const FS = { sites: {}, piles: {}, beds: [], bench: null, hung: {}, truck: null, gate: null, hero: null, fades: [], back: null, radio: null };
  const FCFG = {
    RISE_H: 1.3,         // с какой глубины поднимается готовая постройка, м
    FENCE_STEP: 1.5,     // шаг столбов забора, м
    JUNK_SINK_S: 0.5,    // мусор за забором уходит в землю, когда забор проезжает, с
    RADIO_BLINK: 2.2,    // мигание лампы рации в эфире, Гц
    RADIO_GLB: true,     // GLB «radio» (ящик, наушники, мачта); false — своя заглушка-примитив с мачтой
  };
  function wood(w, h, d, c, p, r){ return Models.mesh(Models.box(w, h, d), c || PAL.wood, p, r); }
  function tree(x, y, s){
    const g = new THREE.Group(); g.add(Models.mesh(Models.cyl(0.22, 0.3, 1.6, 8), 0x7a5232, [0, 0.8, 0]));
    g.add(Models.mesh(Models.sph(1.2, 9), 0x7fa040, [0, 2.2, 0])); g.add(Models.mesh(Models.sph(0.9, 9), 0x93b24c, [0.5, 2.8, 0.3]));
    g.position.set(x, 0, -y); g.scale.setScalar(s || 1); return g;
  }
  function bush(x, y, s, c){ const g = new THREE.Group(); g.add(Models.mesh(Models.sph(0.6, 8), c || 0x6f9a3a, [0, 0.35, 0])); g.add(Models.mesh(Models.sph(0.45, 8), 0x86ad48, [0.45, 0.3, 0.2])); g.position.set(x, 0, -y); g.scale.setScalar(s || 1); return g; }
  // грядка / рамка: бортик из досок w×h (м); soil — есть ли земля внутри
  function bedFrame(w, h, soil, c){
    const g = new THREE.Group();
    if (soil) g.add(Models.mesh(Models.box(w - 0.1, 0.22, h - 0.1), PAL.soil, [0, 0.11, 0]));
    for (const z of [h / 2, -h / 2]) g.add(wood(w + 0.12, 0.3, 0.12, c, [0, 0.15, z]));
    for (const x of [w / 2, -w / 2]) g.add(wood(0.12, 0.3, h, c, [x, 0.15, 0]));
    return g;
  }
  // --- модели ресурсов и деталей двора (заглушки, пока нет GLB): общие для перелётов и куч ---
  const RESC = { cloth: [0x5f87a8, 0x7fa3c0], bolts: [0x8d949b, 0xc8ced4], elec: [0xc7773d, 0x3a3a3a] };
  function farmModel(id){
    if (id === 'wood' || id === 'metal') return Models.make('res_' + id);
    if (window.Assets && Assets.has && Assets.has('res_' + id)) return Models.make('res_' + id);
    if (window.Assets && Assets.has && Assets.has('item_' + id)) return Models.make('item_' + id);
    if (id === 'disc' || id === 'coil' || id === 'axe' || id === 'nailer') return Models.make('item_' + id);
    const g = new THREE.Group(), M_ = Models;
    if (id === 'cloth'){ g.add(M_.mesh(M_.cyl(0.17, 0.17, 0.7, 10), RESC.cloth[0], [0, 0.17, 0], [0, 0, Math.PI / 2])); g.add(M_.mesh(M_.cyl(0.18, 0.18, 0.08, 10), 0xd9c08a, [0.2, 0.17, 0], [0, 0, Math.PI / 2])); g.add(M_.mesh(M_.cyl(0.18, 0.18, 0.08, 10), 0xd9c08a, [-0.2, 0.17, 0], [0, 0, Math.PI / 2])); }
    else if (id === 'bolts'){ g.add(M_.mesh(M_.cyl(0.14, 0.14, 0.1, 6), RESC.bolts[1], [0, 0.05, 0])); g.add(M_.mesh(M_.cyl(0.05, 0.05, 0.36, 8), RESC.bolts[0], [0.05, 0.12, 0.12], [1.2, 0, 0.3])); g.add(M_.mesh(M_.cyl(0.11, 0.11, 0.09, 6), RESC.bolts[0], [-0.15, 0.05, -0.1])); }
    else if (id === 'elec'){ g.add(M_.mesh(M_.cyl(0.16, 0.16, 0.22, 12), RESC.elec[0], [0, 0.2, 0], [Math.PI / 2, 0, 0])); for (const z of [0.12, -0.12]) g.add(M_.mesh(M_.cyl(0.24, 0.24, 0.04, 12), 0x8a5a32, [0, 0.24, z], [Math.PI / 2, 0, 0])); }
    else if (id === 'pneumo'){ g.add(M_.mesh(M_.box(0.5, 0.32, 0.34), 0x3d6a4a, [0, 0.16, 0])); g.add(M_.mesh(M_.cyl(0.08, 0.08, 0.3, 8), PAL.chrome, [0.18, 0.42, 0])); g.add(M_.mesh(M_.cyl(0.06, 0.06, 0.08, 8), 0xd4503a, [-0.12, 0.36, 0.08])); }
    else if (id === 'axehead'){ g.add(M_.mesh(M_.box(0.08, 0.9, 0.08), 0x8a5a32, [0, 0.45, 0])); g.add(M_.mesh(M_.box(0.36, 0.22, 0.05), 0xd4503a, [0.16, 0.82, 0])); g.add(M_.mesh(M_.box(0.08, 0.24, 0.05), 0xe8eef2, [0.36, 0.82, 0])); }
    else if (id === 'key_firepost'){ g.add(M_.mesh(M_.tor(0.12, 0.035), 0xd8b84a, [0, 0.14, 0])); g.add(M_.mesh(M_.box(0.34, 0.05, 0.05), 0xd8b84a, [0.28, 0.14, 0])); g.add(M_.mesh(M_.box(0.05, 0.1, 0.05), 0xd8b84a, [0.4, 0.08, 0])); g.add(M_.mesh(M_.box(0.12, 0.08, 0.02), 0xc43c32, [-0.1, 0.02, 0])); }
    else if (id === 'freqlog'){ g.add(M_.mesh(M_.box(0.42, 0.08, 0.3), 0x6a5a8a, [0, 0.04, 0])); g.add(M_.mesh(M_.box(0.38, 0.03, 0.27), 0xefe4c8, [0, 0.09, 0])); }
    else g.add(M_.mesh(M_.box(0.4, 0.4, 0.4), 0xd04cc0, [0, 0.2, 0]));
    return g;
  }
  // модель для перелёта во дворе: свой пул 'ff_<id>' (в общих пулах Models таких заглушек нет)
  function farmFlyId(id){
    if (id === 'wood' || id === 'metal') return 'res_' + id;
    const key = 'ff_' + id, pool = pools[key] || (pools[key] = []);
    if (!pool.seeded){ pool.seeded = true; const n = RES[id] ? 40 : 4; for (let i = pool.length; i < n; i++){ const o = farmModel(id); o.visible = false; poolG.add(o); pool.push(o); } }
    return key;
  }
  // забор 0.3.2: неровный — столбы чуть вкось и разной высоты, шаг гуляет, жерди провисают, местами одной нет;
  // gap — разрыв под ворота { x, w }. Столбы отходят от линии не больше 0,13 м: граница столкновений та же.
  const fenceM = () => FS.fenceM || (FS.fenceM = new THREE.MeshLambertMaterial({ color: 0xc08a52 }));
  const fenceM2 = () => FS.fenceM2 || (FS.fenceM2 = new THREE.MeshLambertMaterial({ color: 0xa8743f }));
  function fenceLine(x0, y0, x1, y1, gap, seed){
    const g = new THREE.Group(), len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / FCFG.FENCE_STEP)), rnd = mulberry32(seed || (Math.round(x0 * 7 + y0 * 13 + x1 * 17 + y1 * 19) + 3));
    const ux = (x1 - x0) / len, uy = (y1 - y0) / len, pts = [];
    for (let i = 0; i <= n; i++){
      const t = i / n + (i > 0 && i < n ? (rnd() - 0.5) * 0.3 / n : 0), off = (rnd() - 0.5) * 0.26;
      const x = x0 + (x1 - x0) * t - uy * off, y = y0 + (y1 - y0) * t + ux * off;
      pts.push({ x, y, h: 1.0 + rnd() * 0.32, tx: (rnd() - 0.5) * 0.16, tz: (rnd() - 0.5) * 0.16, skip: !!(gap && Math.abs(x - gap.x) < gap.w), m: rnd() < 0.3 ? fenceM2() : fenceM() });
    }
    const post = Models.box(0.2, 1, 0.2), rail = Models.box(1, 0.11, 0.075);
    for (const p of pts){ if (p.skip) continue; const m = new THREE.Mesh(post, p.m); m.scale.y = p.h; m.position.set(p.x, p.h / 2, -p.y); m.rotation.set(p.tx, 0, p.tz); g.add(m); }
    for (let i = 0; i < n; i++){
      const a = pts[i], b = pts[i + 1]; if (a.skip || b.skip) continue;
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
      for (const [k, hh] of [[0, 0.42], [1, 0.84]]){
        if (rnd() < 0.07) continue;                                  // жерди нет — выпала
        const r = new THREE.Mesh(rail, k ? fenceM() : a.m), sag = (rnd() - 0.4) * 0.12;
        r.scale.x = l + 0.12; r.position.set((a.x + b.x) / 2, hh + sag, -(a.y + b.y) / 2); r.rotation.set(0, Math.atan2(dy, dx), (rnd() - 0.5) * 0.09); g.add(r);
      }
    }
    return g;
  }
  // плоские пятна и ленты земли (лежат в XZ, без поворота — масштаб по y их не плющит)
  const flatM = {};
  const flatMat = c => flatM[c] || (flatM[c] = Object.assign(new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }), { userData: { shared: true } }));
  function blob(rx, ry, c, x, y, h, seed){
    const rnd = mulberry32(seed || 1), N = 20, pos = [0, 0, 0], idx = [];
    for (let i = 0; i < N; i++){ const a = i / N * Math.PI * 2, j = 0.78 + rnd() * 0.36; pos.push(Math.cos(a) * rx * j, 0, -Math.sin(a) * ry * j); }
    for (let i = 1; i <= N; i++) idx.push(0, i, i % N + 1);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    const m = new THREE.Mesh(geo, flatMat(c)); m.position.set(x, h || 0.004, -y); m.rotation.y = rnd() * 6.28; m.userData.ownGeo = true; return m;
  }
  // лента по ломаной (сглаживается Катмулл-Ромом): тропинка или колея; ширина гуляет, края неровные
  function ribbon(pts, w, c, h, seed){
    if (pts.length < 2) return null;
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, -p[1])), false, 'centripetal');
    const L = curve.getLength(), n = Math.max(6, Math.round(L / 0.3)), rnd = mulberry32(seed || 5), pos = [], idx = [];
    for (let i = 0; i <= n; i++){
      const t = i / n, p = curve.getPointAt(t), tg = curve.getTangentAt(t), nx = -tg.z, nz = tg.x;
      const ww = w / 2 * (0.85 + 0.22 * Math.sin(t * L * 0.9 + (seed || 0)) + (rnd() - 0.5) * 0.18), wl = ww * (0.9 + rnd() * 0.2), wr = ww * (0.9 + rnd() * 0.2);
      pos.push(p.x + nx * wl, 0, p.z + nz * wl, p.x - nx * wr, 0, p.z - nz * wr);
      if (i < n){ const a = 2 * i; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    const m = new THREE.Mesh(geo, flatMat(c)); m.position.y = h || 0.008; m.userData.ownGeo = true; return m;
  }
  // реквизит двора по FARM.props: { kind, x, y, rot, s, c, tilt, x2, y2 } → группа в точке; верёвка с бельём качается
  function prop(p){
    const g = new THREE.Group(), M_ = Models, s = p.s || 1;
    if (p.kind === 'barrel'){ const b = new THREE.Group(); b.add(M_.mesh(M_.cyl(0.38, 0.36, 0.95, 12), p.c || 0x5f87a8, [0, 0.48, 0])); for (const hh of [0.18, 0.78]) b.add(M_.mesh(M_.cyl(0.395, 0.395, 0.06, 12), 0x3a3a3a, [0, hh, 0])); b.add(M_.mesh(M_.cyl(0.33, 0.33, 0.02, 12), 0x2b2219, [0, 0.955, 0])); b.rotation.z = p.tilt || 0; g.add(b); }
    else if (p.kind === 'crates'){ g.add(wood(0.9, 0.85, 0.9, 0xb07a45, [0, 0.43, 0])); for (const yy of [0.2, 0.62]) g.add(wood(0.94, 0.08, 0.94, PAL.woodDark, [0, yy, 0])); g.add(wood(0.62, 0.55, 0.62, 0xc4904f, [0.06, 1.13, 0.04], [0, 0.5, 0])); g.add(wood(0.66, 0.07, 0.66, PAL.woodDark, [0.06, 1.0, 0.04], [0, 0.5, 0])); }
    else if (p.kind === 'crate'){ g.add(wood(0.8 * s, 0.7 * s, 0.8 * s, 0xb98a50, [0, 0.35 * s, 0])); g.add(wood(0.84 * s, 0.07, 0.1, PAL.woodDark, [0, 0.36 * s, 0.36 * s], [0, 0, 0.7])); }
    else if (p.kind === 'woodpile'){ for (let i = 0; i < 18; i++){ const row = Math.floor(i / 6), k = i % 6; g.add(M_.mesh(M_.cyl(0.15, 0.15, 0.62, 8), i % 3 ? 0x9c6a3a : 0xb07a45, [((row % 2) * 0.07) - 0.03, 0.16 + row * 0.27, -1.05 + k * 0.4 + row * 0.04], [0, 0, Math.PI / 2])); } for (const z of [-1.25, 1.25]) g.add(wood(0.1, 1.05, 0.1, PAL.woodDark, [0.25, 0.52, z])); g.add(wood(0.9, 0.06, 2.8, 0x6c6158, [0, 1.08, 0], [0, 0, 0.2])); }
    else if (p.kind === 'tires'){ for (let i = 0; i < 2; i++) g.add(M_.mesh(M_.tor(0.32, 0.13), 0x2b2b2d, [i * 0.08, 0.13 + i * 0.25, 0], [Math.PI / 2, 0, 0])); }
    else if (p.kind === 'line'){
      const dx = p.x2 - p.x, dy = p.y2 - p.y, l = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      for (const t of [0, 1]){ const x = t * l; g.add(wood(0.1, 1.95, 0.1, PAL.woodDark, [x, 0.97, 0])); g.add(wood(0.5, 0.08, 0.08, PAL.woodDark, [x, 1.85, 0], [0, Math.PI / 2, 0])); }
      const rope = Models.mesh(Models.box(1, 0.025, 0.025), 0xe8e0c8, [l / 2, 1.82, 0], null); rope.scale.x = l; g.add(rope);
      const cloths = []; [0x5f87a8, 0xe9e2cf, 0xc4563c, 0xd9b44a, 0x7fa3c0].forEach((c, i) => { const pv = new THREE.Group(); pv.position.set(0.5 + i * (l - 1) / 4, 1.82, 0); const w = 0.42 + (i % 2) * 0.16, hh = 0.5 + (i % 3) * 0.14; pv.add(Models.mesh(Models.box(w, hh, 0.03), c, [0, -hh / 2, 0])); g.add(pv); cloths.push(pv); });
      g.position.set(p.x, 0, -p.y); g.rotation.y = a; g.userData.cloths = cloths; (FS.cloths || (FS.cloths = [])).push(...cloths); return g;
    }
    else if (p.kind === 'bucket'){ g.add(Models.mesh(Models.cyl(0.17, 0.13, 0.3, 10), 0x9aa4ad, [0, 0.15, 0])); g.add(Models.mesh(Models.tor(0.15, 0.012), 0x5f6870, [0, 0.33, 0], [0, 0, Math.PI / 2])); }
    else if (p.kind === 'can'){ g.add(Models.mesh(Models.cyl(0.15, 0.17, 0.32, 10), 0x5a8f5a, [0, 0.16, 0])); g.add(Models.mesh(Models.cyl(0.03, 0.04, 0.4, 6), 0x5a8f5a, [0.24, 0.3, 0], [0, 0, -0.9])); }
    else if (p.kind === 'sacks'){ for (const [r, c, q, sc] of [[0.36, 0xc9b48a, [0, 0.28, -0.18], [1, 0.8, 0.85]], [0.33, 0xb8a274, [0.05, 0.27, 0.3], [0.95, 0.78, 0.85]], [0.3, 0xd2bf95, [0.02, 0.68, 0.05], [1, 0.7, 0.9]]]){ const m = Models.mesh(Models.sph(r, 9), c, q); m.scale.set(...sc); g.add(m); } }
    else if (p.kind === 'bush'){ g.add(bush(0, 0, s, p.c)); }
    else if (p.kind === 'stone'){ const a = Models.mesh(Models.sph(0.32, 7), 0x8f8a80, [0, 0.08, 0]), b = Models.mesh(Models.sph(0.2, 6), 0xa39d92, [0.28 * s, 0.05, 0.1]); a.scale.set(s * 1.2, s * 0.55, s); b.scale.set(s, s * 0.5, s); g.add(a, b); }
    else if (p.kind === 'stump'){ g.add(Models.mesh(Models.cyl(0.4, 0.45, 0.5, 10), 0x8a5a32, [0, 0.25, 0])); g.add(wood(0.06, 0.7, 0.06, 0x7a5232, [0.1, 0.75, 0], [0, 0, 0.5])); g.add(Models.mesh(Models.box(0.26, 0.16, 0.05), 0x8d949b, [0.27, 1.02, 0], [0, 0, 0.5])); }
    else if (p.kind === 'logs'){ for (let i = 0; i < 7; i++) g.add(Models.mesh(Models.cyl(0.14, 0.14, 1.1, 8), i % 2 ? 0x9c6a3a : 0xb07a45, [(i % 4) * 0.3 - 0.45, 0.14 + Math.floor(i / 4) * 0.26, 0], [Math.PI / 2, 0, 0])); }
    g.position.set(p.x, 0, -p.y); g.rotation.y = p.rot || 0; return g;
  }
  // трава пучками: одна InstancedMesh на двор (дёшево)
  function tufts(list){
    const geo = new THREE.ConeGeometry(0.09, 0.34, 4); geo.translate(0, 0.17, 0);
    const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0x8fb04f }), list.length * 3), d = new THREE.Object3D(); let n = 0;
    for (const [x, y, s] of list) for (let k = 0; k < 3; k++){ d.position.set(x + (k - 1) * 0.09, 0, -y + (k % 2) * 0.07); d.rotation.set((k - 1) * 0.35, k, (k - 1) * 0.25); d.scale.setScalar(s * (0.8 + k * 0.15)); d.updateMatrix(); im.setMatrixAt(n++, d.matrix); }
    im.count = n; im.userData.ownGeo = true; return im;
  }
  // GLB по id, если есть (размер в метрах — из манифеста, лицом к камере); иначе заглушка
  const hasGlb = id => !!(window.Assets && Assets.has && Assets.has(id));
  function glbOr(id, w, d, stub){
    if (!hasGlb(id)) return stub();
    const o = Models.make(id), g = new THREE.Group(); o.rotation.y = -Math.PI / 2; g.add(o); g.userData.glb = true; return g;
  }
  // --- постройки двора (заглушки с читаемым силуэтом) ---
  function radioModel(){
    // GLB: вся модель — «мачта» (сломана — завалена набок и потемнела), сверху наша лампа эфира
    if (FCFG.RADIO_GLB && hasGlb('radio')){
      const g = new THREE.Group(), tilt = new THREE.Group(), o = Models.make('radio'); o.rotation.y = -Math.PI / 2; tilt.add(o); g.add(tilt);
      const mats = []; o.traverse(m => { if (m.isMesh && m.material && m.material.color) mats.push([m.material, m.material.color.clone()]); });
      const bulb = Models.mesh(Models.sph(0.11, 8), 0x8a3a30, [0, 2.4, 0], null, { emissive: 0x000000 }); tilt.add(bulb);
      g.userData.parts = { mast: tilt, lamp: bulb, bulb, box: o, glb: true, mats };
      return g;
    }
    // заглушка: стол, ящик рации, мачта антенны с растяжкой; parts.mast/lamp/bulb — для поломки, ремонта и эфира
    const g = new THREE.Group();
    g.add(wood(1.6, 0.1, 0.9, PAL.wood, [0, 0.8, 0])); for (const [x, z] of [[0.7, 0.35], [-0.7, 0.35], [0.7, -0.35], [-0.7, -0.35]]) g.add(wood(0.09, 0.8, 0.09, PAL.woodDark, [x, 0.4, z]));
    const box = Models.mesh(Models.box(0.8, 0.46, 0.44), 0x7d8a6a, [-0.2, 1.08, 0]); g.add(box);
    g.add(Models.mesh(Models.box(0.6, 0.26, 0.02), 0x2b2219, [-0.2, 1.1, 0.23]));
    g.add(Models.mesh(Models.cyl(0.07, 0.07, 0.05, 10), 0xd9d2b0, [-0.38, 1.1, 0.25], [Math.PI / 2, 0, 0])); g.add(Models.mesh(Models.cyl(0.07, 0.07, 0.05, 10), 0xd9d2b0, [-0.02, 1.1, 0.25], [Math.PI / 2, 0, 0]));
    const lamp = Models.mesh(Models.sph(0.07, 8), 0x55554a, [0.12, 1.25, 0.2], null, { emissive: 0x000000 }); g.add(lamp);
    g.add(Models.mesh(Models.box(0.18, 0.12, 0.14), 0x2b2219, [0.45, 0.92, 0.12]));   // трубка
    const mast = new THREE.Group(); mast.position.set(0.55, 0.85, -0.25); g.add(mast);
    mast.add(Models.mesh(Models.cyl(0.05, 0.07, 2.4, 6), PAL.chrome, [0, 1.2, 0]));
    for (const hh of [0.8, 1.5, 2.1]) mast.add(Models.mesh(Models.box(0.36 - hh * 0.08, 0.03, 0.03), PAL.chrome, [0, hh, 0]));
    const bulb = Models.mesh(Models.sph(0.12, 8), 0x8a3a30, [0, 2.45, 0], null, { emissive: 0x000000 }); mast.add(bulb);
    g.userData.parts = { mast, lamp, bulb, box };
    return g;
  }
  function standModel(){
    // стенд-щит с крюками: на нём висит то, что собрано (обновляется по M)
    const g = new THREE.Group();
    g.add(wood(2.5, 1.9, 0.12, 0xb07a45, [0, 1.15, -0.25])); for (const x of [-1.2, 1.2]) g.add(wood(0.14, 2.2, 0.14, PAL.woodDark, [x, 1.1, -0.2]));
    g.add(wood(2.6, 0.12, 0.5, PAL.woodDark, [0, 0.5, 0.05])); g.add(wood(2.7, 0.14, 0.22, 0x8a5a32, [0, 2.15, -0.22]));
    for (const x of [-0.8, 0, 0.8]) for (const hh of [1.5, 0.95]) g.add(Models.mesh(Models.cyl(0.03, 0.03, 0.18, 6), PAL.chrome, [x, hh, -0.12], [Math.PI / 2, 0, 0]));
    const hang = new THREE.Group(); g.add(hang); g.userData.hang = hang;
    g.add(Models.mesh(Models.box(0.4, 0.3, 0.3), 0xa8452f, [0.9, 0.7, 0.12]));   // ящик с напильниками
    return g;
  }
  function labModel(){
    // будка-лаборатория: стол с колбами под навесом, бочка, труба с паром
    const g = new THREE.Group();
    g.add(wood(3.0, 0.12, 2.2, 0x9c8a6a, [0, 0.06, 0]));
    for (const [x, z] of [[1.4, 1.0], [-1.4, 1.0], [1.4, -1.0], [-1.4, -1.0]]) g.add(wood(0.12, 2.2, 0.12, PAL.woodDark, [x, 1.1, z]));
    g.add(Models.mesh(Models.box(3.3, 0.12, 2.5), 0x5a7d66, [0, 2.3, 0], [0.12, 0, 0]));
    g.add(wood(2.4, 1.6, 0.1, 0xb9a782, [0, 0.95, -1.0]));
    g.add(wood(2.2, 0.1, 0.8, PAL.wood, [0, 0.95, -0.4])); for (const x of [1.0, -1.0]) g.add(wood(0.08, 0.9, 0.08, PAL.woodDark, [x, 0.47, -0.4]));
    const flasks = [];
    for (const [x, c] of [[-0.7, 0x9be36b], [-0.25, 0xff9a3c], [0.25, 0x7fe0d4], [0.7, 0x9be36b]]){ const f = Models.mesh(Models.sph(0.15, 8), c, [x, 1.15, -0.4], null, { emissive: c, emissiveIntensity: 0.4, transparent: true, opacity: 0.9 }); g.add(f); flasks.push(f); g.add(Models.mesh(Models.cyl(0.04, 0.04, 0.18, 6), 0xe8eef2, [x, 1.32, -0.4])); }
    g.add(Models.mesh(Models.cyl(0.3, 0.3, 0.8, 10), 0x5f6870, [1.1, 0.4, 0.6]));
    g.add(Models.mesh(Models.cyl(0.08, 0.08, 1.4, 8), 0x3a3a3a, [-1.0, 2.9, -0.8]));
    g.userData.flasks = flasks; return g;
  }
  function buildFarm(F, M){
    releaseRaid(); clearGroup(farmG); FS.sites = {}; FS.beds = []; FS.hung = {}; FS.fades = []; FS.piles = {}; FS.cloths = [];
    raidG.visible = false; farmG.visible = true;
    scene.fog.color.setHex(0x8aa35a); renderer.setClearColor(0x8aa35a);
    const L = F.layout, W0 = L.w0 || L.w, W1 = L.w1 || L.w, rnd = mulberry32(7);
    farmG.add(plane(W1 + 80, L.h + 80, 0x8fae55, W1 / 2, -L.h / 2, -0.02));
    for (let i = 0; i < 26; i++){ const w = 2 + rnd() * 4, h = 2 + rnd() * 4, x = -14 + rnd() * (W1 + 28), y = -10 + rnd() * (L.h + 24); if (x > -1 && x < W1 + 1 && y > -1 && y < L.h + 1) continue; farmG.add(blob(w / 2, h / 2, 0x9cba5e, x, y, -0.01, 50 + i)); }
    // утоптанный двор: земля, по ней трава пятнами (гуще у забора), тропинки от ворот к делам, колея от пикапа
    farmG.add(plane(W0, L.h, 0xbf9f69, W0 / 2, -L.h / 2, 0));
    for (let i = 0; i < 22; i++){ const edge = i < 12, a = rnd(), x = edge ? (a < 0.5 ? 0.6 + rnd() * 1.2 : W0 - 0.6 - rnd() * 1.4) : 1 + rnd() * (W0 - 2), y = edge ? rnd() * L.h : 1 + rnd() * (L.h - 2);
      farmG.add(blob(0.7 + rnd() * 1.3, 0.6 + rnd() * 1.1, rnd() < 0.5 ? 0x9ab85f : 0xa8bb66, x, y, 0.003 + i * 0.0001, 100 + i)); }
    for (let i = 0; i < 8; i++) farmG.add(blob(0.5 + rnd() * 0.8, 0.4 + rnd() * 0.6, 0xb08e5c, 1 + rnd() * (W0 - 2), 1 + rnd() * (L.h - 2), 0.0055 + i * 0.0001, 200 + i));
    const mainPts = pts => { const out = []; for (const p of pts){ out.push(p); if (p[0] > W0 + 0.4) break; } return out; };
    const backPts = pts => { const i = pts.findIndex(p => p[0] > W0 + 0.4); return i < 0 ? [] : pts.slice(Math.max(0, i - 1)); };
    (L.paths || []).forEach((pts, i) => { const r = ribbon(mainPts(pts), i ? 1.05 : 1.35, 0xd2ad78, 0.008 + i * 0.0003, 11 + i); if (r) farmG.add(r); });
    if (L.ruts){ for (const side of [-0.72, 0.72]){ const pts = L.ruts.map(([x, y], i) => { const a = i < L.ruts.length - 1 ? Math.atan2(L.ruts[i + 1][1] - y, L.ruts[i + 1][0] - x) : Math.atan2(y - L.ruts[i - 1][1], x - L.ruts[i - 1][0]); return [x - Math.sin(a) * side, y + Math.cos(a) * side]; }); farmG.add(ribbon(pts, 0.34, 0x8f6a43, 0.0115, side > 0 ? 3 : 4)); } }
    farmG.add(ribbon([[L.gate.x, L.h + 0.2], [L.gate.x - 0.4, L.h + 6], [L.gate.x + 0.6, L.h + 12], [L.gate.x - 0.3, L.h + 22]], 3.2, 0xb38a5e, 0.006, 9));   // дорога за воротами
    const tf = []; for (let i = 0; i < 70; i++){ const edge = i < 40, x = edge ? (i % 2 ? 0.25 + rnd() * 0.5 : W0 - 0.25 - rnd() * 0.5) : 0.6 + rnd() * (W0 - 1.2), y = edge ? rnd() * L.h : 0.4 + rnd() * (L.h - 0.8); tf.push([x, y, 0.8 + rnd() * 0.7]); }
    for (let i = 0; i < 24; i++) tf.push([rnd() * W0, i % 2 ? 0.2 + rnd() * 0.3 : L.h - 0.2 - rnd() * 0.3, 0.9 + rnd() * 0.6]);
    farmG.add(tufts(tf));
    // забор основного двора: сверху с разрывом под ворота, снизу, слева; правый — подвижный (задний двор)
    farmG.add(fenceLine(0, L.h, W0, L.h, { x: L.gate.x, w: 2 }, 21), fenceLine(0, 0, W0, 0, null, 22), fenceLine(0, 0, 0, L.h, null, 23));
    // задний двор: земля (за забором — бурьян и хлам), продолжение верхнего и нижнего забора, правый забор
    const back = FS.back = { g: new THREE.Group(), ground: null, junk: [], right: null, top: null, bot: null };
    farmG.add(back.g);
    back.weeds = plane(W1 - W0, L.h - 0.6, 0x7f9a46, W0 + (W1 - W0) / 2, -L.h / 2, 0.002); back.g.add(back.weeds);
    back.ground = plane(1, L.h, 0xbf9f69, W0, -L.h / 2, 0.003); back.ground.userData.w = W1 - W0; back.g.add(back.ground);
    for (let i = 0; i < 9; i++){ const x = W0 + 0.8 + rnd() * (W1 - W0 - 1.6), y = 1 + rnd() * (L.h - 2), o = i % 3 === 0 ? wood(1.2 + rnd(), 0.12, 0.2, 0x8a6a48, [x, 0.06, -y], [0, rnd() * 3, 0.1]) : bush(x, y, 0.6 + rnd() * 0.5, i % 2 ? 0x6a8f36 : 0x7aa040); back.g.add(o); back.junk.push({ o, x, y0: o.position.y }); }
    const oldCart = new THREE.Group(); oldCart.add(wood(1.4, 0.5, 0.9, 0x8a6a48, [0, 0.45, 0], [0, 0, 0.15])); oldCart.add(Models.mesh(Models.cyl(0.35, 0.35, 0.1, 10), 0x3a3029, [0.4, 0.35, 0.5], [Math.PI / 2, 0, 0])); oldCart.position.set(W0 + 5.5, 0, -10.5); back.g.add(oldCart); back.junk.push({ o: oldCart, x: W0 + 5.5, y0: 0 });
    // обжитой задний двор: тропинки, трава пятнами и вещи из FARM.backProps — поднимаются, когда забор проезжает
    back.decor = [];
    const deco = (o, x) => { back.g.add(o); back.decor.push({ o, x }); };
    (L.paths || []).forEach((pts, i) => { const r = ribbon(backPts(pts), 1.05, 0xd2ad78, 0.0085 + i * 0.0003, 31 + i); if (r) deco(r, W0 + 0.5); });
    for (let i = 0; i < 7; i++){ const x = W0 + 0.8 + rnd() * (W1 - W0 - 1.6); deco(blob(0.7 + rnd(), 0.6 + rnd() * 0.8, rnd() < 0.5 ? 0x9ab85f : 0xa8bb66, x, 1 + rnd() * (L.h - 2), 0.0045 + i * 0.0001, 300 + i), x); }
    for (const p of L.backProps || []) deco(prop(p), p.x);
    back.top = fenceLine(W0, L.h, W1, L.h, null, 24); back.bot = fenceLine(W0, 0, W1, 0, null, 25); back.g.add(back.top, back.bot);
    back.right = fenceLine(0, 0, 0, L.h, null, 26); back.right.position.x = W0; farmG.add(back.right);
    back.key = '';
    // деревья за забором
    for (const [x, y, s] of [[-2.2, 20, 1.2], [W1 + 2.4, 18, 1.1], [-2.5, 9, 1], [W1 + 2.2, 6, 1.15], [W0 + 1.5, L.h + 4, 1.3], [-1.5, L.h + 5, 1.2], [3, L.h + 9, 1], [W1 - 1.5, L.h + 3, 1.1], [-3.2, 14.5, 0.9], [W1 + 3.0, 11.5, 1.0]]) farmG.add(tree(x, y, s));
    // живой беспорядок основного двора: бочки, ящики, поленница, шины, верёвка с бельём, кусты, камни
    for (const p of L.props || []) farmG.add(prop(p));
    // сарай
    const sh = L.shed, shed = new THREE.Group();
    shed.add(Models.mesh(Models.box(sh.w, 2.2, sh.h), 0xb2452f, [0, 1.1, 0]));
    const r1 = wood(sh.w + 0.4, 0.14, sh.h * 0.62, 0x6c6158, [0, 2.6, sh.h * 0.24], [0.62, 0, 0]), r2 = wood(sh.w + 0.4, 0.14, sh.h * 0.62, 0x6c6158, [0, 2.6, -sh.h * 0.24], [-0.62, 0, 0]); shed.add(r1, r2);
    shed.add(wood(1.1, 1.6, 0.06, 0x8a5a32, [0.5, 0.8, sh.h / 2 + 0.03]));
    for (let i = 0; i < 5; i++) shed.add(Models.mesh(Models.cyl(0.13, 0.13, 0.7, 8), 0x9c6a3a, [sh.w / 2 + 0.35, 0.15 + (i % 3) * 0.26, -0.6 + Math.floor(i / 3) * 0.28 + (i % 3) * 0.05], [Math.PI / 2, 0, 0]));
    shed.add(Models.mesh(Models.cyl(0.32, 0.32, 0.7, 12), 0x8a5a32, [sh.w / 2 + 0.4, 0.35, 0.9]));
    shed.position.set(sh.x + sh.w / 2, 0, -(sh.y + sh.h / 2)); shed.rotation.y = sh.rot || 0; farmG.add(shed); fadeable(shed, sh, 3);
    // водонапорный бак
    const tw = L.tower, tower = new THREE.Group();
    for (const [dx, dz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) tower.add(wood(0.14, 1.6, 0.14, 0x9c6a3a, [dx, 0.8, dz]));
    tower.add(wood(1.5, 0.12, 1.5, 0x9c6a3a, [0, 1.6, 0])); tower.add(Models.mesh(Models.cyl(0.75, 0.75, 1.1, 14), 0x7d9a86, [0, 2.2, 0])); tower.add(Models.mesh(new THREE.ConeGeometry(0.82, 0.4, 14), 0x6a8572, [0, 2.95, 0]));
    tower.position.set(tw.x, 0, -tw.y); tower.rotation.y = tw.rot || 0; farmG.add(tower); fadeable(tower, { x: tw.x - 0.8, y: tw.y - 0.8, w: 1.6, h: 1.6 }, 3.2);
    // ворота
    const gate = new THREE.Group();
    for (const dx of [-1.9, 1.9]) gate.add(wood(0.32, 1.9, 0.32, PAL.woodDark, [dx, 0.95, 0]));
    const leaf = new THREE.Group(), leaf2 = new THREE.Group();
    for (const [lf, s] of [[leaf, 1], [leaf2, -1]]){ for (const hh of [0.35, 0.75, 1.15]) lf.add(wood(1.75, 0.16, 0.1, PAL.wood, [s * 0.88, hh, 0])); lf.add(wood(1.8, 0.12, 0.1, PAL.woodDark, [s * 0.88, 0.75, 0.02], [0, 0, s * 0.42])); }
    leaf.position.set(-1.78, 0, 0); leaf2.position.set(1.78, 0, 0); gate.add(leaf, leaf2);
    const gGlb = Models.make('gate');
    if (gGlb.userData.glb){ gate.clear(); fitWidth(gGlb, 4.2, true); gGlb.rotation.y = 0; gate.add(gGlb); }   // GLB-ворота стоят, створки не машут
    gate.position.set(L.gate.x, 0, -L.gate.y); gate.rotation.y = L.gate.rot || 0; farmG.add(gate); FS.gate = { o: gate, leaf, leaf2, open: 0 };
    farmG.add(FX.makeGlowDisc(2.4, 0xfff0c8).translateX(L.gateZone.x).translateZ(-L.gateZone.y));
    // пикап: стоит наискось, кузов к воротам — так его ставят, заехав во двор
    const tr = Models.make('truck'), trg = new THREE.Group(); tr.rotation.y = -Math.PI / 2; trg.add(tr); trg.position.set(L.truck.x, 0, -L.truck.y); trg.rotation.y = L.truck.rot || 0; farmG.add(trg); FS.truck = tr;
    // склад: доски — штабель, металл — ящик, ткань — тюки, крепёж — ящик с горкой, электрика — катушки; кучи стоят вразнобой
    const P = L.piles || { wood: L.wood, metal: L.metal }, pileG = r => { const g = new THREE.Group(); g.position.set(P[r].x, 0, -P[r].y); g.rotation.y = P[r].rot || 0; farmG.add(g); return g; };
    FS.piles.wood = pileG('wood');
    FS.piles.wood.add(wood(1.5, 0.1, 0.9, PAL.woodDark, [0, 0.05, 0])); for (const z of [-0.32, 0.32]) FS.piles.wood.add(wood(1.5, 0.12, 0.12, 0x6b4a2a, [0, 0.12, z]));
    const ls = Models.make('lumber_stack'); FS.piles.woodGlb = ls.userData.glb ? ls : null;
    if (FS.piles.woodGlb){ ls.scale.set(0.58, 1, 0.58); ls.position.y = 0.1; FS.piles.wood.add(ls); }   // GLB-штабель: высота по числу досок на складе
    FS.piles.metal = pileG('metal');
    const mc = new THREE.Group(); mc.add(Models.mesh(Models.box(1.3, 0.1, 1.0), PAL.woodDark, [0, 0.05, 0]));
    for (const z of [0.48, -0.48]) mc.add(wood(1.3, 0.55, 0.08, PAL.wood, [0, 0.32, z])); for (const x of [0.62, -0.62]) mc.add(wood(0.08, 0.55, 1.0, PAL.woodDark, [x, 0.32, 0]));
    const mg = Models.make('metal_crate'); FS.piles.metalTop = 0.12;
    if (mg.userData.glb){ FS.piles.metal.add(mg); FS.piles.metalTop = 0.62; } else FS.piles.metal.add(mc);
    for (const r of ['cloth', 'bolts', 'elec']){
      if (!P[r]) continue; const g = pileG(r); FS.piles[r] = g;
      if (r === 'cloth') g.add(wood(1.1, 0.1, 0.9, PAL.woodDark, [0, 0.05, 0]));                                          // поддон
      if (r === 'bolts'){ g.add(Models.mesh(Models.box(0.95, 0.1, 0.75), PAL.woodDark, [0, 0.05, 0])); for (const z of [0.36, -0.36]) g.add(wood(0.95, 0.4, 0.06, 0x8d949b, [0, 0.25, z])); for (const x of [0.46, -0.46]) g.add(wood(0.06, 0.4, 0.75, 0x6d747b, [x, 0.25, 0])); }
      if (r === 'elec') g.add(wood(0.95, 0.08, 0.95, PAL.woodDark, [0, 0.04, 0]));
    }
    FS.piles.n = {};
    // верстак наискось, с доской для инструмента и лампой над ним
    const bench = Models.make('workbench'), bg = new THREE.Group(); bench.rotation.y = -Math.PI / 2; bg.add(bench); bg.position.set(L.bench.x, 0, -L.bench.y); bg.rotation.y = L.bench.rot || 0; farmG.add(bg); FS.bench = bench;
    if (bench.userData.stub){
      bench.add(wood(0.1, 0.5, 0.12, 0x8a8f94, [-0.4, 1.95, -0.8])); bench.add(wood(0.08, 0.12, 0.34, 0x7a5232, [-0.4, 2.15, -0.8]));   // молоток
      bench.add(Models.mesh(Models.tor(0.16, 0.04), 0xc47a3a, [-0.4, 1.55, -0.3], [0, Math.PI / 2, 0]));                              // моток верёвки
      bench.add(wood(0.4, 0.3, 0.35, 0xa8452f, [0.2, 1.16, 0.7]));                                                                     // ящик с инструментом
    }
    const lampArm = wood(0.08, 0.08, 0.6, 0x3a3a3a, [-0.3, 2.75, 0]); bench.add(lampArm);
    FS.benchLamp = Models.mesh(Models.sph(0.14, 10), 0x6a6a6a, [0, 2.65, 0], null, { emissive: 0x000000 }); bench.add(FS.benchLamp);
    farmG.add(FX.makeGlowDisc(2.2, 0xfff0c8).translateX(L.benchZone.x).translateZ(-L.benchZone.y));
    // стройки: каждое место из раскладки, для которого в BUILDS есть постройка; повёрнуты как в FARM.sites
    for (const id in L.sites){
      if (!BUILDS[id]) continue;
      const s = L.sites[id], g = new THREE.Group(); g.position.set(s.x, 0, -s.y); g.rotation.y = s.rot || 0; farmG.add(g);
      const frame = bedFrame(s.w, s.h, false, 0xe2c08a); frame.traverse(m => { if (m.isMesh){ m.material.transparent = true; m.material.opacity = 0.55; } });
      const zone = FX.makeZone(s.w + 0.5, s.h + 0.5); zone.position.y = 0.02; g.add(frame, zone);
      const lay = new THREE.Group(); g.add(lay);
      FS.sites[id] = { g, frame, zone, lay, model: null, key: '', back: !!s.back };
      if (id === 'radio'){ const rm = radioModel(); if (!rm.userData.parts.glb) rm.scale.setScalar(1.3); g.add(rm); FS.radio = rm; frame.visible = false; }   // рация стоит всегда: сломанная, потом починенная
      if (id === 'yard2'){ for (const o of [frame]) o.visible = false; }
    }
    if (!FS.hero){ FS.hero = Models.make('hero'); poolG.add(FS.hero); }
    if (S.hero) S.hero.visible = false;
    FS.hero.visible = true; FS.hero.scale.setScalar(RCFG.CHAR_SCALE);
    cam.ready = false; cam.follow = null;
    syncFarmStatic(F, M, 0, true);
  }
  // вписать GLB в прямоугольник w×h (длинной стороной к длинной), высоту оставить родной
  function fitRect(o, w, h){
    o.updateMatrixWorld(true); const sz = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
    const turn = (sz.x >= sz.z) !== (w >= h);
    if (turn){ o.rotation.y = Math.PI / 2; o.scale.set(h / sz.x, 1, w / sz.z); } else o.scale.set(w / sz.x, 1, h / sz.z);   // после поворота локальный x идёт вдоль мирового z
  }
  function fitWidth(o, w, uniform){ o.updateMatrixWorld(true); const sz = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()); const k = w / Math.max(sz.x, sz.z); o.scale.setScalar(uniform ? k : 1); }
  function fadeable(o, rect, h){ const mats = []; o.traverse(m => { if (m.isMesh){ m.material = m.material.clone(); m.material.transparent = true; mats.push(m.material); } }); FS.fades.push({ w: rect, h, mats, fade: 1 }); }
  // куча ресурса r на складе: n штук → модельки (дёшево: пересборка только при смене числа)
  function pileFill(r, n){
    const g = FS.piles[r]; if (!g) return;
    if (r === 'wood'){
      removeAll(g, FS.piles.woodGlb ? 4 : 3);
      if (FS.piles.woodGlb){ FS.piles.woodGlb.visible = n > 0; FS.piles.woodGlb.scale.y = Math.max(0.08, Math.min(1.6, n / 40)); }
      else for (let i = 0; i < Math.min(n, 96); i++){ const layer = Math.floor(i / 4), side = i % 4; g.add(wood(1.4, 0.1, 0.19, layer % 2 ? PAL.woodLight : PAL.wood, [0, 0.24 + layer * 0.105, -0.3 + side * 0.2], [0, (layer % 3 - 1) * 0.03, 0])); }
      return;
    }
    if (r === 'metal'){
      removeAll(g, 1);
      for (let i = 0; i < Math.min(n, 42); i++){ const m = Models.make('res_metal'); m.scale.setScalar(0.75); m.position.set(((i % 3) - 1) * 0.36, FS.piles.metalTop + Math.floor(i / 6) * 0.16, ((Math.floor(i / 3) % 2) - 0.5) * 0.4); m.rotation.y = i * 1.3; g.add(m); }
      return;
    }
    const keep = r === 'bolts' ? 5 : 1; removeAll(g, keep);
    if (r === 'cloth') for (let i = 0; i < Math.min(Math.ceil(n / 2), 18); i++){ const m = farmModel('cloth'); m.position.set(((i % 2) - 0.5) * 0.46, 0.1 + Math.floor(i / 4) * 0.33, ((Math.floor(i / 2) % 2) - 0.5) * 0.4 + (Math.floor(i / 4) % 2) * 0.04); m.rotation.y = Math.PI / 2 + (i % 3 - 1) * 0.1; g.add(m); }
    if (r === 'bolts' && n > 0){ const k = Math.min(1, n / 30); const heap = Models.mesh(Models.sph(0.42, 10), 0xaab1b8, [0, 0.12 + 0.26 * k, 0], null); heap.scale.set(1, 0.25 + 0.75 * k, 0.8); g.add(heap); for (let i = 0; i < Math.min(n, 8); i++){ const m = farmModel('bolts'); m.scale.setScalar(0.7); m.position.set(((i % 4) - 1.5) * 0.2, 0.3 + 0.3 * k, ((i >> 2) - 0.5) * 0.2); m.rotation.y = i; g.add(m); } }
    if (r === 'elec') for (let i = 0; i < Math.min(Math.ceil(n / 2), 12); i++){ const m = farmModel('elec'); m.position.set(((i % 2) - 0.5) * 0.5, 0.08 + Math.floor(i / 4) * 0.48, ((Math.floor(i / 2) % 2) - 0.5) * 0.5); m.rotation.y = (i % 2) * 0.6; g.add(m); }
  }
  // модель готовой постройки места id
  function siteModel(id, s){
    if (id === 'rack'){ const m = new THREE.Group(); m.add(wood(0.08, 1.3, 0.08, PAL.rack, [-0.35, 0.65, 0])); m.add(wood(0.08, 1.3, 0.08, PAL.rack, [0.35, 0.65, 0])); m.add(wood(0.8, 0.08, 0.08, PAL.rack, [0, 1.25, 0])); m.add(wood(0.8, 0.08, 0.5, PAL.woodDark, [0, 0.3, 0])); return m; }
    if (id === 'stand') return glbOr('weapon_stand', s.w, s.h, standModel);
    if (id === 'lab') return glbOr('lab', s.w, s.h, labModel);
    if (id === 'yard2' || id === 'radio') return null;
    const gb = Models.make('garden_bed'); let m;
    if (gb.userData.glb){ m = new THREE.Group(); fitRect(gb, s.w, s.h); m.add(gb); } else m = bedFrame(s.w, s.h, true, PAL.wood);
    FS.beds.push({ id, crops: makeCrops(m, s.w, s.h, gb.userData.glb ? 0.42 : 0.22) });
    return m;
  }
  // склад, постройки, верстак — по мете (дешёвая проверка ключа; летящие материалы ещё не легли)
  function syncFarmStatic(F, M, vt, force){
    const L = F.layout;
    for (const r in FS.piles){
      if (!RES[r] || !FS.piles[r] || !FS.piles[r].isObject3D) continue;
      const n = Math.max(0, (M.store[r] || 0) - ((F.incoming && F.incoming[r]) || 0));
      if (force || FS.piles.n[r] !== n){ FS.piles.n[r] = n; pileFill(r, n); }
    }
    for (const id in FS.sites){
      const st = FS.sites[id], B = BUILDS[id], s = L.sites[id], built = M.built[id] && !(F.pending && F.pending[id]);
      const backOk = !st.back || !!M.built.yard2;
      const paid = M.paid[id] || {}, open = typeof siteOpen === 'function' ? siteOpen(M, id).ok : !(B.needs && !M.built[B.needs]);
      const key = (built ? 'B' : 'S') + JSON.stringify(paid) + (open ? '' : 'L') + (backOk ? '' : 'H') + JSON.stringify(F.incomingSite[id] || {});
      if (!force && st.key === key) continue; st.key = key;
      st.g.visible = backOk;
      removeAll(st.lay, 0);
      st.frame.visible = !built && id !== 'radio' && id !== 'yard2'; st.zone.visible = !built && open;
      if (built){
        if (!st.model){
          st.model = siteModel(id, s);
          if (st.model){ st.g.add(st.model); st.riseAt = force ? -9 : (F.rise && F.rise[id] !== undefined ? F.rise[id] : vt); }
          if (!force && typeof Game !== 'undefined') Game.fx('buildPop', 0.45, id);
        }
      } else {
        const inc = F.incomingSite[id] || {};
        // внесённое лежит у будущей постройки: каждый ресурс своим рядом
        let row = 0;
        for (const r in paid){
          const n = Math.max(0, (paid[r] || 0) - (inc[r] || 0)); if (!n) continue;
          for (let i = 0; i < Math.min(n, 12); i++){
            const m = r === 'wood' ? wood(Math.min(1.2, s.w * 0.8), 0.09, 0.2, PAL.wood) : farmModel(r);
            if (r === 'metal') m.scale.setScalar(0.7);
            m.position.set(-s.w / 2 + 0.35 + row * 0.55, 0.06 + Math.floor(i / 4) * 0.12, -s.h / 2 + 0.35 + (i % 4) * Math.min(0.3, (s.h - 0.5) / 4));
            st.lay.add(m);
          }
          row++;
        }
      }
    }
    // верстак (мастерская): на доске — детали дома, ключ и журнал, и готовые вещи, которые сейчас НЕ взяты с собой.
    // Взял диск/катушку или топор/гвоздомёт в руку — вещь снимается со стены; сменил — возвращается. Оружие при
    // построенном стенде висит на его крюках (тоже кроме того, что в руке). Пересборка — только при смене состава.
    const LO = M.loadout || {}, made = M.made || {}, inHand = LO.weapon || 'bat', worn = [].concat(LO.gear || []);
    const standOn = !!(M.built && M.built.stand);
    const parts = {};
    for (const k in (M.parts || {})) if (M.parts[k] > 0) parts[k] = M.parts[k];
    for (const g of ['disc', 'coil']) if ((made[g] || (M.kits && M.kits[g === 'disc' ? 'sawyer' : 'collector'])) && !worn.includes(g)) parts[g] = (parts[g] || 0) + 1;
    if (!standOn) for (const w of ['axe', 'nailer']) if (made[w] && inHand !== w) parts[w] = 1;
    if (made.axe) delete parts.axehead; if (made.nailer) delete parts.pneumo;   // готовое оружие занимает место своей детали
    if (M.world && M.world.keys && M.world.keys.firepost) parts.key_firepost = 1;
    const inP = F.incomingParts || {}; for (const k in inP) if (inP[k] > 0 && parts[k]) parts[k] = Math.max(0, parts[k] - inP[k]);
    const hungKey = JSON.stringify(parts);
    if (force || FS.hungKey !== hungKey){
      FS.hungKey = hungKey; for (const k in FS.hung){ FS.bench.remove(FS.hung[k]); disposeObj(FS.hung[k]); } FS.hung = {};
      const SPOT = { disc: [-0.4, 1.9, 0.45, 1.5], coil: [-0.36, 1.45, -0.35, 1], pneumo: [-0.38, 1.4, 0.55, 0.8], axehead: [-0.42, 1.3, -0.95, 1], key_firepost: [-0.42, 2.0, -0.25, 1.2], freqlog: [0.2, 1.05, -0.3, 1],
        axe: [-0.4, 1.3, -0.95, 0.9], nailer: [-0.38, 1.4, 0.55, 0.9] };
      for (const k in SPOT){ if (!parts[k]) continue; const [x, y, z, sc] = SPOT[k]; const o = farmModel(k); o.scale.setScalar(sc); if (k === 'disc' || k === 'coil') o.rotation.z = Math.PI / 2; if (k === 'axehead' || k === 'key_firepost') o.rotation.x = Math.PI / 2; if (k === 'axe' || k === 'nailer') o.rotation.y = Math.PI / 2; o.position.set(x, y, z); FS.bench.add(o); FS.hung[k] = o; }
      const lit = Object.keys(parts).some(k => parts[k] > 0);
      FS.benchLamp.material.color.setHex(lit ? 0xfff1a8 : 0x6a6a6a); FS.benchLamp.material.emissive.setHex(lit ? 0xffd36b : 0); FS.benchLamp.material.emissiveIntensity = lit ? 1.3 : 0;
    }
    // стенд: на крюках висит собранное оружие, кроме того, что в руке
    const stS = FS.sites.stand; if (stS && stS.model && stS.model.userData.hang){
      const made_ = ['bat', 'axe', 'nailer'].filter(w => (w === 'bat' || made[w]) && w !== inHand), k = made_.join(',');
      if (force || stS.hangKey !== k){ stS.hangKey = k; const hg = stS.model.userData.hang; removeAll(hg, 0);
        made_.forEach((w, i) => { const x = -0.8 + i * 0.8; if (w === 'bat') hg.add(wood(0.1, 0.95, 0.1, PAL.bat, [x, 1.15, -0.1], [0, 0, 0.15])); else if (w === 'axe'){ hg.add(wood(0.08, 1.0, 0.08, 0x8a5a32, [x, 1.15, -0.1])); hg.add(Models.mesh(Models.box(0.36, 0.24, 0.05), 0xd4503a, [x + 0.15, 1.55, -0.1])); } else { hg.add(Models.mesh(Models.box(0.55, 0.2, 0.16), 0xe08a2a, [x, 1.3, -0.08])); hg.add(Models.mesh(Models.box(0.12, 0.3, 0.12), 0x3a3a3a, [x - 0.12, 1.1, -0.08], [0, 0, 0.3])); } }); }
    }
    FS.hero.userData.parts && FS.hero.userData.parts.rack && (FS.hero.userData.parts.rack.visible = !!(M.built.rack || (M.hero && M.hero.bag)));
  }
  // ростки рядами вдоль грядки; растут к созреванию, спелые желтеют
  function makeCrops(g, w, h, top){
    const crops = [];
    for (let r = 0; r < 2; r++) for (let i = 0; i < Math.max(3, Math.floor(h / 0.7)); i++){
      const c = new THREE.Group(); c.add(Models.mesh(Models.sph(0.2, 7), PAL.crop, [0, 0.12, 0], null)); c.add(Models.mesh(Models.sph(0.14, 7), PAL.crop, [0.12, 0.2, 0.06]));
      c.position.set((r - 0.5) * w * 0.45, top || 0.22, -h / 2 + 0.45 + i * 0.7); c.scale.setScalar(0.3); g.add(c); crops.push(c);
    }
    return crops;
  }
  // задний двор: k = 0 — забор на w0, 1 — на w1. Земля раскрывается за забором, бурьян и хлам уходят в землю.
  function syncBack(F, M, vt){
    const B = FS.back; if (!B) return; const L = F.layout, W0 = L.w0 || L.w, W1 = L.w1 || L.w;
    let k = M.built.yard2 && !(F.pending && F.pending.yard2) ? 1 : 0;
    if (k && F.yardAt !== null && F.yardAt !== undefined){ const u = Math.min(1, (vt - F.yardAt) / (typeof APP !== 'undefined' ? APP.YARD_S : 1.8)); k = u < 1 ? 1 - Math.pow(1 - u, 3) : 1; }
    if (B.k === k) return; B.k = k;
    const x = W0 + (W1 - W0) * k;
    B.right.position.x = x; B.right.position.y = k > 0 && k < 1 ? Math.abs(Math.sin(k * 18)) * 0.06 : 0;   // забор едет рывками, подпрыгивая
    B.ground.scale.x = Math.max(0.001, (x - W0)); B.ground.position.x = W0 + (x - W0) / 2; B.ground.visible = k > 0;
    for (const c of [B.top, B.bot]) for (const o of c.children) o.visible = o.position.x <= x + 0.05;
    for (const j of B.junk){ const d = (x - j.x) / 1.2; j.o.position.y = j.y0 - Math.max(0, Math.min(1, d)) * 1.2; j.o.visible = d < 1; }
    for (const q of B.decor){ const d = Math.max(0, Math.min(1, (x - q.x) / 1.5)); q.o.visible = d > 0; q.o.scale.set(1, Math.max(0.01, d < 1 ? easeBack(d) : 1), 1); }
    B.weeds.visible = k < 1;
  }
  function syncFarm(F, M, vt, dt, now){
    syncFarmStatic(F, M, vt, false);
    syncBack(F, M, vt);
    const h = F.hero; shadowN = 0;
    // остановился у объекта: короткий кивок-подскок (F.cueAt), разворот к объекту — в app.js
    const cu = F.cueAt !== undefined ? (vt - F.cueAt) / 0.34 : 9;
    FS.hero.position.set(h.x, cu >= 0 && cu < 1 && !reducedMotion ? Math.sin(cu * Math.PI) * 0.09 * (1 - cu * 0.5) : 0, -h.y);
    S.heroYaw = angLerp(S.heroYaw, h.face, 1 - Math.exp(-dt * 16)); FS.hero.rotation.y = S.heroYaw;
    const v = Math.hypot(h.vx, h.vy), sp = v / (F.speed || CFG.HERO_SPEED); S.walkPh = (S.walkPh || 0) + dt * v * RCFG.STEP_RAD;
    if (!Models.heroPose(FS.hero, { ph: S.walkPh, amp: Math.min(1, sp), swing: null, t: vt })) Models.pose(FS.hero, sp > 0.05 ? 'walk' : 'idle', S.walkPh, Math.min(1, sp));
    addShadow(h.x, h.y, 0.95);
    const order = ['bed1', 'bed2'];
    for (const b of FS.beds){
      const c = M.crops[order.indexOf(b.id)], k = c ? Math.max(0, Math.min(1, 1 - (c.readyAt - now) / CFG.CROP_MS)) : 0, full = k >= 1;
      // сбор: грядка приседает и пружинит, ростки выстреливают с перехлёстом (elastic) и опадают к новой рассаде
      const hu = F.harvestAt && F.harvestAt[b.id] !== undefined && !reducedMotion ? (vt - F.harvestAt[b.id]) / 0.7 : 9, hop = hu >= 0 && hu < 1;
      const pop = hop ? 1 + Math.sin(hu * Math.PI) * 0.9 * (1 - hu) : 1, jump = hop ? Math.sin(Math.min(1, hu * 2) * Math.PI) * 0.35 : 0;
      for (const cr of b.crops){ cr.scale.setScalar((0.3 + 0.75 * k + (full ? Math.sin(vt * 4 + cr.position.z) * 0.05 : 0)) * pop); cr.position.y = (cr.userData.y0 ?? (cr.userData.y0 = cr.position.y)) + jump; for (const m of cr.children) m.material.color.setHex(full ? PAL.cropRipe : PAL.crop); }
      const st = FS.sites[b.id]; if (st && st.model){ const q = hop ? Math.sin(hu * Math.PI) * (1 - hu) : 0; if (st.risen) st.model.scale.set(1 + q * 0.06, 1 - q * 0.14, 1 + q * 0.06); }
    }
    // куча на складе: прилетело или ушло — приседает и пружинит (back-out)
    for (const r in FS.piles){ const g = FS.piles[r]; if (!g || !g.isObject3D) continue; const at = F.pileAt && F.pileAt[r], u = at !== undefined && !reducedMotion ? (vt - at) / 0.38 : 9;
      if (u >= 0 && u < 1){ const q = Math.sin(u * Math.PI) * (1 - u); g.scale.set(1 + q * 0.1, 1 - q * 0.18, 1 + q * 0.1); } else if (g.scale.y !== 1) g.scale.set(1, 1, 1); }
    // бельё на верёвке качается на ветру, каждое в свою фазу
    if (FS.cloths && !reducedMotion) FS.cloths.forEach((c, i) => { c.rotation.x = Math.sin(vt * 1.7 + i * 1.3) * 0.16 + Math.sin(vt * 3.1 + i) * 0.05; });
    // готовая постройка поднимается из земли с перехлёстом и встряхивается
    const riseS = typeof APP !== 'undefined' ? APP.RISE_S : 1.1;
    for (const id in FS.sites){ const st = FS.sites[id]; if (!st.model) continue; const u = (vt - st.riseAt) / riseS;
      if (u >= 1){ if (st.risen !== true){ st.risen = true; st.model.position.y = 0; st.model.scale.setScalar(1); st.model.rotation.z = 0; } continue; }
      st.risen = false; const e = easeBack(Math.max(0, u)); st.model.position.y = -FCFG.RISE_H * (1 - Math.min(1, u * 1.6)); st.model.scale.set(1, Math.max(0.01, e), 1); st.model.rotation.z = Math.sin(u * 22) * 0.04 * (1 - u); }
    // рация: сломана — мачта завалена, лампа тёмная; ремонт — мачта встаёт, лампа загорается; эфир — лампа мигает
    if (FS.radio){
      const P = FS.radio.userData.parts, fixed = M.built.radio && !(F.pending && F.pending.radio);
      let up = fixed ? 1 : 0;
      if (fixed && F.radioFixAt !== null && F.radioFixAt !== undefined){ const u = (vt - F.radioFixAt) / (typeof APP !== 'undefined' ? APP.RADIO_FIX_S : 1.2); up = u >= 1 ? 1 : easeBack(Math.max(0, u)); }
      if (P.glb){ P.mast.rotation.z = (1 - up) * 0.42; P.mast.position.y = -(1 - Math.min(1, up)) * 0.15; const dk = 0.55 + 0.45 * Math.min(1, Math.max(0, up)); if (P.dk !== dk){ P.dk = dk; for (const [m, c] of P.mats) m.color.setRGB(c.r * dk, c.g * dk, c.b * dk); } }
      else { P.mast.rotation.z = (1 - up) * 1.05; P.mast.scale.y = 0.55 + 0.45 * Math.min(1, up); }
      const call = F.calling, live = fixed && up >= 1;
      const blink = call ? (Math.sin(vt * FCFG.RADIO_BLINK * Math.PI * 2 * 3) > 0 ? 1 : 0.2) : live ? (Math.sin(vt * FCFG.RADIO_BLINK * Math.PI * 2) > 0.6 ? 1 : 0.35) : 0;
      P.lamp.material.emissive.setHex(live ? 0x6bff7a : 0); P.lamp.material.emissiveIntensity = blink * 1.4; P.lamp.material.color.setHex(live ? 0x9bf0a0 : 0x55554a);
      P.bulb.material.emissive.setHex(live ? 0xff4a3a : 0); P.bulb.material.emissiveIntensity = blink * 1.6;
      P.box.rotation.z = call ? Math.sin(vt * 40) * 0.015 : 0;   // в эфире ящик мелко дрожит от динамика
      if (call && typeof FX !== 'undefined' && FX.ring && (FS.ringAt === undefined || vt - FS.ringAt > 0.55)){ FS.ringAt = vt; const s = F.layout.sites.radio; FX.ring(s.x + 0.55, s.y + 0.25, 0x9bf0a0, 0.3, 2.4, 0.5); }
    }
    // лаборатория: колбы мерцают
    const lab = FS.sites.lab; if (lab && lab.model && lab.model.userData.flasks) lab.model.userData.flasks.forEach((f, i) => { f.material.emissiveIntensity = 0.35 + 0.25 * Math.sin(vt * 3 + i * 1.7); });
    const gd = Math.hypot(h.x - F.layout.gate.x, h.y - F.layout.gate.y), go = gd < 4.5 ? 1 : 0;
    FS.gate.open += (go - FS.gate.open) * 0.12; FS.gate.leaf.rotation.y = FS.gate.open * 1.3; FS.gate.leaf2.rotation.y = -FS.gate.open * 1.3;
    addShadow(F.layout.truck.x, F.layout.truck.y, 2.6, 4.2);
    flushShadows();
    // расширение двора: камера уезжает за забором и возвращается к герою
    let fx = h.x, fy = h.y;
    if (FS.back && F.yardAt !== null && F.yardAt !== undefined){
      const U = (vt - F.yardAt) / (typeof APP !== 'undefined' ? APP.YARD_S : 1.8), L = F.layout, W0 = L.w0 || L.w, W1 = L.w1 || L.w;
      if (U > -0.4 && U < 1.6){ const k = U < 0 ? (U + 0.4) / 0.4 : U < 1.1 ? 1 : 1 - (U - 1.1) / 0.5, fenceX = W0 + (W1 - W0) * Math.min(1, Math.max(0, 1 - Math.pow(1 - Math.max(0, U), 3)));
        const e = k * k * (3 - 2 * k); fx = h.x + (fenceX - 2.5 - h.x) * e; fy = h.y + (9 - h.y) * e * 0.5; }
    }
    follow(fx, fy, h.vx, h.vy, dt, F.layout.w1 && F.yardAt !== null && F.yardAt !== undefined ? { w: F.layout.w1 } : F.layout, RCFG.VIEW_W_FARM);
    applyCamera(vt);
    const pitch = RCFG.PITCH * Math.PI / 180;
    for (const W of FS.fades){
      const w = W.w, hide = h.x > w.x - 1 && h.x < w.x + w.w + 1 && h.y > w.y + w.h * 0.3 && h.y - (w.y + w.h) < W.h / Math.tan(pitch) + 1;
      W.fade += ((hide ? RCFG.FADE_OPACITY : 1) - W.fade) * 0.25; for (const m of W.mats){ m.opacity = W.fade; m.depthWrite = W.fade > 0.95; }
    }
  }
  function easeBack(u){ const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); }
  function farmPoint(name){ return FS[name]; }

  return { setBeams, init, resize, warmup, reloadModels, snapCamera, buildRaid, syncRaid, onRaidEvent, buildFarm, syncFarm, project, render, size, shake, setReducedMotion, setRack, farmFlyId,
    get camera(){ return camera; }, get scene(){ return scene; }, get renderer(){ return renderer; }, get raidG(){ return raidG; }, S, FS, take, give,
    addShadow, tileWall, plane, recolor, disposeObj, get reducedMotion(){ return reducedMotion; } };
})();
