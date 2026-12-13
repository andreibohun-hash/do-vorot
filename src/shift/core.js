/* ЯДРО */
// «До ворот. Ночная смена». Метры, ось Y на север. Отсчёт времени останавливается вместе с миром.
const Shift = (() => {
'use strict';
const CFG = {
  V:6, DT:1/60, precision:1e7, W:84, H:96, RAD:.34, SAFE:5.7, USE:2.05,
  sneak:2.25, walk:3.85, run:5.82, acceleration:14, tired:7, maxStamina:100,
  pace:{sneak:.76,walk:1.04,run:1.46}, sound:{sneak:1.05,walk:4.7,run:10.8},
  glass:13, mat:.48, door:.55, vault:1.04, push:18, pushCD:1.5, throwRange:15,
  takeTime:2.4, rushTime:.7, jarEcho:1.35, searchTime:5.5, followTime:4.8, forget:11,
  grab:2.28, crowd:4.15, struggle:1.12, chain:3.36, breath:14, combo:22, miss:11, grace:1.4,
  cue:{intro:.47,first:3.5,window:2.15,next:2.1,hold:.36,swipe:42,errors:3,linkSame:.235,quick:.665,relax:1.65,blink:.18,hit:.31,finish:1.09,miss:.72,link:.55},
  startHour:17.2, hour:78, hungry:700, thirsty:520, bleed:18,
  needs:{grace:14,period:14,hp:2},oneLife:{hungry:525,thirsty:380,grace:0,period:8,hp:5}, recover:12, tramTime:28,
  maxCarry:8, gate:{x:42,y:6.6,id:'home',name:'Убежище'}, stop:{x:42,y:86.6,id:'tram',name:'Конечная'},
  signal:{x:53.9,y:86.2,range:22,soft:11,pass:4,wake:3,close:3.6},
  map:{x:6,y:7}, barricade:4, flashT:3, seed:7471,
  listenAfter:.86, ear:8.4, expertEar:11, quickVault:.55, freeShove:3.2, jarMin:1.6, jarRadius:13.6,
  focusRange:2.35, focusSeconds:3.3, aimSpeed:.32,
  aidBait:{x:36,y:33},
  // Слышимость действий на улице. Деления шума, метры до отзыва и секунды памяти.
  attention:{step:6.1,brawl:23,flash:65,push:15,glass:34,rush:39,finish:16,vault:70,vaultSound:16,
    cap:100,warn:65,quiet:21,range:19.8,echo:6.5,haste:1.28,quickHaste:1.12,rearm:11,rest:.45,fall:8,sneak:15,
    hide:.87,wall:1.75,forget:2.35,safeSound:2.3,pursuit:13,signal:2.6,
    coverSight:1.02,quietPower:2.5,powerSound:4,failSound:24},
  // Усилие в единицах за секунду, короткий рывок и усталость после него.
  effort:{run:15.5,coffee:10,catch:1.05,again:24,breath:.46,rest:17,creep:10.4,walk:5,runningVault:17,watchers:4,underWatch:.3,
    crowd:1.37,slow:.78,stuck:.53,press:2.6,group:3,short:28,shuffle:.65,shoveTargets:2,crowdStun:1.08},
  // Сопровождение. Зазор в метрах, темп в м/с, разгон и торможение в м/с².
  escort:{gap:1.42,catchUp:5.72,accel:12,brake:17,turn:6.8,response:3.7,pace:2.25,stride:.532,fastStride:.84},
  // Сваленный ходок поднимается через floorTime секунд. До касания удар можно прервать отходом.
  groundHit:{floorTime:2.6,land:.52,rise:.69,reach:1.75,wind:.32,period:.78,cost:8,damage:4},
  // Дворы на боковых маршрутах. Центр, число жителей и радиус разброса в метрах.
  blocks:{market:[53,15,3,2.7],cafe:[12,10,4,3.8],lane:[75,35,9,5],depot:[70,88,9,5.4]},
  streetView:14,arrival:18,nightLimit:96,searchSpace:1.6,
  // Свободное место для замаха в радианах, ширина шага в толпе в метрах.
  groupFight:{arc:1.67,front:3,dense:6,radius:5,space:1.24},
  // Игровые секунды, метры района, очки сил. Обычная драка не останавливает мир.
  melee:{ready:4.85,queue:.20,windStep:.43,followStep:.70,loose:.23,stepIn:.20,
    stagger:1.55,parry:.32,finishRest:18,stepOut:.75,dashCost:11,shock:.052,
    maxAmmo:24,parts:1,repair:.46,carry:2,radial:2.86,flareStun:1.74,
    hp:{walker:4,runner:3,screamer:5,loader:10}}
};
const TAU=Math.PI*2;
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const wrap=a=>a-TAU*Math.floor((a+Math.PI)/TAU);
function rand(r){
  let n=r.rng=(r.rng+0x6d2b79f5)>>>0;
  n=Math.imul(n^n>>>15,n|1); n^=n+Math.imul(n^n>>>7,n|61);
  return ((n^n>>>14)>>>0)/4294967296;
}
const point=(x,y)=>({x,y});
function emit(r,type,data={}){
  r.events.push({...data,type,t:r.t,at:r.real,num:++r.event});
  if(r.events.length>96) r.events.splice(0,32);
}
const family={
  walker:{name:'Ходок',v:2.28,vision:9.4,ear:1.03,damage:14,turn:2.4},
  runner:{name:'Бегун',v:4.55,vision:10.5,ear:1.1,damage:12,turn:4},
  screamer:{name:'Крикун',v:1.86,vision:12,ear:1.25,damage:11,turn:2.8},
  loader:{name:'Громила',v:1.8,vision:8,ear:.94,damage:24,turn:2.1}
};
const {rooms,roomBy,inside,toMap,local,portal,at,roads,paths,bridges,bank,canal,channel,district}=District;
const room=a=>rooms.find(w=>inside(a,w));
const barriers=[], slots=[], props=[];
// lx,ly для сборки в координатах этажа. x0,y0 и угол нужны столкновениям в мире.
function block(lx,ly,w,h,kind,owner='',low=false,rot=0){
  const a=roomBy[owner],p=a?toMap(a,lx,ly):{x:lx,y:ly};
  const angle=(a?.theta||0)+rot,c=Math.cos(angle),s=Math.sin(angle),x0=p.x,y0=p.y;
  const b={x:x0-w/2,y:y0-h/2,w,h,kind,owner,low,x0,y0,lx,ly,rot,angle,c,s};
  barriers.push(b);return b;
}
function prop(x,y,w,h,kind,owner='',low=false,rot=0){
  const b=block(x,y,w,h,kind,owner,low,rot);props.push(b);return b;
}
for(const a of rooms){
  const {id,x,y,w,h,cx,cy,wx,side}=a, gap=2.54;
  const half=(w-gap)*.5,vertical=(h-gap)*.5;
  for(const s of [-1,1]){
    block(cx+s*(half+gap)*.5,y,half,.28,'wall',id);
    block(wx,cy+s*(vertical+gap)*.5,.28,vertical,'wall',id);
  }
  block(cx,y+h,w+.26,.28,'wall',id);
  block(cx-w*.5*side,cy,.28,h,'wall',id);
  block(wx,cy,.26,gap,'window',id,true);
  slots.push(block(cx,y,gap,.26,'door',id));
  // Мебель оставляет проход от каждого окна к обеим сторонам комнаты.
  if(id==='flat')prop(cx-2.6,cy+h/2-.62,2.52,.88,'writing',id,true);
  prop(cx-side*3,cy+.25,2.1,1.08,id==='flat'||id==='clinic'?'bed':'shelf',id,true);
  prop(cx+side*2.7,y+2.6,2.4,1.12,id==='cafe'?'table':'counter',id,true);
  prop(cx-side*(w/2-1),y+h-2,1.05,2,'bookcase',id);
  prop(cx+side*2.5,y+h-.72,2.94,1.12,id==='garage'||id==='power'?'tools':'bench',id,true);
}
// Насыпь на севере, гараж убежища на юге. Ограждения образуют переулки, но не закрывают квартал.
for(const v of [[42,3,11.8,.4],[36.2,4.6,.38,3.2],[47.8,4.6,.38,3.2],[37.7,6.2,3.45,.42],[46.3,6.2,3.45,.42]])prop(...v,'baseWall');
prop(42,91,3.15,6.9,'tram');
// Кромка воды блокирует движение, оставляя видимость. Ширина проёмов совпадает с настилом.
for(const b of bridges)for(const side of [-1,1]){
  block(b.x+side*(b.w*.5-.073),b.y,.24,b.length,'rail','',true);
}
const banks=[0,...bridges.flatMap(b=>[b.x-b.w*.5,b.x+b.w*.5]),CFG.W];
for(let i=0;i<banks.length-1;i+=2){
  const from=banks[i],to=banks[i+1],n=Math.ceil((to-from)/.75);
  for(let j=0;j<n;j++){
    const step=(to-from)/n,x=from+(j+.5)*step;
    block(x,bank(x),step+.008,channel,'water','',true);
  }
}
for(const [x,y,w,deg] of [
 [18.5,5.15,15,8],[66,2.4,11,-7],[3.3,17.1,7,84],[77.55,9.3,8.4,12],
 [32.5,26,8,90],[51.5,27,6.6,81],[11.3,29.67,10,9],[73.65,28.13,8,-17],
 [21.4,54.98,3.54,11],[34.4,40.5,4.2,12],[56.63,41.28,7.44,78],
 [62.22,54.1,6.2,-45],[12.5,66.17,6.1,13],[29.21,78.24,6.54,16],[57.28,74.55,8,-76],
 [10,85.5,10,8],[71.63,84.8,12,-10],[34,88.62,6.87,18],[52.3,87.6,7,-4]
])prop(x,y,w,.33,'fence','',false,deg*Math.PI/180);
const cars=[
 [36.8,14.4,.061],[50,17.1,-.132],[23,11.67,.24],[65.1,7.5,-.17],[27.06,24.3,1.61],
 [27,35.9,.05,'ambulance'],[44,34.9,-.205],[56.1,25.9,1.21],[71.8,33.6,.19],
 [29.3,50.1,1.76],[45.9,52.4,-.062],[16.4,63.96,.21],[51.96,65.94,1.35],
 [63.45,39.7,-.55],[4.12,45.21,1.56],[25.2,73.02,1.54],[51.54,79.7,1.46],[16.4,88.82,-.21],[63.7,87.07,.15]];
for(const [x,y,a,type] of cars)prop(x,y,type?5.3:4.52,2.18,type||'car','',false,a);
for(const [x,y,w,h,type] of [
 [31,13,1.5,2.8],[48.5,10,1.1,2],[36,19,1.15,.85],[46.5,19,1.5,.75,'benchPark'],[33,34,2,1.4],
 [19,34.4,1.3,2],[2.5,22.4,1.5,2],[24.5,28.6,1.3,2],[59.4,27.5,1.65,1.85],
 [38.5,41,2.6,.85,'benchPark'],[22,36.98,1.1,1.45],[6,39.7,2.9,1.4],[32.3,47,1.4,2],
 [56.8,51,1.55,2],[74,39,1.8,1.3],[34.1,59.86,1.2,2.15],[47.39,61.76,2,1.4],
 [49.3,77,1.5,1.8],[9,66,2,.8,'benchPark'],[66,66,1.3,1.4],[55,86,.95,1.6],[38.6,85,1.75,1.2]
])prop(x,y,w,h,type||'bin','',type==='benchPark');
const shadows=[[32.9,10,2],[47.5,13,1.55],[33,20,1.3],[51,22,1.4],[31,31,2],[48.3,32.4,1.8],[22,31.7,1.8],[10,37,2],[30,40.5,2.1],[54,41,2.15],[26.41,47.51,1.35],[13.2,37.57,1.6],[31.8,52.74,1.6],[42,52.65,1.4],[58,54,1.7],[73,58.9,1.6],[54,67,2],[30.27,62.24,1.21],[26,68,1.7],[38.5,59.56,1.4],[21,82.4,1.4],[38,83.5,1.5],[51,82.3,2],[72,83.6,1.6]];
const shards=[[39.1,16.9,1.45],[49.9,24,1.2],[23.05,34.06,1.25],[34,37,1.5],[52.6,28,1.3],[21.5,39.1,1.24],[44,37.57,1.45],[15,54.1,1.31],[64.2,35.6,1.7],[71,66.1,1.24],[16,65.1,1.25],[42,65.5,1.7],[65.1,78,1.3],[37,88,1.7]];
function field(a,marks){ return marks.findIndex(([x,y,d])=>(a.x-x)**2+(a.y-y)**2<d*d); }
const map={rooms,roomBy,barriers,slots,props,cars,shadows,shards,roads,paths,canal,channel,bridges};
// Статическая сетка для проверок видимости, препятствий и поиска пути.
const U=5, cols=1+Math.ceil(CFG.W/U), bins=Array.from({length:cols*(2+Math.ceil(CFG.H/U))},()=>[]);
for(const b of barriers){
  const dx=Math.abs(b.c)*b.w*.5+Math.abs(b.s)*b.h*.5+(b.angle?.41:0);
  const dy=Math.abs(b.s)*b.w*.5+Math.abs(b.c)*b.h*.5+(b.angle?.41:0);
  for(let y=Math.max(0,Math.floor((b.y0-dy)/U));y<=Math.floor((b.y0+dy)/U);y++)
    for(let x=Math.max(0,Math.floor((b.x0-dx)/U));x<=Math.floor((b.x0+dx)/U);x++)bins[x+y*cols].push(b);
}
function blocked(x,y,b,pad){
  const dx=x-b.x0,dy=y-b.y0;
  return b.angle?Math.abs(dx*b.c+dy*b.s)<b.w/2+pad&&Math.abs(dy*b.c-dx*b.s)<b.h/2+pad:
    Math.abs(dx)<b.w/2+pad&&Math.abs(dy)<b.h/2+pad;
}
function closed(r,b,pass){return b.kind!=='door'||(!pass&&!r.doors[b.owner].open);}
function near(x,y,rad){return bins[Math.floor(x/U)+cols*Math.floor(y/U)]||[];}
function free(r,x,y,pad=CFG.RAD,pass=false){
  if(x<pad+.3||y<pad+.3||x>CFG.W-pad-.3||y>CFG.H-pad-.3)return false;
  for(let j=Math.floor((y-pad)/U);j<=Math.floor((y+pad)/U);j++)
    for(let i=Math.floor((x-pad)/U);i<=Math.floor((x+pad)/U);i++)
      for(const b of bins[j*cols+i]){
        if(blocked(x,y,b,pad)&&closed(r,b,pass))return false;
      }
  return true;
}
function intersects(a,z,b,pad=0){
  let x0=a.x,y0=a.y,x1=z.x,y1=z.y,x=b.x-pad,y=b.y-pad;
  if(b.angle){
    const u=x0-b.x0,v=y0-b.y0,l=x1-b.x0,t=y1-b.y0;
    x0=u*b.c+v*b.s;y0=v*b.c-u*b.s;x1=l*b.c+t*b.s;y1=t*b.c-l*b.s;
    x=-b.w/2-pad;y=-b.h/2-pad;
  }
  const X=x+b.w+2*pad,Y=y+b.h+2*pad;
  if((x0<=x&&x1<=x)||(x0>=X&&x1>=X)||(y0<=y&&y1<=y)||(y0>=Y&&y1>=Y))return false;
  const dx=x1-x0,dy=y1-y0;
  if(!dx||!dy)return true;
  const u=(x-x0)/dx,U=(X-x0)/dx,v=(y-y0)/dy,V=(Y-y0)/dy;
  return Math.max(Math.min(u,U),Math.min(v,V),0)<=Math.min(Math.max(u,U),Math.max(v,V),1);
}
function trace(r,a,z,pad=0,pass=false,sight=false){
  const j0=Math.max(0,Math.floor((Math.min(a.y,z.y)-pad)/U)),j1=Math.floor((Math.max(a.y,z.y)+pad)/U);
  const x0=Math.max(0,Math.floor((Math.min(a.x,z.x)-pad)/U)),x1=Math.floor((Math.max(a.x,z.x)+pad)/U);
  for(let j=j0;j<=j1;j++)for(let i=x0;i<=x1;i++)for(const b of bins[j*cols+i]||[])
    if(!(sight&&b.low)&&closed(r,b,pass)&&intersects(a,z,b,pad))return b;
  return null;
}
const see=(r,a,b)=>!trace(r,a,b,0,false,true);
const clear=(r,a,b,rad=CFG.RAD,pass=false)=>!trace(r,a,b,rad,pass);
function slide(r,a,dx,dy,pad=CFG.RAD){
  // Разные версии движка округляют sin и cos по-разному. При десятках
  // столкновений разница нарастает. Ограничиваем точность шага ДО проверки стены.
  const scale=CFG.precision;
  dx=Math.round(dx*scale)/scale;dy=Math.round(dy*scale)/scale;
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.18)),x=dx/n,y=dy/n;
  let m=false;
  for(let i=0;i<n;i++){
    if(free(r,a.x+x,a.y+y,pad)){a.x+=x;a.y+=y;m=true;continue;}
    const b=trace(r,a,{x:a.x+x,y:a.y+y},pad);
    if(b?.angle){
      // Скольжение вдоль стены в её пространстве, иначе у поворота стопорится прямой шаг.
      const rail=Math.abs((a.y-b.y0)*b.c-(a.x-b.x0)*b.s)>=b.h*.5+pad;
      const tx=rail?b.c:-b.s,ty=rail?b.s:b.c,s=x*tx+y*ty;
      if(Math.abs(s)>1e-6&&free(r,a.x+tx*s,a.y+ty*s,pad)){a.x+=tx*s;a.y+=ty*s;m=true;continue;}
    }
    if(x&&free(r,a.x+x,a.y,pad)){a.x+=x;m=true;}
    if(y&&free(r,a.x,a.y+y,pad)){a.y+=y;m=true;}
  }
  return m;
}
// A* по метровой сетке с сокращением углов только по свободной прямой.
const stride=CFG.W+1, N=stride*(CFG.H+1);
const heap=[], mark=new Int32Array(N), done=new Int32Array(N), cost=new Float64Array(N), parent=new Int32Array(N);
let iteration=0;
function push(q,s){
  let i=heap.length;
  while(i>0){const k=(i-1)>>1;if(heap[k].s<=s)break;heap[i]=heap[k];i=k;}
  heap[i]={q,s};
}
function pop(){
  const q=heap[0].q,t=heap.pop();let i=0;
  if(heap.length){
    while(2*i+1<heap.length){
      let j=2*i+1;
      if(j+1<heap.length&&heap[j+1].s<heap[j].s)j++;
      if(heap[j].s>=t.s)break;
      heap[i]=heap[j];i=j;
    }
    heap[i]=t;
  }
  return q;
}
// Для тихого маршрута край осколков учитывается и на диагоналях, и при сокращении углов.
function across(a,b,zones){
  if(!zones)return false;
  for(const [x,y,d] of zones){
    if(x+d<Math.min(a.x,b.x)||x-d>Math.max(a.x,b.x)||y+d<Math.min(a.y,b.y)||y-d>Math.max(a.y,b.y))continue;
    const dx=b.x-a.x,dy=b.y-a.y;
    const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1));
    if((a.x+dx*t-x)**2+(a.y+dy*t-y)**2<d*d)return true;
  }
  return false;
}
function route(r,a,b,pad=CFG.RAD,pass=false,zones=null){
  if(!free(r,b.x,b.y,pad,pass))return [];
  const can=(u,v)=>clear(r,u,v,pad,pass)&&!across(u,v,zones);
  if(can(a,b))return [point(b.x,b.y)];
  if(!pass){
    for(const obj of [a,b]){const k=room(obj);if(k&&!r.doors[k.id].open&&!inside(obj===a?b:a,k))return [];}
  }
  iteration++;heap.length=0;
  const start=point(Math.round(a.x),Math.round(a.y)),end=point(Math.round(b.x),Math.round(b.y));
  for(let y=start.y-1;y<=start.y+1;y++)for(let x=start.x-1;x<=start.x+1;x++){
    if(!free(r,x,y,pad,pass)||!can(a,{x,y}))continue;
    const q=x+y*stride;mark[q]=iteration;cost[q]=Math.hypot(x-a.x,y-a.y);parent[q]=-1;
    push(q,cost[q]+Math.hypot(b.x-x,b.y-y));
  }
  while(heap.length){
    const q=pop();if(done[q]===iteration)continue;
    done[q]=iteration;
    const x=q%stride,y=(q/stride)|0,m={x,y};
    if(Math.abs(x-end.x)<=1&&Math.abs(y-end.y)<=1&&can(m,b)){
      const path=[point(b.x,b.y)];let n=q;
      while(n!==-1){
        const prev=parent[n],p=prev===-1?a:point(prev%stride,Math.floor(prev/stride));
        if(!can(p,path[path.length-1]))path.push(point(n%stride,Math.floor(n/stride)));
        n=prev;
      }
      return path.reverse();
    }
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const u=x+i,v=y+j,n=u+v*stride;
      if(!(i||j)||done[n]===iteration)continue;
      const d=cost[q]+(i&&j?Math.SQRT2:1);
      if(mark[n]===iteration&&cost[n]<=d)continue;
      if(!free(r,u,v,pad,pass)||!can(m,{x:u,y:v}))continue;
      mark[n]=iteration;parent[n]=q;cost[n]=d;
      const X=Math.abs(b.x-u),Y=Math.abs(b.y-v);
      push(n,d+Math.max(X,Y)+.4142*Math.min(X,Y));
    }
  }
  return [];
}

