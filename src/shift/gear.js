// Реквизит. Метки у рукояти и на конце предмета одни для модели и следа.
const Gear=(()=>{
'use strict';
const T=THREE,{clamp}=Shift,{arc,mix,smooth}=Stage;
const up=new T.Vector3(0,1,0),d=new T.Vector3(),v=new T.Vector3(),q=new T.Quaternion(),m=new T.Matrix4();
const ink=0x222c34,slate=0x52636c,red=0xe55026,steel=0xc4d2cc,oak=0xd9944c,grip=0x42343a,ivory=0xffe6a3;
const lengths={bat:1.04,axe:.93,pan:.59,flare:.47,bare:.16};
const paints=new Map(),parts=new Map();
function make(id){
  const g=new T.Group();
  function piece(geo,color,x,y,z,rz=0){
    if(!paints.has(color))paints.set(color,new T.MeshStandardMaterial({color,roughness:.65,metalness:color===steel||color===slate?.52:.04,flatShading:true}));
    const b=new T.Mesh(geo,paints.get(color));b.position.set(x,y,z);b.rotation.z=rz;b.castShadow=b.receiveShadow=true;g.add(b);return b;
  }
  function box(x,y,z,w,h,b,c,rot=0){return piece(new T.BoxGeometry(w,h,b),c,x,y,z,rot);}
  function cyl(y,dt,db,h,c){return piece(new T.CylinderGeometry(dt/2,db/2,h,12),c,0,y,0);}
  if(id==='bat'){
    // Силуэт с конусом, светлой обмоткой и тёмными кольцами.
    const path=[[0,-.17],[.065,-.16],[.068,-.126],[.044,-.111],[.044,.238],[.095,.665],[.1,1.005],[.085,1.059],[.042,1.078],[0,1.08]];
    piece(new T.LatheGeometry(path.map(a=>new T.Vector2(...a)),14),oak,0,0,0);
    cyl(.03,.094,.1,.325,grip);cyl(.192,.116,.106,.065,ivory);cyl(.68,.197,.193,.054,red);
    cyl(.753,.203,.203,.03,ink);cyl(1.002,.202,.203,.04,ivory);
  }else if(id==='pan'){
    cyl(.165,.102,.105,.529,slate);cyl(.014,.093,.13,.31,grip);
    const pan=cyl(.578,.503,.375,.148,slate);pan.rotation.x=Math.PI/2;
    const edge=cyl(.578,.508,.514,.025,steel);edge.rotation.x=Math.PI/2;edge.position.z=.071;
    const dark=cyl(.578,.48,.48,.032,ink);dark.rotation.x=Math.PI/2;dark.position.z=.091;
    const back=cyl(.578,.324,.3,.034,0x965934);back.rotation.x=Math.PI/2;back.position.z=-.079;
    cyl(.241,.12,.12,.051,red);
  }else if(id==='axe'){
    cyl(.395,.121,.092,1.19,oak);cyl(.017,.113,.132,.352,grip);cyl(.25,.114,.113,.086,red);
    const polygon=new T.Shape();
    polygon.moveTo(-.12,.813);for(const [x,y] of [[-.102,1.02],[.11,1.02],[.39,1.104],[.435,.91],[.331,.752],[.14,.809],[-.12,.813]])polygon.lineTo(x,y);
    piece(new T.ExtrudeGeometry(polygon,{depth:.101,bevelEnabled:true,bevelSegments:1,bevelThickness:.018,bevelSize:.014}),red,0,0,-.05);
    box(.394,.924,0,.065,.341,.146,steel,-.165);box(.028,.924,0,.082,.084,.162,ink);
    box(-.147,.9,0,.083,.176,.124,slate);
  }else if(id==='flare'){
    box(0,.075,0,.135,.334,.14,grip);box(.068,.282,0,.235,.45,.182,red);
    cyl(.428,.186,.181,.235,slate);cyl(.54,.196,.196,.048,ivory);box(.176,.28,0,.046,.179,.19,ivory);
    box(.049,.164,0,.233,.052,.133,ink);
  }
  return g;
}
function replica(id){
  if(!parts.has(id))parts.set(id,make(id));
  return parts.get(id).clone();
}
function create(a,scene){
  const root=a.root,group=new T.Group();root.add(group);
  const items={};
  for(const id of ['pan','bat','axe','flare']){const o=items[id]=replica(id);group.add(o);o.visible=false;}
  // Лента по реальным точкам нахождения предмета, с уменьшением прозрачности к хвосту.
  const N=10,geom=new T.BufferGeometry(),pts=new Float32Array(N*6),color=new Float32Array(N*8),indices=[];
  for(let i=0;i<N;i++){
    for(let n=0;n<2;n++)color.set([1,.76+n*.12,.34+n*.25,(n?.87:.065)*(1-i/N)**1.4],i*8+4*n);
    const j=2*i;if(i<N-1)indices.push(j,j+1,j+2,j+2,j+1,j+3);
  }
  const pos=new T.BufferAttribute(pts,3);geom.setAttribute('position',pos);geom.setAttribute('color',new T.BufferAttribute(color,4));geom.setIndex(indices);
  const sweep=new T.Mesh(geom,new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,opacity:.77,blending:T.AdditiveBlending,vertexColors:true,depthWrite:false}));
  sweep.frustumCulled=false;sweep.visible=false;scene.add(sweep);
  return {group,items,sweep,pts,pos,n:0,stamp:null,tip:new T.Vector3()};
}
function attach(a,r,action=null,stowed=false){
  const obj=a.gear,group=obj.group,s=r.hero.swing,h=r.hero;
  const id=s?.id||Shift.weapon(r).id,t=r.real;
  obj.sweep.visible=false;
  group.visible=!!(id!=='bare'&&a.root.visible&&a.bones.RightHand&&r.phase!=='dead');
  if(!group.visible)return;
  if(obj.last!==id){for(const k in obj.items)obj.items[k].visible=k===id;obj.last=id;}
  a.root.updateMatrixWorld(true);m.copy(a.root.matrixWorld).invert();
  const hand=a.bones.RightHand;
  if(stowed){
    // Крепление на лямке движется вместе с рюкзаком при наклоне и повороте.
    m.multiply(a.bones.Spine2.matrixWorld);
    group.position.setFromMatrixPosition(m);
    q.setFromRotationMatrix(m.extractRotation(m));
    group.position.add(v.set(-.38,-.247,.245).applyQuaternion(q));
    d.set(-.065,.92,-.53).applyQuaternion(q);
  }else{
    group.position.setFromMatrixPosition(hand.matrixWorld).applyMatrix4(m);
    if(a.bones.RightHandMiddle1){
      v.setFromMatrixPosition(a.bones.RightHandMiddle1.matrixWorld).applyMatrix4(m);
      group.position.lerp(v,action?1:.91);
    }
    const running=h.gait==='run'&&Math.hypot(h.vx,h.vy)>1;
    const def=Stage.weaponKeys[id][0];
    d.fromArray(def,3);
    if(action)d.fromArray(action.axis);
    else if(running)d.set(.41,.5,.75);
    else if(h.gait==='sneak')d.set(.78,.32,.6);
  }
  d.normalize();group.quaternion.setFromUnitVectors(up,d);
  if(id==='axe')group.rotateY(-.05);
  if(id==='pan')group.rotateY(.66);
  group.updateMatrixWorld(true);
  obj.tip.set(0,lengths[id],0).applyMatrix4(group.matrixWorld);
  const show=action&&s&&id!=='flare'&&action.wind>.58&&action.follow<.72;
  if(!show||Stage.reduced(r.settings)){obj.n=0;obj.stamp=null;return;}
  if(obj.stamp!==s){obj.n=0;obj.stamp=s;}
  if(obj.t!==t){
    obj.t=t;obj.n=Math.min(obj.n+1,obj.pts.length/6);obj.pts.copyWithin(6,0);
    v.set(0,lengths[id]*.47,0).applyMatrix4(group.matrixWorld).toArray(obj.pts,0);
    obj.tip.toArray(obj.pts,3);obj.pos.needsUpdate=true;
    obj.sweep.geometry.setDrawRange(0,6*(obj.n-1));
  }
  obj.sweep.material.opacity=.83*(1-smooth((action.follow-.24)/.48));
  obj.sweep.visible=obj.n>1;
}
// Поднятая рука вблизи опасности. Вне боя хват следует за дыханием и шагом, без пружины прошлого замаха.
function carry(a,r,near){
  const h=r.hero,id=Shift.weapon(r).id,bare=id==='bare';
  const low=a.crouch||0,k=Stage.weaponKeys[id][0],ph=h.step,v=clamp(Math.hypot(h.vx,h.vy)/5);
  const x=k[0]+Math.cos(ph)*v*.135,y=k[1]+.026*Math.cos(r.real*3)-low*.152-(1-near)*.134;
  Kinetics.update(a);
  Kinetics.arm(a,1,[x,y,k[2]+.051*low],bare?near:1);
  Kinetics.arm(a,-1,[.19+.108*near,.92+near*.24-low*.07,-.36],near);
  if(!bare||near>.35)Kinetics.fist(a,'Right',bare?near:1);
}
return {create,carry,attach,replica,lengths};
})();
