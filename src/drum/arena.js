// Арена «Двора-барабана»: площадь перед убежищем из тех же деталей, что и город «Ночной смены».
// Мир: x на восток, y на север, высота вверх. В three это (x, высота, −y).
const DrumArena=(()=>{
'use strict';
const T=THREE,F=DrumField,{CFG,RAD,TAU,polar,streets,nests,sites}=F,Y=CFG.yard,{Batch,canvas}=Town;
const ink=0x18262c,black=0x10191d,slate=0x47585c,steel=0x9fb1b3,rust=0x9c4a2e,wood=0x8b6a45,plank=0xa98152,
  cream=0xe6dcb6,brick=0x8e4b3c,concrete=0x66757a,dark=0x26353b,hazard=0xe9b93f,glass=0x24404a,warm=0xffc673;
// Цвет и знак каждого заряда: цвет луча всегда дублируется формой.
const tint={nails:0xe4edf2,flare:0xff5a3c,disc:0x7fd8ea,fuel:0xff9a2e,cans:0xffe066,spring:0x7ee06c,coil:0x9aa2ff};
const css=id=>'#'+tint[id].toString(16).padStart(6,'0');
const lcg=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const at=(o,x,y,h=0)=>(o.position.set(x,h,-y),o);
// ---------- земля ----------
const GW=44,GH=48,GX=-22,GY=35,S=24;      // полотно 44×48 м, левый верхний угол в (−22; 35), 24 px на метр
function ground(){
  const rnd=lcg(4107),px=x=>(x-GX)*S,py=y=>(GY-y)*S;
  const tex=canvas(GW*S,GH*S,(g,W,H)=>{
    g.fillStyle='#22333b';g.fillRect(0,0,W,H);
    for(let i=0;i<1500;i++){
      const x=rnd()*W,y=rnd()*H,r=6+rnd()*38;
      g.fillStyle=rnd()<.5?'rgba(120,150,150,.03)':'rgba(4,10,14,.06)';g.beginPath();g.ellipse(x,y,r,r*(.5+rnd()*.6),rnd()*3,0,TAU);g.fill();
    }
    // плитка площади
    g.fillStyle='#2b3e46';g.fillRect(px(-10),py(19.9),20*S,16.6*S);
    g.strokeStyle='rgba(160,190,190,.055)';g.lineWidth=1;
    for(let x=-10;x<=10;x+=1){g.beginPath();g.moveTo(px(x),py(19.9));g.lineTo(px(x),py(3.3));g.stroke();}
    for(let y=3.3;y<=19.9;y+=1){g.beginPath();g.moveTo(px(-10),py(y));g.lineTo(px(10),py(y));g.stroke();}
    // три улицы: накатанные полосы от выхода к ограде
    g.lineCap='round';g.lineJoin='round';
    for(const [w,c] of [[3.3,'rgba(10,18,22,.5)'],[2.95,'#364b54']])for(const st of streets){
      g.strokeStyle=c;g.lineWidth=w*S;g.beginPath();
      st.path.forEach((p,i)=>i?g.lineTo(px(p[0]),py(p[1])):g.moveTo(px(p[0]),py(p[1])));g.stroke();
    }
    g.setLineDash([S*.55,S*.75]);g.strokeStyle='rgba(225,215,170,.2)';g.lineWidth=3;
    for(const st of streets){g.beginPath();st.path.forEach((p,i)=>i?g.lineTo(px(p[0]),py(p[1])):g.moveTo(px(p[0]),py(p[1])));g.stroke();}
    g.setLineDash([]);
    // рельсы и брусчатка между ними
    const ry=CFG.tram.y;
    g.fillStyle='#263238';g.fillRect(0,py(ry+1.25),W,2.5*S);
    for(let x=0;x<W;x+=S*.42)for(let k=0;k<6;k++){
      g.fillStyle=rnd()<.5?'rgba(150,170,170,.07)':'rgba(0,0,0,.1)';g.fillRect(x+1,py(ry+1.25)+k*S*.417+1,S*.42-2,S*.417-2);
    }
    for(const d of [-.72,.72]){
      g.fillStyle='#0f181c';g.fillRect(0,py(ry+d)-5,W,10);
      g.fillStyle='#9fb2b4';g.fillRect(0,py(ry+d)-2,W,3);g.fillStyle='#dfeaea';g.fillRect(0,py(ry+d)-2,W,1);
    }
    // зебра у моста, люки, трещины, лужи
    g.fillStyle='rgba(226,220,190,.3)';for(let x=-1.2;x<1.2;x+=.6)g.fillRect(px(x),py(19.7),S*.34,S*1.5);
    for(const [x,y] of [[-5.6,5.1],[1.1,9.4],[5.3,12.2],[-0.6,15.4]]){
      g.fillStyle='#172227';g.beginPath();g.arc(px(x),py(y),S*.36,0,TAU);g.fill();
      g.strokeStyle='rgba(170,190,190,.28)';g.lineWidth=2;g.beginPath();g.arc(px(x),py(y),S*.3,0,TAU);g.stroke();
      g.beginPath();g.moveTo(px(x)-S*.2,py(y));g.lineTo(px(x)+S*.2,py(y));g.stroke();
    }
    g.strokeStyle='rgba(6,12,15,.5)';g.lineWidth=1.6;
    for(let i=0;i<46;i++){
      let x=px(-9+rnd()*18),y=py(3+rnd()*17);g.beginPath();g.moveTo(x,y);
      for(let k=0;k<5;k++){x+=(rnd()-.5)*S*1.1;y+=(rnd()-.5)*S*1.1;g.lineTo(x,y);}g.stroke();
    }
    for(const [x,y,r] of [[-6.2,8.6,1.2],[5.9,6.1,1],[.9,13.9,.8],[-1.2,5.2,.7],[4.9,16.6,1.1],[-5.2,11.9,.7]]){
      const G=g.createRadialGradient(px(x),py(y),2,px(x),py(y),r*S);
      G.addColorStop(0,'rgba(8,16,22,.78)');G.addColorStop(.75,'rgba(10,20,28,.6)');G.addColorStop(1,'rgba(10,20,28,0)');
      g.fillStyle=G;g.beginPath();g.ellipse(px(x),py(y),r*S,r*S*.62,rnd()*3,0,TAU);g.fill();
      g.strokeStyle='rgba(150,200,215,.16)';g.lineWidth=1.5;g.beginPath();g.ellipse(px(x)+3,py(y)-2,r*S*.55,r*S*.3,.4,3.4,5.6);g.stroke();
    }
    // двор: бетонные плиты, кольцо площадок и стрелки хода луча
    const yard=()=>{
      g.beginPath();g.arc(px(0),py(0),Y.R*S,-Y.to*RAD,-Y.from*RAD,false);
      g.lineTo(px(F.arcEnd.x),py(Y.wall));g.lineTo(px(-F.arcEnd.x),py(Y.wall));g.closePath();
    };
    yard();g.fillStyle='#3b4b4b';g.fill();
    g.save();yard();g.clip();
    for(let i=0;i<260;i++){
      g.fillStyle=rnd()<.5?'rgba(210,225,215,.035)':'rgba(0,0,0,.06)';
      g.fillRect(px(-4+rnd()*8),py(4-rnd()*6),S*(.3+rnd()*1.2),S*(.2+rnd()*.8));
    }
    g.strokeStyle='rgba(12,22,26,.42)';g.lineWidth=2;
    for(let k=1;k<=3;k++){g.beginPath();g.arc(px(0),py(0),k*.95*S,0,TAU);g.stroke();}
    for(let a=0;a<180;a+=22.5){g.beginPath();g.moveTo(px(0),py(0));g.lineTo(px(4*Math.cos(a*RAD)),py(4*Math.sin(a*RAD)));g.stroke();}
    g.restore();
    yard();g.strokeStyle='rgba(8,16,20,.9)';g.lineWidth=7;g.stroke();
    g.strokeStyle='rgba(233,185,63,.5)';g.lineWidth=3;g.setLineDash([9,7]);
    g.beginPath();g.arc(px(0),py(0),Y.pad*S,-168*RAD,-12*RAD,false);g.stroke();g.setLineDash([]);
    for(const n of nests){
      const x=px(n.pad.x),y=py(n.pad.y);
      g.fillStyle='#34423f';g.beginPath();g.arc(x,y,Y.padR*S,0,TAU);g.fill();
      // сама разметка тусклая: ярко площадка горит, только пока вещь в руках
      g.strokeStyle='rgba(240,205,120,.44)';g.lineWidth=3.5;g.beginPath();g.arc(x,y,Y.padR*S-3,0,TAU);g.stroke();
      g.strokeStyle='rgba(240,205,120,.16)';g.lineWidth=2;g.beginPath();g.arc(x,y,Y.padR*S-9,0,TAU);g.stroke();
    }
    // стрелки между площадками: луч идёт слева направо
    g.fillStyle='rgba(240,205,120,.55)';
    for(let i=0;i<5;i++){
      const deg=(nests[i].deg+nests[i+1].deg)/2,p=polar(Y.pad,deg),a=(deg-90)*RAD;
      g.save();g.translate(px(p.x),py(p.y));g.rotate(-a);
      g.beginPath();g.moveTo(S*.2,0);g.lineTo(-S*.14,-S*.17);g.lineTo(-S*.05,0);g.lineTo(-S*.14,S*.17);g.closePath();g.fill();g.restore();
    }
    // тёплое пятно у входа в убежище
    const D=g.createRadialGradient(px(0),py(Y.wall),4,px(0),py(Y.wall),S*3.1);
    D.addColorStop(0,'rgba(255,190,110,.34)');D.addColorStop(1,'rgba(255,190,110,0)');
    g.save();yard();g.clip();g.fillStyle=D;g.fillRect(px(-4),py(1.4),8*S,3.4*S);g.restore();
    // за кадром темнее
    const V=g.createRadialGradient(px(0),py(9),S*9,px(0),py(9),S*27);
    V.addColorStop(0,'rgba(5,10,14,0)');V.addColorStop(1,'rgba(5,10,14,.6)');g.fillStyle=V;g.fillRect(0,0,W,H);
  });
  tex.anisotropy=8;
  const mesh=new T.Mesh(new T.PlaneGeometry(GW,GH),new T.MeshLambertMaterial({map:tex}));
  mesh.rotation.x=-Math.PI/2;mesh.position.set(GX+GW/2,0,-(GY-GH/2));mesh.receiveShadow=true;
  return mesh;
}
// Мягкое пятно света на земле: дешевле настоящего фонаря.
const glowTex=(()=>{let t;return()=>t||(t=canvas(128,128,(g,W)=>{
  const G=g.createRadialGradient(W/2,W/2,0,W/2,W/2,W/2);
  G.addColorStop(0,'rgba(255,255,255,1)');G.addColorStop(.45,'rgba(255,255,255,.42)');G.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=G;g.fillRect(0,0,W,W);
}));})();
function pool(parent,x,y,r,color,opacity=.5,h=.03){
  const m=new T.Mesh(new T.PlaneGeometry(r*2,r*2),new T.MeshBasicMaterial({map:glowTex(),color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}));
  m.rotation.x=-Math.PI/2;at(m,x,y,h);m.renderOrder=2;parent.add(m);return m;
}
// ---------- заряды ----------
// Маленькая модель заряда: одна и та же на гнезде, в руках, на земле и на месте обыска.
const MODELS={disc:['item_disc',.62,0,.05],coil:['item_coil',.64,0,.02],nails:['item_nailer',.62,Math.PI,.06]};
function item(id){
  const g=new T.Group(),b=new Batch(),c=tint[id];
  g.userData.id=id;
  const ready=MODELS[id]&&Assets.has(MODELS[id][0])?Assets.spawn(MODELS[id][0]):null;
  if(ready){
    // модель из общего набора проекта: подставка в цвет заряда, сверху сама вещь
    const [,size,yaw,lift]=MODELS[id],box=new T.Box3().setFromObject(ready),h=box.max.y-box.min.y||1;
    ready.scale.setScalar(size/h);ready.rotation.y=yaw;ready.position.y=lift+.06;
    ready.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;}});
    b.cyl(0,0,.03,.5,.5,.06,0x26343a).cyl(0,0,.065,.44,.44,.02,c);
    b.build(g);g.add(ready);
    g.traverse(o=>{if(o.isInstancedMesh){o.castShadow=false;o.receiveShadow=false;}});
    return g;
  }
  if(id==='nails'){
    b.box(0,0,.11,.46,.34,.22,0x3a4a52).box(0,0,.235,.5,.38,.04,hazard).box(0,.02,.3,.1,.26,.12,steel)
      .box(.08,0,.42,.34,.12,.16,0xd8a23a).box(-.1,0,.36,.1,.1,.2,0x2a363c).box(.27,0,.42,.1,.05,.05,steel);
    for(let k=0;k<5;k++)b.box(-.16+k*.08,-.12,.29,.02,.02,.14,c);
  }else if(id==='flare'){
    b.box(0,0,.05,.42,.3,.1,0x3a2a26).cyl(.02,0,.3,.17,.17,.34,c,0,0,Math.PI/2).cyl(.2,0,.3,.2,.2,.06,0xffd9a0,0,0,Math.PI/2)
      .box(-.14,0,.17,.1,.12,.24,0x4a3028).box(-.02,0,.44,.2,.05,.05,0x2a1d1a).cyl(-.24,.08,.16,.09,.09,.2,0xffc24a).cyl(-.24,-.08,.16,.09,.09,.2,0xffc24a);
  }else if(id==='disc'){
    b.cyl(0,0,.34,.62,.62,.045,0xcfe3ea,0,Math.PI/2).cyl(0,0,.34,.2,.2,.07,0x33474f,0,Math.PI/2).box(0,0,.04,.4,.22,.08,0x2c3b42);
    for(let k=0;k<10;k++){const a=k/10*TAU;b.box(Math.cos(a)*.31,0,.34+Math.sin(a)*.31,.09,.04,.09,c,0,a);}
  }else if(id==='fuel'){
    b.box(0,0,.26,.36,.2,.44,c).box(0,0,.26,.37,.06,.3,0xd9761c).box(.1,0,.52,.1,.1,.08,0x2b2420).box(-.06,0,.53,.2,.05,.05,0x2b2420)
      .box(0,.105,.27,.2,.01,.2,hazard).box(0,0,.03,.4,.24,.05,0x3a2c22);
  }else if(id==='cans'){
    b.box(0,0,.56,.56,.035,.035,0x5b4a36).box(-.27,0,.3,.035,.035,.56,0x5b4a36).box(.27,0,.3,.035,.035,.56,0x5b4a36).box(0,0,.03,.62,.2,.05,0x3a2c22);
    for(const [k,col] of [[-.16,0xc9d3d6],[0,c],[.16,0xe0694a]]){b.box(k,0,.47,.012,.012,.16,0x8b8b80).cyl(k,0,.32,.13,.13,.17,col).cyl(k,0,.32,.135,.135,.05,0xf4f0dd);}
  }else if(id==='spring'){
    b.cyl(0,0,.04,.44,.44,.07,0x2d3a33).cyl(0,0,.6,.36,.36,.05,0x2d3a33);
    for(let k=0;k<5;k++){b.cyl(0,0,.13+k*.1,.38,.38,.045,k%2?0x58b84a:c);b.cyl(0,0,.13+k*.1,.26,.26,.05,0x1c2a24);}
  }else{
    b.cyl(0,0,.05,.4,.4,.09,0x2a2f4a).cyl(0,0,.32,.2,.2,.46,0xb8733a).cyl(0,0,.6,.3,.3,.05,0x2a2f4a);
    for(let k=0;k<4;k++)b.cyl(0,0,.16+k*.1,.24,.24,.03,0xe0a15a);
    b.add('ball',0,0,.72,.22,.22,.22,c);
  }
  b.build(g);
  g.traverse(o=>{if(o.isInstancedMesh){o.castShadow=false;o.receiveShadow=false;}});
  return g;
}
// ---------- постройки ----------
function fenceSection(parent,st,k){
  // Четыре вида одной секции: целая, помятая, пробитая, на последнем издыхании.
  const root=new T.Group();parent.add(root);
  const views=[];
  for(let stage=0;stage<4;stage++){
    const b=new Batch(),rnd=lcg(77+k*13),step=5,R=Y.R;
    for(let deg=st.arc[0];deg<st.arc[1]-.1;deg+=step){
      const mid=(deg+step/2),p=polar(R,mid),yaw=(mid-90)*RAD,w=R*step*RAD+.03;
      const u=rnd(),v=rnd(),hurt=u<stage*.3,gone=hurt&&v<.34*stage,lean=hurt?(v-.5)*.5*stage:0;
      // столбик между пролётами
      const q=polar(R,deg);
      b.box(q.x,q.y,.72,.09,.09,1.44,stage>1&&rnd()<.3?rust:slate,(deg-90)*RAD,0,stage>1?(rnd()-.5)*.24:0);
      if(gone){
        // выбитый пролёт: обломки на земле с внешней стороны
        const o=polar(R+.5+v,mid);
        b.box(o.x,o.y,.05,w*.8,.5,.05,rust,yaw+v*2,0,0).box(o.x+.2,o.y-.1,.04,.3,.12,.05,plank,yaw+1+u*2);
        continue;
      }
      const kind=Math.floor(rnd()*3);
      if(kind===0){
        // профлист
        b.box(p.x,p.y,.66,w,.05,1.2,hurt?0x6b7a7c:0x7f9194,yaw,lean,0);
        for(const s of [-.3,0,.3])b.box(p.x+Math.sin(-yaw)*0+Math.cos(yaw)*s*w,p.y+Math.sin(yaw)*s*w,.66,.02,.07,1.2,0x55676a,yaw,lean,0);
        b.box(p.x,p.y,1.28,w,.07,.06,slate,yaw,lean,0);
      }else if(kind===1){
        // доски
        for(const s of [-.33,0,.33]){
          const h=1.05+rnd()*.26;
          if(hurt&&rnd()<.4)continue;
          b.box(p.x+Math.cos(yaw)*s*w,p.y+Math.sin(yaw)*s*w,h/2+.04,w*.3,.045,h,rnd()<.5?plank:wood,yaw,lean,(rnd()-.5)*.07*(1+stage));
        }
        b.box(p.x,p.y,.95,w,.06,.07,0x5e4a33,yaw,lean,0).box(p.x,p.y,.4,w,.06,.07,0x5e4a33,yaw,lean,0);
      }else{
        // сетка в раме
        b.box(p.x,p.y,1.26,w,.06,.06,slate,yaw,lean,0).box(p.x,p.y,.1,w,.06,.06,slate,yaw,lean,0);
        for(let j=1;j<7;j++)b.box(p.x,p.y,.1+j*.165,w,.014,.014,0x8ea1a4,yaw,lean,0);
        for(const s of [-.36,-.12,.12,.36])b.box(p.x+Math.cos(yaw)*s*w,p.y+Math.sin(yaw)*s*w,.68,.014,.014,1.16,0x8ea1a4,yaw,lean,0);
        if(rnd()<.5)b.box(p.x,p.y,.72,w*.6,.03,.42,hazard,yaw,lean,0);
      }
      if(hurt&&stage>1)b.box(p.x,p.y,.5,w*.5,.09,.3,rust,yaw+.2,lean,.3);
    }
    const q=polar(Y.R,st.arc[1]);b.box(q.x,q.y,.72,.09,.09,1.44,slate,(st.arc[1]-90)*RAD);
    const view=b.build(root);view.visible=stage===0;views.push(view);
  }
  // фонарь секции: загорается красным, когда секция на исходе
  const mid=polar(Y.R,st.axis),lamp=new T.Mesh(new T.SphereGeometry(.09,10,8),new T.MeshBasicMaterial({color:0x4de3a8}));
  at(lamp,mid.x,mid.y,1.62);root.add(lamp);
  const halo=pool(root,mid.x,mid.y,1.6,0xff3b2a,0,.05);
  return {root,views,lamp,halo,stage:0,shake:0};
}
function nestPost(parent,n){
  const g=new T.Group();at(g,n.x,n.y);g.rotation.y=(n.deg-90)*RAD;parent.add(g);
  const b=new Batch();
  // столб, площадка и кронштейн с лампочками уровня на стороне двора
  b.box(0,0,.9,.2,.2,1.8,0x33454b).box(0,0,.06,.36,.36,.12,black).box(0,0,1.83,.66,.66,.08,0x2a393f).box(0,0,1.88,.58,.58,.03,hazard)
    .box(0,-.2,1.5,.3,.05,.2,black).box(0,.16,1.2,.08,.3,.08,0x33454b,0,.5,0);
  b.build(g);
  const pips=[];
  for(let k=0;k<3;k++){
    const m=new T.Mesh(new T.BoxGeometry(.07,.09,.03),new T.MeshBasicMaterial({color:0x1b2a30}));
    m.position.set(-.09+k*.09,1.5,.235);g.add(m);pips.push(m);
  }
  const seat=new T.Group();seat.position.set(0,1.9,0);g.add(seat);
  const flash=pool(parent,n.x,n.y,1.5,0xffffff,0,2.05);
  const ring=new T.Mesh(new T.RingGeometry(Y.padR-.1,Y.padR+.04,40),new T.MeshBasicMaterial({color:0xffe9a8,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));
  ring.rotation.x=-Math.PI/2;at(ring,n.pad.x,n.pad.y,.04);ring.renderOrder=3;parent.add(ring);
  const fill=pool(parent,n.pad.x,n.pad.y,Y.padR*1.35,0xffe9a8,0,.035);
  return {g,pips,seat,flash,ring,fill,key:'',model:null,kick:0};
}
function car(parent,x,y,color,ambulance){
  // Машина из той же мастерской, что в «Ночной смене», развёрнута багажником к двору.
  const g=Town.vehicle(parent,{x0:x,y0:y,kind:ambulance?'ambulance':'car',rot:Math.PI/2,w:ambulance?4.4:4.1},ambulance?0:0);
  g.rotation.y=Math.PI/2;
  if(!ambulance)g.traverse(o=>{if(o.isInstancedMesh){const c=new T.Color();for(let i=0;i<o.count;i++){o.getColorAt(i,c);if(c.getHex()===0xb45135)o.setColorAt(i,c.setHex(color));}o.instanceColor.needsUpdate=true;}});
  return g;
}
function build(scene){
  const world=new T.Group();scene.add(world);
  world.add(ground());
  const b=new Batch(),rnd=lcg(90210);
  // ---- вход в убежище: низкая стена, спуск и гермодверь ----
  const wy=Y.wall;
  b.box(-2.75,wy-.28,.5,3.5,.56,1,concrete).box(2.75,wy-.28,.5,3.5,.56,1,concrete).box(-2.75,wy-.28,1.03,3.6,.66,.07,0x7d8b8e).box(2.75,wy-.28,1.03,3.6,.66,.07,0x7d8b8e);
  for(const s of [-1,1]){
    b.box(s*4.35,wy+.95,.5,.5,3,1,concrete).box(s*4.35,wy+.95,1.03,.6,3.1,.07,0x7d8b8e);
    for(let k=0;k<5;k++)b.box(s*(1.25+k*.62),wy-.28,1.2,.5,.3,.22,k%2?0x6d6a4e:0x7a7656,(rnd()-.5)*.3);
    b.box(s*1.02,wy-.3,.75,.14,.62,1.5,0x4b5a5f).box(s*1.02,wy-.3,1.53,.2,.7,.08,hazard);
  }
  b.box(0,wy-.42,.04,1.9,.9,.08,0x2a363b).box(0,wy-.6,.6,1.7,.1,1.2,0x55676b).box(0,wy-.55,.62,.1,.08,.9,0x7d8e90).box(.5,wy-.55,.6,.22,.1,.22,hazard)
    .glow(0,wy-.2,1.62,1.3,.1,.14,warm).box(0,wy-.26,1.62,1.5,.14,.2,0x2a363b);
  // убежище за стеной: бетонная крыша с люком, вытяжками, мешками и антенной
  const ry=wy-4.2;
  b.box(0,ry,.8,9.6,7.2,1.6,0x4a585c).box(0,ry,1.63,9.9,7.5,.08,0x687a7e).box(0,wy-.75,1.72,9.9,.2,.18,0x7d8b8e);
  for(const x of [-3.2,-1.1,1.1,3.2])b.box(x,ry,1.68,.04,7.2,.02,0x39464a);
  for(const y of [ry-1.6,ry+1.4])b.box(0,y,1.68,9.6,.04,.02,0x39464a);
  b.cyl(-2.2,ry+1.2,1.8,1.3,1.3,.3,0x3a474b).cyl(-2.2,ry+1.2,1.98,1.05,1.05,.1,hazard).box(-2.2,ry+1.2,2.06,.9,.1,.06,0x2a363b).box(-2.2,ry+1.2,2.06,.1,.9,.06,0x2a363b);
  for(const [x,y] of [[2.6,ry+1.5],[3.5,ry-.6]])b.box(x,y,2,.7,.7,.7,0x55676b).box(x,y,2.38,.86,.86,.08,0x2a363b).glow(x,y-.36,2,.4,.02,.3,0x16252b);
  for(let k=0;k<7;k++)b.box(-4.2+k*.62,wy-1.25,1.8,.56,.32,.24,k%2?0x6d6a4e:0x7a7656,(rnd()-.5)*.3);
  b.box(3.9,ry-2.2,3.2,.08,.08,3.2,black).box(3.9,ry-2.2,4.3,.9,.05,.05,black).box(3.9,ry-2.2,3.8,.6,.05,.05,black).glow(3.9,ry-2.2,4.86,.14,.14,.14,0xff3b2a);
  b.box(-.2,ry-1.4,1.72,3.2,2.2,.04,0x33444a).box(-.2,ry-1.4,1.75,2.9,.12,.02,hazard).box(-.2,ry-.4,1.75,2.9,.12,.02,hazard).box(-.2,ry-2.4,1.75,2.9,.12,.02,hazard);
  // гирлянда над стеной: тёплые лампочки по всей длине
  for(let k=0;k<13;k++){const x=-4.2+k*.7;if(Math.abs(x)<1.1)continue;b.glow(x,wy-.3,1.42+.06*Math.sin(k*1.7),.11,.11,.11,k%3?0xffd08a:0xff9d5a);}
  // бочка с огнём и ящики во дворе: живое место, а не стенд
  b.cyl(-3.55,-.95,.42,.62,.62,.84,0x4a3f38).cyl(-3.55,-.95,.86,.66,.66,.05,rust).glow(-3.55,-.95,.87,.34,.34,.06,0xff9d3c);
  b.box(3.45,-1.02,.3,.86,.66,.6,wood).box(3.45,-1.02,.62,.9,.7,.05,plank).box(3.2,-.4,.2,.5,.44,.4,0x6f8b5a).box(3.72,-.36,.14,.36,.3,.28,wood,.4);
  // ---- прожектор на мачте в центре двора ----
  const mx=F.mast.x,my=F.mast.y,mh=F.mast.h;
  b.box(mx,my,.12,.74,.74,.24,0x2a363b).box(mx,my,mh/2-.1,.16,.16,mh-.3,0x3d4d53).box(mx,my,mh-.28,.5,.5,.1,0x2a363b);
  for(const s of [-1,1])b.box(mx+s*.2,my,.7,.05,.05,1.2,0x33444a,0,0,s*.3).box(mx,my+s*.2,.7,.05,.05,1.2,0x33444a,0,s*-.3,0);
  // ---- красная машина и скорая: разделяют три коридора ----
  // ---- магазин «Продукты», прилавок, киоск ----
  const sx=-3.8,sy=18.6;
  b.box(sx,sy,1.7,3.8,3,3.4,0x6d5a4a).box(sx,sy,3.46,4,3.2,.14,0x3a2f2a).box(sx,sy-1.52,3.02,3.84,.1,.62,0x254a44)
    .box(sx,sy-1.62,2.56,3.9,.9,.08,0xb9482f,0,-.3,0).box(sx,sy-1.54,.3,3.8,.06,.6,0x4c3e34);
  for(const k of [-1.25,1.25])b.glow(sx+k,sy-1.52,1.55,1.1,.05,1.35,0xffd58a).box(sx+k,sy-1.53,1.55,.06,.07,1.35,0x3a2f2a).box(sx+k,sy-1.53,1.55,1.1,.07,.06,0x3a2f2a);
  b.box(sx,sy-1.52,1.1,.82,.06,2.1,0x33423f).glow(sx+.2,sy-1.56,1.2,.06,.02,.12,warm);
  // прилавок с ящиками
  const cx=-3.6,cy=16.2;
  b.box(cx,cy,.45,2,.8,.9,wood).box(cx,cy,.93,2.14,.92,.07,plank).box(cx-.6,cy,1.1,.5,.4,.28,0x6f8b5a).box(cx+.1,cy+.1,1.08,.4,.36,.24,0xb9482f).box(cx+.66,cy-.05,1.06,.36,.36,.2,hazard);
  for(const s of [-1,1])b.box(cx+s*.98,cy-.36,1.25,.06,.06,1.6,0x4c3e34);
  b.box(cx,cy-.36,2.02,2.2,.5,.06,0x2f6b62,0,-.28,0).box(cx,cy-.56,1.94,2.2,.06,.16,cream);
  // киоск
  const kx=3,ky=15.9;
  b.box(kx,ky,1.25,1.8,1.8,2.5,0x3f6a72).box(kx,ky,2.56,2,2,.14,0x26373c).box(kx,ky-.92,1.5,1.3,.05,.8,0x16252b).glow(kx,ky-.925,1.55,1.14,.03,.6,0xffcf86)
    .box(kx,ky-1.05,1.02,1.5,.3,.07,cream).box(kx,ky-1.12,2.3,1.9,.5,.06,0xd9a23d,0,-.34,0).box(kx,ky-.93,2.2,1.6,.05,.3,0xe6dcb6);
  for(let k=0;k<4;k++)b.box(kx-.57+k*.38,ky-.96,2.2,.1,.02,.3,0xb9482f);
  // ящик у моста
  b.box(1.75,18.7,.36,.84,.84,.72,wood).box(1.75,18.7,.74,.9,.9,.06,plank).box(1.75,18.28,.36,.86,.03,.12,slate).box(1.75,18.7,.8,.3,.3,.1,hazard,.5);
  // ---- канал, набережная и мост ----
  const c0=20,c1=23.2;
  for(const s of [-1,1]){
    const x0=s*1.5,x1=s*13,mx=(x0+x1)/2,w=Math.abs(x1-x0);
    b.box(mx,c0-.1,.35,w,.4,.7,0x4d5c60).box(mx,c0-.1,.73,w,.5,.07,0x74868a);
    for(let x=Math.min(x0,x1)+.4;x<Math.max(x0,x1);x+=1.3)b.box(x,c0-.1,1.05,.07,.07,.7,black);
    b.box(mx,c0-.1,1.38,w,.06,.06,black).box(mx,c0-.1,1.08,w,.04,.04,black);
    b.box(mx,c1+.1,.35,w,.4,.7,0x38464a);
  }
  b.box(0,(c0+c1)/2,.32,3.1,c1-c0+1.2,.3,0x5b6a6c).box(0,(c0+c1)/2,.5,2.7,c1-c0+1.2,.08,0x3e4c50);
  for(const s of [-1,1]){
    b.box(s*1.5,(c0+c1)/2,.95,.12,c1-c0+1.2,.1,0x7b8c8e).box(s*1.5,(c0+c1)/2,.62,.08,c1-c0+1.2,.07,0x62757a);
    for(let y=c0-.4;y<=c1+.5;y+=.8)b.box(s*1.5,y,.66,.1,.1,.66,0x62757a);
    for(const y of [c0-.5,c1+.5])b.box(s*1.5,y,1.5,.12,.12,3,black).glow(s*1.5,y,3.05,.3,.3,.26,0xffd08a).box(s*1.5,y,3.22,.4,.4,.08,black);
  }
  // дальний берег: тёмные дома с редкими окнами
  for(const [x,w,h] of [[-10,5,7],[-5.2,4,9],[-.6,4.6,6.2],[4.4,5,8.4],[9.6,5.2,6.6]]){
    b.box(x,c1+3.6,h/2,w,4,h,0x1d2a31);
    for(let i=0;i<5;i++)if(rnd()<.5)b.glow(x-w/2+.6+rnd()*(w-1.2),c1+1.58,1.2+rnd()*(h-2),.42,.04,.56,rnd()<.6?0xffcf86:0x8fd6d2);
  }
  // ---- дома по краям площади ----
  for(const s of [-1,1]){
    b.box(s*9.2,7.9,2.6,5,9.4,5.2,s<0?0x4a4038:0x3d4a50).box(s*6.74,7.9,4.9,.2,9.4,.5,0x2a2522);
    for(let y=4.2;y<12;y+=1.9){b.glow(s*6.69,y,2.2,.04,.8,1.1,rnd()<.45?0xffcf86:0x16242a);b.box(s*6.66,y,1.55,.12,.96,.08,0x2a2522);}
    b.box(s*6.3,7.9,.09,.9,9.4,.18,0x4c5a5e);
  }
  b.box(-8.9,18.8,2.4,4.4,4.6,4.8,0x3c4448).box(9.6,18.4,2.2,5.4,3.2,4.4,0x40372f);
  // ---- фонари, мусор, заграждения ----
  const lamps=[[-5.7,5],[5.7,5],[-1.25,14.6],[5.5,17.3]];
  for(const [x,y] of lamps)b.box(x,y,1.9,.1,.1,3.8,black).box(x+(x<0?.3:-.3),y,3.76,.7,.1,.08,black).glow(x+(x<0?.6:-.6),y,3.68,.3,.2,.1,0xffd596).box(x,y,.1,.3,.3,.2,black);
  for(let i=0;i<34;i++){
    const x=-6+rnd()*12,y=4.6+rnd()*14.4;
    if(F.blocks.some(k=>Math.abs(x-k.x)<k.w+.5&&Math.abs(y-k.y)<k.h+.5))continue;
    if(streets.some(st=>F.project(st,{x,y}).d<1.55))continue;
    const k=rnd();
    if(k<.3)b.cyl(x,y,.13,.6,.6,.26,black,0,0,0).cyl(x,y,.13,.3,.3,.28,0x2c373b);
    else if(k<.55)b.add('bush',x,y,.22,.5,.44,.4,0x202c33,rnd()*3);
    else if(k<.75)b.box(x,y,.17,.5,.36,.34,rnd()<.5?wood:0x6a5a48,rnd()*3);
    else b.add('taper',x,y,.3,.3,.3,.6,0xd9622c).box(x,y,.03,.36,.36,.06,0x2a2a2a);
  }
  // заграждения по краям улиц
  for(const [x,y,a] of [[-6.1,11.6,.2],[6.1,11.2,-.25],[-5.9,15.6,1.2],[4.9,18.6,.1]])
    b.box(x,y,.5,1.5,.12,.2,0xd8d2bd,a).box(x,y,.78,1.5,.1,.14,0xb9482f,a).box(x-.6*Math.cos(a),y-.6*Math.sin(a),.4,.1,.5,.8,slate,a).box(x+.6*Math.cos(a),y+.6*Math.sin(a),.4,.1,.5,.8,slate,a);
  b.build(world);
  // вывеска магазина и табличка киоска
  Town.plate(world,'Продукты',3.3,.6,'#1f4a44',sx,sy-1.6,3.02,0,0);
  Town.plate(world,'Киоск',1.5,.3,'#2a4a52',kx,ky-.97,2.42,0,0);
  const redCar=car(world,-2.15,10.75,0xc23a2a,false),ambulance=car(world,2.3,10.9,0,true);
  // вода
  const water=new T.Mesh(new T.PlaneGeometry(28,c1-c0),new T.MeshBasicMaterial({color:0x0e2a36}));
  water.rotation.x=-Math.PI/2;at(water,0,(c0+c1)/2,.06);world.add(water);
  const ripples=[];
  for(let i=0;i<9;i++){const m=pool(world,-12+rnd()*24,c0+.4+rnd()*(c1-c0-.8),.5+rnd()*.9,0x6fc7d6,.12,.08);m.scale.y=.25;ripples.push(m);}
  // пятна света под фонарями
  for(const [x,y] of lamps)pool(world,x+(x<0?.6:-.6),y,4.2,0xffc37a,.46);
  pool(world,-4.2,8.6,3.4,0x9fd0ff,.16);pool(world,4.2,8.6,3.4,0x9fd0ff,.16);pool(world,0,13,4,0x9fd0ff,.14);
  pool(world,-3.55,-.95,1.9,0xff8f3a,.5);pool(world,sx,sy-2.6,3,0xffc37a,.3);pool(world,kx,ky-1.8,2.1,0xffc37a,.28);
  const door=pool(world,0,wy+.9,2.6,0xffb56a,.3);
  // мачта: поворотная голова прожектора
  const head=new T.Group();at(head,F.mast.x,F.mast.y,F.mast.h-.25);world.add(head);
  const hb=new Batch();
  hb.box(0,0,.08,.3,.3,.16,0x2a363b).box(-.36,.02,.36,.06,.14,.5,0x33444a).box(.36,.02,.36,.06,.14,.5,0x33444a).box(0,.02,.12,.78,.14,.06,0x33444a)
    .cyl(0,.06,.42,.62,.62,.66,0x55686e,0,Math.PI/2).cyl(0,.38,.42,.72,.72,.09,hazard,0,Math.PI/2).cyl(0,-.28,.42,.5,.5,.1,0x2a363b,0,Math.PI/2)
    .glow(0,.43,.42,.52,.03,.52,0xfff3cf).box(0,-.08,.77,.1,.34,.05,0x2a363b).glow(0,.24,.75,.4,.16,.03,0xfff3cf);
  hb.build(head);
  // секции ограды и гнёзда
  const fence=streets.map((st,k)=>fenceSection(world,st,k));
  const posts=nests.map(n=>nestPost(world,n));
  // места обыска: значок содержимого рисует интерфейс, здесь лежит сама вещь
  const spots=sites.map(s=>{
    const g=new T.Group();at(g,s.x,s.y,s.id==='trunk'?.92:s.id==='ambulance'?.78:s.id==='counter'?1.0:s.id==='kiosk'?1.1:.84);world.add(g);
    const halo=pool(world,s.use.x,s.use.y,1.25,0xffe9a8,0,.04);
    return {g,halo,key:'',model:null};
  });
  // открытый багажник и двери скорой
  const lids=new Batch();
  lids.box(-2.15,8.62,1.5,1.6,.06,.9,0xc23a2a,0,-.9,0).box(-2.15,8.8,.86,1.56,.7,.06,0x241a18);
  lids.box(1.36,8.5,1.3,.06,.9,1.9,0xe1dfc1,-.5).box(3.24,8.5,1.3,.06,.9,1.9,0xe1dfc1,.5).box(2.3,8.42,.5,1.5,.36,.08,slate).box(2.3,8.75,.78,1.9,.6,.06,0x2a363b);
  lids.build(world);
  const loose=new T.Group();world.add(loose);       // вещи на земле
  // трамвай приходит в конце ночи
  const tram=Assets.spawn('tram')||new T.Group();tram.visible=false;world.add(tram);
  if(!tram.children.length){const tb=new Batch();tb.box(0,0,1.6,8.6,2.3,2.6,0xb9482f).box(0,0,3,8.2,2,.2,cream).glow(0,-1.16,1.9,7.6,.04,.9,0xffe2a0);tb.build(tram);}
  tram.rotation.y=0;
  const lampT=pool(world,0,CFG.tram.y,5,0xffe2a0,0,.05);
  // маячок скорой: огонёк на крыше и отсвет на асфальте
  const beacon=[pool(world,2.3,12.2,.62,0x7fc4ff,0,2.72),pool(world,2.3,11.6,3.6,0x3f8fff,0,.07)];
  return {world,head,fence,posts,spots,loose,tram,lampT,door,ripples,water,redCar,ambulance,beacon};
}
return {build,item,tint,css,pool,glowTex,at,lcg};
})();
