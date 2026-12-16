// Актёры «Двора-барабана»: Фил с вещью над головой, ходоки четырёх видов, заряды в гнёздах, на земле и в местах обыска,
// стадии ограды и трамвай. Правила здесь не считаются: всё читается из состояния ядра и его событий.
const DrumCast=(()=>{
'use strict';
const T=THREE,D=Drum,{CFG,RAD,TAU,nests,sites,streets,family,clamp}=D,Y=CFG.yard,A=DrumArena;
const SCALE=1.3;                      // фигуры крупнее мира: на телефоне Фил и ходоки должны читаться с 40 px
const LOOKS=[{},{hunch:.135,sh:.16,arm:1.04},{hunch:-.06,belly:.21,head:1.04},{hunch:.22,head:.94,sh:.08}];
const TINTS=[0xfff6df,0xb0ddec,0xf2bb92,0xb7e6ac,0xe6aadd];
const SIZE={walker:1,runner:.98,loader:1.1,screamer:1.04};
const ease=k=>{k=clamp(k);return k*k*(3-2*k);};
const out=k=>1-Math.pow(1-clamp(k),3);
// Упругий отскок: значение доходит до 1 с перелётом.
const spring=k=>{k=clamp(k);return 1-Math.cos(k*Math.PI*2.6)*Math.pow(1-k,2.2);};
function makeActor(scene,kind,variant){
  const human=kind==='hero';
  const root=new T.Group(),pivot=new T.Group(),model=Assets.spawn(human?'hero':'zombie_'+kind)||new T.Group();
  scene.add(root);root.add(pivot);pivot.add(model);
  const rig=Assets.rig(model);
  if(!rig){
    // Запасная фигура из коробок, если модель не загрузилась.
    const b=new Town.Batch();
    b.add('bush',0,0,1.52,.62,.75,.7,human?0xd89a62:0x9cad66).box(0,0,.91,.52,.45,.75,human?0xed9146:0x5d706c);
    for(const s of [-1,1])b.box(0,s*.14,.38,.28,.21,.76,0x374245);
    b.build(model);
  }
  if(rig&&!human)rig.look(LOOKS[variant%4]);
  const mats=[];
  model.traverse(o=>{
    if(o.isMesh||o.isInstancedMesh){o.castShadow=false;o.receiveShadow=false;o.frustumCulled=false;}
    if(!o.isSkinnedMesh)return;
    // Порядок отрисовки three считает от центра сферы. У скелетной модели он при первом показе прогоняет через кости
    // все вершины: это рывок посреди волны на каждую новую фигуру. Кадром фигуры не отсекаются, хватает сферы геометрии.
    if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
    o.boundingSphere=o.geometry.boundingSphere.clone();
    const m=o.material=o.material.clone();
    m.roughness=.82;m.metalness=.02;m.envMapIntensity=.28;
    m.color.multiply(new T.Color(human?0xfff0d9:kind==='walker'?TINTS[variant%5]:0xffffff));
    m.emissive=new T.Color(0);m.emissiveIntensity=0;m.userData.base=m.color.clone();
    // Ночь: силуэт держит контровой свет по краю формы, иначе фигура тонет в тёмной земле.
    m.customProgramCacheKey=()=>human?'drum-phil':'drum-walker';
    m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
        'float rim = pow(1.0 - clamp(abs(dot(normalize(vViewPosition),normal)),0.0,1.0),2.4);\n'+
        (human?'outgoingLight = outgoingLight*1.75 + vec3(0.55,0.62,0.50) * rim * (0.3 + max(normal.y,0.0)*0.5);':
          'outgoingLight = outgoingLight*1.22 + vec3(0.42,0.52,0.40) * rim * (0.42 + max(normal.y,0.0)*0.7);')+
        '\n#include <opaque_fragment>');
    };
    mats.push(m);
  });
  if(human&&rig){
    // Фил виден сквозь всё, что его заслоняет: второй проход рисует только закрытые части фигуры
    // Порядок: вся сцена → силуэт (только там, где перед Филом что-то есть) → сам Фил поверх своего силуэта.
    const veil=new T.MeshBasicMaterial({color:0x7ff3dc,transparent:true,opacity:.62,depthWrite:false,depthFunc:T.GreaterDepth,toneMapped:false});
    const list=[];model.traverse(o=>{if(o.isSkinnedMesh)list.push(o);});
    for(const src of list){
      src.material.transparent=true;src.renderOrder=4.5;
      const o=new T.SkinnedMesh(src.geometry,veil);o.bind(src.skeleton,src.bindMatrix);o.frustumCulled=false;o.boundingSphere=src.boundingSphere;o.renderOrder=4.4;src.add(o);
    }
  }
  const mid=kind==='loader'||kind==='runner'?.89:.82;
  model.position.y=-mid;
  const size=human?1:SIZE[kind]*(1+((variant*7)%5-2)*.022);
  root.scale.setScalar(SCALE*size);
  return {root,pivot,model,rig,kind,mats,mid,size:SCALE*size,variant,id:0,glow:-1,col:0};
}
function place(a,x,y,az,tilt=0,air=0){
  a.root.rotation.y=az;a.root.position.set(x,0,-y);
  a.pivot.rotation.set(0,0,tilt);
  const u=Math.abs(Math.sin(tilt));
  a.pivot.position.y=a.mid*Math.abs(Math.cos(tilt))+.26*u+air/a.size;
}
// Состояние ходока красит саму фигуру, а не заливает её светом: ночью основа тёмная, и чистое свечение
// съедает объём. Цвет подмешивается в краску модели, свечения остаётся чуть-чуть.
const tintCol=new T.Color();
function glow(a,value,col){
  if(a.glow===value&&a.col===col)return;
  a.glow=value;a.col=col;
  tintCol.setHex(col).multiplyScalar(2.2);
  for(const m of a.mats){
    m.color.copy(m.userData.base);
    if(value>0)m.color.lerp(tintCol,Math.min(.8,value));
    m.emissive.setHex(col);m.emissiveIntensity=value*.22;
  }
}
function create(scene,arena){
  const hero=makeActor(scene,'hero',0);
  // вещь над головой: живёт в корне Фила, качается на шаге и оседает на остановке
  const held=new T.Group();hero.root.add(held);
  // кольцо под ногами: Фила видно в любой толпе
  const mark=A.pool(scene,0,0,1.15,0x81f1cd,.4,.045);mark.renderOrder=2;
  let heldKey='',heldModel=null,heldPop=9,heldLag=0,heldBob=0,throwAt=-9,throwTo=null,lookAt=-9;
  // тени-пятна: один вызов отрисовки на всех
  const MAX=110,blobs=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:A.glowTex(),color:0x02070b,transparent:true,opacity:.62,depthWrite:false}),MAX);
  blobs.rotation.x=-Math.PI/2;blobs.position.y=.035;blobs.frustumCulled=false;blobs.renderOrder=1;scene.add(blobs);
  const M=new T.Matrix4(),Q=new T.Quaternion(),V=new T.Vector3(),S=new T.Vector3();
  let blobN=0;
  const blob=(x,y,size,air=0)=>{
    if(blobN>=MAX)return;
    const k=size*(1-clamp(air)*.35);
    M.compose(V.set(x,y,0),Q.identity(),S.set(k,k*.8,1));blobs.setMatrixAt(blobN++,M);
  };
  const pool={walker:[],runner:[],loader:[],screamer:[]},live=new Map();
  function obtain(z){
    const list=pool[z.kind]||pool.walker;
    let a=list.find(q=>!q.id&&q.variant%20===z.id%20)||list.find(q=>!q.id);
    if(!a){a=makeActor(scene,z.kind in pool?z.kind:'walker',z.id);list.push(a);}
    a.id=z.id;a.root.visible=true;a.fall=(z.id%2?1:-1);a.seen=0;
    if(a.model.userData)a.model.userData.seed=z.id+3;
    live.set(z.id,a);return a;
  }
  function release(id){
    const a=live.get(id);if(!a)return;
    a.id=0;a.root.visible=false;live.delete(id);glow(a,0,0);
  }
  // Запас фигур по волнам: наибольшее число ходоков на поле у шести ботов на 24 зёрнах (в шестой волне 44 ходока,
  // в пятой 12 бегунов) и пара сверху. При загрузке создаётся запас своей волны, в паузе он добирается по фигуре
  // за кадр под следующую: посреди волны фигуры не создаются и кадр не дёргают.
  const STOCK=[{walker:9},{walker:14,runner:3},{walker:23,runner:5,loader:1},{walker:30,runner:7,loader:1,screamer:1},
    {walker:35,runner:13,loader:2,screamer:1},{walker:46,runner:13,loader:2,screamer:1}];
  function warm(wave=0,limit=1e9){
    const need=STOCK[clamp(wave|0,0,STOCK.length-1)];let made=0;
    for(const kind in need)while(pool[kind].length<need[kind]){
      if(made++>=limit)return false;
      const a=makeActor(scene,kind,pool[kind].length+1);a.root.visible=false;pool[kind].push(a);
    }
    return true;
  }
  const loose=new Map();              // вещи на земле
  const tram=arena.tram;
  // длина вагона подгоняется под полосу, которую он сметает в правилах
  const box=new T.Box3().setFromObject(tram),len=Math.max(box.max.x-box.min.x,box.max.z-box.min.z)||8.6;
  if(box.max.z-box.min.z>box.max.x-box.min.x)tram.rotation.y=Math.PI/2;
  tram.scale.multiplyScalar(CFG.tram.half*2/len);
  const tramGlow=A.pool(scene,0,CFG.tram.y,6.5,0xffe2a0,0,.06);
  function fill(group,item,scale){
    const m=A.item(item.id);m.scale.setScalar(scale);group.add(m);return m;
  }
  const clear=g=>{for(const c of [...g.children])g.remove(c);};
  let last=0;
  function events(r,list,ctx){
    for(const e of list){
      if(e.type==='load'||e.type==='merge'||e.type==='swap'){
        const p=arena.posts[e.nest];p.kick=0;
        if(!e.pause){throwAt=ctx.time;throwTo=nests[e.nest];}
      }else if(e.type==='take'||e.type==='pick'||e.type==='unload'){heldPop=0;}
      else if(e.type==='fire'||e.type==='echo'){const p=e.type==='fire'?arena.posts[e.nest]:null;if(p)p.recoil=1;}
      else if(e.type==='tint'||e.type==='dry'||e.type==='tick'){arena.posts[e.nest].nod=1;}
      else if(e.type==='bash'){const f=arena.fence[e.street];f.shake=Math.max(f.shake,e.heavy?1:.45);}
      else if(e.type==='knock'){lookAt=ctx.time;}
    }
  }
  function syncHero(r,dt,alpha,ctx){
    const h=r.hero,t=r.t,H=CFG.hero,rig=hero.rig;
    const x=h.x-h.vx*CFG.DT*(1-alpha),y=h.y-h.vy*CFG.DT*(1-alpha);
    const speed=Math.hypot(h.vx,h.vy),amp=clamp(speed/H.run),down=t<h.stun&&r.phase==='wave';
    let tilt=0,air=0,pose=null;
    if(down){
      // сбит: падает на спину, лежит, поднимается
      const k=1-(h.stun-t)/H.stun;
      tilt=k<.2?out(k/.2)*1.45:k<.68?1.45:1.45*(1-ease((k-.68)/.32));
      air=k<.2?Math.sin(k/.2*Math.PI)*.18:0;
      pose={rl:1.1,ll:1.2,rf:.5,lf:.4,ro:.5,lo:.5,hx:-.3};
    }else if(t-h.vault<H.vaultT+.12&&r.phase==='wave'){
      // через ограду: короткий прыжок с опорой
      const k=clamp((t-h.vault)/(H.vaultT+.12));
      air=Math.sin(k*Math.PI)*.62;
      pose=h.carry?{rl:2.6,ll:2.6,rf:.4,lf:.4,cr:.5*Math.sin(k*Math.PI),sx:.2}:{rl:.9,ll:.9,rf:.6,lf:.6,cr:.7*Math.sin(k*Math.PI),sx:.35};
    }else if(h.carry){
      // вещь над головой: руки вверх, колени пружинят под весом
      const bob=Math.sin(h.step*2)*.05*amp;
      pose={rl:2.72+bob,ll:2.72-bob,rf:.34,lf:.34,ro:.13,lo:.13,cr:.1+.05*amp,sx:.05+.1*amp,hx:-.12};
    }else if(h.task&&h.task.kind==='search'){
      // обыск: присел и роется обеими руками
      const k=Math.sin(ctx.time*17);
      pose={sx:.62,cr:.55,rl:1.15+.2*k,ll:1.15-.2*k,rf:.55-.2*k,lf:.55+.2*k,hx:.25,ro:.1,lo:.1};
    }else if(h.task&&(h.task.kind==='unload'||h.task.kind==='pick')){
      const k=clamp(h.hold/CFG.dwell[h.task.kind]);
      pose=h.task.kind==='pick'?{sx:.7,cr:.6,rl:1,ll:1,rf:.3,lf:.3}:{rl:2.1*k+.6,ll:2.1*k+.6,rf:.5,lf:.5,sx:-.05};
    }
    const thrown=ctx.time-throwAt;
    if(thrown<.26&&!down){
      // зарядка: бросок двумя руками к гнезду
      const k=thrown/.26;
      pose={rl:2.7-1.7*out(k),ll:2.7-1.7*out(k),rf:.2,lf:.2,sx:.3*Math.sin(k*Math.PI),st:.15};
    }
    if(rig){
      if(pose)rig.hero({t:ctx.time,ph:h.step,amp,pose,calm:ctx.calm});
      else{
        rig.hero({t:ctx.time,ph:h.step,amp,calm:ctx.calm});
        // пустые руки: правая без оружия, машет в противоход левой
        rig.pose({rl:-.28+.42*amp*Math.sin(h.step),rf:-.4+.5*amp,rh:-.55,ry:.1},true);
      }
    }
    place(hero,x,y,h.a,tilt,air);
    glow(hero,down?.5:t<h.immune&&r.phase==='wave'&&Math.sin(ctx.time*30)>0?.35:0,down?0xff5a3c:0x9ff5e6);
    blob(x,-y,1.5,air);
    mark.position.set(x,.045,-y);mark.material.opacity=r.phase==='wave'?(down?.15:ctx.calm?.4:.36+.08*Math.sin(ctx.time*4)):.25;
    // вещь в руках
    const key=h.carry?h.carry.id+h.carry.lv:'';
    if(key!==heldKey){
      heldKey=key;clear(held);heldModel=null;
      if(h.carry){heldModel=fill(held,h.carry,1.18/SCALE*(1+.16*(h.carry.lv-1)));}
    }
    if(heldModel){
      heldPop=Math.min(1,heldPop+dt/.3);
      // вес: вещь отстаёт на разгоне и догоняет на остановке
      heldLag+=(clamp(speed/H.carry)-heldLag)*Math.min(1,dt*9);
      heldBob+=(Math.abs(Math.sin(h.step))*.07*amp-heldBob)*Math.min(1,dt*14);
      const k=ctx.calm?1:spring(heldPop);
      held.position.set(-.16*heldLag,2.06+heldBob+(1-k)*-.5,0);
      held.rotation.set(0,ctx.calm?0:Math.sin(ctx.time*1.7)*.08,ctx.calm?0:.13*heldLag+Math.sin(h.step)*.04*amp);
      held.scale.setScalar(.35+.65*k);
    }
  }
  function syncCrowd(r,dt,alpha,ctx){
    const t=r.t,horn=r.horn>=0;
    for(const a of live.values())a.seen=0;
    for(const z of r.zombies){
      const a=live.get(z.id)||obtain(z),f=family[z.kind],rig=a.rig;
      a.seen=1;
      let x=z.px+(z.x-z.px)*alpha,y=z.py+(z.y-z.py)*alpha,tilt=0,air=0,az=z.a;
      if(!(z.px===z.px)){x=z.x;y=z.y;}
      if(z.down>=0){
        const td=t-z.down;
        x=z.x;y=z.y;
        if(z.cause==='tram'){
          // вагон сметает: фигуру уносит вправо и вверх
          x+=td*9;air=Math.max(0,2.6*td-3.2*td*td);tilt=td*7*a.fall;
          if(td>1.1){a.root.visible=false;continue;}
        }else if(z.cause==='flee'){a.root.visible=false;continue;}
        else{
          tilt=out(td/.42)*1.5*a.fall;
          if(td>1.9)air=-(td-1.9)*.75;
        }
        a.root.visible=true;
        if(rig)rig.zombie({kind:z.kind,t:ctx.time,ph:z.step,amp:0,recoil:clamp(td/.5),heavy:z.kind==='loader',calm:true});
        place(a,x,y,az,tilt,air);
        glow(a,z.cause==='flare'||z.burn>z.down?Math.max(0,.6-td*.4):td<.1?.5:0,z.cause==='coil'?0x9aa2ff:z.cause==='flare'||z.burn>z.down?0xff5a1e:0xfff1c8);
        if(td<1.9)blob(x,-y,1.5*a.size/SCALE,0);
        continue;
      }
      const amp=clamp(z.cv/(f.v*z.pace),0,1.3),hit=t-z.hitAt,stun=z.stun>t;
      const o={kind:z.kind,t:ctx.time+z.id*.37,ph:z.step,amp,calm:ctx.calm};
      if(z.kind==='runner')o.run=1;
      else if(z.cv>f.v*1.3)o.run=clamp((z.cv-f.v*1.3)/(f.v*.9));
      if(hit<.3){o.recoil=hit/.3;o.heavy=z.kind==='loader';}
      if(z.at==='fence'&&f.bash){
        // удар по ограде приходится на конец отсчёта: замах заранее, отдача после
        const u=1-clamp(z.bash/f.rate);
        o.lunge=u>.72?(u-.72)/.56:u<.22?.5+u/.44:null;
        if(o.lunge===null)delete o.lunge;
        o.amp=.15;
      }else if(z.at==='scream'){o.cast=1;o.castKind='scream';o.amp=0;}
      else if(z.at==='lure'&&amp<.2){o.amp=0;}
      if(stun&&!ctx.calm){x+=Math.sin(ctx.time*90+z.id)*.03;o.recoil=.3;}
      if(rig)rig.zombie(o);
      a.root.visible=true;
      place(a,x,y,az,0,0);
      const burning=z.burn>t||r.fires.some(q=>Math.hypot(q.x-z.x,q.y-z.y)<q.rad+.1);
      // вспышка попадания короткая и гаснет: под очередью гвоздей ходок не превращается в белое пятно
      // свечение держим слабым: фигура остаётся объёмной, а не заливается цветом; остальное делают искры и пламя
      if(hit<.09)glow(a,(z.kind==='loader'?.25:.4)*(1-hit/.09),0xfff1c8);
      else if(stun)glow(a,ctx.calm?.42:.4+.12*Math.sin(ctx.time*41+z.id),0x9aa2ff);
      else if(burning)glow(a,ctx.calm?.5:.46+.14*Math.sin(ctx.time*23+z.id),0xff5a1e);
      else if(z.kind==='screamer'&&z.at==='scream')glow(a,ctx.calm?.3:.26+.14*Math.sin(ctx.time*14),0xd76bff);
      else glow(a,0,0);
      blob(x,-y,(f.r*2+.9)*a.size/SCALE*.82,0);
    }
    for(const [id,a] of [...live])if(!a.seen)release(id);
  }
  function syncNests(r,dt,ctx){
    const carry=r.hero.carry,wave=r.phase==='wave';
    for(const [i,p] of arena.posts.entries()){
      const it=r.nests[i],key=it?it.id+it.lv:'';
      if(key!==p.key){
        p.key=key;clear(p.seat);p.model=null;
        if(it){p.model=fill(p.seat,it,1.62+.24*(it.lv-1));p.seat.rotation.y=Math.PI/2;}
        for(const [k,m] of p.pips.entries())m.material.color.setHex(it&&k<it.lv?A.tint[it.id]:0x1b2a30);
        p.kick=0;
      }
      p.kick=Math.min(1,(p.kick??1)+dt/.34);
      p.recoil=Math.max(0,(p.recoil||0)-dt/.22);p.nod=Math.max(0,(p.nod||0)-dt/.25);
      const k=ctx.calm?1:spring(p.kick);
      p.seat.scale.setScalar(.4+.6*k);
      // отдача выстрела: заряд откидывается внутрь двора и возвращается
      p.seat.position.set(0,1.9+(ctx.calm?0:p.nod*.05),ctx.calm?0:p.recoil*.2);
      p.seat.rotation.x=ctx.calm?0:-p.recoil*.3;
      // площадки светятся, пока вещь в руках: сюда её можно положить
      let want=0;
      if(wave&&carry){
        const full=it&&it.id===carry.id&&it.lv+carry.lv>3;
        want=full?0:.55+.3*Math.sin(ctx.time*5.5+i*.9)*(ctx.calm?0:1);
      }else if(wave&&!carry&&it&&r.hero.inside&&D.padAt(r.hero)===nests[i])want=.3;
      p.ring.material.opacity+=(want-p.ring.material.opacity)*Math.min(1,dt*10);
      p.fill.material.opacity=p.ring.material.opacity*.5;
      p.ring.material.color.setHex(carry&&it&&it.id===carry.id?0xfff3c0:0xffd98a);
    }
  }
  function syncItems(r,dt,ctx){
    for(const [i,s] of arena.spots.entries()){
      const it=r.sites[i],key=it?it.id+it.lv:'';
      if(key!==s.key){s.key=key;clear(s.g);s.model=it?fill(s.g,it,1.12):null;}
      if(s.model){
        s.model.rotation.y=ctx.calm?.5:ctx.time*.9+i;
        s.model.position.y=ctx.calm?.08:.08+Math.sin(ctx.time*2.2+i)*.05;
      }
      const near=it&&r.phase==='wave'&&!r.hero.carry?.42+(ctx.calm?0:.14*Math.sin(ctx.time*3+i)):0;
      s.halo.material.opacity+=(near-s.halo.material.opacity)*Math.min(1,dt*6);
    }
    const seen=new Set();
    for(const g of r.ground){
      seen.add(g.id);
      let o=loose.get(g.id);
      if(!o){
        o={g:new T.Group(),born:ctx.time};arena.loose.add(o.g);fill(o.g,g.item,1.1);
        o.halo=A.pool(o.g,0,0,.9,0xffe9a8,.5,.03);o.halo.position.set(0,.03,0);
        loose.set(g.id,o);
      }
      const k=clamp((ctx.time-o.born)/.5);
      o.g.position.set(g.x,ctx.calm?.02:.02+Math.abs(Math.sin(k*Math.PI*2))*(1-k)*.7,-g.y);
      o.g.rotation.y=g.id*1.7+(ctx.calm?0:(1-k)*4);
      o.halo.material.opacity=ctx.calm?.5:.42+.16*Math.sin(ctx.time*4+g.id);
    }
    for(const [id,o] of [...loose])if(!seen.has(id)){arena.loose.remove(o.g);loose.delete(id);}
  }
  function syncFence(r,dt,ctx){
    for(const [i,f] of arena.fence.entries()){
      const hp=r.fence[i]/CFG.fence.hp,S=CFG.fence.stages,stage=r.phase==='lost'&&r.lostTo===i?3:hp>S[0]?0:hp>S[1]?1:hp>S[2]?2:3;
      if(stage!==f.stage){f.stage=stage;f.views.forEach((v,k)=>v.visible=k===stage);}
      f.shake=Math.max(0,f.shake-dt*3.2);
      const st=streets[i],a=st.axis*RAD,s=ctx.calm?0:Math.sin(ctx.time*62)*f.shake*.05;
      f.root.position.set(-Math.cos(a)*s,0,Math.sin(a)*s);
      f.root.rotation.z=ctx.calm?0:Math.sin(ctx.time*47)*f.shake*.012;
      const low=hp<=S[2],blink=ctx.calm?1:.5+.5*Math.sin(ctx.time*9);
      f.lamp.material.color.setHex(low?(blink>.5?0xff3b2a:0x5a1410):hp<=S[1]?0xffc23a:0x4de3a8);
      f.halo.material.opacity=low&&r.phase==='wave'?.28+.3*blink:0;
    }
  }
  function syncTram(r,dt,ctx){
    const T0=CFG.tram;
    if(r.tram){
      tram.visible=true;tram.position.set(r.tram.x,0,-T0.y);
      tramGlow.position.set(r.tram.x+3.5,.06,-T0.y);tramGlow.material.opacity=.55;
    }else if(r.horn>=0&&r.phase==='wave'){
      // до вагона: свет фары нарастает слева
      const k=clamp((r.t-r.horn)/T0.horn);
      tram.visible=false;tramGlow.position.set(T0.from+6*k,.06,-T0.y);tramGlow.material.opacity=.5*k;
    }else{tram.visible=false;tramGlow.material.opacity=0;}
  }
  function sync(r,dt,alpha,ctx){
    blobN=0;
    if(ctx.events?.length)events(r,ctx.events,ctx);
    syncHero(r,dt,alpha,ctx);syncCrowd(r,dt,alpha,ctx);syncNests(r,dt,ctx);syncItems(r,dt,ctx);syncFence(r,dt,ctx);syncTram(r,dt,ctx);
    blobs.count=blobN;blobs.instanceMatrix.needsUpdate=true;
    // голова прожектора поворачивается эффектами: здесь только актёры
    last=r.event;
  }
  function reset(){for(const id of [...live.keys()])release(id);heldKey='~';for(const p of arena.posts)p.key='~';for(const s of arena.spots)s.key='~';}
  return {sync,warm,reset,hero,count:()=>live.size,pools:()=>Object.fromEntries(Object.entries(pool).map(([k,v])=>[k,v.length]))};
}
return {create,SCALE};
})();
