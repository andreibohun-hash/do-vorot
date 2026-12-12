'use strict';
// juice.js — пакет «Сочность»: цифры урона, кляксы и ошмётки, которые лежат до конца рейда, пыль, искры, вспышка по
// краям экрана, подача уровня, выхлоп пикапа, шевроны волны, отклики фермы. Всё в сцене (PROTO-BASE §9), из пулов,
// без аллокаций в кадре; время — визуальные часы оболочки (FX.update → Juice.update, замирают на стоп-кадре).
// Референс и разбор — art/ref/ref-sheet.jpg, art/FEEL-GAP.md.
const JCFG = {
  WORLD: 260,         // спрайтов «в мире» (пыль, слизь, шевроны) — с проверкой глубины
  TOP: 200,           // цифры и надписи — поверх толпы
  GLOW: 260,          // свечение (звёзды, вспышки, искры) — аддитивно, поверх
  DEBRIS: 280,        // ошмётков на поле: кольцевой буфер до конца рейда
  STAINS: 220,        // пятен слизи на земле: кольцевой буфер до конца рейда
  FADE_TAIL: 40,      // столько самых старых пятен и ошмётков «высыхают» (уменьшаются) перед затиранием
  NUM_H: 0.42,        // высота цифры урона, м (0.3.2: 0,5 → 0,42 — не закрывает бой)
  NUM_HEAVY_H: 0.7,   // высота цифры сильного удара, м
  NUM_S: 0.55,        // жизнь цифры, с
  NUM_HEAVY_S: 0.85,
  NUM_STACK: 0.34,    // шаг стопки цифр при серии по одному зомби, м
  NUM_STACK_S: 0.45,  // окно серии, с
  GRAV: 15,           // м/с²
  GOO: 0x9ed65a,      // слизь «игрушечная», без натуральной крови
  STAIN: 0x6d8c45,    // пятно на земле — приглушённое, чтобы добыча поверх читалась
  VIG_S: 0.38,        // сколько гаснет вспышка по краям экрана, с
  LEVEL_DELAY: 0.45,  // пауза между вспышкой уровня и карточками, с
  WARN_EVERY: 0.28,   // шаг бегущих шевронов у входа волны, с
  // v0.4 §7 «В толпе сначала сокращать останки»: живых на поле больше CROWD1/CROWD2 → ошмётков, капель и пятен ×K1/×K2
  CROWD1: 18, CROWD2: 36, CROWD_K1: 0.5, CROWD_K2: 0.25,
};
const Juice = (() => {
  let scene = null, tex = null, W = null, T = null, L = null, D = null, ST = null, vig = null, reduced = false, vt = 0;
  const jr = mulberry32(0x6a756963);                       // визуальный разброс — от сида (PROTO-BASE §5)
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const CELL = [];                                         // uv-прямоугольники атласа [u0, v0, du, dv]
  const C = { PLUS: 10, MINUS: 11, BANG: 12, PUFF: 16, STAR: 17, GOO: 18, GOO2: 19, DOT: 20, CHEV: 21, STREAK: 22, RING: 23, WORD: 32 };

  // --- атлас 512×512, клетки 64 px: цифры, знаки, пух, звезда, кляксы, шеврон, искра; слово «УРОВЕНЬ!» на 4 клетки ---
  function drawAtlas(c){
    const g = c.getContext('2d'); g.clearRect(0, 0, 512, 512);
    const cell = (i, f) => { g.save(); g.translate((i % 8) * 64 + 32, Math.floor(i / 8) * 64 + 32); f(); g.restore(); };
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const glyph = (i, s, size) => cell(i, () => { g.font = '900 ' + (size || 52) + 'px Nunito, "Arial Black", sans-serif'; g.lineWidth = 11; g.strokeStyle = '#2b2219'; g.strokeText(s, 0, 3); g.fillStyle = '#fff'; g.fillText(s, 0, 3); });
    for (let d = 0; d < 10; d++) glyph(d, String(d));
    glyph(C.PLUS, '+'); glyph(C.MINUS, '−'); glyph(C.BANG, '!');
    cell(C.PUFF, () => { const r = g.createRadialGradient(0, 0, 2, 0, 0, 30); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.55, 'rgba(255,255,255,0.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.beginPath(); g.arc(0, 0, 31, 0, 7); g.fill(); });
    cell(C.STAR, () => {
      const r = g.createRadialGradient(0, 0, 0, 0, 0, 30); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); for (let k = 0; k < 8; k++){ const a = k * Math.PI / 4, rr = k % 2 ? 6 : 30; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill();
    });
    // клякса: крупные «пиксели» 4 px, как у воксельных брызг референса; край чуть темнее — читается объём
    const blob = (i, seed) => cell(i, () => {
      const rr = mulberry32(seed), lobes = []; for (let k = 0; k < 6; k++){ const a = rr() * 6.28, d = 8 + rr() * 14; lobes.push([Math.cos(a) * d, Math.sin(a) * d, 6 + rr() * 9]); }
      for (let y = -30; y < 30; y += 4) for (let x = -30; x < 30; x += 4){
        let f = Math.hypot(x + 2, y + 2) < 14 ? 1 : 0; for (const [lx, ly, lr] of lobes) if (Math.hypot(x + 2 - lx, y + 2 - ly) < lr) f = 1;
        if (!f) continue; let edge = 0; for (const [ox, oy] of [[4, 0], [-4, 0], [0, 4], [0, -4]]){ let ff = Math.hypot(x + 2 + ox, y + 2 + oy) < 14; for (const [lx, ly, lr] of lobes) if (Math.hypot(x + 2 + ox - lx, y + 2 + oy - ly) < lr) ff = true; if (!ff) edge = 1; }
        g.fillStyle = edge ? '#b9b9b9' : '#ffffff'; g.fillRect(x, y, 4, 4);
      }
      for (let k = 0; k < 5; k++){ const a = rr() * 6.28, d = 24 + rr() * 5; g.fillStyle = '#e8e8e8'; g.fillRect(Math.round(Math.cos(a) * d / 4) * 4, Math.round(Math.sin(a) * d / 4) * 4, 4, 4); }
    });
    blob(C.GOO, 11); blob(C.GOO2, 29);
    cell(C.DOT, () => { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill(); });
    cell(C.CHEV, () => { g.lineWidth = 12; g.lineCap = 'round'; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(-14, -20); g.lineTo(10, 0); g.lineTo(-14, 20); g.stroke(); });
    cell(C.STREAK, () => { const r = g.createLinearGradient(0, -30, 0, 30); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.5, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-4, -30, 8, 60); });
    cell(C.RING, () => { g.lineWidth = 5; g.strokeStyle = '#fff'; g.beginPath(); g.arc(0, 0, 26, 0, 7); g.stroke(); });
    g.save(); g.translate(128, 4 * 64 + 32); g.font = '900 50px Nunito, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 11; g.strokeStyle = '#2b2219'; g.strokeText('УРОВЕНЬ!', 0, 3); g.fillStyle = '#fff'; g.fillText('УРОВЕНЬ!', 0, 3); g.restore();
  }
  function cellsUV(){
    for (let i = 0; i < 64; i++){ const cx = i % 8, cy = Math.floor(i / 8); CELL[i] = [cx / 8, 1 - (cy + 1) / 8, 1 / 8, 1 / 8]; }
    CELL[C.WORD] = [0, 1 - 5 / 8, 4 / 8, 1 / 8];
  }

  // --- спрайты-билборды: один InstancedBufferGeometry и один draw call на пул; flat = лежит на земле ---
  const VS = `attribute vec3 aPos; attribute vec4 aSR; attribute vec4 aUV; attribute vec4 aCol; attribute vec2 aOff;
    varying vec2 vUv; varying vec4 vCol;
    void main(){
      float c = cos(aSR.z), s = sin(aSR.z); vec2 p = position.xy + aOff;
      vec2 q = vec2(p.x * c - p.y * s, p.x * s + p.y * c) * aSR.xy;
      vec4 mv;
      if (aCol.a < 0.0) mv = modelViewMatrix * vec4(aPos + vec3(q.x, 0.0, -q.y), 1.0);
      else { mv = modelViewMatrix * vec4(aPos, 1.0); mv.xy += q; }
      gl_Position = projectionMatrix * mv;
      vUv = aUV.xy + (position.xy + 0.5) * aUV.zw; vCol = vec4(aCol.rgb, abs(aCol.a));
    }`;
  const FSH = `uniform sampler2D map; varying vec2 vUv; varying vec4 vCol;
    void main(){ vec4 t = texture2D(map, vUv); float a = t.a * vCol.a; if (a < 0.01) discard; gl_FragColor = vec4(t.rgb * vCol.rgb, a); }`;
  function makePool(cap, depth, add, order){
    const geo = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1);
    geo.setIndex(quad.index); geo.setAttribute('position', quad.getAttribute('position'));
    const A = k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
    const at = { aPos: A(3), aSR: A(4), aUV: A(4), aCol: A(4), aOff: A(2) };
    for (const k in at) geo.setAttribute(k, at[k]);
    geo.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex } }, vertexShader: VS, fragmentShader: FSH, transparent: true, depthWrite: false, depthTest: depth, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh);
    const it = []; for (let i = 0; i < cap; i++) it.push({ on: false });
    return { mesh, geo, at, it, cap, cur: 0, last: 0 };
  }
  function reset(q){
    q.on = true; q.x = 0; q.y = 0; q.z = 0; q.vx = 0; q.vy = 0; q.vz = 0; q.g = 0; q.drag = 0; q.floor = -9; q.age = 0; q.life = 0.5; q.delay = 0;
    q.w = 1; q.h = 1; q.s0 = 1; q.s1 = 1; q.ease = 1; q.pop = 0; q.a = 1; q.aIn = 0; q.aOut = 0.6; q.rot = 0; q.vr = 0; q.cell = C.PUFF;
    q.r = 1; q.gg = 1; q.b = 1; q.flat = false; q.ox = 0; q.oy = 0; q.spin = false; return q;
  }
  // занять спрайт: свободный по кругу; пул полон — затирается следующий по кругу (самый старый из занятых рядом)
  function sp(pool){
    for (let i = 0; i < pool.cap; i++){ const k = (pool.cur + i) % pool.cap, q = pool.it[k]; if (!q.on){ pool.cur = (k + 1) % pool.cap; return reset(q); } }
    const q = pool.it[pool.cur]; pool.cur = (pool.cur + 1) % pool.cap; return reset(q);
  }
  function tint(q, hex){ col.setHex(hex); q.r = col.r; q.gg = col.g; q.b = col.b; return q; }
  function stepPool(pool, dt){
    const P = pool.at.aPos.array, SR = pool.at.aSR.array, UV = pool.at.aUV.array, CO = pool.at.aCol.array, O = pool.at.aOff.array;
    let n = 0;
    for (let i = 0; i < pool.cap; i++){
      const q = pool.it[i]; if (!q.on) continue;
      if (q.delay > 0){ q.delay -= dt; if (q.delay > 0) continue; }
      q.age += dt; const u = q.age / q.life; if (u >= 1){ q.on = false; continue; }
      if (q.drag){ const k = Math.exp(-q.drag * dt); q.vx *= k; q.vy *= k; q.vz *= k; }
      q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.y < q.floor){ q.y = q.floor; q.vy *= -0.3; q.vx *= 0.55; q.vz *= 0.55; }
      q.rot += q.vr * dt;
      const e = q.ease ? 1 - (1 - u) * (1 - u) : u; let s = q.s0 + (q.s1 - q.s0) * e;
      if (q.pop && q.age < 0.18 && !reduced) s *= 1 + q.pop * (1 - EASE.back(q.age / 0.18, 2.5));   // выскакивает с перелётом
      let a = q.a; if (q.aIn > 0 && q.age < q.aIn) a *= q.age / q.aIn; if (u > q.aOut) a *= (1 - u) / (1 - q.aOut);
      const c = CELL[q.cell];
      P[n * 3] = q.x; P[n * 3 + 1] = q.y; P[n * 3 + 2] = q.z;
      SR[n * 4] = q.w * s; SR[n * 4 + 1] = q.h * s; SR[n * 4 + 2] = q.spin ? Math.atan2(q.vy, Math.hypot(q.vx, q.vz)) : q.rot; SR[n * 4 + 3] = 0;
      UV[n * 4] = c[0]; UV[n * 4 + 1] = c[1]; UV[n * 4 + 2] = c[2]; UV[n * 4 + 3] = c[3];
      CO[n * 4] = q.r; CO[n * 4 + 1] = q.gg; CO[n * 4 + 2] = q.b; CO[n * 4 + 3] = q.flat ? -Math.max(0.001, a) : a;   // знак альфы = «лежит на земле»
      O[n * 2] = q.ox; O[n * 2 + 1] = q.oy;
      n++;
    }
    pool.geo.instanceCount = n;
    if (n || pool.last){ for (const k in pool.at) pool.at[k].needsUpdate = true; }
    pool.last = n;
  }

  // --- кольцевые буферы «поле помнит бой»: ошмётки (кубики) и пятна (плоские кляксы) до конца рейда ---
  function makeRing(cap, mesh){
    const it = []; for (let i = 0; i < cap; i++) it.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, vr: 0, sx: 1, sy: 1, sz: 1, k: 1, age: 0, moving: false });
    mesh.count = 0; mesh.frustumCulled = false; scene.add(mesh);
    return { mesh, it, cap, head: 0, count: 0, active: 0, tailDirty: false };
  }
  function ringAdd(R0, hex){
    const i = R0.head, q = R0.it[i]; R0.head = (R0.head + 1) % R0.cap; R0.count = Math.min(R0.cap, R0.count + 1);
    q.age = 0; q.k = 1; q.moving = true; R0.active++;
    R0.mesh.setColorAt(i, col.setHex(hex)); R0.mesh.instanceColor.needsUpdate = true; R0.mesh.count = R0.count;
    if (R0.count === R0.cap) R0.tailDirty = true;
    return q;
  }
  function ringMatrix(R0, i){
    const q = R0.it[i]; dummy.position.set(q.x, q.y, q.z); dummy.rotation.set(q.rx, q.ry, q.rz);
    dummy.scale.set(q.sx * q.k, q.sy * q.k, q.sz * q.k); dummy.updateMatrix(); R0.mesh.setMatrixAt(i, dummy.matrix);
  }
  // самые старые FADE_TAIL «высыхают» по возрасту в очереди: следующий к затиранию почти исчез
  function ringTail(R0){
    if (!R0.tailDirty) return; R0.tailDirty = false;
    for (let j = 0; j < JCFG.FADE_TAIL; j++){ const i = (R0.head + j) % R0.cap, q = R0.it[i]; if (q.moving) continue; q.k = (j + 1) / (JCFG.FADE_TAIL + 1); ringMatrix(R0, i); }
    R0.mesh.instanceMatrix.needsUpdate = true;
  }
  function stepDebris(dt){
    const R0 = D; if (!R0.active) { ringTail(R0); return; }
    let act = 0;
    for (let i = 0; i < R0.count; i++){
      const q = R0.it[i]; if (!q.moving) continue;
      q.age += dt; q.vy -= JCFG.GRAV * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      q.rx += q.vr * dt; q.rz += q.vr * 0.7 * dt;
      const fl = q.sy * 0.5;
      if (q.y < fl){ q.y = fl; q.vy *= -0.32; q.vx *= 0.55; q.vz *= 0.55; q.vr *= 0.5;
        if (Math.abs(q.vy) < 0.6 && q.vx * q.vx + q.vz * q.vz < 0.05){ q.vy = 0; q.moving = false; q.rx = Math.round(q.rx / (Math.PI / 2)) * Math.PI / 2; q.rz = Math.round(q.rz / (Math.PI / 2)) * Math.PI / 2; } }
      if (q.age > 2.5) q.moving = false;   // страховка: лёг
      if (q.moving) act++;
      ringMatrix(R0, i);
    }
    R0.active = act; R0.mesh.instanceMatrix.needsUpdate = true; ringTail(R0);
  }
  function stepStains(dt){
    const R0 = ST; if (!R0.active){ ringTail(R0); return; }
    let act = 0;
    for (let i = 0; i < R0.count; i++){
      const q = R0.it[i]; if (!q.moving) continue;
      q.age += dt; const u = Math.min(1, q.age / 0.16); q.k = 0.35 + 0.65 * (1 - (1 - u) * (1 - u));
      if (u >= 1){ q.moving = false; q.k = 1; } else act++;
      ringMatrix(R0, i);
    }
    R0.active = act; R0.mesh.instanceMatrix.needsUpdate = true; ringTail(R0);
  }

  // --- вспышка по краям экрана: полноэкранный квад в клип-пространстве ---
  function makeVignette(){
    const mat = new THREE.ShaderMaterial({ uniforms: { uAmt: { value: 0 }, uCol: { value: new THREE.Color(0xd8402c) }, uAsp: { value: 0.46 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform float uAmt; uniform vec3 uCol; uniform float uAsp; varying vec2 vUv;
        void main(){ vec2 d = (vUv - 0.5) * vec2(uAsp * 2.0, 1.0); float e = length(vec2(d.x, d.y * 1.15));
          float a = smoothstep(0.28, 0.62, e) * uAmt; if (a < 0.003) discard; gl_FragColor = vec4(uCol, a); }`,
      transparent: true, depthTest: false, depthWrite: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); m.frustumCulled = false; m.renderOrder = 30; scene.add(m);
    return { m, amt: 0, hold: 0, dur: JCFG.VIG_S };
  }
  function flash(hex, amt, dur, hold){
    if (!vig) return; if (reduced) amt *= 0.35;
    if (amt < vig.amt) return; vig.amt = amt; vig.dur = dur || JCFG.VIG_S; vig.hold = hold || 0; vig.m.material.uniforms.uCol.value.setHex(hex);
  }

  function init(sc){
    scene = sc; cellsUV();
    const c = document.createElement('canvas'); c.width = c.height = 512; drawAtlas(c);
    tex = new THREE.CanvasTexture(c); tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    try { if (document.fonts) document.fonts.load('900 52px Nunito').then(() => { drawAtlas(c); tex.needsUpdate = true; }).catch(() => {}); } catch (e) {}
    W = makePool(JCFG.WORLD, true, false, 1);
    L = makePool(JCFG.GLOW, false, true, 8);
    T = makePool(JCFG.TOP, false, false, 9);
    const dm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), JCFG.DEBRIS);
    for (let i = 0; i < JCFG.DEBRIS; i++) dm.setColorAt(i, col.setHex(0xffffff));
    D = makeRing(JCFG.DEBRIS, dm);
    const sg = new THREE.PlaneGeometry(1, 1); sg.rotateX(-Math.PI / 2);
    const uv = sg.attributes.uv, cc = CELL[C.GOO2]; for (let i = 0; i < uv.count; i++) uv.setXY(i, cc[0] + uv.getX(i) * cc[2], cc[1] + uv.getY(i) * cc[3]);
    const sm = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), JCFG.STAINS);
    for (let i = 0; i < JCFG.STAINS; i++) sm.setColorAt(i, col.setHex(0xffffff));
    sm.renderOrder = 0; ST = makeRing(JCFG.STAINS, sm);
    vig = makeVignette();
  }
  function setReduced(on){ reduced = !!on; }
  const nn = n => reduced ? Math.ceil(n / 2) : n;
  let crowdK = 1;                                            // доля останков в толпе (afterSync)
  const nr = n => Math.max(1, Math.round(nn(n) * crowdK));

  // --- кирпичики ---
  // координаты ядра: x, y (вглубь), h — высота; в сцене X = x, Z = −y
  function puff(x, h, y, hex, size, life, vx, vy, vz, a){
    const q = tint(sp(W), hex); q.x = x; q.y = h; q.z = -y; q.vx = vx || 0; q.vy = vy || 0; q.vz = -(vz || 0); q.drag = 2.5;
    q.s0 = size * 0.45; q.s1 = size; q.life = life; q.a = a === undefined ? 0.7 : a; q.aOut = 0.35; q.rot = jr() * 6.28; q.vr = (jr() - 0.5) * 2; q.cell = C.PUFF; return q;
  }
  function star(x, h, y, hex, size, life, vx, vy, vz){
    const q = tint(sp(L), hex); q.x = x; q.y = h; q.z = -y; q.vx = vx || 0; q.vy = vy || 0; q.vz = -(vz || 0); q.drag = 3;
    q.s0 = size; q.s1 = size * 0.15; q.ease = 0; q.life = life; q.aOut = 0.5; q.rot = jr() * 6.28; q.vr = (jr() - 0.5) * 6; q.cell = C.STAR; return q;
  }
  function flashAt(x, h, y, hex, size, life){ const q = tint(sp(L), hex); q.x = x; q.y = h; q.z = -y; q.s0 = size * 0.4; q.s1 = size; q.life = life; q.aOut = 0.2; q.rot = jr() * 6.28; q.cell = C.STAR; return q; }
  function streaks(x, h, y, hex, n, len, life){
    for (let i = 0; i < n; i++){ const q = tint(sp(L), hex), a = jr() * 6.28; q.x = x; q.y = h; q.z = -y; q.w = 0.32; q.h = len; q.s0 = 1; q.s1 = 0.2; q.ease = 0; q.life = life; q.aOut = 0.3; q.rot = a; q.cell = C.STREAK;
      q.ox = 0; q.oy = 0.55; }        // сдвиг вдоль своей оси — лучи расходятся из точки
  }
  function droplets(x, h, y, dx, dy, n, speed, hex){
    for (let i = 0; i < nr(n); i++){
      const q = tint(sp(W), hex || JCFG.GOO), a = Math.atan2(dy, dx) + (jr() - 0.5) * 2.2, v = speed * (0.5 + jr() * 0.7);
      q.x = x; q.y = h; q.z = -y; q.vx = Math.cos(a) * v; q.vz = -Math.sin(a) * v; q.vy = 2 + jr() * 3.5; q.g = JCFG.GRAV; q.floor = 0.05;
      q.s0 = q.s1 = 0.16 + jr() * 0.14; q.life = 0.45 + jr() * 0.25; q.aOut = 0.7; q.rot = jr() * 6.28; q.vr = (jr() - 0.5) * 10; q.cell = jr() < 0.5 ? C.GOO : C.GOO2;
    }
  }
  function chunks(x, h, y, dx, dy, n, speed, pal, size){
    for (let i = 0; i < nr(n); i++){
      const q = ringAdd(D, pal[Math.floor(jr() * pal.length)]), a = Math.atan2(dy, dx) + (jr() - 0.5) * 2.6, v = speed * (0.35 + jr() * 0.8), s = (size || 0.12) * (0.6 + jr() * 0.8);
      q.x = x + (jr() - 0.5) * 0.3; q.y = h; q.z = -(y + (jr() - 0.5) * 0.3); q.vx = Math.cos(a) * v; q.vz = -Math.sin(a) * v; q.vy = 2.5 + jr() * 4;
      q.rx = jr() * 6; q.ry = jr() * 6; q.rz = jr() * 6; q.vr = (jr() - 0.5) * 16; q.sx = s * (0.8 + jr() * 0.8); q.sy = s * (0.6 + jr() * 0.5); q.sz = s * (0.8 + jr() * 0.6);
    }
  }
  function stain(x, y, size, hex){
    if (crowdK < 1 && jr() > crowdK) return;
    const q = ringAdd(ST, hex || JCFG.STAIN); q.x = x; q.y = 0.012 + (ST.head % 7) * 0.0006; q.z = -y; q.rx = 0; q.ry = jr() * 6.28; q.rz = 0; q.sx = q.sz = size * (0.8 + jr() * 0.45); q.sy = 1; q.k = 0.35;
  }
  // цифра урона: по цифре на спрайт, общий полёт; серия по одному зомби — стопкой выше
  const stack = new Map();
  function number(val, x, y, h, hex, big, id, sign){
    const s = String(Math.max(0, Math.round(val))), len = s.length + (sign ? 1 : 0) + (big ? 1 : 0);
    let k = 0;
    if (id !== undefined){ const st = stack.get(id); if (st && vt - st.t < JCFG.NUM_STACK_S){ k = Math.min(4, st.k + 1); st.k = k; st.t = vt; } else if (st){ st.k = 0; st.t = vt; } else if (stack.size < 400) stack.set(id, { t: vt, k: 0 }); }
    const H = big ? JCFG.NUM_HEAVY_H : JCFG.NUM_H, life = big ? JCFG.NUM_HEAVY_S : JCFG.NUM_S, drift = (jr() - 0.5) * 0.5;
    for (let i = 0; i < len; i++){
      const q = tint(sp(T), hex); let cell;
      if (sign && i === 0) cell = sign; else if (big && i === len - 1) cell = C.BANG; else cell = +s[i - (sign ? 1 : 0)];
      q.cell = cell; q.x = x; q.y = h + k * JCFG.NUM_STACK; q.z = -y; q.vx = drift; q.vy = 1.5; q.drag = 2.2; q.w = q.h = H; q.ox = (i - (len - 1) / 2) * 0.56; q.oy = 0;
      q.life = life; q.aOut = 0.62; q.pop = big ? 0.7 : 0.45;
    }
  }

  // --- события ядра ---
  const ZPAL = [0x93a383, 0x748566, 0x5f6b7d, 0x6a7282, 0x56584f, 0x9ed65a];   // кожа, рубашки, штаны, слизь
  const LPAL = [0x5f6b5a, 0x8a6d4c, 0x748566, 0x9ed65a];
  const SRC_HEX = { bat: 0xfff4dc, disc: 0xfff4dc, nail: 0xe8eef2, spark: 0xa8ecff, alarm: 0xffd08a };
  let swingKills = 0, swingAt = -9;
  function onRaidEvent(e, R, vt0){
    if (!W) return; vt = vt0;
    const H = R.hero;
    switch (e.type){
      case 'hit': {
        if (e.src === 'shove') break;
        const dx = e.dx || 0, dy = e.dy || 0, cx = e.x - dx * 0.35, cy = e.y - dy * 0.35, heavy = !!e.heavy;
        number(e.dmg, e.x, e.y, 2.35, heavy ? 0xffb43c : (SRC_HEX[e.src] || 0xfff4dc), heavy, e.id);
        flashAt(cx, 1.05, cy, heavy ? 0xffe08a : 0xffffff, heavy ? 2.4 : 1.25, heavy ? 0.16 : 0.1);
        if (heavy){ streaks(cx, 1.05, cy, 0xffe6a8, nn(6), 1.6, 0.16); chunks(e.x, 1.0, e.y, dx, dy, 3, 3.5, ZPAL, 0.1); }
        if (e.src === 'disc'){ streaks(cx, 0.95, cy, 0xffc070, nn(3), 1.1, 0.12); }
        if (e.src === 'spark') star(e.x, 1.2, e.y, 0x9fe8ff, 1.2, 0.22);
        droplets(e.x, 1.0, e.y, dx, dy, heavy ? 4 : 2, heavy ? 4.5 : 3);
        if (e.kill){
          const big = e.kind === 'loader', m = big ? 1.6 : 1;
          const bl = tint(sp(W), JCFG.GOO); bl.x = e.x; bl.y = 0.95 * m; bl.z = -e.y; bl.s0 = 0.4 * m; bl.s1 = 1.45 * m; bl.life = 0.3; bl.a = 0.85; bl.aOut = 0.3; bl.rot = jr() * 6.28; bl.cell = jr() < 0.5 ? C.GOO : C.GOO2;
          flashAt(e.x, 1.0, e.y, 0xf4ffe0, 2.0 * m, 0.12);
          puff(e.x, 0.6, e.y, 0xb9c4a6, 1.0 * m, 0.4, 0, 0.8, 0, 0.35);
          droplets(e.x, 1.0, e.y, dx, dy, big ? 9 : 5, 4.5);
          chunks(e.x, 0.9, e.y, dx, dy, big ? 12 : 6, 3.2, big ? LPAL : ZPAL, big ? 0.17 : 0.12);
          stain(e.x + dx * 0.3, e.y + dy * 0.3, (big ? 1.9 : 1.15));
          if (e.src === 'bat'){ if (vt - swingAt > 0.05){ swingAt = vt; swingKills = 0; } swingKills++; if (swingKills === 3){ Render.shake(dx * 0.5, -dy * 0.5); Sfx.vibrate(12); } }
          if (big){ Render.shake(dx * 0.8, -dy * 0.8); Sfx.vibrate(20); }
          stack.delete(e.id);
        }
        break;
      }
      case 'heroHurt': {
        const l = Math.hypot(e.dx || 0, e.dy || 0) || 1, dx = (e.dx || 0) / l, dy = (e.dy || 0) / l;
        flash(0xd8402c, 0.6 + Math.min(0.3, (e.dmg || 0) * 0.02), JCFG.VIG_S);
        Render.shake(dx * 0.7, -dy * 0.7);
        number(e.dmg || 0, H.x + 1.0, H.y + 0.3, 2.5, 0xff6a50, false, undefined, C.MINUS);   // сбоку от героя, не на нём
        flashAt(H.x - dx * 0.4, 1.1, H.y - dy * 0.4, 0xff8a70, 1.4, 0.12);
        break;
      }
      case 'death': flash(0xb8301f, 0.95, 1.2, 0.4); break;
      case 'pickup': {
        if (e.kind === 'xp') break;   // вспышка — когда жетон долетит (render.js → Juice.xpIn)
        const hex = e.kind === 'item' ? 0xffd36b : e.id === 'metal' ? 0xe6eef5 : 0xffd08a, n = e.kind === 'item' ? 10 : 5;
        flashAt(H.x, 1.2, H.y, hex, e.kind === 'item' ? 2.6 : 1.6, 0.16);
        for (let i = 0; i < nn(n); i++){ const a = i / n * 6.28 + jr(), v = 2.2 + jr() * 1.5; star(H.x, 1.2, H.y, hex, 0.5 + jr() * 0.3, 0.35 + jr() * 0.15, Math.cos(a) * v, 1.5 + jr() * 2, Math.sin(a) * v); }
        if (e.kind === 'item') flash(0xffd36b, 0.3, 0.5);
        break;
      }
      case 'levelup': {
        const p = tint(sp(L), 0xffe08a); p.x = H.x; p.y = 3.2; p.z = -H.y; p.w = 1.5; p.h = 7; p.s0 = 0.4; p.s1 = 1; p.life = 0.7; p.aOut = 0.4; p.cell = C.PUFF;
        flashAt(H.x, 1.2, H.y, 0xfff2b0, 3.2, 0.25);
        for (let i = 0; i < nn(16); i++){ const a = i / 16 * 6.28, v = 1.6 + jr() * 2.2; const q = star(H.x, 0.8, H.y, i % 3 ? 0xffe08a : 0xbff05c, 0.6 + jr() * 0.4, 0.8 + jr() * 0.3, Math.cos(a) * v, 5 + jr() * 3, Math.sin(a) * v); q.g = 7; q.drag = 1.2; }
        const w = tint(sp(T), 0xffd34a); w.cell = C.WORD; w.x = H.x; w.y = 3.4; w.z = -H.y; w.w = 3.3; w.h = 0.82; w.vy = 0.6; w.drag = 2; w.life = 1.1; w.aOut = 0.7; w.pop = 0.6;
        flash(0xffd36b, 0.4, 0.55);
        break;
      }
      case 'stashStart': { const s = R.stashes.find(q => q.id === e.id) || H; puff(s.x, 0.4, s.y, 0xd8c3a0, 0.9, 0.4, 0, 0.6, 0, 0.45); break; }
      case 'stashOpen': {
        const s = R.stashes.find(q => q.id === e.id) || H, ws = e.kind === 'workshop', metal = e.res === 'metal';
        const m = ws ? 1.5 : 1;
        flashAt(s.x, 0.9, s.y, e.uniq ? 0xffd36b : 0xfff2d0, 2.6 * m, 0.2);
        for (let i = 0; i < nn(10); i++){ const a = i / 10 * 6.28 + jr() * 0.4, v = 2.6 + jr() * 1.4; puff(s.x + Math.cos(a) * 0.5, 0.25, s.y + Math.sin(a) * 0.5, 0xf4ead6, 1.0 * m, 0.6 + jr() * 0.2, Math.cos(a) * v, 0.4, Math.sin(a) * v, 0.6); }
        chunks(s.x, 0.8, s.y, H.x - s.x, H.y - s.y, ws ? 12 : 8, 3.5, metal ? [0x9aa4ad, 0x5f6870, 0xc7773d] : [0xd59b4d, 0x9c6a30, 0xe8c07c], 0.11);
        // фонтан добычи: искры материала вверх и к герою
        for (let i = 0; i < nn(ws ? 14 : 8); i++){ const a = Math.atan2(H.y - s.y, H.x - s.x) + (jr() - 0.5) * 1.6, v = 1.5 + jr() * 2; const q = star(s.x, 0.9, s.y, metal ? 0xe6eef5 : 0xffd08a, 0.45 + jr() * 0.3, 0.6 + jr() * 0.3, Math.cos(a) * v, 5 + jr() * 3, Math.sin(a) * v); q.g = 11; q.drag = 0.8; }
        if (e.uniq){ for (let i = 0; i < nn(12); i++){ const a = i / 12 * 6.28; star(s.x, 2.3, s.y, 0xffd36b, 0.8, 0.7, Math.cos(a) * 3, 0.5, Math.sin(a) * 3); } flash(0xffd36b, 0.35, 0.7); }
        Sfx.vibrate(ws ? 18 : 10);
        break;
      }
      case 'truckStart': { const t = tailPipe(R, 0); for (let i = 0; i < 3; i++) puff(t.x, 0.35, t.y, 0x6f6a66, 0.9, 0.7, 1.5 + i * 0.5, 0.6, (jr() - 0.5), 0.75).delay = i * 0.12; break; }
      case 'extract': {
        exAt = vt; const B = R.truck.body || R.truck;
        const cx = B.x + (B.w || 0) / 2, cy = B.y + (B.h || 0) / 2;
        for (let i = 0; i < nn(14); i++){ const a = i / 14 * 6.28, v = 3 + jr() * 2; puff(cx + Math.cos(a) * 2, 0.3, cy + Math.sin(a) * 1.2, 0xf4ead6, 1.4, 0.8, Math.cos(a) * v, 0.5, Math.sin(a) * v, 0.6); }
        flashAt(cx, 1.4, cy, 0xfff2b0, 3, 0.2); Render.shake(0, 0.6);
        break;
      }
      case 'discCatch': { flashAt(H.x, 1.0, H.y, 0xfff6d8, 1.3, 0.12); for (let i = 0; i < nn(4); i++){ const a = jr() * 6.28; star(H.x, 1.0, H.y, 0xfff6d8, 0.4, 0.2, Math.cos(a) * 3, 1, Math.sin(a) * 3); } break; }
      case 'discThrow': puff(H.x, 0.9, H.y, 0xfff6d8, 0.7, 0.2, Math.cos(e.aim || 0) * 3, 0, Math.sin(e.aim || 0) * 3, 0.35); break;
      case 'nailFire': { const a = e.aim || 0; flashAt(H.x + Math.cos(a) * 0.6, 1.0, H.y + Math.sin(a) * 0.6, 0xfff0c0, 0.8, 0.06); break; }
      case 'bounce': streaks(e.x, 0.9, e.y, 0xfff0c0, nn(4), 1.0, 0.12); break;
      case 'spark': { star(e.tx, 1.0, e.ty, 0x9fe8ff, 1.3, 0.2); for (let i = 0; i < nn(4); i++){ const a = jr() * 6.28; star(e.tx, 1.0, e.ty, 0xd8f6ff, 0.35, 0.25, Math.cos(a) * 3, 2, Math.sin(a) * 3); } break; }
      case 'alarmRing': for (let i = 0; i < nn(8); i++){ const a = i / 8 * 6.28; star(e.x, 0.6, e.y, 0xffb060, 0.6, 0.45, Math.cos(a) * 4, 1.5, Math.sin(a) * 4); } break;
      case 'spawn': if (e.kind === 'loader'){ for (let i = 0; i < nn(8); i++){ const a = i / 8 * 6.28; puff(e.x, 0.3, e.y, 0x8c7f6c, 1.3, 0.7, Math.cos(a) * 2.5, 0.4, Math.sin(a) * 2.5, 0.6); } } else puff(e.x, 0.3, e.y, 0x8c7f6c, 0.9, 0.5, 0, 0.5, 0, 0.45); break;
      case 'drop': puff(e.x, 0.3, e.y, 0xf4ead6, 0.8, 0.4, 0, 0.4, 0, 0.5); break;
      case 'ration': for (let i = 0; i < nn(8); i++){ const a = i / 8 * 6.28; star(H.x, 0.6, H.y, 0x9be36b, 0.5, 0.6, Math.cos(a) * 1.2, 2.5, Math.sin(a) * 1.2); } break;
      default: break;
    }
  }
  function tailPipe(R, d){
    const B = R.truck.body; if (!B) return { x: R.truck.x + 2.5, y: R.truck.y };
    return B.h > B.w ? { x: B.x + B.w * 0.3, y: B.y + B.h + 0.2 - d } : { x: B.x + B.w + 0.25 - d, y: B.y + B.h * 0.28 };
  }

  // --- непрерывное: пыль обыска, выхлоп, отъезд пикапа, шевроны волны ---
  let exAt = -9, acc = { dust: 0, exh: 0, warn: 0 };
  function continuous(R, dt){
    if (R.phase === 'play'){
      acc.dust += dt;
      if (acc.dust > 0.13){ acc.dust = 0; for (const s of R.stashes) if (!s.opened && s.progress > 0){ puff(s.x + (jr() - 0.5) * 1.2, 0.35, s.y + (jr() - 0.5) * 0.8, 0xf4ead6, 0.55 + s.progress * 0.5, 0.45, (jr() - 0.5) * 1.2, 1.0, (jr() - 0.5) * 0.6, 0.55); if (s.progress > 0.5 && jr() < 0.5) chunks(s.x, 0.7, s.y, jr() - 0.5, jr() - 0.5, 1, 2, s.kind === 'workshop' ? [0xe8c07c, 0x9c6a30] : [0xd59b4d, 0xe8c07c], 0.07); } }
      if (R.truck.inZone){ acc.exh += dt; if (acc.exh > 0.16){ acc.exh = 0; const t = tailPipe(R, 0); puff(t.x, 0.35, t.y, 0x7a7571, 0.5 + R.truck.progress * 0.6, 0.6, R.truck.body && R.truck.body.h > R.truck.body.w ? 0 : 1.6, 0.7, R.truck.body && R.truck.body.h > R.truck.body.w ? -1.6 : 0, 0.55); } }
      acc.warn += dt;
      if (acc.warn > JCFG.WARN_EVERY && R.incoming && R.incoming.length){
        acc.warn = 0;
        for (const P of R.incoming){
          const left = P.at - R.t; if (left > 3.2) continue;
          const dx = R.hero.x - P.x, dy = R.hero.y - P.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
          for (let k = -1; k <= 1; k++){
            const q = tint(sp(W), 0xe0533d); q.flat = true; q.cell = C.CHEV; q.x = P.x - uy * k * 0.9 + ux * 0.6; q.y = 0.045; q.z = -(P.y + ux * k * 0.9 + uy * 0.6);
            q.vx = ux * 2.6; q.vz = -uy * 2.6; q.rot = Math.atan2(uy, ux); q.w = q.h = 1.0; q.life = 0.9; q.aIn = 0.12; q.aOut = 0.55; q.a = 0.85;
          }
        }
      }
    } else if (R.phase === 'won' && exAt > 0){
      const u = vt - exAt - 0.3; acc.exh += 1;
      if (u > 0 && u < 2.5 && acc.exh % 3 === 0){ const d = 0.5 * 7 * u * u, t = tailPipe(R, d); puff(t.x, 0.35, t.y, 0x7a7571, 1.0, 0.7, 2, 0.6, 0, 0.6); }
    }
  }

  // --- после синхронизации рейда (render.js): смерть зомби и прыжок опыта поверх поз оболочки ---
  function afterSync(R, vt0, dt){
    if (!W) return; vt = vt0;
    if (R && R.zombies){ let n = 0; for (const z of R.zombies) if (z.hp > 0 && !z.idle) n++; crowdK = n > JCFG.CROWD2 ? JCFG.CROWD_K2 : n > JCFG.CROWD1 ? JCFG.CROWD_K1 : 1; }
    const S = Render.S;
    for (const [, o] of S.zmap){
      if (!o.userData.killed || o.userData.deadAt === undefined) continue;
      const age = vt - o.userData.deadAt, b = o.userData.baseS || o.scale.x;
      // белый вспых и вздутие → схлопывание в кляксу (вместо падения на 0,55 с)
      if (age < 0.06){ const k = age / 0.06; o.scale.setScalar(b * (1 + 0.2 * k)); Models.flash(o, 1.3); }
      else if (age < 0.2){ const k = (age - 0.06) / 0.14; o.scale.set(b * 1.2 * (1 + 0.35 * k), b * 1.2 * Math.max(0.02, 1 - k), b * 1.2 * (1 + 0.35 * k)); Models.flash(o, 1.1 * (1 - k)); }
      else { o.scale.setScalar(0.0001); }
      o.rotation.z *= 0.15; o.position.y = 0;
    }
    // опыт выскакивает с подскоком: высокий прыжок, малый отскок, сплющивание на каждом касании; растёт из точки (outBack)
    for (const p of R.pickups){
      if (p.kind !== 'xp') continue; const age = R.t - p.bornAt; if (age > 0.62 || age < 0) continue;
      const o = S.pmap.get(p.id); if (!o || o.userData.magAt !== undefined) continue;
      const T1 = 0.3, T2 = 0.44;
      const h = age < T1 ? Math.sin(age / T1 * Math.PI) * 0.95 : age < T2 ? Math.sin((age - T1) / (T2 - T1) * Math.PI) * 0.22 : 0;
      o.position.y += h; o.scale.multiplyScalar(EASE.back(age / 0.16, 2.2));
      const coin = o.userData.coin;
      if (coin){
        const land = age >= T1 && age < T1 + 0.1 ? (age - T1) / 0.1 : age >= T2 && age < T2 + 0.12 ? (age - T2) / 0.12 : -1;
        const sq = land >= 0 && !reduced ? EASE.squash(land, 0.35) : [1, 1]; coin.scale.set(sq[0], sq[1], sq[0]);
        coin.rotation.y += EASE.out(age / T2) * Math.PI * 4;   // в прыжке — два оборота, к приземлению гаснут
      }
    }
  }

  // --- ферма ---
  function built(s){ if (!W) return; for (let i = 0; i < nn(14); i++){ const a = i / 14 * 6.28, v = 2.5 + jr() * 1.5; puff(s.x + Math.cos(a) * (s.w || 2) * 0.4, 0.3, s.y + Math.sin(a) * (s.h || 2) * 0.4, 0xf4ead6, 1.2, 0.7, Math.cos(a) * v, 0.5, Math.sin(a) * v, 0.6); }
    for (let i = 0; i < nn(12); i++){ const a = jr() * 6.28; const q = star(s.x, 1.2, s.y, i % 2 ? 0xffe08a : 0xfff6d8, 0.6, 0.8, Math.cos(a) * 2, 5 + jr() * 2, Math.sin(a) * 2); q.g = 8; }
    flashAt(s.x, 1.0, s.y, 0xfff2b0, 3.5, 0.22); }
  function harvest(x, y){ if (!W) return; for (let i = 0; i < nn(9); i++){ const a = i / 9 * 6.28; const q = star(x, 0.5, y, i % 2 ? 0xe0b23c : 0x9be36b, 0.55, 0.7, Math.cos(a) * 1.5, 4.5 + jr() * 1.5, Math.sin(a) * 1.5); q.g = 9; } chunks(x, 0.4, y, 0, 1, 4, 2.2, [0x5fae4a, 0x8ac24f, 0xe0b23c], 0.09); }
  // опыт: хвост искр за летящим жетоном и «впитывание» у груди героя (вспышка, кольцо искр); полоса опыта — RaidX.xpPing
  function xpTrail(x, h, y){ if (!L) return; const q = star(x, h, y, jr() < 0.5 ? 0xffd25a : 0x8fefff, 0.42, 0.2, 0, 0.3, 0); q.drag = 6; }
  function xpIn(x, y){
    if (!L) return;
    flashAt(x, 1.25, y, 0xbff6ff, 1.5, 0.12);
    for (let i = 0; i < nn(5); i++){ const a = jr() * 6.28, v = 1.4 + jr() * 1.2; const q = star(x, 1.25, y, i % 2 ? 0xffd25a : 0x8fefff, 0.4, 0.28, Math.cos(a) * v, 1.6 + jr(), Math.sin(a) * v); q.g = 5; }
    if (typeof RaidX !== 'undefined' && RaidX.xpPing) RaidX.xpPing();
  }
  // шаг героя (render.js, касание на фазе kπ): облачко пыли назад из-под ноги и тихий шаг в такт; на шаге — без пыли
  function step(x, y, sp, fx, fy, side){
    if (typeof Sfx !== 'undefined') Sfx.play('step', { quiet: true, k: Math.min(1, sp), side });
    if (!W || reduced || sp < RCFG.DUST_FROM) return;
    const q = puff(x, 0.08, y, 0xe9dcc0, 0.38 + 0.25 * sp, 0.36, -fx * 1.1 + (jr() - 0.5) * 0.5, 0.55, -fy * 1.1 + (jr() - 0.5) * 0.5, 0.42); q.drag = 3;
    if (jr() < 0.5){ const r = puff(x - fx * 0.15, 0.05, y - fy * 0.15, 0xd8c8a4, 0.28, 0.28, -fx * 0.6, 0.35, -fy * 0.6, 0.32); r.drag = 3; }
  }
  function land(x, y, metal){ if (!W) return; puff(x, 0.25, y, 0xf4ead6, 0.7, 0.35, 0, 0.5, 0, 0.5); if (metal) star(x, 0.4, y, 0xe6eef5, 0.5, 0.15); }

  function update(t, dt){
    if (!W) return; vt = t;
    if (dt > 0 && typeof G !== 'undefined' && G.base === 'raid' && G.R) continuous(G.R, dt);
    stepPool(W, dt); stepPool(L, dt); stepPool(T, dt); stepDebris(dt); stepStains(dt);
    if (vig){
      if (vig.hold > 0) vig.hold -= dt; else if (vig.amt > 0) vig.amt = Math.max(0, vig.amt - dt / vig.dur * Math.max(0.3, vig.amt));
      const u = vig.m.material.uniforms; u.uAmt.value = vig.amt; vig.m.visible = vig.amt > 0.003;
      if (vig.m.visible){ const sz = Render.size(); u.uAsp.value = sz.h ? sz.w / sz.h : 0.46; }
    }
  }
  // прогрев: все пулы один раз в кадре крошечными у точки (x, y), затем спрятать
  function warm(on, x, y){
    if (!W) return;
    if (on){
      for (const P of [W, L, T]){ const q = sp(P); q.x = x; q.y = 0.5; q.z = -y; q.s0 = q.s1 = 0.001; q.life = 1; q.flat = P === W; }
      stepPool(W, 0); stepPool(L, 0); stepPool(T, 0);
      D.mesh.count = Math.max(D.mesh.count, 1); ST.mesh.count = Math.max(ST.mesh.count, 1);
      vig.m.visible = true; vig.m.material.uniforms.uAmt.value = 0.004;
    } else {
      for (const P of [W, L, T]){ for (const q of P.it) q.on = false; stepPool(P, 0); }
      D.mesh.count = D.count; ST.mesh.count = ST.count; vig.m.visible = vig.amt > 0.003;
    }
  }
  function clear(){
    if (!W) return;
    for (const P of [W, L, T]){ for (const q of P.it) q.on = false; stepPool(P, 0); }
    for (const R0 of [D, ST]){ R0.head = 0; R0.count = 0; R0.active = 0; R0.mesh.count = 0; for (const q of R0.it) q.moving = false; }
    vig.amt = 0; vig.hold = 0; vig.m.visible = false; stack.clear(); exAt = -9; swingKills = 0;
  }
  function stats(){ return { crowdK, world: W ? W.geo.instanceCount : 0, glow: L ? L.geo.instanceCount : 0, top: T ? T.geo.instanceCount : 0, debris: D ? D.count : 0, stains: ST ? ST.count : 0, vig: vig ? +vig.amt.toFixed(2) : 0 }; }
  return { init, setReduced, onRaidEvent, afterSync, update, warm, clear, built, harvest, land, step, xpTrail, xpIn, flash, stats, puff, star, flashAt, streaks, droplets, chunks, number, stain, get LEVEL_DELAY(){ return JCFG.LEVEL_DELAY; } };
})();
