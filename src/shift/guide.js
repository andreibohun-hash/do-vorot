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
  const h=r.hero,fast=b.policy==='rush',idle=b.policy==='idle',both=b.policy==='family',ghost=b.policy==='ghost'||both;
  if(idle)return {};
  if(b.policy==='random')return wander(r,b);
  if(r.phase==='fight'){
    const c=C.cue(r);
    if(c&&r.real-r.fight.at>.41&&b.policy!=='miss'&&r.fight.holdAt==null)act(r,{type:c.gesture,x:c.x,y:c.y,toX:c.toX,toY:c.toY});
    return {};
  }
  if(r.phase==='loot'){
    act(r,{type:'take'});act(r,{type:'close'});b.update=0;return {};
  }
  if(r.phase==='home'){
    if(both&&!r.up.gloves)act(r,{type:'build',id:'gloves'});
    if(ghost&&r.flags.radio){
      act(r,{type:'trick',id:'vault'});
      act(r,{type:'approach',mode:'window'});
    }
    if(h.hp<98)act(r,{type:'heal'});
    act(r,{type:'leave'});b.update=0;return {};
  }
  if(r.phase!=='play')return {};
  if(r.t<b.turn)return b.input||{};
  b.turn=r.t+.066;
  const wait=()=>b.input={};const send=target=>b.input=steer(h,target);
  if(h.hp<=76||h.bleed){act(r,{type:'use',id:'band'});if(h.hp<40)act(r,{type:'use',id:'pills'});}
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
  const trigger=(type,id)=>{
    if(!act(r,{type,id,fast}))return false;
    b.update=0;wait();return true;
  };
  if(ghost&&!r.flags.radio){
    // Увести первого ходока от перехода и пропустить его мимо. Можно пройти без зачистки.
    if(!b.decoy&&act(r,{type:'throw',x:54.76,y:14.15})){
      b.decoy=r.t+1.91;return wait();
    }
    if(r.t<b.decoy)return wait();
  }
  if(ghost&&target.id==='ambulance'){
    // Увести ходоков от двух перекрёстков. Обе площадки доступны с дороги.
    if(!b.bait&&h.y>15.9&&act(r,{type:'throw',x:23.1,y:18.43}))b.bait=true;
    if(!b.extra&&h.y>26&&act(r,{type:'throw',x:37.27,y:32.93}))b.extra=true;
  }
  if(r.tram){
    const l=r.tram.at-r.t;
    if(l<=0&&dist(h,CFG.stop)<1.86&&trigger('boardTram'))return {};
    if(l>1.8){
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
  if(!fast&&house&&house===room(target)&&r.doors[house.id].open&&dist(h,house.door)<1.72&&C.local(house,h).y>house.y+.65&&trigger('door',house.id))return {};
  if(!fast&&!r.tram&&h.energy<37&&!op.n&&!r.zombies.some(z=>z.down<0&&z.state==='hunt'&&dist(h,z)<6&&see(r,h,z)))return wait();
  if(b.update<=r.t||b.id!==target.id||!b.path?.length){
    const q=guide(r,target,r.approach,ghost&&!r.tram);b.update=r.t+.53;b.id=target.id;b.path=q.line;
    b.via=q.via;b.goal=q.button;b.window=q.window;
  }
  if(b.via&&dist(h,b.goal)<1.01){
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
    mode=!r.flags.doctor&&!seen?'sneak':(r.tram||seen)&&h.energy>25?'run':r.zombies.some(z=>z.down<0&&dist(h,z)<8&&see(r,h,z))?'sneak':'walk';
  }
  if(h.gait!==mode)act(r,{type:'gait',mode});
  while(b.path?.length>1&&dist(b.path[0],h)<.27)b.path.shift();
  return send(b.path?.[0]||target);
}
function play(r,policy='careful',max=360,observe){
  const b=bot(policy);const until=r.real+max;
  let frames=0;
  while(r.real<until&&!['won','dead'].includes(r.phase)&&frames++<Math.ceil(max*60)+120){
    const before=r.event;
    const input=botInput(r,b);tick(r,input);
    if(observe&&r.event!==before)observe(r,b,r.events.filter(e=>e.num>before));
  }
  return r;
}
Object.assign(C,{guide,bot,botInput,play});
})();
/* КОНЕЦ ЯДРА */
