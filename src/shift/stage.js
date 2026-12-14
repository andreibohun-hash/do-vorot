// Постановка схватки. Два скелета, одно игровое время. Подъезд камеры, остановка для касания,
// перенос веса, контакт, падение и возвращение. Никаких проверок победы в отрисовке.
const Stage=(()=>{
'use strict';
const {clamp,wrap,CFG}=Shift;
// Настройка ОС может поменяться во время смены. Хранимый выбор игрока остаётся прежним.
const systemMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const reduced=settings=>!!(settings?.calm||systemMotion?.matches);
const smooth=k=>(k=clamp(k),k*k*(3-2*k));
const arc=k=>Math.sin(Math.PI*clamp(k)),lerp=(a,b,k)=>a+(b-a)*k;
function mix(a,b,k){
  const q={};
  for(const p in a)q[p]=lerp(a[p],b[p]||0,k);
  for(const p in b)if(!(p in q))q[p]=b[p]*k;
  return q;
}
function pose(keys,v){
  let j=0;while(j<keys.length-2&&keys[j+1][0]<v)j++;
  const [a,A]=keys[j],[b,B]=keys[j+1];return mix(A,B,smooth((v-a)/(b-a)));
}
const ready={ll:.88,lf:.68,rl:.68,rf:.79,sy:-.32,st:.23,cr:.39,sx:.18,hx:-.12},
      flinch={rl:1,rf:1.35,ro:.24,ll:1.12,lo:.33,lf:1.2,cr:.58,sx:-.19,hx:-.24,sy:-.18,st:-.29},
      enemy={ll:.94,lo:.18,rl:1.07,rf:.08,sy:.17,cr:.26,sx:.22,hx:-.16},
      dazed={ll:.45,lo:.87,lf:.43,rl:.66,ro:.83,rf:.29,sy:.36,sx:-.38,hx:-.57,hz:.28,cr:.41,lth:-.4,lk:.5};
// Позы актёров на отметках захвата, размаха, контакта и доводки. Поворот таза и шаг независимы от корня.
const clips={
  turn:[
    {ll:1.18,ly:-.08,lf:.21,rl:1.26,ry:.2,rf:.17,sx:.27,sy:.08,cr:.52,st:.25,hx:-.17},
    {ll:1.53,lf:.77,ly:-.35,rl:1.34,rf:.66,ry:.35,sx:.06,cr:.33,st:.24,sy:-.47,hy:-.17},
    {ll:.92,lf:.91,ly:-.5,rl:.9,rf:.69,ry:.85,sx:.46,sy:.83,cr:.7,st:.38,hy:.35,hx:-.14},
    {ll:.58,lf:.21,ly:-.02,rl:.55,rf:.37,ry:.65,sx:.59,sy:1.18,cr:.87,st:.4,hy:.61,hx:.09}
  ],
  sweep:[
    {ll:.89,lf:.64,rl:.56,ro:.18,rf:.7,sy:-.68,sx:.2,st:.38,cr:.58},
    {ll:.99,lf:.93,rl:.21,ro:.54,rf:.53,sy:-.81,hy:-.54,sx:.48,cr:.91,st:.38,rth:.32,rk:.47},
    {ll:.45,lo:.64,rl:1.22,ry:.26,rf:.22,sy:.9,hy:1,sx:.36,cr:.44,rth:-1.14,rk:-.22,rout:.35,st:-.19},
    {ll:.18,lo:1.04,rl:1.04,ry:.86,rf:.17,sy:1.1,hy:.62,sx:.32,cr:.95,st:-.43,lth:.36,lk:.28}
  ],
  counter:[
    {ll:1.37,ly:-.28,lf:.32,rl:.57,ro:.33,rf:1.47,sy:-.74,sx:.06,sz:-.14,cr:.44,st:.27},
    {ll:1.26,ly:-.41,lf:.44,rl:.35,ro:1.06,rf:1.64,sy:-1.15,hy:-.55,sz:.26,sx:.22,cr:.66,st:.46},
    {ll:.63,lo:.42,lf:1.13,rl:1.39,ro:.18,rf:.06,ry:.25,sy:.65,hy:.32,sx:.23,cr:.12,st:.32,hx:-.12},
    {ll:.18,lo:.7,lf:.72,rl:1.02,ro:.12,rf:.38,ry:.86,sy:1.13,sx:.44,cr:.48,st:-.39,hy:.57}
  ],
  toss:[
    {ll:1.3,ly:-.18,lf:.6,rl:1.28,ry:.16,rf:.46,sy:.12,cr:.55,sx:.18,st:.23},
    {ll:1.55,ly:-.47,lf:1.06,rl:1.51,ry:.46,rf:.88,sy:1.02,hy:.91,cr:1.37,sx:.44,st:-.34,sz:-.24},
    {ll:1.91,ly:-.59,lf:.36,rl:1.86,ry:.12,rf:.41,sy:.84,hy:1.25,cr:.3,sx:.8,st:.15,sz:.29,hx:-.42},
    {ll:.45,lo:.23,rl:.44,ry:.35,sy:.4,hy:.58,sx:.99,cr:1.04,st:.34,hx:-.36}
  ],
  cross:[
    {ll:.88,lf:.63,lo:.38,rl:1.15,rf:.97,sy:.41,st:.1,cr:.34},
    {ll:.42,lf:.33,lo:.91,rl:.95,rf:.89,sy:.95,hy:1.44,cr:.18,lth:-1.24,lk:1.45,lout:.39,sz:.24},
    {ll:.24,lf:.41,lo:1.1,rl:.7,ro:.71,rf:.58,sy:-.28,hy:-.62,lth:-1.52,lk:.2,lout:.27,sz:.26,sx:-.4,hx:.24,rout:.24},
    {ll:.51,lf:.4,rl:.71,ro:.72,rf:.83,sy:-1.03,hy:-1,lth:-.76,lk:.63,sx:.19,cr:.43,st:.15}
  ],
  brace:[
    flinch,{...flinch,cr:.92,st:.48,sy:-.39},
    {ll:1.37,rl:1.41,ly:-.14,ry:.14,cr:.15,sx:.28,st:.31,sy:.1,hy:.12,hx:-.35},
    {ll:.64,rl:.84,lf:.51,rf:.23,cr:.43,sx:.37,st:.43}
  ]
};
// Сначала проседают колени, затем таз и грудная клетка. После контакта плеча с землёй
// продолжают движение только голова, руки и стопы. Профиль выбирается в момент попадания.
// Ноги, локти и разворот головы задают четыре разных силуэта на спине и два лицом вниз.
// Остальные углы подогнаны по опорным точкам каждой сетки в покое (рад).
const floorPoses=[
  {lo:1.04,lf:.29,ro:.46,rf:.15,hz:.24,hyw:.21,lk:.08,lout:.21,rk:1.12,rout:.15,sz:.12},
  {lo:.38,lf:.35,ro:1.21,rf:.41,hz:-.25,hyw:-.63,lk:.7,lout:.21,rk:.16,rout:.18,sz:-.13},
  {lo:.72,lf:.16,ro:.26,rf:.63,hz:.22,hyw:.74,lk:.86,lout:.18,rk:.52,rout:.14},
  {lo:1.49,lf:.63,ro:.65,rf:.21,hz:-.27,hyw:-.43,rk:.3,lk:.08,lout:.18,rout:.26,sz:.11},
  {lo:.68,lf:.18,ro:1.28,rf:.06,lk:.17,rk:.36,lout:.15,rout:.07,sz:.07,hy:.11,hyw:1.02,hz:.08},
  {lo:1.44,lf:.15,ro:.47,rf:.23,lk:.58,rk:.17,lout:.25,rout:.28,sz:-.08,hy:-.14,hyw:-1.1,hz:-.14}
];
const restByBody={
  // Наклон, крен, поворот и наклон спины, шея, руки, бёдра. У широкоплечего грузчика
  // опора на бок, последние два угла задают разведение коленей в боковой позе.
  walker:[
    [1.57,0.08,0.03,0,-0.07,-0.27,-0.37,0.11,-0.37,-0.13,-0.63],
    [1.61,0.02,-0.07,0.04,-0.08,-0.31,0.83,0.4,-0.29,-0.4,-0.08],
    [1.57,0.16,-0.16,0.02,-0.09,-0.45,-0.47,0.14,-0.01,-0.61,-0.25],
    [1.72,-0.05,0.12,0.09,0.08,0.79,-0.35,-0.04,-0.28,0.13,-0.15],
    [-1.57,0.11,-0.15,-0.08,-0.14,-0.28,-0.01,0.16,-0.24,-0.08,-0.07],
    [-1.6,-0.13,0.2,-0.11,-0.14,0,-0.18,0.27,-0.34,-0.17,-0.1]
  ],
  screamer:[
    [1.58,-0.01,0.04,0.07,0.12,-0.03,-0.1,0.17,-0.15,-0.04,-0.63],
    [1.57,0.11,-0.08,0.02,0.18,-0.07,0,0.16,-0.23,-0.43,-0.08],
    [1.56,0.24,-0.01,0.03,0.12,0,-0.4,0,-0.17,-0.57,-0.25],
    [1.57,-0.08,0.05,0.04,0.13,0.23,0,0.23,-0.15,-0.04,-0.19],
    [-1.49,0.18,-0.17,-0.05,0.12,-0.27,0.36,0.08,-0.16,-0.05,0.14],
    [-1.66,0.01,0.2,-0.09,-0.14,0,-0.12,0.13,-0.51,-0.1,-0.19]
  ],
  loader:[
    [1.57,1.41,0.89,0.36,-0.37,1.24,1.26,-1.26,0.92,-0.55,-0.76,-0.04,-0.18],
    [1.67,-1.63,-1.14,0.16,0.09,0.72,0.4,0.21,-1.64,-0.73,-0.59,-0.17,-0.08],
    [1.56,1.41,0.93,0.2,-0.18,1.2,1.17,-1.16,0.96,-0.72,-0.46,-0.05,-0.16],
    [1.58,-1.58,-1.22,0,0.16,0.42,0.6,0.18,-1.61,-0.27,-0.39,-0.1,-0.14],
    [-1.57,0.26,-0.17,0.13,-0.41,-0.22,-0.41,-0.45,-0.61,-0.39,-0.13],
    [-1.63,-0.2,0.2,0.06,-0.37,-0.02,-0.11,0.31,-0.58,-0.29,-0.5]
  ],
  runner:[
    [1.62,0.02,0.09,0.21,0.09,-0.11,-0.22,0.14,-0.19,-0.04,-0.69],
    [1.59,0.1,-0.12,0.03,0.43,-0.25,-0.06,0.03,-0.19,-0.46,-0.08],
    [1.58,0.22,0.06,0.14,0.09,0,-0.35,0,-0.4,-0.61,-0.28],
    [1.58,-0.1,-0.01,0.14,0.14,0.25,0,0.43,-0.07,-0.04,-0.27],
    [-1.57,0.11,-0.27,-0.15,-0.14,-0.22,0.16,0.4,-0.07,-0.03,-0.03],
    [-1.44,-0.11,-0.07,0.02,-0.14,0,-0.17,0.54,-0.02,0.08,0.03]
  ]
};
function restPose(z,front,kind,sign){
  const i=front?(sign>0?4:5):kind;
  const [tilt,roll,sy,sx,hx,ll,rl,ly,ry,lth,rth,lout,rout]=(restByBody[z.kind]||restByBody.walker)[i];
  const p={...floorPoses[i],sy,sx,hx,ll,rl,ly,ry,lth,rth};
  if(lout!=null){
    p.lout=lout;p.rout=rout;
    if(i%2)p.ro=-.2;else p.lo=-.2;
  }
  return {tilt,roll,p};
}
function fall(z,elapsed){
  const q=z.rest||{},kind=q.style||0,sign=q.side||1,front=q.front??q.clip==='turn';
  const face=z.fall+(front?0:Math.PI),dst=q.dir??z.fall,body=dst+(front?0:Math.PI);
  const duration=q.big?.58:q.clip==='sweep'?.46:.51;
  const u=clamp(elapsed/duration),lean=smooth((u-.04)/.93);
  const ground=clamp((elapsed-duration)/.118),force=1-(1-u)**1.62;
  const knees=arc((u-.008)/.82),lag=smooth((u-.29)/.69);
  const folded={...dazed,cr:.9+(q.big?.09:0),sx:front?.33:-.26,sz:sign*.31,sy:-.32*sign,
    lk:.28,rk:.19,rth:-.29,st:.23,lo:.87,ll:.47,rl:.15,ro:1.15,hx:.16,hz:sign*.24};
  const rest=restPose(z,front,kind,sign);
  let p=mix(dazed,folded,smooth(u/.41));
  p=mix(p,rest.p,smooth((u-.35)/.65));
  p.cr=Math.max(0,knees*(.7+kind*.053));
  p.hx+=(front?1:-1)*.43*arc((u-.12)/.77)+.16*arc(ground);
  p.ro+=(.25+.1*kind)*arc((elapsed-.24)/.42);
  p.lf+=.37*arc((elapsed-.35)/.29);
  p.rk+=.23*arc((elapsed-.42)/.24);
  // Широкое плечо разворачивается раньше таза. Иначе правая ладонь проходит под
  // телом и при вычислении контакта с полом подкидывает грузчика на полметра.
  if(q.big&&!front&&kind%2){
    const curl=smooth((u-.18)/.317)*(1-smooth((u-.76)/.24));
    p=mix(p,{...p,ro:.41,ry:-1.04,rl:.85,sy:-1.55,rf:.69},curl);
  }
  const roll=rest.roll*lag+.037*sign*arc(ground);
  const tilt=rest.tilt*lean+(front?1:-1)*.028*arc(ground);
  // Подъём небольшой и до падения. Тело не подпрыгивает после касания земли.
  const air=elapsed<duration&&q.clip==='toss'&&!q.big?.069*arc(u*1.36):0;
  return {id:z.id,x:lerp(z.x,q.x??z.x,force),y:lerp(z.y,q.y??z.y,force),
    a:face+wrap(body-face)*smooth((u-.02)/.95),tilt,roll,air,p,grounded:true,landed:ground>=1&&elapsed>=.66,land:ground};
}
const remains=z=>fall(z,5);
// Толчок начинается там, где Фил встретил ходока. Вниз ведут плечи,
// обратно ходок поднимается через бок и согнутое колено.
function prone(z,t){
  const age=Math.max(0,t-z.floorAt),b=fall(z,age);
  const from=z.shoved||z,lead=smooth(age/.32);
  b.x=lerp(from.x,b.x,lead);b.y=lerp(from.y,b.y,lead);
  b.a=z.a+wrap(b.a-z.a)*smooth(age/.39);
  const u=clamp(1-(z.floorUntil-t)/CFG.groundHit.rise);
  if(u<=0)return b;
  const side=z.rest?.side||1,k=smooth((u-.12)/.87);
  const sit={cr:1.55,st:.23,sy:-.51*side,sx:.41,sz:.28*side,hx:.14,lo:.57,ro:.67,
    ll:.13,rl:.58,lf:.34,rf:.19,lth:-.98,rth:-.32,lk:1.24,rk:.74};
  const brace={...sit,sx:.74,hx:-.24,sy:-.28*side,cr:1.29,ll:.64,rl:1,lf:.73,
    lth:-1.17,rth:-.72,rk:1.62,lk:1.34};
  b.landed=false;b.p=pose([[0,b.p],[.41,sit],[.7,brace],[1,enemy]],u);
  b.roll=lerp(b.roll,0,k)+.44*side*arc(u/.73);
  b.tilt*=1-smooth(u/.86);
  b.x=lerp(b.x,z.x,k);b.y=lerp(b.y,z.y,k);b.a+=wrap(z.a-b.a)*k;
  return b;
}
// У короткого добивания есть отдельный шаг. Точка контакта общая с расчётом ядра.
function press(s,now){
  const up=clamp((now-s.at)/(s.contact-s.at)),down=clamp((now-s.contact)/(s.end-s.contact));
  const lean=smooth(up)*(1-smooth((down-.07)/.93));
  const lift=.48*smooth(up/.55)*(1-smooth((up-.59)/.41))+.058*arc((down-.18)/.78);
  const weight=smooth((up-.49)/.51)*(1-smooth((down-.09)/.78));
  const p={cr:.56+.19*lift+.52*weight,st:.21,sy:.18-.47*lean,sx:.21+.42*weight,
    sz:-.09-.13*lift,hx:.12+.14*lift,lo:.32+.41*lean,ro:.36+.43*lean,
    ll:.84-.41*lean,rl:.75-.63*lean,lf:.83,rf:.7,hy:.26*lean};
  return {p,lift,lean:.19*lean,step:.63*smooth(up/.94)*(1-smooth((down-.18)/.76)),weight};
}
const weaponKeys={
  // Кисть в пространстве актёра (вперёд, вверх, вправо), затем направление предмета.
  // Встречный и прямой взмахи продолжают друг друга.
  bat:[
    [.25,1.02,.37,.31,.89,.41],[.01,1.23,.56,-.88,.41,.58],
    [.63,1.13,.14,1,.08,-.13],[.32,.94,-.24,-.17,.23,-1],[.27,1.02,.36,.33,.84,.46]],
  pan:[
    [.27,.94,.33,.41,.62,.72],[.17,1.24,.55,-.26,.62,.88],
    [.63,1.24,.09,.96,.19,-.15],[.33,1.07,-.19,.36,.13,-.94],[.27,.94,.33,.41,.62,.72]],
  axe:[
    [.26,.98,.36,.51,.91,.39],[.04,1.54,.48,-.64,.77,.29],
    [.59,1.26,.1,1,-.09,-.13],[.46,.63,-.06,.43,-.86,-.11],[.26,.98,.36,.51,.91,.39]],
  flare:[
    [.28,.96,.31,.87,.13,.4],[.37,1.15,.22,.93,.25,.19],
    [.61,1.24,.14,1,0,-.076],[.39,1.32,.29,.86,.48,-.06],[.28,.96,.31,.87,.13,.4]],
  bare:[
    [.31,1.18,.32,1,0,0],[.16,1.01,.44,1,0,0],
    [.74,1.31,.09,1,0,0],[.55,1.26,-.04,1,0,0],[.31,1.18,.32,1,0,0]]
};
const returnKeys={
  bat:[weaponKeys.bat[0],[.318,.907,-.28,-.48,.29,-.862],[.609,1.112,.045,.995,.04,.13],
    [.186,1.01,.538,-.34,.235,.96],weaponKeys.bat[4]],
  pan:[weaponKeys.pan[0],[.344,.972,-.254,-.112,.238,-.92],[.651,1.213,.059,1,.055,.139],
    [.221,1.04,.539,.122,.123,.941],weaponKeys.pan[4]]
};
function keyVector(keys,u){
  const s=clamp(u,0,3.99999),i=Math.floor(s);
  return keys[i].map((x,j)=>lerp(x,keys[i+1][j],smooth(s-i)));
}
// Кратчайшая дуга между направлениями. Линейное смешение двух почти встречных
// векторов давало скачок на середине замаха, особенно при 30 кадрах в секунду.
function toolPose(keys,u){
  const s=clamp(u,0,3.99999),i=Math.floor(s),l=keys[i],r=keys[i+1];
  const v=keyVector(keys,s),t=smooth(s-i);
  const n=Math.hypot(l[3],l[4],l[5]),m=Math.hypot(r[3],r[4],r[5]);
  const theta=Math.acos(clamp((l[3]*r[3]+l[4]*r[4]+l[5]*r[5])/(n*m),-1,1));
  if(theta>.01){
    const a=Math.sin(theta*(1-t))/(n*Math.sin(theta)),b=Math.sin(theta*t)/(m*Math.sin(theta));
    for(let j=3;j<6;j++)v[j]=a*l[j]+b*r[j];
  }
  return v;
}
function swing(h,s,now,w){
  const d=now-s.at,shaft=s.id==='axe',pan=s.id==='pan',aim=!!w.ranged;
  const freeze=s.landed?CFG.melee.shock:0;
  const lead=clamp(d/w.wind),tail=clamp((d-w.wind-freeze)/(w.period-w.wind-freeze));
  const k=lead<1?lead<.51?lead/.51:1+(lead-.51)/.49:tail<.38?2+tail/.38:3+(tail-.38)/.62;
  const side=s.side,back=side<0;
  const v=toolPose(back&&returnKeys[s.id]||weaponKeys[s.id],k);
  // Сначала разворот таза. Плечи догоняют к моменту контакта, кисти продолжают движение.
  const scale=aim?.19:shaft?.62:pan?.61:.86;
  const tor=u=>keyVector([[.06],[-.91],[.36],[1.09],[.04]],u)[0]*scale*side;
  const sy=tor(k),hy=tor(k+.32)*.66,heel=arc((k-.68)/2.56),step=smooth(k/1.53)-smooth((k-2.67)/1.33);
  const p={cr:.32+.38*arc(k/1.99)+.31*arc((k-1.92)/2.04),st:.19+.12*heel,hy,sy,
    sx:.12+.14*heel+(shaft?.44:.102)*arc((k-1.95)/2.04),sz:(aim?0:-.12)*side*heel,
    hx:-.14,hyw:-.48*sy,ll:.51,lf:.97,lo:.24,rl:.89,rf:.52};
  if(back&&s.id==='bare'){
    const r=arc(k/4);v[2]=lerp(v[2],.24-v[2],r);v[5]*=1-2*r;
  }
  return {p,r:v.slice(0,3),axis:v.slice(3),step,heel,wind:lead,follow:tail,hit:lead>=1?1-smooth(tail/.48):0,
    off:[.27-.18*step,1.19-.24*heel,-.39-.13*heel],angle:sy,side,grip:shaft||s.id==='bat'?smooth(k/.91)*(1-smooth((k-2.64)/1.2)):0};
}
function at(r){
  const f=r.fight;if(!f)return null;
  const s=f.shots[f.i],prev=f.shots[f.i-1],kind=s.clip,dt=r.real-f.at,stage=f.stage;
  const intro=stage==='intro'?smooth(dt/CFG.cue.intro):1;
  const blend=stage==='link'?smooth(dt/(f.linkDuration||CFG.cue.link)):1;
  const same=prev?.id===s.id,behind=kind==='turn',sweep=kind==='sweep',toss=kind==='toss',kick=kind==='cross';
  const u=stage==='move'?dt:0,bad=stage==='miss'?smooth(dt/CFG.cue.miss):0;
  const hit=CFG.cue.hit,pause=.049;
  const t=u<=hit?u:hit+Math.max(0,u-hit-pause);
  const a=prev?prev.a+wrap(s.a-prev.a)*blend:s.a;
  const wind=smooth(t/.215),contact=smooth((t-.186)/.124),strike=contact*(1-smooth((t-hit)/.161));
  const settle=smooth((t-.54)/.38),dir=Math.cos(a),nor=Math.sin(a);
  const capture=behind&&s.soft,locked=behind&&same;
  const hold=clips[kind],prep=behind?hold[0]:mix(ready,hold[0],.92);
  const reach=bad?0:capture?smooth((t-.138)/.189):locked?1-smooth((t-hit)/.161):0;
  const recovery=s.soft?.609:.927;
  let p=pose([[0,prep],[.157,hold[1]],[hit,hold[2]],[s.soft?.42:.479,hold[3]],[recovery,ready]],t);
  if(capture){
    // Тихий перехват заканчивается в стойке, с которой начнётся второй жест.
    p=pose([[0,{...ready,cr:.54}],[.153,{...ready,sy:-.18,st:.31,cr:.72,sx:.21}],
      [hit,{...prep,cr:.63,sy:-.33,sx:.395,hy:-.14}],[recovery,prep]],t);
  }
  p=mix(locked?prep:ready,p,blend*intro);p=mix(p,flinch,bad);
  // Пределы поворота сохраняют силуэт на коротких руках Фила.
  p.hy=clamp((p.hy||0)*.64,-.62,.65);
  p.sy=clamp((p.sy||0)*.91,-.97,.99);
  p.sx=(p.sx||0)*.81+.025*Math.sin((r.real-f.started)*6.7);
  p.cr=clamp((p.cr||0)*.9,.14,1.08);
  const step=arc(t/recovery),kickArc=kick?arc((t-.13)/.409):0;
  const hx=.084*intro+step*(behind?.19:toss?.175:kick?.119:.204)+.101*reach*(1-step)-.32*bad;
  const offset=s.side*(behind?-.103:toss?.146:-.074)*step;
  const h={x:f.hero.x+dir*hx-nor*offset,y:f.hero.y+nor*hx+dir*offset,a:f.oldA+wrap(a-f.oldA)*intro,
    tilt:0,air:0,p,step,offset,hx,contact:Math.max(strike,reach*.867),kick:kickArc,kind,side:s.side,
    sweep:sweep?arc((t-.132)/.425):0,sweepSide:smooth((t-.21)/.186)};
  const still=1-smooth(t/.136);
  h.guard=kind==='turn'?settle:Math.max(still*.7,settle);
  h.relax=settle*(s.soft?0:1);
  // При тихом подходе все движения сохраняют исходную сторону противника.
  const rear=s.rear??behind,face=rear?a:a+Math.PI;
  const inter=same?1:intro*blend;
  const enemyYaw=s.origin.a+wrap(face-s.origin.a)*inter;
  const stunned={...enemy,cr:.9,sx:.47,hx:.23,hz:.19,rl:.37,ro:.58,sy:.18};
  let foeP=mix(rear?{ll:.13,rl:.12,cr:.18,sx:.34,hx:.25}:enemy,dazed,smooth((t-.27)/.117));
  const shove=s.soft?(capture?-.054:.124)*arc((t-hit)/.29):0;
  if(s.soft)foeP=mix(foeP,stunned,smooth((t-.384)/.218));
  if(same)foeP=mix(stunned,foeP,smooth((t-.083)/.23));
  let foe={id:s.id,x:lerp(s.origin.x,s.x+dir*(shove-.33*bad),inter),
    y:lerp(s.origin.y,s.y+nor*(shove-.33*bad),inter),
    a:enemyYaw,tilt:shove*1.52+bad*.16,air:0,p:foeP};
  const z=Shift.byId(r,s.id);
  if(!s.soft&&f.hit&&z?.down>=0){
    foe=fall(z,Math.max(0,u-hit-pause));
    foe.p=mix(foeP,foe.p,smooth((u-hit)/.127));
  }
  const k=foe.grounded?smooth((u-hit)/.538):0;
  const take=stage==='intro'?smooth(dt/.415):1;
  const camAngle=k=>k==='counter'?1.81:1.41;
  const pitch=k=>k==='turn'?.25:k==='sweep'?.343:k==='cross'?.22:.208;
  const anchor=prev?.clip||kind;
  const track=lerp(camAngle(anchor),camAngle(kind),blend);
  const az=a-f.shots[0].side*track+.231*wind-.16*settle+Math.sin((r.real-f.started)*1.12)*.085;
  const elevation=lerp(pitch(anchor),pitch(kind),blend)+.159*k+.04*bad;
  // К концу кадра центр пары смещается от стоп к упавшим плечам.
  const drift=(s.big?.409:.241)*k,course=z?.rest?.dir??a;
  const focus={x:lerp(h.x,foe.x,.48)+drift*Math.cos(course),y:lerp(h.y,foe.y,.48)+drift*Math.sin(course),z:(s.big?1.19:1.12)-.288*k};
  const calm=reduced(r.settings);
  return {h,foe,kind,t,stage,focus,motion:t>0&&t<.75?step:0,
    azimuth:calm?-Math.PI/2:az,elevation:calm?.67:elevation,take,
    span:calm?4.6:(s.big?3.92:sweep?3.49:toss?3.52:3.26)-.18*contact+(s.big?1.2:.81)*k+.093*Math.sin(r.real*1.45),
    shock:calm||u<hit?0:Math.exp(-(u-hit)*15),settle};
}
// Координата вагона зависит от игрового времени, включая после загрузки на подъезде.
const endTime=4.26;
function rail(r,outro=0){
  if(!r.tram)return {state:'away',y:112};
  if(r.phase==='won')return {state:'leaving',y:91+19*clamp((outro-1.08)/3.51)**1.96};
  const left=r.tram.at-r.t;
  if(left>5.6)return {state:'away',y:112};
  if(left>0)return {state:'coming',y:91+21*(left/5.6)**2};
  return {state:'parked',y:91};
}
// Прыжок на заднюю площадку. После приземления и Фил, и поручни едут вместе с вагоном.
function depart(r,t){
  const h=r.hero,train=rail(r,t),u=smooth(t/.816),grab=arc((t-.155)/.58);
  const turn=smooth((t-.87)/.682),north=h.a+wrap(Math.PI*.5-h.a)*smooth(t/.32);
  const a=north-3.04*turn;
  const p=pose([[0,ready],[.158,{cr:.92,st:.3,sx:.59,ll:.1,rl:.97,lf:.31,rf:.82}],
    [.486,{cr:.3,sx:.37,lth:-.84,lk:1.04,rk:1.2,ll:1.14,rl:1.63,rf:.36}],
    [.792,{cr:.95,sx:.41,lk:.54,ll:.7,rl:.95,hy:.53}],[1.16,{sy:.47,hy:.65,ll:.38,rl:.58,cr:.4}],
    [1.64,{cr:.16,ro:.57,rl:.6,rf:.42,ll:.09,hx:-.12}],
    [2.28,{cr:.2,ro:.63,rl:.62,rf:.46,ll:1.73,lf:.84,lo:.57,hx:-.03}],
    [3.15,{cr:.18,ro:.43,rl:.54,ll:.71,hx:-.21}]],t);
  return {x:lerp(h.x,42,u),y:lerp(h.y,train.y-3.41,u),a,air:.55*u+.39*grab,p};
}
return {at,pose,mix,smooth,arc,reduced,rail,remains,fall,prone,press,swing,weaponKeys,depart,endTime};
})();
