// Предметные иллюстрации для рюкзака, мастерской, цели и итогов. Общие тени, отдельный силуэт каждой вещи.
const art=(()=>{
'use strict';
const ink='#15282c',milk='#ffefd2',linen='#e9cd9b',paper='#e8f4eb',gold='#ffbc4c',
  yellow='#ffe590',ochre='#b86728',brown='#704034',teal='#46b997',green='#277467',
  cyan='#8cdbed',navy='#285777',blue='#429cb9',pale='#98b5ad',grey='#567276',
  steel='#35494d',red='#e75338',pink='#ff9975',hot='#932e2b';
const p=(d,c,w=0,s=ink)=>'<path d="'+d+'" fill="'+c+'" stroke="'+s+'" stroke-width="'+w+'"/>';
const ln=(d,c,w=3)=>p(d,'none',w,c);
const box=(x,y,w,h,r,c,l=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+ink+'" stroke-width="'+l+'"/>';
const oval=(x,y,w,h,c,l=0)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" fill="'+c+'" stroke="'+ink+'" stroke-width="'+l+'"/>';
const g=(n,angle=0,x=0,y=0)=>'<g transform="translate('+x+' '+y+') rotate('+angle+' 48 48)">'+n+'</g>';
const plus=(x,y,c,w=9)=>ln('M'+x+' '+(y-10)+'v20m-10-10h20',c,w);
const shine=(x,y)=>p('M'+x+' '+y+'l2 5 5 2-5 2-2 5-2-5-5-2 5-2z','#fff6cf');
const band=(x,y)=>box(x,y,7,30,2,brown)+box(x,y,5,21,2,linen)+box(x-1,y+13,9,7,2,gold,2);
function tin(c,t){
  return g(box(22,19,52,60,8,c,4)+oval(48,76,25,7,grey,3)+box(24,22,48,53,4,c)+
    p('M56 23h16v50l-16 4z',t)+ln('M29 24v45',milk,3)+oval(48,19,26,8,pale,4)+
    oval(48,19,20,4,steel)+oval(46,19,8,2.4,paper)+ln('M24 32Q50 40 72 32M24 68Q49 76 72 68',linen,3),-10);
}
const shelf={
  teacher:
    p('M13 90Q15 68 35 65H62Q82 68 83 90Z',gold,3)+p('M31 67L48 87L63 67L55 61H40Z',brown,2)+
    oval(48,39,33,32,'#494046',3)+oval(48,44,28,29,'#ffb982',2)+
    oval(20,40,6,9,linen,2)+oval(76,40,6,9,linen,2)+
    p('M18 37Q13 10 43 7T79 37L66 25Q49 28 38 21L27 28L21 37Z','#494046',2)+
    ln('M25 29l11-6m25 1 8 6',pale,4)+ln('M23 44h50',ink,4)+
    oval(35,44,11,10,milk,3)+oval(61,44,11,10,milk,3)+
    oval(36,44,3.8,5.3,ink)+oval(60,44,3.8,5.3,ink)+oval(35,42,1.5,1.7,paper)+oval(59,42,1.5,1.7,paper)+
    p('M48 56C42 52 38 59 32 59Q39 66 48 60Q57 66 64 59C57 59 52 52 48 56Z','#494046',2)+
    ln('M44 64q4 3 8 0',hot,2)+ln('M25 73v15M70 73v15',ochre,6),
  home:
    box(10,26,76,51,4,steel,4)+box(13,30,69,43,3,navy)+box(22,39,53,39,2,ink)+
    box(23,39,20,39,2,teal,3)+box(52,39,20,39,2,green,3)+ln('M24 42l18 33m12 0 16-32',pale,3)+
    box(14,17,68,22,4,green,4)+box(17,21,62,14,2,teal)+ln('M39 28l9-5 9 5m-15 0v5h12v-5',milk,3)+
    ln('M9 78h77',grey,5)+ln('M11 46v8M85 46v8',gold,6)+shine(85,17),
  marta:
    p('M14 91Q15 69 36 66H61Q81 69 82 91Z',teal,3)+p('M33 67L48 86L62 67L56 61H39Z',milk,2)+
    oval(68,18,16,15,brown,3)+oval(47,44,32,31,brown,3)+oval(47,49,26,26,'#ffb47d',2)+
    p('M17 49Q13 17 45 12T77 46L60 30Q46 41 22 42L19 52Z',ochre,2)+
    p('M16 33Q45 21 78 30L77 17Q45 7 19 21Z',milk,2)+box(41,11,19,19,5,green,2)+
    ln('M50 15v11m-5-5h10',milk,4)+
    oval(35,51,3.8,5.3,ink)+oval(56,51,3.8,5.3,ink)+oval(34,49,1.5,1.7,paper)+oval(55,49,1.5,1.7,paper)+
    ln('M30 43q5-4 11-2m10 0q5-3 10 2',brown,2.3)+ln('M40 62q6 5 12-1',hot,2.4)+
    oval(27,58,4,2,pink)+oval(66,58,4,2,pink)+ln('M33 78l6 10m20 0l6-10',paper,3),
  bat:g(ln('M46 83V30',ink,15)+p('M44 76L36 18Q36 4 48 4T60 18L51 76Z',ochre,4)+
    ln('M43 40L42 15',gold,5)+ln('M39 32h17',hot,6)+ln('M47 61v18',brown,10)+ln('M41 83h12M43 58h9',milk,4),33),
  pan:g(ln('M49 41v40',ink,17)+ln('M49 64v18',brown,10)+ln('M46 65h6',red,5)+
    oval(49,33,30,30,grey,4)+oval(49,31,26,26,steel,4)+ln('M32 36Q27 18 48 13',pale,5),38),
  axe:g(ln('M42 16v68',ink,17)+ln('M42 18v65',ochre,10)+ln('M42 65v17',brown,12)+ln('M39 61h6',paper,5)+
    p('M21 13h30L77 7q8 17-2 37Q64 33 49 34H21Z',red,4)+p('M65 11L77 7q8 17-2 37L64 36Q71 23 65 11Z',pale,3)+box(33,14,18,20,3,steel,2),27),
  flare:g(p('M16 24h62v28H49L39 81H17l9-33H16Z',red,4)+box(60,22,17,34,2,grey,3)+box(71,20,9,38,2,steel,3)+
    box(16,28,12,16,2,gold,2)+box(16,27,34,6,2,pink)+p('M25 51h20l-7 27H19Z',brown,3)+ln('M27 58h12m-14 8h12',ochre,3),-21),
  ammo:g(box(20,21,24,57,4,red,4)+box(51,21,24,57,4,red,4)+box(20,21,24,14,3,yellow,4)+box(51,21,24,14,3,yellow,4)+
    ln('M26 40v21m31-21v21',pink,4)+box(18,68,28,11,3,grey,4)+box(49,68,28,11,3,grey,4),15),
  battery:g(
    box(14,29,69,49,7,steel,4)+box(15,35,54,39,4,teal)+box(15,59,54,17,3,green)+
    p('M70 34l11-6v42l-12 6z',steel)+box(21,19,12,12,3,red,3)+box(61,14,12,15,3,pale,3)+
    p('M12 30l15-6h56v11l-14 6H12z',ink,3)+p('M14 30l14-6h51l-12 6z',grey)+
    ln('M23 45v9m-4-5h8m27 0h8',milk,3)+p('M43 40L30 58h9l-3 15 16-20h-8l5-13z',gold,2)+
    ln('M27 29V17Q27 12 32 12h23q4 0 4 5v8',steel,6),-7)+shine(78,12),
  kit:g(
    box(33,14,30,24,7,steel,4)+box(39,20,18,14,3,ink)+box(12,26,72,53,11,hot,4)+
    box(14,26,61,48,9,red)+p('M16 39q0-10 9-10h41q6 0 6 6H25l-5 9z',pink)+
    ln('M74 32v36M26 30v43M64 30v43',hot,3)+plus(45,50,milk,9)+box(23,39,6,9,1,linen)+box(61,39,6,9,1,linen),-8),
  key:g(
    p('M32 46a17 17 0 1 1 19 2l1 10h10v10H51v5h8v9H35V46Z',ochre,4)+
    p('M38 43h8v32h-8z',gold)+oval(40,29,17,17,gold,3)+oval(40,28,8,8,ink,2)+
    ln('M28 27q1-11 12-11m-2 33v24',yellow,3)+
    ln('M41 25q9-17 19-4 8 9 2 22',grey,5)+box(56,34,19,31,5,red,3)+oval(65,40,3,3,ink)+ln('M62 50h6m-6 6h6',milk,3),30)+shine(71,13),
  fuse:g(
    box(29,12,38,72,8,navy,4)+box(32,23,32,49,5,teal)+box(36,24,22,44,4,cyan)+
    ln('M44 21l8 13-9 10 10 13-7 12',ochre,5)+ln('M44 21l8 13-9 10 10 13-7 12',yellow,2)+
    box(27,10,42,18,5,grey,3)+box(27,67,42,17,5,grey,3)+box(30,11,25,14,3,pale)+box(30,69,25,12,3,pale)+
    ln('M36 15v7m0 50v6m2-48v26',paper,3),36)+shine(76,6),
  switch:g(
    box(16,12,64,70,7,steel,4)+box(18,13,56,64,6,grey)+box(25,20,42,45,5,ink,3)+
    ln('M31 70h11m7 0h12',pale,4)+box(29,24,34,8,2,gold)+
    ln('M35 55V37h22v18',pale,7)+box(23,47,45,14,4,hot,3)+box(25,48,40,8,3,red)+
    ln('M31 51h23',pink,3)+p('M45 6l-7 11h7l-4 9 14-14h-7l5-6z',yellow,2),-7),
  water:g(
    p('M37 22q-1 6-10 13-5 7-3 13v25q0 11 14 11h20q14 0 14-10V48q3-11-8-16l-6-10z',navy,4)+
    p('M38 20l-7 12q-6 6-4 21l2 24h26q9-2 9-9V40l-9-18z',blue)+
    p('M39 23L28 38q3 10 20 4l16-3-9-16z',cyan)+box(25,46,46,19,4,paper,2)+
    p('M50 46q-14 12-3 16 11 0 3-16',blue)+box(33,11,29,13,3,navy,3)+box(34,12,19,8,2,teal)+
    ln('M37 32l-4 6m2 32v4',milk,4),12),
  ration:tin('#d78437',ochre)+g(oval(48,52,15,12,hot,2)+oval(45,49,10,8,red)+p('M43 42l-8-7q13-2 15 6l12-4-8 9z',green)+ln('M39 49l2-2',linen),-10),
  band:g(
    p('M16 35Q32 17 58 26l17 11v32L51 84 16 68z',linen,4)+oval(42,52,24,26,milk,3)+
    oval(36,50,18,23,paper,3)+oval(35,51,10,13,linen,2)+oval(33,52,6,9,grey)+
    p('M55 30L80 44 79 74 53 81q8-30 2-51',milk,3)+ln('M22 39q5-10 11-9',paper,4)+plus(68,58,red,7),-20),
  jar:tin(pale,grey)+g(p('M25 42l46-2v19L25 63z',green,2)+ln('M31 49l30-3m-29 9 21-2',teal,3),-10)+shine(73,24),
  rag:g(p('M11 68l24-47 49 18-21 45z',green,4)+p('M19 54L39 13l45 21-17 39z',teal,3)+
    p('M21 39l26-29 32 26-21 27z',linen,3)+p('M20 39l30-12 7 28-33-2z',milk,3)+
    ln('M33 53l-2 9m15-9v7m10-9 3 6M62 31l9 8',brown,3),-16),
  parts:g(ln('M14 28h20l5 8M21 20v16',grey,7)+
    p('M40 11h16l3 10 8 5 10-1 7 14-8 9 1 8 8 9-9 13-12-3-8 4-2 8H38l-4-9-8-5-10 2-7-13 9-9v-9l-8-10 8-11 12 2 8-6z',steel,4)+
    p('M39 13h16l4 10 7 5 10-1 4 9-8 8-2 11 5 8-7 8-11-2-12 5-12-7-11 1-5-6 7-10-2-13-6-6 7-6 10 1z',pale,2)+oval(47,47,19,19,grey,3)+oval(47,47,12,12,ink)+ln('M28 36q11-16 28-10',paper,4),14)+
    g(box(67,37,11,43,3,ochre,3)+box(62,34,21,14,4,gold,2)+ln('M72 57h4m-5 7h5m-5 7h5',yellow,2),19),
  plank:g(
    box(14,14,27,64,3,ochre,3)+box(14,14,23,61,2,gold,2)+box(39,17,27,68,3,brown,4)+
    p('M39 17l23-1v64H44l-5-11z','#d99042',2)+ln('M20 20v24m12-8-1 27m14-27 4 35m7-41v21',ochre,3)+
    oval(23,56,3,8,ochre)+oval(54,24,3,3,ink)+ln('M39 69V48',yellow,2),36,5,0),
  pills:g(box(24,21,48,60,11,hot,4)+box(26,22,39,54,8,red)+box(24,12,48,16,5,grey,4)+box(25,12,35,13,3,milk)+
    ln('M32 14v9m8-9v9m8-9v9',linen,3)+box(25,36,45,33,1,paper)+plus(46,52,red,8),12),
  coffee:g(box(60,33,25,31,8,teal,4)+box(68,40,10,17,4,ink)+box(15,26,53,54,13,green,4)+box(16,28,43,47,10,teal)+oval(41,30,27,8,milk,3)+oval(41,32,22,5,brown)+
    ln('M26 44v20M39 25q-8-9 0-17m11 16q-6-7 0-13',milk,3)+oval(45,56,9,12,brown,2)+ln('M43 48q8 6 1 16',linen,2),-7),
  pack:g(box(37,6,24,23,9,brown,4)+box(42,10,14,16,7,ink)+box(18,18,60,66,14,brown,4)+box(20,19,48,61,11,ochre)+box(23,48,42,29,5,'#c27a39',3)+
    box(11,10,68,21,10,linen,4)+oval(69,20,10,10,ochre,3)+oval(70,20,5,5,linen)+band(25,10)+band(51,10)+
    ln('M34 22v-6m-6 38h35',milk,3)+box(40,52,12,14,2,gold,2),-7),
  sneak:g(p('M25 14h36v25l21 13q6 5 5 19H9V49l14-7z',brown,4)+p('M27 18h28v26l24 14H12l12-9z',ochre)+
    box(7,61,80,14,5,steel,3)+ln('M12 63h69',teal,5)+ln('M47 25h13M47 34h13m-9 10h12',linen,4)+
    ln('M19 77v2m11-2v2m11-2v2m11-2v2m11-2v2m11-2v2',ink,4),-12),
  fist:g(p('M19 54L9 35q2-9 11-3l11 9V20q1-10 10-6 6-11 13-3 8-4 12 6 9-3 11 7l1 32-12 17H30z',ochre,4)+
    box(26,62,46,22,5,brown,3)+box(27,64,38,9,3,gold)+box(32,19,37,25,7,'#cf8744',2)+ln('M42 16v19m11-22v21m12-14v16M32 53h27',brown,3),16),
  shield:p('M27 12l18 11 19-11 19 11 7 38-15 4-4-17v35H23V47l-4 18-14-4 8-38z',green,4)+
    p('M14 25l16-11 14 10-2 50H25l-1-37-4 10-10-1zM50 25l14-10 17 11 5 17-11 3-5-9v36H50Z',teal)+
    p('M28 13l19 11 19-11-6 21-13-7-14 7z',linen,3)+ln('M47 27v52M29 54l8-5m18 0 8 5',steel,3),
  bed:g(p('M7 56L40 31l45 10 3 34-40 12L9 75Z',brown,3)+p('M6 48L42 17l45 19-2 25-41 14L7 67Z',milk,4)+
    p('M12 47L42 24l34 13-29 18z',teal,2)+p('M43 56l42-19v24L47 76z',green,3)+
    p('M16 40L42 17l16 7-25 23z',linen,2)+ln('M35 32l8-7M15 54l24 7',paper,3),1),
  radio:g(ln('M20 33L72 7',pale,6)+box(10,26,73,53,7,green,4)+box(11,27,67,46,5,teal)+
    oval(34,52,17,17,steel,3)+oval(34,52,10,10,grey)+oval(34,52,5,5,ink)+box(56,37,17,9,2,yellow,2)+oval(63,58,7,7,linen,3),-9),
  tram:g(box(18,12,60,65,13,hot,4)+box(20,15,52,57,9,red)+box(23,25,46,26,4,navy,3)+ln('M46 26v24',linen,3)+p('M24 26h20L25 44zM49 26h15L49 39z',cyan)+
    box(30,17,29,6,2,gold)+oval(31,60,5,5,milk)+oval(62,60,5,5,milk)+box(16,69,64,11,4,grey,3)+
    ln('M21 83h13M58 83h13',ink,6),-7)
};
shelf.ambulance=shelf.kit;
return (id,width=64)=>shelf[id]?'<svg class="illustration" aria-hidden="true" width="'+width+'" height="'+width+'" viewBox="0 0 96 96" stroke-linecap="round" stroke-linejoin="round">'+
  oval(48,83,34,6,'#07151647')+shelf[id]+'</svg>':glyph(id,Math.round(width*.65));
})();
