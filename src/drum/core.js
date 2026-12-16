/* ЯДРО */
// Правила «Двора-барабана». Без DOM, THREE и Math.random: один tick() = 1/60 с, всё состояние — простые данные.
// Время идёт только в волне. В паузе мир стоит, меняются лишь гнёзда и находка.
const Drum=(()=>{
'use strict';
const F=DrumField,N=DrumNight,{CFG,TAU,RAD,polar,streets,along,project,nests,sites,blocks,pillars,inYard,arcEnd}=F;
const {rand,mix,items,family,waves}=N,Y=CFG.yard,DT=CFG.DT;
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const wrap=a=>a-TAU*Math.floor((a+Math.PI)/TAU);
const lvl=(a,item)=>a[item.lv-1];
const NONE={x:0,y:0},HOME={x:0,y:1.35};
function emit(r,type,data={}){
  r.events.push({...data,type,t:r.t,num:++r.event});
  if(r.events.length>180)r.events.splice(0,70);
}
function create(seed=CFG.seed,opt={}){
  seed=seed>>>0;
  const r={v:CFG.V,seed,rng:mix(seed,7),tutorial:!!opt.tutorial,night:opt.night||1,
    t:0,wt:0,phase:'pause',wave:0,lostTo:-1,
    nests:[{id:'nails',lv:1},null,null,null,null,null],
    fence:streets.map(()=>CFG.fence.hp),
    beam:{i:5,at:0,charge:[]},
    hero:{x:HOME.x,y:HOME.y,vx:0,vy:0,a:Math.PI/2,carry:null,stun:-9,immune:-9,vault:-9,still:0,hold:0,task:null,armed:true,inside:true,step:0},
    zombies:[],zid:0,sites:N.loot(seed,0,!!opt.tutorial),ground:[],gid:0,
    shots:[],fires:[],spawns:[],noise:0,scream:streets.map(()=>-9),
    offer:null,picked:false,crate:null,horn:-1,tram:null,calmAt:-1,
    stats:{kills:0,by:{},loaded:{},carried:0,merged:0,swaps:0,knocked:0,extra:0,shots:0,searched:0,pulled:0,waves:0,time:0},
    events:[],event:0};
  return r;
}
// ---------- стены и препятствия ----------
// Выталкивает точку из стен убежища, машин и столбов. inside — точка принадлежит двору.
function settle(p,pad,inside){
  const B=CFG.bounds;
  if(p.y<arcEnd.y+pad){
    if(inside){p.x=clamp(p.x,-(arcEnd.x-pad),arcEnd.x-pad);p.y=Math.max(p.y,Y.wall+pad);}
    else p.y=arcEnd.y+pad;
  }
  p.y=Math.min(p.y,B.top);
  const side=B.side+B.slope*Math.max(0,p.y);
  p.x=clamp(p.x,-side,side);
  for(const b of blocks){
    const dx=p.x-b.x,dy=p.y-b.y,ox=b.w+pad-Math.abs(dx),oy=b.h+pad-Math.abs(dy);
    if(ox>0&&oy>0){if(ox<oy)p.x+=dx<0?-ox:ox;else p.y+=dy<0?-oy:oy;}
  }
  for(const c of pillars){
    const dx=p.x-c.x,dy=p.y-c.y,d=Math.hypot(dx,dy),min=c.r+pad;
    if(d<min){if(d<1e-6)p.y+=min;else{p.x+=dx/d*(min-d);p.y+=dy/d*(min-d);}}
  }
  return p;
}
// Вещь на земле. Ищет свободное место рядом с точкой: две вещи не лежат стопкой.
function drop(r,item,x,y,src){
  let p={x,y};
  for(let k=0;k<8;k++){
    p=settle({x:x+(k?Math.cos(k*2.4)*.55*Math.ceil(k/3):0),y:y+(k?Math.sin(k*2.4)*.55*Math.ceil(k/3):0)},.25,inYard({x,y}));
    if(!r.ground.some(g=>dist(g,p)<.5))break;
  }
  const g={id:++r.gid,x:p.x,y:p.y,item,src,at:r.t};
  r.ground.push(g);return g;
}
// ---------- Фил ----------
function padAt(h){
  let best=null,d=Y.padR;
  for(const n of nests){const q=dist(n.pad,h);if(q<d){d=q;best=n;}}
  return best;
}
// Что Фил сделает, если постоит на этом месте.
function chance(r){
  const h=r.hero;
  if(h.inside){
    const n=padAt(h);
    if(n){
      const cur=r.nests[n.i];
      if(h.carry)return cur&&cur.id===h.carry.id&&cur.lv+h.carry.lv>3?null:{kind:'load',id:n.i};
      if(cur)return {kind:'unload',id:n.i};
    }
  }
  if(h.carry)return null;
  let best=null,d=CFG.use.ground;
  for(const g of r.ground){const q=dist(g,h);if(q<d){d=q;best=g;}}
  if(best)return {kind:'pick',id:best.id};
  for(const [i,s] of sites.entries())if(r.sites[i]&&dist(s.use,h)<CFG.use.site)return {kind:'search',id:i};
  return null;
}
function perform(r,task){
  const h=r.hero,S=r.stats;
  if(task.kind==='load'){
    const i=task.id,cur=r.nests[i],it=h.carry,n=nests[i];
    h.carry=null;S.carried++;S.loaded[it.id]=(S.loaded[it.id]||0)+1;
    if(!cur){r.nests[i]=it;emit(r,'load',{nest:i,id:it.id,lv:it.lv});}
    else if(cur.id===it.id){cur.lv+=it.lv;S.merged++;emit(r,'merge',{nest:i,id:it.id,lv:cur.lv});}
    else{
      r.nests[i]=it;S.swaps++;
      // Старый заряд падает во двор рядом с площадкой: его можно унести в другое гнездо.
      const g=drop(r,cur,n.pad.x-n.dx*1.05,n.pad.y-n.dy*1.05,'swap');
      emit(r,'swap',{nest:i,id:it.id,lv:it.lv,old:cur.id,x:g.x,y:g.y});
    }
  }else if(task.kind==='unload'){
    h.carry=r.nests[task.id];r.nests[task.id]=null;emit(r,'unload',{nest:task.id,id:h.carry.id,lv:h.carry.lv});
  }else if(task.kind==='pick'){
    const k=r.ground.findIndex(g=>g.id===task.id);if(k<0)return;
    h.carry=r.ground[k].item;r.ground.splice(k,1);emit(r,'pick',{id:h.carry.id,lv:h.carry.lv,x:h.x,y:h.y});
  }else if(task.kind==='search'){
    h.carry=r.sites[task.id];r.sites[task.id]=null;S.searched++;emit(r,'take',{site:task.id,id:h.carry.id,lv:h.carry.lv});
  }
}
function hero(r,input){
  const h=r.hero,H=CFG.hero,down=r.t<h.stun;
  let ix=down?0:+input.x||0,iy=down?0:+input.y||0;
  const l=Math.hypot(ix,iy);
  if(l>1){ix/=l;iy/=l;}
  const top=(h.carry?H.carry:H.run)*(r.t-h.vault<H.vaultT?H.vault:1);
  const dvx=ix*top-h.vx,dvy=iy*top-h.vy,dv=Math.hypot(dvx,dvy),step=(down?9:H.accel)*DT;
  if(dv<=step){h.vx=ix*top;h.vy=iy*top;}else{h.vx+=dvx/dv*step;h.vy+=dvy/dv*step;}
  const p=settle({x:h.x+h.vx*DT,y:h.y+h.vy*DT},H.r,h.inside);
  const moved=Math.hypot(p.x-h.x,p.y-h.y);
  h.x=p.x;h.y=p.y;h.step+=moved*3.1;
  const inside=inYard(h);
  if(inside!==h.inside){h.inside=inside;h.vault=r.t;emit(r,'vault',{out:!inside,x:h.x,y:h.y});}
  const speed=Math.hypot(h.vx,h.vy);
  if(speed>.6)h.a=Math.atan2(h.vy,h.vx);
  if(down){h.task=null;h.hold=0;return;}
  // Пока палец ведёт, Фил занят дорогой. Дело начинается, когда он встал.
  if(speed>H.still||l>.3){h.still=0;h.armed=true;h.task=null;h.hold=0;return;}
  h.still+=DT;
  if(!h.armed)return;
  const task=chance(r);
  if(!task){h.task=null;h.hold=0;return;}
  if(!h.task||h.task.kind!==task.kind||h.task.id!==task.id){h.task=task;h.hold=0;}
  h.hold+=DT;
  if(h.hold>=CFG.dwell[task.kind]){perform(r,task);h.task=null;h.hold=0;h.armed=false;}
}
function knock(r,z){
  const h=r.hero,a=Math.atan2(h.y-z.y,h.x-z.x);
  h.stun=r.t+CFG.hero.stun;h.immune=h.stun+CFG.hero.immune;h.task=null;h.hold=0;
  h.armed=true;                      // поднявшись, Фил сам подберёт вещь, если она упала рядом
  h.vx=Math.cos(a)*2.6;h.vy=Math.sin(a)*2.6;
  z.lunge=r.t;z.chase=false;z.calm=r.t+CFG.chase.rest;
  let lost='';
  if(h.carry){lost=h.carry.id;drop(r,h.carry,h.x+Math.cos(a)*.8,h.y+Math.sin(a)*.8,'knock');h.carry=null;}
  r.stats.knocked++;
  emit(r,'knock',{x:h.x,y:h.y,by:z.id,lost});
}
// ---------- ходоки ----------
function born(r,kind,street,lane,extra=false,tough=1){
  const f=family[kind],st=streets[street],p=along(st,0,lane);
  const z={id:++r.zid,kind,street,x:p.x,y:p.y,px:p.x,py:p.y,s:0,lane,hp:f.hp*tough,max:f.hp*tough,a:Math.atan2(p.dy,p.dx),vx:0,vy:0,cv:0,
    pace:.9+rand(r)*.24,step:rand(r)*TAU,down:-1,hitAt:-9,stun:-9,burn:-9,burnDps:0,burnSrc:'',heat:0,
    bash:rand(r)*f.rate,at:'',chase:false,chaseAt:-9,calm:-9,lunge:-9,lure:null,stuck:0,cry:0,extra};
  r.zombies.push(z);
  emit(r,'born',{id:z.id,kind,street,extra});
  return z;
}
function spawn(r){
  while(r.spawns.length&&r.spawns[0].at<=r.wt){
    const s=r.spawns.shift();born(r,s.kind,s.street,s.lane,!!s.extra,s.tough||1);
  }
}
// o.fire — огонь и искра: броня их не замечает. o.src — чей это урон в итогах ночи.
function hurt(r,z,dmg,o){
  if(z.down>=0)return;
  const f=family[z.kind];
  if(!o.fire){
    if(f.armor)dmg=Math.max(dmg*.3,dmg-f.armor);
    z.hitAt=r.t;
  }
  z.hp-=dmg;
  if(z.hp<=0){
    z.down=r.t;z.cause=o.src;r.stats.kills++;
    r.stats.by[o.src]=(r.stats.by[o.src]||0)+1;
    emit(r,'kill',{id:z.id,kind:z.kind,x:z.x,y:z.y,street:z.street,src:o.src});
  }
}
function bash(r,z,f){
  const i=z.street;
  r.fence[i]=Math.max(0,r.fence[i]-f.bash);
  emit(r,'bash',{street:i,id:z.id,x:z.x,y:z.y,hp:r.fence[i],heavy:z.kind==='loader'});
  if(r.fence[i]<=0){r.phase='lost';r.lostTo=i;r.stats.time=r.t;emit(r,'breach',{street:i});}
}
function crowd(r){
  const Z=r.zombies,h=r.hero,t=r.t,T=CFG.tram,horn=r.horn>=0;
  const heroOut=!h.inside&&t>=h.stun;      // во дворе и на земле Фила не трогают
  for(const z of Z){
    if(z.down>=0)continue;
    const f=family[z.kind],st=streets[z.street];
    const heat=Math.max(z.heat,z.burn>t?z.burnDps:0);
    z.heat=0;
    if(heat>0){hurt(r,z,heat*DT,{fire:true,src:z.burnSrc||'flare'});if(z.down>=0)continue;}
    z.px=z.x;z.py=z.y;
    if(z.stun>t){z.vx=z.vy=0;continue;}
    let v=f.v*z.pace,tx=z.x,ty=z.y,stand=false;
    if(horn){
      // Гудок: все бросают ограду и идут на рельсы.
      const left=Math.max(.5,r.horn+T.horn+.9-t);
      tx=z.x*.94;ty=T.y;v=Math.min(T.sprint,Math.max(v*T.rush,Math.abs(z.y-T.y)/left));z.at='';z.chase=false;stand=Math.abs(z.y-T.y)<.45;
    }else if(z.lure&&t<z.lure.until){
      // Идёт на грохот банок и стоит там до выстрела.
      tx=z.lure.x;ty=z.lure.y;v*=1.35;z.at='lure';
    }else{
      if(z.lure){z.lure=null;z.at='';z.s=Math.min(z.s,project(st,z).s);}
      const d=Math.hypot(z.x-h.x,z.y-h.y);
      // Погоня короткая: не догнал за несколько секунд — бросает и возвращается к ограде.
      if(z.chase&&(!heroOut||d>f.leash||t-z.chaseAt>CFG.chase.max)){z.chase=false;z.calm=t+CFG.chase.rest;z.s=Math.min(z.s,project(st,z).s);}
      else if(!z.chase&&heroOut&&d<f.aggro&&t>=h.immune&&t>=z.calm){z.chase=true;z.chaseAt=t;z.at='';}
      if(z.chase){
        tx=h.x;ty=h.y;v*=1.12;
        if(d<CFG.hit+f.r-.31&&t>=h.immune)knock(r,z);
      }else{
        if(z.kind!=='screamer'&&r.scream[z.street]>t)v*=CFG.scream.boost;
        const left=st.len-z.s;
        if(z.kind==='screamer'&&left<=CFG.scream.stand&&z.cry<CFG.scream.hold){
          // Крикун встаёт посреди улицы. Пока он кричит, толпа на ней идёт быстрее. Накричавшись, идёт к ограде сам.
          stand=true;z.cry+=DT;r.scream[z.street]=t+.3;
          if(z.at!=='scream'){z.at='scream';emit(r,'scream',{id:z.id,street:z.street,x:z.x,y:z.y});}
        }else if(left<=CFG.fence.near){
          const deg=clamp(st.axis+z.lane/(Y.R+.5)/RAD,st.arc[0]+4,st.arc[1]-4),p=polar(Y.R+f.r+.12,deg);
          tx=p.x;ty=p.y;
          const rr=Math.hypot(z.x,z.y),ang=Math.atan2(z.y,z.x)/RAD;
          if(rr<=Y.R+f.r+CFG.fence.reach&&ang>=st.arc[0]-2&&ang<=st.arc[1]+2){
            stand=true;
            if(z.at!=='fence'){z.at='fence';z.bash=Math.min(z.bash,f.rate*.6);}
            z.bash-=DT;
            if(z.bash<=0&&f.bash){z.bash+=f.rate;bash(r,z,f);if(r.phase!=='wave')return;}
          }else z.at='';
        }else{const p=along(st,Math.min(st.len,z.s+1.3),z.lane);tx=p.x;ty=p.y;z.at='';}
      }
    }
    const dx=tx-z.x,dy=ty-z.y,dl=Math.hypot(dx,dy),k=Math.min(1,10*DT);
    if(stand||dl<.04){z.vx-=z.vx*k;z.vy-=z.vy*k;}
    else{const want=v*Math.min(1,dl/.3);z.vx+=(dx/dl*want-z.vx)*k;z.vy+=(dy/dl*want-z.vy)*k;}
    z.x+=z.vx*DT;z.y+=z.vy*DT;
  }
  // Ходоки расталкивают друг друга. Тот, кто уже бьёт ограду, почти не сдвигается.
  for(let i=0;i<Z.length;i++){
    const a=Z[i];if(a.down>=0)continue;
    const ra=family[a.kind].r;
    for(let j=i+1;j<Z.length;j++){
      const b=Z[j];if(b.down>=0)continue;
      const min=ra+family[b.kind].r;
      let dx=b.x-a.x,dy=b.y-a.y;
      if(dx>=min||dx<=-min||dy>=min||dy<=-min)continue;
      let d=Math.hypot(dx,dy);
      if(d>=min)continue;
      if(d<1e-4){dx=.01*((a.id%3)-1)||.01;dy=.01;d=Math.hypot(dx,dy);}
      const wa=a.at==='fence'?.12:a.kind==='loader'?.35:1,wb=b.at==='fence'?.12:b.kind==='loader'?.35:1,push=(min-d)/(wa+wb)/d;
      a.x-=dx*push*wa;a.y-=dy*push*wa;b.x+=dx*push*wb;b.y+=dy*push*wb;
    }
  }
  for(const z of Z){
    if(z.down>=0||z.stun>t)continue;
    const f=family[z.kind],st=streets[z.street];
    // Ограда и стена убежища держат ходоков снаружи.
    if(z.y<arcEnd.y+.2)z.y=arcEnd.y+.2;
    const rr=Math.hypot(z.x,z.y),min=Y.R+f.r+.1;
    if(rr<min){const k=min/Math.max(rr,.01);z.x*=k;z.y*=k;}
    for(const b of blocks){
      const dx=z.x-b.x,dy=z.y-b.y,ox=b.w+f.r-Math.abs(dx),oy=b.h+f.r-Math.abs(dy);
      if(ox>0&&oy>0){
        if(ox<oy)z.x+=dx<0?-ox:ox;
        else{
          // Упёрся лбом: смещается к оси своей улицы, она всегда свободна.
          z.y+=dy<0?-oy:oy;
          const q=project(st,z),a=along(st,q.s,0),k=q.lane>0?-1:1,sl=f.v*1.4*DT;
          z.x+=a.dy*k*sl;z.y-=a.dx*k*sl;z.lane=Math.abs(z.lane)>sl?z.lane-Math.sign(z.lane)*sl:0;
        }
      }
    }
    const mx=z.x-z.px,my=z.y-z.py,moved=Math.hypot(mx,my);
    z.cv+=(moved/DT-z.cv)*.2;
    z.step+=moved*(z.kind==='runner'?2.9:z.kind==='loader'?2.3:3.5);
    const want=z.at==='fence'||z.at==='scream'?Math.atan2(-z.y,-z.x):moved>.003?Math.atan2(my,mx):z.a;
    z.a+=clamp(wrap(want-z.a),-7*DT,7*DT);
    if(!z.chase&&!z.lure&&r.horn<0){
      const q=project(st,z);
      if(q.s>z.s)z.s=q.s;
      // Упёрся в спины у ограды — ищет свободное место вдоль секции.
      if(z.at!=='fence'&&z.at!=='scream'&&moved<f.v*DT*.25){   // упёрся в спины: ищет свободную полосу
        z.stuck+=DT;
        if(z.stuck>.5){z.stuck=0;z.lane=clamp(z.lane+(rand(r)<.5?-1:1)*(.35+rand(r)*.5),-1.75,1.75);}
      }else z.stuck=0;
    }
  }
  for(let i=Z.length-1;i>=0;i--)if(Z[i].down>=0&&t-Z[i].down>3)Z.splice(i,1);
}
// ---------- барабан ----------
const kind=item=>item?items[item.id].kind:'';
// Следующий стрелок по ходу луча после гнезда i в раскладке list. −1, если стрелков нет.
function receiver(list,i){
  for(let k=1;k<=6;k++){const j=(i+k)%6;if(kind(list[j])==='shooter')return j;}
  return -1;
}
// Через сколько секунд луч придёт на гнездо i.
function wait(r,i){
  const b=r.beam,steps=((i-b.i+6)%6)||6;
  return b.at+steps*CFG.beat-r.t;
}
function mods(charge){
  const m={mult:1,burn:0,echo:0,jumps:0,spark:0,amps:[]};
  for(const a of charge){
    const it=items[a.id];m.amps.push(a.id);
    if(a.id==='fuel'){m.mult+=lvl(it.mult,a);m.burn=Math.max(m.burn,lvl(it.burn,a));}
    if(a.id==='spring')m.echo=Math.min(1,m.echo+lvl(it.echo,a));
    if(a.id==='coil'){m.jumps+=lvl(it.jumps,a);m.spark=Math.max(m.spark,lvl(it.spark,a));}
  }
  return m;
}
function noise(r,n){
  // На грохот идут только пока улицы ещё не опустели: после последнего выхода по расписанию шум никого не зовёт.
  const rest=r.spawns.filter(s=>!s.extra);
  if(!n||!rest.length)return;
  r.noise+=n;
  while(r.noise>=CFG.noise.per){
    // Лишние идут оттуда же, откуда остальные в этой волне: улицу выбирает жребий среди ещё не вышедших.
    r.noise-=CFG.noise.per;
    const street=rest[Math.floor(rand(r)*rest.length)].street,pack=CFG.noise.pack[r.wave];
    for(let k=0;k<pack;k++){
      r.stats.extra++;
      r.spawns.push({at:r.wt+CFG.noise.delay+k*.7+rand(r)*.5,kind:'walker',street,lane:+((rand(r)*2-1)*1.25).toFixed(2),extra:true});
    }
    r.spawns.sort((a,b)=>a.at-b.at);
    emit(r,'extra',{street,n:pack});
  }
}
// «Банки»: стягивают ходоков со своей и соседних улиц в кучу там, куда ударит следующий стрелок.
// Пока банки гремят, стянутые стоят у них и ограду не трогают.
function lure(r,i,item){
  const j=receiver(r.nests,i);if(j<0)return;
  const to=nests[j].street,st=streets[to],it=items.cans,spot=along(st,st.len-it.before,0),list=[];
  for(const z of r.zombies){
    if(z.down>=0||z.kind==='screamer'||Math.abs(z.street-to)>1)continue;
    const d=dist(z,spot);if(d<lvl(it.reach,item))list.push([d,z]);
  }
  list.sort((a,b)=>a[0]-b[0]);list.length=Math.min(list.length,lvl(it.pull,item));
  const until=r.t+Math.min(wait(r,j),6*CFG.beat)+it.hold;
  for(const [k,[,z]] of list.entries()){
    const q=project(st,z),a=k*2.4,rad=.35+.28*Math.sqrt(k);
    z.street=to;z.s=Math.min(q.s,st.len-it.before);z.lane=clamp(q.lane,-1.3,1.3);z.at='';z.chase=false;z.stuck=0;
    z.lure={x:spot.x+Math.cos(a)*rad,y:spot.y+Math.sin(a)*rad,until};
  }
  r.stats.pulled+=list.length;
  emit(r,'lure',{nest:i,to,x:spot.x,y:spot.y,n:list.length,until,ids:list.map(a=>a[1].id)});
}
function densest(r,street,rad){
  const st=streets[street];let best=null,top=0;
  for(const z of r.zombies){
    if(z.down>=0||z.street!==street||st.len-z.s>items.flare.range)continue;
    let n=0;
    for(const q of r.zombies)if(q.down<0&&q.street===street&&Math.hypot(q.x-z.x,q.y-z.y)<rad)n+=family[q.kind].weight;
    const score=n+z.s/st.len*.6;                 // при равной плотности — та кучка, что ближе к ограде
    if(score>top){top=score;best=z;}
  }
  if(!best){const p=along(st,st.len-4.2,0);return {x:p.x,y:p.y};}
  let x=0,y=0,n=0;
  for(const q of r.zombies)if(q.down<0&&q.street===street&&Math.hypot(q.x-best.x,q.y-best.y)<rad){
    x+=q.x+q.vx*items.flare.flight;y+=q.y+q.vy*items.flare.flight;n++;
  }
  return {x:x/n,y:y/n};
}
function bestLane(r,street,half){
  const st=streets[street],lanes=[];
  for(const z of r.zombies)if(z.down<0&&z.street===street)lanes.push([project(st,z).lane,family[z.kind].weight]);
  let best=0,top=-1;
  for(const lane of [0,-.7,.7,-1.3,1.3]){
    let n=0;for(const [l,w] of lanes)if(Math.abs(l-lane)<half+.25)n+=w;
    if(n>top){top=n;best=lane;}
  }
  return best;
}
// Есть ли по кому стрелять на улице: без цели гнездо только щёлкает, а цвет луча идёт дальше.
function target(r,id,street,from){
  const st=streets[street],range=items[id].range;
  for(const z of r.zombies){
    if(z.down>=0||z.street!==street)continue;
    if(id==='nails'?Math.hypot(z.x-from.x,z.y-from.y)<range:st.len-z.s<range)return true;
  }
  return false;
}
// Один залп по улице street. power < 1 — рикошет «Пружины»: тот же заряд, но меньше — гвоздей, огня, пролётов диска.
function volley(r,item,street,from,m,power){
  const it=items[item.id],echo=power<1,chains=m.jumps?items.coil.chains:0;
  if(item.id==='nails'){
    r.shots.push({kind:'nails',street,x:from.x,y:from.y,left:Math.ceil(lvl(it.n,item)*power),next:r.t,dmg:lvl(it.dmg,item)*m.mult,
      pierce:lvl(it.pierce,item),m,chains,echo});
  }else if(item.id==='flare'){
    const rad=lvl(it.rad,item)*(m.burn?it.fuel:1)*(.5+.5*power),aim=densest(r,street,rad);
    r.shots.push({kind:'flare',id:++r.gid,street,x0:from.x,y0:from.y,x:aim.x,y:aim.y,at:r.t,land:r.t+it.flight,rad,
      dps:lvl(it.dps,item)*m.mult,hit:lvl(it.hit,item)*m.mult,dur:(it.dur+(m.burn?it.fuelT:0))*(.4+.6*power),m,chains,echo});
  }else if(item.id==='disc'){
    r.shots.push({kind:'disc',id:++r.gid,street,lane:bestLane(r,street,it.half),x:from.x,y:from.y,d:0,dir:1,pass:0,seen:{},
      range:Math.min(it.range,streets[street].len-.6),dmg:lvl(it.dmg,item)*m.mult,left:Math.ceil(lvl(it.hits,item)*power),mark:{},m,chains,echo});
  }
}
function fire(r,i){
  const item=r.nests[i],n=nests[i],m=mods(r.beam.charge),it=items[item.id];
  let loud=it.noise;
  for(const a of r.beam.charge)loud+=items[a.id].noise;
  r.beam.charge=[];r.stats.shots++;
  emit(r,'fire',{nest:i,id:item.id,lv:item.lv,street:n.street,amps:m.amps,x:n.x,y:n.y});
  volley(r,item,n.street,n,m,1);
  if(m.echo)for(const st of streets)if(st.i!==n.street)
    r.shots.push({kind:'echo',at:r.t+items.spring.delay,item:{id:item.id,lv:item.lv},street:st.i,m,power:m.echo,from:i});
  noise(r,loud);
}
function beam(r){
  const b=r.beam;
  if(r.horn>=0||r.t-b.at<CFG.beat-1e-9)return;
  b.at+=CFG.beat;b.i=(b.i+1)%6;
  const item=r.nests[b.i];
  if(!item){emit(r,'tick',{nest:b.i,charge:b.charge.length});return;}
  if(items[item.id].kind==='amp'){
    if(b.charge.length<4)b.charge.push({id:item.id,lv:item.lv,nest:b.i});
    emit(r,'tint',{nest:b.i,id:item.id,lv:item.lv,n:b.charge.length,to:receiver(r.nests,b.i)});
    if(item.id==='cans')lure(r,b.i,item);
    return;
  }
  if(!target(r,item.id,nests[b.i].street,nests[b.i])){emit(r,'dry',{nest:b.i,id:item.id,charge:b.charge.length});return;}
  fire(r,b.i);
}
function strike(r,z,dmg,s,src){
  const m=s.m;
  hurt(r,z,dmg,{src});
  if(z.down<0&&m.burn){z.burn=Math.max(z.burn,r.t+items.fuel.burnT);if(m.burn>z.burnDps){z.burnDps=m.burn;z.burnSrc=src;}}
  if(m.jumps&&s.chains>0){s.chains--;chain(r,z,m);}   // искра идёт дальше и от упавшего
}
// «Катушка»: искра прыгает от задетого к соседним целям, на любой улице.
function chain(r,from,m){
  const seen=[from.id],C=items.coil;let cur=from;
  for(let k=0;k<m.jumps;k++){
    let best=null,d=C.reach;
    for(const z of r.zombies){if(z.down>=0||seen.includes(z.id))continue;const q=dist(z,cur);if(q<d){d=q;best=z;}}
    if(!best)break;
    seen.push(best.id);
    emit(r,'spark',{x:cur.x,y:cur.y,tx:best.x,ty:best.y});
    best.stun=Math.max(best.stun,r.t+C.stun);
    hurt(r,best,m.spark,{fire:true,src:'coil'});
    cur=best;
  }
}
function shots(r){
  const t=r.t;
  for(let i=0;i<r.shots.length;i++){
    const s=r.shots[i];let live=true;
    if(s.kind==='echo'){
      if(t>=s.at){
        const st=streets[s.street],from=polar(Y.R,st.axis);
        if(target(r,s.item.id,s.street,from)){
          emit(r,'echo',{street:s.street,id:s.item.id,from:s.from,x:from.x,y:from.y});
          volley(r,s.item,s.street,from,{...s.m,echo:0},s.power);
        }
        live=false;
      }
    }else if(s.kind==='nails'){
      const it=items.nails,st=streets[s.street];
      while(s.left>0&&s.next<=t){
        s.left--;s.next+=it.gap;
        let target=null,d=it.range;
        for(const z of r.zombies){if(z.down>=0||z.street!==s.street)continue;const q=Math.hypot(z.x-s.x,z.y-s.y);if(q<d){d=q;target=z;}}
        let ux,uy,end=9;
        if(target){ux=(target.x-s.x)/d;uy=(target.y-s.y)/d;}
        else{const p=along(st,Math.max(0,st.len-7),0),q=Math.hypot(p.x-s.x,p.y-s.y);ux=(p.x-s.x)/q;uy=(p.y-s.y)/q;}
        const hits=[];
        if(target)for(const z of r.zombies){
          if(z.down>=0||z.street!==s.street)continue;
          const ax=z.x-s.x,ay=z.y-s.y,f=ax*ux+ay*uy;
          if(f<0||f>it.range||Math.abs(ax*uy-ay*ux)>family[z.kind].r+.14)continue;
          hits.push([f,z]);
        }
        hits.sort((a,b)=>a[0]-b[0]);
        if(hits.length>=s.pierce){hits.length=s.pierce;end=hits.at(-1)[0];}
        for(const [,z] of hits)strike(r,z,s.dmg,s,'nails');
        emit(r,'nail',{x:s.x,y:s.y,tx:s.x+ux*end,ty:s.y+uy*end,street:s.street,n:hits.length,echo:s.echo});
      }
      live=s.left>0;
    }else if(s.kind==='flare'){
      if(t>=s.land){
        for(const z of r.zombies)if(z.down<0&&Math.hypot(z.x-s.x,z.y-s.y)<s.rad+family[z.kind].r)strike(r,z,s.hit,s,'flare');
        r.fires.push({id:s.id,x:s.x,y:s.y,rad:s.rad,at:t,until:t+s.dur,dps:s.dps,street:s.street,fuel:!!s.m.burn,echo:s.echo});
        emit(r,'blaze',{x:s.x,y:s.y,rad:s.rad,dur:s.dur,street:s.street,fuel:!!s.m.burn,echo:s.echo});
        live=false;
      }
    }else if(s.kind==='disc'){
      const it=items.disc,st=streets[s.street];
      s.d+=s.dir*it.v*DT;
      if(s.dir>0&&s.d>=s.range){s.d=s.range;s.dir=-1;s.pass=1;}
      const p=along(st,Math.max(0,st.len-Math.max(0,s.d)),s.lane);s.x=p.x;s.y=p.y;
      for(const z of r.zombies){
        if(z.down>=0||z.street!==s.street)continue;
        const key=s.pass+':'+z.id;
        if(s.seen[key]||Math.hypot(z.x-p.x,z.y-p.y)>it.half+family[z.kind].r)continue;
        // Диск режет ограниченное число ходоков, зато каждого дважды: по дороге туда и обратно.
        if(!s.mark[z.id]){if(s.left<=0)continue;s.left--;s.mark[z.id]=1;}
        s.seen[key]=1;strike(r,z,s.dmg,s,'disc');
        emit(r,'slice',{x:z.x,y:z.y,id:z.id});
      }
      live=!(s.dir<0&&s.d<=0);
    }
    if(!live){r.shots.splice(i,1);i--;}
  }
  for(let i=r.fires.length-1;i>=0;i--){
    const f=r.fires[i];
    if(t>=f.until){r.fires.splice(i,1);continue;}
    for(const z of r.zombies)if(z.down<0&&Math.hypot(z.x-f.x,z.y-f.y)<f.rad+.1&&f.dps>z.heat){z.heat=f.dps;if(!(z.burn>t))z.burnSrc='flare';}
  }
}
// ---------- ночь ----------
function rest(r){
  const w=r.wave,h=r.hero;
  r.phase='pause';r.wave=w+1;r.calmAt=-1;r.stats.waves=w+1;
  r.shots=[];r.fires=[];r.zombies=[];r.spawns=[];r.beam.charge=[];r.noise=0;
  for(let i=0;i<r.fence.length;i++)r.fence[i]=Math.min(CFG.fence.hp,r.fence[i]+CFG.fence.repair);
  r.sites=N.loot(r.seed,r.wave,r.tutorial);
  r.offer=N.offers(r.seed,w,r.tutorial);r.picked=false;
  Object.assign(h,{x:HOME.x,y:HOME.y,vx:0,vy:0,a:Math.PI/2,still:0,hold:0,task:null,armed:true,inside:true,stun:-9,immune:-9,vault:-9});
  emit(r,'rest',{wave:w});
}
function begin(r){
  if(r.phase!=='pause')return false;
  const h=r.hero;
  if(r.crate){
    // Невыложенная находка: в руки, а если руки заняты — на землю во дворе.
    if(!h.carry)h.carry=r.crate;else drop(r,r.crate,CFG.crate.x,CFG.crate.y,'crate');
    r.crate=null;
  }
  r.offer=null;r.phase='wave';r.wt=0;r.calmAt=-1;r.horn=-1;r.tram=null;r.noise=0;
  r.spawns=N.plan(r.seed,r.wave,r.tutorial);
  r.beam={i:5,at:r.t-CFG.beat+CFG.lead,charge:[]};
  emit(r,'wave',{wave:r.wave,total:r.spawns.length});
  return true;
}
function horn(r){
  const T=CFG.tram;
  if(r.horn<0){
    if(r.wt>=waves[5].dur){
      r.horn=r.t;r.spawns=[];r.shots=[];r.fires=[];r.beam.charge=[];
      // На гудок из улиц высыпают последние: вагону всегда есть кого смести. До ограды они уже не дойдут.
      let live=0;for(const z of r.zombies)if(z.down<0)live++;
      for(let k=live;k<T.crowd;k++){
        const st=streets[k%3],z=born(r,'walker',st.i,(rand(r)*2-1)*1.25,true),p=along(st,rand(r)*4.5,z.lane);
        z.x=z.px=p.x;z.y=z.py=p.y;
      }
      emit(r,'horn',{});
    }
    return;
  }
  if(r.t-r.horn<T.horn)return;
  if(!r.tram){r.tram={x:T.from};emit(r,'tram',{});}
  r.tram.x+=T.v*DT;
  const h=r.hero;
  if(Math.abs(h.x-r.tram.x)<T.half+.6&&Math.abs(h.y-T.y)<T.wide){
    // Фил на рельсах: вагон сдвигает его к двору.
    h.y=T.y-T.wide-.2;h.stun=r.t+.7;h.immune=h.stun+1;emit(r,'knock',{x:h.x,y:h.y,by:0,lost:''});
  }
  for(const z of r.zombies){
    if(z.down>=0||Math.abs(z.x-r.tram.x)>T.half||Math.abs(z.y-T.y)>T.wide+.5)continue;
    z.down=r.t;z.cause='tram';z.hp=0;r.stats.kills++;r.stats.by.tram=(r.stats.by.tram||0)+1;
    emit(r,'kill',{id:z.id,kind:z.kind,x:z.x,y:z.y,street:z.street,src:'tram'});
  }
  if(r.tram.x>=T.to){
    for(const z of r.zombies)if(z.down<0){z.down=r.t;z.cause='flee';}
    r.phase='won';r.stats.waves=6;r.stats.time=r.t;emit(r,'won',{});
  }
}
function finish(r){
  if(r.phase!=='wave')return;
  if(r.wave===5)return horn(r);
  if(r.spawns.length){r.calmAt=-1;return;}
  for(const z of r.zombies)if(z.down<0){r.calmAt=-1;return;}
  if(r.calmAt<0){r.calmAt=r.t;emit(r,'calm',{wave:r.wave});}
  else if(r.t-r.calmAt>=CFG.calm)rest(r);
}
function tick(r,input){
  if(r.phase!=='wave')return;
  hero(r,input||NONE);
  spawn(r);beam(r);shots(r);crowd(r);
  if(r.phase!=='wave')return;
  finish(r);
  if(r.phase==='wave'){r.t+=DT;r.wt+=DT;}
}
// Действия паузы: выбрать находку, переложить заряд, начать волну.
function act(r,c){
  if(!c)return false;
  if(c.type==='start')return begin(r);
  if(r.phase!=='pause')return false;
  if(c.type==='pick'){
    if(!r.offer||r.picked||!r.offer[c.i])return false;
    r.crate={...r.offer[c.i]};r.picked=true;
    emit(r,'found',{id:r.crate.id,i:c.i});return true;
  }
  if(c.type==='move'){
    const ok=k=>k==='hand'||k==='crate'||Number.isInteger(k)&&k>=0&&k<6;
    const get=k=>k==='hand'?r.hero.carry:k==='crate'?r.crate:r.nests[k];
    const set=(k,v)=>{if(k==='hand')r.hero.carry=v;else if(k==='crate')r.crate=v;else r.nests[k]=v;};
    if(!ok(c.from)||!ok(c.to)||c.from===c.to)return false;
    const a=get(c.from),b=get(c.to);
    if(!a)return false;
    if(b&&b.id===a.id){
      if(a.lv+b.lv>3)return false;
      set(c.to,{id:a.id,lv:a.lv+b.lv});set(c.from,null);r.stats.merged++;
      emit(r,'merge',{nest:c.to,id:a.id,lv:a.lv+b.lv,pause:true});
    }else{
      set(c.to,a);set(c.from,b||null);
      emit(r,b?'swap':'load',{nest:c.to,from:c.from,id:a.id,lv:a.lv,old:b?b.id:'',pause:true});
    }
    return true;
  }
  return false;
}
// Сколько ходоков давит на каждую улицу: для знаков интерфейса и ботов. Громила считается за четверых.
function pressure(r){
  const out=streets.map(()=>({n:0,weight:0,fence:0,near:0}));
  for(const z of r.zombies){
    if(z.down>=0)continue;
    const o=out[z.street],w=family[z.kind].weight;
    o.n++;o.weight+=w;if(z.at==='fence')o.fence++;
    if(streets[z.street].len-z.s<6)o.near+=w;
  }
  return out;
}
function save(r){return JSON.stringify({...r,events:[]});}
function load(s){
  try{
    const r=typeof s==='string'?JSON.parse(s):s;
    if(!r||r.v!==CFG.V||!['wave','pause','won','lost'].includes(r.phase))return null;
    if(!Array.isArray(r.nests)||r.nests.length!==6||!Array.isArray(r.fence)||r.fence.length!==3)return null;
    if(!r.hero||!Array.isArray(r.zombies)||!Array.isArray(r.sites)||!r.beam||!r.stats)return null;
    if(!Number.isFinite(r.t)||!Number.isFinite(r.hero.x)||!Number.isFinite(r.hero.y))return null;
    for(const n of r.nests)if(n&&(!items[n.id]||!(n.lv>=1&&n.lv<=3)))return null;
    r.events=[];return r;
  }catch{return null;}
}
return {CFG,TAU,RAD,items,family,waves,streets,nests,sites,blocks,pillars,along,project,polar,inYard,clamp,dist,wrap,rand,
  create,tick,act,save,load,emit,receiver,wait,pressure,chance,padAt,kind,settle,mods,target,
  // Поставить ходока на улицу в s метрах от её начала: для тестов и отладочного хука.
  spawn(r,kind,street,lane=0,s=0,tough=1){
    const z=born(r,kind,street,lane,false,tough);
    if(s){const p=along(streets[street],s,lane);z.x=z.px=p.x;z.y=z.py=p.y;z.s=s;}
    return z;
  },
  preview:r=>N.preview(r.seed,r.wave,r.tutorial),plan:N.plan,loot:N.loot,offers:N.offers};
})();
/* КОНЕЦ ЯДРА */
