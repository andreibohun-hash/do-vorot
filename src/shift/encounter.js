/* ЯДРО */
(() => {
'use strict';
const C=Shift,{CFG,TAU,emit,dist,angle,wrap,clamp,slide,see,clear,free,rand,family}=C;
const byId=(r,id)=>r.zombies.find(z=>z.id===id);
const prone=(r,z)=>z.floorUntil>r.t;
const night=r=>r.clock%24>=20||r.clock%24<5.7;
const radius=(r,z)=>family[z.kind].vision*(night(r)?.72:1)*(r.weather==='rain'?.86:1);
const fov=z=>z.state==='hunt'?1.5:z.kind==='screamer'?1.08:.87;
const distracted=(r,z)=>z.state==='check'&&z.focus>r.t;
function reach(r,z,h=r.hero){
  const scale=h.hidden?.22:h.gait==='sneak'?.8:h.gait==='run'?1.1:1;
  const full=radius(r,z)*(h.light?1:scale);
  if(r.street.hiding&&h.hidden&&!h.light)return Math.min(full,CFG.attention.coverSight);
  return distracted(r,z)&&h.gait==='sneak'?Math.min(full,CFG.focusRange):full;
}
function perceives(r,z,h=r.hero){
  const d=dist(z,h);
  if(d>reach(r,z,h))return false;
  if(d>.88&&Math.abs(wrap(angle(z,h)-z.a))>fov(z))return false;
  return see(r,z,h);
}
function investigate(r,z,a,priority=0){
  // Пока человек на виду, звук его же шага не обрывает погоню. После выхода из поля
  // зрения только отвлекающий сигнал сразу перебивает его последнюю позицию.
  if(z.state==='hunt'&&r.t-z.seen<1.6&&priority<2)return;
  if(z.state!=='check')emit(r,'listen',{id:z.id,x:z.x,y:z.y});
  z.state='check';z.heard=r.t;z.tx=a.x;z.ty=a.y;z.path=null;z.lost=0;z.next=r.t+.9;
  z.strong=priority;
}
function hears(r,z,a,rad){
  if(z.down>=0||z.stun>r.t||rad*1.3<Math.abs(a.x-z.x)||rad*1.3<Math.abs(a.y-z.y))return false;
  const d=dist(a,z),max=rad*family[z.kind].ear;
  return d<=max&&d<=max*(see(r,z,a)?1:CFG.mat);
}
const lured=(r,z,kind)=>kind==='jar'&&r.t-z.seen>.55||kind==='alarm'&&r.t-z.seen>.8;
function lureTargets(r,point){
  if(!aim(r,point))return [];
  return r.zombies.filter(z=>hears(r,z,point,CFG.jarRadius)&&lured(r,z,'jar')&&see(r,r.hero,z)).map(z=>z.id);
}
function noise(r,a,rad,kind='step'){
  if(rad<=0)return;
  const here=a===r.hero||dist(a,r.hero)<.75;
  if(here)r.hero.noise=Math.max(r.hero.noise,rad);
  const x=a.x,y=a.y;
  if(rad>1.3||kind!=='step'){
    r.sound.push({x,y,radius:rad,at:r.t,kind});
    if(r.sound.length>18)r.sound.shift();
  }
  emit(r,'noise',{x,y,radius:rad,kind,here});
  if(rad<1.15&&kind==='step')return;
  for(const z of r.zombies){
    if(!hears(r,z,a,rad))continue;
    const force=lured(r,z,kind);
    investigate(r,z,a,force?2:rad>=9?1:0);
    if(force&&z.state==='check'){z.focus=r.t+CFG.focusSeconds;z.rally=0;}
  }
  if(here)C.commotion(r,a,rad,kind);
}
function wake(r,z,h){
  C.spotted(r);
  if(z.state!=='hunt'){
    r.stats.alarms=(r.stats.alarms||0)+1;
    z.state='hunt';z.path=null;z.alert=r.t;
    emit(r,'spotted',{x:z.x,y:z.y,id:z.id,kind:z.kind});
    if(z.kind==='screamer'&&z.shout<=r.t)z.shouting=r.t+1.55;
  }
  z.sense=1;z.tx=h.x;z.ty=h.y;z.seen=r.t;z.lost=0;
}
function strikeDoor(r,z,g){
  const d=r.doors[g.owner];
  if(z.bang>r.t||d.open)return;
  z.bang=r.t+(z.kind==='loader'?.84:1.27);
  if(d.boards>0)d.boards--;else d.hits+=z.kind==='loader'?2:1;
  if(d.hits>=4){d.broken=d.open=true;d.at=r.t;}
  emit(r,'bang',{id:g.owner,x:g.x0,y:g.y0,broke:d.broken});
  if(d.broken)noise(r,{x:g.x0,y:g.y0},9,'break');
}
function closestPoint(r,p,pass=false){
  if(free(r,p.x,p.y,.34,pass))return {x:p.x,y:p.y};
  for(let k=1;k<=5;k++)for(let i=0;i<12;i++){
    const x=p.x+Math.cos(i*TAU/12)*k*.44,y=p.y+Math.sin(i*TAU/12)*k*.44;
    if(free(r,x,y,.34,pass))return {x,y};
  }
  return null;
}
function waypoint(r,z,target,hitDoors=false){
  const rad=.32;
  let p=target;
  if(!clear(r,z,p,rad,hitDoors)){
    if(!z.path||r.t>=z.repath){
      const to=closestPoint(r,target,hitDoors);
      z.path=to?C.route(r,z,to,rad,hitDoors):[];z.repath=r.t+.62+(Number.isInteger(z.id)?z.id%5:0)*.064;
    }
    while(z.path.length&&dist(z,z.path[0])<.17)z.path.shift();
    if(z.path.length){
      if(z.path.length>1&&clear(r,z,z.path[1],rad,hitDoors))z.path.shift();
      p=z.path[0];
    }
  }else if(z.path)z.path=null;
  return p;
}
function steer(r,z,target,speed,dt,hitDoors=false){
  const rad=.32,d=dist(z,target);if(d<.12){z.cv=0;return;}
  const p=waypoint(r,z,target,hitDoors);
  const aim=angle(z,p);
  z.a+=clamp(wrap(aim-z.a),-dt*5.8,dt*5.8);
  const k=clamp(1.35-Math.abs(wrap(aim-z.a)),0,1),len=Math.min(speed*dt*k,dist(z,p));
  const x=z.x,y=z.y,dx=Math.cos(aim)*len,dy=Math.sin(aim)*len;
  const next={x:x+dx,y:y+dy};
  if(hitDoors){
    const wall=C.trace(r,z,next,rad);
    if(wall?.kind==='door'){strikeDoor(r,z,wall);z.cv=0;return;}
  }
  slide(r,z,dx,dy,rad);const v=Math.hypot(z.x-x,z.y-y);
  z.cv=v/dt;z.step+=v*(z.kind==='runner'?3.25:4.48);
}
function hurt(r,n,why,from,force=false){
  const h=r.hero;
  if(!force&&h.immune>r.t)return false;
  const dmg=Math.ceil(n*(r.up.jacket?.72:1));
  h.hp=Math.max(0,h.hp-dmg);h.hurt=r.t;h.immune=r.t+CFG.grace;
  if(why!=='hunger'&&!h.bleed&&h.hp<76&&rand(r)<.43)h.bleed=r.t+CFG.bleed;
  if(from){h.hitFrom=angle(h,from);h.nextSwing=null;}
  if(from&&r.task?.kind!=='vault')slide(r,h,Math.cos(angle(from,h))*.66,Math.sin(angle(from,h))*.66);
  if(r.task?.kind!=='vault')r.task=null;
  r.stats.hits++;
  emit(r,'hurt',{n:dmg,why,x:h.x,y:h.y,bleed:!!h.bleed});
  if(h.hp<=0)C.lose(r,why);
  return true;
}
// В одном проходе второй тянется за первым. С другого бока к Филу можно
// подступить одновременно, даже пока он отбивается спереди.
function clearLane(r,z,h){
  const face=angle(h,z),g=CFG.groupFight;
  let busy=0;
  for(const a of r.zombies){
    if(a.wind<=r.t||a.down>=0||a===z)continue;
    if(Math.abs(wrap(angle(h,a)-face))<g.arc||++busy>=g.front)return false;
  }
  return true;
}
function zombie(r,z,dt){
  const h=r.hero,kind=family[z.kind],d=dist(z,h),safe=h.y<CFG.SAFE&&Math.abs(h.x-CFG.gate.x)<5.4;
  z.cv=0;
  if(prone(r,z)){z.wind=0;z.shouting=0;return;}
  if(z.floorUntil){
    delete z.floorUntil;delete z.floorAt;delete z.rest;delete z.shoved;
    z.attack=Math.max(z.attack,r.t+.14);
    emit(r,'rise',{id:z.id,x:z.x,y:z.y});
  }
  if(z.stun>r.t){z.wind=0;z.shouting=0;return;}
  const saw=!safe&&perceives(r,z);
  if(saw){
    z.sense=clamp(z.sense+dt*(d<2.1?3.7:h.gait==='run'?2.9:h.gait==='sneak'?.94:1.75));
    if(z.sense>.999||z.state==='hunt')wake(r,z,h);
  }else z.sense=Math.max(0,z.sense-dt*(z.state==='hunt'?.34:.55));
  if(z.shouting&&z.shouting<=r.t){
    z.shouting=0;z.shout=r.t+17;
    if(z.state==='hunt'){noise(r,z,23,'cry');emit(r,'cry',{x:z.x,y:z.y,id:z.id});wake(r,z,h);}
  }
  if(z.wind){
    if(r.t>=z.wind){
      z.wind=0;z.attack=r.t+1.08;
      if(d<1.54&&!safe&&h.immune<=r.t&&r.task?.kind!=='vault'&&clear(r,h,z,.04)){
        // Захват не включает постановку. Момент выбирает сам игрок.
        hurt(r,kind.damage,'claw',z);
      }else emit(r,'dodge',{x:z.x,y:z.y});
    }
    return;
  }
  if(z.state==='hunt'){
    if(r.t-z.seen>CFG.followTime||safe){
      z.state='check';z.heard=r.t;z.lost=0;z.path=null;z.sense=.35;z.strong=0;r.stats.breaks++;
      emit(r,'lost',{id:z.id,x:z.x,y:z.y});
    }else if((saw||d<1.05)&&d<1.24&&clear(r,z,h,.04)){
      z.a=angle(z,h);
      if(z.attack<=r.t&&!z.shouting&&clearLane(r,z,h)){
        z.wind=r.t+(z.kind==='runner'?.43:z.kind==='loader'?.87:.65);
        emit(r,'wind',{id:z.id,x:z.x,y:z.y});
      }
      return;
    }else if(z.shouting){
      z.a=angle(z,h);return;
    }else {
      if(Math.hypot(z.tx-z.x,z.ty-z.y)<.42&&!saw)z.a+=dt*1.3;
      else {
        const alarm=z.rally>r.t?(z.kind==='runner'?CFG.attention.quickHaste:CFG.attention.haste):1;
        steer(r,z,{x:z.tx,y:z.ty},kind.v*alarm*(r.settings.hard?1.12:1)*(night(r)?1.06:1),dt,true);
      }
      return;
    }
  }
  if(z.state==='check'){
    const left=Math.hypot(z.tx-z.x,z.ty-z.y);
    if(r.t-z.heard>CFG.forget||z.lost>CFG.searchTime){
      z.state='idle';z.path=null;z.next=r.t+2;z.oa=z.a;z.ox=z.x;z.oy=z.y;
    }else if(saw&&z.sense>.08)z.a+=clamp(wrap(angle(z,h)-z.a),-dt*3,dt*3);
    else if(left>.7)steer(r,z,{x:z.tx,y:z.ty},z.rally>r.t?kind.v*(z.kind==='runner'?.87:1.1):z.kind==='runner'?2.45:1.52,dt,!!z.strong);
    else {z.lost+=dt;z.a+=dt*(.6+Math.sin(2.1*z.lost+z.phase));}
  }else if(saw&&z.sense>.14){
    z.a+=clamp(wrap(angle(z,h)-z.a),-dt*kind.turn,dt*kind.turn);
  }else if(z.patrol&&d<25){
    if(r.t>=z.next){
      z.next=r.t+6+rand(r)*6;
      const a=rand(r)*TAU;z.tx=z.ox+Math.cos(a)*3;z.ty=z.oy+Math.sin(a)*3;
      if(!free(r,z.tx,z.ty,.35)||!clear(r,z,{x:z.tx,y:z.ty})){z.tx=z.ox;z.ty=z.oy;}
    }
    if(Math.hypot(z.x-z.tx,z.y-z.ty)>.24)steer(r,z,{x:z.tx,y:z.ty},.57,dt);
    else z.a+=.22*dt;
  }else z.a=z.oa+.16*Math.sin(r.t*.7+z.phase);
}
function people(r){
  const h=r.hero;
  while(r.sound.length&&r.t-r.sound[0].at>1.45)r.sound.shift();
  for(let i=r.alarms.length-1;i>=0;i--){
    const a=r.alarms[i];if(r.t<a.at)continue;
    noise(r,a,a.radius,a.kind);
    a.at+=a.every;
    if(--a.left<=0)r.alarms.splice(i,1);
  }
  const close=[],g=CFG.groupFight;
  let chasing=0;
  for(const z of r.zombies){
    if(z.down>=0||Math.abs(z.x-h.x)>32||Math.abs(z.y-h.y)>32)continue;
    zombie(r,z,CFG.DT);
    if(r.phase!=='play')return;
    if(!prone(r,z)&&(z.state==='hunt'||z.state==='check'||dist(z,h)<7))close.push(z);
    if(z.state==='hunt'&&!prone(r,z)&&dist(z,h)<g.radius)chasing++;
  }
  // Разводим тела только в пределах одного прохода. Толкотня не проталкивает за стену.
  // Второй проход нужен в давке, иначе напор сзади проталкивает задний ряд в первый.
  const jam=chasing>=g.dense;
  for(let pass=0;pass<(jam?2:1);pass++)for(let i=0;i<close.length;i++){
    const z=close[i];
    const near=jam&&dist(z,h)<g.radius;
    for(let j=0;j<i;j++){
      const b=close[j];if(Math.abs(b.x-z.x)>g.space||Math.abs(b.y-z.y)>g.space)continue;
      const space=near&&dist(b,h)<g.radius?g.space:.8;
      const d=dist(z,b);
      if(d>=space||!clear(r,z,b,0))continue;
      const a=d<.001?z.phase:angle(b,z),k=Math.min(space>.8?.08:.025,(space-d)*.37);
      slide(r,z,k*Math.cos(a),k*Math.sin(a),.32);slide(r,b,-k*Math.cos(a),-k*Math.sin(a),.32);
    }
    const d=dist(z,h);
    if(d<.78&&r.task?.kind!=='vault'&&clear(r,z,h,.06)){
      const a=d>.01?angle(h,z):z.phase,k=Math.min(.16,.78-d);
      slide(r,z,k*Math.cos(a),k*Math.sin(a),.32);
      if(dist(h,z)<.62)slide(r,h,-.052*Math.cos(a),-.052*Math.sin(a));
    }
  }
}

function nearby(r,reach=CFG.crowd){
  const h=r.hero;
  return r.zombies.filter(z=>z.down<0&&Math.abs(z.x-h.x)<=reach&&dist(z,h)<=reach&&clear(r,h,z,.075)).sort((a,b)=>dist(a,h)-dist(b,h));
}
function pinned(r){
  const h=r.hero,space=CFG.searchSpace;
  let hands=0;
  for(const z of r.zombies){
    if(z.down>=0||z.state!=='hunt'||z.stun>r.t||prone(r,z)||Math.abs(z.x-h.x)>space)continue;
    if(dist(h,z)<=space&&clear(r,h,z,.075)&&++hands===2)return true;
  }
  return false;
}
// В поле зрения, в схватке и на расстоянии захвата — три разных числа.
// Нельзя вычислять засаду за стеной по индикатору улицы.
function pressure(r){
  const h=r.hero;
  let visible=0,standing=0,close=0,fallen=0,winding=0,first=null,nearest=Infinity;
  for(const z of r.zombies){
    if(z.down>=0||Math.abs(z.x-h.x)>CFG.streetView)continue;
    const d=dist(h,z);
    if(d>CFG.streetView||!see(r,h,z))continue;
    visible++;
    if(d>CFG.crowd||!clear(r,h,z,.075))continue;
    if(prone(r,z)){fallen++;continue;}
    standing++;
    if(d<=CFG.grab)close++;
    if(z.wind>r.t)winding++;
    const score=z.wind>r.t?z.wind-r.t:d+1;
    if(score<nearest){nearest=score;first=z;}
  }
  return {visible,standing,close,fallen,winding,first,crowd:standing>2};
}
function opportunity(r,from){
  const h=r.hero,all=nearby(r).filter(z=>!prone(r,z)),first=from&&!prone(r,from)?from:all[0];
  const n=all.length;
  if(!n||dist(first,h)>CFG.grab)return {n,ok:false,why:'far',first};
  if(n>2)return {n,ok:false,why:'crowd',first};
  const second=all.find(z=>z!==first&&dist(h,z)<=CFG.chain);
  const two=!!second||first.kind==='loader';
  const cost=(two?CFG.combo:CFG.breath)*(r.up.gloves?.7:1);
  const back=z=>z.state!=='hunt'&&Math.abs(wrap(angle(z,h)-z.a))>1.3&&h.gait==='sneak';
  const quiet=!second&&back(first);
  const opening=quiet||second&&back(first)&&back(second)||first.openUntil>r.t||second?.openUntil>r.t;
  const why=h.swing?'busy':(h.finishAt||0)>r.t?'rest':!opening?'fight':h.energy<cost?'energy':(h.catchAt||0)>r.t?'rest':'';
  return {n,two,cost,first,second,quiet,why,ok:!why};
}
const pushCost=r=>r.hero.repelUntil>r.t?0:CFG.push;
function push(r){
  const h=r.hero,v=nearby(r,2.88).filter(z=>!prone(r,z));
  const perfect=v.some(z=>z.wind>r.t&&z.wind-r.t<=CFG.melee.parry);
  const cost=perfect?0:pushCost(r);
  if(!v.length||h.energy<cost||r.t-h.push<CFG.pushCD)return false;
  const crowd=v.length>CFG.effort.shoveTargets;
  if(perfect)v.sort((a,b)=>(a.wind||Infinity)-(b.wind||Infinity));
  const affected=v.slice(0,CFG.effort.shoveTargets);
  h.push=r.t;h.energy-=cost;h.repelUntil=0;h.a=angle(h,v[0]);h.immune=Math.max(h.immune,r.t+(crowd?.09:.45));
  for(const z of affected){
    z.stun=r.t+(z.kind==='loader'?.68:crowd?CFG.effort.crowdStun:1.55);z.shouting=z.wind=0;z.hit=r.t;
    if(perfect)z.openUntil=r.t+CFG.melee.stagger;
    const falls=!perfect&&!crowd&&z===v[0]&&z.kind==='walker';
    const a=angle(h,z),d=falls?.48:perfect?.47:z.kind==='loader'?.75:2;
    z.shoved={x:z.x,y:z.y};slide(r,z,d*Math.cos(a),d*Math.sin(a),.32);wake(r,z,h);z.shouting=0;
    if(falls){
      z.floorAt=r.t;z.floorUntil=r.t+CFG.groundHit.floorTime;z.stun=z.floorUntil;
      z.fall=a;z.rest={clip:'counter',side:z.id%2?1:-1,normal:true};
      C.planFall(r,z);
      r.stats.knockdowns=(r.stats.knockdowns||0)+1;
      emit(r,'knockdown',{id:z.id,x:z.x,y:z.y});
    }
  }
  if(perfect){r.stats.parries++;if(!crowd)h.energy=Math.min(100,h.energy+3);}
  emit(r,'push',{x:h.x,y:h.y,n:affected.length,perfect,crowd});noise(r,h,6.8,'push');return true;
}
// По звуку за стеной можно отличить близкое движение. Направление огрублено до 8 секторов.
function hear(r){
  const h=r.hero,bits=[],trained=r.trick==='ear';
  if(r.phase!=='play'||r.task||h.gait!=='sneak'||!trained&&h.still<CFG.listenAfter||h.noise>2)return bits;
  for(const z of r.zombies){
    if(z.down>=0||z.stun>r.t)continue;
    const d=dist(h,z);
    if(d>(trained?CFG.expertEar:CFG.ear)*(r.weather==='rain'?.72:1)*(z.state==='idle'?.76:1)||see(r,h,z))continue;
    const a=TAU/8*Math.round(angle(h,z)*8/TAU),known=bits.find(q=>q.a===a);
    if(known)known.close=known.close||d<4.2;
    else bits.push({a,close:d<4.2});
  }
  return bits;
}
function aimReason(r,c){
  const h=r.hero;
  if(!c||!Number.isFinite(c.x)||!Number.isFinite(c.y)||r.phase!=='play'||r.task)return 'busy';
  const d=dist(h,c);
  if(d<CFG.jarMin)return 'cancel';
  if(!r.bag.jar)return 'empty';
  if(r.t-h.threw<.6)return 'wait';
  if(d>CFG.throwRange)return 'far';
  if(!free(r,c.x,c.y,.1))return 'occupied';
  return see(r,h,c)?'':'blocked';
}
function aim(r,c){
  if(aimReason(r,c))return null;
  const h=r.hero,d=dist(h,c);
  return {x:h.x,y:h.y,tx:c.x,ty:c.y,flight:.23+d*.035};
}
function flight(p,k){
  k=clamp(k);
  return {x:p.x+(p.tx-p.x)*k,y:p.y+(p.ty-p.y)*k,z:1.46-1.36*k+Math.sin(k*Math.PI)*2.1};
}
function toss(r,c){
  const h=r.hero,plan=aim(r,c);if(!plan)return false;
  h.a=angle(h,c);h.threw=r.t;r.bag.jar--;r.stats.throw++;
  r.alarms.push({x:c.x,y:c.y,at:r.t+plan.flight,kind:'jar',radius:CFG.jarRadius,left:3,every:CFG.jarEcho});
  emit(r,'throw',plan);return true;
}
function action(r,c){
  if(c.type==='throw')return toss(r,c);
  if(c.type==='push')return push(r);
  if(c.type==='finish')return startFight(r,false);
  return false;
}
const current=(r)=>r.fight?.shots[r.fight.i];
// Область под большим пальцем. Переносим круг со сменой движения, не заставляя
// тянуться в верхнюю половину телефона или искать его у самой границы экрана.
const touches={turn:[.714,.726],sweep:[.761,.66],toss:[.674,.758],
  counter:[.713,.643],brace:[.74,.705],cross:[.728,.625]};
function touchFor(clip,side){
  const [x,y]=touches[clip];return {x:side===1?x:1-x,y};
}
// Порядок задаётся числом начатых сцен, в том числе сорванных. Обычная драка и
// двойная победа не пропускают следующий набор. Первый захват остаётся учебным.
const routines=[
  {name:'Перехват',moves:['tap','swipe'],poses:['brace','sweep'],swipes:['across']},
  {name:'Подсечка',moves:['swipe','tap'],poses:['counter','sweep'],swipes:['down']},
  {name:'Переброс',moves:['hold','swipe','tap'],poses:['brace','counter','toss'],swipes:['up']},
  {name:'Разворот',moves:['swipe','hold','swipe'],poses:['sweep','brace','cross'],swipes:['down','across']}
];
function sequence(index,pair,heavy,quiet,caught){
  const a=routines[index];
  let moves=a.moves,poses=a.poses;
  if(index===0){
    if(pair){moves=['tap','swipe','tap'];poses=['sweep','counter','cross'];}
    else if(heavy){moves=['tap','hold','swipe'];poses=['brace','counter','toss'];}
    else if(quiet)poses=['turn','turn'];
    else if(caught)poses=['counter','sweep'];
  }
  if(index===1&&(pair||heavy)){
    moves=['swipe','tap','hold'];poses=[pair?'cross':'brace','counter','sweep'];
  }
  if(index===2&&(pair||heavy))poses=pair?['cross','counter','toss']:['counter','brace','toss'];
  let i=0;
  return moves.map((gesture,j)=>({gesture,clip:poses[j],direction:gesture==='swipe'?a.swipes[i++]:null}));
}
function upcoming(r){return (r.stats.finishers||0)%routines.length;}
function startFight(r,caught=false,from=null){
  const h=r.hero,o=opportunity(r,from);
  if(!o.ok||r.phase!=='play'||r.task?.kind==='vault')return false;
  const {first,second}=o;
  const quiet=o.quiet&&!caught,heavy=first.kind==='loader'&&!second;
  const routine=upcoming(r),title=routines[routine].name;
  const steps=sequence(routine,!!second,heavy,quiet,caught);
  const fromSide=(r.stats.kills+Math.floor(r.stats.finishers/2))%2===0?1:-1;
  const shots=steps.map(({gesture,clip,direction},i)=>{
    const z=i&&second||first,side=i%2?-fromSide:fromSide;
    const a=angle(h,z),stand=z.kind==='loader'?1.305:1.088;
    const x=h.x+Math.cos(a)*stand,y=h.y+Math.sin(a)*stand;
    const blend=free(r,x,y,.25)&&clear(r,h,{x,y},.18);
    const touch=touchFor(clip,side);
    const variation=r.stats.kills%3-1;
    touch.x+=variation*.025*side;touch.y+=variation*.018;
    if(direction==='down')touch.y=.558;
    if(direction==='up')touch.y=.744;
    // В паре первый жест уже завершает первую схватку. Результат не откатывается.
    const soft=i<steps.length-1&&!(second&&i===0);
    return {id:z.id,clip,a,soft,side,gesture,direction,rear:quiet,big:z.kind==='loader',
      origin:{x:z.x,y:z.y,a:z.a},x:blend?x:z.x,y:blend?y:z.y,touch};
  });
  const f=r.fight={routine,title,shots,i:0,at:r.real,stage:'intro',quiet,caught,oldA:h.a,hit:false,started:r.real,
    hero:{x:h.x,y:h.y},count:shots.length,holdAt:null,heavy,pair:!!second,success:0,missAt:-10,first:!r.flags.fought};
  r.flags.fought=true;
  r.stats.finishers++;h.nextSwing=null;
  h.energy-=o.cost;h.vx=h.vy=0;r.task=null;r.phase='fight';
  h.a=shots[0].a;
  for(const z of [first,second])if(z){z.wind=0;z.shouting=0;}
  emit(r,'fight',{routine,title,clip:shots[0].clip,n:f.count,quiet,caught,angle:h.a});
  return true;
}
function cue(r){
  const f=r.fight;
  if(f?.stage!=='cue')return null;
  const s=current(r);
  const x=s.touch.x,y=s.touch.y;
  const down=s.direction==='down',up=s.direction==='up';
  const toX=x+(x>.5?-1:1)*((up||down)?.117:.31);
  const toY=y+(down?.198:up?-.206:s.clip==='sweep'?.057:-.064);
  return {x,y,toX,toY,i:f.i,n:f.count,left:Math.max(0,f.until-r.real),duration:f.until-f.at,
    gesture:s.gesture,direction:s.direction||'across',progress:f.holdAt==null?0:clamp((r.real-f.holdAt)/CFG.cue.hold),
    clip:s.clip,early:f.first,flash:r.real-f.missAt<CFG.cue.blink};
}
function openCue(r){
  const f=r.fight;
  f.stage='cue';f.at=r.real;f.holdAt=null;f.errors=0;f.missAt=-10;
  const c=CFG.cue;
  f.until=r.real+(f.first?c.first:f.i===0?c.window:c.next)*(r.settings.slow?c.relax:1);
  emit(r,'cue',{index:f.i,n:f.count,...current(r).touch});
}
function confirm(r,t){
  const f=r.fight;
  f.at=r.real;f.stage='move';f.hit=false;f.holdAt=null;f.success++;f.perfect=t.left>t.duration*.58;
  emit(r,'beat',{...t,perfect:f.perfect});return true;
}
function fail(r){
  const f=r.fight;
  f.stage='miss';f.at=r.real;f.holdAt=null;
  emit(r,'failed',{id:current(r).id});
}
function fightAct(r,c){
  const t=cue(r),f=r.fight;
  if(!t)return false;
  if(c.type==='release'){f.holdAt=null;return true;}
  if(!['tap','swipe','hold'].includes(c.type)||!Number.isFinite(c.x)||!Number.isFinite(c.y))return false;
  const w=clamp(Number(c.width)||390,250,560),h=clamp(Number(c.height)||844,380,1300);
  const d=Math.hypot((c.x-t.x)*w,(c.y-t.y)*h);
  let ok=d<=clamp(w*.14,48,61)&&c.type===t.gesture;
  if(ok&&t.gesture==='swipe'){
    const dx=(c.toX-c.x)*w,dy=(c.toY-c.y)*h,ax=(t.toX-t.x)*w,ay=(t.toY-t.y)*h;
    const len=Math.hypot(dx,dy),along=(dx*ax+dy*ay)/Math.hypot(ax,ay);
    ok=Number.isFinite(len)&&along>=CFG.cue.swipe&&along>len*.62;
  }
  if(!ok){
    if(r.real-f.missAt>.22){
      f.missAt=r.real;f.until-=.16;f.errors=(f.errors||0)+1;
      if(f.errors>=CFG.cue.errors)fail(r);
      else emit(r,'slip',{gesture:t.gesture,errors:f.errors});
    }
    return false;
  }
  if(c.type==='hold'){
    if(f.holdAt==null)f.holdAt=r.real;return true;
  }
  return confirm(r,t);
}
function endFight(r,miss){
  const f=r.fight,h=r.hero,s=current(r),z=byId(r,s.id);
  r.phase='play';r.fight=null;h.finishAt=r.t+(miss?3:CFG.melee.finishRest);
  if(miss&&z.down<0&&s.origin){z.a=s.a+((s.rear??s.clip==='turn')?0:Math.PI);}
  h.immune=r.t+(miss?1.2:.69);h.catchAt=r.t+(miss?2.45:.46);
  if(miss){
    r.stats.miss++;
    z.stun=r.t+1.12;wake(r,z,h);z.shouting=0;
    // Шум исходит из места срыва. Отталкивание и смерть не переносят его к сумке.
    noise(r,h,CFG.attention.failSound,'struggle');
    hurt(r,CFG.miss,'miss',z,true);
    if(r.phase==='play')slide(r,z,Math.cos(s.a)*.65,Math.sin(s.a)*.65,.32);
  }else{
    if(f.pair)r.stats.pairs++;
    if(f.perfect)h.energy=clamp(h.energy+6,0,100);
    if(r.trick==='shove')h.repelUntil=r.t+CFG.freeShove;
    noise(r,h,f.quiet?1.85:f.count===2?10:7.25,'finish');
  }
  emit(r,'return',{quiet:f.quiet&&!miss,miss,n:f.count,pair:f.pair,heavy:f.heavy});
}
function fightTick(r){
  const f=r.fight,s=current(r),t=r.real-f.at,c=CFG.cue;
  if(f.stage==='intro'){if(t>=c.intro)openCue(r);return;}
  if(f.stage==='cue'){
    if(f.holdAt!=null&&r.real-f.holdAt>=c.hold&&r.real<=f.until+CFG.DT){confirm(r,cue(r));return;}
    if(r.real>=f.until)fail(r);
    return;
  }
  if(f.stage==='miss'){if(t>=c.miss)endFight(r,true);return;}
  if(f.stage==='link'){if(t>=(f.linkDuration||c.link))openCue(r);return;}
  if(!f.hit&&t>=c.hit){
    f.hit=true;
    const z=byId(r,s.id);
    if(!s.soft){
      r.stats.kills++;if(f.quiet)r.stats.quiet++;
      z.hp=0;z.down=r.t;z.dropAt=r.real;z.state='down';z.sense=0;z.fall=s.a;
      z.rest={clip:s.clip,side:s.side,big:s.big,rear:s.rear};
      if(free(r,s.x,s.y,.25)){z.x=s.x;z.y=s.y;}
      C.planFall(r,z);
    }
    emit(r,'impact',{id:s.id,x:s.x,y:s.y,a:s.a,clip:s.clip,soft:s.soft,quiet:f.quiet});
  }
  if(t>=(s.soft?c.quick:c.finish)){
    if(f.i+1<f.count){
      const prev=s;f.i++;f.hit=false;f.at=r.real;f.stage='link';r.hero.a=current(r).a;
      f.linkDuration=prev.id===current(r).id?c.linkSame:c.link;
      emit(r,'link',{id:current(r).id,old:prev.a,a:r.hero.a});
    }else endFight(r,false);
  }
}
Object.assign(C,{byId,night,radius,fov,reach,distracted,lureTargets,perceives,hear,aim,aimReason,flight,pushCost,noise,investigate,wake,hurt,people,steer,waypoint,closestPoint,
  hears,nearby,prone,pressure,pinned,opportunity,action,current,routines,upcoming,sequence,startFight,cue,touchFor,fightTick,fightAct});
})();
/* КОНЕЦ ЯДРА */
