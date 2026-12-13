/* ЯДРО */
// Драка в том же времени, что погоня. Контакт сверяет текущее положение обеих сторон.
// Прочность у конкретной находки, экипировка не меняет размер рюкзака.
(()=>{
'use strict';
const C=Shift,{CFG,angle,dist,clamp,wrap,clear,slide,emit,noise,wake}=C,K=CFG.melee;
// Числа задают метры на карте, дугу игрового сектора, очки, длительность в секундах.
const weapons={
  bare:{name:'Кулаки',hint:'Без износа. В убежище дадут запасную биту.',life:0,
    reach:1.41,sector:1.05,damage:1,count:1,cost:4,wind:.165,period:.46,stun:.21,push:.13,sound:4},
  bat:{name:'Бита',hint:'Достаёт двоих за взмах.',life:46,
    reach:2.06,sector:1.02,damage:2,count:2,cost:7,wind:.24,period:.67,stun:.42,push:.38,sound:8.1},
  pan:{name:'Сковорода',hint:'Быстро оглушает. Удобно в тесноте.',life:32,
    reach:1.6,sector:1.18,damage:1.5,count:1,cost:4,wind:.153,period:.46,stun:.83,push:.16,sound:6.7},
  axe:{name:'Топор',hint:'Валит ходока одним ударом. Долгий замах.',life:23,
    reach:1.96,sector:.77,damage:4,count:1,cost:13,wind:.365,period:.96,stun:.62,push:.38,sound:10.4},
  flare:{name:'Сигнальник',hint:'Вспышка оглушает группу. Заряды редкие, шум слышно за квартал.',life:24,ranged:true,
    reach:10.8,sector:.155,damage:4,count:1,cost:3,wind:.19,period:1.18,stun:.78,push:.41,sound:24}
};
for(const id in weapons)weapons[id].id=id;
const sources=[['battery','pan'],['kitchen','pan'],['garage','axe'],['spares','axe'],['parcel','flare',5],['depot','flare',3],['locker2','',3],['loading','',2]];
function newArm(r,id){
  const w=weapons[id];
  if(!w?.life)return null;
  return {uid:++r.nextArm,id,left:w.life};
}
function initArms(r){
  r.nextArm=0;r.rack=[];r.arms=[newArm(r,'bat'),null];r.ammo=0;
  Object.assign(r.stats,{parries:0,swings:0,struck:0,regular:0,multis:0,finishers:0,shots:0,shattered:0,ground:0,knockdowns:0});
  for(const [place,id,n] of sources){
    const l=r.loot.find(a=>a.id===place);if(!l)continue;
    if(id)l.weapons=[newArm(r,id)];
    if(n)l.goods.ammo=n;
  }
}
function validArms(r){
  if(!Array.isArray(r.arms)||r.arms.length!==K.carry||!Array.isArray(r.rack)||!Number.isSafeInteger(r.nextArm))return false;
  if(!Number.isSafeInteger(r.ammo)||r.ammo<0||r.ammo>K.maxAmmo||!r.arms[0]&&r.arms[1])return false;
  const ids=new Set();
  for(const a of [...r.arms.filter(Boolean),...r.rack,...r.loot.flatMap(l=>l.weapons||[])]){
    if(!a||!Number.isSafeInteger(a.uid)||a.uid<1||a.uid>r.nextArm||ids.has(a.uid)||
       !weapons[a.id]?.life||!Number.isInteger(a.left)||a.left<1||a.left>weapons[a.id].life)return false;
    ids.add(a.uid);
  }
  const s=r.hero.swing;
  return !s||!!(weapons[s.id]&&[s.a,s.at,s.contact,s.end].every(Number.isFinite)&&s.at<s.contact&&s.contact<s.end);
}
const contents=l=>C.count(l.goods)+(l.weapons?.length||0);
const weapon=r=>weapons[r.arms[0]?.id||'bare'];
const strikeCost=(r,w=weapon(r))=>w.cost*(r.up.gloves?.7:1);
function resupply(r){
  if(r.arms[0]||r.rack.length)return false;
  r.arms[0]=newArm(r,'bat');emit(r,'backup',{id:'bat'});return true;
}
function takeArm(r,uid,spare=false){
  const l=r.phase==='loot'&&r.loot.find(q=>q.id===r.browse);
  const from=r.phase==='home'?r.rack:l?.weapons;
  if(!from||r.hero.swing)return false;
  const at=from.findIndex(a=>a.uid===Number(uid));if(at<0)return false;
  const found=from.splice(at,1)[0],old=r.arms[0];
  if(spare&&old&&!r.arms[1])r.arms[1]=found;
  else{
    if(!r.arms[1])r.arms[1]=old;
    else if(old)from.push(old);
    r.arms[0]=found;
  }
  emit(r,'equip',{id:found.id,uid:found.uid,spare:r.arms[1]===found});
  return true;
}
function armCommand(r,c){
  if(c.type==='strike')return strike(r,c.id);
  if(!['switchArm','takeArm','shelve','mend'].includes(c.type))return;
  if(!['play','home','loot'].includes(r.phase)||r.task||r.hero.swing)return false;
  const uid=+c.id;
  if(c.type==='takeArm')return takeArm(r,uid);
  if(c.type==='switchArm'){
    if(!r.arms[1])return false;
    r.arms.reverse();emit(r,'equip',{id:r.arms[0].id,uid:r.arms[0].uid});return true;
  }
  if(r.phase!=='home')return false;
  if(c.type==='shelve'){
    const i=r.arms.findIndex(a=>a?.uid===uid);
    if(i<0)return false;
    const a=r.arms.splice(i,1)[0];r.arms.push(null);r.rack.push(a);
    emit(r,'rack',{id:a.id});return true;
  }
  const a=[...r.arms,...r.rack].find(v=>v?.uid===uid);
  if(!a||a.left>=weapons[a.id].life||!C.spend(r,{parts:K.parts}))return false;
  const max=weapons[a.id].life;
  a.left=Math.min(a.left+Math.ceil(max*K.repair),max);
  emit(r,'mended',{id:a.id,left:a.left});return true;
}
// Разрешено удерживать кнопку во время отхода. Цель фиксируется при нажатии, следования сквозь стены нет.
function targets(r,w=weapon(r),d=w.reach){
  const h=r.hero;
  const list=C.nearby(r,d).filter(z=>!C.prone(r,z));
  if(list.length<2)return list;
  const score=z=>dist(h,z)+(z.wind>r.t?-.41:0)+(z.stun>r.t?.35:0)+Math.abs(wrap(angle(h,z)-h.a))*.075;
  return list.sort((a,b)=>score(a)-score(b)||a.id-b.id);
}
function floorTarget(r){
  const g=CFG.groundHit,all=C.nearby(r,CFG.grab);
  if(all.some(z=>!C.prone(r,z)))return null;
  return all.find(z=>dist(z,r.hero)<=g.reach&&r.t+g.wind>=z.floorAt+g.land&&
    r.t+g.wind<z.floorUntil-g.rise*.61)||null;
}
function strike(r,target){
  const h=r.hero,w=weapon(r);
  if(r.phase!=='play'||r.task)return false;
  if(h.swing){
    if(h.swing.end-r.t>K.queue||h.nextSwing)return false;
    h.nextSwing={target:target||0};return true;
  }
  const floor=floorTarget(r),ground=!!floor&&(!target||target===floor.id);
  const move=ground?CFG.groundHit:w, cost=ground?move.cost:strikeCost(r,w);
  if(h.energy<cost||!ground&&w.ranged&&!r.ammo)return false;
  const v=targets(r,w,w.reach+K.loose),z=ground?floor:v.find(z=>z.id===target)||v[0];
  if(!z&&C.nearby(r,CFG.grab).some(b=>C.prone(r,b)))return false;
  if(w.ranged&&!z)return false;
  const a=z?angle(h,z):h.a;
  const side=h.comboAt>=r.t?-h.lastSide:1;
  h.lastSide=side;h.comboAt=r.t+w.period+.39;
  h.energy-=cost;
  const swing=h.swing={ground,id:w.id,uid:r.arms[0]?.uid||0,n:++r.stats.swings,hit:false,side,a,target:z?.id||0,
    startA:h.a,at:r.t,contact:r.t+move.wind,end:r.t+move.period,x:h.x,y:h.y};
  emit(r,'swing',{id:w.id,ground,a,side,n:swing.n});return true;
}
function wear(r,s){
  const a=r.arms[0];if(!a||a.uid!==s.uid)return;
  if(--a.left>0)return;
  r.arms=[r.arms[1],null];r.hero.nextSwing=null;r.stats.shattered++;
  emit(r,'breakArm',{id:a.id,next:weapon(r).name});
}
// Проверяем опору и место для всего силуэта на стороне падения.
// Положение хранится в состоянии, поэтому переход из крупного плана и загрузка совпадают.
function planFall(r,z){
  const q=z.rest;
  const front=q.rear??q.clip==='turn';
  const base=(z.id+(q.side<0?2:0))%4;
  const spread=q.side*(q.clip==='sweep'?.84:q.clip==='toss'?.54:.17);
  let best=-1;
  for(const off of [0,.48,-.48,.93,-.93,1.49,-1.49,2.1,-2.1,Math.PI]){
    const a=z.fall+spread+off,dx=Math.cos(a),dy=Math.sin(a);
    const at=v=>({x:z.x+dx*v,y:z.y+dy*v});
    const length=q.big?1.09:.99;
    let room=0;
    for(const d of [length+.78,length+.59,length+.42,length+.19,length,.71,.43]){
      if(clear(r,z,at(d),.22)){room=d;break;}
    }
    const drift=clamp(room-length,0,(q.big?.33:q.normal?.51:.63));
    const p=at(drift),score=Math.min(room,length+.6)*2-Math.abs(off)*.193;
    if(score>best){
      best=score;Object.assign(q,{x:p.x,y:p.y,dir:a,front,style:base,drift,blocked:room<length+.22});
    }
    if(!off&&room>length+.41)break;
  }
}
function impact(r,z,s,w,index){
  const h=r.hero,a=angle(h,z);
  const x=z.x,y=z.y,side=s.side*(index?-1:1);
  wake(r,z,h);z.hit=r.t;z.wind=0;z.shouting=0;
  z.hp=Math.max(0,z.hp-w.damage);
  const dead=z.hp===0;
  z.reaction={x,y,a,side,at:r.t,weapon:s.id,heavy:w.id==='axe'};
  if(dead){
    r.stats.kills++;r.stats.regular++;
    z.down=r.t;z.dropAt=r.real;z.state='down';z.sense=0;z.cv=0;
    if(s.ground&&z.rest){
      z.rest.ground=true;r.stats.ground=(r.stats.ground||0)+1;
      z.dropAt-=r.t-z.floorAt;
    }else{
      z.fall=a;
      z.rest={clip:w.id==='pan'?'sweep':w.id==='axe'?'toss':w.ranged?'flare':'counter',side,big:z.kind==='loader',normal:true};
      C.planFall?.(r,z);
    }
  }else{
    z.stun=r.t+w.stun*(z.kind==='loader'?.63:1);
    z.openUntil=r.t+K.stagger;
    const d=w.push*(z.kind==='loader'?.5:1);
    z.shoved={x,y};slide(r,z,d*Math.cos(a),d*Math.sin(a),.32);
  }
  r.stats.struck++;
  emit(r,'connect',{id:w.id,target:z.id,x,y,a,side,dead,hp:z.hp,main:index===0,kind:z.kind,ground:!!s.ground});
}
function connect(r,s){
  const w=weapons[s.id],h=r.hero;
  s.hit=true;
  if(s.ground){
    const z=C.byId(r,s.target);
    if(z&&z.down<0&&z.floorUntil>r.t&&dist(h,z)<=CFG.groundHit.reach&&clear(r,h,z,.075)){
      impact(r,z,s,{...weapons.bare,damage:CFG.groundHit.damage,push:0},0);s.landed=1;
    }else emit(r,'whiff',{id:s.id});
    noise(r,h,4,'brawl');return;
  }
  const score=z=>dist(h,z)+Math.abs(wrap(angle(h,z)-s.a))*.72;
  const sorted=C.nearby(r,w.reach+.065)
    .filter(z=>!C.prone(r,z)&&Math.abs(wrap(angle(h,z)-s.a))<=w.sector)
    .sort((a,b)=>(a.id===s.target?-1:b.id===s.target?1:score(a)-score(b)));
  const hit=sorted.slice(0,w.count);
  if(w.ranged){
    if(!r.ammo)return;
    const z=hit[0];
    const to=z||{x:h.x+w.reach*Math.cos(s.a),y:h.y+w.reach*Math.sin(s.a)};
    const wall=!z&&C.trace(r,h,to,.03);
    let at=to;
    if(wall){
      at={x:h.x,y:h.y};
      for(let d=.16;d<w.reach;d+=.16){
        const p={x:h.x+d*Math.cos(s.a),y:h.y+d*Math.sin(s.a)};
        if(!clear(r,h,p,.03))break;at=p;
      }
    }
    r.ammo--;r.stats.shots++;
    emit(r,'shot',{x:h.x,y:h.y,tx:at.x,ty:at.y,n:r.ammo});
    for(const b of r.zombies){
      if(b.down>=0||dist(at,b)>K.radial||!clear(r,at,b,.04))continue;
      b.stun=r.t+K.flareStun;b.hit=r.t;b.shouting=b.wind=0;b.shoved=null;
      b.openUntil=b.stun;
    }
  }
  for(const [i,z] of hit.entries())impact(r,z,s,w,i);
  s.landed=hit.length;
  if(hit.length>1)r.stats.multis++;
  if(hit.length||w.ranged)wear(r,s);
  if(!hit.length)emit(r,'whiff',{id:w.id});
  noise(r,h,hit.length||w.ranged?w.sound:2.6,'brawl');
}
function brawlTick(r,inp){
  const h=r.hero,s=h.swing;
  if(s){
    if(!s.hit&&r.t+1e-8>=s.contact)connect(r,s);
    if(r.t+1e-8<s.end)return;
    h.swing=null;
    const q=h.nextSwing;h.nextSwing=null;
    if(q&&strike(r,q.target))return;
  }
  if(inp?.attack&&(targets(r,weapon(r),weapon(r).reach+K.loose).length||floorTarget(r)))strike(r,inp.target);
}
Object.assign(C,{floorTarget,planFall,weapons,newArm,weapon,initArms,validArms,contents,takeArm,resupply,armCommand,targets,strikeCost,brawlTick});
})();
/* КОНЕЦ ЯДРА */
