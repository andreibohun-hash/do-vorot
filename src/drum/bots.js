/* ЯДРО */
// Боты «Двора-барабана». Ноги, осторожность и выбор карточки у носящих общие;
// политика — одно правило: в какое гнездо нести вещь. Сборщики билдов несут по своей схеме кольца.
const DrumBots=(()=>{
'use strict';
const D=Drum,{CFG,RAD,items,nests,sites,streets,family,polar,inYard,dist,clamp}=D,Y=CFG.yard;
const policies=['idle','near','beam','crowd','inferno','ricochet'];
const names={idle:'стоит во дворе',near:'в ближайшее',beam:'под луч',crowd:'к толпе',inferno:'«Пекло»',ricochet:'«Рикошет»'};
const HOME={x:0,y:1.3},ZERO={x:0,y:0};
const isAmp=id=>items[id].kind==='amp';
const fits=(r,item,i)=>{const c=r.nests[i];return !c||c.id===item.id&&c.lv+item.lv<=3;};
function count(r){
  let shooters=0,amps=0;
  for(const n of r.nests)if(n){if(isAmp(n.id))amps++;else shooters++;}
  return {shooters,amps};
}
// Общее правило простых ботов: пустое гнездо или слияние; усилителей в кольце не больше, чем стрелков.
function open(r,item){
  const c=count(r),out=[];
  for(let i=0;i<6;i++){
    if(!fits(r,item,i))continue;
    if(!r.nests[i]&&isAmp(item.id)&&c.amps>=c.shooters)continue;
    out.push(i);
  }
  return out;
}
function best(list,score){
  let out=-1,top=-Infinity;
  for(const i of list){const v=score(i);if(v>top){top=v;out=i;}}
  return out;
}
// Давление на улицы: кто уже идёт и кто ещё выйдет в этой волне.
function load(r){
  const P=D.pressure(r).map(p=>p.weight);
  for(const s of r.spawns)P[s.street]+=family[s.kind].weight*.25;
  return P;
}
const rules={
  // в ближайшее гнездо от места, где вещь оказалась в руках
  near:(r,item,from,list)=>best(list,i=>-dist(from,nests[i].pad)),
  // под луч: в гнездо, которое выстрелит раньше всех после того, как Фил дойдёт
  beam:(r,item,from,list)=>best(list,i=>{
    const d=dist(from,nests[i].pad),eta=d/CFG.hero.carry+.7;
    let w=D.wait(r,i);while(w<eta)w+=6*CFG.beat;
    return -w-d*.001;
  }),
  // на улицу с толпой
  crowd:(r,item,from,list)=>{const P=load(r);return best(list,i=>P[nests[i].street]*100-dist(from,nests[i].pad));}
};
// Схемы билдов: куда какой заряд, в порядке предпочтения.
// «Пекло»: Банки (1) → Канистра (2) → Сигнальник (3); вторая связка 4 → 5.
// «Рикошет»: Гвозди в 0, 2, 4 и Пружина перед каждыми: 5, 1, 3.
const builds={
  inferno:{table:{flare:[3,5],fuel:[2,4],cans:[1],nails:[0],disc:[5,0],spring:[4],coil:[4]},
    order:['flare','fuel','cans','disc','nails','coil','spring']},
  ricochet:{table:{nails:[0,2,4],spring:[5,1,3],coil:[1,3,5],disc:[2,4],flare:[2,4],fuel:[],cans:[]},
    order:['spring','nails','coil','disc','flare','fuel','cans']}
};
// Чужое в гнезде вытесняет тот заряд, для которого это гнездо важнее по схеме: билд держит ядро, остальное добирает чем придётся.
const rank=(B,id,i)=>{const k=(B.table[id]||[]).indexOf(i);return k<0?9:k;};
function build(bot,r,item){
  const B=builds[bot.policy],T=B.table[item.id]||[];
  if(!isAmp(item.id)){
    // Сначала закрыть улицу, по которой идут, а стрелка на ней нет.
    const P=load(r);let street=-1;
    for(const st of streets)if(P[st.i]>0&&!st.nests.some(i=>D.kind(r.nests[i])==='shooter')&&(street<0||P[st.i]>P[street]))street=st.i;
    if(street>=0){
      const free=streets[street].nests.filter(i=>!r.nests[i]);
      if(free.length)return free.find(i=>T.includes(i))??free[bot.policy==='inferno'?free.length-1:0];
    }
  }
  if(bot.policy==='ricochet'&&item.id==='nails'){
    // «Рикошет» пробивает громилу только слиянием: гвозди идут на его улицу.
    const boss=r.zombies.find(z=>z.down<0&&z.kind==='loader')||r.spawns.find(s=>s.kind==='loader');
    if(boss){const k=T[boss.street],c=r.nests[k];if(!c||c.id==='nails'&&c.lv+item.lv<=3)return k;}
  }
  for(const i of T)if(!r.nests[i])return i;                                   // пустое место по схеме
  const merge=T.filter(i=>r.nests[i].id===item.id&&r.nests[i].lv+item.lv<=3).sort((a,b)=>r.nests[a].lv-r.nests[b].lv);
  if(merge.length)return merge[0];                                            // слияние, начиная с младшего
  for(const i of T)if(r.nests[i].id!==item.id&&rank(B,item.id,i)<rank(B,r.nests[i].id,i))return i;   // вытесняет чужое
  return -1;
}
// Куда бот понесёт вещь, оказавшуюся в точке from. −1 — некуда.
function want(bot,r,item,from){
  if(builds[bot.policy])return build(bot,r,item);
  const list=open(r,item);
  return list.length?rules[bot.policy](r,item,from,list):-1;
}
// Насколько вещь нужна сборщику: для карточек и очереди обыска.
function worth(bot,r,item){
  const B=builds[bot.policy];
  if(!B)return 0;
  const i=build(bot,r,item);
  if(i<0)return -5;
  return 10-B.order.indexOf(item.id)+(!r.nests[i]&&B.table[item.id][0]===i?12:0)+(!r.nests[i]?4:0);
}
function card(bot,r){
  const O=r.offer;let out=0,top=-Infinity;
  O.forEach((o,i)=>{
    let v;
    if(builds[bot.policy])v=worth(bot,r,o);
    else{
      const c=count(r),fit=open(r,o).length>0,merge=r.nests.some(n=>n&&n.id===o.id&&n.lv<3),amp=isAmp(o.id);
      v=!fit?0:!amp&&c.shooters<3?4:merge?3:amp&&c.amps<c.shooters?2:1;
    }
    if(v>top){top=v;out=i;}
  });
  return out;
}
// Сколько ходоков ближе rad к точке. Бегун опасен издалека, крикун не нападает.
function danger(r,p,rad){
  let n=0;
  for(const z of r.zombies){
    if(z.down>=0||z.kind==='screamer'||z.stun>r.t)continue;
    if(Math.hypot(z.x-p.x,z.y-p.y)<rad+(z.kind==='runner'?1:0))n++;
  }
  return n;
}
// Самый свободный участок ограды рядом с углом deg.
function crossing(r,deg){
  let out=null,top=Infinity;
  for(let a=18;a<=162;a+=8){
    const n=danger(r,polar(Y.R+.6,a),1.9),cost=n*70+Math.abs(a-deg);
    if(cost<top){top=cost;out={deg:a,n};}
  }
  return out;
}
function cuts(a,b){
  const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy,u=l?clamp(-(a.x*dx+a.y*dy)/l):0;
  return Math.hypot(a.x+dx*u,a.y+dy*u)<Y.R+.55;
}
// Сколько ходоков стоит на прямой дороге от a до b (в полосе шириной 1,5 м по обе стороны).
function route(r,a,b){
  const dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy);
  if(l<.5)return 0;
  let n=0;
  for(const z of r.zombies){
    if(z.down>=0||z.kind==='screamer'||z.stun>r.t)continue;
    const u=((z.x-a.x)*dx+(z.y-a.y)*dy)/l;
    if(u<1.2||u>l)continue;
    if(Math.abs((z.x-a.x)*dy-(z.y-a.y)*dx)/l<1.5+(z.kind==='runner'?.6:0))n++;
  }
  return n;
}
// Кольцо полно: простой бот сливает два одинаковых заряда, чтобы освободить гнездо. Куда нести — по своему правилу.
function pair(bot,r){
  const h=r.hero,dest=[],from={};
  for(let a=0;a<6;a++)for(let b=0;b<6;b++){
    const A=r.nests[a],B=r.nests[b];
    if(a===b||!A||!B||A.id!==B.id||A.lv+B.lv>3)continue;
    // последнего стрелка с улицы не снимает
    if(!isAmp(A.id)&&streets[nests[a].street].nests.filter(i=>D.kind(r.nests[i])==='shooter').length<2)continue;
    if(from[b]===undefined||A.lv<r.nests[from[b]].lv){from[b]=a;if(!dest.includes(b))dest.push(b);}
  }
  if(!dest.length)return null;
  const to=rules[bot.policy](r,r.nests[dest[0]],h,dest);
  return {from:from[to],to};
}
function create(policy){return {policy,next:0,goal:null,nest:-1,merge:null,force:false};}
function plan(bot,r){
  const h=r.hero,simple=!builds[bot.policy];
  if(h.carry&&bot.merge&&fits(r,h.carry,bot.merge.to)&&r.nests[bot.merge.to]){
    bot.goal={kind:'pad',id:bot.merge.to,to:nests[bot.merge.to].pad,stop:.3};
    return;
  }
  if(h.carry){
    bot.merge=null;
    let i=bot.nest;
    const ok=i>=0&&(bot.force||(builds[bot.policy]?build(bot,r,h.carry)===i:fits(r,h.carry,i)));
    if(!ok){
      i=want(bot,r,h.carry,h);bot.force=false;
      if(i<0){
        // Вещь в руках, а положить некуда: меняет её на другую. Простой бот — по своему правилу, сборщик — на то, что вернёт на место.
        const list=[0,1,2,3,4,5].filter(k=>!r.nests[k]||r.nests[k].id!==h.carry.id);
        if(list.length){i=simple?rules[bot.policy](r,h.carry,h,list):best(list,k=>(r.nests[k]?0:100)-dist(h,nests[k].pad));bot.force=true;}
      }
      bot.nest=i;
    }
    bot.goal=i>=0?{kind:'pad',id:i,to:nests[i].pad,stop:.3}:{kind:'home',to:HOME,stop:.3};
    return;
  }
  bot.nest=-1;bot.force=false;
  let goal=null,top=Infinity;
  const consider=(kind,id,pos,item)=>{
    const i=want(bot,r,item,pos);
    if(i<0||danger(r,pos,2.6)||route(r,h,pos)>1)return;
    const cost=dist(h,pos)+dist(pos,nests[i].pad)-worth(bot,r,item)*.35;
    if(cost<top){top=cost;goal={kind,id,to:{x:pos.x,y:pos.y},stop:kind==='site'?.45:.3};}
  };
  sites.forEach((s,i)=>{if(r.sites[i])consider('site',i,s.use,r.sites[i]);});
  for(const g of r.ground){
    if(simple&&g.src==='swap')continue;      // простые боты не подбирают то, что выпало при обмене
    consider('ground',g.id,g,g.item);
  }
  if(goal)bot.merge=null;
  else if(simple&&r.nests.every(Boolean)){
    if(!bot.merge||!r.nests[bot.merge.from])bot.merge=pair(bot,r);
    if(bot.merge)goal={kind:'unload',id:bot.merge.from,to:nests[bot.merge.from].pad,stop:.3};
  }
  bot.goal=goal||{kind:'home',to:HOME,stop:.3};
}
function away(r){
  const h=r.hero;let x=0,y=0;
  for(const z of r.zombies){
    if(z.down>=0||z.kind==='screamer'||z.stun>r.t)continue;
    const R=z.kind==='runner'?3.4:2.5,q=Math.hypot(h.x-z.x,h.y-z.y);
    if(q>=R||q<.01)continue;
    const k=(R-q)/R*2.4/q;x+=(h.x-z.x)*k;y+=(h.y-z.y)*k;
  }
  return {x,y};
}
function input(bot,r){
  if(r.phase!=='wave'||bot.policy==='idle')return ZERO;
  const h=r.hero;
  if(r.t<h.stun)return ZERO;
  if(r.t>=bot.next||!bot.goal){bot.next=r.t+.2;plan(bot,r);}
  const g=bot.goal,ha=Math.atan2(h.y,h.x)/RAD;
  let to=g.to,stop=g.stop;
  const inside=inYard(to);
  if(h.inside&&!inside){
    const c=crossing(r,Math.atan2(to.y,to.x)/RAD);
    if(c.n){to=HOME;stop=.3;}                       // у всех выходов ходоки: ждём во дворе
    else{to=polar(Y.R+1,c.deg);stop=0;}
  }else if(!h.inside&&inside){
    const c=crossing(r,clamp(ha,18,162));
    if(Math.abs(c.deg-ha)>18){to=polar(Y.R+2.1,ha+Math.sign(c.deg-ha)*22);stop=0;}
    else{to=polar(Y.R-.8,c.deg);stop=0;}
  }else if(!h.inside&&cuts(h,to)){
    const ta=Math.atan2(to.y,to.x)/RAD;
    to=polar(Y.R+2.1,ha+Math.sign(ta-ha)*22);stop=0;
  }
  let dx=to.x-h.x,dy=to.y-h.y;const d=Math.hypot(dx,dy);
  if(h.inside){
    if(d<stop||d<.02)return ZERO;
    return {x:dx/d,y:dy/d};
  }
  const p=away(r);
  if(d<stop){
    // Стоим у места, пока рядом никого. Подошли — отходим, обыск сорван.
    if(!danger(r,h,1.5))return ZERO;
    const l=Math.hypot(p.x,p.y);
    return l>.01?{x:p.x/l,y:p.y/l}:ZERO;
  }
  dx=dx/d+p.x;dy=dy/d+p.y;
  const l=Math.hypot(dx,dy);
  return l>.01?{x:dx/l,y:dy/l}:ZERO;
}
// Куда стоящий во дворе кладёт находку в паузе: стрелка — на самую людную улицу без стрелка, усилитель — перед стрелком.
function shelf(r,item){
  const next=D.preview(r).map(p=>p.total);
  if(!isAmp(item.id)){
    const has=streets.map(s=>s.nests.some(i=>r.nests[i]&&!isAmp(r.nests[i].id)));
    const empty=[0,1,2,3,4,5].filter(i=>!r.nests[i]);
    if(empty.length)return best(empty,i=>next[nests[i].street]+(has[nests[i].street]?0:1000)-i*.01);
  }else{
    const empty=[0,1,2,3,4,5].filter(i=>!r.nests[i]&&D.kind(r.nests[(i+1)%6])==='shooter');
    if(empty.length)return best(empty,i=>next[nests[(i+1)%6].street]);
  }
  const merge=[0,1,2,3,4,5].filter(i=>r.nests[i]&&r.nests[i].id===item.id&&r.nests[i].lv+item.lv<=3);
  if(merge.length)return merge[0];
  const empty=[0,1,2,3,4,5].filter(i=>!r.nests[i]);
  return empty.length?empty[0]:-1;
}
// Поменять местами два гнезда в паузе: через свободные руки или ящик, иначе одинаковые слились бы.
function swap(r,a,b,act=D.act){
  const tmp=!r.hero.carry?'hand':!r.crate?'crate':null;
  if(!tmp||a===b)return;
  act(r,{type:'move',from:a,to:tmp});act(r,{type:'move',from:b,to:a});act(r,{type:'move',from:tmp,to:b});
}
// «Рикошет» в паузе смотрит, откуда пойдёт громила, и ставит туда самые сильные гвозди и пружину перед ними.
function arrange(r,act){
  const P=D.preview(r),threat=s=>P[s].loader*100+P[s].total;
  for(const [slots,id] of [[[0,2,4],'nails'],[[5,1,3],'spring']]){
    const S=[0,1,2].filter(s=>r.nests[slots[s]]&&r.nests[slots[s]].id===id).sort((a,b)=>threat(b)-threat(a));
    for(let k=0;k<S.length;k++){
      let top=k;
      for(let j=k+1;j<S.length;j++)if(r.nests[slots[S[j]]].lv>r.nests[slots[S[top]]].lv)top=j;
      if(top!==k&&r.nests[slots[S[top]]].lv>r.nests[slots[S[k]]].lv)swap(r,slots[S[k]],slots[S[top]],act);
    }
  }
}
// Пауза у всех одинаковая: карточка по общему правилу и находка сразу в кольцо. Сборщики кладут по своей схеме.
// act — чем выполнять действия: приёмка касаниями подставляет запись, чтобы повторить их пальцем.
function pause(bot,r,act=D.act){
  if(r.offer&&!r.picked)act(r,{type:'pick',i:card(bot,r)});
  if(r.crate){
    const i=builds[bot.policy]?build(bot,r,r.crate):shelf(r,r.crate);
    if(i>=0)act(r,{type:'move',from:'crate',to:i});
    if(r.crate&&builds[bot.policy]){
      // Вытесненный заряд ищет себе место по схеме; не нашёл — уедет в руках.
      const k=build(bot,r,r.crate);
      if(k>=0&&(!r.nests[k]||r.nests[k].id===r.crate.id))act(r,{type:'move',from:'crate',to:k});
    }
  }
  if(bot.policy==='ricochet')arrange(r,act);
  bot.goal=null;bot.nest=-1;bot.next=0;bot.force=false;bot.merge=null;
  act(r,{type:'start'});
}
// Что бот сделал бы в этой паузе, по шагам и не трогая саму ночь.
function steps(policy,r){
  const copy=D.load(D.save(r)),list=[];
  pause(create(policy),copy,(run,a)=>{list.push(a);return D.act(run,a);});
  return list;
}
// Целая ночь одной политики. Возвращает итог для таблицы.
function play(seed,policy,opt={}){
  const r=D.create(seed,{tutorial:!!opt.tutorial}),bot=create(policy),log=[];
  let guard=0;
  while(r.phase!=='won'&&r.phase!=='lost'&&guard++<60*60*40){
    if(r.phase==='pause'){
      if(r.wave>0)log.push({wave:r.wave,t:r.t,fence:r.fence.map(v=>Math.round(v)),nests:r.nests.map(n=>n?n.id+n.lv:'-').join(' ')});
      pause(bot,r);
    }else D.tick(r,input(bot,r));
    if(opt.each)opt.each(r,bot);
  }
  const S=r.stats;
  return {seed,policy,won:r.phase==='won',phase:r.phase,wave:r.wave+1,lostTo:r.lostTo,time:r.t,
    fence:r.fence.map(v=>Math.round(v)),low:Math.round(Math.min(...r.fence)),
    nests:r.nests.map(n=>n?n.id+n.lv:'-').join(' '),stats:S,log,
    // чем выше, тем лучше: победа, затем пройденные волны, затем время в последней волне и запас ограды
    score:(r.phase==='won'?1e4:0)+S.waves*1000+Math.min(999,Math.round(r.wt*4))+(r.phase==='won'?Math.min(...r.fence):0)};
}
return {policies,names,builds,create,input,pause,steps,play,want,card,open,danger,load};
})();
/* КОНЕЦ ЯДРА */
