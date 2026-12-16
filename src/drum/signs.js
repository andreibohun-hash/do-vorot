// Знаки и карточки «Двора-барабана». Знак заряда — это и цвет, и форма: цвет луча всегда дублируется силуэтом.
// Поле 24×24, линии как в src/shift/glyphs.js. Иллюстрации карточек — поле 96×96, плоские формы с тёмным контуром.
const DrumSigns=(()=>{
'use strict';
const paths={
  nails:'M4 6h5M6.5 6v11.5l0 2M10 3.5h5M12.5 3.5v14l0 2.5M15.5 6h5M18 6v11.5l0 2',
  flare:'M12 21V11M8.5 14.5 12 11l3.5 3.5M12 2.5v3M5.6 5.2l2 2.2M18.4 5.2l-2 2.2M3.5 10.8h2.8M17.7 10.8h2.8',
  disc:'M12 3.2l1.6 2.3 2.7-.9.2 2.8 2.8.6-1.2 2.5 2 2-2.4 1.5.7 2.8-2.8.2-.8 2.7-2.6-1.2-2 2-1.5-2.5-2.8.7-.1-2.9-2.7-.8 1.2-2.6-1.9-2 2.4-1.5-.7-2.8 2.8-.2.9-2.7 2.5 1.2zM12 9.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8',
  fuel:'M6 8.5 9.5 4H15v4.5h3V21H6zM10 4v4.5M9 12.5l6 5.5m0-5.5-6 5.5',
  cans:'M2.5 4.5h19M7.5 4.5v4M16.5 4.5v6M4.5 8.5h6v9h-6zM13.5 10.5h6v9h-6zM4.5 11.5h6M13.5 13.5h6',
  spring:'M6.5 3h11M6.5 3l11 3.6-11 3.6 11 3.6-11 3.6 11 3.6M6.5 21h11',
  coil:'M13.5 2 5 13.2h6L9.8 22l9.2-12h-6z',
  shooter:'M2 12h5m10 0h5M12 2v5m0 10v5M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  amp:'M4 12h11M11 7l5 5-5 5M19 5v14',
  walker:'M12 3.2a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2M7 21l1.5-6.5L7 11l5-1.5 5 1.5-1.5 3.5L17 21M4 13l3-2m10 0 3.5 1',
  runner:'M15.5 2.8a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8M4 21l4.5-5 3-4.5L9 9l-4.5 2M11.5 11.5 16 14l3.5 6M9 9l4.5-1 3 3.2 3.5.3M2 6h4M1 9h3',
  loader:'M12 2.5a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6M4.5 21l1-7-2.5-3 4-3.5h10l4 3.5-2.5 3 1 7M9.5 21v-5h5v5M8 11h8',
  screamer:'M9 3.2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M5 21l1-7-1.5-3.5L9 9l4.5 1.5L12 14l1 7M16 5.5q2 1.6 2 4t-2 4M19 3q3.2 2.8 3.2 6.5T19 16',
  shop:'M3 9.5 5 4h14l2 5.5M3 9.5a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M4.5 12v8.5h15V12M9.5 20.5v-5h5v5',
  bridge:'M2 9h20M2 9v9M22 9v9M2 15q5-7 10 0 5-7 10 0M7 9v3.5M12 9v6M17 9v3.5',
  ambulance:'M2.5 6.5h12v11h-12zM14.5 9.5h4l3 3.5v4.5h-7M6 17.5a2 2 0 1 0 4 0M15.5 17.5a2 2 0 1 0 4 0M8.5 9v5M6 11.5h5',
  fence:'M3 21V7l3-3 3 3v14M9 21V7l3-3 3 3v14M15 21V7l3-3 3 3v14M3 11h18M3 17h18',
  merge:'M5 20l7-7 7 7M5 12l7-7 7 7',
  swap:'M3 8h17l-5-5M21 16H4l5 5',
  crate:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10',
  hands:'M4 14V8.5a1.6 1.6 0 0 1 3.2 0V12M7.2 12V5.5a1.6 1.6 0 0 1 3.2 0V12M16.8 12V5.5a1.6 1.6 0 0 0-3.2 0V12M20 14V8.5a1.6 1.6 0 0 0-3.2 0M4 14q0 7 8 7t8-7',
  beam:'M12 3.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M10.4 8 5 21h14L13.6 8',
  knock:'M4 19h16M6 15.5l4-1.5 4 1 5-3M9.5 9.5a2 2 0 1 0 0 .1M15 4l1 2.5M19 5.5 17.5 8M20.5 9.5 18 10'
};
const names={nails:'Гвозди',flare:'Сигнальник',disc:'Диск',fuel:'Канистра',cans:'Банки',spring:'Пружина',coil:'Катушка'};
// Одна строка при первом показе карточки. Дальше — только знак.
const lines={
  nails:'Очередь гвоздей по ближнему ходоку своей улицы.',
  flare:'Огненное пятно туда, где толпа гуще.',
  disc:'Диск режет ряд дважды: туда и обратно.',
  fuel:'Следующий стрелок бьёт вдвое сильнее и поджигает.',
  cans:'Стягивает ходоков в кучу перед следующим стрелком.',
  spring:'Следующий выстрел повторится на двух других улицах.',
  coil:'От следующего выстрела искра прыгает по соседям.'
};
function icon(id,s=22,cls=''){
  return '<svg width="'+s+'" height="'+s+'" class="icon '+cls+'" data-sign="'+id+'" viewBox="0 0 24 24" fill="'+(id==='coil'?'currentColor':'none')+
    '" stroke="currentColor" stroke-width="'+(id==='coil'?1.2:1.9)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(paths[id]||paths.crate)+'"/></svg>';
}
// Тот же знак на холсте: для значков в луче и на земле.
function draw(g,id,x,y,size,color,width=1.9){
  g.save();g.translate(x-size/2,y-size/2);g.scale(size/24,size/24);
  g.lineWidth=width;g.lineCap='round';g.lineJoin='round';g.strokeStyle=color;g.fillStyle=color;
  const p=new Path2D(paths[id]||paths.crate);
  if(id==='coil')g.fill(p);
  g.stroke(p);g.restore();
}
// ---------- иллюстрации карточек ----------
const ink='#14232a',paper='#f3ead0',steel='#9fb4ba',dark='#31444c',red='#e0563a',hot='#ff8a3c',yellow='#ffd257',green='#6fd163',teal='#4fb7c4',violet='#8e96ff',brown='#8a6a45',wood='#b98a55';
const P=(d,fill,w=3.2,stroke=ink)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round"/>';
const L=(d,stroke,w=3)=>'<path d="'+d+'" fill="none" stroke="'+stroke+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round"/>';
const R=(x,y,w,h,r,fill,sw=3.2)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+ink+'" stroke-width="'+sw+'"/>';
const O=(x,y,rx,ry,fill,sw=3.2)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+fill+'" stroke="'+ink+'" stroke-width="'+sw+'"/>';
const G=(body,rot=0)=>'<g transform="rotate('+rot+' 48 48)">'+body+'</g>';
const shade='<ellipse cx="48" cy="86" rx="30" ry="6" fill="#06101588"/>';
const shelf={
  nails:G(R(16,34,58,30,6,yellow)+R(16,34,58,9,4,'#ffe7a0',0)+R(58,58,18,26,5,dark)+R(70,40,16,12,3,steel)+P('M14 44h-8v8h8',steel)+
    L('M22 71v12M31 71v14M40 71v12',paper,3.4)+L('M19 71h6M28 71h6M37 71h6',steel,3)+L('M24 42h26',ink,2.4),-8),
  flare:G(P('M14 30h52v20H42l-7 30H19l7-30H14Z',red)+R(60,27,22,26,3,'#ffd9a0')+R(78,30,7,20,2,dark)+L('M22 37h30',paper,2.6)+
    P('M84 12l3 8 8 3-8 3-3 8-3-8-8-3 8-3z',yellow,2.4)+L('M70 10l3 5M92 36l4 3',hot,3),-6),
  disc:O(48,46,34,34,steel)+P('M48 8l6 9 10-4 1 11 11 2-5 10 8 8-10 6 3 11-11 1-3 11-10-5-8 8-6-10-11 3-1-11-11-3 5-10-8-8 10-6-3-11 11-1 3-11 10 5z',paper,3)+
    O(48,46,19,19,teal)+O(48,46,7,7,dark)+L('M34 30q10-8 22-3',paper,2.6),
  fuel:G(P('M24 34l12-16h26v16h10v50H24Z',hot)+P('M36 18h26v16H36z',dark,3)+R(42,10,14,10,3,steel)+L('M34 48l28 26m0-26L34 74',ink,3.4)+
    L('M30 40v38',paper,2.6)+P('M80 22q8 10 0 18-8-8 0-18z',red,2.6),-5),
  cans:L('M6 14h84',brown,4)+L('M28 14v16M62 14v24',paper,2.6)+R(16,30,24,34,4,steel)+R(16,30,24,8,3,paper,2.6)+R(16,44,24,9,0,red,2.6)+
    R(50,38,24,34,4,yellow)+R(50,38,24,8,3,paper,2.6)+R(50,52,24,9,0,teal,2.6)+L('M82 30q6 4 6 10M84 50q8-2 10 6',paper,2.6),
  spring:O(48,80,30,7,dark)+L('M22 74q26-14 52 0M22 62q26-14 52 0M22 50q26-14 52 0M22 38q26-14 52 0',ink,9.5)+
    L('M22 74q26-14 52 0M22 62q26-14 52 0M22 50q26-14 52 0M22 38q26-14 52 0',green,5)+O(48,26,30,8,green)+L('M30 24q16-6 34 0',paper,2.4)+
    L('M12 20l-6-6M84 20l6-6M48 10V3',paper,2.8),
  coil:R(22,70,52,14,5,dark)+R(34,24,28,48,6,wood)+L('M34 34h28M34 43h28M34 52h28M34 61h28',hot,5)+O(48,20,17,9,dark)+O(48,14,9,9,violet)+
    P('M72 20l-9 14h8l-4 14 14-18h-8z',yellow,2.4)+L('M16 22l5 6M10 38h8',violet,3)
};
function art(id,width=64){
  return '<svg class="illustration" aria-hidden="true" width="'+width+'" height="'+width+'" viewBox="0 0 96 96">'+shade+(shelf[id]||shelf.nails)+'</svg>';
}
return {icon,draw,art,paths,names,lines};
})();
