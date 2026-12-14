// Персонажи города. Носки, ладони и голова следуют за костями импортированного рига.
// Наклон падения происходит вокруг таза. Точка контакта с землёй меняется вместе с опорой.
const Cast=(()=>{
'use strict';
const T=THREE,{clamp,dist,see,angle,wrap}=Shift,{arc,mix,smooth,pose}=Stage;
const pos=(o,x,y,h)=>o.position.set(x,h,-y);
function decal(color,opacity){
  return new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,side:T.DoubleSide});
}
function wear(rig,part,kind,tint){
  const bb=rig.boneBox(part==='Head'?'Head':['Hips','Spine','Spine1','Spine2']);
  if(!bb)return null;
  const span=bb.getSize(new T.Vector3()),mc=bb.getCenter(new T.Vector3());
  const b=new Town.Batch(),g=new T.Group();
  if(kind==='hat'){
    const w=span.x+.037,d=span.z+.04,z=bb.max.y;
    b.cyl(mc.x,-mc.z,z-.082,w,d,.154,tint).cyl(mc.x,-mc.z,z-.143,w+.03,d+.049,.055,0x26373e)
      .box(mc.x,-mc.z-d*.36,z-.14,w*.84,d*.66,.034,tint);
    b.build(g);
  }else{
    const x=mc.x,y=-mc.z,z=mc.y;
    b.box(x,y,z,span.x+.021,span.z+.048,.16,tint);
    b.box(x,y-span.z*.51-.046,z,.129,.026,.043,0xbf3028).box(x,y-span.z*.51-.049,z,.044,.026,.127,0xbf3028);
    b.build(g);
  }
  return rig.attach(part,g,new T.Matrix4())?g:null;
}
function makeActor(scene,kind,variant,id,shadow){
  const survivor=kind==='marta'||kind==='teacher',human=kind==='hero'||survivor;
  const guest=survivor?People.create(kind):null;
  const root=new T.Group(),pivot=new T.Group(),model=guest?.model||Assets.spawn(human?'hero':'zombie_'+kind)||new T.Group();
  scene.add(root);root.add(pivot);pivot.add(model);
  const rig=guest?null:Assets.rig(model);model.userData.seed=typeof id==='number'?id+3:8;
  const fallback=!rig&&!guest;
  if(fallback){
    const b=new Town.Batch();
    b.add('bush',0,0,1.52,.62,.75,.7,human?0xd89a62:0x9cad66)
      .box(0,0,.91,.52,.45,.75,human?0xed9146:0x5d706c);
    for(const s of [-1,1])b.box(0,s*.14,.38,.28,.21,.76,0x374245);
    b.build(model);
  }
  if(rig&&!human){
    const dim=[{}, {hunch:.135,sh:.16,arm:1.04},{hunch:-.06,belly:.21,head:1.04},{hunch:.22,head:.94,sh:.08}][variant%4];
    rig.look(dim);
    if(variant%5===3)wear(rig,'Head','hat',variant%2?0x875531:0x413b32);
  }
  const mats=[];
  model.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    const m=o.material=o.material.clone();
    m.roughness=.82;m.metalness=.02;m.envMapIntensity=.28;
    const tint=human?0xfff0d9:[0xfff6df,0xb0ddec,0xf2bb92,0xb7e6ac,0xe6aadd][variant%5];
    m.color.multiply(new T.Color(tint));
    m.emissive=new T.Color(0);m.emissiveIntensity=0;
    // Портретное освещение силуэта в сумерках. Контровой свет на краях формы.
    m.customProgramCacheKey=()=>human?'phil-rim':'street-rim';
    m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
        'float rim = pow(1.0 - clamp(abs(dot(normalize(vViewPosition),normal)),0.0,1.0),2.7);\n'+
        (human?'outgoingLight = outgoingLight*1.28 + vec3(0.064,0.67,0.59) * rim * (0.86 + max(normal.y,0.0));':
          'outgoingLight += vec3(0.41,0.37,0.28) * rim * (0.29 + max(normal.y,0.0)*0.59);')+
        '\n#include <opaque_fragment>');
    };
    mats.push(m);
  });
  const blob=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false,opacity:.84,color:0x050c13}));
  blob.rotation.x=-Math.PI*.5;scene.add(blob);
  const size=kind==='loader'?1.09:kind==='teacher'?1.01:kind==='marta'?.976:kind==='hero'?1:1+(variant%5-2)*.018;
  root.scale.setScalar(size);
  const mid=kind==='loader'||kind==='runner'?.89:.82;
  model.position.y=-mid;
  const actor={root,pivot,model,rig,id,kind,blob,mats,mid,human,survivor,fallback,guest,role:guest?.role};
  if(rig&&!survivor){
    Kinetics.init(actor);
    if(kind==='hero')actor.gear=Gear.create(actor,scene);
  }
  return actor;
}
// Скелет и вершины общие с Филом. Второй проход рисует только заслонённые части
// фигуры, если перед камерой оказались плечи ходока.
function occlusion(avatar){
  const meshes=[],sleeves=[];
  avatar.model.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o);});
  const mat=new T.MeshBasicMaterial({color:0x5dffe2,transparent:true,opacity:.55,
    depthWrite:false,depthFunc:T.GreaterDepth,toneMapped:false});
  // Не подсвечиваем мелкие складки и детали, которые перекрывает сама модель.
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nvec4 testDepth = projectionMatrix * (mvPosition + vec4(0.,0.,.32,0.));\n'+
      'gl_Position.z = testDepth.z * gl_Position.w / testDepth.w;');
  };
  for(const src of meshes){
    const o=new T.SkinnedMesh(src.geometry,mat);
    o.bind(src.skeleton,src.bindMatrix);
    o.frustumCulled=false;o.visible=false;o.renderOrder=5;
    src.add(o);sleeves.push(o);
  }
  return function(r,cast,az){
    const h=r.hero,c=Math.cos(az),s=Math.sin(az);
    const masked=r.phase==='play'&&r.zombies.some(z=>{
      if(z.down>=0||!cast.has(z.id)||Shift.prone(r,z))return false;
      const x=z.x-h.x,y=z.y-h.y,d=x*c+y*s;
      return d>.1&&d<2.29&&Math.abs(y*c-x*s)<.86;
    });
    for(const o of sleeves)o.visible=masked;
  };
}
function setVisible(a,value){a.root.visible=value;a.blob.visible=value;}
function set(a,x,y,az,tilt=0,air=0){
  a.root.rotation.y=az;pos(a.root,x,y,0);
  a.pivot.rotation.set(0,0,tilt,'ZYX');
  const u=Math.abs(Math.sin(tilt));
  a.pivot.position.y=a.mid*Math.abs(Math.cos(tilt))+.278*u+air;
  pos(a.blob,x,y,.041);a.blob.rotation.z=az;a.blob.scale.set(1.55+1.04*u,1.17+.28*u,1);
  a.blob.material.opacity=.85*(1-clamp(air)*.7);
}
function flare(a,value,col=0xff9752){
  for(const m of a.mats){m.emissive.setHex(col);m.emissiveIntensity=value;}
}
const Crouch={sx:.37,hx:-.26,cr:.9,st:.08,ll:.27,lf:.14,rl:.09,rf:.15,sy:.055,ro:.06};
const grab={ll:1.31,lf:.28,rl:1.36,rf:.26,sy:-.23,cr:.66,sx:.32,st:.38};
const pushed={ll:.83,lf:.46,rl:.76,rf:.51,sy:.26,cr:.39,sx:.28,st:-.28};
function hero(a,h,r,s,dt){
  setVisible(a,true);
  const rig=a.rig,t=r.real;
  if(s){
    const p=s.h;set(a,p.x,p.y,p.a,p.tilt,p.air);
    if(rig){rig.pose(p.p);Kinetics.duel(a,p);Gear.attach(a,r,null,true);}
    flare(a,s.shock*.19);return;
  }
  const dead=r.phase==='dead',stow=r.task&&r.task.kind!=='vault',hop=r.task?.kind==='vault';
  if(h.swing?.ground&&rig&&!dead){
    const f=Stage.press(h.swing,r.t);
    set(a,h.x+f.lean*Math.cos(h.a),h.y+f.lean*Math.sin(h.a),h.a);
    rig.pose(f.p);Kinetics.press(a,f);
    Gear.attach(a,r,null,true);flare(a,0);return;
  }
  if(h.swing&&rig&&!dead){
    const sw=h.swing,k=Stage.swing(h,sw,r.t,Shift.weapons[sw.id]);
    // Короткий перенос веса. Задняя стопа сохраняет точку опоры.
    const delta=.081*k.step;
    set(a,h.x+delta*Math.cos(h.a),h.y+delta*Math.sin(h.a),h.a);
    rig.pose(k.p);Kinetics.action(a,k,sw.id);Gear.attach(a,r,k);
    flare(a,Math.max(0,1-7*(r.t-h.hurt))*.49,0xff4630);return;
  }
  const elapsed=r.t-(r.task?.at||0),k=r.task?clamp(elapsed/r.task.duration):0;
  let height=0,tilt=0,x=h.x,y=h.y,az=h.a;
  const v=h.still>.034?0:Math.hypot(h.vx||0,h.vy||0),amp=clamp(v/6.1),pushT=(r.t-h.push)/.52,throwT=(r.t-h.threw)/.68;
  const stowed=!!(dead||hop||stow||pushT<1||throwT<1);
  if(dead){tilt=-1.52;rig?.pose({rl:.14,ll:.58,ro:.26,lo:.41,cr:.42,hx:.12});}
  else if(hop){
    height=.87*arc(k);
    rig?.pose(pose([[0,Crouch],[.34,{ll:1.18,rl:1.19,cr:1.1,sx:.56,rth:-.55,rk:.35}],
      [.58,{ll:.32,rl:.13,sx:.57,sz:.47,lo:.42,ro:.52,lth:-1.45,lk:1.51,rth:-1.64,rk:1.39,lout:.38,rout:.56}],
      [.8,{sx:.51,rl:1.04,ll:.79,ro:.71,lo:.57,st:.27,cr:.68}],[1,Crouch]],k));
  }else if(stow){
    const p=clamp(Math.sin(k*Math.PI)*4),u=Math.sin(k*21);
    rig?.pose(mix(Crouch,{cr:1.56,st:.37,sx:.935,rl:.63+.32*u,ll:.57-.21*u,lf:.21+.21*u,rf:.36-.28*u,hy:.17,sy:.28*u,hx:-.26},p));
  }else if(pushT<1){
    rig?.pose(pose([[0,pushed],[.22,{cr:.83,st:.22,ll:.42,lf:1.17,rl:.49,rf:1.23}],[.45,grab],[.75,{...grab,sx:.51,cr:.48}],[1,Crouch]],pushT));
  }else if(throwT<1){
    rig?.pose(pose([[0,Crouch],[.23,{rl:2.55,rf:.93,ro:.47,ll:.88,sy:-.91,st:.32,cr:.39}],
      [.54,{rl:1.9,rf:.21,ll:.16,lo:.77,sy:.41,st:.46,sx:.21}],[.74,{rl:.32,ry:.39,ll:.05,ro:.45,sy:.89,sx:.43}],[1,Crouch]],throwT));
  }else{
    const time=h.hurt!=null?r.t-h.hurt:100;
    rig?.hero({ph:h.step||0,amp,t,hurt:time,calm:Stage.reduced(r.settings)});
    const low=h.gait==='sneak'?(r.street.hiding?1.31:h.hidden?1.17:1):0;
    a.crouch=(a.crouch??low)+(low-(a.crouch??low))*(1-Math.exp(-dt*12));
    if(a.crouch>.015)rig?.pose(mix({},Crouch,a.crouch),true);
    const aim=Shift.targets(r,Shift.weapon(r),Shift.CFG.melee.ready)[0];
    const target=aim?clamp((5.1-dist(h,aim))*.58):0;
    const blend=1-Math.exp(-dt*13);
    a.ready=(a.ready??target)+(target-(a.ready??target))*blend;
    const look=aim?wrap(angle(h,aim)-h.a):0;
    a.gaze=(a.gaze||0)+(clamp(look,-1,1)*a.ready-(a.gaze||0))*blend;
    const tired=Math.max(clamp(1-h.energy/32),Shift.outOfBreath(r)?.77:0);
    const breath=Stage.reduced(r.settings)?0:Math.sin(t*5.7);
    const weak=clamp(1-Math.min(h.food,h.water)/25)*(1-amp);
    rig?.pose({hyw:a.gaze*.68,sy:a.gaze*.19,sx:tired*(.31+.077*breath)+.21*weak,hx:-tired*.104+.09*weak,
      sz:(h.hp<29?.125:.02)*Math.sin(h.step),st:a.ready*.17*(1-amp),lo:a.ready*.17},true);
    // При ране свободная рука ближе к боку. Силуэт остаётся читаемым и без вспышки.
    if(h.hp<29||h.bleed)rig?.pose({sx:h.hp<29?.23:.12,hy:.13,ll:.43,lf:1,ly:-.62},true);
    if(time<.4&&Number.isFinite(h.hitFrom)){
      const pull=arc(time/.4),rel=h.hitFrom-h.a;
      rig?.pose({sx:-Math.cos(rel)*.37*pull,sz:-Math.sin(rel)*.31*pull,hx:.225*pull,sy:.33*pull,cr:.3*pull},true);
    }
  }
  set(a,x,y,az,tilt,height);
  if(rig){
    if(!stowed)Gear.carry(a,r,a.ready);
    Gear.attach(a,r,null,stowed);
  }
  flare(a,Math.max(0,1-7*(r.t-h.hurt))*.49,0xff4630);
}
function animateZombie(a,z,r,s,outro=0){
  const t=r.t,staged=s?.foe.id===z.id;
  const rig=a.rig;
  if(staged){
    const b=s.foe;set(a,b.x,b.y,b.a,b.tilt,b.air);rig?.pose(b.p);
    if(rig&&b.grounded)Kinetics.ground(a,b,z);
    flare(a,s.shock*.28,0xffcc88);
  }else if(z.down<0&&z.floorUntil>t){
    const b=Stage.prone(z,t);
    set(a,b.x,b.y,b.a,b.tilt,b.air);rig?.pose(b.p);
    if(rig)Kinetics.ground(a,b);flare(a,0);
  }else if(z.down>=0){
    const k=clamp((t-z.down-7)/3);
    const b=Stage.fall(z,Math.max(0,r.real-z.dropAt-(z.rest?.normal?0:.049)));
    set(a,b.x,b.y,b.a,b.tilt,(b.air||0)-k*.68);
    a.blob.material.opacity=.78*(1-k);
    rig?.pose(b.p);if(rig)Kinetics.ground(a,b,z,k*.68);flare(a,0);
  }else{
    const swinging=z.wind>t?1-clamp((z.wind-t)/.65):0,shout=z.shouting>t?1-clamp((z.shouting-t)/1.55):0;
    const stun=z.stun>t;let x=z.x,y=z.y,az=z.a,tilt=0;
    if(stun&&z.shoved){
      const k=(1-clamp((t-z.hit)/.26))**2;
      x+=(z.shoved.x-x)*k;y+=(z.shoved.y-y)*k;tilt=.33*arc((t-z.hit)/.52);
    }
    const lunge=arc((t-z.attack+1.13)/.37);
    if(lunge>0){x+=.26*lunge*Math.cos(z.a);y+=.26*lunge*Math.sin(z.a);}
    set(a,x,y,az,tilt,0);
    const step=z.step+z.phase+outro*2.35;
    rig?.zombie({kind:z.kind,t:r.real+(s?-.97*(r.real-r.fight.started):0)+outro,ph:step,
      amp:clamp(z.cv/1.82,.019,1),run:clamp(z.cv/3.32),recoil:stun?clamp((t-z.hit)/.52):0,
      cast:shout?'scream':'',castK:shout,calm:Stage.reduced(r.settings)});
    if(swinging||lunge)rig?.pose({sy:-.54*swinging+.58*lunge,rl:.88*swinging+.53*lunge,ro:.56*swinging,ll:.43*lunge,sx:-.12*swinging+.38*lunge,st:.22*lunge},true);
    if(stun)rig?.pose({cr:.84,sx:.55,hx:.13,rf:.62,lf:.46,ro:.24,sz:.14},true);
    if(z.reaction&&t-z.reaction.at<.5){
      const f=z.reaction,hit=(t-f.at),k=arc(hit/.32),trail=arc((hit-.061)/.42),side=f.side;
      rig?.pose({hx:-.37*trail,hy:-.14*k,sy:side*.54*k,sz:-side*.22*trail,hz:.28*side*trail,
        sx:-.42*k,lo:.41*k,ro:.61*trail,lf:.12*trail,rf:-.33*k},true);
    }
    if(outro&&z.state==='hunt'){
      const k=Stage.smooth(outro/.592);
      rig?.pose({ll:k*(.7+.26*Math.sin(outro*3+z.phase)),rl:k*.77,sx:k*.17},true);
    }
    flare(a,Math.max(0,1-(t-z.hit)*7)*.42);
  }
}
function create(scene,shadow){
  const avatar=makeActor(scene,'hero',0,'hero',shadow),pool=new Map(),used=new Map();
  const reveal=occlusion(avatar);
  const cast=[],ids=new Map();
  function get(kind,id){
    const variant=typeof id==='number'?(id-1)%5:0,key=kind+'#'+variant;
    const n=used.get(key)||0;
    if(!pool.has(key))pool.set(key,[]);
    const a=pool.get(key);
    if(!a[n]){a[n]=makeActor(scene,kind,variant,id,shadow);cast.push(a[n]);}
    used.set(key,n+1);
    const actor=a[n];actor.id=id;actor.model.userData.seed=typeof id==='number'?id:1;
    setVisible(actor,true);ids.set(id,actor);return actor;
  }
  const visible=(r,z,s)=>{
    const h=r.hero;
    if(s?.foe.id===z.id)return true;
    if(z.down>=0&&r.t-z.down>=10)return false;
    const d=dist(h,z);
    if(d>(s?13:Shift.CFG.arrival))return false;
    return see(r,h,z);
  };
  function update(r,s,dt,outro=0,portraitTime=null,az=0){
    const h=r.hero;
    ids.clear();used.clear();
    for(const a of cast)setVisible(a,false);
    if(portraitTime!==null){
      const m=r.survivors.marta,b=get(m.id,m.id);
      setVisible(avatar,false);if(avatar.gear)avatar.gear.sweep.visible=false;
      set(b,m.x,m.y,angle(m,h));b.guest.pose(m,r,false,0,portraitTime);
      return;
    }
    if(r.phase==='won'){
      const p=Stage.depart(r,outro);
      setVisible(avatar,outro>0&&p.y<95.82);avatar.blob.visible=false;
      set(avatar,p.x,p.y,p.a,0,p.air);
      avatar.rig?.pose(p.p);if(avatar.gear)Gear.attach(avatar,r,null,true);flare(avatar,0);
    }else hero(avatar,h,r,s,dt);
    for(const z of r.zombies){
      if(!visible(r,z,s))continue;
      if(s&&z.id!==s.foe.id&&z.down<0){
        const d=dist(z,s.focus);
        if(d>2&&d<4&&Math.cos(angle(s.focus,z)-s.azimuth)>.81)continue;
      }
      const a=get(z.kind,z.id);animateZombie(a,z,r,s,outro);
    }
    reveal(r,ids,az);
    for(const a of Object.values(r.survivors)){
      const atHome=a.state==='safe',x=atHome?(a.id==='marta'?40:44):a.x,y=atHome?5.4:a.y;
      if(dist(h,{x,y})>17||(!atHome&&!a.cross&&!see(r,h,{x,y})))continue;
      const hop=a.cross?arc((r.t-a.cross.at)/Shift.CFG.vault):0;
      const b=get(a.id,a.id);
      const yaw=atHome?1.51:a.state==='wait'?angle(a,h):a.a??-1.6;
      b.look=b.owner===a?b.look+wrap(yaw-b.look)*(1-Math.exp(-11*dt)):yaw;b.owner=a;
      set(b,x,y,b.look,0,.82*hop);b.guest.pose(a,r,atHome,hop);
    }
  }
  return {avatar,ids,pool,update};
}
return {create};
})();
