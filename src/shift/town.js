// Объёмный квартал. План помещений, дверей и укрытий приходит из симуляции.
const Town=(()=>{
'use strict';
const T=THREE,{CFG,map,clamp,dist,TAU}=Shift;
const ink=0x203136,black=0x152228,slate=0x465958,brass=0xe9a64d,
      cream=0xe2d6ac,glass=0x274650,ice=0x84b9b4,ember=0xffb358,brick=0xad5743;
const geo={
  box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(.5,.5,1,10),
  ball:new T.IcosahedronGeometry(.55,0),bush:new T.DodecahedronGeometry(.54,0),
  taper:new T.CylinderGeometry(.32,.54,1,7)
};
const paint=new T.MeshLambertMaterial({color:0xffffff,flatShading:true});
const lit=new T.MeshBasicMaterial({color:0xffffff});
const seed={rng:8782},rand=()=>Shift.rand(seed);
const q=new T.Quaternion(),m=new T.Matrix4(),vec=new T.Vector3(),sc=new T.Vector3(),rot=new T.Euler();
class Batch{
  constructor(){this.shapes=new Map();}
  add(id,x,y,z,w,d,h,c,yaw=0,rx=0,rz=0){
    const type=id==='lit'?'box':id;
    const a=this.shapes.get(id)||[];this.shapes.set(id,a);
    q.setFromEuler(rot.set(rx,yaw,rz,'YXZ'));
    m.compose(vec.set(x,z,-y),q,sc.set(w,h,d));a.push({m:m.clone(),c});return this;
  }
  box(...args){return this.add('box',...args);}
  glow(...args){return this.add('lit',...args);}
  cyl(...args){return this.add('cyl',...args);}
  build(parent){
    const group=new T.Group();parent.add(group);
    for(const [id,a] of this.shapes){
      const on=id==='lit',g=geo[on?'box':id],obj=new T.InstancedMesh(g,on?lit:paint,a.length);
      const color=new T.Color();
      for(let i=0;i<a.length;i++){obj.setMatrixAt(i,a[i].m);obj.setColorAt(i,color.setHex(a[i].c));}
      obj.castShadow=!on;obj.receiveShadow=!on;obj.computeBoundingSphere();group.add(obj);
    }
    return group;
  }
}
function canvas(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
function roadTexture(){
  const {W,H}=CFG,ppm=26;
  return canvas(W*ppm,H*ppm,(g,w,h)=>{
    g.scale(ppm,-ppm);g.translate(0,-H);
    const rect=(x,y,w,d,color)=>{g.fillStyle=color;g.fillRect(x-w*.5,y-d*.5,w,d);};
    const ellipse=(x,y,w,d,c,r=0)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,d,r,0,TAU);g.fill();};
    const aura=(x,y,w,d,from,to)=>{
      g.save();g.translate(x,y);g.scale(w,d);
      const f=g.createRadialGradient(0,0,.01,0,0,1);f.addColorStop(0,from);f.addColorStop(1,to);
      g.fillStyle=f;g.fillRect(-1,-1,2,2);g.restore();
    };
    rect(42,48,84,96,'#657059');
    for(let i=0;i<950;i++){
      const x=rand()*W,y=rand()*H;
      aura(x,y,rand()*4+1,rand()*4+1,rand()<.52?'#1f393990':'#c891484e','#67704d00');
    }
    for(const [x,y,s] of [[42,6,16],[15,26,21],[68,25,20],[15,49,20],[42,49,21],[68,49,19],[15,74,22],[68,74,21],[42,73,18],[42,25,19]]){
      rect(x,y,s,17,'#89877a');
      for(let i=0;i<10;i++)for(let j=0;j<9;j++){
        rect(x+(i-4.5)*(s/10),y+(j-4)*1.88,s/10-.031,1.854,['#8b8b81','#a5a08c','#848680','#9a9485'][Math.floor(rand()*4)]);
      }
    }
    const asphalt='#454e50',rim='#94998a';
    for(const y of [16.4,37.1,61]){
      rect(42,y,84,11.3,rim);rect(42,y,84,9.25,'#363f40');rect(42,y,84,8.52,asphalt);
    }
    for(const x of [29,55]){
      rect(x,48,10.4,96,rim);rect(x,48,8.62,96,'#384144');rect(x,48,7.85,96,asphalt);
    }
    for(const y of [16.4,37.1,61]){
      rect(42,y,84,8.45,asphalt);
      for(const s of [-1,1]){
        for(let x=0;x<84;x+=1.02){
          if(Math.abs(x-29)<4.5||Math.abs(x-55)<4.5)continue;
          rect(x,y+s*4.48,.98,.28,rand()>.42?'#959784':'#737f73');
          rect(x,y+s*5.1,.99,.85,rand()>.58?'#9d9683':'#87877b');
        }
        for(const x of [15,42,68])for(let n=0;n<11;n++){
          const ox=x-5+n;
          rect(ox,y+s*3.86,.68,.105,'#cfb575');
        }
      }
      for(let x=2;x<84;x+=4.5){
        if(Math.abs(x-29)>4.8&&Math.abs(x-55)>4.8)rect(x,y,2.1,.118,'#baa368');
      }
      for(const x of [22.7,48.6,61.5]){
        for(let j=0;j<10;j++)rect(x,y+(j-4.5)*.8,2.14,.36,j%3===0?'#aaa993':'#c8bea2');
      }
      for(const dy of [-2.7,-1.45,1.45,2.7])rect(42,y+dy,84,.34,'#1c2a2a3d');
    }
    for(const x of [29,55])for(let y=4;y<94;y+=4.52){
      if([16.4,37,61].every(k=>Math.abs(k-y)>5))rect(x,y,.115,2.14,'#bea467');
    }
    for(let i=0;i<180;i++){
      const x=rand()*W,y=rand()*H;
      if(i%4===0){
        g.strokeStyle='#202e3299';g.lineWidth=.039;g.beginPath();g.moveTo(x,y);
        for(let j=1;j<11;j++)g.lineTo(x+j*.17+rand()*.21,y+j*.12+rand()*.48);
        g.stroke();
      }
      ellipse(x,y,rand()*.96+.14,rand()*.44+.17,'#142d364f',rand()-.5);
    }
    for(const x of [41.03,42.97]){
      rect(x,81,.16,30,'#41362b');rect(x-.04,81,.052,30,'#b3b7a7');
    }
    for(let y=81;y<96;y+=.67)rect(42,y,3.2,.27,'#392f29');
    for(const a of map.rooms){
      for(const s of [-1,1]){
        rect(a.cx+s*(a.w*.5),a.cy,.95,a.h+.54,'#26272756');
      }
      rect(a.cx,a.y-.39,a.w,.93,'#18262c72');rect(a.cx,a.y-.18,a.w,.44,'#1d292990');
      // Порог с потёртой дорожкой.
      rect(a.cx,a.y-.75,2.72,1.54,'#736d60');rect(a.cx,a.y-.72,2.41,1.43,'#65544b');
      const wood=a.id==='cafe'||a.id==='flat'||a.id==='school';
      rect(a.cx,a.cy,a.w,a.h,'#302f2a');
      for(let j=0;j<(wood?22:14);j++)for(let i=0;i<(wood?6:14);i++){
        const s=a.w/(wood?6:14),t=a.h/(wood?22:14);
        const pal=wood?['#ae7851','#996c49','#99613d']:a.id==='shop'||a.id==='clinic'?['#818e88','#bbb9a5']:['#8c8678','#898577','#878478'];
        rect(a.x+(i+.5)*s,a.y+(j+.5)*t,s-.022,t-.022,pal[pal.length===2?(j+i)%2:Math.floor(rand()*3)]);
      }
      rect(a.cx,a.cy,a.w-.32,a.h-.32,'#2c221b18');
      rect(a.cx,a.y+1.5,2.9,1.6,'#735849');
      for(const s of [-.6,.6])rect(a.cx,a.y+1.5+s,2.7,.063,'#c79655');
    }
    for(let i=0;i<1100;i++)aura(rand()*W,rand()*H,rand()*3+.6,rand()*1.8+.46,i%2?'#23353733':'#d8b27b29','#77867400');
    for(const b of map.props){
      aura(b.x0+.09,b.y0-.23,b.w*.84+.72,b.h*.77+.5,'#0e1419dd','#19232800');
      rect(b.x0,b.y0,b.w+.13,b.h+.16,'#111a205b');
    }
    for(const [x,y,d] of map.shadows)aura(x,y,d*1.35,d*1.15,'#152c2c','#13352b00');
    for(const [x,y,d] of map.shards){
      aura(x,y,d,d,'#14343293','#1a232400');
      for(let j=0;j<63;j++){
        const r=rand()*d,a=rand()*TAU;
        ellipse(x+Math.cos(a)*r,y+Math.sin(a)*r,.015+.1*rand(),.033,j%2?'#b7dfdd':'#729597',a*7);
      }
    }
    for(let i=0;i<8100;i++){
      const x=rand()*W,y=rand()*H;
      if(i%14===0&&!Shift.room({x,y})){
        g.save();g.translate(x,y);g.rotate(rand()*TAU);
        rect(0,0,.22,.29,'#c6b99b');rect(0,.01,.15,.025,'#807765');rect(.03,.07,.095,.03,'#918069');g.restore();
      }else ellipse(x,y,.085*rand()+.04,.037+rand()*.04,['#a96334ae','#e6a54494','#75472598','#b4a0487c'][i%4],rand()*TAU);
    }
    g.resetTransform();const img=g.getImageData(0,0,w,h),pixels=img.data;
    let noise=9433;
    for(let i=0;i<pixels.length;i+=4){
      noise=(Math.imul(noise,1664525)+1013904223)|0;
      const v=(noise>>26)*.35;
      pixels[i]+=v;pixels[i+1]+=v;pixels[i+2]+=v;
    }
    g.putImageData(img,0,0);
  });
}
function plate(group,title,w,h,color,x,y,z,a=0,ty=-.17){
  const m=canvas(768,144,(g,W,H)=>{
    g.fillStyle=color;g.fillRect(0,0,W,H);g.strokeStyle='#e2d5a89e';g.lineWidth=3;g.strokeRect(8,8,W-16,H-16);
    for(const c of [20,W-20])for(const v of [22,H-22]){g.fillStyle='#19282a';g.beginPath();g.arc(c,v,4,0,TAU);g.fill();}
    g.fillStyle='#fff0c8';g.font='1000 91px Nunito, sans-serif';g.textAlign='center';g.textBaseline='middle';
    g.fillText(title.toUpperCase(),W*.5,81,690);
  });
  const sign=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:m}));
  sign.position.set(x,z,-y);sign.rotation.set(ty,a,0,'YXZ');group.add(sign);return sign;
}
// Мелочи стоят на уже существующей мебели. Весь проход у двери и окна остаётся свободным.
function shelves(b,x,y,w,z,cols,rows,colors,style='cans'){
  const dx=(w-.12)/cols;
  b.box(x,y+.21,z+rows*.27,w,.16,rows*.54+.1,ink);
  for(const s of [-1,1])b.box(x+s*w*.5,y,z+rows*.27,.083,.69,rows*.54+.14,slate);
  for(let j=0;j<=rows;j++){
    const zz=z+j*.54;
    b.box(x,y,zz,w+.14,.7,.073,j===rows?cream:slate);
    if(j===rows)continue;
    for(let i=0;i<cols;i++){
      const n=i*3+j*5,X=x+(i-(cols-1)/2)*dx;
      const c=colors[n%colors.length];
      if(style==='mail'){
        b.box(X-dx*.5,y,zz+.27,.061,.67,.52,0x8e6e52);
        if(n%7===1)continue;
        b.box(X,y-.04,zz+.24,dx-.086,.47,.38,c).box(X,y-.28,zz+.26,.25,.056,.104,cream);
      }else if(n%7!==3){
        if(style==='vials'){
          b.cyl(X,y-.09,zz+.17,.21,.21,.28,c).cyl(X,y-.09,zz+.33,.155,.155,.061,0x418c89);
        }else if(n%2)b.box(X,y-.028,zz+.242,dx*.79,.42,.394,c).box(X,y-.24,zz+.29,dx*.62,.04,.067,cream);
        else b.cyl(X,y-.122,zz+.22,.31,.31,.372,c).cyl(X,y-.122,zz+.417,.29,.29,.035,0xded3a8);
      }
    }
  }
}
function roomArt(a,room,backs){
  const b=new Batch(),w=new Batch(),{cx,cy,x,y,h,id,side}=a,Y=y+h-1.05,X=cx+side*2.5;
  let circuit=null;
  const paper=(x,y,n=1,z=.035)=>{
    for(let i=0;i<n;i++){
      const u=x+.35*Math.cos(i*13.4),v=y+.35*Math.sin(i*12.98);
      b.box(u,v,z+i*.003,.37,.52,.011,i%3===0?0xb5b09b:cream,i*2.34);
    }
  };
  if(id==='shop'){
    shelves(w,X,Y,3.35,1.12,8,3,[brick,brass,0x699661,0xc0864a,cream,0x50898a]);
    // Стеллаж с овощами и небольшая касса.
    for(let j=0;j<3;j++){
      const fx=cx+3+(j-1)*.66;
      b.box(fx,cy+.25,1.21,.63,.94,.17,0x654730);
      for(let i=0;i<8;i++)b.add('ball',fx+(i%2-.5)*.255,cy-.106+Math.floor(i/2)*.226,1.328+Math.sin(i)*.047,
        .235,.24,.24,[0xb8402b,0xe89c2f,0x98b755][j],i*.616);
    }
    const tx=cx-2.27,ty=y+2.6;
    b.box(tx,ty,1.31,.91,.72,.28,ink).box(tx,ty+.19,1.63,.88,.25,.48,slate,-.09,-.22)
      .glow(tx,ty+.02,1.68,.74,.032,.24,0x70c39b,-.09,-.22);
    for(let i=0;i<4;i++)b.box(tx-.26+i*.17,ty-.21,1.46,.104,.12,.021,cream);
    paper(43,28.28,3);
  }else if(id==='clinic'){
    shelves(w,X,Y,3.44,1.21,10,3,[cream,0xe5e2c4,0x57b8b2,0xbc7545],'vials');
    const u=cx-4.3;
    w.box(u,Y,1.88,2.52,.23,1.79,0x236859).glow(u,Y-.13,1.95,.51,.08,1.43,0xa7ffe2)
      .glow(u,Y-.15,1.95,1.45,.09,.51,0xa7ffe2);
    b.cyl(cx-3.85,cy+.59,1.15,.048,.048,2.27,slate).box(cx-3.65,cy+.59,2.2,.51,.084,.085,slate)
      .box(cx-3.5,cy+.59,1.92,.261,.2,.506,0xbde2da);
    for(const i of [-1,1])b.box(cx+2.83,cy-1.88,.038,i===1?.44:1.55,i===1?1.55:.44,.02,0xad4f44);
    paper(cx+2.79,y+2.6,3,1.175);
  }else if(id==='school'){
    const u=cx-2.62;
    w.box(u,Y+.42,1.576,5.86,.195,2.35,0x895b3e).box(u,Y+.29,1.596,5.58,.089,2.1,0x214942);
    for(let i=0;i<5;i++){
      w.box(u-1.31+i*.25,Y+.23,1.61,.071,.036,.89,0xe5e3b8,0,0,i===4?-1.19:0);
    }
    w.box(u+1.04,Y+.26,1.41,.94,.058,.8,0x91ad90)
      .box(u+.77,Y+.21,2.03,.86,.05,.083,cream,0,0,.68).box(u+1.34,Y+.21,2.03,.86,.05,.083,cream,0,0,-.68);
    b.cyl(X,Y,1.252,.53,.53,.19,ink).cyl(X,Y,1.54,.06,.06,.55,brass)
      .add('bush',X,Y,1.936,1.04,1.04,1.04,0x487b88,.35);
    for(let i=0;i<5;i++)b.box(cx+2.31,y+2.62,1.22+i*.099,.79,.64,.084,[brick,slate,0x4a747c,brass,cream][i],i*.223);
    paper(cx+.12,cy-1,4);
  }else if(id==='flat'){
    for(let i=0;i<4;i++)b.box(cx+.036,cy+1.2,.015+.007*i,4.82-.36*i,4.1-.36*i,.012,[0x72332d,0xbc8051,0x663530,0x994842][i]);
    for(let i=0;i<6;i++)b.box(cx-1.3+(i%3)*1.3,cy+.4+Math.floor(i/3)*1.4,.046,.53,.53,.016,0xe3aa6a,Math.PI*.25);
    for(const t of [-1,1])w.box(cx+t*4.77,Y+.38,1.7,1.23,.47,2.31,0xb25835).box(cx+t*4.77,Y+.1,1.31,1.26,.092,.225,brass);
    b.cyl(X+.83,Y,1.27,.61,.61,.17,ink).cyl(X+.83,Y,1.66,.08,.08,.81,brass)
      .add('taper',X+.83,Y,2,.75,.75,.62,0xe99945);
    paper(X-.25,Y,4,1.16);paper(cx-.28,cy-.59,3,.061);
  }else if(id==='post'){
    shelves(w,X,Y,3.45,1.19,5,3,[0x987052,0xb79761,0xbc8751,0x7d694d,0xc9a468,0x9a7951],'mail');
    shelves(w,cx+3.45,Y+.36,4.53,.24,7,5,[0x866042,0x997456,0xb58958,0xb88153,0x716246],'mail');
    for(let i=0;i<3;i++){
      b.box(cx+2.64,cy+.24,1.36+.334*i,1.23,.83,.323,0xb6854d)
       .box(cx+2.64,cy+.24,1.36+.334*i,.19,.852,.33,0xddc08b);
    }
    paper(cx-.36,cy,6);paper(cx-2.84,y+2.6,3,1.169);
  }else if(id==='laundry'){
    for(let i=0;i<4;i++){
      const u=cx-4.2+i*1.54;
      w.box(u,Y+.23,.934,1.49,1.07,1.84,0xaabebd)
       .cyl(u,Y-.431,.82,1.17,1.17,.23,slate,0,Math.PI/2)
       .cyl(u,Y-.57,.82,.84,.84,.24,glass,0,Math.PI/2)
       .glow(u-.25,Y-.33,1.61,.72,.066,.15,0x4d7181);
    }
    for(let i=0;i<4;i++)b.box(X,Y,1.23+i*.18,1.36,.74,.164,[0x2a7573,cream,0x697b7d,0x9c5e51][i],i*.076);
  }else if(id==='garage'){
    for(const n of [0,1])for(let i=0;i<3+n;i++){
      const u=cx+2.42+1.08*n;
      b.cyl(u,cy+.25,1.326+i*.3,.94,.94,.29,black).cyl(u,cy+.25,1.48+i*.3,.49,.49,.03,slate);
    }
    for(let i=0;i<8;i++)b.box(cx-1.3+(i%2)*2.7,cy+Math.floor(i/2)*1.21,.035,.23,1,.028,0xdfa33c);
    w.box(X,Y+.27,2,3.23,.22,1.75,0x25383d);
    for(let i=0;i<6;i++){
      const u=X-1.29+i*.507;
      w.box(u,Y+.09,2.2,.143,.098,.74,slate).box(u,Y+.09,1.82,.183,.126,.39,i%2?brick:brass);
    }
  }else if(id==='cafe'){
    for(let i=0;i<3;i++){
      b.cyl(cx+1.94+i*.73,y+2.6,.788,.645,.645,.081,cream).cyl(cx+1.94+i*.73,y+2.6,.922,.36,.36,.273,0xb45e3b)
        .cyl(cx+1.94+i*.73,y+2.6,1.065,.276,.276,.02,0x493127);
    }
    shelves(w,X,Y,3.26,1.18,7,3,[0xd2c492,0x46745a,0x789354,0x984f35]);
    for(let i=0;i<4;i++)b.box(cx-3.09+(i-1.5)*.44,cy+.25,1.31,.36,.78,.28,i%2?0xcca166:0xe9b251,.062);
    paper(cx-1.4,y+2.5,3);
  }else if(id==='power'){
    const u=Shift.fixtures.power.x,v=Y-.46;
    w.box(u,v+.22,1.73,2.64,.42,2.95,ink).box(u,v-.03,1.84,2.32,.18,2.56,0x818e86)
      .box(u,v-.2,1.74,1.23,.16,1.72,black);
    for(let i=0;i<4;i++)w.box(u+2.03+i*.43,Y+.25,1.6,.269,.35,3.07,i===1?brick:slate);
    for(let i=0;i<7;i++)b.box(u+(i-3)*.505,v-1.1,.035,.265,.75,.027,i%2?ink:brass,-.59);
    const arm=new T.Group();arm.position.set(u,1.82,-v+.26);backs.add(arm);
    const lever=new Batch();
    for(const t of [-1,1])lever.box(t*.34,-.24,.39,.135,.16,.89,0xc5cbbc,0,-.49);
    lever.box(0,-.46,.79,1.19,.33,.31,0xf0913a).build(arm);
    const bulb=new T.Mesh(geo.box,new T.MeshBasicMaterial({color:0xfb5e31}));
    bulb.position.set(u,2.83,-v+.243);bulb.scale.set(1.49,.18,.19);backs.add(bulb);
    circuit={arm,bulb};
  }
  b.build(room);w.build(backs);
  return circuit;
}
function facade(a,group){
  const {cx,cy,x,y,h,w,tint,id,side}=a;
  const loft=new T.Group(),interior=new T.Group(),backs=new T.Group();group.add(loft,interior,backs);
  const b=new Batch(),low=new Batch(),back=new Batch();
  const wall=(x,y,w,h,top)=>{
    low.box(x,y,.21,w+.036,h+.036,.42,ink).box(x,y,.438,w+.046,h+.046,.06,slate);
    top.box(x,y,1.65,w,h,2.55,tint).box(x,y,.72,w+.04,h+.04,.3,slate)
      .box(x,y,2.93,w+.08,h+.08,.22,cream);
  };
  for(const s of map.barriers.filter(k=>k.owner===id&&k.kind==='wall'))wall(s.x0,s.y0,s.w,s.h,s.y0>cy+h*.41?back:b);
  const glassColor=0x273c45;
  for(const t of [-1,1]){
    const xx=cx+t*w*.272,ww=w*.252;
    b.box(xx,y-.19,1.77,ww+.24,.17,1.88,ink).box(xx,y-.29,1.77,ww,.058,1.55,glassColor);
    for(let u=-1;u<=1;u++){
      b.box(xx+u*ww*.31,y-.35,1.77,.079,.095,1.62,cream);
      if(u!==0)b.box(xx+u*ww*.31,y-.38,1.81,.046,.048,1.6,slate);
    }
    b.box(xx,y-.31,2.17,ww,.085,.07,cream).box(xx,y-.4,.93,ww+.3,.45,.17,ink);
    for(let i=0;i<3;i++)b.glow(xx+t*(i-1)*.84,y-.33,2.43,.57,.03,.046,a.id==='clinic'?0x83dfbd:0xe9c493);
    b.box(cx+t*1.32,y-.14,1.52,.23,.47,3.03,cream);
    b.box(x+(t+1)*w/2,y-.09,1.52,.34,.47,3.07,slate);
    for(let j=0;j<3;j++)b.box(xx+t*(ww*.3-j*.36),y-.37,1.87,.13,.025,.78,0x405e66,0,0,-.45);
    if(id==='garage'||id==='flat'||id==='school')
      for(let i=0;i<2;i++)b.box(xx,y-.415,1.35+i*.54,ww+.23,.09,.21,i?0x9f7959:0x705238,0,0,(i?.09:-.13)*t);
  }
  b.box(a.win.x,cy,.65,.3,2.55,1.3,slate).box(a.win.x,cy,1.26,.53,2.75,.14,cream);
  for(const d of [-1,1])b.box(a.win.x,cy+d*1.22,2.01,.36,.15,1.63,cream);
  b.box(a.win.x,cy,2.87,.35,2.65,.32,tint);
  low.box(a.win.x,cy,.345,.45,2.55,.47,slate).box(a.win.x,cy,.6,.51,2.73,.085,ice);
  const canopy=id==='shop'||id==='cafe'||id==='clinic';
  if(canopy){
    for(let i=0;i<20;i++)b.box(cx+(i-9.5)*(w-.7)/20,y-.61,2.84,(w-.7)/20,1.26,.12,i%2?tint:cream,0,-.24);
    b.box(cx,y-1.21,2.665,w-.7,.089,.16,tint);
  }
  b.box(cx,y-.34,3.36,6.35,.32,1,black).glow(cx,y-.51,3.41,6.13,.052,.83,tint);
  plate(loft,a.name,6.1,.89,'#'+tint.toString(16).padStart(6,'0'),cx,y-.65,3.42,0,-.42);
  b.box(cx,cy,3.25,w+.3,h+.25,.32,0x34494a).box(cx,cy,3.46,w+.17,h+.21,.13,slate);
  for(let i=0;i<9;i++)b.box(x+.54+w*i/9,cy,3.56,.075,h+.28,.08,0x536768);
  for(const s of [-1,1])b.box(cx,cy+s*h*.49,3.58,w+.5,.25,.33,ink).box(cx+s*w*.49,cy,3.58,.22,h+.26,.33,ink);
  for(let i=0;i<2;i++){
    const dx=cx+(2.6-i*1.91)*side,dy=cy+.5+i*.86;
    b.box(dx,dy,3.86,1.64,1.55,.8,0x778783).cyl(dx,dy,4.27,1.05,1.05,.05,ink);
    for(let n=0;n<4;n++)b.box(dx,dy,4.315,1,.065,.044,0x839184,n*.785);
  }
  b.cyl(cx-3.52,cy+3,4.43,.28,.28,2.55,0x4c5c58).cyl(cx-3.52,cy+3,5.75,.48,.48,.15,ink);
  const banner=new Batch();
  for(let d=-1;d<=1;d++){
    back.box(cx+3.26*d,y+h-.23,1.46,2.63,.18,2.13,0x314344)
      .box(cx+3.26*d,y+h-.355,1.52,2.41,.095,1.85,d%2?0x966b51:0x7b6658);
    for(let i=0;i<4;i++)back.box(cx+3.26*d,y+h-.42,.62+i*.42,2.56,.22,.11,ink);
  }
  const heading=new T.Group();backs.add(heading);
  banner.box(cx,y+h-.16,3.54,5.78,.28,.99,ink);
  plate(heading,a.name,5.52,.85,'#263b3b',cx,y+h-.53,3.55,0,-.55);
  const door=new T.Group();door.position.set(cx-1.25,0,-y);group.add(door);
  const doorBoard=new Batch().box(1.25,0,1.31,2.47,.178,2.62,0x263839)
    .box(1.26,0,1.29,2.21,.2,2.32,0x6a4633).box(1.29,-.12,1.85,1.73,.038,.82,glass)
    .box(2.14,-.146,1,.35,.08,.105,brass).box(1.25,-.126,.62,1.81,.032,.7,0x885738);
  doorBoard.build(door);
  const brace=new Batch();
  for(let i=0;i<2;i++)brace.box(cx,y-.19,.9+i*.62,2.75,.075,.216,i?0xb5874d:0x74422a,0,0,i?.18:-.14);
  const boards=brace.build(group);boards.visible=false;
  b.build(loft);low.build(group);back.build(backs);banner.build(heading);
  const circuit=roomArt(a,interior,backs);
  return {a,loft,interior,backs,door,boards,circuit,heading};
}

