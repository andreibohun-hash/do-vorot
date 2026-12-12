// Камера и свет. Улицы и герои живут в одном пространстве, в схватке меняется только постановка.
const Scene=(()=>{
'use strict';
const T=THREE,C=Shift,{clamp,dist,angle,wrap,TAU,CFG}=C,{smooth}=Stage;
const white=0xffecd4,teal=0x70e2cc,amber=0xffb345,red=0xff5843;
const pos=(o,x,y,h)=>o.position.set(x,h,-y), lerp=(a,b,k)=>a+(b-a)*k;
function radial(stops){
  return Town.canvas(96,96,g=>{
    const grad=g.createRadialGradient(48,48,0,48,48,48);
    for(const [t,a] of stops)grad.addColorStop(t,'rgba(255,255,255,'+a+')');
    g.fillStyle=grad;g.fillRect(0,0,96,96);
  });
}
function flat(color,opacity=1,other={}){
  return new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,side:T.DoubleSide,...other});
}
const ringGeo=new T.RingGeometry(.977,1.022,64);
function groundMesh(parent,geom,mat,order=2){
  const o=new T.Mesh(geom,mat);
  o.rotation.x=-TAU/4;o.renderOrder=order;parent.add(o);return o;
}
function fading(scene){
  // Один полупрозрачный сектор. Предел каждого луча вычисляется тем же запросом, что и у ходока.
  const steps=26,N=steps+1;
  const g=new T.BufferGeometry(),pts=new Float32Array(3*(N+1)),col=new Float32Array(4*(N+1));
  const idx=[];
  for(let i=0;i<steps;i++)idx.push(0,i+1,i+2);
  g.setAttribute('position',new T.BufferAttribute(pts,3));
  g.setAttribute('color',new T.BufferAttribute(col,4));g.setIndex(idx);
  const sector=new T.Mesh(g,flat(0xffffff,.64,{vertexColors:true}));
  sector.frustumCulled=false;scene.add(sector);
  const lineGeo=new T.BufferGeometry();
  lineGeo.setAttribute('position',new T.BufferAttribute(pts,3));
  const edge=new T.Line(lineGeo,new T.LineBasicMaterial({color:amber,transparent:true,opacity:.37,depthWrite:false}));
  edge.frustumCulled=false;scene.add(edge);
  const color=new T.Color();
  function aim(r,z,d){
    const l=C.reach(r,z);
    const x=z.x,y=z.y,w=C.fov(z),dark=z.state==='hunt';
    color.setHex(dark?red:C.distracted(r,z)?teal:z.state==='check'?amber:0xff9a53);
    edge.material.color.copy(color);
    const int=clamp(1.4-d*.086,.19,1);
    edge.material.opacity=.35*int;
    col.set([color.r,color.g,color.b,.56],0);pts.set([x,.076,-y],0);
    sector.material.opacity=(dark?.53:.63)*int;
    for(let i=0;i<N;i++){
      const a=z.a-w+2*w*i/steps,dx=Math.cos(a),dy=Math.sin(a);
      let len=l;
      if(!C.see(r,z,{x:x+dx*l,y:y+dy*l})){
        let near=0;
        for(let j=0;j<7;j++){
          const m=(near+len)*.5;
          if(C.see(r,z,{x:x+dx*m,y:y+dy*m}))near=m;else len=m;
        }
      }
      pts.set([x+dx*len,.071,-y-dy*len],(i+1)*3);
      col.set([color.r,color.g,color.b,dark?.013:.058],(i+1)*4);
    }
    g.attributes.position.needsUpdate=true;g.attributes.color.needsUpdate=true;lineGeo.attributes.position.needsUpdate=true;
    edge.visible=sector.visible=true;
  }
  return {aim,hide(){edge.visible=sector.visible=false;}};
}
function weather(scene){
  const N=700,points=new Float32Array(N*6),rng={rng:6273};
  const seeds=Array.from({length:N},()=>[C.rand(rng)*30-15,C.rand(rng)*38-19,C.rand(rng)*11,C.rand(rng)]);
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.BufferAttribute(points,3));
  const rain=new T.LineSegments(geom,new T.LineBasicMaterial({color:0xb8cede,transparent:true,opacity:.31,depthWrite:false}));
  rain.frustumCulled=false;scene.add(rain);
  const grit=new T.InstancedMesh(Town.geo.ball,new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.68,depthWrite:false}),74);
  const tmp=new T.Object3D();
  for(let i=0;i<74;i++)grit.setColorAt(i,new T.Color([0xffdb81,0xd18d37,0xf4ecc5,0xffdd9d][i%4]));
  grit.frustumCulled=false;scene.add(grit);
  const animate=function(r,s,outro=0){
    const x=Math.floor(r.hero.x/10)*10,y=Math.floor(r.hero.y/10)*10;
    const wet=rain.visible=r.weather==='rain'&&!r.settings.calm;
    grit.visible=!wet&&!r.settings.calm;
    const t=s?r.t+.1*(r.real-r.fight.started):r.t+outro;
    if(wet){
      rain.position.x=x;rain.position.z=-y;
      rain.material.opacity=s?.24:.42;
      let n=0;
      for(let i=0;i<N;i++){
        const [u,v,start,j]=seeds[i],h=11-((11-start+t*(16+j*4.5))%11);
        const dx=u+.22*h,dz=v-.045*h;
        if(C.room({x:x+dx,y:y-dz}))continue;
        points.set([dx,h,dz,dx-.093,h-.427,dz+.019],n*6);
        n++;
      }
      geom.setDrawRange(0,n*2);
      geom.attributes.position.needsUpdate=true;
    }else if(grit.visible){
      grit.position.set(x,0,-y);
      for(let i=0;i<74;i++){
        const [u,v,start,j]=seeds[i],k=t*(.3+j),h=5-((start+t*(.15+.34*j))%5);
        tmp.position.set(((u+15+t*.61)%30)-15+Math.sin(k),h,v+Math.cos(k));
        tmp.rotation.set(k*2,j*TAU+h,k);tmp.scale.set(.016+.063*j,.017,.041);
        tmp.updateMatrix();grit.setMatrixAt(i,tmp.matrix);
      }
      grit.instanceMatrix.needsUpdate=true;
    }
  };
  animate.dry=()=>{
    if(!rain.visible)return true;
    for(let i=0;i<geom.drawRange.count*3;i+=6)if(C.room({x:rain.position.x+points[i],y:-rain.position.z-points[i+2]}))return false;
    return true;
  };
  return animate;
}
function traces(scene,shadow){
  const pointer=groundMesh(scene,new T.RingGeometry(.74,.816,44,1,.48,TAU-.96),flat(teal,.84));
  const arrow=new T.Mesh(new T.ConeGeometry(.15,.42,4),flat(teal,.92));scene.add(arrow);
  const arcs=[],rings=[],bags=new Map();
  let lootList=null;
  const jar=new T.Group();scene.add(jar);
  new Town.Batch().cyl(0,0,0,.148,.148,.29,0x538e88).cyl(0,0,.13,.16,.16,.054,0xf4d078).build(jar);
  const burst=new T.InstancedMesh(Town.geo.taper,new T.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false}),26);
  for(let i=0;i<26;i++)burst.setColorAt(i,new T.Color([white,amber,0xff8050,0xffffbf,0xffcca2][i%5]));
  burst.frustumCulled=false;scene.add(burst);
  const tmp=new T.Object3D(),hit=new T.Sprite(new T.SpriteMaterial({map:shadow,blending:T.AdditiveBlending,color:0xffb174,depthWrite:false}));scene.add(hit);
  const halo=groundMesh(scene,ringGeo,flat(teal,.7));
  function pop(r,e,l){
    const t=r.real-e.at,k=clamp(t/l),x=e.x,y=e.y,z=e.type==='impact'?e.clip==='sweep'?.67:1.26:.14;
    const bright=e.type==='impact',p=t<.045?.5+t*4:1;
    burst.visible=true;hit.visible=bright;
    pos(hit,x,y,z);hit.scale.setScalar(1.45+k*.91);hit.material.opacity=.61*Math.exp(-k*8.6);
    burst.material.opacity=.94*(1-k*k);
    for(let i=0;i<26;i++){
      const a=i*2.3999,s=Math.sin(i*4.1)*.5+1,d=s*(bright?.29:.5)*p*(.21+k*3),u=Math.sin(a),v=Math.cos(a);
      tmp.position.set(x+d*u,Math.max(.06,z+.093*s+(.65+2.6*(i%9)/9)*k*s-(bright?3.2:1.66)*k*k),-y-d*v);
      tmp.rotation.set(i*.3+3*k,a,1.9+k*2.3);
      tmp.scale.set(.028,.046+s*(.094-k*.056),.033);tmp.updateMatrix();burst.setMatrixAt(i,tmp.matrix);
    }
    burst.instanceMatrix.needsUpdate=true;
  }
  function parcel(a){
    const pack=new T.Group();scene.add(pack);
    const main=Object.keys(a.goods).find(id=>C.item[id]?.key),goods=a.goods;
    const color=main?0x9e6239:goods.ration?0x577658:goods.water?0x467687:goods.band?0x9b4934:0x857a55;
    const b=new Town.Batch();
    b.box(0,0,.242,.78,.55,.42,color).box(0,0,.39,.83,.57,.17,0x302f2e).box(0,0,.467,.814,.56,.091,color)
      .box(0,0,.577,.31,.095,.15,0x333735);
    for(const e of [-1,1])b.box(e*.25,0,.32,.063,.583,.396,0xb5a375);
    b.glow(0,-.294,.369,.13,.032,.144,main?amber:0xcef9df);
    if(goods.kit||goods.band||goods.pills)b.glow(0,0,.52,.217,.078,.024,white).glow(0,0,.52,.078,.233,.025,white);
    b.build(pack);pos(pack,a.x,a.y,.02);pack.rotation.y=Math.sin(a.x)*.34;
    return pack;
  }
  const dashed=new T.InstancedMesh(Town.geo.ball,new T.MeshBasicMaterial({color:0xffe6a3,depthWrite:false,transparent:true,opacity:.94}),18);
  dashed.frustumCulled=false;scene.add(dashed);
  const land=groundMesh(scene,new T.RingGeometry(.48,.6,32),flat(teal,1));
  const range=groundMesh(scene,new T.RingGeometry(CFG.throwRange-.07,CFG.throwRange,96),flat(teal,.51));
  return function(r,cast,s,G){
    jar.visible=hit.visible=burst.visible=halo.visible=false;
    const h=r.hero;
    range.visible=G.arm&&!s;
    if(range.visible)pos(range,h.x,h.y,.089);
    const target=G.aim?.target,plan=C.aim(r,target);
    land.visible=!!target;dashed.visible=!!plan;
    if(target){
      land.material.color.setHex(plan?teal:red);pos(land,target.x,target.y,.11);
      if(plan){
        for(let i=0;i<18;i++){
          const v=C.flight(plan,i/18);
          pos(tmp,v.x,v.y,v.z);tmp.scale.setScalar(.155);tmp.updateMatrix();dashed.setMatrixAt(i,tmp.matrix);
        }
        dashed.instanceMatrix.needsUpdate=true;
      }
    }
    let count=0,n=0;
    pointer.visible=arrow.visible=!s&&r.phase==='play';
    if(pointer.visible){
      const color=h.hidden?0x5eff88:h.gait==='run'?amber:teal;
      pointer.material.color.setHex(color);arrow.material.color.setHex(color);
      pos(pointer,h.x,h.y,.076);pointer.rotation.z=h.a;
      pos(arrow,h.x+Math.cos(h.a)*.94,h.y+Math.sin(h.a)*.94,.131);arrow.rotation.set(0,h.a,-TAU/4,'YXZ');
      for(const z of r.zombies){
        if(!cast.ids.has(z.id)||z.down>=0||z.stun>r.t)continue;
        const d=dist(h,z);
        if(d>13.65||count>=9||z.state==='hunt'&&d>5.4)continue;
        if(!arcs[count])arcs.push(fading(scene));
        arcs[count++].aim(r,z,d);
      }
      for(const e of r.sound){
        const t=r.t-e.at,u=clamp(t/(e.kind==='step'?.64:1.42));
        if(u>=1||dist(e,h)>e.radius+14)continue;
        if(!rings[n])rings.push(groundMesh(scene,ringGeo,flat(white,.49)));
        const ring=rings[n++];ring.visible=true;
        pos(ring,e.x,e.y,.086);ring.scale.setScalar(.04+e.radius*(1-(1-u)**2));
        ring.material.opacity=(e.kind==='step'?.32:.83)*(1-u)**1.62;
        ring.material.color.setHex(e.kind==='jar'?teal:e.radius>=8?0xff9659:white);
      }
      if(r.t-h.push<.52){
        const t=(r.t-h.push)/.52;
        halo.visible=true;pos(halo,h.x,h.y,.3);halo.scale.setScalar(3.21*Math.sqrt(t));halo.material.opacity=.62*(1-t);
      }
    }
    for(;n<rings.length;n++)rings[n].visible=false;
    for(;count<arcs.length;count++)arcs[count].hide();
    let spark=false;
    for(let i=r.events.length-1;i>=0;i--){
      const e=r.events[i];
      if(r.real-e.at>1.17)break;
      if(e.type==='throw'&&r.t-e.t<e.flight){
        const k=clamp((r.t-e.t)/e.flight);
        jar.visible=true;jar.rotation.z=k*18;
        const xyz=C.flight(e,k);pos(jar,xyz.x,xyz.y,xyz.z);
      }
      if(!spark&&r.real-e.at<.5&&(e.type==='impact'||e.type==='noise'&&['jar','glass'].includes(e.kind))){
        pop(r,e,.5);spark=true;
      }
    }
    // Удаляем только собственные буферы экземпляров. Форма и материалы общие с городом.
    if(lootList!==r.loot){
      lootList=r.loot;
      const active=new Set(lootList);
      for(const [a,pack] of bags)if(!active.has(a)){
        scene.remove(pack);
        pack.traverse(m=>{if(m.isInstancedMesh)m.dispose();});
        bags.delete(a);
      }
    }
    for(const m of bags.values())m.visible=false;
    for(const a of r.loot){
      if(a.open&&!Object.values(a.goods).some(n=>n>0)||dist(h,a)>18||!C.see(r,h,a))continue;
      if(!bags.has(a))bags.set(a,parcel(a));
      const b=bags.get(a);b.visible=!s||dist(a,s.focus)>1.8;
      pos(b,a.x,a.y,.02);
    }
  };
}

