// Опора в метрах модели, до масштабирования героя. +X вперёд, +Z вправо.
// Цели суставов вычисляются независимо от числа кадров между нажатиями.
const Kinetics=(()=>{
'use strict';
const T=THREE,V=T.Vector3,Q=T.Quaternion,{clamp}=Shift,{arc,smooth}=Stage;
const A=new V(),B=new V(),D=new V(),to=new V(),axis=new V(),middle=new V(),out=new V(),
  q=new Q(),qp=new Q(),qt=new Q(),origin=new V(),m=new T.Matrix4(),v=new V();
const xyz=(b,p)=>p.setFromMatrixPosition(b.matrixWorld);
const inRoot=(a,b,t)=>xyz(b,t).applyMatrix4(a.inverse);
const update=a=>{a.root.updateMatrixWorld(true);a.inverse.copy(a.root.matrixWorld).invert();};
function init(a){
  const bones=a.bones={},feet=a.feet={};a.inverse=new T.Matrix4();a.skins=[];
  a.model.traverse(b=>{
    if(b.isBone)bones[b.name.replace(/^mixamorig[:_]?/i,'')]=b;
    if(b.isSkinnedMesh)a.skins.push({mesh:b,ys:new Float64Array(4*b.skeleton.bones.length)});
  });
  update(a);
  for(const name of ['LeftFoot','RightFoot']){
    if(!bones[name])continue;
    a.root.getWorldQuaternion(qp).invert();
    feet[name]=qp.multiply(bones[name].getWorldQuaternion(new Q())).clone();
  }
}
// Проекция каждой вершины скелетного меша только на Y. Результат совпадает с getVertexPosition.
// У лежащего актёра не повторяем расчёт после полной остановки.
function sole(a){
  let low=Infinity;
  for(const {mesh,ys} of a.skins){
    const {bones,boneInverses}=mesh.skeleton;
    for(let i=0;i<bones.length;i++){
      const e=m.multiplyMatrices(bones[i].matrixWorld,boneInverses[i]).multiply(mesh.bindMatrix).elements;
      const j=i*4;ys[j]=e[1];ys[j+1]=e[5];ys[j+2]=e[9];ys[j+3]=e[13];
    }
    const attr=mesh.geometry.attributes,pos=attr.position.array,skin=attr.skinIndex.array,w=attr.skinWeight.array;
    for(let j=0,k=0;j<pos.length;j+=3,k+=4){
      const x=pos[j],y=pos[j+1],z=pos[j+2];let Y=0;
      for(let d=k;d<k+4;d++){
        if(w[d]===0)continue;
        const i=skin[d]*4;Y+=(ys[i]*x+ys[i+1]*y+ys[i+2]*z+ys[i+3])*w[d];
      }
      if(Y<low)low=Y;
    }
  }
  return Number.isFinite(low)?low:0;
}
const floorCache=new WeakMap();
function ground(a,b,z=null,sink=0){
  a.root.position.set(b.x,0,-b.y);a.root.rotation.y=b.a;
  a.pivot.rotation.set(0,b.roll||0,b.tilt,'ZYX');
  a.pivot.position.y=0;
  let height=z&&b.landed?floorCache.get(z):undefined;
  if(height===undefined){
    a.root.updateMatrixWorld(true);
    height=a.skins.length?(.006-sole(a))/a.root.scale.y:a.mid*Math.abs(Math.cos(b.tilt))+.31*Math.abs(Math.sin(b.tilt));
    if(z&&b.landed)floorCache.set(z,height);
  }
  a.pivot.position.y=height+(b.air||0)-sink;
}
// Два звена заданной длины. Полюс задаёт сторону сгиба и не даёт колену щёлкать в другую сторону.
function align(b,from,to,weight){
  const len=from.lengthSq(),len2=to.lengthSq();if(len<1e-10||len2<1e-10)return;
  q.setFromUnitVectors(from.multiplyScalar(1/Math.sqrt(len)),to.multiplyScalar(1/Math.sqrt(len2)));
  b.parent.getWorldQuaternion(qp);qt.copy(qp).invert().multiply(q).multiply(qp).multiply(b.quaternion);
  b.quaternion.slerp(qt,weight).normalize();b.updateMatrixWorld(true);
}
function solve(a,k1,k2,k3,x,y,z,px,py,pz,weight=1){
  const b=a.bones,j=b[k1],e=b[k2],t=b[k3];if(!j||!e||!t||weight<.002)return;
  xyz(j,A);xyz(e,B);xyz(t,D);to.set(x,y,z).applyMatrix4(a.root.matrixWorld);
  const l=A.distanceTo(B),r=B.distanceTo(D);
  axis.subVectors(to,A);const d=clamp(axis.length(),Math.abs(l-r)+.0001,l+r-.0001);axis.normalize();
  const along=(l*l-r*r+d*d)/(2*d),bend=Math.sqrt(Math.max(.0000001,l*l-along*along));
  out.set(px,py,pz).transformDirection(a.root.matrixWorld);
  out.addScaledVector(axis,-axis.dot(out)).normalize();
  middle.copy(A).addScaledVector(axis,along).addScaledVector(out,bend);
  align(j,B.sub(A),middle.sub(A),weight);
  xyz(e,B);xyz(t,D);
  to.copy(A).addScaledVector(axis,d);
  align(e,D.sub(B),to.sub(B),weight);
}
function plant(a,side,x,z,lift=0,point=0,roll=0,weight=1){
  const prefix=side>0?'Right':'Left',k=prefix+'Foot',b=a.bones[k];
  if(!b)return;
  solve(a,prefix+'UpLeg',prefix+'Leg',k,x,.151+lift,z,1,0,side*.26,weight);
  b.parent.getWorldQuaternion(qp).invert();a.root.getWorldQuaternion(q);
  qt.copy(qp).multiply(q).multiply(q.setFromAxisAngle(out.set(0,1,0),point))
    .multiply(q.setFromAxisAngle(out.set(0,0,1),roll)).multiply(a.feet[k]);
  b.quaternion.slerp(qt,weight).normalize();b.updateMatrixWorld(true);
}
function arm(a,side,r,w=1){
  const p=side>0?'Right':'Left';
  solve(a,p+'Arm',p+'ForeArm',p+'Hand',...r,-.56,-.95,.85*side,w);
}
function fist(a,side,w){
  if(w<=.001)return;
  const hand=a.bones[side+'Hand'];if(!hand)return;
  // Пальцы сгибаются последовательно, на раскрытой ладони остаётся поза скелета.
  const s=side==='Right'?1:-1;
  for(const name of ['Index','Middle','Ring','Pinky'])for(let i=1;i<=3;i++){
    const b=a.bones[side+'Hand'+name+i];if(b)b.rotateX(s*w*(i===1?1.14:i===2?1.22:.86));
  }
  a.bones[side+'HandThumb1']?.rotateX(s*w*.56);
  hand.updateMatrixWorld(true);
}
// Центр ладони на этих моделях лежит у основания среднего пальца.
// Проекция до решения локтей удерживает обе ладони на одном жёстком предмете.
const grip=new V(),off=new V(),left=new V(),right=new V(),head=new V(),away=new V(),shaft=new V();
function palm(a,side,r,w=1){
  const p=side>0?'Right':'Left',tip=p+'HandMiddle1';
  solve(a,p+'Arm',p+'ForeArm',a.bones[tip]?tip:p+'Hand',r.x,r.y,r.z,-.54,-1,.88*side,w);
}
function held(a,k,id){
  const b=a.bones;
  inRoot(a,b.RightArm,right);inRoot(a,b.LeftArm,left);
  inRoot(a,b.Head,head);head.y+=.14;
  grip.fromArray(k.r);grip.x+=.052;
  shaft.fromArray(k.axis).normalize();
  const g=k.grip,s=.145;
  // Плечи уже повёрнуты в сторону движения. Учитываем их фактическое положение.
  for(let i=0;i<6;i++){
    away.copy(grip).sub(head);
    away.addScaledVector(shaft,clamp(-away.dot(shaft),-.145,id==='flare'?.51:1.04));
    const dist=away.length();
    if(dist<.378)grip.addScaledVector(away,(.378-dist)/Math.max(.001,dist));
    if(g>.005){
      off.copy(grip).addScaledVector(shaft,-s).sub(left);
      const reach=off.length();
      if(reach>.599)grip.addScaledVector(off,(.599/reach-1)*g);
    }
    grip.sub(right).clampLength(0,.576).add(right);
  }
  off.copy(grip).addScaledVector(shaft,-s).lerp(away.fromArray(k.off),1-g);
  palm(a,1,grip);
  palm(a,-1,off);
}
function action(a,k,id){
  update(a);
  const s=k.step;
  plant(a,1,-.101-.081*s,.224,.003,-.12,.024);
  plant(a,-1,.064+.21*s,-.218-.041*s,.069*arc(s),.08,-.017);
  if(id==='bare'){
    arm(a,1,k.r);
    arm(a,-1,k.off);
  }else held(a,k,id);
  fist(a,'Right',1);fist(a,'Left',id==='bare'?1:k.grip);
}
function press(a,f){
  update(a);
  plant(a,-1,.064-f.lean,-.17,0,.065,0);
  plant(a,1,-.078+f.step-f.lean,.15,.014+.075*f.weight+f.lift,-.06,.23*f.lift);
  fist(a,'Right',.76);fist(a,'Left',.65);
}
function duel(a,h){
  update(a);
  plant(a,1,.105-h.hx,.17+h.offset,0,-.17,.06);
  if(!h.kick){
    const sweep=h.sweep||0;
    plant(a,-1,.128+h.step*.179+sweep*.411,-.224+sweep*(-.064+.574*h.sweepSide),
      .065*arc(h.step)+.132*sweep,.16-.28*sweep,-.02+.253*sweep);
  }
  const t=h.contact;
  if(!h.kick&&t>0){
    const lift=h.kind==='sweep'?.94:h.kind==='toss'?1.27:1.13;
    arm(a,1,[.721,lift,.087],t);
    if(['turn','toss','brace'].includes(h.kind))arm(a,-1,[.65,lift+.091,-.125],t);
  }
  const close=h.kind==='counter'||h.kind==='cross'?1:.71-.58*t;
  const guard=h.guard||0;
  if(guard>.001){
    arm(a,1,[.257,1.127-.28*h.relax,.237],guard);
    arm(a,-1,[.36,1.227-.35*h.relax,-.239],guard);
  }
  fist(a,'Right',close);fist(a,'Left',close*.93);
}
return {init,ground,plant,action,press,duel,arm,fist,update,sole};
})();
