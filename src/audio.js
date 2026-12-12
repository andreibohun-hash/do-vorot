'use strict';
// audio.js — звук без файлов: осцилляторы и шумовой буфер (PROTO-BASE §8). Ленивый старт по первому жесту.
// Каждый звук — именованный рецепт; play() пишет строку `sound` в журнал [game]. Mute хранится в сейве (app.js).
const ACFG = {
  MASTER: 0.8,        // общая громкость
  HORDE_MAX: 0.16,    // громкость фонового гула орды при толпе рядом
  HORDE_NEAR: 9,      // радиус, в котором зомби «слышно», м
  TRUCK_CRANK: 0.42,  // интервал между попытками стартера, с
  DUCK: 0.3,          // §7: на время крика добыча, рация и бытовые звуки тише во столько раз
  DUCK_S: 1.6,        // сколько держится приглушение после начала крика, с
};
const Sfx = (() => {
  let ac = null, master = null, noiseBuf = null, muted = false, logFn = null;
  let hordeGain = null, truckBus = null, discOsc = null, discGain = null, hordeDuck = 1, duckBus = null, curDest = null, vibeOn = true;
  const lastAt = {};

  function init(){
    if (ac){ if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; return; }
    master = ac.createGain(); master.gain.value = muted ? 0 : ACFG.MASTER;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ac.destination);
    duckBus = ac.createGain(); duckBus.gain.value = 1; duckBus.connect(master);   // шина «бытовых» звуков: приглушается криком
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); let seed = 0x1234567;
    for (let i = 0; i < d.length; i++){ seed = (seed * 1664525 + 1013904223) >>> 0; d[i] = seed / 2147483648 - 1; }
    // гул орды: шум через полосу с медленной модуляцией
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 260; bp.Q.value = 1.2;
    hordeGain = ac.createGain(); hordeGain.gain.value = 0;
    src.connect(bp); bp.connect(hordeGain); hordeGain.connect(master); src.start();
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.7; lg.gain.value = 90; lfo.connect(lg); lg.connect(bp.frequency); lfo.start();
  }
  function setMuted(m){ muted = !!m; if (master) master.gain.setTargetAtTime(muted ? 0 : ACFG.MASTER, ac.currentTime, 0.02); }
  function setLog(fn){ logFn = fn; }
  const now = () => ac.currentTime;

  // --- кирпичики ---
  function tone(o){
    const t0 = now() + (o.at || 0), osc = ac.createOscillator(), g = ac.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t0 + o.dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(o.vol || 0.2, t0 + (o.a || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    let node = osc;
    if (o.lp){ const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; node.connect(f); node = f; }
    node.connect(g); g.connect(o.dest || curDest || master); osc.start(t0); osc.stop(t0 + o.dur + 0.05);
    return osc;
  }
  function noise(o){
    const t0 = now() + (o.at || 0), src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf; f.type = o.ft || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t0); f.Q.value = o.q || 1;
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t0 + o.dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(o.vol || 0.2, t0 + (o.a || 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(f); f.connect(g); g.connect(o.dest || curDest || master); src.start(t0, (o.off || 0) % 0.9); src.stop(t0 + o.dur + 0.05);
  }

  // --- рецепты ---
  const R = {
    swing(){ noise({ f: 700, f2: 2600, q: 1.4, dur: 0.1, vol: 0.12 }); },
    hit(o){ // сухой щелчок дерева, следом низкий удар
      noise({ ft: 'highpass', f: 2800, dur: 0.025, vol: 0.45 });
      tone({ type: 'triangle', f: 170, f2: 70, dur: 0.09, vol: 0.4, at: 0.008 });
      if (o && o.heavy){ tone({ type: 'sine', f: 90, f2: 38, dur: 0.22, vol: 0.7, at: 0.01 }); noise({ ft: 'lowpass', f: 500, dur: 0.12, vol: 0.4, at: 0.01 }); }
    },
    kill(){ noise({ ft: 'lowpass', f: 700, dur: 0.14, vol: 0.25 }); tone({ type: 'square', f: 200, f2: 80, dur: 0.1, vol: 0.06, lp: 900 });
      tone({ f: 640, f2: 190, dur: 0.08, vol: 0.2, at: 0.01 }); noise({ f: 1500, f2: 500, q: 2.5, dur: 0.09, vol: 0.12, at: 0.015 }); },   // «чпок» игрушечной кляксы
    hurt(){ tone({ type: 'sawtooth', f: 150, f2: 85, dur: 0.16, vol: 0.22, lp: 800 }); noise({ ft: 'lowpass', f: 900, dur: 0.08, vol: 0.2 }); tone({ f: 120, f2: 48, dur: 0.18, vol: 0.5 }); },   // + глухой удар в грудь
    // опыт (0.3.2): стеклянный «дзынь» по мажорной лесенке — серия поднимает тон на ступень, на 8-й — октава с искрой
    xp(o){ const n = Math.min(14, (o && o.streak) || 0), f = 660 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33][n] / 12);
      tone({ type: 'triangle', f, dur: 0.09, vol: 0.085 }); tone({ f: f * 2, dur: 0.06, vol: 0.035, at: 0.015 }); tone({ f: f * 3.01, dur: 0.035, vol: 0.015, at: 0.02 });
      if (n && n % 7 === 0) noise({ ft: 'highpass', f: 6500, dur: 0.12, vol: 0.05, at: 0.03 }); },
    // шаг героя: мягкий глухой стук + сухой шорох, левая/правая чуть разные; громкость от скорости
    step(o){ const k = (o && o.k) || 0.6, sd = o && o.side > 0 ? 1 : 0.88;
      noise({ ft: 'lowpass', f: 420 * sd, dur: 0.05, vol: 0.05 + 0.05 * k }); noise({ f: 2400 * sd, q: 1.2, dur: 0.03, vol: 0.012 + 0.02 * k, at: 0.005 }); },
    wood(){ tone({ type: 'triangle', f: 320, dur: 0.06, vol: 0.25 }); tone({ type: 'triangle', f: 260, dur: 0.07, vol: 0.2, at: 0.06 }); noise({ f: 1300, dur: 0.05, vol: 0.12 }); tone({ f: 2100, dur: 0.05, vol: 0.05, at: 0.09 }); },
    metal(){ for (const [f, v] of [[523, 0.12], [781, 0.08], [1187, 0.05]]) tone({ type: 'square', f, dur: 0.28, vol: v, lp: 3000 }); noise({ ft: 'highpass', f: 3500, dur: 0.04, vol: 0.2 }); },
    item(){ [660, 880, 1320].forEach((f, i) => tone({ f, dur: 0.22, vol: 0.14, at: i * 0.07 })); },
    levelup(){ tone({ f: 300, f2: 1400, dur: 0.3, vol: 0.07 }); noise({ ft: 'highpass', f: 3000, f2: 9000, dur: 0.35, vol: 0.06 }); [523, 659, 784, 1046].forEach((f, i) => tone({ type: 'triangle', f, dur: 0.25, vol: 0.16, at: 0.12 + i * 0.07 })); },
    latch(){ noise({ ft: 'highpass', f: 4000, dur: 0.018, vol: 0.4 }); tone({ type: 'triangle', f: 950, dur: 0.035, vol: 0.15 }); },
    stashTick(){ noise({ f: 900, q: 3, dur: 0.03, vol: 0.06 }); },
    stashOpen(o){
      R.latch(); noise({ ft: 'highpass', f: 3800, dur: 0.02, vol: 0.35, at: 0.09 });
      if (o && o.res === 'metal') R.metal(); else { tone({ type: 'triangle', f: 210, dur: 0.1, vol: 0.3, at: 0.1 }); noise({ f: 900, dur: 0.12, vol: 0.2, at: 0.1 }); }
      noise({ ft: 'lowpass', f: 1100, f2: 260, dur: 0.3, vol: 0.2, at: 0.08 });   // клуб пыли
    },
    uniq(){ [784, 1046, 1318, 1568].forEach((f, i) => tone({ f, dur: 0.35, vol: 0.12, at: 0.15 + i * 0.09 })); },
    discRoll(){ for (let i = 0; i < 6; i++) noise({ f: 2600 - i * 250, q: 4, dur: 0.05, vol: 0.1 * (1 - i / 7), at: i * 0.06 }); tone({ type: 'square', f: 1400, dur: 0.05, vol: 0.05, at: 0.36, lp: 4000 }); },
    discCatch(){ tone({ type: 'square', f: 1800, dur: 0.04, vol: 0.08, lp: 5000 }); noise({ ft: 'highpass', f: 5000, dur: 0.02, vol: 0.2 }); },
    starter(){ // две попытки стартера, затем ровный бас — всё в отдельной шине, отмена гасит её
      truckStop(); truckBus = ac.createGain(); truckBus.gain.value = 1; truckBus.connect(master);
      for (let c = 0; c < 2; c++) for (let i = 0; i < 5; i++){
        const at = c * ACFG.TRUCK_CRANK + i * 0.065;
        tone({ type: 'sawtooth', f: 62 + (i % 2) * 8, dur: 0.06, vol: 0.22, lp: 420, at, dest: truckBus });
        noise({ ft: 'lowpass', f: 380, dur: 0.05, vol: 0.12, at, dest: truckBus });
      }
    },
    engine(){ // ровный бас мотора; в той же шине, что стартер — отмена и хлопок двери гасят его
      if (!truckBus){ truckBus = ac.createGain(); truckBus.gain.value = 1; truckBus.connect(master); }
      const t0 = now(), eg = ac.createGain(); eg.gain.setValueAtTime(0.0001, t0); eg.gain.exponentialRampToValueAtTime(0.28, t0 + 0.25);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
      for (const f of [46, 47.3, 92.5]){ const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(t0); o.stop(t0 + 6); }
      lp.connect(eg); eg.connect(truckBus);
    },
    truckCancel(){ if (truckBus){ tone({ type: 'sawtooth', f: 60, f2: 35, dur: 0.25, vol: 0.15, lp: 300, dest: truckBus }); } truckStop(0.25); },
    door(){ // хлопок двери — шум орды уходит, во дворе птица
      noise({ ft: 'lowpass', f: 600, dur: 0.16, vol: 0.9 }); tone({ f: 75, f2: 45, dur: 0.22, vol: 0.6 });
      hordeDuck = 0; if (hordeGain) hordeGain.gain.setTargetAtTime(0, now(), 0.08);
      truckStop(1.4);
      [0, 0.16, 0.27].forEach((d, i) => tone({ f: 2900 + i * 300, f2: 3900 + i * 200, dur: 0.09, vol: 0.07, at: 0.75 + d }));
      [0, 0.12].forEach(d => tone({ f: 3300, f2: 2600, dur: 0.1, vol: 0.06, at: 1.35 + d }));
    },
    ration(){ tone({ f: 330, f2: 160, dur: 0.12, vol: 0.2 }); tone({ f: 300, f2: 150, dur: 0.12, vol: 0.2, at: 0.14 }); tone({ type: 'triangle', f: 660, dur: 0.2, vol: 0.1, at: 0.3 }); },
    death(){ tone({ type: 'sawtooth', f: 220, f2: 45, dur: 0.7, vol: 0.25, lp: 700 }); noise({ ft: 'lowpass', f: 400, dur: 0.4, vol: 0.4 }); },
    spawnRunner(){ tone({ type: 'sawtooth', f: 420, f2: 260, dur: 0.22, vol: 0.06, lp: 1600 }); },
    spawnLoader(){ for (let i = 0; i < 4; i++) tone({ type: 'sawtooth', f: 70, f2: 55, dur: 0.14, vol: 0.18, lp: 400, at: i * 0.11 }); },
    discThrow(){ noise({ f: 1800, f2: 3800, q: 2, dur: 0.14, vol: 0.14 }); tone({ type: 'square', f: 900, dur: 0.04, vol: 0.05, lp: 4000 }); },
    discReturn(o){ tone({ type: 'triangle', f: o && o.wall ? 700 : 1200, f2: o && o.wall ? 500 : 1600, dur: 0.08, vol: 0.08 }); },
    warn(){ tone({ type: 'sawtooth', f: 95, f2: 75, dur: 0.35, vol: 0.09, lp: 500 }); },
    wake(){ tone({ type: 'sawtooth', f: 120, f2: 160, dur: 0.2, vol: 0.06, lp: 700 }); },
    shove(){ noise({ ft: 'lowpass', f: 450, dur: 0.08, vol: 0.18 }); },
    zAttack(){ noise({ f: 500, f2: 300, q: 2, dur: 0.12, vol: 0.06 }); },
    drop(){ tone({ type: 'triangle', f: 160, f2: 90, dur: 0.12, vol: 0.25 }); },
    bagFull(){ tone({ type: 'triangle', f: 440, dur: 0.12, vol: 0.12 }); tone({ type: 'triangle', f: 330, dur: 0.16, vol: 0.12, at: 0.1 }); },
    build(){ noise({ ft: 'lowpass', f: 900, f2: 250, dur: 0.35, vol: 0.22 }); tone({ type: 'triangle', f: 180, f2: 120, dur: 0.15, vol: 0.35 }); [660, 990].forEach((f, i) => tone({ f, dur: 0.25, vol: 0.12, at: 0.12 + i * 0.08 })); },
    plank(){ tone({ type: 'triangle', f: 420 + (lastAt.pl = ((lastAt.pl || 0) + 1) % 5) * 30, dur: 0.04, vol: 0.18 }); },
    harvest(){ tone({ type: 'triangle', f: 520, dur: 0.15, vol: 0.2 }); tone({ type: 'triangle', f: 780, dur: 0.2, vol: 0.15, at: 0.08 }); },
    nail(){ noise({ ft: 'highpass', f: 3000, dur: 0.03, vol: 0.18 }); tone({ type: 'square', f: 1600, f2: 900, dur: 0.04, vol: 0.05, lp: 5000 }); },
    spark(){ noise({ ft: 'highpass', f: 5000, dur: 0.06, vol: 0.16 }); tone({ type: 'sawtooth', f: 2400, f2: 600, dur: 0.07, vol: 0.05 }); },
    alarmThrow(){ for (let i = 0; i < 6; i++) tone({ type: 'square', f: 1900, dur: 0.03, vol: 0.05, at: i * 0.06, lp: 4000 }); },
    bounce(){ tone({ type: 'triangle', f: 1300, f2: 1900, dur: 0.06, vol: 0.08 }); },
    alarmRing(){ for (let i = 0; i < 14; i++) tone({ type: 'square', f: i % 2 ? 2100 : 1750, dur: 0.035, vol: 0.05, at: i * 0.05, lp: 4500 }); },
    alarmEnd(){ tone({ type: 'triangle', f: 900, f2: 600, dur: 0.1, vol: 0.06 }); },
    shot(){ tone({ type: 'triangle', f: 700, f2: 400, dur: 0.06, vol: 0.08 }); },
    bird(){ const b = 2600 + ((lastAt.bird = ((lastAt.bird || 0) + 1) % 4) * 230); [0, 0.13, 0.24].forEach((d, i) => tone({ f: b + i * 260, f2: b + 900 + i * 150, dur: 0.08, vol: 0.05, at: d })); },
    tap(){ tone({ f: 700, dur: 0.03, vol: 0.07 }); },
    gate(){ tone({ type: 'sawtooth', f: 180, f2: 140, dur: 0.3, vol: 0.06, lp: 900 }); },
    // --- v0.3: мир, пикап, рация, приёмы боссов, новые враги, оружие, расходники («Рейд-оболочка») ---
    radio(o){ // треск рации: щелчок тангенты, шипение эфира, писк в конце
      tone({ type: 'square', f: 1250, dur: 0.05, vol: 0.05, lp: 4000 });
      const n = Math.min(2.2, 0.5 + ((o && o.len) || 30) * 0.02);
      noise({ f: 1900, q: 0.6, dur: n, vol: 0.05, a: 0.05, at: 0.04 });
      for (let i = 0; i < 5; i++) noise({ ft: 'highpass', f: 3500, dur: 0.03, vol: 0.12, at: 0.08 + i * n / 5 + (i * 0.037) % 0.09 });
      tone({ type: 'square', f: 900, dur: 0.06, vol: 0.04, lp: 3500, at: n + 0.05 });
    },
    zone(o){ noise({ f: 500, f2: 1600, q: 1.2, dur: 0.45, vol: 0.12 }); const fs = o && o.first ? [392, 523, 659] : [440, 587]; fs.forEach((f, i) => tone({ type: 'triangle', f, dur: 0.35, vol: 0.12, at: 0.18 + i * 0.12 })); },
    truckAway(){ truckStop(0.05); tone({ type: 'square', f: 330, dur: 0.16, vol: 0.06, lp: 1600 }); tone({ type: 'square', f: 415, dur: 0.16, vol: 0.05, lp: 1600 });
      tone({ type: 'sawtooth', f: 52, f2: 95, dur: 1.0, vol: 0.2, lp: 380, at: 0.2 }); tone({ type: 'sawtooth', f: 95, f2: 70, dur: 1.6, vol: 0.12, lp: 300, at: 1.15 }); },
    truckBack(){ for (const d of [0, 0.28]){ tone({ type: 'square', f: 330, dur: 0.18, vol: 0.07, lp: 1800, at: d }); tone({ type: 'square', f: 415, dur: 0.18, vol: 0.06, lp: 1800, at: d }); } tone({ type: 'sawtooth', f: 70, f2: 48, dur: 0.8, vol: 0.14, lp: 300, at: 0.1 }); },
    truckArrive(){ noise({ f: 3200, f2: 2200, q: 6, dur: 0.35, vol: 0.08 }); R.truckBack(); },
    revBeep(){ tone({ type: 'square', f: 1050, dur: 0.12, vol: 0.04, lp: 3000 }); },
    padOpen(){ [392, 523, 659, 784, 1046].forEach((f, i) => tone({ type: 'triangle', f, dur: 0.32, vol: 0.14, at: i * 0.09 })); noise({ ft: 'highpass', f: 4000, f2: 9000, dur: 0.6, vol: 0.05, at: 0.3 }); },
    doorLocked(){ for (let i = 0; i < 4; i++){ tone({ type: 'square', f: 620 + (i % 2) * 90, dur: 0.04, vol: 0.06, lp: 2600, at: i * 0.07 }); noise({ ft: 'highpass', f: 3000, dur: 0.03, vol: 0.18, at: i * 0.07 }); } tone({ type: 'triangle', f: 160, dur: 0.12, vol: 0.2, at: 0.3 }); },
    doorOpen(){ R.latch(); noise({ ft: 'highpass', f: 3000, dur: 0.05, vol: 0.3, at: 0.05 }); tone({ type: 'sawtooth', f: 150, f2: 260, dur: 0.6, vol: 0.06, lp: 900, at: 0.15 }); tone({ type: 'sawtooth', f: 230, f2: 140, dur: 0.35, vol: 0.05, lp: 700, at: 0.7 }); tone({ type: 'triangle', f: 120, dur: 0.2, vol: 0.25, at: 1.0 }); R.metal(); },
    gateOpen(){ tone({ type: 'sawtooth', f: 95, f2: 150, dur: 0.75, vol: 0.07, lp: 600 }); tone({ type: 'sawtooth', f: 160, f2: 110, dur: 0.4, vol: 0.05, lp: 700, at: 0.65 }); noise({ ft: 'lowpass', f: 500, dur: 0.25, vol: 0.3, at: 0.95 }); tone({ f: 70, f2: 45, dur: 0.2, vol: 0.35, at: 0.95 }); },
    stashGone(){ noise({ ft: 'lowpass', f: 1200, f2: 200, dur: 0.3, vol: 0.25 }); tone({ type: 'triangle', f: 400, f2: 200, dur: 0.15, vol: 0.08 }); },
    stashEmpty(){ tone({ type: 'triangle', f: 190, dur: 0.08, vol: 0.2 }); tone({ type: 'triangle', f: 170, dur: 0.1, vol: 0.16, at: 0.13 }); },
    keyFound(){ [1568, 2093, 1760, 2349].forEach((f, i) => tone({ f, dur: 0.18, vol: 0.08, at: i * 0.07 })); noise({ ft: 'highpass', f: 6000, dur: 0.3, vol: 0.06 }); },
    partFound(){ // редкая находка: низкий удар, аккорд вверх, звон
      tone({ f: 60, f2: 40, dur: 0.6, vol: 0.5 }); noise({ ft: 'lowpass', f: 600, dur: 0.3, vol: 0.3 });
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone({ type: 'triangle', f, dur: 0.9 - i * 0.1, vol: 0.12, at: 0.12 + i * 0.08 }));
      for (let i = 0; i < 6; i++) tone({ f: 2093 + i * 260, dur: 0.12, vol: 0.04, at: 0.5 + i * 0.06 });
    },
    hazardTell(o){ // нарастающий сигнал до удара: длина = упреждение
      const lead = Math.max(0.25, Math.min(2.5, (o && o.lead) || 1)), k = o && o.kind;
      if (k === 'rails'){ tone({ type: 'sawtooth', f: 120, f2: 480, dur: lead, vol: 0.06, lp: 1400 }); noise({ ft: 'highpass', f: 4000, dur: lead, vol: 0.03, a: lead * 0.8 }); return; }
      if (k === 'fire') return;
      tone({ type: 'sawtooth', f: k === 'scream' ? 500 : 220, f2: k === 'scream' ? 1100 : 720, dur: lead, vol: 0.07, lp: 1600, a: lead * 0.7 });
      const n = Math.floor(lead / 0.22); for (let i = 0; i < n; i++) tone({ type: 'square', f: 880, dur: 0.05, vol: 0.03 + 0.03 * i / n, lp: 3000, at: i * lead / n });
    },
    hazardHit(o){
      const k = o && o.kind;
      if (k === 'rails'){ noise({ ft: 'highpass', f: 2400, dur: 0.45, vol: 0.3 }); tone({ type: 'sawtooth', f: 2400, f2: 300, dur: 0.4, vol: 0.08 }); tone({ type: 'square', f: 60, dur: 0.4, vol: 0.1, lp: 300 }); return; }
      if (k === 'burst'){ R.burst(); return; }
      if (k === 'fire'){ noise({ ft: 'lowpass', f: 300, f2: 1500, dur: 0.5, vol: 0.3 }); return; }
      if (k === 'scream') return;
      noise({ ft: 'lowpass', f: k === 'log' ? 1200 : 700, f2: 150, dur: 0.35, vol: 0.55 }); tone({ f: 70, f2: 35, dur: 0.35, vol: 0.7 });
      if (k === 'log') for (let i = 0; i < 3; i++) tone({ type: 'triangle', f: 210 - i * 30, dur: 0.08, vol: 0.2, at: 0.06 + i * 0.07 });
    },
    bossWake(){ tone({ type: 'sawtooth', f: 85, f2: 140, dur: 0.5, vol: 0.25, lp: 700 }); tone({ type: 'sawtooth', f: 140, f2: 60, dur: 0.9, vol: 0.22, lp: 600, at: 0.45 }); noise({ f: 400, q: 1.5, dur: 1.2, vol: 0.15 });
      for (let i = 0; i < 3; i++) tone({ f: 55, f2: 40, dur: 0.25, vol: 0.6, at: 1.0 + i * 0.32 }); },
    bossAttack(){ tone({ type: 'sawtooth', f: 110, f2: 80, dur: 0.3, vol: 0.14, lp: 600 }); },
    bossDown(){ tone({ type: 'sawtooth', f: 160, f2: 40, dur: 1.2, vol: 0.25, lp: 600 }); tone({ f: 50, f2: 30, dur: 0.6, vol: 0.8, at: 0.5 }); noise({ ft: 'lowpass', f: 500, dur: 0.6, vol: 0.5, at: 0.5 });
      [523, 659, 784].forEach((f, i) => tone({ type: 'triangle', f, dur: 0.4, vol: 0.12, at: 1.2 + i * 0.12 })); },
    // §7: подготовка крика — высокий тонкий вой с дрожью (не шум, как замах топора); на это время добыча и рация тише
    screamWind(){ duck(ACFG.DUCK_S); const o = tone({ type: 'sawtooth', f: 900, f2: 1900, dur: 0.6, vol: 0.06, lp: 4200, a: 0.35 });
      try { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 22; lg.gain.value = 60; l.connect(lg); lg.connect(o.frequency); l.start(); l.stop(now() + 0.65); } catch (e) {} },
    screamCut(){ tone({ type: 'sawtooth', f: 1500, f2: 300, dur: 0.12, vol: 0.1, lp: 3000 }); noise({ ft: 'highpass', f: 3000, dur: 0.05, vol: 0.25 }); unduck(); },
    // замах топора — низкий нарастающий «вдох» железа; промах — короткий свист
    axeWind(){ noise({ ft: 'lowpass', f: 260, f2: 700, dur: 0.24, vol: 0.18, a: 0.16 }); tone({ type: 'triangle', f: 70, f2: 110, dur: 0.24, vol: 0.18, a: 0.15 }); },
    axeWhiff(){ noise({ f: 500, f2: 1300, q: 1.5, dur: 0.18, vol: 0.1, a: 0.05 }); },
    swingHeavy(){ noise({ f: 420, f2: 1600, q: 1.2, dur: 0.16, vol: 0.16, a: 0.03 }); tone({ type: 'triangle', f: 90, f2: 60, dur: 0.12, vol: 0.15 }); },
    armor(){ tone({ type: 'square', f: 1250, f2: 900, dur: 0.06, vol: 0.06, lp: 4000 }); noise({ ft: 'highpass', f: 4200, dur: 0.04, vol: 0.2 }); tone({ type: 'triangle', f: 380, dur: 0.08, vol: 0.12, at: 0.02 }); },
    chargeReady(){ [988, 1319].forEach((f, i) => tone({ type: 'triangle', f, dur: 0.12, vol: 0.08, at: i * 0.06 })); },
    // этап 4: импульсник — короткий электрический «пиу»; последний заряд — ниже и с хвостом; вкл/выкл — щелчок вверх/вниз
    pulse(o){ const last = o && o.last; tone({ type: 'square', f: last ? 1400 : 1900, f2: last ? 260 : 520, dur: last ? 0.16 : 0.08, vol: 0.07, lp: 5200 }); noise({ ft: 'highpass', f: 3500, dur: 0.04, vol: 0.12 }); },
    pulseOn(){ tone({ type: 'triangle', f: 660, f2: 1320, dur: 0.1, vol: 0.1 }); },
    pulseOff(){ tone({ type: 'triangle', f: 990, f2: 440, dur: 0.1, vol: 0.08 }); },
    scream(){ tone({ type: 'sawtooth', f: 800, f2: 1500, dur: 0.25, vol: 0.12, lp: 3500 }); tone({ type: 'sawtooth', f: 1500, f2: 650, dur: 0.55, vol: 0.12, lp: 3000, at: 0.22 }); noise({ f: 1800, q: 1.4, dur: 0.75, vol: 0.14 }); },
    fuseTick(o){ tone({ type: 'square', f: 1700 + ((o && o.k) || 0) * 600, dur: 0.035, vol: 0.06, lp: 5000 }); },
    burst(){ noise({ ft: 'lowpass', f: 1400, f2: 90, dur: 0.7, vol: 0.8 }); tone({ f: 70, f2: 28, dur: 0.6, vol: 0.9 }); noise({ f: 900, q: 3, dur: 0.25, vol: 0.25, at: 0.05 }); },
    shortcut(o){ if (o && o.kind === 'handcar'){ for (let i = 0; i < 8; i++){ tone({ type: 'triangle', f: 220, dur: 0.05, vol: 0.14, at: i * 0.2 }); tone({ type: 'triangle', f: 180, dur: 0.05, vol: 0.12, at: i * 0.2 + 0.08 }); } } else { noise({ ft: 'lowpass', f: 350, dur: 1.6, vol: 0.2, a: 0.1 }); for (let i = 0; i < 10; i++) noise({ ft: 'highpass', f: 2500, dur: 0.02, vol: 0.08, at: i * 0.15 }); } },
    shortcutEnd(){ noise({ ft: 'lowpass', f: 600, dur: 0.15, vol: 0.35 }); tone({ type: 'triangle', f: 140, dur: 0.12, vol: 0.25 }); },
    consThrow(){ noise({ f: 700, f2: 1800, q: 1.5, dur: 0.25, vol: 0.12 }); },
    fireIgnite(){ for (let i = 0; i < 4; i++) noise({ ft: 'highpass', f: 3500, dur: 0.04, vol: 0.25, at: i * 0.03 }); noise({ ft: 'lowpass', f: 300, f2: 1600, dur: 0.6, vol: 0.4, at: 0.05 }); },
    stim(){ noise({ ft: 'highpass', f: 5000, dur: 0.15, vol: 0.12 }); for (const d of [0.2, 0.36, 0.75, 0.91]) tone({ f: 70, f2: 45, dur: 0.12, vol: 0.45, at: d }); tone({ type: 'triangle', f: 660, f2: 990, dur: 0.3, vol: 0.08, at: 0.1 }); },
    perk(){ [880, 1175, 1568].forEach((f, i) => tone({ type: 'triangle', f, dur: 0.18, vol: 0.1, at: i * 0.05 })); noise({ ft: 'highpass', f: 6000, dur: 0.2, vol: 0.05 }); },
    reload(o){ const t = Math.max(0.3, (o && o.time) || 1); noise({ ft: 'highpass', f: 2500, dur: 0.03, vol: 0.25 }); tone({ type: 'square', f: 500, dur: 0.04, vol: 0.05, lp: 2500 }); for (let i = 1; i < 4; i++) noise({ f: 1500, q: 3, dur: 0.025, vol: 0.08, at: t * i / 4 }); noise({ ft: 'highpass', f: 2000, dur: 0.05, vol: 0.35, at: t - 0.05 }); tone({ type: 'triangle', f: 700, dur: 0.06, vol: 0.12, at: t - 0.04 }); },
    nailBurst(o){ if (o && o.last){ noise({ ft: 'highpass', f: 1800, dur: 0.06, vol: 0.4 }); tone({ type: 'triangle', f: 260, f2: 90, dur: 0.14, vol: 0.4 }); tone({ type: 'square', f: 1200, f2: 500, dur: 0.07, vol: 0.06, lp: 4000 }); } else R.nail(); },
    axeSwing(){ noise({ f: 380, f2: 1700, q: 1.3, dur: 0.24, vol: 0.16, a: 0.08 }); },
    axeHit(){ noise({ ft: 'lowpass', f: 1300, dur: 0.1, vol: 0.5 }); tone({ type: 'triangle', f: 120, f2: 60, dur: 0.16, vol: 0.5 }); tone({ f: 55, f2: 32, dur: 0.3, vol: 0.8, at: 0.01 }); },
  };
  // приглушение «бытовой» шины (добыча, рация, опыт) на время крика
  let duckT = 0;
  function duck(sec){ if (!duckBus) return; duckBus.gain.setTargetAtTime(ACFG.DUCK, now(), 0.03); clearTimeout(duckT); duckT = setTimeout(unduck, (sec || ACFG.DUCK_S) * 1000); }
  function unduck(){ if (!duckBus) return; clearTimeout(duckT); duckBus.gain.setTargetAtTime(1, now(), 0.12); }
  const DUCKED = { xp: 1, item: 1, wood: 1, metal: 1, plank: 1, radio: 1, stashTick: 1, stashOpen: 1, uniq: 1, perk: 1, tap: 1, bird: 1, chargeReady: 1 };
  function truckStop(fade){
    if (!truckBus) return; const b = truckBus; truckBus = null;
    b.gain.setTargetAtTime(0, now(), (fade || 0.1) / 3); setTimeout(() => { try { b.disconnect(); } catch (e) {} }, (fade || 0.1) * 1000 + 400);
  }
  // play(name, opts): throttle — не чаще раза в minGap с (толпа не забивает микшер)
  const GAP = { pulse: 0.06, pulseOn: 0.1, pulseOff: 0.1, axeWind: 0.15, axeWhiff: 0.1, swingHeavy: 0.08, armor: 0.12, screamCut: 0.1, chargeReady: 0.5, bounce: 0.05, alarmRing: 0.5, nail: 0.05, spark: 0.05, shot: 0.05, warn: 0.4, wake: 0.15, shove: 0.06, zAttack: 0.08, hit: 0.03, xp: 0.035, swing: 0.05, kill: 0.04, stashTick: 0.1, plank: 0.03, hurt: 0.08, fuseTick: 0.04, revBeep: 0.3, doorLocked: 1.0, hazardTell: 0.12, hazardHit: 0.08, burst: 0.08, nailBurst: 0.04, axeHit: 0.05, scream: 0.2, screamWind: 0.2, radio: 0.4, perk: 0.15, step: 0.12 };
  function play(name, o){
    if (logFn && !(o && o.quiet)) logFn('sound', name, o && o.info || '');   // quiet — частые звуки (шаг) не пишутся в журнал
    if (!ac || muted || !R[name]) return;
    const t = now(); if (GAP[name] && t - (lastAt[name] || -1) < GAP[name]) return; lastAt[name] = t;
    curDest = DUCKED[name] ? duckBus : null;
    try { R[name](o); } catch (e) {}
    curDest = null;
  }
  // гул орды: громкость от числа зомби рядом (вызывается каждый кадр рейда)
  function horde(near){ if (!ac || !hordeGain) return; const v = hordeDuck * Math.min(1, near / 12) * ACFG.HORDE_MAX; hordeGain.gain.setTargetAtTime(v, now(), 0.3); }
  function hordeReset(){ hordeDuck = 1; truckStop(0.05); discSet(false); }
  // гул диска: выше при приближении к герою
  function discSet(on, dist){
    if (!ac) return;
    if (on && !discOsc){ discOsc = ac.createOscillator(); discOsc.type = 'sawtooth'; discGain = ac.createGain(); discGain.gain.value = 0; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1200; bp.Q.value = 3; discOsc.connect(bp); bp.connect(discGain); discGain.connect(master); discOsc.start(); }
    if (!discOsc) return;
    if (on){ discGain.gain.setTargetAtTime(0.05, now(), 0.05); discOsc.frequency.setTargetAtTime(380 + Math.max(0, 10 - (dist || 0)) * 45, now(), 0.05); }
    else { discGain.gain.setTargetAtTime(0, now(), 0.05); }
  }
  // вибрация — отдельный переключатель (§5 «отделить звук, движение и вибрацию»)
  function vibrate(p){ if (!vibeOn) return; try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
  function setVibe(on){ vibeOn = !!on; }
  return { init, play, setMuted, setLog, setVibe, horde, hordeReset, discSet, vibrate, duck, unduck, get ready(){ return !!ac; } };
})();
