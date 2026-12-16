// Сцена «Двора-барабана»: один неподвижный кадр, ночь, прожектор. Камера сама подбирает расстояние под экран.
const DrumScene=(()=>{
'use strict';
const T=THREE,F=DrumField,{CFG,RAD,nests}=F;
const CAM={
  // Что обязано попасть в кадр и сколько экрана оставить интерфейсу (доли высоты и ширины).
  wave:{el:57,fov:32,pad:{t:.118,b:.012,s:.004},
    points:[[-4.25,-2.15,0],[4.25,-2.15,0],[-4.7,1,0],[4.7,1,0],[-5.5,6,0],[5.5,6,0],[-5.5,8,0],[5.5,8,0],[-5.9,14,0],[5.9,14,0],[-2,20.4,0],[2,20.4,0],[-4.2,17.2,3.5]]},
  // пауза с карточками: между верхней полосой и панелью помещаются кольцо гнёзд и подписи улиц; стену убежища
  // панель может закрыть. Высоту панели сообщает интерфейс (inset): карточки с названиями выше, чем без них.
  pause:{el:70,fov:32,pad:{t:.09,b:.1,s:.015},px:{t:78,b:250},
    points:[[-4.9,0,0],[4.9,0,0],[-4.9,2,0],[4.9,2,0],[-5.3,8.3,0],[5.3,8.3,0]]},
  // пауза без карточек: низ экрана свободен, двор опускается к кнопке, сверху видно больше улиц
  ready:{el:70,fov:32,pad:{t:.17,b:.1,s:.015},px:{b:106},low:true,
    points:[[-4.3,-2.1,0],[4.3,-2.1,0],[-4.9,2,0],[4.9,2,0],[-5.3,9.2,0],[5.3,9.2,0]]},
  ease:.62      // сколько секунд камера поднимается над двором и опускается обратно
};
const reducedQuery=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
function create(host,settings){
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false,stencil:false});
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
  host.appendChild(renderer.domElement);
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.5,160),probe=new T.PerspectiveCamera(32,1,.5,160);
  scene.background=new T.Color(0x0b161d);scene.fog=new T.Fog(0x0b161d,46,92);
  const sky=new T.HemisphereLight(0x9cbbe0,0x2c3c46,1.5);
  const moon=new T.DirectionalLight(0xb4d0ff,1.75);
  moon.position.set(-9,22,-2);moon.target.position.set(0,0,-9);
  moon.castShadow=true;moon.shadow.mapSize.set(2048,2048);
  Object.assign(moon.shadow.camera,{left:-15,right:15,top:16,bottom:-14,near:1,far:60});
  moon.shadow.camera.updateProjectionMatrix();moon.shadow.normalBias=.03;moon.shadow.bias=-.0004;moon.shadow.radius=2.2;
  const door=new T.PointLight(0xffb469,14,8.5,1.7);door.position.set(0,1.5,-(CFG.yard.wall+.5));
  const barrel=new T.PointLight(0xff8a3a,7,5.5,1.8);barrel.position.set(-3.55,1.25,.95);
  scene.add(sky,moon,moon.target,door,barrel);
  const arena=DrumArena.build(scene);
  const cast=DrumCast.create(scene,arena),fx=DrumFx.create(scene,arena);
  let W=1,H=1,low=false,view={wave:null,pause:null,ready:null},mix=0,want=0,cards=0,wantCards=0,shake=0,kickX=0,kickY=0,time=0,rev=0;
  const v=new T.Vector3(),fwd=new T.Vector3(),tgt=new T.Vector3();
  const reduced=()=>!!(settings.calm||reducedQuery?.matches);
  function aim(c,p){
    const el=p.el*RAD;
    fwd.set(0,-Math.sin(el),-Math.cos(el));tgt.set(0,0,-p.ty);
    c.fov=p.fov;c.aspect=W/H;c.position.copy(tgt).addScaledVector(fwd,-p.D);c.lookAt(tgt);
    c.updateProjectionMatrix();c.updateMatrixWorld(true);
  }
  // Подбор камеры: самое близкое расстояние, при котором все опорные точки помещаются между полями.
  function fit(def){
    // px — поле не меньше стольких пикселей (под панель); low — кадр прижат к нижнему полю, а не стоит посередине
    const p={el:def.el,fov:def.fov,D:40,ty:6},bottom=-1+2*Math.max(def.pad.b,(def.px?.b||0)/H),side=1-2*def.pad.s;
    const top=1-2*Math.max(def.pad.t,(def.px?.t||0)/H);
    const span=()=>{
      let x=0,y0=1e9,y1=-1e9;
      for(const [a,b,h] of def.points){v.set(a,h,-b).project(probe);x=Math.max(x,Math.abs(v.x));y0=Math.min(y0,v.y);y1=Math.max(y1,v.y);}
      return {x,y0,y1};
    };
    const centre=()=>{
      let lo=-30,hi=60,s;
      for(let i=0;i<26;i++){p.ty=(lo+hi)/2;aim(probe,p);s=span();if((def.low?s.y0>bottom:(s.y0+s.y1)/2>(top+bottom)/2))lo=p.ty;else hi=p.ty;}
      // камера дальше на север — точки ниже на экране; середина между полями найдена
      return s;
    };
    let lo=8,hi=150;
    for(let i=0;i<26;i++){
      p.D=(lo+hi)/2;const s=centre();
      if(s.x<=side&&s.y1-s.y0<=top-bottom)hi=p.D;else lo=p.D;
    }
    p.D=hi;centre();
    return {...p};
  }
  function resize(){
    const w=host.clientWidth||1,h=host.clientHeight||1;
    if(w===W&&h===H)return;
    W=w;H=h;renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio||1,low?1.25:2));renderer.setSize(W,H,false);
    view.wave=fit(CAM.wave);view.pause=fit(CAM.pause);view.ready=fit(CAM.ready);rev++;
  }
  function quality(isLow){if(low===isLow)return;low=isLow;W=0;resize();}
  // Интерфейс сообщает высоту нижней панели: кадр паузы встаёт вплотную над ней.
  function inset(name,px){
    const def=CAM[name];px=Math.round(px);
    if(!def||!def.px||Math.abs(def.px.b-px)<2)return;
    def.px.b=px;if(view[name]){view[name]=fit(def);rev++;}
  }
  // …и нижний край верхней полосы: с вырезом экрана она ниже, кадр не должен уходить под неё.
  let barPx=0;
  function insetTop(bar){
    bar=Math.round(bar);if(Math.abs(bar-barPx)<2)return;
    barPx=bar;
    for(const [name,add] of [['wave',2],['pause',10],['ready',10]]){const def=CAM[name];def.px=def.px||{};def.px.t=bar+add;if(view[name])view[name]=fit(def);}
    rev++;
  }
  const lerp=(a,b,k)=>a+(b-a)*k,smooth=k=>k*k*(3-2*k);
  function place(dt){
    const calm=reduced();
    mix+=Math.sign(want-mix)*Math.min(Math.abs(want-mix),calm?1:dt/CAM.ease);
    cards+=Math.sign(wantCards-cards)*Math.min(Math.abs(wantCards-cards),calm?1:dt/CAM.ease);
    const k=smooth(mix),c=smooth(cards),a=view.wave,b=view.ready,d=view.pause,D=lerp(b.D,d.D,c),ty=lerp(b.ty,d.ty,c);
    aim(cam,{el:lerp(a.el,b.el,k),fov:lerp(a.fov,b.fov,k),D:lerp(a.D,D,k),ty:lerp(a.ty,ty,k)});
    // толчок камеры от выстрела: короткий и затухающий
    shake*=Math.exp(-dt*9);kickX*=Math.exp(-dt*13);kickY*=Math.exp(-dt*13);
    if(!calm&&(shake>.002||Math.abs(kickX)+Math.abs(kickY)>.002)){
      cam.position.x+=kickX+Math.sin(time*71)*shake*.5;cam.position.z+=-kickY+Math.cos(time*83)*shake*.5;cam.position.y+=Math.sin(time*97)*shake*.3;
      cam.updateMatrixWorld(true);
    }
  }
  // Точка мира в пикселях экрана.
  function project(x,y,h=0){v.set(x,h,-y).project(cam);return {x:(v.x*.5+.5)*W,y:(.5-v.y*.5)*H,z:v.z};}
  // Палец на экране → точка на земле.
  const ray=new T.Raycaster(),ndc=new T.Vector2(),floor=new T.Plane(new T.Vector3(0,1,0),0);
  function ground(px,py){
    ndc.set(px/W*2-1,1-py/H*2);ray.setFromCamera(ndc,cam);
    return ray.ray.intersectPlane(floor,v)?{x:v.x,y:-v.z}:null;
  }
  let shadowKey='';
  function frame(r,dt,alpha,events){
    time+=dt;resize();
    want=r.phase==='pause'?1:0;wantCards=r.phase==='pause'&&r.offer&&!r.picked?1:0;
    if(!mix)cards=wantCards;      // камера ещё над волной: к нужной высоте паузы идёт сразу, без второго движения
    place(dt);
    const key=arena.fence.map(f=>f.stage).join('');
    if(key!==shadowKey){shadowKey=key;renderer.shadowMap.needsUpdate=true;}
    const calm=reduced();
    barrel.intensity=calm?7:6.4+Math.sin(time*9)*.9+Math.sin(time*23)*.5;
    for(const [i,m] of arena.ripples.entries())m.material.opacity=calm?.1:.07+.06*Math.sin(time*1.3+i*1.7);
    // маячок: две короткие вспышки и пауза
    const bt=time%1.6,flashOn=calm?.3:Math.max(Math.exp(-bt*9),bt>.28?Math.exp(-(bt-.28)*9):0);
    arena.beacon[0].material.opacity=.95*flashOn;arena.beacon[1].material.opacity=.3*flashOn;
    const ctx={time,calm,cam,events};
    cast.sync(r,dt,alpha,ctx);
    fx.sync(r,dt,alpha,ctx);
    renderer.render(scene,cam);
  }
  return {renderer,scene,cam,arena,cast,fx,resize,frame,project,ground,quality,reduced,inset,insetTop,
    kick(x,y,s){const l=Math.hypot(x,y)||1;kickX+=x/l*s;kickY+=y/l*s;},
    shake(s){shake=Math.max(shake,s);},
    size:()=>({W,H}),views:()=>view,info:()=>({...renderer.info.render,low,W,H,mix,cards,rev})};
}
return {create,CAM};
})();
