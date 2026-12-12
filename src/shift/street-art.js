// Обыскиваемые места. Весь объект остаётся на улице, исчезает только вынутая вещь.
// Детали крепятся к кузову или к объекту с тем же следом на земле, что и в симуляции.
const StreetArt=(()=>{
'use strict';
const T=THREE,C=Shift,{Batch,plate}=Town;
const ink=0x203134,black=0x141e21,slate=0x4b6061,rust=0xa44930,red=0xc64127,cream=0xeee1bc,
  green=0x3c8475,lemon=0xffc15a,blue=0x428eab,silver=0x9ca9a2,leather=0x75412b;
function drink(b,x,y,z,c){
  b.cyl(x,y,z+.145,.21,.21,.29,c).cyl(x,y,z+.21,.214,.214,.054,cream)
    .cyl(x,y,z+.306,.18,.18,.041,silver);
}
function medical(b,x,y,z){
  b.box(x,y,z+.22,.78,.42,.44,red).box(x,y,z+.37,.795,.43,.09,rust);
  for(const s of [-1,1])b.box(x+s*.29,y,z+.24,.076,.46,.463,leather);
  b.box(x,y,z+.493,.33,.079,.12,ink)
    .glow(x,y-.22,z+.24,.247,.028,.075,cream).glow(x,y-.22,z+.24,.075,.028,.247,cream)
    .glow(x,y-.109,z+.447,.244,.065,.016,cream).glow(x,y-.109,z+.448,.068,.181,.017,cream);
}
// Крышка и запас в углублении кузова. На машинах развоза появляются только после ночи.
function car(s,g,fixed,icon,stock){
  if(s.kind==='ambulance'){
    fixed.box(-.38,-1.158,.477,1.52,.51,.146,slate)
      .box(-.38,-1.19,.561,1.53,.39,.04,silver);
    for(const dir of [-1,1])fixed.box(-.38+dir*.64,-1.12,.378,.087,.23,.17,ink)
      .box(-.38+dir*.739,-1.109,1.537,.066,.048,1.635,slate);
    medical(stock,-.38,-1.235,.595);
    return;
  }
  const front=s.kind==='hood',dir=front?1:-1,x=dir*1.94,c=g.userData.color;
  const b=s.id==='east'||s.id==='west'?icon:fixed;
  b.box(x,0,1.214,.662,1.56,.058,black)
    .box(dir*1.57,0,1.606,.096,1.68,.926,c,0,0,-dir*.31)
    .box(dir*1.61,0,1.577,.099,1.48,.707,ink,0,0,-dir*.31)
    .box(dir*1.75,0,2.035,.119,1.65,.098,c);
  for(const j of [-1,1]){
    b.box(x,j*.779,1.274,.62,.094,.138,c).box(dir*1.785,j*.671,1.49,.051,.056,.572,slate,0,0,dir*.44);
  }
  if(front){
    for(let i=0;i<5;i++)b.box(x,(i-2)*.138,1.32,.414,.086,.165,slate);
    stock.box(x,-.532,1.405,.43,.31,.294,lemon).cyl(x,-.55,1.571,.167,.167,.055,black);
  }else if(s.id==='car'||s.id==='depot'){
    stock.box(x,0,1.415,.52,.86,.353,red).box(x,0,1.6,.234,.072,.022,cream).box(x,0,1.601,.072,.229,.024,cream);
    stock.box(x,.46,1.432,.36,.19,.39,blue);
  }else{
    for(let i=0;i<3;i++)stock.box(x,(i-1)*.34,1.437,.42,.315,.387,[leather,cream,lemon][i],0,0,.074*i);
    stock.box(x,0,1.632,.089,1.12,.045,slate);
  }
}
// Автомат обращён к пешеходу со стороны моста.
function drinks(g,b,stock){
  const face=new T.Group();face.rotation.y=-Math.PI/2;g.add(face);
  const a=new Batch();
  a.box(0,0,1.147,2.03,1.105,2.25,0x296876).box(0,0,.177,2.075,1.163,.298,ink)
    .box(0,0,2.286,2.156,1.218,.16,cream).box(-.211,-.534,1.345,1.384,.104,1.486,black)
    .box(.721,-.585,1.263,.343,.128,.974,slate)
    .glow(.721,-.659,1.533,.23,.039,.159,0x92e4c1)
    .box(-.211,-.589,.403,.944,.121,.27,black).box(-.211,-.636,.27,1.093,.138,.049,silver);
  for(let i=0;i<3;i++)a.box(-.211,-.574,.719+i*.413,1.37,.174,.064,silver)
    .box(.721,-.664,1.31-i*.15,.151,.039,.082,i?cream:lemon);
  for(let j=0;j<3;j++)for(let i=0;i<4;i++){
    if(i===2&&j===1||i+j===0)continue;
    drink(stock,-.622+i*.28,-.603,.752+j*.414,[red,green,lemon,blue][(i+j)%4]);
  }
  a.box(1.02,0,1.28,.026,.87,1.449,cream)
    .box(1.036,0,1.174,.038,.36,.964,red).box(1.036,0,1.7,.04,.166,.211,red)
    .box(1.06,0,1.171,.036,.388,.251,cream);
  a.build(face);plate(face,'НАПИТКИ',1.714,.318,'#ab432a',0,-.61,2.177,0,-.324);
  return face;
}
function booth(s,g,b,stock){
  const w=s.o.w,d=s.o.h,f=-d*.5;
  if(s.kind==='tickets'){
    b.box(0,0,.474,w,d,.949,0x2d6466).box(0,d*.42,1.585,w,.147,1.461,slate)
      .box(0,f,1.024,w+.131,.378,.136,cream).box(0,0,2.313,w+.24,d+.34,.174,ink)
      .box(0,0,2.436,w+.296,d+.387,.113,green);
    for(const t of [-1,1])b.box(t*(w*.5-.062),0,1.495,.129,d,1.407,green)
      .box(t*.271,f+.025,1.598,.053,.069,1.157,cream);
    for(let i=0;i<3;i++)b.box(0,f+.027,1.56+i*.205,1.616,.054,.041,cream);
    b.box(0,f-.012,.54,1.183,.079,.393,cream);
    for(const t of [-1,1])b.box(t*.391,f-.062,.53,.174,.039,.169,green);
    plate(g,'КАССА',1.795,.449,'#b04a31',0,f-.16,2.261,0,-.45);
    // Стационарная рация остаётся на стойке и после обыска.
    b.box(-.45,f-.044,1.23,.47,.29,.322,ink).box(-.45,f-.198,1.26,.353,.035,.149,cream)
      .box(-.51,f-.219,1.26,.16,.026,.072,green).box(-.33,f-.222,1.254,.069,.027,.077,red)
      .box(-.626,f-.04,1.605,.029,.035,.482,slate);
    stock.box(.121,f-.023,1.136,.518,.334,.089,lemon,.131).box(.125,f-.021,1.195,.394,.295,.042,cream,.171);
    return;
  }
  if(s.kind==='cart'){
    b.box(0,0,.785,w-.061,d-.211,.746,0x72442b).box(0,0,1.162,w+.042,d-.129,.111,leather);
    for(const t of [-1,1]){
      b.box(t*(w/2-.117),.15,1.65,.082,.092,1.181,cream);
      for(const u of [-1,1])b.cyl(t*(w*.5-.069),u*.58,.327,.612,.612,.141,ink,0,0,Math.PI/2)
        .cyl(t*w*.5,u*.58,.327,.327,.327,.061,silver,0,0,Math.PI/2);
    }
    for(let i=0;i<7;i++){
      const c=i%2?rust:cream,x=(i-3)*.255;
      b.box(x,0,2.222,.254,d+.154,.083,c,0,.1).box(x,f-.069,2.044,.254,.078,.147,c);
    }
    for(let i=0;i<4;i++)drink(stock,(i-1.5)*.303,-.443,1.219,i%2?green:blue);
    return;
  }
  const service=s.kind==='service',color=service?0x687777:green;
  b.box(0,0,1.01,w,d,2.02,color).box(0,0,.11,w+.053,d+.07,.206,ink)
    .box(0,0,2.049,w+.085,d+.08,.111,service?slate:lemon)
    .box(0,f-.049,1.14,w-.178,.092,1.51,black);
  if(service){
    for(const t of [-1,1]){
      b.box(t*w*.22,f-.121,1.143,w*.397,.082,1.436,color);
      for(let j=0;j<4;j++)b.box(t*w*.211,f-.17,.541+j*.092,w*.297,.064,.03,ink);
    }
    b.box(-.324,f-.182,1.524,.36,.016,.36,lemon,0,0,.782)
      .box(.104,f-.156,1.097,.079,.071,.285,ink);
    stock.box(0,f-.139,.296,.883,.355,.183,lemon);
    plate(g,'ЛИНИЯ',1.331,.289,'#384a49',0,f-.123,2.035,0,-.396);
  }else{
    b.box(0,f-.117,.877,w-.261,.08,.898,green).box(0,f-.094,1.673,w-.19,.34,.225,green,0,-.405);
    stock.box(-.103,f-.131,1.405,.506,.36,.116,0xabb7bf,-.08).box(.042,f-.151,1.471,.393,.291,.097,rust);
    plate(g,'ВЕЩИ',1.282,.329,'#b56131',0,f-.134,1.982,0,-.479);
    b.box(0,f-.207,.897,.389,.036,.459,cream).box(0,f-.207,1.033,.638,.036,.176,cream);
  }
}

// Отдельные группы для сигнала, оставшегося запаса и постоянной части.
// Кузов и подсветка имеют одного родителя и одинаково уходят из-под камеры.
function mount(town){
  const holders=new Map();
  for(const [g,o] of town.props){
    const s=C.siteByProp.get(o);if(!s)continue;
    const body=new Batch(),lit=new Batch(),items=new Batch();
    let holder=g;
    if(o.kind==='car'||o.kind==='ambulance')car(s,g,body,lit,items);
    else if(s.kind==='drinks')holder=drinks(g,body,items);
    else booth(s,g,body,items);
    const x=s.kind==='ambulance'?-.38:s.kind==='hood'?1.91:s.kind==='trunk'?-1.944:0;
    const y=s.kind==='ambulance'?-1.429:o.kind==='car'?0:s.kind==='drinks'?-.654:-o.h/2-.157;
    const z=o.kind==='car'?1.666:s.kind==='ambulance'?.564:s.kind==='cart'?.756:.402;
    lit.glow(x,y,z,.221,.069,.074,lemon);
    body.build(g);
    const ready=lit.build(holder),stock=items.build(holder);
    ready.visible=stock.visible=false;
    let remaining;
    if(s.kind==='ambulance'){
      stock.name='cargo-kit';
      const rolls=new Batch();
      for(const x of [-.65,-.35,-.05])rolls.cyl(x,-1.257,.693,.226,.226,.206,cream)
        .cyl(x,-1.257,.801,.113,.113,.016,leather);
      remaining=rolls.build(holder);remaining.name='left-kit';remaining.visible=false;
    }
    holders.set(s,{ready,stock,remaining});
  }
  let source;
  return r=>{
    if(r.loot!==source){
      source=r.loot;
      for(const place of holders.values()){
        place.ready.visible=place.stock.visible=false;
        if(place.remaining)place.remaining.visible=false;
      }
    }
    for(const a of r.loot){
      const site=C.siteOf(a);if(!site)continue;
      const place=holders.get(site);
      place.ready.visible=!a.open||(a.delivery&&C.contents(a));
      if(place.remaining){
        place.stock.visible=!!a.goods.kit;
        place.remaining.visible=!place.stock.visible&&!!C.contents(a);
      }else place.stock.visible=!a.open||!!C.contents(a);
    }
  };
}
// В помещении видна сама находка. Когда игрок оставляет вещи или погибает,
// на земле действительно остаётся его походная сумка.
function goods(a){
  const b=new Batch(),g=new T.Group();
  const c=a.goods;
  const quest=a.id==='battery'||a.id==='key'?new Batch():null;
  if(a.dropped){
    b.box(0,0,.259,.686,.82,.401,0x44615a)
      .box(0,-.262,.383,.63,.36,.225,0x5c7767)
      .box(0,.154,.461,.61,.387,.128,leather)
      .box(0,.429,.368,.289,.089,.111,ink);
    for(const t of [-1,1])b.box(t*.209,0,.31,.076,.843,.459,leather)
      .box(t*.207,-.21,.563,.115,.139,.04,lemon);
  }else if(a.id==='battery'){
    drink(b,0,0,.017,blue);
    quest.box(0,0,.246,.703,.512,.438,slate).box(0,0,.486,.735,.531,.079,ink)
      .box(0,-.26,.253,.561,.025,.253,lemon);
    for(const s of [-1,1])quest.cyl(s*.24,.03,.551,.113,.113,.07,s<0?red:silver);
    quest.box(0,.211,.608,.365,.095,.159,ink);
  }else if(a.id==='key'||a.id==='parcel'||a.id==='mail'){
    b.box(0,0,.056,.714,.464,.058,0xb58d62,-.212)
      .box(.093,.049,.104,.506,.412,.035,cream,.165).box(.041,.009,.143,.54,.343,.049,0x846044,-.075);
    if(a.id==='key'){
      quest.cyl(-.2,.06,.192,.192,.192,.046,lemon).box(.02,.06,.19,.345,.061,.045,lemon)
        .box(.127,.019,.19,.076,.125,.043,lemon);
    }else b.box(.119,0,.207,.211,.224,.141,lemon);
  }else if(a.id==='box'||a.id==='crate'){
    for(let j=0;j<2;j++)b.box(.05-j*.056,0,.088+j*.121,.844,.522,.129,[leather,green][j],.15*j);
    for(let j=0;j<2;j++){
      const x=-.245+j*.296;
      b.cyl(x,0,.421,.219,.219,.305,silver)
        .cyl(x,0,.603,.175,.175,.06,slate).cyl(x,0,.641,.118,.118,.022,black);
    }
  }else if(a.id==='cold'){
    b.box(0,0,.245,1.02,.58,.452,blue).box(0,0,.493,1.038,.588,.103,cream)
      .box(0,0,.561,.902,.454,.049,ink).box(0,.35,.72,1.012,.084,.524,blue,0,.261);
    for(let j=0;j<3;j++)drink(b,(j-1)*.242,0,.513,j===1?red:cream);
    for(const s of [-1,1])b.box(.364*s,0,.29,.085,.595,.482,slate);
  }else if(a.id==='garage'||a.id==='hose'||a.id==='spares'){
    b.box(0,0,.082,.85,.568,.109,leather).box(0,.265,.289,.825,.088,.39,rust,0,.262);
    for(let i=0;i<4;i++)b.box((i-1.5)*.177,-.081,.169,.128,.26,.081,i===1?lemon:silver,.084*i);
  }else if(c.band||c.pills){
    if(c.pills)medical(b,0,0,.022);
    else for(let j=0;j<3;j++)b.box(-.07+j*.059,0,.121+j*.134,.673,.45,.147,[cream,green,0x91aba6][j],.181*j);
  }else if(c.water||c.ration||c.coffee){
    b.box(0,0,.071,.862,.539,.106,0x9b6946);
    for(let i=0;i<3;i++)drink(b,(i-1)*.243,.055*(i%2),.135,[c.coffee?leather:blue,cream,c.ration?red:blue][i]);
  }else{
    for(let j=0;j<3;j++)b.box(.05-j*.056,0,.092+j*.122,.747,.499,.135,[leather,cream,green][j],.15*j);
  }
  b.glow(0,-.28,.162,.148,.037,.072,lemon);
  g.userData.supplies=b.build(g);
  if(quest){
    const prize=g.userData.prize=quest.build(g);
    prize.name='cargo-'+a.id;
  }
  return g;
}
return {mount,goods};
})();
