'use strict';
// input.js — один палец: плавающий джойстик (коснулся где угодно — ведёшь), Pointer Events, pointercancel тем же
// хендлером, второй палец игнорируется. Клавиатура WASD/стрелки — для отладки. Выход vec() — в осях ядра (y вглубь = вверх экрана).
const ICFG = {
  RADIUS: 58,        // радиус джойстика, CSS px: на нём — полная скорость
  DEAD: 7,           // мёртвая зона, px
  FULL_AT: 0.72,     // доля радиуса, с которой скорость уже полная
  FOLLOW: true,      // база едет за пальцем, если тот ушёл дальше радиуса
  // 0.3.2 «бег тяжёлый»: кривая наклона и разгон в оболочке (ядро получает уже сглаженный вектор; боты идут мимо)
  WALK_K: 0.3,       // малый наклон (сразу за мёртвой зоной) — шаг: доля скорости
  WALK_TO: 0.3,      // до этой доли хода джойстика — шаг (0.3 → 0.42 скорости)…
  RUN_AT: 0.6,       // …а к этой — уже полный бег
  ACC_TAU: 0.055,    // разгон: постоянная времени, с (90 % скорости ≈ 0,13 с)
  DEC_TAU: 0.035,    // торможение и смена направления — резче (90 % ≈ 0,08 с)
};
const Input = (() => {
  const st = { id: null, ox: 0, oy: 0, x: 0, y: 0, mx: 0, my: 0, keys: {}, onFirst: null, onDown: null, enabled: true };
  let zone = null, joy = null, base = null, knob = null;

  function attach(zoneEl, joyEl, opts){
    zone = zoneEl; joy = joyEl; base = joy.querySelector('.base'); knob = joy.querySelector('.knob');
    st.onFirst = opts && opts.onFirst; st.onDown = opts && opts.onDown;
    zone.addEventListener('pointerdown', down);
    zone.addEventListener('pointermove', move);
    zone.addEventListener('pointerup', up);
    zone.addEventListener('pointercancel', up);
    zone.addEventListener('lostpointercapture', up);
    window.addEventListener('keydown', e => { if (e.repeat) return; st.keys[e.code] = true; if (st.onFirst){ st.onFirst(); } });
    window.addEventListener('keyup', e => { st.keys[e.code] = false; });
    window.addEventListener('blur', () => { st.keys = {}; release(); });
  }
  function local(e){ const r = zone.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function down(e){
    if (st.onFirst) st.onFirst();
    if (!st.enabled || st.id !== null) return;          // второй палец не перехватывает управление
    st.id = e.pointerId; try { zone.setPointerCapture(e.pointerId); } catch (er) {}
    const [x, y] = local(e); st.ox = st.x = x; st.oy = st.y = y; calc();
    joy.style.display = 'block'; joy.style.transform = 'translate(' + x + 'px,' + y + 'px)'; knob.style.transform = 'translate(0px,0px)';
    if (st.onDown) st.onDown(x, y);
    e.preventDefault();
  }
  function move(e){
    if (e.pointerId !== st.id) return;
    const [x, y] = local(e); st.x = x; st.y = y;
    let dx = x - st.ox, dy = y - st.oy; const d = Math.hypot(dx, dy);
    if (ICFG.FOLLOW && d > ICFG.RADIUS){ const k = (d - ICFG.RADIUS) / d; st.ox += dx * k; st.oy += dy * k; dx = x - st.ox; dy = y - st.oy; joy.style.transform = 'translate(' + st.ox + 'px,' + st.oy + 'px)'; }
    knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    calc(); e.preventDefault();
  }
  function up(e){ if (e.pointerId !== st.id) return; release(); }
  function release(){ st.id = null; st.mx = st.my = 0; if (joy) joy.style.display = 'none'; }
  function calc(){
    const dx = st.x - st.ox, dy = st.y - st.oy, d = Math.hypot(dx, dy);
    if (d < ICFG.DEAD){ st.mx = st.my = 0; return; }
    const m = Math.min(1, (d - ICFG.DEAD) / (ICFG.RADIUS * ICFG.FULL_AT - ICFG.DEAD));
    st.mx = dx / d * m; st.my = -dy / d * m;            // экран вниз = к машине (−y ядра)
  }
  function vec(){
    const k = st.keys; let kx = 0, ky = 0;
    if (k.KeyA || k.ArrowLeft) kx -= 1; if (k.KeyD || k.ArrowRight) kx += 1;
    if (k.KeyW || k.ArrowUp) ky += 1; if (k.KeyS || k.ArrowDown) ky -= 1;
    if (kx || ky){ const l = Math.hypot(kx, ky); return { mx: kx / l, my: ky / l }; }
    return { mx: st.mx, my: st.my };
  }
  // Кривая и разгон: vec() → shape(v, dt) раз за тик ядра (dt = CFG.DT): детерминированно, без зависимости от FPS.
  const sh = { x: 0, y: 0 };
  function curve(m){
    if (m <= 0) return 0;
    if (m < ICFG.WALK_TO) return ICFG.WALK_K + (0.42 - ICFG.WALK_K) * m / ICFG.WALK_TO;
    const u = Math.min(1, (m - ICFG.WALK_TO) / (ICFG.RUN_AT - ICFG.WALK_TO)); return 0.42 + 0.58 * u * (2 - u);   // ease-out к бегу
  }
  function shape(v, dt){
    const m = Math.hypot(v.mx, v.my), k = m > 1e-4 ? curve(Math.min(1, m)) / m : 0, tx = v.mx * k, ty = v.my * k;
    const cur = Math.hypot(sh.x, sh.y), tgt = Math.hypot(tx, ty), dot = sh.x * tx + sh.y * ty;
    const tau = tgt > cur && dot >= 0 ? ICFG.ACC_TAU : ICFG.DEC_TAU, a = 1 - Math.exp(-dt / tau);
    sh.x += (tx - sh.x) * a; sh.y += (ty - sh.y) * a;
    if (Math.hypot(sh.x, sh.y) < 0.01 && tgt === 0){ sh.x = 0; sh.y = 0; }
    return { mx: sh.x, my: sh.y };
  }
  function resetShape(){ sh.x = 0; sh.y = 0; }
  function active(){ return st.id !== null || Object.values(st.keys).some(Boolean); }
  function setEnabled(on){ st.enabled = !!on; if (!on) release(); }
  return { attach, vec, shape, resetShape, curve, active, release, setEnabled, st };
})();
