/* ЯДРО */
// Район слышит череду громких действий. Отзываются только те ходоки,
// которые уже есть на улице. Враги запоминают точку, где прозвучал шум.
(()=>{
'use strict';
const C=Shift,{CFG,dist,emit,room,trace}=C,K=CFG.attention,E=CFG.effort;
const finds={
  battery:'rag',cold:'ration',coffee:'coffee',car:'band',garage:'parts',ambulance:'pills',
  firstaid:'band',parcel:'parts',linen:'rag',spout:'water',kiosk:'coffee',locker:'band',
  canteen:'ration',key:'coffee',spares:'parts',depot:'water',van:'parts',siding:'jar',
  lobby:'rag',alley:'ration',loading:'plank',locker2:'parts'
};
function initStreet(r){
  r.street??={heat:0,last:-20,heard:-20,spotted:-20,ready:0,cover:false,hiding:false,
    start:null,tail:0,eyes:0,alarm:null};
  for(const k of ['swarms','evaded','finds','pursued'])r.stats[k]??=0;
  r.stats.quietPower??=false;
  for(const a of r.loot)if(finds[a.id])a.extra??=finds[a.id];
}
function restStreet(r){
  r.street=null;initStreet(r);
  Object.assign(r.hero,{hidden:false,noise:0,restAt:0,tiredUntil:0});
}
function outOfBreath(r){
  const h=r.hero;
  return !!h.tiredUntil&&(r.t<h.tiredUntil||h.energy<E.again);
}
// Навстречу группе пробраться труднее. Темп при отступлении падает лишь
// когда Фил уже вымотан, несколько ходоков рядом и стая видит его.
function crowding(r,x,y){
  const h=r.hero;
  if(h.immune>r.t)return 1;
  const tired=h.gait==='walk'&&h.energy<E.short&&r.street.eyes>=E.watchers;
  const range=tired?E.press:E.crowd;
  let front=0,near=0;
  for(const z of r.zombies){
    if(z.down>=0||z.stun>r.t||z.state!=='hunt'||Math.abs(z.x-h.x)>range)continue;
    const dx=z.x-h.x,dy=z.y-h.y,d2=dx*dx+dy*dy;
    if(d2>range*range||!C.clear(r,h,z,.04))continue;
    near++;
    if(d2<=E.crowd*E.crowd&&dx*x+dy*y>=.12&&++front===2)return E.stuck;
  }
  const pace=front?E.slow:1;
  return tired&&near>=E.group?Math.min(pace,E.shuffle+(1-E.shuffle)*h.energy/E.short):pace;
}
function inCover(r){
  const h=r.hero;
  if(h.hidden||room(h))return true;
  for(let i=0;i<8;i++){
    const a=i*C.TAU/8,q={x:h.x+K.wall*Math.cos(a),y:h.y+K.wall*Math.sin(a)};
    if(trace(r,h,q,0,false,true))return true;
  }
  return false;
}
function quiet(r){
  const h=r.hero,s=r.street;
  return h.gait==='sneak'&&!h.swing&&s.tail===0&&s.heat<K.quiet&&
    h.noise<=K.safeSound&&(s.hiding||r.t-s.spotted>K.forget);
}
function spotted(r){
  const s=r.street;
  s.spotted=r.t;s.start=null;s.hiding=false;
  if(r.task?.quiet)r.task.quiet=false;
}
function commotion(r,a,rad,kind){
  const s=r.street;
  let strength=0;
  switch(kind){
    case 'step':if(rad>5)strength=K.step;break;
    case 'brawl':if(rad>4)strength=rad>15?K.flash:K.brawl;break;
    case 'rush':case 'search':if(rad>=9)strength=K.rush;break;
    case 'glass':if(rad>3)strength=K.glass;break;
    case 'vault':if(rad>4)strength=rad>=K.vaultSound?K.vault:K.glass;break;
    case 'push':strength=K.push;break;
    case 'finish':if(rad>3)strength=K.finish;break;
    case 'struggle':strength=K.cap;break;
  }
  if(!strength)return;
  s.start=null;s.hiding=false;s.last=r.t;
  if(r.task?.quiet)r.task.quiet=false;
  // Пока улица уже отзывается, шкала сохраняет предупреждение. Полное
  // заполнение всегда означает новый отклик, в том числе при срыве захвата.
  const ceiling=s.ready>r.t&&kind!=='struggle'?K.cap-.01:K.cap;
  const before=s.heat;s.heat=Math.min(ceiling,s.heat+strength);
  if(s.heat<K.cap){
    if(before<K.warn&&s.heat>=K.warn&&r.t>=s.ready)emit(r,'warning',{heat:s.heat});
    return;
  }
  const point={x:a.x,y:a.y},radius=kind==='struggle'?K.failSound:K.range;
  const answered=[];
  for(const z of r.zombies){
    if(!C.hears(r,z,point,radius))continue;
    z.rally=r.t+K.echo;
    if(z.state==='hunt')continue;
    C.investigate(r,z,point,1);z.focus=0;
    answered.push(z.id);
  }
  s.heat=K.warn*.58;s.ready=r.t+K.rearm;s.heard=r.t;
  s.alarm={...point,n:answered.length,at:r.t,kind,radius};
  if(answered.length)r.stats.swarms++;
  emit(r,'uproar',{...point,radius,ids:answered,n:answered.length,kind});
}
function streetTick(r){
  const h=r.hero,s=r.street;
  const still=h.gait==='sneak'&&!h.swing&&!r.task&&h.still>.06;
  if(s.heat>0&&r.t-s.last>K.rest){
    s.heat=Math.max(0,s.heat-CFG.DT*(h.gait==='sneak'?K.sneak:K.fall));
  }
  let eyes=0,tail=0,seen=false;
  for(const z of r.zombies){
    if(z.down>=0||Math.abs(z.x-h.x)>K.pursuit||dist(z,h)>K.pursuit)continue;
    if(z.state==='hunt'){
      tail++;if(r.t-z.seen<.19)eyes++;
    }else if(z.sense>.09&&z.stun<r.t&&C.perceives(r,z))seen=true;
  }
  s.eyes=eyes;s.tail=tail;
  if(tail)r.stats.pursued+=CFG.DT;
  const cover=still&&!eyes&&!seen&&h.noise<=K.safeSound&&inCover(r);
  s.cover=cover;
  if(!cover){s.start=null;s.hiding=false;return;}
  if(s.start==null)s.start=r.t;
  if(r.t-s.start<K.hide||s.hiding)return;
  s.hiding=true;
  const danger=tail||s.heat>=K.quiet||r.t-s.spotted<K.forget;
  s.heat=0;
  if(!danger)return;
  // Остались на улице или в соседней комнате. Финальная точка погони
  // уже в tx/ty, её нельзя подменять положением героя за стеной.
  for(const z of r.zombies){
    if(z.state!=='hunt'||z.down>=0||dist(h,z)>K.pursuit||r.t-z.seen<.19)continue;
    z.state='check';z.sense=.04;z.heard=r.t;z.lost=0;z.path=null;z.strong=0;z.rally=0;
    z.shouting=z.wind=0;r.stats.breaks++;
    emit(r,'lost',{id:z.id,x:z.x,y:z.y});
  }
  if(tail)r.stats.evaded++;
  s.spotted=-20;s.tail=0;
  emit(r,'evade',{n:tail,x:h.x,y:h.y});
}
Object.assign(C,{initStreet,restStreet,streetTick,commotion,spotted,quiet,outOfBreath,crowding});
})();
/* КОНЕЦ ЯДРА */