// Пригодившиеся в вылазке предметы. Сюжетные находки всегда помещаются на пояс.
const item={
  battery:{name:'Аккумулятор',key:true,desc:'Питание для рации в убежище.'},
  kit:{name:'Сумка врача',key:true,desc:'Красный крест на ремне. Марта ждёт в аптеке.'},
  fuse:{name:'Плавкая вставка',key:true,desc:'Вернёт ток на трамвайную линию.'},
  key:{name:'Ключ от кабины',key:true,desc:'Открывает последний вагон.'},
  ammo:{name:'Заряды',desc:'Для сигнальника. На поясе, места в сумке не занимают.'},
  water:{name:'Вода',desc:'Утоляет жажду на 48 ед.',use:true},
  ration:{name:'Консервы',desc:'Сытность +42, здоровье +5.',use:true},
  band:{name:'Бинт',desc:'Останавливает кровь, здоровье +24.',use:true},
  jar:{name:'Пустая банка',desc:'Брось подальше, чтобы отвлечь ходоков.'},
  rag:{name:'Ткань',desc:'Можно сделать бинт или сшить сумку.'},
  parts:{name:'Детали',desc:'Для улучшений в убежище.'},
  plank:{name:'Доска',desc:'Можно укрепить закрытую дверь изнутри.'},
  pills:{name:'Лекарства',desc:'Здоровье +45, снимают хромоту.',use:true},
  coffee:{name:'Кофе',desc:'Возвращает выносливость и бодрит на час.',use:true}
};
const notes={
  diary:['В клеточку','Вчера учитель обещал забрать класс. Машина пришла без него. Если есть еда, проверьте школу.'],
  stub:['Билет № 014','Папа, я оставила ключ от кабины в нашей квартире. Седьмая, напротив путей. Не жди меня на кольце.'],
  order:['Накладная','Подстанция встала. Вставки отдал Витьке в автосервис. Одну оставил в ячейке на почте.'],
  photo:['Фото на память','На обороте детским почерком выведено «свет в окнах значит дома». В кадре — этот же двор, ещё без заборов.'],
  chart:['История болезни','Больше всего помогает тишина. В дождь удаётся переходить улицу почти не прячась. Звук стекла всё равно выдаёт.'],
  card:['Бумажный журавлик','Из-под крыла тянется нитка. «Если снова поедет трамвай, увидимся у ворот».']
};
function spot(id,u,v){const p=at(id,u,v);return [p.x,p.y];}
// Место обыска у самого предмета. Нельзя поставить героя на кузов или внутрь киоска.
// Те же координаты и направление кузова используются при сборке сцены.
const sites={},siteByProp=new Map();
const carAngle=(o,i)=>o.rot+(i%3===1?Math.PI:0);
function streetSite(id,name,kind,o,yaw,stand,label){
  const at=([u,v,z])=>({x:o.x0+u*Math.cos(yaw)-v*Math.sin(yaw),y:o.y0+v*Math.cos(yaw)+u*Math.sin(yaw),z});
  // К подножке скорой подходим прямо с тротуара, без поворота вдоль борта.
  const a=kind==='ambulance'?{x:o.x0,y:o.y0-1.8}:at(stand);
  const l={id,name,o,kind,x:a.x,y:a.y,pin:at(label)};
  sites[id]=l;siteByProp.set(o,l);
}
function inCar(id,name,n,side=false){
  const [x,y]=cars[n],o=props.find(a=>a.x0===x&&a.y0===y);
  const aid=id==='ambulance';
  streetSite(id,name,aid?'ambulance':side?'hood':'trunk',o,carAngle(o,n),
    aid?null:[side?2.99:-2.99,-.48],aid?[-.35,-1.21,1.52]:[side?1.92:-1.92,-.27,1.91]);
}
function byStand(id,name,kind,x,y,side=false){
  const o=props.find(a=>a.x0===x&&a.y0===y);
  streetSite(id,name,kind,o,0,side?[-o.w/2-.68,0]:[0,-o.h/2-.62],side?[-o.w/2,0,2.1]:[0,-o.h/2,2.1]);
}
byStand('lobby','Приём одежды','donate',24.5,28.6);
byStand('alley','Тележка разносчика','cart',59.4,27.5);
byStand('kiosk','Автомат с напитками','drinks',34.1,59.86,true);
byStand('locker2','Щиток у моста','service',56.8,51);
byStand('siding','Касса на конечной','tickets',38.6,85);
inCar('car','Багажник у ворот',0);
inCar('loading','Багажник у магазина',1);
inCar('ambulance','Скорая помощь',5);
inCar('van','Под капотом',10,true);
inCar('depot','Машина дежурного',18);
inCar('west','Утренний развоз',2);
inCar('east','Утренний развоз',3);
function siteOf(a){return a&&sites[a.delivery?a.side||(a.x<42?'west':'east'):a.id];}
function streetLoot(id,goods,note){
  const {name,x,y}=sites[id];return [id,name,x,y,goods,note];
}
// Координата добычи задаёт свободный подход. Модель стоит на поверхности,
// доступной и с другой стороны прилавка. На план комнаты опираются и правила, и вид.
const counters={
  battery:{...at('shop',2.39,.25),base:1.188,z:2.24,angle:roomBy.shop.theta},
  key:{...at('flat',-2.6,roomBy.flat.h/2-.64),base:1.036,z:1.79,angle:roomBy.flat.theta}
};
function indoor(a){return a&&counters[a.id];}
function alignSites(r){
  // В 0.6 у дальней стены квартиры можно было сохранить смену или оставить
  // сумку. Сдвигаем только попавших в новый стол, вдоль его короткой стороны.
  if(!r.street){
    const desk=props.find(o=>o.kind==='writing'),flat=roomBy.flat;
    for(const a of [r.hero,...r.zombies,...Object.values(r.survivors),...r.loot.filter(l=>l.dropped)]){
      if(!blocked(a.x,a.y,desk,CFG.RAD))continue;
      const front=toMap(flat,local(flat,a).x,desk.ly-desk.h*.5-CFG.RAD-.04);
      Object.assign(a,{x:front.x,y:front.y});
      if(a.path)a.path=null;
      if(a.dropped&&r.pin?.id===a.id)Object.assign(r.pin,front);
    }
  }
  for(const a of r.loot){
    const l=siteOf(a);
    if(!l){
      const def=lootSites.find(v=>v[0]===a.id);
      if(def)a.name=def[1];
      if(r.pin?.id===a.id)r.pin.name=a.name;
      continue;
    }
    if(a.delivery)a.side=l.id;
    Object.assign(a,{name:l.name,x:l.x,y:l.y});
    if(r.pin?.id===a.id)Object.assign(r.pin,{x:l.x,y:l.y,name:l.name});
  }
}
const lootSites=[
 ['battery','Прилавок с фруктами',43.2,27.7,{battery:1,water:1},'order'],
 ['cold','Сумка-холодильник',37.1,27.8,{ration:2,water:1}],['crate','У входа',46.45,22.2,{rag:2,jar:1}],
 ['coffee','Кофейня',...spot('cafe',3.3,2.4),{coffee:2,ration:1},'diary'],['kitchen','Кухня',...spot('cafe',-4.9,-1.4),{water:2,ration:2,jar:1}],
 streetLoot('lobby',{rag:3}),
 streetLoot('car',{band:1,jar:1}),streetLoot('loading',{parts:1,plank:3,jar:1}),
 ['garage','Инструменты мастера',...spot('garage',1,3.5),{fuse:1,parts:2},'photo'],['hose','Запас деталей',...spot('garage',-5.2,0.9),{parts:2,plank:2}],
 streetLoot('ambulance',{kit:1,band:2},'chart'),
 ['firstaid','Аптечка',...spot('clinic',-5,-1.9),{pills:2,band:1}],['back','Чистое бельё',...spot('clinic',5.5,3.4),{rag:2,band:1}],
 ['parcel','Ячейка 15',...spot('post',-4.7,2.8),{fuse:1,parts:1},'stub'],['mail','Почта у входа',...spot('post',2.3,-3.6),{coffee:1,jar:2}],
 ['linen','Корзина',...spot('laundry',-5,1.5),{rag:3,band:1}],['spout','Синий бак',...spot('laundry',4.45,3),{water:3,jar:1}],
 streetLoot('alley',{water:1,ration:1,jar:2}),
 streetLoot('kiosk',{coffee:1,water:1}),
 ['locker','Раздевалка',...spot('school',6.3,3),{rag:2,band:1},'card'],['canteen','Столовая',...spot('school',-5.5,-2.4),{ration:2,water:2}],
 ['key','Письменный стол',...spot('flat',-2.6,3.6),{key:1,coffee:1},'photo'],['box','Банки у окна',...spot('flat',5.3,0.9),{jar:2,rag:1}],
 ['spares','Склад',...spot('power',-4.9,0.8),{parts:2,plank:1}],streetLoot('depot',{water:1,band:2}),
 streetLoot('locker2',{parts:1,rag:1}),streetLoot('van',{parts:2,rag:1}),
 streetLoot('siding',{band:1,plank:2,parts:1})
];
const cast=[
 [42.15,14.4,90],[29,19,75],[56,20,140],[11,11.4,130],[24.8,22,10],[22,27,178],
 [61,16,180,'runner'],[64.5,23,85],[70,26,250],[58,29,60],[80.5,16.3,45],
 [35,31.9,170],[43,34.1,180],[47,34.2,115,'runner'],[29.4,39,180],[13.1,32.2,197],
 [20.4,37.6,176],[8,36.1,150],[7,42.1,220],[2.5,46,170],[17.45,54.65,131,'runner'],
 [32.5,51.25,44],[45.7,38,120,'screamer'],[45.3,51,250],[50.7,44,55],[59,43,265],
 [70,40.5,350],[65.1,50.6,120],[74.1,46,160],[79.2,50,160,'runner'],
 [42,58,25],[32.64,52.52,120,'loader'],[21.5,60.9,60],[23.6,61.1,100],[8,60,195,'runner'],
 [40,63.4,235],[44,64.7,70],[45.7,64.9,60],[23.88,62.2,335],[11.3,66.8,140],
 [17,69.3,295],[22.7,69,250],[18,82.6,210],[35,75,90],[38.8,71.8,55],
 [50.5,71,180,'runner'],[53,75.2,140],[51.8,82.9,320],[36.3,83,115,'loader'],
 [63,55.9,25],[67.7,61.3,180,'runner'],[72,63,110],[62,66.4,165,'screamer'],
 [69,65.4,135],[71,66.5,180],[73.27,73.75,65],[77.77,83.5,35,'loader'],[80,73.2,250],
 [23.8,84.2,30],[29.5,86.2,10],[33.5,89.3,235],[44.2,89.9,90],[49.8,89.2,220],
 [55.6,85.3,120,'runner'],[67,84.8,160],[75.2,83.5,130]];
