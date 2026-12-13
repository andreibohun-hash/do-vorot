/* ЯДРО */
(() => {
'use strict';
const C=Shift,{CFG,room,dist,see,act,clamp,tick,story,point}=C;
// Вход выбирает игрок. До взаимодействия ведём к своей стороне стены.
function guide(r,pin=r.pin,approach=r.approach,quiet=r.hero.gait==='sneak'&&!r.up.sole){
  const g=story(r),h=r.hero,from=room(h),dest=pin||g.target,to=room(dest);
  let via=null;
  if(from!==to){
    if(from&&(approach==='window'||!r.doors[from.id].open))via=from;
    else if(to&&(approach==='window'||!r.doors[to.id].open))via=to;
  }
  const window=!!(via&&(r.doors[via.id].boards>0||approach==='window'));
  const button=via?C.portal(via,window,via===from):dest;
  const goal=C.closestPoint(r,button);
  let line=goal?C.route(r,h,goal):[];
  if(quiet&&line.some((p,i)=>C.across(line[i-1]||h,p,C.map.shards))){
    const glass=C.map.shards.map(([x,y,d])=>[x,y,d+.31]).filter(s=>!C.across(h,h,[s])&&!C.across(goal,goal,[s]));
    const path=C.route(r,h,goal,CFG.RAD,false,glass);
    if(path.length)line=path;
  }
  let d=0,p=h;
  for(const a of line){d+=dist(p,a);p=a;}
  return {dest,button,via:via?.id||null,window,line,distance:d||dist(h,button),title:pin?pin.name||'Моя метка':g.title,
    hint:via?via.name+(window?' · окно':' · дверь'):pin?'Путь к метке':g.hint,icon:pin?'pin':g.icon};
}
// Отдельный эпизод на настоящей улице. Обычные предметы, зрение и слух, без усиления Фила.
function ambulance(seed=CFG.seed,options={}){
  const r=C.create(seed,options);
  r.drill='ambulance';r.flags.radio=true;r.trick='ear';r.approach='window';
  Object.assign(r.hero,{x:29,y:27.6,a:1.9,still:.06});
  r.zombies=r.zombies.filter(z=>dist(z,r.hero)>11||!see(r,z,r.hero));
  const street=[
    [28.7,30.85,87],[26.5,31.9,192],
    [24.7,33.6,176],[23,31.9,86],[23,33.8,170],[21.5,32.8,124],[20.6,34.2,116],[22,35.65,128],[23.43,36.16,91],
    [29.9,34.25,36],[31.5,33.5,15],[30.66,31.9,7]
  ];
  for(const [x,y,a] of street)C.spawn(r,'walker',x,y,a*Math.PI/180).group='medic';
  return r;
}
function bot(policy='careful'){return {policy,update:0,turn:0};}
function steer(h,p,pace=1){
  const a=Math.atan2(p.y-h.y,p.x-h.x);
  return {x:Math.cos(a)*pace,y:Math.sin(a)*pace};
}
// Независимый поток случайных чисел. Не меняет раскладку или поведение ходоков.
function wander(r,b){
  if(!b.keys)b.keys={rng:r.seed^0x9ab7536};
  const rand=()=>C.rand(b.keys);
  if(r.phase==='fight'){
    if(C.cue(r)&&r.real>=(b.press||0)){
      act(r,{type:'tap',x:rand(),y:rand()});b.press=r.real+.34;
    }
    return {};
  }
  if(r.phase==='home'){act(r,{type:'leave'});return {};}
  if(r.phase==='loot'){act(r,{type:'take'});act(r,{type:'close'});return {};}
  if(r.phase!=='play'||r.task)return {};
  if(r.t>=b.turn){
    b.turn=r.t+.34+rand()*1.36;
    const list=C.actions(r),a=list[Math.floor(rand()*list.length)];
    if(a&&rand()<.49)act(r,{type:a.type,id:a.id});
    else act(r,{type:'gait',mode:['walk','sneak','run'][Math.floor(rand()*3)]});
    const dir=rand()*C.TAU;b.input={x:Math.cos(dir),y:Math.sin(dir)};
  }
  return b.input;
}
function botInput(r,b){
  const h=r.hero,fast=b.policy==='rush',idle=b.policy==='idle',both=b.policy==='family',hush=b.policy==='hush',ghost=b.policy==='ghost'||both||hush;
  if(idle)return {};
  if(b.policy==='random')return wander(r,b);
  if(r.phase==='fight'){
    const c=C.cue(r);
    if(c&&r.real-r.fight.at>.41&&b.policy!=='miss'&&r.fight.holdAt==null)act(r,{type:c.gesture,x:c.x,y:c.y,toX:c.toX,toY:c.toY});
    return {};
  }
  if(r.phase==='loot'){
    // Если забрать из холодильника и воду, и все консервы, не останется места для ткани.
    act(r,{type:'take',id:both&&r.browse==='cold'?'ration':undefined});act(r,{type:'close'});b.update=0;return {};
  }
  if(r.phase==='home'){
    if(r.drill==='ambulance')return {};
    if(both&&!r.up.gloves)act(r,{type:'build',id:'gloves'});
    if(ghost&&r.flags.radio){
      act(r,{type:'trick',id:'vault'});
      act(r,{type:'approach',mode:'window'});
    }
    if(h.hp<98)act(r,{type:'heal'});
    if(r.flags.doctor){
      if(r.stored.band&&!(r.bag.band>1))act(r,{type:'pack',id:'band'});
      if(r.stored.pills&&!r.bag.pills)act(r,{type:'pack',id:'pills'});
    }
    act(r,{type:'leave'});b.update=0;return {};
  }
  if(r.phase!=='play')return {};
  if(r.t<b.turn)return b.input||{};
  b.turn=r.t+.066;
  const wait=()=>b.input={};const send=target=>b.input=steer(h,target);
  if(h.hp<=76||h.bleed){act(r,{type:'use',id:'band'});if(h.hp<40)act(r,{type:'use',id:'pills'});}
  if(r.bag.coffee&&h.energy<25&&r.street.tail)act(r,{type:'use',id:'coffee'});
  if(h.water<38)act(r,{type:'use',id:'water'});
  if(h.food<45&&(!both||r.flags.teacher||r.bag.ration>1))act(r,{type:'use',id:'ration'});
  if(r.task&&r.task.kind==='search'&&C.nearby(r,2.4).some(z=>z.state==='hunt')){
    if(r.t-r.task.at>r.task.duration-.68)act(r,{type:'rush'});
    else act(r,{type:'cancel'});
  }
  if(r.task)return wait();
  const g=story(r),m=r.survivors.marta;
  const op=C.opportunity(r);
  let target=g.target;
  if(ghost&&target.id==='garage'){
    const parcel=r.loot.find(l=>l.id==='parcel'&&l.goods.fuse);
    if(parcel)target=parcel;
  }
  if(both){
    const get=id=>r.loot.find(l=>l.id===id);
    if(!r.flags.radio&&r.belt.battery){
      if(!get('cold').open)target=get('cold');
      else if(!get('crate').open)target=get('crate');
    }
    if(r.flags.doctor&&r.belt.fuse&&r.survivors.teacher.state==='wait'){
      target=r.bag.ration?r.survivors.teacher:get('canteen');
    }
  }
  // Через мост у подстанции короче, чем срезать мимо спальни и разбудить
  // её жильцов. Окно почты выходит на запад, из неё к мосту идём через дверь.
  if(ghost&&target.id==='switch'&&!both&&!b.crossed){
    const bridge=C.map.bridges[2];
    if(h.y>=bridge.y-.44)b.crossed=true;
    else target={...point(bridge.x,bridge.y),id:'safe-bridge'};
  }
  const trigger=(type,id)=>{
    if(!act(r,{type,id,fast}))return false;
    b.update=0;wait();return true;
  };
  if(ghost&&r.belt.key&&room(h)?.id==='flat'){
    // Окно квартиры выходит на переулок. Отводим тех, кто ждёт под окном,
    // в сторону подстанции. Банку можно перебросить через проём.
    if(hush&&target.id==='tram'){
      const box=r.loot.find(l=>l.id==='box');
      if(!box.open&&(r.bag.jar||0)<2){
        if(C.count(r.bag)===C.capacity(r)&&h.water<=69)act(r,{type:'use',id:'water'});
        if(C.count(r.bag)<C.capacity(r))target=box;
      }
    }
    if(!b.windowLure&&(!hush||r.bag.jar>1)&&dist(h,C.map.roomBy.flat.win)<2.06&&
       act(r,{type:'throw',x:53.4,y:74.1}))b.windowLure=r.t+2.32;
    if(r.t<b.windowLure)return wait();
  }
  if(ghost&&!r.flags.radio){
    // Увести первого ходока от перехода и пропустить его мимо. Можно пройти без зачистки.
    if(!b.decoy&&act(r,{type:'throw',x:54.76,y:14.15})){
      b.decoy=r.t+1.91;return wait();
    }
    if(r.t<b.decoy)return wait();
  }
  if(ghost&&r.drill==='ambulance'&&target.id==='ambulance'){
    if(!b.distract&&act(r,{type:'throw',...CFG.aidBait}))b.distract=r.t+5.7;
    if(r.t<b.distract)return wait();
  }else if(ghost&&target.id==='ambulance'){
    // Увести ходоков от двух перекрёстков. Обе площадки доступны с дороги.
    if(!b.bait&&h.y>15.9&&act(r,{type:'throw',x:23.1,y:18.43}))b.bait=true;
    if(!b.extra&&h.y>26&&act(r,{type:'throw',x:37.27,y:32.93}))b.extra=true;
  }
  let waiting=false;
  if(hush&&target.id==='tram'&&!r.tram&&!b.abandonBooth){
    // Банка из квартиры уводит караул в дальний конец улицы. Не бросаем её
    // прямо в кассу, даже если на входе пока никого нет.
    if(!b.boothLure&&h.y>76&&act(r,{type:'throw',x:30.3,y:81.3}))b.boothLure=r.t+1.83;
    if(r.t<b.boothLure)return wait();
    const booth=r.loot.find(a=>a.id==='siding');
    target={...point(booth.x,booth.y),id:'safe-cash'};
    if(dist(h,booth)<.28){
      b.underRoof??=r.t;
      if(r.t-b.underRoof>11||r.street.eyes&&op.first&&dist(h,op.first)<1.5)b.abandonBooth=true;
      else {
        if(h.gait!=='sneak')act(r,{type:'gait',mode:'sneak'});
        if(r.street.hiding&&C.quiet(r)){
          if(!booth.open)trigger('search','siding');else trigger('relay');
        }
        return wait();
      }
    }
  }
  if(r.tram){
    const l=r.tram.at-r.t;
    if(r.tram.via==='booth'&&l>.54&&r.street.hiding)return wait();
    if(l<=0&&dist(h,CFG.stop)<1.86&&trigger('boardTram'))return {};
    if(!fast&&l>1.8&&!b.flee&&r.tram.via!=='booth'){
      // Дать стае уйти на восток, переждать сигнал в зарослях у остановки.
      if(!b.called&&r.bag.jar&&l<27.8&&act(r,{type:'throw',x:48.2,y:86.6}))b.called=true;
      const hedge=point(38.65,83.8);
      if(r.street.eyes&&op.first?.state==='hunt'&&dist(h,op.first)<1.86)b.flee=true;
      else {
        waiting=true;
        if(h.gait!=='sneak')act(r,{type:'gait',mode:'sneak'});
        if(dist(h,hedge)<.29)return wait();
        target={...hedge,id:'safe-hedge'};
      }
    }
    if(!waiting&&l>1.8){
      if(b.flee&&r.bag.jar&&l<19&&r.street.tail>4&&!b.diverted&&
         act(r,{type:'throw',x:h.x<42?25:55,y:83}))b.diverted=true;
      if(!b.loop)b.loop=0;
      const path=[[33,84],[29,78.8],[48.5,78.4],[52,84],[42,85]];
      if(dist(h,point(...path[b.loop]))<1.6)b.loop=(b.loop+1)%path.length;
      target={...point(...path[b.loop]),id:'safe'+b.loop};
    }
  }
  const danger=op.first?.state==='hunt'&&dist(h,op.first)<1.46;
  const cornered=danger&&!r.tram&&(dist(h,target)<3||op.first.wind&&op.first.wind-r.t<=.13);
  if(op.ok&&(ghost?cornered:dist(h,op.first)<1.63||(!fast&&dist(h,op.first)<2.15))&&trigger('finish'))return {};
  const range=op.first?dist(h,op.first):Infinity;
  if(op.first&&range<1.69&&(op.why==='crowd'||op.first.wind>r.t&&op.first.wind-r.t<=.20)&&trigger('push'))return {};
  if(r.hero.swing)return wait();
  if(!fast&&range<=C.weapon(r).reach&&(!ghost&&!r.tram&&h.energy>17||cornered&&range<1.4)&&trigger('strike',op.first.id))return {};
  const house=room(h);
  // За оконной стеной останавливаемся, чтобы дать погоне дойти до последнего шума.
  // Считаются только видимые противники. У самого проёма задерживаться опасно.
  if(ghost&&house&&!r.doors[house.id].open&&dist(h,house.win)>2.5&&!op.n&&
      (r.street.tail||r.street.heat>=CFG.attention.quiet||h.energy<53)&&
      !r.zombies.some(z=>z.down<0&&dist(h,z)<6&&C.perceives(r,z))){
    if(b.restRoom!==house.id){b.restRoom=house.id;b.restEnd=r.t+3.4;}
    if(r.t<b.restEnd){
      if(h.gait!=='sneak')act(r,{type:'gait',mode:'sneak'});
      return wait();
    }
  }
  if(!house)b.restRoom=null;
  if(!fast&&house&&house===room(target)&&r.doors[house.id].open&&dist(h,house.door)<1.72&&C.local(house,h).y>house.y+.65&&trigger('door',house.id))return {};
  if(!fast&&!ghost&&!r.tram&&h.energy<14&&op.n&&op.first.state==='hunt'){
    // Держать отход, даже если на следующий удар пока нет сил.
    const dx=h.x-op.first.x,dy=h.y-op.first.y;
    if(C.free(r,h.x+dx*.6,h.y+dy*.6))return send({x:h.x+dx,y:h.y+dy});
  }
  if(!r.tram&&!op.n&&h.energy<(b.breathe?74:fast?20:37)&&
    !r.zombies.some(z=>z.down<0&&z.state==='hunt'&&dist(h,z)<6&&see(r,h,z))){
    b.breathe=ghost||fast;return wait();
  }
  b.breathe=false;
  if(b.update<=r.t||b.id!==target.id||!b.path?.length){
    const q=guide(r,target,target.id==='safe-bridge'?'door':r.approach,ghost&&!r.tram);b.update=r.t+.53;b.id=target.id;b.path=q.line;
    b.via=q.via;b.goal=q.button;b.window=q.window;
  }
  if(b.via&&dist(h,b.goal)<1.01){
    if(ghost&&b.window&&h.gait!=='sneak')act(r,{type:'gait',mode:'sneak'});
    if(ghost&&b.window&&h.restAt>r.t&&range>1.82){
      return wait();
    }
    if(trigger(b.window?'vault':'door',b.via))return {};
  }else if(!b.via&&dist(h,target)<1.74&&see(r,h,target)){
    if(target.id==='home'){
      if(Object.values(r.survivors).some(v=>v.state==='follow'&&dist(v,CFG.gate)>6))return wait();
      if(trigger('home'))return {};
    }
    else if(target.id==='marta'||target.id==='teacher'){
      if(r.survivors[target.id].state==='follow')return wait();
      if(trigger('talk',target.id))return {};
    }
    else if(target.id==='switch'&&trigger('power'))return {};
    else if(target.id==='tram'&&!r.tram&&trigger('tram'))return {};
    else if(!target.id?.startsWith('safe')&&trigger('search',target.id))return {};
  }
  if(!op.n&&Object.values(r.survivors).some(v=>v.state==='follow'&&dist(h,v)>5.6))return wait();
  const trouble=op.n>2||r.tram||r.zombies.some(z=>z.down<0&&z.state==='hunt'&&dist(h,z)<6);
  let mode=((trouble||fast)&&h.energy>(fast?17:39))?'run':(!fast&&op.n&&op.n<3?'sneak':'walk');
  if(ghost){
    const seen=r.zombies.some(z=>z.down<0&&z.state==='hunt'&&dist(h,z)<6&&see(r,h,z));
    mode=(r.tram||seen)&&h.energy>(r.tram?25:38)?'run':(r.tram||seen)&&r.flags.doctor?'walk':'sneak';
  }
  if(waiting)mode='sneak';
  if(h.gait!==mode)act(r,{type:'gait',mode});
  while(b.path?.length>1&&dist(b.path[0],h)<.27)b.path.shift();
  return send(b.path?.[0]||target);
}
function play(r,policy='careful',max=360,observe){
  const b=bot(policy);const until=r.real+max;
  let frames=0;
  while(r.real<until&&!['won','dead'].includes(r.phase)&&!(r.drill==='ambulance'&&r.phase==='home')&&frames++<Math.ceil(max*60)+120){
    const before=r.event;
    const input=botInput(r,b);tick(r,input);
    if(observe&&r.event!==before)observe(r,b,r.events.filter(e=>e.num>before));
  }
  return r;
}
Object.assign(C,{guide,ambulance,bot,botInput,play});
})();
/* КОНЕЦ ЯДРА */