function vehicle(group,o,i){
  const g=new T.Group();group.add(g);g.position.set(o.x0,0,-o.y0);g.rotation.y=o.rot+((i%3===1)?Math.PI:0);
  const a=o.kind==='ambulance',c=a?0xe1dfc1:[0xb45135,0x35616a,0x9d9046,0x637886,0x4c755d,0xc0ad83,0x9c5349,0x538694][i%8];
  const b=new Batch(),L=o.rot===1.57?4.7:o.w;
  b.box(0,0,.49,L-.21,1.9,.45,black).box(0,0,.83,L,1.94,.76,c)
    .box(.18,0,1.03,L-.52,1.98,.12,c).box(0,0,1.15,L-.13,1.82,.1,c)
    .box(L/2,0,.81,.065,1.7,.3,ink).box(-.17,0,1.34,2.52,1.72,.88,ink)
    .box(-.12,0,1.84,2.47,1.7,.14,c)
    .box(1.22,0,1.46,.22,1.66,.86,0x273d46,0,0,.54)
    .box(-1.59,0,1.46,.23,1.69,.86,0x26373e,0,0,-.48)
    .box(1.36,-.31,1.41,.039,.92,.19,0x508086,0,0,.54)
    .box(.21,0,1.921,1.61,1.49,.045,c)
    .box(L/2+.03,0,.48,.18,2.16,.19,slate).box(-L/2-.03,0,.48,.178,2.16,.21,slate);
  if(a){
    b.box(-.93,0,1.68,3.54,2.14,1.72,c).box(-.93,0,2.58,3.54,2.18,.19,c)
      .box(-.93,0,2.682,1.25,.25,.02,brick).box(-.93,0,2.686,.25,1.28,.02,brick)
      .box(1.07,0,2.09,.49,1.64,.25,ink).glow(1.1,0,2.19,.38,1.54,.18,0x65b3ce);
  }
  for(const s of [-1,1]){
    b.box(0,s*.982,.69,L-.36,.063,.1,slate).box(.18,s*.91,1.39,.14,.12,.87,c)
      .box(-.73,s*.878,1.45,1.36,.063,.49,0x3b5961).box(.69,s*.878,1.45,.85,.063,.49,0x35525b)
      .box(.32,s*.99,.99,.25,.054,.084,ink).box(-.89,s*.99,.99,.25,.05,.083,ink)
      .box(1.12,s*1.04,1.31,.2,.3,.135,c).box(L/2+.073,s*.691,.9,.09,.38,.23,cream)
      .box(-L/2-.064,s*.684,.863,.07,.45,.32,0xad342c);
    if(a)b.box(-.9,s*1.08,1.22,3.42,.021,.25,brick).box(-1.1,s*1.09,1.9,.9,.033,.24,brick).box(-1.1,s*1.11,1.9,.25,.034,.91,brick);
    for(const k of [-1,1]){
      const x=(L/2-.78)*k;
      b.cyl(x,s*.94,.475,.91,.91,.3,black,0,Math.PI/2)
        .cyl(x,s*1.09,.475,.5,.5,.051,slate,0,Math.PI/2);
    }
  }
  if(!a&&i%3===0)for(let k=0;k<4;k++)b.box(1.57+rand()*.45,rand()*1.34-.72,1.21,.2+rand()*.37,.12+rand()*.2,.04,0x733e29,k);
  b.build(g);
  return g;
}
function furniture(b,o){
  const {x0:x,y0:y,w,h:d,kind:k}=o;
  if(k==='fence'){
    b.box(x,y,.66,w,d,1.32,0x645648);
    const n=Math.floor(Math.max(w,d)/.48);
    for(let i=0;i<n;i++){
      const s=(i+.5)/n-.5;
      b.box(x+(w>d?w*s:0),y+(d>w?d*s:0),.81,w>d?w/n-.04:.38,d>w?d/n-.04:.38,1.54+.19*rand(),rand()<.5?0x8d7555:0x967858);
    }
    for(const t of [-1,1])b.box(x+t*(w>d?w/2:0),y+t*(d>w?d/2:0),.85,.49,.5,1.74,ink);
  }else if(k==='baseWall'){
    b.box(x,y,1.05,w,d,2.2,0x304948).box(x,y,2.22,w+.03,d+.03,.17,0xb88955);
  }else if(k==='bin'){
    b.box(x,y,.66,w,d,1.36,0x38504b).box(x,y,1.42,w+.07,d+.09,.15,0x24413e).box(x,y,1.02,w+.048,d+.05,.088,slate);
    b.box(x,y-d/2-.04,.64,w*.54,.043,.48,0xb2a679);
    for(let i=0;i<4;i++)b.add('ball',x+rand()*w*.6-w*.3,y+rand()*.5-.25,1.55,.47,.47,.48,0x273033,i);
  }else if(k==='bed'){
    b.box(x,y,.24,w,d,.38,0x694835).box(x,y,.56,w,d,.27,cream)
      .box(x-w*.35,y,.745,w*.28,d*.82,.2,0xaaa183).box(x+.33,y,.742,w*.62,d*.99,.16,0x447f74);
  }else if(k==='table'||k==='benchPark'){
    for(let i=0;i<3;i++)b.box(x,y+d*(i-1)/3,.63,w,d/3-.03,.15,0x955734);
    for(const s of [-1,1])b.box(x+s*w*.35,y,.34,.15,d*.79,.58,slate);
    if(k==='benchPark')b.box(x,y+d*.5,1.05,w,.13,.49,0x8d5739);
  }else{
    const ht=k==='bookcase'?2.29:1.04;
    b.box(x,y,ht*.5,w,d,ht,k==='bench'?0x87948c:0x80563c).box(x,y,ht+.074,w+.08,d+.08,.14,cream);
    if(k==='bookcase'){
      const side=Shift.roomBy[o.owner].side;
      for(let i=0;i<3;i++){
        b.box(x,y,.17+i*.69,w+.13,d+.066,.102,0x77583e);
        for(let j=0;j<7;j++){
          b.box(x+side*.48,y+.227*(j-3),.504+i*.69,.279,.188,.54-(i+j)%3*.07,
            [0x537878,0x804632,cream,brass,0x69402f][(i+j)%5]);
        }
      }
    }else if(!['bench','tools','shelf'].includes(k)){
      for(let j=0;j<3;j++)b.box(x+(j-1)*w*.31,y-d*.5-.045,.69,w*.25,.118,.3,0xbe8754)
        .box(x+(j-1)*w*.31,y-d*.5-.124,.72,w*.12,.063,.071,ink);
    }
  }
}
function grow(b,x,y,size,tree){
  const colors=tree?[0x304d44,0x466653,0x66764a,0x8a8642,0xbb7839]:[0x1d483b,0x326444,0x576d37,0x54784b,0x698351];
  if(tree)b.add('taper',x,y,size*.33,size*.116,size*.13,size*.72,0x594634,.5,.076);
  const l=tree?5:12;
  for(let i=0;i<l;i++){
    const a=rand()*TAU,u=tree?.25:.68,v=rand()*u*size,t=tree?.49:.37;
    const c=colors[Math.floor(rand()*colors.length)],s=size*(t+rand()*.29);
    b.add('bush',x+Math.cos(a)*v,y+Math.sin(a)*v,size*(tree?.68+.34*rand():.22+rand()*.24),s,s*.96,s*(tree?1.06:.86),c,a,rand()*.37);
  }
}
function station(root){
  const b=new Batch(),railcar=new T.Group();
  root.add(railcar);
  const tram=Assets.spawn('tram');
  if(tram){tram.rotation.y=Math.PI/2;railcar.add(tram);}
  else new Batch().box(0,0,1.6,3.1,7,3.1,brick).box(0,-3.56,2,2.8,.14,1.1,glass).build(railcar);
  for(let n=0;n<27;n++)b.box(42,83+n*.91,.06,3.1,.24,.084,0x443d36);
  for(const s of [-1,1]){
    b.box(42+s*.94,95,.12,.105,25,.08,0x88887f);
    b.box(42+s*1.61,91,.156,.25,7,.21,slate);
    for(let i=0;i<14;i++)b.box(42+s*1.68,87.85+i*.5,.271,.16,.29,.02,0xffc054);
    b.box(42+s*3.1,96.2,2.5,1.6,1.94,5,0x39464a).box(42+s*3.04,95.16,1.7,.58,.21,3.4,0x4c5f60);
    b.glow(42+s*2.7,95.1,3.37,.17,.1,.76,0xffc960);
    for(let k=0;k<4;k++)b.box(42+s*2.61,95.12,.4+.4*k,.41,.19,.176,k%2?ink:brass);
  }
  b.box(42,96.4,4.4,8.48,2.52,1.43,0x284043).box(42,96.3,1.71,5.15,.42,3.72,0x08131a);
  b.box(42,94.97,4.42,6.11,.34,1.07,0x2b4947);
  plate(root,'Северная',5.81,.82,'#315850',42,94.42,4.46,0,-.55);
  b.box(44.33,86.84,1.38,.096,.106,2.76,ink).box(44.33,86.83,2.72,.44,.49,.82,ink);
  b.box(44.33,86.73,1.18,.52,.45,.72,0xd18c33).glow(44.33,86.485,1.21,.33,.041,.19,0xffe6a3);
  b.build(root);
  const signal=new T.Mesh(geo.ball,new T.MeshBasicMaterial({color:0xbe5133}));
  signal.scale.set(.32,.33,.23);signal.position.set(44.33,2.8,-86.55);root.add(signal);
  const size=tram?new T.Box3().setFromObject(railcar).getSize(new T.Vector3()):new T.Vector3(3.1,3,7);
  const beams=new Batch();
  beams.box(0,-3.39,.362,2.14,1.18,.19,ink).box(0,-3.39,.475,2.15,1.11,.064,0x927157);
  for(let i=0;i<8;i++)beams.box((i-3.5)*.255,-3.39,.511,.034,1.08,.031,0x624633);
  for(const k of [-1,1]){
    beams.glow(k*.81,-size.z/2-.022,.88,.34,.105,.23,0xffdc87)
      .cyl(k*.99,-3.91,.944,.101,.101,1.068,brass).box(k*.99,-3.45,1.44,.103,.974,.115,brass)
      .box(k*.99,-3.45,.95,.091,1.06,.105,ink).glow(k*.863,-3.99,.34,.237,.04,.119,0xd54732);
  }
  beams.build(railcar);
  const cones=canvas(128,192,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#fffae7ec');grad.addColorStop(.33,'#f8cb7760');grad.addColorStop(1,'#ffee9500');
    c.beginPath();c.moveTo(w*.44,0);c.lineTo(w*.56,0);c.lineTo(w,h);c.lineTo(0,h);c.fillStyle=grad;c.fill();
  });
  for(const k of [-1,1]){
    const light=new T.Mesh(new T.PlaneGeometry(3.3,5.4),new T.MeshBasicMaterial({transparent:true,opacity:.66,map:cones,depthWrite:false,blending:T.AdditiveBlending}));
    light.rotation.x=-Math.PI*.5;light.position.set(k*.81,.187,size.z/2+2.42);railcar.add(light);
  }
  return {railcar,signal};
}
function art(scene){
  seed.rng=8782;
  const root=new T.Group();scene.add(root);
  const ground=new T.Mesh(new T.PlaneGeometry(CFG.W,CFG.H),new T.MeshStandardMaterial({map:roadTexture(),roughness:.88}));
  ground.position.set(42,0,-48);ground.rotation.x=-Math.PI*.5;ground.receiveShadow=true;root.add(ground);
  const edge=new T.Mesh(new T.PlaneGeometry(460,460),new T.MeshBasicMaterial({color:0x18272a}));edge.rotation.x=-Math.PI/2;edge.position.y=-.12;root.add(edge);
  const houses=map.rooms.map(a=>facade(a,root)),props=[],cars=[],shrubs=[],lights=[],rail=station(root);
  const base=new Batch(),chunks=new Map();
  const chunk=(x,y)=>{
    const id=Math.floor(x/18)+10*Math.floor(y/18);
    if(!chunks.has(id))chunks.set(id,new Batch());return chunks.get(id);
  };
  for(const o of map.props){
    if(o.kind==='car'||o.kind==='ambulance'){const g=vehicle(root,o,cars.length);cars.push(g);props.push([g,o]);}
    else if(o.kind==='tram')continue;
    else if(o.owner){
      const b=new Batch();furniture(b,o);
      const group=b.build(houses.find(k=>k.a.id===o.owner).interior);props.push([group,o]);
    }
    else if(o.kind==='baseWall')furniture(base,o);
    else {const b=new Batch();furniture(b,o);props.push([b.build(root),o]);}
  }
  const lamp=(x,y,h)=>{
    const b=chunk(x,y);
    b.cyl(x,y,h*.49,.118,.118,h,ink).cyl(x,y,.41,.26,.26,.84,0x384040)
      .box(x,y-.27,h,.21,.83,.14,ink).box(x,y-.47,h-.09,.4,.64,.19,slate);
    b.glow(x,y-.5,h-.21,.34,.52,.094,0xffd185);
    lights.push({x,y:y-.53,h:h-.22});
  };
  for(const x of [39.34,44.66]){
    base.box(x,6.19,1.7,.54,.66,3.4,ink).box(x,6.19,3.53,.61,.74,.3,0x905330).glow(x,6.5,2.23,.29,.12,.41,0xffc15c);
  }
  const arch=new T.Group();root.add(arch);
  new Batch().box(42,6.18,3.15,5.62,.45,.89,ink).build(arch);
  plate(arch,'Убежище',5.04,.78,'#28584c',42,6.51,3.15,Math.PI,.05);
  plate(arch,'Убежище',5.04,.78,'#28584c',42,5.85,3.15);
  for(const [x,y,z] of [[34,11.55,3.84],[50.58,20.44,4],[32.5,33.4,4],[22.4,31,3.5],[46,41.7,4.2],[11.3,41,3.7],[70,32.4,4.2],[60,54,3.8],[36,65.6,4.1],[12,64.9,4],[65.1,65,3.9],[22.6,85.8,4.1],[46.06,87.6,4.16],[38,6.5,3.57]])lamp(x,y,z);
  for(const h of map.rooms)lights.push({x:h.cx,y:h.y-.86,h:2.55,shop:h.id});
  for(const [x,y,d] of map.shadows){
    const b=new Batch();grow(b,x,y,d,false);
    const g=b.build(root);shrubs.push([g,{x,y,d}]);
    for(let j=0;j<20;j++){
      const a=j*TAU/20,r=d*(.8+rand()*.34);
      chunk(x,y).add('taper',x+Math.cos(a)*r,y+Math.sin(a)*r,.15,.1,.1,.35+rand()*.2,0x6a764a,a,.23,.22);
    }
  }
  for(const [x,y,s] of [[32.6,9,3.45],[52.4,10.4,4.38],[5.3,25.9,3.7],[32.5,30.7,3.65],[80,23,4],[4.3,56.9,4.6],[52.4,56.2,3.7],[31.7,64.5,4.1],[4,77.1,4],[61.3,84.8,4.25],[25,83.5,3.86]]){
    const b=new Batch();grow(b,x,y,s,true);
    const g=b.build(root);props.push([g,{x0:x,y0:y,w:s*.68,h:s*.68,kind:'tree'}]);
  }
  for(let k=0;k<4;k++){
    const m=k<2?CFG.H:CFG.W;
    for(let i=0;i<m;i+=3.8){
      const x=k<2?k*(CFG.W+2)-1:i,y=k<2?i:(k-2)*(CFG.H+2)-1;
      if(k===3&&Math.abs(x-42)<3.7)continue;
      const b=chunk(x,y);grow(b,x,y,3.75+rand()*3.2,true);
      b.box(x,y,1.06,k<2?.7:4.6,k<2?4.6:.7,2.12,0x3c5451);
    }
  }
  for(let i=0;i<60;i++){
    const side=i%4, x=side<2?side*115-16+rand()*7:rand()*106-10,y=side<2?rand()*109-10:(side-2)*129-18+rand()*7;
    const b=chunk(x,y),z=5+rand()*14;
    b.box(x,y,z*.45,6+rand()*6,9,z,0x2a4147).box(x,y,z,4,4,2,0x273b3c);
  }
  for(let i=0;i<2400;i++){
    const x=rand()*CFG.W,y=rand()*CFG.H;
    if(Shift.room({x,y}))continue;
    const b=chunk(x,y);
    if([16.4,37.1,61].some(yy=>Math.abs(y-yy)<4.5)||Math.abs(x-29)<4.2||Math.abs(x-55)<4.2){
      b.add('ball',x,y,.024,.051+rand()*.21,.07+rand()*.11,.068,i%2?0x68665c:0x4a4b41,rand()*TAU);
    }else if(y>11||Math.abs(x-42)>6){
      for(let j=0;j<3;j++)b.add('taper',x+rand()*.24,y+rand()*.23,.11,.08,.08,.15+rand()*.24,[0x777e42,0x667039,0x527451][j],rand(),rand()-.5,.2);
    }
  }
  for(const [x,y,d] of map.shards)for(let i=0;i<24;i++){
    const a=rand()*TAU,r=rand()*d;
    chunk(x,y).box(x+Math.cos(a)*r,y+Math.sin(a)*r,.035+rand()*.021,.12+rand()*.27,.045+rand()*.14,.021,i%4?0x86c3b9:0xe9fdff,a,rand()*.22);
  }
  for(const b of chunks.values())b.build(root);
  base.build(root);
  // Небольшие ориентиры убежища видны уже с дороги.
  for(const [id,x,y,ry] of [['radio',39,4.6,0],['workbench',45.4,4.19,Math.PI*.5],['truck',50.9,5.8,Math.PI*.23],['garden_bed',33.1,5.4,.15]]){
    const obj=Assets.spawn(id);if(obj){obj.position.set(x,0,-y);obj.rotation.y=ry;root.add(obj);}
  }
  return {root,ground,houses,props,cars,shrubs,lights,arch,rail};
}
return {canvas,Batch,art,geo,plate};
})();