const fixtures={
  clinic:{id:'marta',...at('clinic',.8,3),name:'Марта'}, teacher:{id:'teacher',...at('school',-.5,3.2),name:'Лев'},
  power:{id:'switch',...at('power',-1.2,3.1),name:'Рубильник'}
};
function spawn(r,kind,x,y,a,patrol=false){
  const z={id:++r.uid,kind,hp:CFG.melee.hp[kind],max:CFG.melee.hp[kind],x,y,a,ox:x,oy:y,oa:a,pace:1,patrol,phase:rand(r)*TAU,
    state:'idle',sense:0,seen:-20,heard:-20,facing:a,tx:x,ty:y,next:1+3*rand(r),step:0,
    turnAt:0,cv:0,alert:0,lost:0,wind:0,attack:0,stun:0,shout:0,hit:-10,down:-1,run:0};
  r.zombies.push(z);return z;
}
function create(seed=CFG.seed,options={}){
  const r={v:CFG.V,seed:seed>>>0,rng:seed>>>0,uid:0,cycle:options.cycle||1,
    t:0,real:0,clock:CFG.startHour,events:[],event:0,phase:'play',settings:{slow:false,calm:false,mute:false,vibrate:true,hard:false,...options.settings},
    hero:{x:42,y:9.3,a:Math.PI/2,vx:0,vy:0,step:0,gait:'sneak',hp:100,energy:100,food:83,water:86,
      hurt:-5,immune:0,push:-9,threw:-10,bleed:0,coffee:0,foot:0,still:0,noise:0,hidden:false,glass:-1},
    flags:{},up:{},stored:{},bag:{band:1,jar:2},belt:{},notes:[],journal:[],visited:{},pin:null,approach:'door',unlockAll:false,
    doors:Object.fromEntries(rooms.map(h=>[h.id,{open:false,hits:0,boards:0,broken:false,at:-10}])),
    survivors:{marta:{...fixtures.clinic,state:'wait'},teacher:{...fixtures.teacher,state:'wait'}},
    loot:lootSites.map(([id,name,x,y,goods,note])=>({id,name,x,y,goods:{...goods},note:note||null,open:false})),
    zombies:[],alarms:[],sound:[],trick:null,task:null,fight:null,browse:null,stats:{quiet:0,kills:0,hits:0,pairs:0,miss:0,loss:0,trips:0,search:0,meters:0,breaks:0,throw:0,undetected:0,alarms:0},
    nextWave:0,tram:null,weather:'dusk',saveId:0};
  for(let i=0;i<cast.length;i++){
    const [x,y,a,k]=cast[i];
    let px=x,py=y;
    if(i>0)for(let it=0;it<10;it++){
      const d=.75+Math.floor(it/4)*1.3;
      const X=x+(rand(r)*2-1)*d,Y=y+(rand(r)*2-1)*d;
      if(free(r,X,Y,.41)&&room({x:X,y:Y})===room({x,y})){px=X;py=Y;break;}
    }
    if(!free(r,px,py,.4))continue;
    spawn(r,k||'walker',px,py,i===0?a*Math.PI/180:a*Math.PI/180+rand(r)*.62-.31,i>0&&i%3===0&&!room({x,y}));
  }
  populateBlocks(r,[r.hero],8.1);
  Shift.initArms(r);Shift.initStreet(r);
  return r;
}
// Каждая группа получает свою последовательность, чтобы её размещение не влияло на патрули.
function populateBlocks(r,protectedPeople,minDistance){
  if(r.populatedBlocks)return;
  const saved=r.rng;
  const occupied=new Set(r.zombies.map(z=>z.group));
  let roomLeft=CFG.nightLimit-r.zombies.filter(z=>z.down<0).length;
  for(const [group,[cx,cy,count,radius]] of Object.entries(CFG.blocks)){
    if(occupied.has(group))continue;
    r.rng=(r.seed^Math.imul(Math.floor(cx*37+cy*127),0x9e3779b9))>>>0;
    let placed=0;
    for(let i=0;i<count*24&&placed<count&&roomLeft>0;i++){
      const a=rand(r)*TAU,d=radius*Math.sqrt(rand(r)),x=cx+d*Math.cos(a),y=cy+d*Math.sin(a);
      const p={x,y};
      if(!free(r,x,y,.43)||room(p)||protectedPeople.some(person=>dist(person,p)<minDistance)||r.zombies.some(z=>dist(z,p)<1.12))continue;
      spawn(r,'walker',x,y,rand(r)*TAU).group=group;placed++;roomLeft--;
    }
  }
  r.rng=saved;r.populatedBlocks=true;
}
function goal(r){
  return Shift.story?Shift.story(r):{target:r.loot[0]};
}
function interactDoor(r,h,cmd){
  const a=roomBy[cmd.id],d=a&&r.doors[a.id];
  if(!a||!d||d.broken||d.boards>0||dist(h,a.door)>CFG.USE||Math.abs(local(a,h).x-a.cx)>1.95)return false;
  const b=slots.find(b=>b.owner===a.id);
  if(d.open&&[h,...r.zombies,...Object.values(r.survivors)].some(t=>t.down!==undefined&&t.down>=0?false:blocked(t.x,t.y,b,.37)))return false;
  d.open=!d.open; d.at=r.t;
  emit(r,'door',{...a.door,open:d.open});
  Shift.noise?.(r,a.door,h.gait==='sneak'?2:5,'door');return true;
}
function vault(r,h,id){
  const a=roomBy[id];
  if(!a||dist(h,a.win)>CFG.USE||h.energy<6)return false;
  const dest=portal(a,true,!inside(h,a),1.08);
  if(!free(r,dest.x,dest.y))return false;
  const loud=h.restAt>r.t,quick=r.trick==='vault',quiet=quick&&!loud&&h.gait==='sneak';
  r.task={kind:'vault',at:r.t,duration:quick?CFG.quickVault:CFG.vault,id,x:h.x,y:h.y,to:dest,loud};
  h.vx=h.vy=0;h.a=angle(h,dest);h.energy=Math.max(0,h.energy-(loud?CFG.effort.runningVault:6));
  emit(r,'vault',{...a.win,quiet,loud});
  if(!quiet)Shift.noise(r,h,loud?CFG.attention.vaultSound:h.gait==='sneak'?3.8:9,'vault');
  return true;
}
function act(r,c){
  if(!c||!c.type)return false;
  if(r.fight)return Shift.fightAct(r,c);
  const handled=Shift.armCommand(r,c);if(handled!==undefined)return handled;
  if(r.hero.swing&&!['gait','cancel','approach','mark'].includes(c.type))return false;
  if(r.phase==='play'&&!r.task){
    if(c.type==='door')return interactDoor(r,r.hero,c);
    if(c.type==='vault')return vault(r,r.hero,c.id);
    if(c.type==='gait'&&CFG.pace[c.mode]){
      if(c.mode==='run'&&Shift.outOfBreath(r))return false;
      r.hero.gait=c.mode;emit(r,'gait',{mode:c.mode});return true;
    }
    if(Shift.action&&Shift.action(r,c))return true;
  }
  return Shift.manage?Shift.manage(r,c):false;
}
function stepHero(r,inp){
  const h=r.hero,dt=CFG.DT;let x=inp.x||0,y=inp.y||0;
  let len=Math.hypot(x,y);
  if(!Number.isFinite(len)){len=0;x=y=0;}
  if(len>1){x/=len;y/=len;}
  const cost=CFG.effort;
  if(h.gait==='run'&&h.energy<=1){h.gait='walk';h.tiredUntil=r.t+cost.catch;emit(r,'tired');}
  const swing=h.swing,moveScale=swing?(swing.hit?CFG.melee.followStep:CFG.melee.windStep):1;
  const traffic=len>.01?Shift.crowding(r,x,y):1;
  const sp=traffic*moveScale*CFG[h.gait]*(h.hp<29?.78:1)*(h.gait==='sneak'&&r.up.sole?1.18:1);
  const a=1-Math.exp(-CFG.acceleration*dt);
  h.vx+=(x*sp-h.vx)*a;h.vy+=(y*sp-h.vy)*a;
  const x0=h.x,y0=h.y;
  if(Math.abs(h.vx)+Math.abs(h.vy)>.006)slide(r,h,h.vx*dt,h.vy*dt);
  const d=Math.hypot(h.x-x0,h.y-y0);
  h.still=d>.001?0:h.still+dt;
  if(swing)h.a+=wrap(swing.a-h.a)*.45;
  else if(len>.01)h.a+=wrap(Math.atan2(y,x)-h.a)*.29;
  h.step+=d*(h.gait==='sneak'?4.5:h.gait==='run'?2.9:3.58);r.stats.meters+=d;
  h.hidden=h.gait==='sneak'&&field(h,shadows)>=0;
  h.light=!!r.flags.power&&Math.abs(h.x-42)<3;
  h.foot+=d;
  const g=field(h,shards);
  if(g>=0&&g!==h.glass&&d>.001)Shift.noise?.(r,h,r.up.sole&&h.gait==='sneak'?2:CFG.glass,'glass');
  h.glass=g;
  if(h.foot>=CFG.pace[h.gait]){
    h.foot=0;
    const rad=CFG.sound[h.gait]*(r.weather==='rain'?.72:1)*(r.up.sole?.76:1);
    Shift.noise?.(r,h,rad,'step');
  }
  const sprint=h.gait==='run'&&d>.002;
  if(sprint)h.restAt=r.t+cost.breath;
  if(!swing){
    // Сбросить темп на виду у стаи недостаточно. За углом и при остановке
    // восстанавливаем обычное дыхание. Против одного или двух всё как прежде.
    const moving=(h.gait==='sneak'?cost.creep:cost.walk)*(h.energy>=CFG.melee.dashCost&&r.street.eyes>=cost.watchers?cost.underWatch:1);
    const recovery=h.still>.22?cost.rest:moving;
    const gain=sprint?-(h.coffee>r.t?cost.coffee:cost.run):r.t<(h.restAt||0)?0:recovery;
    h.energy=clamp(h.energy+dt*gain,0,100);
  }
  if(h.tiredUntil&&!Shift.outOfBreath(r)){h.tiredUntil=0;emit(r,'rested');}
}
function tick(r,inp={}){
  const dt=CFG.DT;
  if(r.phase==='fight'){r.real+=dt;Shift.fightTick(r);return;}
  if(r.phase!=='play')return;
  r.real+=dt;r.t+=dt;r.clock+=dt/CFG.hour;
  const h=r.hero;h.noise=Math.max(0,h.noise-dt*6.4);
  if(r.task?.kind==='vault'){
    const a=r.task,k=clamp((r.t-a.at)/a.duration),t=k*k*(3-2*k);
    h.x=a.x+(a.to.x-a.x)*t;h.y=a.y+(a.to.y-a.y)*t;
    if(k>=1)r.task=null;
  } else {
    if(r.task&&(Math.hypot(inp.x||0,inp.y||0)>.2)){emit(r,'cancel',{id:r.task.id});r.task=null;}
    if(!r.task)stepHero(r,inp);
  }
  Shift.brawlTick(r,inp);
  Shift.people?.(r);
  if(r.phase==='play'){Shift.streetTick(r);Shift.life?.(r);}
  // Защита от второго ранения не даёт обыскивать вещи сквозь толпу.
  if(r.phase==='play'&&r.task?.kind==='search'&&Shift.pinned(r)){
    emit(r,'crowded',{id:r.task.id});r.task=null;
  }
  if(r.phase==='play'&&r.task&&r.task.kind!=='vault'&&r.t-r.task.at+1e-8>=r.task.duration)Shift.complete(r);
}
return {CFG,map,sites,siteByProp,siteOf,indoor,alignSites,carAngle,rooms,roomBy,toMap,local,portal,bank,district,item,notes,fixtures,family,TAU,rand,clamp,dist,angle,wrap,point,inside,field,room,across,
  free,see,clear,trace,route,slide,intersects,create,populateBlocks,goal,emit,spawn,act,tick};
})();
/* КОНЕЦ ЯДРА */
