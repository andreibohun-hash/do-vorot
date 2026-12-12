'use strict';
/* ЯДРО */
// «До ворот» — ядро, часть «Боты»: политики для симулятора и хука bot(policy). Владелец — тред «Мир».
// policy: 'idle' (нулевой ввод) | 'early' (ближний тайник зоны 1 → пикап) | 'both' (два тайника зоны 1 → пикап)
//       | 'workshop' (тайники зоны 1, станок/мастерская → пикап) | 'careful' (то же, но при низком здоровье без пайка бросает маршрут)
//       | 'mid' (два тайника зоны 2 → короткий путь домой → пикап) | 'full' (все тайники зон по порядку → босс → глубокая площадка)
//       | 'deep' (тайник на зону → мини-босс → вывоз с глубокой площадки, вызов пикапа) | 'boss' (сразу к боссу, после — ближняя площадка)
//       | 'garage', 'warehouse' (Промзона: выбранная ветка → пополнение → дрезина)
//       | 'key' (депо: ключ и дрезина), 'keyCabinet' (ключ → шкаф → дрезина), 'cabinet' (шкаф без ключницы)
//       | 'side' (боковой въезд, тайник и домой), 'firepost' (пожарный пост)
//       | 'random' (брожение со сменой направления) — контроль наряду с idle
//       | 'hold' (держится у MAPS[].arena и бьётся до гибели) | 'kite' (кружит у MAPS[].arena) — стенды связок
const BOT_UPG = ['disc_dmg', 'bat_dmg', 'bat_speed', 'hero_hp', 'coil_spark', 'nail_rate', 'disc_cd', 'nail_pierce', 'bat_arc', 'coil_range', 'boots', 'bat_heavy', 'disc_range', 'spring_more', 'alarm_long', 'lamp_wide', 'hands', 'pockets'];
// План бота — список шагов { kind, x, y, stand, ... }; шаг снимается, когда done(R) истинно.
function botStash(s){ return { kind: 'stash', s, x: s.x, y: s.y, stand: CFG.STASH_R * 0.45, done: () => s.opened } }
function botPadStep(R, i){ return { kind: 'pad', pad: i, done: () => R.phase === 'won' } }
function botSkipStash(R){ return R.hero.hp<R.hero.hpMax*0.8; }
function botPlan(R, policy){
  const map = MAPS[R.mapId], H = R.hero, st = R.stashes;
  const near = (list, x, y) => list.slice().sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
  const z0 = st.filter(s => s.zone === 0 && (s.kind === 'crate' || s.kind === 'cabinet'));
  const ws = st.find(s => s.kind === 'workshop');
  const home = botPadStep(R, 0);
  if (policy === 'hold' || policy === 'kite') return [];
  if (policy === 'early') return [botStash(near(z0, H.x, H.y)[0]), home];
  if (policy === 'both') return near(z0, H.x, H.y).slice(0, 2).map(botStash).concat([home]);
  if (policy === 'workshop' || policy === 'careful') return near(z0, H.x, H.y).slice(0, 2).map(botStash).concat(ws ? [botStash(ws)] : [], [home]);
  if (R.mapId==='industry'){
    const sc=map.shortcuts[0];
    const branch=policy==='warehouse' ? 'warehouse' : 'garage';
    return [botStash(st.find(s=>s.id===branch)),botStash(st.find(s=>s.id==='supply')),
      {kind:'ride',sc,x:sc.from.x,y:sc.from.y,stand:0.3,done:()=>!!H.ride || R.zone===0},home];
  }
  if (policy === 'mid'){                         // зона 2: два тайника по пути → короткий путь домой → пикап у ворот
    const z1 = st.filter(s => s.zone === 1 && (s.kind === 'crate' || s.kind === 'cabinet')), g = map.gates[0], sc = map.shortcuts[0];
    const a = near(z1, g.x + g.w / 2, g.y + 4)[0], b = sc ? near(z1.filter(s => s !== a), sc.from.x, sc.from.y)[0] : null;
    const plan = [a, b].filter(Boolean).map(botStash);
    if (sc) plan.push({ kind: 'ride', sc, x: sc.from.x, y: sc.from.y, stand: 0.3, done: () => !!R.hero.ride || R.hero.y < 50 });
    plan.push(home);
    return plan;
  }
  if (policy === 'full'){                        // полный поход: все обычные тайники зон по порядку (ближайший следующий) → босс → глубокая площадка
    const plan = []; let px = H.x, py = H.y;
    for (let zi = R.zone; zi < 3; zi++){
      const left = st.filter(s => s.zone === zi && (s.kind === 'crate' || s.kind === 'cabinet' || s.kind === 'workshop' || s.kind === 'keybox'));
      while (left.length){ const n = near(left, px, py)[0]; left.splice(left.indexOf(n), 1); plan.push(botStash(n)); px = n.x; py = n.y; }
    }
    plan.push({ kind: 'boss', done: () => !R.boss || R.boss.state === 'dead' });
    plan.push({ kind: 'grab', until: 0, done: () => false });
    const deep = map.pads.findIndex(p => p.unlock === 'boss');
    plan.push(botPadStep(R, deep >= 0 ? deep : 0));
    return plan;
  }
  if (policy === 'deep' || policy === 'boss'){
    const plan = [];
    if (policy === 'deep') for (const zi of [R.zone, R.zone + 1]){
      if (zi > 1) continue;
      const cand = st.filter(s => s.zone === zi && (s.kind === 'crate' || s.kind === 'cabinet'));
      // По пути к боссу не делаем опасный крюк к шкафу с крикуном.
      const gate=map.gates[zi];
      const c=R.mapId==='depot' ? near(cand.filter(s=>!s.part),gate.x+gate.w/2,gate.y)[0] : near(cand,map.boss.x,map.boss.y)[0]; if (c) plan.push(botStash(c));
    }
    plan.push({ kind: 'boss', done: () => !R.boss || R.boss.state === 'dead' });
    const deep = map.pads.findIndex(p => p.unlock === 'boss'), dp = map.pads[deep >= 0 ? deep : 0];
    plan.push({ kind: 'grab', until: 0, done: () => false });   // собрать лут босса (снимается сам по таймеру)
    const z2 = near(st.filter(s => s.zone === 2 && (s.kind === 'crate' || s.kind === 'cabinet')), dp.x, dp.y)[0];
    if (z2 && policy === 'deep') plan.push(Object.assign(botStash(z2), { optional:true, skip: () => botSkipStash(R) }));   // тайник глубины — если здоровья хватает
    plan.push(botPadStep(R, deep >= 0 ? deep : 0));
    return plan;
  }
  if (policy === 'side'){
    const s=st.find(s=>s.id===(R.mapId==='sawmill'?'dock_crate2':'station_crate2'));
    return [botStash(s),botPadStep(R,1)];
  }
  if (['key','keyCabinet','cabinet'].includes(policy)){
    const plan=[], sc=map.shortcuts[0];
    const kb=st.find(s=>s.kind==='keybox'), cb=st.find(s=>s.part==='pneumo');
    if (kb && policy!=='cabinet') plan.push(botStash(kb));
    if (cb && policy!=='key') plan.push(botStash(cb));
    if (sc) plan.push({ kind:'ride',sc,x:sc.from.x,y:sc.from.y,stand:0.3,done:()=>!!H.ride || H.y<30 });
    plan.push(home); return plan;
  }
  if (policy === 'firepost'){
    const d = R.doors.find(q => q.id === 'firepost'), fp = st.find(s => s.kind === 'firepost');
    const plan = [];
    if (d) plan.push({ kind: 'door', d, x: d.x + d.w / 2, y: d.y - 0.9, stand: 0.4, done: () => d.open || !R.setup.keys[d.key] });
    if (fp) plan.push(botStash(fp));
    plan.push(home);
    return plan;
  }
  return [home];
}
// Шаги замыкают ссылки на рейд. При загрузке заново связываем оставшиеся шаги с его объектами.
function restoreBotPlan(R){
  R.bot.plan=R.bot.plan.map(s=>{
    if (s.kind==='pad') return botPadStep(R,s.pad);
    if (s.kind==='stash'){
      const step=botStash(R.stashes.find(v=>v.id===s.s.id));
      if (s.optional) Object.assign(step,{optional:true,skip:()=>botSkipStash(R)});
      return step;
    }
    if (s.kind==='boss') return {...s,done:()=>!R.boss || R.boss.state==='dead'};
    if (s.kind==='ride') return {...s,done:()=>!!R.hero.ride || R.zone===0};
    if (s.kind==='door'){
      const d=R.doors.find(v=>v.id===s.d.id);
      return {...s,d,done:()=>d.open || !R.setup.keys[d.key]};
    }
    return {...s,done:()=>false};
  });
}
function botInput(R, policy){
  if (policy==='random'){
    if (!R.wander || R.t>=R.wander.until){
      const a=R.rnd()*Math.PI*2;
      R.wander={until:R.t+2,mx:Math.cos(a),my:Math.sin(a)};
    }
    return R.wander;
  }
  if (policy === 'idle' || !policy) return { mx: 0, my: 0 };
  const B0 = R.botMemo;
  if (B0 && R.t - B0.t < CFG.BOT_THINK - 1e-9 && R.phase === 'play' && !botDanger(R)) return B0.v;
  const v = botDecide(R, policy); R.botMemo = { t: R.t, v }; return v;
}
function botReach(R){ return typeof weaponReach === 'function' ? weaponReach(R) : CFG.BAT_RANGE + (R.mods.batRange || 0); }
// Уход от приёма: герой в фигуре (с запасом), до удара меньше 1,3 с или уже бьёт → направление наружу, иначе null.
function botDanger(R){
  const H = R.hero;
  for (const h of R.hazards){
    // С битой вблизи Бригадира ищем выход из круга с учётом толпы в botDecide.
    if (h.kind==='log' && R.weapon==='bat' && R.bot?.plan[0]?.kind==='boss' && R.boss?.state==='fight'){
      const boss=R.zombies.find(z=>z.id===R.boss.zid);
      if (boss && Math.hypot(H.x-boss.x,H.y-boss.y)<11) continue;
    }
    if (!h.hitsHero || R.t > h.endAt || h.hitAt - R.t > 1.3) continue;
    const sh = h.liveShape && R.t >= h.hitAt ? h.shape : h.shape;
    if (!inShape(sh, H.x, H.y, CFG.HERO_R + 0.6)) continue;
    let dx, dy;
    if (sh.type === 'lane'){
      const px = H.x - sh.x, py = H.y - sh.y, q = px * sh.ay - py * sh.ax, sgn = q >= 0 ? 1 : -1;
      dx = sh.ay * sgn; dy = -sh.ax * sgn;
    } else {
      dx = H.x - sh.x; dy = H.y - sh.y; const l = Math.hypot(dx, dy);
      if (l < 1e-3){ dx = 1; dy = 0; } else { dx /= l; dy /= l; }
      if (sh.type === 'ring' && l < (sh.r0 + sh.r1) / 2){ dx = -dx; dy = -dy; }
    }
    // не в стену: если впереди препятствие — другая сторона
    if (inWall(R, H.x + dx * 1.2, H.y + dy * 1.2)){ dx = -dx; dy = -dy; }
    return { mx: dx, my: dy };
  }
  return null;
}
function botDecide(R, policy){
  const H = R.hero, T = R.truck, g = R.nav, dt = CFG.DT, map = MAPS[R.mapId];
  if (H.ride) return { mx: 0, my: 0 };
  const esc = botDanger(R); if (esc) return esc;
  if (policy === 'kite') return botKite(R);
  const B = R.bot || (R.bot = { plan: botPlan(R, policy), abort: false, fightT: 0, pushT: 0, declined: {}, grabT: 0 });
  if (policy === 'careful' && !B.abort && H.hp < H.hpMax * 0.3 && H.rations === 0) B.abort = true;
  // снять выполненные шаги
  while (B.plan.length && (B.plan[0].done(R) || (B.plan[0].skip && B.plan[0].skip(R)))) B.plan.shift();
  let step = B.plan[0] || (policy === 'hold' ? { kind: 'arena', done: () => false } : botPadStep(R, 0));
  if (B.abort && step.kind !== 'pad') step = botPadStep(R, botNearPad(R));
  if (step.kind === 'grab'){ B.grabT += CFG.BOT_THINK; if (B.grabT > 6 || !R.pickups.some(p => p.kind !== 'xp' && !p.ignore && Math.hypot(p.x - H.x, p.y - H.y) < 10)){ B.plan.shift(); step = B.plan[0] || botPadStep(R, 0); } }
  if (step.kind==='boss' && R.boss?.state==='fight'){
    const z=R.zombies.find(z=>z.id===R.boss.zid);
    const dx=H.x-z.x, dy=H.y-z.y, d=Math.hypot(dx,dy)||1;
    // С коротким взмахом обходим толпу с открытой стороны, держась у края досягаемости.
    if (R.weapon==='bat' && d<11){
      const close=R.zombies.filter(v=>!v.boss && !v.idle && Math.hypot(H.x-v.x,H.y-v.y)<5);
      let best=-Infinity,dir=null;
      for(let i=0;i<16;i++){
        const angle=i*Math.PI/8, mx=Math.cos(angle), my=Math.sin(angle);
        const x=H.x+mx, y=H.y+my;
        if(inWall(R,x,y) || inWall(R,x+mx*0.6,y+my*0.6)) continue;
        const dist=Math.hypot(x-z.x,y-z.y);
        let score=-Math.abs(dist-(botReach(R)+0.75))-Math.max(0,2.25-dist)*5;
        score+=(dx*my-dy*mx)/d*0.5;
        for(const v of close) score-=Math.max(0,ENEMIES[v.type].r+1.65-Math.hypot(x-v.x,y-v.y))*2.5;
        for(const h of R.hazards) if(h.hitsHero && h.kind==='log' && R.t<h.endAt){
          const q=h.shape;
          score-=Math.max(0,q.r+0.9-Math.hypot(x-q.x,y-q.y))*9;
          if(inWall(R,x+mx*2,y+my*2)) score-=8;
        }
        if(score>best){best=score; dir={mx,my};}
      }
      if(dir) return dir;
    }
    // Шаг из замаха и движение вдоль края досягаемости. Не отдаём спину всей толпе.
    if (z.windAt || d < (R.weapon==='nailer'?4:2.1)){
      const sign=dx*(H.y-map.boss.y)-dy*(H.x-map.boss.x)>0?-1:1;
      const ax=(dx-dy*sign*0.55)/d,ay=(dy+dx*sign*0.55)/d;
      if (!inWall(R,H.x+ax,H.y+ay)) return {mx:ax,my:ay};
    }
  }
  if (step.kind==='pad'){
    const p=R.pads[step.pad];
    if (step.pad===1 && T.state==='coming' && T.pad===step.pad && T.eta-R.t>2){
      // За 25 секунд подачи в глубине нельзя стоять под укусами. Кружим сбоку от знака.
      const a=R.t*0.68, tx=p.x+5*Math.cos(a), ty=p.y-1+4*Math.sin(a);
      const d=Math.hypot(tx-H.x,ty-H.y)||1;
      let mx=(tx-H.x)/d,my=(ty-H.y)/d;
      for(const z of R.zombies){
        if(z.idle) continue;
        const x=H.x-z.x,y=H.y-z.y,l=Math.hypot(x,y)||1;
        if(l<2.8){ mx+=x/l*(2.8-l); my+=y/l*(2.8-l); }
      }
      return {mx,my};
    }
    if (p?.open && Math.abs(H.x-p.x)<p.w/2-0.1 && Math.abs(H.y-p.y)<p.h/2-0.1 && (T.state!=='parked' || T.pad!==step.pad || T.armed))
      return {mx:0,my:0};
  }
  let goal = null, stand = 0, bossFight = false;
  // добыча на земле поблизости (не в бегстве)
  let pd = B.abort ? 3 : step.kind === 'grab' ? 12 : 9;
  for (const p of R.pickups){
    // По пути к тайнику не сворачиваем за случайной добычей за препятствием. Автоподбор остаётся.
    if ((policy==='mid' || policy==='full') && step.kind==='stash' && !p.stash) continue;
    if (step.kind==='boss' && (R.boss?.state==='fight' || !p.stash)) continue;
    if (step.kind==='pad' && (policy==='side' || R.world.boss) && !p.stash) continue;
    if (p.kind === 'xp' || p.ignore || p.dead || B.declined[p.id] || (p.hoverUntil && R.t < p.hoverUntil - 0.3) || (p.kind === 'res' && !bagRoom(R, p.res))) continue; const d = Math.hypot(p.x - H.x, p.y - H.y); if (d < pd){ pd = d; goal = p; } }
  if (!goal){
    if (step.kind === 'stash' || step.kind === 'door' || step.kind === 'ride'){ goal = step; stand = step.stand; }
    else if (step.kind === 'boss'){
      const z = R.boss && R.zombies.find(q => q.id === R.boss.zid);
      if (z){ goal = { x: z.x, y: z.y }; stand = R.boss.state==='sleep' ? map.boss.r*0.85 : R.weapon==='nailer' ? botReach(R)*0.82 : botReach(R)+0.65; bossFight = R.boss.state === 'fight'; }
      else goal = { x: map.boss.x, y: map.boss.y };
    } else if (step.kind === 'pad'){
      const i = R.pads[step.pad] && R.pads[step.pad].open ? step.pad : botNearPad(R), P = R.pads[i];
      if (T.pad === i && T.state === 'parked'){ goal = T.stand; stand = 0.3; }
      else if (T.pad === i){ goal = { x: P.x - P.w / 2 + 1.2, y: P.y + P.h / 2 - 1 }; stand = 0.3; }   // ждёт у края площадки (не в кузове)
      else { goal = { x: P.x, y: P.y + P.h / 2 - 1 }; stand = 0.4; }                                     // встать на площадку — вызов
    } else goal = { x: map.arena.x, y: map.arena.y }, stand = 3;
  }
  // угрозы рядом
  let nz = null, nd = 1e9, cnt = 0, cx = 0, cy = 0;
  for (const z of R.zombies){
    if (z.idle || z.dazedUntil > R.t) continue;      // спящие и стоящие у будильника не идут к герою
    const d = Math.hypot(z.x - H.x, z.y - H.y) - ENEMIES[z.type].r;
    if (d < nd){ nd = d; nz = z; }
    if (d < 4){ cnt++; cx += z.x; cy += z.y; }
  }
  const reach = botReach(R), toPad = step.kind === 'pad' || step.kind === 'ride';   // домой — не ввязываться (оружие бьёт на ходу)
  // бой: держать дистанцию оружия, отступать от вплотную подошедших; через 6 с боя — прорыв к цели на 2,5 с
  const brave = policy === 'hold' || bossFight || (!B.abort && H.hp > H.hpMax * 0.4 && !toPad);
  if (B.pushT > 0) B.pushT -= CFG.BOT_THINK;
  const offTarget=bossFight && Math.hypot(H.x-goal.x,H.y-goal.y)>stand;
  if (brave && cnt && !offTarget && B.pushT <= 0){
    B.fightT += CFG.BOT_THINK;
    if (B.fightT > (bossFight ? 30 : cnt > 4 ? 2.5 : 6)){ B.fightT = 0; B.pushT = 2.5; }
    else {
      cx /= cnt; cy /= cnt;
      const ax = H.x - cx, ay = H.y - cy, al = Math.hypot(ax, ay) || 1;
      if (nd < 0.75) return { mx: ax / al, my: ay / al };          // слишком близко — шаг назад
      if (nd < reach + 0.2) return { mx: 0, my: 0 };               // оружие достаёт — стоять
      if (cnt <= 2 && nz && nz.type !== 'loader'){ const ux = nz.x - H.x, uy = nz.y - H.y, ul = Math.hypot(ux, uy) || 1; return { mx: ux / ul * 0.5, my: uy / ul * 0.5 }; }
      return { mx: 0, my: 0 };
    }
  } else B.fightT = Math.max(0, B.fightT - CFG.BOT_THINK * 0.5);
  // крикун в замахе неподалёку — бежать бить
  if (!B.abort && !toPad && step.kind!=='boss' && policy!=='side' && cnt <= 3){ for (const z of R.zombies) if (z.type === 'screamer' && !z.idle && Math.hypot(z.x - H.x, z.y - H.y) < (z.cast ? 10 : 8)){ goal = z; stand = reach * 0.8; break; } }
  // опыт рядом, если вокруг спокойно
  if (policy!=='side' && !B.abort && !toPad && goal.kind !== 'stash' && step.kind !== 'boss'){
    let best = null, bd = 4;
    for (const p of R.pickups){ if (p.kind !== 'xp') continue; const d = Math.hypot(p.x - H.x, p.y - H.y); if (d < bd && !R.zombies.some(z => !z.idle && Math.hypot(z.x - p.x, z.y - p.y) < 2.2)){ bd = d; best = p; } }
    if (best){ goal = best; stand = 0; }
  }
  const dx = goal.x - H.x, dy = goal.y - H.y, d = Math.hypot(dx, dy);
  let vx = 0, vy = 0;
  if (d > stand){ const v = navDir(g, navGoalField(g, goal.x, goal.y), H.x, H.y, goal.x, goal.y); vx = v.x; vy = v.y; }
  else if (step.kind === 'pad' && T.pad === step.pad && T.state === 'parked' && !T.armed){ vx = (T.x - H.x); vy = 0.3; }   // войти в зону погрузки «самому»
  // уклон от зомби рядом (кроме босса в бою — к нему и идём)
  let ax = 0, ay = 0;
  for (const z of R.zombies){
    if (z.idle || (bossFight && z.boss)) continue;
    const zx = H.x - z.x, zy = H.y - z.y, zd = Math.hypot(zx, zy), heavy = z.type === 'loader' || z.boss, rr = heavy ? 4 : z.type === 'bloater' ? 3 : 2.6;
    if (zd < rr && zd > 1e-3){ const w = (rr - zd) / rr * (heavy ? 1.6 : 1); ax += zx / zd * w; ay += zy / zd * w; }
  }
  // мёртвый пухляк: от запала прочь (зона приёма — в botDanger; здесь — не лезть в неё заранее)
  const atStash = stand > 0 && d <= CFG.STASH_R * 0.8 && step.kind !== 'pad';
  const k = offTarget ? 0.15 : atStash ? 0.35 : B.pushT > 0 ? 0.25 : 0.9, al = Math.hypot(ax, ay), cap = al > 1.2 ? 1.2 / al : 1;   // в прорыве — почти не уклоняться
  vx += ax * k * cap; vy += ay * k * cap;
  const l = Math.hypot(vx, vy);
  return l < 0.05 ? { mx: 0, my: 0 } : { mx: vx / Math.max(1, l), my: vy / Math.max(1, l) };
}
function botNearPad(R){                             // ближняя открытая площадка по пути
  const H = R.hero; let best = 0, bd = Infinity;
  R.pads.forEach((P, i) => { if (!P.open) return; const d = navLen(R.nav, navGoalField(R.nav, P.x, P.y + P.h / 2 - 1), H.x, H.y); if (d < bd){ bd = d; best = i; } });
  return best;
}
// Круговой кайт у арены: герой не стоит, толпа тянется следом.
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
  if (typeof botPickUpgrade === 'function'){ const i = botPickUpgrade(R, R.opts.build); if (typeof i === 'number' && i >= 0 && R.choice[i]) return i; }
  for (const id of BOT_UPG){ const i = R.choice.findIndex(u => u.id === id); if (i >= 0) return i; }
  return 0;
}
// Ценность пачки для бота (сим): ресурсы глубины дороже — бот меняет доски зоны 1 на крепёж и электрику. Не экономика «Меты».
const BOT_RES_VALUE = { wood: 1, metal: 1, cloth: 1.5, bolts: 1.5, elec: 2 };
function botBag(R){                                // деталь, ключ, журнал важнее пачки ресурса; ценный ресурс — вместо дешёвой пачки; оружие-находка — вместо самой маленькой; прочее — оставить
  const val = (it) => (BOT_RES_VALUE[it.id] || 1) * it.n;
  const c = R.choice, res = R.bag.items.filter(it => RES[it.id]).sort((a, b) => val(a) - val(b) || a.uid - b.uid);
  const I = c.kind === 'item' ? itemDef(c.id) : null;
  const want = I && (isPart(c.id) || I.kind==='key' || I.kind==='intel' || I.uniq);
  if (want || c.kind==='res'){
    const plan=want ? bagSwapPlan(R) : bagSwapPlan(R,res[0]?.uid);
    if (plan && (want || val(c)>1.2*plan.uids.reduce((total,uid)=>total+val(bagItem(R,uid)),0)))
      return {type:'bag', action:'swap',uids:plan.uids};
  }
  if (R.bot) R.bot.declined[c.pickup.id] = 1;
  return { type: 'bag', action: 'leave' };
}
function runBot(M, mapId, seed, policy, maxSec, opts){
  const R = createRaid(M, mapId, seed, opts);
  if (!R) return null;
  const maxTicks = Math.round((maxSec || 300) / CFG.DT);
  let guard = 0;
  while (R.tick < maxTicks && R.phase !== 'won' && R.phase !== 'dead'){
    if (R.phase === 'levelup') raidCommand(R, { type: 'upgrade', i: botUpgrade(R) });
    else if (R.phase === 'bagfull'){ if (!raidCommand(R, botBag(R)) || ++guard > 50) raidCommand(R, { type: 'bag', action: 'leave' }); }
    else {
      if (opts?.usePulse && policy!=='idle' && R.hasPulse && R.ammo && !R.firing) raidCommand(R,{type:'fire'});
      if (opts?.useCons && policy!=='idle' && R.t>=1 && !R.world.consUsed){
        const i=R.cons.findIndex(c=>c.n>0);
        if (i>=0 && (R.hero.hp<R.hero.hpMax*0.75 || R.t>12)) raidCommand(R,{type:'cons',i});
      }
      stepRaid(R, botInput(R, policy));
    }
    if (R.opts.onEvents) R.opts.onEvents(R.events);
    R.events.length = 0;
  }
  return R;
}
/* КОНЕЦ ЯДРА */