function create(host){
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false,stencil:false});
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  const canvas=renderer.domElement;
  canvas.setAttribute('aria-label','Улицы посёлка');host.prepend(canvas);
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(42,1,.1,142);
  scene.background=new T.Color(0x71928c);scene.fog=new T.Fog(0x82a59e,18,60);
  const sky=new T.HemisphereLight(0xfffaf0,0x899aa4,1.66);
  const sun=new T.DirectionalLight(0xffcd86,2.52);
  const rim=new T.DirectionalLight(0x8addff,.52);rim.position.set(1,2,-4);
  sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:.1,far:69});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.021;sun.shadow.bias=-.00022;sun.shadow.radius=1.6;
  const bounce=new T.PointLight(0xffd898,8,7.8,1.8);
  const face=new T.PointLight(0xffdda2,3.8,6,1.65);
  scene.add(sky,sun,sun.target,rim,bounce,face);
  const shadow=radial([[0,1],[.39,.86],[.69,.41],[1,0]]);
  const flare=radial([[0,1],[.064,.74],[.21,.36],[.48,.13],[.72,.05],[1,0]]);
  const tile=new T.PlaneGeometry(1,1);
  const town=Town.art(scene);
  const circuit=town.houses.find(k=>k.circuit).circuit;
  const cast=Cast.create(scene,shadow),fx=traces(scene,shadow),air=weather(scene);
  const lights=town.lights.map(l=>{
    const tint=l.shop==='clinic'?0x6efee2:l.shop==='garage'?0xa0e7fc:0xffae56;
    const disk=groundMesh(scene,tile,flat(tint,.42,{map:flare,blending:T.AdditiveBlending}));
    pos(disk,l.x,l.y,.046);disk.scale.set(l.shop?9:13,l.shop?6:11,1);
    const bulb=new T.Sprite(new T.SpriteMaterial({map:flare,blending:T.AdditiveBlending,color:tint,depthWrite:false}));
    scene.add(bulb);pos(bulb,l.x,l.y,l.h);bulb.scale.setScalar(l.shop?2.16:3.47);
    return {...l,disk,bulb};
  });
  const lamp=groundMesh(scene,tile,flat(0xffda8c,.72,{map:flare,blending:T.AdditiveBlending}));
  lamp.scale.set(9.2,9,1);
  const powerLamps=[];
  for(let i=0;i<8;i++){
    const u=groundMesh(scene,tile,flat(0xffd982,.55,{map:flare,blending:T.AdditiveBlending}));
    u.scale.set(7.5,12,1);pos(u,42,6+11.5*i,.059);powerLamps.push(u);
  }
  const screen=new T.Vector3(),vec=new T.Vector3(),normal=new T.Vector3(0,1,0),groundPlane=new T.Plane(normal,0),ray=new T.Raycaster();
  let W=1,H=1,span=15,last=null,st=0,avg=0;
  let follow=null,previous=null,cut=null,shot=null,exit=0,stamp=0,low=false,aiming=0,outro=0;
  function resize(force=false){
    const w=host.clientWidth,h=host.clientHeight;
    if(w<1||h<1||!force&&w===W&&h===H)return;
    W=w;H=h;renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,low?1.18:2));
    renderer.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix();previous=null;
  }
  function project(x,y,z=0){
    screen.set(x,z,-y).project(cam);
    return {x:(.5+.5*screen.x)*W,y:(.5-.5*screen.y)*H,on:Math.abs(screen.x)<=1&&Math.abs(screen.y)<=1&&Math.abs(screen.z)<=1};
  }
  function ground(x,y){
    ray.setFromCamera({x:x/W*2-1,y:1-y/H*2},cam);
    if(!ray.ray.intersectPlane(groundPlane,vec))return null;
    return {x:vec.x,y:-vec.z};
  }
  function mixCam(a,b,t){
    return {x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),z:lerp(a.z,b.z,t),
      az:a.az+wrap(b.az-a.az)*t,el:lerp(a.el,b.el,t),span:lerp(a.span,b.span,t)};
  }
  function compose(r,s,dt){
    const h=r.hero,inside=C.room(h),still=r.settings.calm;
    const k=1-Math.exp(-dt*(aiming?29:10.1)),walking=Math.hypot(h.vx,h.vy);
    const near=inside?13:14.52;
    let normal={x:h.x+(still?0:.18*h.vx),y:h.y+1.5+(still?0:.254*h.vy),z:.67,
      span:lerp(near+.4*clamp(walking/6),24.7,aiming),az:-Math.PI*.5,el:inside?1.015:.935};
    if(outro>0&&r.phase==='won'){
      const u=smooth(outro/(still?1.63:.836)),retreat=smooth((outro-1.55)/2.3);
      normal=mixCam(normal,{x:42,y:88.44+5.63*retreat,z:1.48,span:still?11.2:6.37+3.99*retreat,
        az:still?-Math.PI*.5:-1.33-.216*retreat,el:still?.833:.5+.216*retreat},u);
    }
    if(previous!==r){follow=normal;exit=0;cut=null;shot=null;}
    previous=r;
    follow=dist(follow,normal)>5?normal:mixCam(follow,normal,k);
    let at=follow;
    if(s){
      const cinema={...s.focus,az:s.azimuth,el:s.elevation,span:s.span};
      if(s.stage==='link'){
        if(!shot)shot=cut||cinema;
        cut=mixCam(shot,cinema,smooth(clamp((r.real-r.fight.at)/CFG.cue.link)));
      }else{shot=null;cut=mixCam(follow,cinema,s.take);}
      at=cut;exit=1;stamp=r.real;
    }else if(exit>0&&cut){
      exit=clamp(1-(r.real-stamp)/(still?.34:.53));
      at=mixCam(follow,cut,smooth(exit));if(!exit)cut=null;
    }
    const sh=still?0:s?s.shock:Math.max(0,1-(r.t-h.hurt)/.29)*.57;
    const {x,y,z,az,el}=at;span=at.span;
    const d=span/(2*Math.tan(cam.fov*Math.PI/360)*cam.aspect),rxy=d*Math.cos(el);
    cam.position.set(x+rxy*Math.cos(az),z+d*Math.sin(el),-y-rxy*Math.sin(az));
    // Угол к ближней видимой точке пола ограничивает сечение и при низком пролёте камеры.
    const floorLimit=(cam.position.y-.15)/(Math.sin(el)+.45*Math.cos(el));
    cam.near=Math.max(.15,Math.min(floorLimit,d-lerp(23,2.11,s?s.take:exit)));cam.far=d+110;
    cam.up.set(0,1,0);
    cam.lookAt(x+.116*sh*Math.cos(r.real*56),z+.11*sh*Math.sin(64*r.real),-y+.086*sh*Math.sin(58*r.real));
    if(s&&!still)cam.rotateZ(.026*sh*Math.sin(81*r.real)+s.motion*(s.kind==='toss'?-.061:.044));
    cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
    last={...at,d};return last;
  }
  const warm=new T.Color(0xe4ccae),dark=new T.Color(0x1d3443),rainy=new T.Color(0x456577);
  function light(r,s,a){
    const h=r.hero,clock=r.clock%24,wet=r.weather==='rain',bright=r.weather==='day';
    const night=clock>12?clamp((clock-17.85)/2.75):clamp((6.75-clock)/1.9);
    const sunlit=1-night;
    scene.background.copy(wet?rainy:warm).lerp(dark,night);
    scene.fog.color.copy(scene.background);
    const take=s?s.take:exit;
    scene.fog.near=a.d+lerp(wet?3:6.25,1.21,take);
    scene.fog.far=a.d+lerp(wet?24:44,wet?12.5:18,take);
    sky.color.setHex(0xcbe3ff).lerp(dark,.5*night);
    sky.groundColor.setHex(wet?0x476778:0x9a8b81);
    sky.intensity=bright?2.16:1.55+sunlit*.41;
    sun.color.setHex(bright?0xffead1:0xffc180).lerp(rainy,wet?.76:.85*night);
    sun.intensity=wet?1.34:2.68-.71*night;rim.intensity=.55+night*.46;
    const tx=Math.round(h.x*3)/3,ty=Math.round(h.y*3)/3;
    sun.position.set(tx-16,bright?24:16,-ty-11);sun.target.position.set(tx,0,-ty);
    const spot=s?s.focus:h;
    face.position.set(spot.x+Math.cos(a.az)*1.8,2.68,-spot.y-Math.sin(a.az)*1.8);
    face.intensity=1.3+night*5.45+5.9*take+8.4*(s?.shock||0);
    pos(lamp,h.x+.61*Math.cos(h.a),h.y+.61*Math.sin(h.a),.051);
    lamp.visible=night>.16&&!s;lamp.material.opacity=night*.47;
    let close=null,dmin=13;
    for(const l of lights){
      const d=dist(l,h),show=d<(s?17:26);
      l.bulb.visible=l.disk.visible=show&&(!l.shop||!C.inside(h,C.roomBy[l.shop]));
      if(!show)continue;
      const fl=l.shop==='shop'&&Math.sin(r.real*13.3)>.981?.48:1;
      l.disk.material.opacity=(bright?.11:.43+night*.39)*fl;
      l.bulb.material.opacity=(bright?.26:.85+night*.16)*fl;
      if(d<dmin){dmin=d;close=l;}
    }
    if(close)pos(bounce,close.x,close.y,close.h-.33);
    bounce.intensity=close?(bright?2:11+night*10)*clamp((11-dmin)/5.5):0;
    for(const u of powerLamps)u.visible=!!r.flags.power;
  }
  function cutaway(r,s,a){
    const h=r.hero,camPos={x:cam.position.x,y:-cam.position.z};
    const shot=s?.take>.4||exit>.25&&!s;
    town.arch.visible=dist(h,CFG.gate)>3.94&&!shot;
    for(const v of town.houses){
      const {x,y,w,h:dy,id,cx,cy}=v.a,d=r.doors[id],vis=Math.abs(h.x-cx)<w*.5+22&&Math.abs(h.y-cy)<dy*.5+28;
      const inside=C.inside(h,v.a);
      const near=Math.abs(h.x-cx)<w/2+.24&&h.y>=y-.28&&h.y<y+dy+4.8;
      const peek=(d.open&&dist(h,v.a.door)<4.5)||dist(h,v.a.win)<3.1;
      const crop=shot&&Math.abs(h.x-cx)<w/2+3.1&&Math.abs(h.y-cy)<dy/2+3.1;
      v.interior.visible=vis&&(inside||near||peek||crop);
      v.loft.visible=vis&&!(inside||near||peek||crop);
      v.heading.visible=v.interior.visible;
      v.backs.visible=vis&&(h.y<y+dy+.1||Math.abs(h.x-cx)>w*.5+1)&&!(crop&&camPos.y>y+dy);
      v.boards.visible=d.boards>0;
      v.door.visible=vis&&!d.broken&&!(inside&&h.y-y<2.6&&!d.open)&&!(shot&&dist(h,v.a.door)<3);
      if(v.door.visible){
        const open=d.open?1:0;
        const u=(r.t-d.at)/.38;
        v.door.rotation.y=(u<1?lerp(1-open,open,smooth(u)):open)*1.54;
      }
    }
    for(const [g,o] of town.props){
      const dx=h.x-o.x0,dy=h.y-o.y0;
      const hidden=(dy>=-.33&&dy<o.h*.5+(o.kind==='tree'?4:1.86)&&Math.abs(dx)<o.w*.5+.38);
      g.visible=Math.abs(dx)<23+o.w&&Math.abs(dy)<27+o.h;
      if(!g.visible)continue;
      g.scale.y=!shot&&hidden?o.kind==='tree'?.15:.43:1;
      if(shot&&Math.abs(dx)<o.w/2+3.1&&Math.abs(dy)<o.h/2+3.1){
        const m={x:o.x0-o.w*.5,y:o.y0-o.h*.5,w:o.w,h:o.h};
        if(C.intersects(a,camPos,m,.6)||dist({x:o.x0,y:o.y0},h)<1.17)g.visible=false;
      }
    }
    for(const [g,o] of town.shrubs){
      const d=dist(h,o);g.visible=d<27;
      if(g.visible)g.scale.y=Math.max(.24,smooth((d-o.d+.1)/1.44));
    }
  }
  function draw(r,dt=1/60,G={}){
    const t=performance.now();
    aiming=G.arm?1:0;outro=G.outro||0;
    const train=Stage.rail(r,outro);
    const {railcar,signal}=town.rail;
    const task=r.task?.kind==='power'?r.task:null;
    const pull=r.flags.power?1:task?smooth(((r.t-task.at)/task.duration-.32)*1.66):0;
    circuit.arm.rotation.x=2.24*(1-pull);
    circuit.bulb.material.color.setHex(r.flags.power?0x74ffcc:task?0xffbe55:0xfb5e31);
    railcar.visible=train.state!=='away'&&train.y<100;
    pos(railcar,42,train.y,.08);
    signal.material.color.setHex(r.tram?.ready?0x76ffc8:r.tram&&Math.sin(r.t*9)>0?0xffefb8:r.flags.power?0xffb444:0xef5039);
    const s=Stage.at(r),a=compose(r,s,dt);
    light(r,s,a);cutaway(r,s,a);cast.update(r,s,dt,outro);fx(r,cast,s,G);air(r,s,outro);
    renderer.render(scene,cam);
    st++;avg=.972*avg+.028*(performance.now()-t);
  }
  function quality(value){
    const down=value==='low';
    if(low===down)return;low=down;
    renderer.shadowMap.autoUpdate=!low;renderer.shadowMap.enabled=!low;
    renderer.shadowMap.needsUpdate=true;resize(true);
  }
  function metrics(){
    const n=renderer.info;
    const current=circuit.arm.rotation.x===0&&circuit.bulb.material.color.getHex()===0x74ffcc;
    return {actors:cast.ids.size+1,rig:!!cast.avatar.rig,span,frames:st,cost:+avg.toFixed(2),calls:n.render.calls,
      interior:previous&&town.houses.find(o=>o.interior.visible&&C.inside(previous.hero,o.a))?.a.id,current,dry:air.dry(),
      triangles:n.render.triangles,geometries:n.memory.geometries,textures:n.memory.textures,quality:low?'low':'full'};
  }
  resize(true);
  return {draw,resize,metrics,ground,project,cast,cam,canvas,quality};
}
return {create};
})();
