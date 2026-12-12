// Постановка схватки. Два скелета, одно игровое время. Подъезд камеры, остановка для касания,
// перенос веса, контакт, падение и возвращение. Никаких проверок победы в отрисовке.
const Stage=(()=>{
'use strict';
const {clamp,wrap,CFG}=Shift;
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
      dazed={ll:.45,lo:.87,lf:.43,rl:.66,ro:.83,rf:.29,sy:.36,sx:-.38,hx:-.57,hz:.28,cr:.41,lth:-.4,lk:.5},
      flat={ll:.23,lo:.59,lf:.12,rl:.08,ro:.63,rf:-.1,sx:.05,hx:.12,hz:.44,rth:-.52,rk:.86,lout:.16,rout:.24};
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
// Разгон, дуга и поза покоя используют один сдвиг. При склейке со вторым противником
// первый остаётся в том же месте с тем же разворотом.
function settleAt(clip,side,big){
  if(clip==='brace')return {f:0,s:0,a:0};
  if(clip==='turn')return {f:.14,s:side*.62,a:1.13};
  if(clip==='toss')return big?{f:.42,s:side*.22,a:.36}:{f:.46,s:side*-.94,a:1.25};
  if(clip==='sweep')return {f:.16,s:side*-.52,a:-.41};
  return {f:clip==='cross'?.68:.54,s:side*.13,a:-.32};
}
function remains(z){
  const {clip,side,big}=z.rest||{clip:'counter',side:1};
  const d=settleAt(clip,side,big),a=z.fall||0;
  return {x:z.x+d.f*Math.cos(a)-d.s*Math.sin(a),y:z.y+d.f*Math.sin(a)+d.s*Math.cos(a),
    a:a+(clip==='turn'?0:Math.PI)+d.a,tilt:clip==='turn'?-1.57:1.57,p:flat};
}
function at(r){
  const f=r.fight;if(!f)return null;
  const s=f.shots[f.i],prev=f.shots[f.i-1],kind=s.clip,dt=r.real-f.at,stage=f.stage;
  const start=f.shots[0],intro=stage==='intro'?smooth(dt/CFG.cue.intro):1;
  const blend=stage==='link'?smooth(dt/CFG.cue.link):1;
  const u=stage==='move'?dt:0,bad=stage==='miss'?smooth(dt/CFG.cue.miss):0;
  // 72 мс удержания после контакта, затем падение под собственным весом.
  const t=u<=CFG.cue.hit?u:CFG.cue.hit+Math.max(0,u-CFG.cue.hit-.072);
  const a=prev?prev.a+wrap(s.a-prev.a)*blend:s.a;
  const n=kind==='turn',sweep=kind==='sweep',toss=kind==='toss',kick=kind==='cross';
  const wind=smooth(t/.23),contact=smooth((t-.155)/.16),air=arc((t-.147)/.51);
  const k=clamp((t-.294)/.48),drop=k*k,land=clamp((t-.771)/.17),shove=arc(t/.79);
  const settle=smooth((t-.58)/.36),dir=Math.cos(a),nor=Math.sin(a);
  const hold=clips[kind],prep=kind==='turn'?hold[0]:mix(ready,hold[0],.93);
  let poseH=pose([[0,prep],[.151,hold[1]],[.311,hold[2]],[.535,hold[3]],[.94,ready]],t);
  poseH=mix(ready,poseH,blend*intro);poseH=mix(poseH,flinch,bad);
  poseH.sx=(poseH.sx||0)+.028*Math.sin((r.real-f.started)*6.7);
  const dp=(n?.29:toss?.27:kick?.13:.245);
  const hx=(.14+dp*shove)*intro*(prev?1:blend)-.36*bad;
  const offset=s.side*(n?-.27:toss?.19:-.085)*shove;
  const h={x:f.hero.x+dir*hx-nor*offset,y:f.hero.y+nor*hx+dir*offset,a:f.oldA+wrap(a-f.oldA)*intro,
    tilt:0,air:kick?.12*arc((t-.16)/.304):0,p:poseH};
  const face=n?a:a+Math.PI;
  const delta=n?-.08*shove:toss?(s.big?.08:-.057)*air:.05*shove;
  const final=settleAt(kind,s.side,s.big),fly=final.f*(k*(2-k));
  const spin=final.s*(k*(2-k));
  const inter=prev&&s.id===prev.id?1:intro*blend;
  const enemyYaw=s.origin.a+wrap(face-s.origin.a)*inter;
  let foeP=mix(enemy,dazed,smooth((t-.237)/.149));
  if(n)foeP=mix({ll:.13,rl:.12,cr:.18,sx:.34,hx:.25},dazed,contact);
  const crouched={...enemy,cr:1.04,sx:.49,hx:.28};
  if(s.soft)foeP=mix(foeP,crouched,smooth((t-.36)/.3));
  else foeP=mix(foeP,flat,smooth((t-.46)/.34));
  if(prev?.soft)foeP=mix(crouched,foeP,blend);
  const foe={id:s.id,x:lerp(s.origin.x,s.x+dir*(delta+fly-.38*bad)-nor*spin,inter),
    y:lerp(s.origin.y,s.y+nor*(delta+fly-.38*bad)+dir*spin,inter),
    a:enemyYaw+final.a*k,
    tilt:s.soft?-.27*shove:(n?-1:1)*(toss?1.57*smooth((t-.163)/.59):1.57*(.35*k+.65*drop))+bad*.16,
    air:!s.soft?((toss?(s.big?.19:.54):sweep?.21:.12)*air+.054*arc(land)):0,p:foeP};
  if(toss)foe.p=mix(foeP,{lth:-.92,lk:1.24,rk:.89,ro:1.21,ll:1.13,rl:1.55,hx:-.53},air);
  const take=stage==='intro'?smooth(dt/.415):1;
  const az=a-start.side*(kind==='counter'?1.93:1.38)+.24*wind-.2*settle+Math.sin((r.real-f.started)*1.12)*.11;
  const elevation=(n?.26:sweep?.36:kick?.17:.21)+.16*k+.04*bad;
  const focus={x:lerp(h.x,foe.x,.48),y:lerp(h.y,foe.y,.48),z:1.13-.32*k};
  const calm=r.settings.calm;
  return {h,foe,kind,t,stage,focus,motion:t>0&&t<.75?shove:0,
    azimuth:calm?-Math.PI/2:az,elevation:calm?.67:elevation,take,
    span:calm?4.6:(s.big?3.92:sweep?3.49:toss?3.52:3.21)-.23*contact+.57*k+.093*Math.sin(r.real*1.45),
    shock:calm||u<CFG.cue.hit?0:Math.exp(-(u-CFG.cue.hit)*13),settle};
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
return {at,pose,mix,smooth,arc,rail,remains,depart,endTime};
})();
