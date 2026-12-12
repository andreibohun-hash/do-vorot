'use strict';
// fx.js — эффекты в сцене (не CSS, PROTO-BASE §9): частицы, кольца, дуга замаха, свечение добычи, зона погрузки,
// след диска, перелёт материалов на ферме. Всё из пулов; время — визуальные часы оболочки (замирают на стоп-кадре).
const FXCFG = {
  PARTICLES: 420,     // частиц в пуле
  GRAVITY: 14,        // м/с² для осколков
  RINGS: 24,          // колец в пуле (v0.4: полосы приёмов из колец)
  ARCS: 4,            // дуг замаха
  ARC_S: 0.16,        // сколько держится дуга, с
  TRAIL: 22,          // точек в следе диска
  TRAIL_STEP: 0.32,   // шаг точек следа по пути, м
  FLYERS: 48,         // летящих предметов (ферма)
};
const FX = (() => {
  let scene = null, parts = null, PP = [], pn = 0, pc = 0, rings = [], arcs = [], glows = [], beams = [], trails = [], flyers = [];
  const dummy = new THREE.Object3D(), col = new THREE.Color(), frnd = mulberry32(0xf00d);   // визуальный разброс тоже от сида (PROTO-BASE §5)
  let vt = 0, reduced = false;

  function init(sc){
    scene = sc;
    parts = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), FXCFG.PARTICLES);
    parts.frustumCulled = false; parts.count = 0; scene.add(parts);
    for (let i = 0; i < FXCFG.PARTICLES; i++){ parts.setColorAt(i, col.setHex(0xffffff)); PP.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, s: 0.1, c: 0 }); }
    for (let i = 0; i < FXCFG.RINGS; i++){
      const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 2; scene.add(m); rings.push({ m, until: -1 });
    }
    for (let i = 0; i < FXCFG.ARCS; i++){
      const g = new THREE.Group(), m = new THREE.Mesh(new THREE.RingGeometry(0.55, CFG.BAT_RANGE, 20, 1, -CFG.BAT_ARC / 2, CFG.BAT_ARC), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2; g.add(m); g.visible = false; g.renderOrder = 2; scene.add(g); arcs.push({ g, m, at: -9, heavy: false });
    }
    if (typeof Juice !== 'undefined') Juice.init(sc);   // пакет «Сочность»: цифры, кляксы, ошмётки, вспышки (src/juice.js)
  }
  function setReduced(on){ reduced = !!on; if (typeof Juice !== 'undefined') Juice.setReduced(on); }

  // --- частицы ---
  function burst(x, h, y, color, n, speed){
    if (reduced) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++){
      const p = pn < FXCFG.PARTICLES ? PP[pn++] : PP[(pc = (pc + 1) % FXCFG.PARTICLES)];   // пул полон — затираем по кругу
      const a = frnd() * Math.PI * 2, v = speed * (0.4 + frnd() * 0.6);   // визуальный разброс, не геймплей
      p.x = x; p.y = h; p.z = -y; p.vx = Math.cos(a) * v; p.vy = 2 + frnd() * speed; p.vz = Math.sin(a) * v; p.life = 0; p.max = 0.35 + frnd() * 0.35; p.s = 0.07 + frnd() * 0.09; p.c = color;
    }
  }
  // --- кольца на земле ---
  function ring(x, y, color, r0, r1, dur){
    const r = rings.find(q => q.until < vt) || rings[0];
    r.m.material.color.setHex(color); r.m.position.set(x, 0.06, -y); r.m.visible = true; r.r0 = r0; r.r1 = r1; r.at = vt; r.until = vt + dur;
  }
  // --- дуга замаха: сектор биты на земле, ярче на сильном ударе ---
  // Дуга удара под вариант взмаха (render.js S.swingVar): 0/1 — широкая (справа налево / слева направо), 2 — сверху (узкая,
  // длиннее), 3 — тычок (узкий клин вперёд), −1 — сильный и топор (полная). Ширина — масштаб поперёк прицела.
  const ARC_SHAPE = { '-1': [1, 1], 0: [1, 1], 1: [1, 1], 2: [1.12, 0.45], 3: [1.2, 0.26] };
  function swingArc(x, y, aim, heavy, hit, variant){
    const a = arcs.find(q => vt - q.at > FXCFG.ARC_S) || arcs[0], sh = ARC_SHAPE[variant === undefined ? -1 : variant] || ARC_SHAPE[-1];
    a.g.position.set(x, 0.07, -y); a.g.rotation.y = aim; a.g.visible = true; a.at = vt; a.heavy = heavy; a.sx = sh[0]; a.sz = sh[1];
    a.m.material.color.setHex(heavy ? 0xffe28a : 0xffffff); a.base = heavy ? 0.65 : hit ? 0.42 : 0.22;
  }
  // --- кольцо прогресса тайника: 32 шага. У каждого кольца — своя штатная RingGeometry на полный круг (64 сектора
  // от «12 часов» по часовой: start π/2, length −2π; при phiSegments=1 индексы идут по секторам, 6 на сектор);
  // заполнение — setDrawRange (2 сектора = 12 индексов на шаг 1/32). Форма не меняется — GPU не набирает новых;
  // кольца независимы; Render.disposeObj освобождает геометрию вместе с объектом (не shared). ---
  const RING_SEG = 64, RING_STEPS = 32, RING_IDX_PER_STEP = 6 * RING_SEG / RING_STEPS;
  function fillRingGeo(r0, r1){ const g = new THREE.RingGeometry(r0, r1, RING_SEG, 1, Math.PI / 2, -Math.PI * 2); g.setDrawRange(0, 0); return g; }
  function makeProgressRing(r, color){
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.RingGeometry(r - 0.16, r, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false }));
    const fill = new THREE.Mesh(fillRingGeo(r - 0.16, r), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }));
    base.rotation.x = fill.rotation.x = -Math.PI / 2; fill.position.y = 0.005; fill.visible = false; g.add(base, fill); g.userData = { r, fill, k: 0 };
    return g;
  }
  function setProgressRing(g, p){
    const k = Math.max(0, Math.min(RING_STEPS, Math.round((+p || 0) * RING_STEPS)));
    if (g.userData.k !== k){ g.userData.k = k; g.userData.fill.geometry.setDrawRange(0, k * RING_IDX_PER_STEP); }
    g.userData.fill.visible = k > 0;
  }
  // --- мягкое пятно света под добычей ---
  let glowTex = null;
  function glowTexture(){
    if (glowTex) return glowTex;
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c); return glowTex;
  }
  function makeGlowDisc(d, color){
    const m = new THREE.Mesh(new THREE.PlaneGeometry(d, d), new THREE.MeshBasicMaterial({ color, map: glowTexture(), transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2; m.renderOrder = 1; return m;
  }
  function glowTake(d, color){ let g = glows.pop(); if (!g){ g = makeGlowDisc(1, color); scene.add(g); } g.visible = true; g.scale.set(d, d, 1); g.material.color.setHex(color); return g; }
  function glowFree(g){ g.visible = false; glows.push(g); }
  // столб света над уникальной вещью — видно издалека и под толпой
  function beamTake(){
    let b = beams.pop();
    if (!b){ b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 3.2, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); scene.add(b); }
    b.visible = true; return b;
  }
  function beamFree(b){ b.visible = false; beams.push(b); }
  // --- зона погрузки / место стройки: рамка + заливка по прогрессу ---
  function makeZone(w, h){
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0x2aa39a, transparent: true, opacity: 0.9, depthWrite: false });
    const t = 0.14, sides = [[w, t, 0, h / 2], [w, t, 0, -h / 2], [t, h, w / 2, 0], [t, h, -w / 2, 0]];
    for (const [sw, sh, x, z] of sides){ const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0, z); g.add(m); }
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0x2aa39a, transparent: true, opacity: 0.12, depthWrite: false })); bg.rotation.x = -Math.PI / 2; g.add(bg);
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0x7fe0d4, transparent: true, opacity: 0.45, depthWrite: false }));
    fill.rotation.x = -Math.PI / 2; fill.position.y = 0.004; g.add(fill);
    g.userData = { w, h, fill, mat, bg }; return g;
  }
  function setZone(g, p, active, t){
    const u = g.userData, k = Math.max(0.001, Math.min(1, p));
    u.fill.scale.x = k; u.fill.position.x = -u.w / 2 + u.w * k / 2; u.fill.visible = p > 0;
    u.mat.opacity = active ? 0.95 : 0.55 + 0.25 * Math.sin(t * 3);
    u.bg.material.opacity = active ? 0.22 : 0.1;
  }
  // --- след диска: светлая лента, сужается к хвосту. По ней видно путь наружу и загиб обратно к руке. ---
  function trailTake(color){
    let tr = trails.pop();
    if (!tr){
      const N = FXCFG.TRAIL, geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3));
      const cols = new Float32Array(N * 2 * 4);
      for (let i = 0; i < N; i++){ const k = 1 - i / (N - 1); for (const j of [0, 1]){ const o = (i * 2 + j) * 4; cols[o] = cols[o + 1] = cols[o + 2] = 1; cols[o + 3] = 0.95 * k; } }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 4));
      const idx = []; for (let i = 0; i < N - 1; i++){ const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } geo.setIndex(idx);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      mesh.frustumCulled = false; mesh.renderOrder = 3; tr = { line: mesh, pts: new Float32Array(N * 3), n: 0 }; scene.add(mesh);
    }
    tr.n = 0; tr.line.visible = true; tr.line.material.color.setHex(color); return tr;
  }
  function trailPush(tr, x, h, z){
    if (!tr) return; const N = FXCFG.TRAIL, P = tr.pts;
    // точки следа ставятся по пройденному пути (не по кадрам): длина ленты в метрах не зависит от частоты кадров
    if (tr.n > 0 && Math.hypot(x - P[3], z - P[5]) < FXCFG.TRAIL_STEP){ P[0] = x; P[1] = h; P[2] = z; }
    else { P.copyWithin(3, 0, (N - 1) * 3); P[0] = x; P[1] = h; P[2] = z; }
    if (tr.n === 0) for (let i = 1; i < N; i++){ P[i * 3] = x; P[i * 3 + 1] = h; P[i * 3 + 2] = z; }
    tr.n = Math.min(N, tr.n + 1);
    const a = tr.line.geometry.attributes.position.array;
    for (let i = 0; i < N; i++){
      const i0 = Math.max(0, i - 1), i1 = Math.min(N - 1, i + 1);
      let dx = P[i1 * 3] - P[i0 * 3], dz = P[i1 * 3 + 2] - P[i0 * 3 + 2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const w = 0.42 * (1 - i / N) + 0.05, o = i * 6;
      a[o] = P[i * 3] - dz * w; a[o + 1] = P[i * 3 + 1] - 0.15; a[o + 2] = P[i * 3 + 2] + dx * w;
      a[o + 3] = P[i * 3] + dz * w; a[o + 4] = P[i * 3 + 1] - 0.15; a[o + 5] = P[i * 3 + 2] - dx * w;
    }
    tr.line.geometry.attributes.position.needsUpdate = true;
  }
  function trailFree(tr){ tr.line.visible = false; trails.push(tr); }
  // --- предсказанная дуга диска (shot.path ядра): тонкая светлая полоса по земле — путь наружу и загиб к руке.
  // Полупрозрачная и узкая: доски на земле под ней остаются различимы.
  const PATH_N = 48, paths = [];
  function pathTake(){
    let pt = paths.pop();
    if (!pt){
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PATH_N * 2 * 3), 3));
      const idx = []; for (let i = 0; i < PATH_N - 1; i++){ const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } geo.setIndex(idx);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xfffbe8, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }));
      m.frustumCulled = false; m.renderOrder = 2; scene.add(m); pt = { m };
    }
    pt.m.visible = true; return pt;
  }
  const pa = { pts: null, L: 1, x0: 0, y0: 0 };
  function pj(i){ return Math.min(pa.L - 1, Math.round(i / (PATH_N - 1) * (pa.L - 1))); }
  function gx(i){ const j = pj(i); return j ? pa.pts[j - 1][0] : pa.x0; }
  function gy(i){ const j = pj(i); return j ? pa.pts[j - 1][1] : pa.y0; }
  function pathSet(pt, pts, x0, y0, hh, ww){
    if (!pt) return; const a = pt.m.geometry.attributes.position.array, n = pts && pts.length ? pts.length : 0, L = n + 1;
    // точка j пути: 0 — старт (x0, y0), дальше pts[j−1]; без промежуточных массивов (вызывается каждый кадр полёта диска)
    pa.pts = pts; pa.L = L; pa.x0 = x0; pa.y0 = y0;
    for (let i = 0; i < PATH_N; i++){
      const i0 = Math.max(0, i - 1), i1 = Math.min(PATH_N - 1, i + 1), qx = gx(i), qy = gy(i);
      let dx = gx(i1) - gx(i0), dy = gy(i1) - gy(i0); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const w = ww || 0.1, o = i * 6, y = hh || 0.06;              // нормаль в плоскости земли; в сцене Z = −y
      a[o] = qx - dy * w; a[o + 1] = y; a[o + 2] = -(qy + dx * w);
      a[o + 3] = qx + dy * w; a[o + 4] = y; a[o + 5] = -(qy - dx * w);
    }
    pt.m.geometry.attributes.position.needsUpdate = true; pt.m.visible = L > 1;
  }
  function pathFree(pt){ pt.m.visible = false; pt.m.material.color.setHex(0xfffbe8); pt.m.material.opacity = 0.42; pt.m.material.blending = THREE.NormalBlending; paths.push(pt); }
  // разряд искры: голубая ломаная на высоте груди, гаснет за ZAP_S
  const zaps = [];
  function zap(pts, dur){
    const pt = pathTake(); pt.m.material.color.setHex(0x9fe8ff); pt.m.material.opacity = 0.95; pt.m.material.blending = THREE.AdditiveBlending;
    const P = []; for (let i = 0; i < pts.length - 1; i++){ const a = pts[i], b = pts[i + 1]; P.push(a); for (let k = 1; k < 4; k++){ const t = k / 4; P.push([a[0] + (b[0] - a[0]) * t + (frnd() - 0.5) * 0.35, a[1] + (b[1] - a[1]) * t + (frnd() - 0.5) * 0.35]); } } P.push(pts[pts.length - 1]);
    pathSet(pt, P.slice(1), P[0][0], P[0][1], 1.0, 0.07); zaps.push({ pt, at: vt, dur: dur || 0.16 });
  }
  // нити катушки: плоская полоска от героя к притягиваемому предмету
  const threads = []; let threadN = 0;
  function threadsBegin(){ threadN = 0; }
  function thread(x0, y0, x1, y1){
    let m = threads[threadN];
    if (!m){ m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.rotation.order = 'YXZ'; scene.add(m); threads.push(m); }
    threadN++; const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy);
    m.visible = true; m.position.set((x0 + x1) / 2, 0.7, -(y0 + y1) / 2); m.rotation.set(-Math.PI / 2, Math.atan2(dy, dx), 0); m.scale.set(l, 0.07 + 0.03 * Math.sin(vt * 30 + l), 1);
    m.material.opacity = 0.45 + 0.3 * Math.sin(vt * 24 + l * 3);
  }
  function threadsEnd(){ for (let i = threadN; i < threads.length; i++) threads[i].visible = false; }
  // сектор луча фонаря (R.lamp ядра): тёплый, на земле
  const lampGeo = {}; let lampMesh = null;
  function lamp(L){
    if (!L){ if (lampMesh) lampMesh.visible = false; return; }
    const key = L.len.toFixed(2) + ':' + L.arc.toFixed(3);
    if (!lampGeo[key]){ lampGeo[key] = new THREE.RingGeometry(0.35, L.len, 24, 1, -L.arc / 2, L.arc); lampGeo[key].userData.shared = true; }
    if (!lampMesh){ lampMesh = new THREE.Group(); const m = new THREE.Mesh(lampGeo[key], new THREE.MeshBasicMaterial({ color: 0xfff0a8, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; lampMesh.add(m); scene.add(lampMesh); }
    const m = lampMesh.children[0]; if (m.geometry !== lampGeo[key]) m.geometry = lampGeo[key];
    lampMesh.visible = true; lampMesh.position.set(L.x, 0.05, -L.y); lampMesh.rotation.y = L.a; m.material.opacity = 0.18 + 0.05 * Math.sin(vt * 9);
  }
  // --- искра попадания: белая звёздочка в точке удара, без звука читается «попал» ---
  function spark(x, h, y, big){
    burst(x, h, y, 0xffffff, big ? 8 : 4, big ? 6 : 4.5);
    ring(x, y, 0xffffff, 0.2, big ? 1.6 : 0.9, big ? 0.22 : 0.14);
  }
  // --- снаряды без модели: гвоздь, искра, незнакомый тип ---
  function shotMesh(type){
    if (type === 'nail') return new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: 0xe8eef2 }));
    if (type === 'spark') return new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: 0x9fe8ff }));
    return new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff9a3c }));
  }
  // --- перелёт предмета по дуге (ферма: склад → стройка, кузов → склад) ---
  function fly(id, from, to, dur, delay, onArrive){
    const o = Render.take(id); o.userData.poolId = id; o.visible = false;
    flyers.push({ o, from, to, dur, at: vt + (delay || 0), onArrive, h: 1.6 + Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.12 });
  }
  function flying(){ return flyers.length; }
  // Прогрев: показать все пулы эффектов у точки (x, y) крошечными, затем спрятать.
  function warm(on, x, y){
    for (const r of rings){ r.m.visible = on; if (on){ r.m.position.set(x, 0.06, -y); r.m.scale.setScalar(0.001); } }
    for (const a of arcs){ a.g.visible = on; if (on){ a.g.position.set(x, 0.06, -y); a.g.scale.setScalar(0.001); } else a.g.scale.setScalar(1); }
    if (on){ for (let i = 0; i < 6; i++){ glowFree(glowTake(0.001, 0xffffff)); beamFree(beamTake()); } burst(x, 0.5, y, 0xffffff, 1, 0); const t = trailTake(0xffffff); trailPush(t, x, 0.5, -y); trailFree(t); for (const g of glows) g.visible = on; for (const b of beams){ b.visible = on; } for (const t2 of trails) t2.line.visible = on; }
    else { for (const g of glows) g.visible = false; for (const b of beams) b.visible = false; for (const t2 of trails) t2.line.visible = false; pn = 0; parts.count = 0; }
    if (typeof Juice !== 'undefined') Juice.warm(on, x, y);
  }
  function clear(){ pn = 0; parts.count = 0; if (typeof Juice !== 'undefined') Juice.clear(); for (const r of rings){ r.m.visible = false; r.until = -1; } for (const a of arcs){ a.g.visible = false; a.at = -9; } for (const f of flyers) Render.give(f.o.userData.poolId, f.o); flyers.length = 0; }

  function update(t, dt){
    vt = t;
    // частицы
    let n = 0;
    for (let i = pn - 1; i >= 0; i--){
      const p = PP[i]; p.life += dt;
      if (p.life >= p.max){ PP[i] = PP[pn - 1]; PP[pn - 1] = p; pn--; continue; }   // снять: поменять с последним активным
      p.vy -= FXCFG.GRAVITY * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.03){ p.y = 0.03; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; }
    }
    for (let i = 0; i < pn; i++){ const p = PP[i], k = 1 - p.life / p.max; dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.life * 9, p.life * 7, 0); dummy.scale.setScalar(p.s * (0.4 + 0.6 * k)); dummy.updateMatrix(); parts.setMatrixAt(n, dummy.matrix); parts.setColorAt(n, col.setHex(p.c)); n++; }
    parts.count = n; parts.instanceMatrix.needsUpdate = true; if (parts.instanceColor) parts.instanceColor.needsUpdate = true;
    // кольца
    for (const r of rings){
      if (!r.m.visible) continue;
      const u = (vt - r.at) / (r.until - r.at); if (u >= 1 || u < 0){ r.m.visible = false; continue; }
      const s = r.r0 + (r.r1 - r.r0) * (1 - (1 - u) * (1 - u)); r.m.scale.set(s, s, 1); r.m.material.opacity = 0.9 * (1 - u);
    }
    for (const a of arcs){
      if (!a.g.visible) continue; const u = (vt - a.at) / FXCFG.ARC_S;
      if (u >= 1 || u < 0){ a.g.visible = false; continue; }
      const k = 0.85 + 0.15 * u; a.g.scale.set(k * (a.sx || 1), 1, k * (a.sz || 1)); a.m.material.opacity = a.base * (1 - u);
    }
    // разряды искр
    for (let i = zaps.length - 1; i >= 0; i--){ const z = zaps[i], u = (vt - z.at) / z.dur; if (u >= 1 || u < 0){ pathFree(z.pt); zaps.splice(i, 1); } else z.pt.m.material.opacity = 0.95 * (1 - u); }
    // перелёты
    for (let i = flyers.length - 1; i >= 0; i--){
      const f = flyers[i], u = (vt - f.at) / f.dur;
      if (u < 0){ f.o.visible = false; continue; }
      if (u >= 1){ Render.give(f.o.userData.poolId, f.o); flyers.splice(i, 1); if (typeof Juice !== 'undefined') Juice.land(f.to[0], f.to[1], f.o.userData.poolId === 'res_metal'); if (f.onArrive) f.onArrive(); continue; }
      f.o.visible = true; const k = u * u * (3 - 2 * u);
      f.o.position.set(f.from[0] + (f.to[0] - f.from[0]) * k, (f.from[2] || 0.5) + ((f.to[2] || 0.5) - (f.from[2] || 0.5)) * k + Math.sin(u * Math.PI) * f.h, -(f.from[1] + (f.to[1] - f.from[1]) * k));
      f.o.rotation.set(u * 4, u * 6, 0); f.o.scale.setScalar(1.2);
    }
    if (typeof Juice !== 'undefined') Juice.update(t, dt);
  }
  return { init, setReduced, burst, ring, swingArc, makeProgressRing, setProgressRing, makeGlowDisc, glowTake, glowFree, beamTake, beamFree,
    makeZone, setZone, trailTake, trailPush, trailFree, pathTake, pathSet, pathFree, spark, zap, threadsBegin, thread, threadsEnd, lamp, shotMesh, fly, flying, warm, clear, update };
})();
