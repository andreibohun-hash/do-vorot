// Спасённые. Собственные фигуры, лица и жесты. Оси как у Фила, X вперёд, Y вверх.
// По одному мешу на подвижную часть, включая всю отделку одежды.
const People=(()=>{
'use strict';
const T=THREE,{clamp}=Shift;
const ball=new T.SphereGeometry(.5,16,10),box=new T.BoxGeometry(1,1,1),band=new T.CylinderGeometry(.5,.5,1,16),
  coat=new T.CylinderGeometry(.42,.52,1,14),q=new T.Quaternion(),m=new T.Matrix4(),v=new T.Vector3(),e=new T.Euler(),tint=new T.Color();
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.83,metalness:0,flatShading:false,emissive:0x241815,emissiveIntensity:.3});
const dark=0x20313d,blue=0x315066,mint=0x1abaad,teal=0x157474,milk=0xfff8d9,white=0xfafff7,
  hair=0x693425,caramel=0x974526,skin=0xffbc82,lips=0x9e4739,coral=0xed5235,amber=0xffc448,sepia=0x472821;
function bone(parent,x=0,y=0,z=0){
  const node=new T.Group();node.position.set(x,y,z);parent.add(node);return node;
}
function form(parent){
  const pos=[],rgb=[],normals=[],faces=[],n=new T.Matrix3();
  function add(shape,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const base=pos.length/3,attr=shape.attributes;
    q.setFromEuler(e.set(rx,ry,rz,'YXZ'));m.compose(v.set(x,y,z),q,new T.Vector3(w,h,d));tint.setHex(c);n.getNormalMatrix(m);
    for(let i=0;i<attr.position.count;i++){
      v.fromBufferAttribute(attr.position,i).applyMatrix4(m);pos.push(v.x,v.y,v.z);
      v.fromBufferAttribute(attr.normal,i).applyNormalMatrix(n);normals.push(v.x,v.y,v.z);
      rgb.push(tint.r,tint.g,tint.b);
    }
    for(const i of shape.index.array)faces.push(i+base);
  }
  function finish(){
    if(!pos.length)return;
    const g=new T.BufferGeometry();
    for(const [name,values] of [['position',pos],['color',rgb],['normal',normals]])g.setAttribute(name,new T.Float32BufferAttribute(values,3));
    g.setIndex(faces);g.computeBoundingSphere();
    const mesh=new T.Mesh(g,mat);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
  }
  return {oval:(...a)=>add(ball,...a),block:(...a)=>add(box,...a),tube:(...a)=>add(band,...a),taper:(...a)=>add(coat,...a),finish};
}
function create(kind){
  const doc=kind==='marta',model=new T.Group(),pelvis=bone(model,0,.718,0),
    torso=bone(pelvis),face=bone(torso,.025,.767,0),eyes=bone(face,.248,.007,0),tuft=bone(face,-.182,.215,.052);
  const clothes=doc?mint:0xffae33,trim=doc?teal:0x8d4224,locks=doc?hair:0x494046;
  const f=form(face),p=form(eyes),b=form(torso),k=form(tuft),bag=bone(torso,-.047,.015,.297),pouch=form(bag);
  // Мягкие щёки, живой взгляд и чёлка. Крупный пучок и повязка видны и сверху.
  f.oval(skin,.014,.006,0,.513,.575,.546);
  f.oval(skin,.041,-.084,0,.466,.378,.509);
  f.oval(locks,-.063,.055,0,.554,.623,.593);
  for(const s of [-1,1]){
    f.oval(skin,-.013,-.042,s*.258,.144,.151,.093);
    f.oval(locks,-.013,.105,s*.242,.238,.28,.114,.08*s,0,-.17);
    f.oval(0xf38966,.214,-.075,s*.142,.041,.045,.086,0,-s*.59);
    p.oval(0x30222b,0,0,s*.105,.049,.079,.049);
    p.oval(white,.025,.018,s*.104,.012,.02,.02);
    f.oval(locks,.225,.082,s*.107,.03,.021,.104,.112*s,-.32*s);
    if(doc)f.oval(amber,.025,-.104,s*.276,.046,.054,.04);
    else{
      f.oval(dark,.228,.003,s*.115,.045,.166,.188,0,-s*.38);
      f.oval(skin,.242,.003,s*.115,.035,.133,.154,0,-s*.38);
    }
  }
  if(!doc){
    eyes.position.x+=.021;f.block(dark,.255,.014,0,.021,.022,.111);
    f.oval(locks,.228,-.122,0,.052,.095,.266);
    f.oval(0xcfd1c9,-.055,.052,.272,.17,.174,.059);
  }
  f.oval(skin,.272,-.031,0,.066,.059,.067);
  // Дуга улыбки огибает щёки. Не прячем середину во второй сфере лица.
  for(let i=-6;i<=6;i++){
    const u=i/6;
    f.oval(lips,.277-.009*u*u,-.122+.019*u*u,u*.065,.012,.014,.021);
  }
  for(let i=0;i<4;i++)f.oval(i%2&&doc?caramel:locks,.173,.162+i*.009,(i-1.6)*.108,.163,.211,.212,.46,0,.035);
  if(doc){
    k.oval(teal,-.041,.039,0,.215,.21,.23);
    k.oval(caramel,-.119,.112,0,.307,.297,.31);
    k.oval(hair,-.183,.126,.055,.197,.238,.237);
    f.tube(milk,-.007,.196,0,.607,.123,.626,0,0,-.142);
    f.tube(mint,-.007,.238,0,.611,.032,.627,0,0,-.142);
    f.block(teal,.291,.153,0,.041,.154,.174,0,0,-.142);
    f.block(white,.318,.152,0,.016,.105,.032);f.block(white,.318,.152,0,.016,.032,.104);
  }else{
    k.tube(0x385588,.162,.042,-.054,.592,.149,.603);
    k.oval(blue,.163,.116,-.053,.578,.213,.599);k.oval(blue,.433,-.021,-.054,.381,.066,.547);
  }
  f.finish();k.finish();p.finish();
  b.taper(clothes,0,.25,0,.45,.531,.512);
  b.oval(clothes,-.01,.459,0,.449,.233,.555);
  b.tube(trim,0,.034,0,.472,.073,.548);
  b.tube(skin,.023,.55,0,.224,.182,.238);b.tube(milk,.012,.515,0,.352,.091,.381);
  b.block(milk,.212,.24,0,.035,.438,.031,0,0,.095);
  if(doc){
    for(const s of [-1,1]){
      b.oval(milk,.175,.44,s*.081,.066,.22,.102,.41*s);
      b.oval(milk,-.188,.264,s*.131,.046,.452,.093,0,0,-.087);
    }
    b.block(teal,.2,.314,.11,.061,.14,.121);
    for(const s of [-1,1]){
      b.block(teal,.226,.139,s*.126,.042,.116,.14,0,-s*.43);
      b.block(0x5de1c4,.245,.189,s*.12,.028,.024,.141,0,-s*.43);
    }
    for(const z of [-.141,-.102])b.tube(z<-.12?milk:coral,.229,.215,z,.02,.103,.02,0,0,-.077);
    b.block(white,.239,.323,.11,.024,.087,.031);b.block(white,.239,.323,.11,.024,.03,.094);
    // Врачебная сумка появляется, когда Фил приносит её из скорой.
    pouch.block(0x87372c,0,.112,0,.069,.441,.06,0,0,-.19);
    pouch.block(coral,.045,-.025,0,.35,.272,.154);
    pouch.oval(0xff7546,.042,.063,.003,.371,.162,.207);
    pouch.block(milk,.045,-.017,.086,.173,.056,.028);
    pouch.block(milk,.045,-.017,.086,.056,.171,.028);
  }else{
    b.tube(0x933929,.014,.505,0,.397,.095,.402);
    pouch.block(0x693e30,.025,-.021,0,.294,.311,.136);
    pouch.block(0xcf8e4f,.022,.077,.063,.313,.105,.094);
  }
  b.finish();pouch.finish();
  const limbs=[];
  for(const s of [-1,1]){
    const upper=bone(torso,-.002,.449,.286*s),fore=bone(upper,0,-.243,0);
    const thigh=bone(pelvis,0,-.016,.134*s),leg=bone(thigh,0,-.303,0),shoe=bone(leg,0,-.287,0);
    const a=form(upper),u=form(fore),d=form(thigh),l=form(leg),o=form(shoe);
    a.oval(clothes,0,-.094,0,.186,.347,.183);a.tube(trim,0,-.209,0,.164,.083,.176);
    a.tube(milk,0,-.181,0,.172,.037,.179);
    u.oval(skin,0,-.104,0,.129,.309,.134);u.oval(skin,.015,-.258,0,.142,.182,.134);
    u.oval(skin,.071,-.228,-.033*s,.075,.097,.079);
    u.tube(s<0?amber:trim,0,-.171,0,.132,.046,.145);
    d.oval(dark,0,-.124,0,.218,.441,.207);
    l.oval(blue,0,-.131,0,.179,.364,.194);l.tube(dark,0,-.235,0,.189,.096,.204);
    o.oval(doc?milk:sepia,.038,-.012,0,.324,.183,.199);
    o.block(dark,.045,-.081,0,.305,.053,.182);o.block(trim,.032,.018,0,.08,.076,.193);
    for(const j of [a,u,d,l,o])j.finish();
    limbs.push({s,upper,fore,thigh,leg,shoe});
  }
  const halo=new T.Mesh(new T.RingGeometry(.457,.508,44),
    new T.MeshBasicMaterial({transparent:true,opacity:.76,color:0x75ffe0,side:T.DoubleSide,depthWrite:false}));
  halo.rotation.x=-Math.PI*.5;halo.position.y=.044;model.add(halo);
  function pose(a,r,home,jump,portraitTime=null){
    const h=r.hero,t=portraitTime??(r.real+(!doc?1.42:0)),cfg=Shift.CFG.escort;
    const v=home||a.state!=='follow'?0:a.cv||0,ph=a.step||0;
    const run=clamp((v-cfg.pace)/(cfg.catchUp-cfg.pace));
    const move=clamp(v/cfg.pace)*(.77+.23*run),weight=clamp(v/1.76)*(1-jump);
    const close=Shift.dist(h,a)<6.6;
    const hello=(home?.52:a.state==='wait'&&close?1:0)*(.5+.5*Math.cos(t*1.52-1.6));
    const blink=Math.abs(Math.sin(t*.87+.34));
    eyes.scale.y=blink<.062?.09:1;
    // Шаг задан пройденным путём. Во время опоры подошва движется назад
    // ровно со скоростью корпуса. На переносе поднимаем её по дуге.
    const length=cfg.stride+(cfg.fastStride-cfg.stride)*run,stance=.5-.128*run;
    let height=.71+.003*Math.sin(t*3)-weight*(.013+.059*Math.cos(ph)**2);
    for(const limb of limbs){
      const phase=(ph/Shift.TAU+(limb.s<0?.5:0))%1,u=clamp((phase-stance)/(1-stance));
      limb.x=weight*2*length*(stance*.5-phase+u*u*(3-2*u));
      limb.y=.108+weight*(.13+.078*run)*Math.sin(Math.PI*u)**2;
      height=Math.min(height,.016+limb.y+Math.sqrt(Math.max(.01,.588**2-limb.x**2)));
    }
    pelvis.position.y=height;
    torso.rotation.z=-.03-.104*move+.035*Math.sin(t*2.7);
    torso.rotation.y=.118*move*Math.sin(ph)-hello*.17;
    face.rotation.z=.074+.04*Math.sin(t*3.23)-.08*move;
    face.rotation.x=.066*Math.cos(t*2.08);
    face.rotation.y=-.09*Math.sin(t*1.9)+hello*.21;
    tuft.rotation.z=.08*Math.sin(t*3.5)+.19*move*Math.cos(ph*2);
    bag.rotation.z=-.11-.24*move*Math.sin(ph+.55);
    bag.visible=!doc||a.state!=='wait';
    halo.visible=!home&&portraitTime===null;halo.material.opacity=.65+.22*Math.cos(t*3.04);
    for(const {s,upper,fore,thigh,leg,shoe,x,y} of limbs){
      const swing=s*Math.cos(ph)*move,wave=s<0?hello:0;
      upper.rotation.x=-s*(.203+wave*1.71+move*.12);
      upper.rotation.z=-swing*.52-.31*move+.09;
      fore.rotation.z=.46+.64*move+(doc&&s>0?.23:0)+wave*.213;
      fore.rotation.x=wave*(.87+.28*Math.sin(t*10));
      const dy=height-.016-y;
      const bend=Math.acos(clamp((x*x+dy*dy-.303**2-.287**2)/(2*.303*.287),-1,1));
      thigh.rotation.z=Math.atan2(x,dy)+Math.atan2(.287*Math.sin(bend),.303+.287*Math.cos(bend))+jump*.99;
      leg.rotation.z=-bend-.87*jump;
      shoe.rotation.z=-leg.rotation.z-thigh.rotation.z+(y-.108)*swing*1.12;
    }
  }
  return {model,role:doc?'medic':'teacher',pose};
}
return {create};
})();
