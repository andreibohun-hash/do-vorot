// Эффекты «Двора-барабана»: луч прожектора, выстрелы, огонь, искры, кольца. Правил здесь нет: только события и состояние ядра.
// Случайность своя (LCG), Math.random не используется: кадр повторяется от зерна и времени.
const DrumFx=(()=>{
'use strict';
const T=THREE,D=Drum,{CFG,RAD,TAU,nests,streets,polar,clamp,family}=D,Y=CFG.yard,A=DrumArena;
const MAST={x:DrumField.mast.x,y:DrumField.mast.y,h:DrumField.mast.h+.17},REACH=11.5;   // луч выходит из головы мачты и ложится на землю в REACH метрах
const SWING=.5;                                 // последняя доля удара, за которую луч переходит к следующему гнезду
const ease=k=>{k=clamp(k);return k*k*(3-2*k);};
let seed=20261;
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const sym=()=>rnd()*2-1;
const col=new T.Color(),col2=new T.Color();
// Направление из головы мачты на каждое гнездо, градусы.
const AIM=nests.map(n=>Math.atan2(n.y-MAST.y,n.x-MAST.x)/RAD);
// Куда смотрит луч: стоит на гнезде, в конце удара переходит к следующему по часовой стрелке и щёлкает на нём.
function beamDeg(r,calm){
  const b=r.beam,u=(r.t-b.at)/CFG.beat,cur=AIM[b.i],next=AIM[(b.i+1)%6];
  let d=cur-next;if(d<=0)d+=360;
  if(calm||r.phase!=='wave'||r.horn>=0)return cur;
  if(u<1-SWING){
    // после щелчка голова коротко дрожит на месте
    return cur+(u<.12?Math.sin(u*90)*2.4*(1-u/.12):0);
  }
  const k=clamp((u-(1-SWING))/SWING);
  return cur-d*Math.pow(k,2.4);
}
function particles(scene,max,additive){
  const mat=new T.MeshBasicMaterial({map:A.glowTex(),transparent:true,depthWrite:false,blending:additive?T.AdditiveBlending:T.NormalBlending,opacity:additive?1:.6});
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,max);
  mesh.frustumCulled=false;mesh.renderOrder=additive?7:5;mesh.count=0;
  mesh.setColorAt(0,col.setHex(0xffffff));
  scene.add(mesh);
  const P=[],M=new T.Matrix4(),V=new T.Vector3(),S=new T.Vector3();
  return {
    mesh,P,
    // o: {x,y,h,vx,vy,vh,life,s0,s1,color,drag,grav,end}
    emit(o){
      if(P.length>=max)P.shift();
      P.push({x:o.x,y:o.y,h:o.h||0,vx:o.vx||0,vy:o.vy||0,vh:o.vh||0,life:o.life||.4,age:0,s0:o.s0??.3,s1:o.s1??0,color:o.color,end:o.end??o.color,drag:o.drag||0,grav:o.grav||0});
    },
    update(dt,cam){
      let n=0;
      for(let i=P.length-1;i>=0;i--){const p=P[i];p.age+=dt;if(p.age>=p.life)P.splice(i,1);}
      for(const p of P){
        const k=p.age/p.life,d=Math.exp(-p.drag*dt);
        p.vx*=d;p.vy*=d;p.vh=p.vh*d-p.grav*dt;
        p.x+=p.vx*dt;p.y+=p.vy*dt;p.h=Math.max(.02,p.h+p.vh*dt);
        const s=p.s0+(p.s1-p.s0)*k;
        M.compose(V.set(p.x,p.h,-p.y),cam.quaternion,S.set(s,s,s));
        mesh.setMatrixAt(n,M);
        col.setHex(p.color).lerp(col2.setHex(p.end),k);
        if(additive)col.multiplyScalar(1-k*k);
        mesh.setColorAt(n,col);n++;
      }
      mesh.count=n;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    },
    clear(){P.length=0;mesh.count=0;}
  };
}
// Светящиеся отрезки: гвозди, искры, дуга рикошета. Каждый отрезок — полоска, повёрнутая к камере.
function ribbons(scene,max){
  const pos=new Float32Array(max*12),colr=new Float32Array(max*12),idx=new Uint16Array(max*6);
  for(let i=0;i<max;i++)idx.set([i*4,i*4+1,i*4+2,i*4+2,i*4+1,i*4+3],i*6);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('color',new T.BufferAttribute(colr,3));geo.setIndex(new T.BufferAttribute(idx,1));
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true}));
  mesh.frustumCulled=false;mesh.renderOrder=8;scene.add(mesh);
  const L=[],a=new T.Vector3(),b=new T.Vector3(),d=new T.Vector3(),v=new T.Vector3(),s=new T.Vector3();
  return {
    L,
    // o: {a:[x,y,h], b:[x,y,h], w, color, life, grow}
    add(o){if(L.length>=max)L.shift();L.push({...o,age:0});},
    update(dt,cam){
      for(let i=L.length-1;i>=0;i--){L[i].age+=dt;if(L[i].age>=L[i].life)L.splice(i,1);}
      let n=0;
      for(const l of L){
        const k=l.age/l.life,g=l.grow?clamp(l.age/l.grow):1,t0=l.grow?clamp((l.age-l.grow*.6)/l.grow):0;
        a.set(l.a[0]+(l.b[0]-l.a[0])*t0,l.a[2]+(l.b[2]-l.a[2])*t0,-(l.a[1]+(l.b[1]-l.a[1])*t0));
        b.set(l.a[0]+(l.b[0]-l.a[0])*g,l.a[2]+(l.b[2]-l.a[2])*g,-(l.a[1]+(l.b[1]-l.a[1])*g));
        d.subVectors(b,a);v.copy(cam.position).sub(a);s.crossVectors(d,v).normalize().multiplyScalar(l.w*.5*(1-k*.5));
        const o=n*12;
        pos[o]=a.x+s.x;pos[o+1]=a.y+s.y;pos[o+2]=a.z+s.z;pos[o+3]=a.x-s.x;pos[o+4]=a.y-s.y;pos[o+5]=a.z-s.z;
        pos[o+6]=b.x+s.x;pos[o+7]=b.y+s.y;pos[o+8]=b.z+s.z;pos[o+9]=b.x-s.x;pos[o+10]=b.y-s.y;pos[o+11]=b.z-s.z;
        col.setHex(l.color).multiplyScalar(1-k*k);
        for(let q=0;q<4;q++){colr[o+q*3]=col.r*(q<2?.45:1);colr[o+q*3+1]=col.g*(q<2?.45:1);colr[o+q*3+2]=col.b*(q<2?.45:1);}
        n++;
      }
      geo.setDrawRange(0,n*6);geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true;
    },
    clear(){L.length=0;geo.setDrawRange(0,0);}
  };
}
// Кольца на земле: гром банок, крик, слияние, сбитый Фил.
function rings(scene,max){
  const geo=new T.RingGeometry(.86,1,44),list=[];
  for(let i=0;i<max;i++){
    const m=new T.Mesh(geo,new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true}));
    m.rotation.x=-Math.PI/2;m.visible=false;m.renderOrder=4;scene.add(m);list.push({m,age:1,life:0});
  }
  let next=0;
  return {
    add(o){
      const q=list[next++%max];
      Object.assign(q,{age:0,life:o.life||.5,r0:o.r0||.2,r1:o.r1||1.5,h:o.h||.06,op:o.op??.8});
      q.m.position.set(o.x,q.h,-o.y);q.m.material.color.setHex(o.color);q.m.visible=true;
    },
    update(dt){
      for(const q of list){
        if(!q.m.visible)continue;
        q.age+=dt;const k=q.age/q.life;
        if(k>=1){q.m.visible=false;continue;}
        const r=q.r0+(q.r1-q.r0)*(1-Math.pow(1-k,2.2));
        q.m.scale.set(r,r,1);q.m.material.opacity=q.op*(1-k);
      }
    },
    clear(){for(const q of list)q.m.visible=false;}
  };
}
function badge(id){
  // значок усилителя в луче: цветной диск и знак — цвет всегда дублируется формой
  const tex=Town.canvas(96,96,(g,W)=>{
    const G=g.createRadialGradient(W/2,W/2,4,W/2,W/2,46);
    G.addColorStop(0,'rgba(6,14,19,.95)');G.addColorStop(.62,'rgba(6,14,19,.8)');G.addColorStop(1,'rgba(6,14,19,0)');
    g.fillStyle=G;g.fillRect(0,0,W,W);
    DrumSigns.draw(g,id,W/2,W/2,66,'#06121a',5.2);DrumSigns.draw(g,id,W/2,W/2,66,A.css(id),2.6);
  });
  const s=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false}));
  s.renderOrder=12;s.visible=false;return s;
}
function create(scene,arena){
  const glowAdd=particles(scene,520,true),dust=particles(scene,140,false),lines=ribbons(scene,180),ring=rings(scene,26);
  // ---- луч ----
  const beam=new T.Group();beam.position.set(MAST.x,MAST.h,-MAST.y);scene.add(beam);
  const tilt=new T.Group();tilt.rotation.z=-Math.atan2(MAST.h,REACH);beam.add(tilt);
  const L=Math.hypot(MAST.h,REACH);
  const fade=Town.canvas(4,128,(g,W,H)=>{
    const G=g.createLinearGradient(0,0,0,H);
    G.addColorStop(0,'#000');G.addColorStop(.12,'#3a3a3a');G.addColorStop(.6,'#a8a8a8');G.addColorStop(1,'#fff');
    g.fillStyle=G;g.fillRect(0,0,W,H);
  });
  // Прозрачное двустороннее three рисует в два прохода и каждый кадр дважды пересобирает ключ программы.
  // Свет складывается, порядок сторон не важен: лучу, лентам и кольцам хватает одного прохода (forceSinglePass).
  const coneMat=(op)=>new T.MeshBasicMaterial({map:fade,color:0xfff2cf,transparent:true,opacity:op,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true});
  const cones=[];
  // объём из двух вложенных конусов: широкий мягкий и узкий яркий
  for(const [r,op] of [[2.1,.1],[1.15,.12]]){
    const c=new T.Mesh(new T.CylinderGeometry(r,.14,L,28,1,true),coneMat(op));
    c.rotation.z=-Math.PI/2;c.position.x=L/2;c.renderOrder=6;tilt.add(c);cones.push(c);
  }
  const spot=A.pool(scene,0,0,1,0xfff2cf,.5,.05),hot=A.pool(scene,0,0,1.05,0xfff2cf,.7,2.15);
  spot.renderOrder=3;hot.renderOrder=9;
  const badges={};
  for(const id of ['fuel','cans','spring','coil']){badges[id]=[];for(let k=0;k<4;k++){const s=badge(id);scene.add(s);badges[id].push(s);}}
  const beamCol=new T.Color(0xfff2cf),wantCol=new T.Color();
  let flash=0,flashCol=0xffffff,deg=AIM[5],dustAcc=0;
  // ---- огонь, диски, банки ----
  const fires=new Map(),discs=new Map(),cries=new Map(),lures=[],motes=[];
  function discMesh(){
    const g=new T.Group(),b=new Town.Batch();
    b.cyl(0,0,0,1.5,1.5,.06,0xdcebf0).cyl(0,0,.01,.46,.46,.09,0x33474f);
    for(let k=0;k<12;k++){const a=k/12*TAU;b.box(Math.cos(a)*.76,Math.sin(a)*.76,0,.2,.12,.05,0x7fd8ea,a+.5);}
    b.build(g);g.traverse(o=>{if(o.isInstancedMesh)o.castShadow=false;});
    const glow=A.pool(g,0,0,1.5,0x7fd8ea,.55,.02);glow.position.set(0,-.9,0);
    scene.add(g);return g;
  }
  const canProp=A.item('cans');canProp.visible=false;canProp.scale.setScalar(1.5);scene.add(canProp);
  function burst(x,y,h,n,color,speed,o={}){
    for(let i=0;i<n;i++){
      const a=rnd()*TAU,s=speed*(.4+rnd()*.8);
      glowAdd.emit({x,y,h,vx:Math.cos(a)*s,vy:Math.sin(a)*s,vh:(o.up??1.5)*(.3+rnd()),life:(o.life||.32)*(.6+rnd()*.7),s0:o.s0||.3,s1:0,color,end:o.end??color,drag:o.drag??3,grav:o.grav??5});
    }
  }
  function puff(x,y,h,n,color,size=.7){
    for(let i=0;i<n;i++){
      const a=rnd()*TAU;
      dust.emit({x:x+sym()*.2,y:y+sym()*.2,h,vx:Math.cos(a)*1.1,vy:Math.sin(a)*1.1,vh:.5+rnd()*.7,life:.45+rnd()*.3,s0:size*.5,s1:size*(1+rnd()*.6),color,drag:2.5});
    }
  }
  function events(r,list,ctx){
    for(const e of list){
      const calm=ctx.calm;
      if(e.type==='fire'){
        const n=nests[e.nest],c=A.tint[e.amps.at(-1)]||A.tint[e.id];
        flash=1;flashCol=c;
        arena.posts[e.nest].flash.material.color.setHex(c);arena.posts[e.nest].flash.material.opacity=1;
        burst(n.x+n.dx*.5,n.y+n.dy*.5,2.15,calm?4:10+e.amps.length*4,c,4.5,{s0:.42,life:.26,up:.8});
        glowAdd.emit({x:n.x+n.dx*.4,y:n.y+n.dy*.4,h:2.15,life:.16,s0:2.4+e.amps.length*.5,s1:.6,color:c});
      }else if(e.type==='echo'){
        // рикошет «Пружины»: зелёная дуга от гнезда к соседней секции
        const from=nests[e.from],c=A.tint.spring;
        lines.add({a:[from.x,from.y,2.2],b:[e.x,e.y,1.5],w:.22,color:c,life:.3,grow:.12});
        ring.add({x:e.x,y:e.y,h:1.3,r0:.2,r1:1.3,life:.35,color:c});
        burst(e.x,e.y,1.5,calm?3:7,c,3,{s0:.3});
      }else if(e.type==='nail'){
        lines.add({a:[e.x,e.y,2.1],b:[e.tx,e.ty,1.15],w:.085,color:e.echo?0xcfeec8:0xf4fbff,life:.11,grow:.05});
        if(e.n)burst(e.tx,e.ty,1.15,2,0xfff3c0,2.2,{s0:.2,life:.18});
      }else if(e.type==='blaze'){
        ring.add({x:e.x,y:e.y,r0:.3,r1:e.rad*1.25,life:.4,color:e.fuel?0xffc04a:0xff5a3c,op:.9});
        burst(e.x,e.y,.4,calm?6:18,e.fuel?0xffc04a:0xff6a3c,5,{s0:.5,life:.45,up:3,end:0xff2a12});
        puff(e.x,e.y,.3,calm?2:5,0x2a2422,1.4);
      }else if(e.type==='slice'){
        burst(e.x,e.y,1.2,calm?2:5,0xbff4ff,3.6,{s0:.22,life:.2});
      }else if(e.type==='spark'){
        // молния катушки: ломаная из пяти звеньев, вспыхивает дважды
        for(let pass=0;pass<(calm?1:2);pass++){
          let px=e.x,py=e.y;
          for(let k=1;k<=5;k++){
            const u=k/5,j=k<5?.28:0,nx=e.x+(e.tx-e.x)*u+sym()*j,ny=e.y+(e.ty-e.y)*u+sym()*j;
            lines.add({a:[px,py,1.35],b:[nx,ny,1.35],w:pass?.07:.16,color:pass?0xffffff:0x9aa2ff,life:.12+pass*.08});
            px=nx;py=ny;
          }
        }
        burst(e.tx,e.ty,1.35,3,0xc9ceff,2.5,{s0:.26,life:.2});
      }else if(e.type==='lure'){
        lures.push({x:e.x,y:e.y,until:e.until,born:r.t,next:0,nest:e.nest});
        const n=nests[e.nest];
        lines.add({a:[n.x,n.y,2.2],b:[e.x,e.y,.6],w:.1,color:A.tint.cans,life:.4,grow:.22});
      }else if(e.type==='tint'){
        const n=nests[e.nest],c=A.tint[e.id];
        arena.posts[e.nest].flash.material.color.setHex(c);arena.posts[e.nest].flash.material.opacity=.8;
        ring.add({x:n.x,y:n.y,h:2.1,r0:.2,r1:1.25,life:.4,color:c});
        burst(n.x,n.y,2.2,calm?3:7,c,2.4,{s0:.3,up:2});
        if(e.to>=0&&!calm)motes.push({from:e.nest,to:e.to,color:c,age:0,life:.55});
      }else if(e.type==='dry'){
        const n=nests[e.nest];
        puff(n.x+n.dx*.4,n.y+n.dy*.4,2.1,2,0x5a6a70,.5);
        arena.posts[e.nest].flash.material.color.setHex(0x8fa0a6);arena.posts[e.nest].flash.material.opacity=.3;
      }else if(e.type==='tick'){
        arena.posts[e.nest].flash.material.color.setHex(0xfff2cf);arena.posts[e.nest].flash.material.opacity=.2;
      }else if(e.type==='kill'){
        const c=e.src==='coil'?0x9aa2ff:e.src==='flare'?0xff6a3c:e.src==='disc'?0x7fd8ea:0xf4ead0;
        burst(e.x,e.y,1.2,calm?2:6,c,2.6,{s0:.3,life:.3});
        if(!calm)puff(e.x,e.y,.5,3,0x1d2528,.9);
      }else if(e.type==='bash'){
        // удар приходится в точку ограды между ходоком и центром двора
        const l=Math.hypot(e.x,e.y)||1,x=e.x/l*Y.R,y=e.y/l*Y.R;
        burst(x,y,1,e.heavy?9:3,e.heavy?0xffb05a:0xe8dcc0,e.heavy?4:2.4,{s0:e.heavy?.36:.2,life:.24});
        if(e.heavy){puff(x,y,.6,4,0x3a332c,1.1);ring.add({x,y,h:.9,r0:.2,r1:1.7,life:.35,color:0xff6a3c});}
      }else if(e.type==='breach'){
        const p=polar(Y.R,streets[e.street].axis);
        for(let k=0;k<4;k++)puff(p.x+sym()*1.2,p.y+sym()*1.2,.6,5,0x3a332c,1.8);
        burst(p.x,p.y,1.2,26,0xff5a3c,6,{s0:.5,life:.6});
        ring.add({x:p.x,y:p.y,r0:.4,r1:5,life:.8,color:0xff3b2a});
      }else if(e.type==='knock'){
        ring.add({x:e.x,y:e.y,r0:.2,r1:1.5,life:.35,color:0xff6a5a});
        burst(e.x,e.y,1.2,calm?3:9,0xfff1c8,3.4,{s0:.3});puff(e.x,e.y,.3,3,0x3a3a36,1);
      }else if(e.type==='vault'){
        puff(e.x,e.y,.2,calm?1:3,0x4a5456,.8);
      }else if(e.type==='take'||e.type==='pick'||e.type==='unload'){
        const h=r.hero;
        ring.add({x:h.x,y:h.y,h:.08,r0:.3,r1:1.1,life:.3,color:A.tint[e.id]});
        burst(h.x,h.y,2.5,calm?2:6,A.tint[e.id],2,{s0:.26,up:2.4});
      }else if(e.type==='load'||e.type==='swap'){
        const n=nests[e.nest],c=A.tint[e.id];
        ring.add({x:n.x,y:n.y,h:2.05,r0:.2,r1:1.1,life:.32,color:c});
        ring.add({x:n.pad.x,y:n.pad.y,r0:Y.padR*.6,r1:Y.padR*1.5,life:.35,color:c});
        burst(n.x,n.y,2.2,calm?3:8,c,2.6,{s0:.28,up:2});
      }else if(e.type==='merge'){
        // слияние: уровень выше — двойное кольцо и сноп искр вверх
        const n=nests[e.nest],c=A.tint[e.id];
        ring.add({x:n.x,y:n.y,h:2.05,r0:.2,r1:1.7,life:.45,color:c});
        ring.add({x:n.x,y:n.y,h:2.3,r0:.1,r1:1.1,life:.6,color:0xffffff});
        ring.add({x:n.pad.x,y:n.pad.y,r0:Y.padR*.6,r1:Y.padR*1.9,life:.45,color:c});
        burst(n.x,n.y,2.3,calm?6:20,c,3.4,{s0:.36,up:4.5,life:.5,end:0xffffff});
      }else if(e.type==='scream'){
        ring.add({x:e.x,y:e.y,r0:.4,r1:4.5,life:.7,color:0xd76bff});
      }else if(e.type==='extra'){
        const p=D.along(streets[e.street],1.4,0);
        ring.add({x:p.x,y:p.y,r0:.3,r1:2.6,life:.6,color:0xff5a4a});
      }else if(e.type==='won'){
        for(let k=0;k<30;k++)burst(sym()*5,CFG.tram.y+sym(),1+rnd()*2,3,[0xffe2a0,0x81f1cd,0xff9a2e][k%3],5,{s0:.4,life:.9,up:5});
      }
    }
  }
  function syncBeam(r,dt,ctx){
    const wave=r.phase==='wave'&&r.horn<0,b=r.beam;
    deg=beamDeg(r,ctx.calm);
    const a=deg*RAD;
    beam.rotation.y=a;arena.head.rotation.y=a-Math.PI/2;
    // цвет луча — последний подобранный усилитель; без усилителей тёплый белый
    wantCol.setHex(wave&&b.charge.length?A.tint[b.charge.at(-1).id]:0xfff2cf);
    beamCol.lerp(wantCol,Math.min(1,dt*12));
    flash=Math.max(0,flash-dt/.16);
    const on=wave?1:r.phase==='pause'?.35:.5,pulse=ctx.calm?1:1+flash*1.15;
    for(const [k,c] of cones.entries()){
      c.material.color.copy(beamCol);if(flash>0)c.material.color.lerp(col.setHex(flashCol),flash*.6);
      c.material.opacity=(k?.12:.1)*on*pulse*(1+.3*Math.min(4,b.charge.length)*(wave?1:0));
    }
    // пятно света на улице перед гнездом и блик на самом гнезде
    const gx=MAST.x+Math.cos(a)*8,gy=MAST.y+Math.sin(a)*8;
    spot.position.set(gx,.05,-gy);spot.scale.set(5.2,2.6,1);spot.rotation.z=a;
    spot.material.color.copy(beamCol);spot.material.opacity=.3*on*pulse;
    const reach=Math.hypot(nests[b.i].x-MAST.x,nests[b.i].y-MAST.y);
    hot.position.set(MAST.x+Math.cos(a)*reach,2.2,-(MAST.y+Math.sin(a)*reach));
    hot.material.color.copy(beamCol);hot.material.opacity=.3*on*pulse;
    // знаки усилителей едут в луче до следующего стрелка
    const used={fuel:0,cans:0,spring:0,coil:0};
    if(wave)for(const [k,c] of b.charge.entries()){
      const s=badges[c.id][used[c.id]++],rad=1.15+k*.5,h=MAST.h-MAST.h*rad/REACH+.3;
      s.visible=true;s.position.set(MAST.x+Math.cos(a)*rad,h,-(MAST.y+Math.sin(a)*rad));
      const z=.5*(ctx.calm?1:1+.1*Math.sin(ctx.time*7+k));s.scale.set(z,z,1);
    }
    for(const id in badges)for(let k=used[id];k<4;k++)badges[id][k].visible=false;
    for(const p of arena.posts)p.flash.material.opacity=Math.max(0,p.flash.material.opacity-dt/.22);
    // пылинки в луче: объём читается даже на тёмной земле
    if(wave&&!ctx.calm){
      dustAcc+=dt*26;
      while(dustAcc>=1){
        dustAcc-=1;
        const d=1.2+rnd()*8.5,w=(.12+d*.16)*sym(),h=Math.max(.2,MAST.h*(1-d/REACH)+sym()*(.1+d*.12));
        glowAdd.emit({x:MAST.x+Math.cos(a)*d-Math.sin(a)*w,y:MAST.y+Math.sin(a)*d+Math.cos(a)*w,h,vx:sym()*.15,vy:sym()*.15,vh:.1+rnd()*.2,life:.5+rnd()*.5,s0:.05,s1:.11,color:0x8a8468});
      }
    }
  }
  function syncShots(r,dt,ctx){
    const t=r.t,seenD=new Set(),seenF=new Set();
    for(const s of r.shots){
      if(s.kind==='disc'){
        seenD.add(s.id);
        let m=discs.get(s.id);if(!m){m=discMesh();discs.set(s.id,m);}
        m.position.set(s.x,1.05,-s.y);m.rotation.y=ctx.time*(ctx.calm?6:26);
        if(!ctx.calm)glowAdd.emit({x:s.x+sym()*.5,y:s.y+sym()*.5,h:1.05,life:.2,s0:.5,s1:0,color:0x7fd8ea});
      }else if(s.kind==='flare'){
        // сигнальный патрон летит дугой и роняет искры
        const k=clamp((t-s.at)/(s.land-s.at)),x=s.x0+(s.x-s.x0)*k,y=s.y0+(s.y-s.y0)*k,h=2.1*(1-k)+Math.sin(k*Math.PI)*2.7+.3*k;
        glowAdd.emit({x,y,h,life:.1,s0:.9,s1:.3,color:0xffd9a0});
        if(!ctx.calm)glowAdd.emit({x,y,h,vx:sym(),vy:sym(),vh:-.5,life:.4,s0:.34,s1:0,color:0xff5a3c,end:0xff2a12});
      }
    }
    for(const [id,m] of [...discs])if(!seenD.has(id)){scene.remove(m);discs.delete(id);}
    for(const f of r.fires){
      seenF.add(f.id);
      let o=fires.get(f.id);
      if(!o){o={pool:A.pool(scene,f.x,f.y,f.rad*1.9,f.fuel?0xffa02e:0xff5a1e,0,.045),acc:0};fires.set(f.id,o);}
      const left=clamp((f.until-t)/.5),born=clamp((t-f.at)/.2);
      o.pool.material.opacity=(.62+(ctx.calm?0:.12*Math.sin(ctx.time*17+f.id)))*left*born;
      // языки пламени: чем шире пятно, тем их больше
      o.acc+=dt*(ctx.calm?5:17)*f.rad*f.rad*left;
      while(o.acc>=1){
        o.acc-=1;
        const a=rnd()*TAU,d=Math.sqrt(rnd())*f.rad*.92;
        glowAdd.emit({x:f.x+Math.cos(a)*d,y:f.y+Math.sin(a)*d,h:.15,vh:1.5+rnd()*1.5,vx:sym()*.3,vy:sym()*.3,life:.36+rnd()*.3,s0:.62+rnd()*.3,s1:.08,
          color:f.fuel?0xffb648:0xff7a2e,end:0xd8250e});
      }
    }
    for(const [id,o] of [...fires])if(!seenF.has(id)){scene.remove(o.pool);fires.delete(id);}
    // горящие ходоки роняют огонь
    if(!ctx.calm)for(const z of r.zombies)if(z.down<0&&z.burn>t&&rnd()<dt*14)
      glowAdd.emit({x:z.x+sym()*.2,y:z.y+sym()*.2,h:1.1+rnd(),vh:1.6,life:.3,s0:.42,s1:.05,color:0xff9a2e,end:0xd8250e});
    // банки гремят в точке сбора, пока туда не ударит стрелок
    let shown=false;
    for(let i=lures.length-1;i>=0;i--){
      const l=lures[i];
      if(t>=l.until||r.phase!=='wave'){lures.splice(i,1);continue;}
      l.next-=dt;
      if(l.next<=0){l.next=.42;ring.add({x:l.x,y:l.y,r0:.3,r1:2.2,life:.6,color:A.tint.cans,op:.7});}
      if(!shown){
        shown=true;canProp.visible=true;
        canProp.position.set(l.x,(ctx.calm?.5:.5+Math.abs(Math.sin(ctx.time*13))*.22),-l.y);canProp.rotation.z=ctx.calm?0:Math.sin(ctx.time*31)*.3;
      }
    }
    if(!shown)canProp.visible=false;
    // крикун: кольца расходятся, пока он кричит
    for(const z of r.zombies)if(z.down<0&&z.at==='scream'){
      const left=(cries.get(z.id)||0)-dt;
      if(left<=0){cries.set(z.id,.55);ring.add({x:z.x,y:z.y,r0:.4,r1:4.2,life:.7,color:0xd76bff,op:.6});}
      else cries.set(z.id,left);
    }
    // усилитель передаёт заряд следующему стрелку: огонёк бежит по кольцу ограды
    for(let i=motes.length-1;i>=0;i--){
      const m=motes[i];m.age+=dt;
      if(m.age>=m.life){motes.splice(i,1);continue;}
      let d=CFG.nests[m.from]-CFG.nests[m.to];if(d<=0)d+=360;
      const p=polar(Y.R,CFG.nests[m.from]-d*ease(m.age/m.life));
      glowAdd.emit({x:p.x,y:p.y,h:2.25,life:.22,s0:.6,s1:.05,color:m.color});
    }
  }
  function sync(r,dt,alpha,ctx){
    if(ctx.events?.length)events(r,ctx.events,ctx);
    syncBeam(r,dt,ctx);syncShots(r,dt,ctx);
    glowAdd.update(dt,ctx.cam);dust.update(dt,ctx.cam);lines.update(dt,ctx.cam);ring.update(dt);
  }
  function reset(){
    glowAdd.clear();dust.clear();lines.clear();ring.clear();lures.length=0;motes.length=0;cries.clear();
    for(const [,m] of discs)scene.remove(m);discs.clear();
    for(const [,o] of fires)scene.remove(o.pool);fires.clear();
  }
  return {sync,reset,burst,puff,ring,beamDeg:()=>deg,count:()=>glowAdd.P.length+dust.P.length};
}
return {create,beamDeg,MAST};
})();
