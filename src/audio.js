'use strict';
// audio.js — звук без файлов: осцилляторы и шумовой буфер (PROTO-BASE §8). Ленивый старт по первому жесту.
// Каждый звук — именованный рецепт; play() пишет строку `sound` в журнал [game]. Mute хранится в сейве (app.js).
const ACFG = {
  MASTER: 0.8,        // общая громкость
  HORDE_MAX: 0.16,    // громкость фонового гула орды при толпе рядом
  HORDE_NEAR: 9,      // радиус, в котором зомби «слышно», м
  TRUCK_CRANK: 0.42,  // интервал между попытками стартера, с
};
const Sfx = (() => {
  let ac = null, master = null, noiseBuf = null, muted = false, logFn = null;
  let hordeGain = null, truckBus = null, discOsc = null, discGain = null, hordeDuck = 1;
  const lastAt = {};

  function init(){
    if (ac){ if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; return; }
    master = ac.createGain(); master.gain.value = muted ? 0 : ACFG.MASTER;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ac.destination);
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
    node.connect(g); g.connect(o.dest || master); osc.start(t0); osc.stop(t0 + o.dur + 0.05);
    return osc;
  }
  function noise(o){
    const t0 = now() + (o.at || 0), src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf; f.type = o.ft || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t0); f.Q.value = o.q || 1;
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t0 + o.dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(o.vol || 0.2, t0 + (o.a || 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(f); f.connect(g); g.connect(o.dest || master); src.start(t0, (o.off || 0) % 0.9); src.stop(t0 + o.dur + 0.05);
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
    xp(o){ const f = 880 + Math.min(12, (o && o.streak) || 0) * 55; tone({ f, dur: 0.07, vol: 0.09 }); tone({ type: 'triangle', f: f * 2, dur: 0.04, vol: 0.03, at: 0.03 }); },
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
  };
  function truckStop(fade){
    if (!truckBus) return; const b = truckBus; truckBus = null;
    b.gain.setTargetAtTime(0, now(), (fade || 0.1) / 3); setTimeout(() => { try { b.disconnect(); } catch (e) {} }, (fade || 0.1) * 1000 + 400);
  }
  // play(name, opts): throttle — не чаще раза в minGap с (толпа не забивает микшер)
  const GAP = { bounce: 0.05, alarmRing: 0.5, nail: 0.05, spark: 0.05, shot: 0.05, warn: 0.4, wake: 0.15, shove: 0.06, zAttack: 0.08, hit: 0.03, xp: 0.035, swing: 0.05, kill: 0.04, stashTick: 0.1, plank: 0.03, hurt: 0.08 };
  function play(name, o){
    if (logFn) logFn('sound', name, o && o.info || '');
    if (!ac || muted || !R[name]) return;
    const t = now(); if (GAP[name] && t - (lastAt[name] || -1) < GAP[name]) return; lastAt[name] = t;
    try { R[name](o); } catch (e) {}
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
  function vibrate(p){ try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
  return { init, play, setMuted, setLog, horde, hordeReset, discSet, vibrate, get ready(){ return !!ac; } };
})();
