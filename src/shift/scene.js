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
// Разрывы видны и без цвета. Один буфер на форму, один меш независимо от числа делений.
function segmented(segments,fill){
  const shape=new T.RingGeometry(.895,1.034,72,1,Math.PI/2);
  const all=shape.index.array,indices=[],step=72/segments;
  for(let i=0;i<72;i++)if(i%step<step*fill)indices.push(...all.subarray(i*6,(i+1)*6));
  shape.setIndex(indices);return shape;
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
    const wet=rain.visible=r.weather==='rain'&&!Stage.reduced(r.settings);
    grit.visible=!wet&&!Stage.reduced(r.settings);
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
// Небольшие знаки около ног. В погоне сектор взгляда уступает место замаху противника.
function combatSigns(scene,shadow){
  const marks=[],sweeps={};
  const aim=groundMesh(scene,new T.RingGeometry(.58,.65,36,1,.21,TAU-.42),flat(amber,.84));
  const streak=new T.Mesh(Town.geo.cyl,flat(0xffcc88,1,{blending:T.AdditiveBlending}));
  const flare=new T.Sprite(new T.SpriteMaterial({map:shadow,color:0xff6938,blending:T.AdditiveBlending,depthWrite:false}));
  const radius=groundMesh(scene,ringGeo,flat(0xff6944,.74)),up=new T.Vector3(0,1,0),d=new T.Vector3();
  scene.add(streak,flare);
  const warnGeo=new T.RingGeometry(.55,.65,48,1,-Math.PI/2,TAU);
  for(const w of Object.values(C.weapons))if(!w.ranged){
    const g=new T.RingGeometry(w.reach-.06,w.reach,48,1,-w.sector,w.sector*2);
    sweeps[w.id]=groundMesh(scene,g,flat(0xffdf8c,.56));
  }
  return function(r,cast,enabled){
    const h=r.hero,s=h.swing,w=s?C.weapons[s.id]:C.weapon(r);
    aim.visible=streak.visible=flare.visible=radius.visible=false;
    for(const o of Object.values(sweeps))o.visible=false;
    let n=0;
    if(enabled){
      const down=s?s.ground:C.floorTarget(r);
      const target=s?C.byId(r,s.target):down||C.targets(r,w,w.reach+.07)[0];
      if(target&&cast.ids.has(target.id)&&target.down<0&&dist(h,target)<=(down?CFG.groundHit.reach:w.reach)+.08){
        aim.visible=true;pos(aim,target.x,target.y,.098);aim.rotation.z=angle(target,h);
        aim.material.color.setHex(down?white:target.openUntil>r.t?teal:amber);
      }
      if(s&&!s.ground&&!w.ranged&&r.t<s.contact+.075){
        const g=sweeps[w.id];g.visible=true;g.rotation.z=s.a;pos(g,h.x,h.y,.085);
        g.material.opacity=.6*clamp((s.contact+.08-r.t)/.13);
      }
      for(const z of r.zombies){
        if(!cast.ids.has(z.id)||z.down>=0||z.wind<=r.t||n>=6)continue;
        if(!marks[n])marks[n]=groundMesh(scene,warnGeo.clone(),flat(red,.9),3);
        const ring=marks[n++],wait=z.wind-r.t,duration=z.kind==='runner'?.43:z.kind==='loader'?.87:.65;
        ring.visible=true;pos(ring,z.x,z.y,.106);
        ring.geometry.setDrawRange(0,Math.ceil(48*clamp(1-wait/duration))*6);
        ring.material.color.setHex(wait<CFG.melee.parry?0xff492b:0xf4974f);
        ring.scale.setScalar(1+clamp(1-wait/.23)*.23);
      }
      for(let i=r.events.length-1;i>=0;i--){
        const e=r.events[i],t=r.real-e.at;
        if(t>1.17)break;
        if(e.type!=='shot')continue;
        const k=smooth(t/1.17),dist=Math.hypot(e.tx-e.x,e.ty-e.y);
        if(t<.145&&dist>.5){
          const u=clamp(t/.145)*.77;
          const part=(1-u)*.5;
          pos(streak,lerp(e.x,e.tx,u+part),lerp(e.y,e.ty,u+part),1.23);
          streak.visible=true;streak.quaternion.setFromUnitVectors(up,d.set(e.tx-e.x,0,e.y-e.ty).normalize());
          streak.scale.set(.068,2*part*dist,.068);streak.material.opacity=1-u;
        }
        flare.visible=radius.visible=true;pos(flare,e.tx,e.ty,1.3*(1-smooth(t/.4))+.09);pos(radius,e.tx,e.ty,.083);
        radius.scale.setScalar(CFG.melee.radial*(.1+.9*smooth(t/.23)));radius.material.opacity=.78*(1-k);
        flare.scale.setScalar(6-3*k);flare.material.opacity=(Stage.reduced(r.settings)?.32:.93)*(1-k);
        break;
      }
    }
    for(;n<marks.length;n++)marks[n].visible=false;
  };
}
function traces(scene,shadow){
  const combat=combatSigns(scene,shadow);
  const pointer=groundMesh(scene,new T.RingGeometry(.676,.794,52,1,.41,TAU-.82),flat(0x71ffe4,.98));
  const border=groundMesh(scene,new T.RingGeometry(.629,.838,52,1,.41,TAU-.82),flat(0x031826,.86),1);
  const arrow=new T.Mesh(new T.ConeGeometry(.198,.46,4),flat(0x71ffe4,1));scene.add(arrow);
  const arcs=[],rings=[],bags=new Map();
  const cover=groundMesh(scene,new T.RingGeometry(.88,1.043,60,1,Math.PI/2,-TAU),flat(teal,.95),4);
  const segments={seen:segmented(12,.53),trail:segmented(4,.59),weak:segmented(2,.76)};
  const rim=groundMesh(scene,segments.weak,flat(amber),3);
  const wave=groundMesh(scene,new T.RingGeometry(.935,1,54),flat(0xff754f,.92));
  let lootList=null;
  const jar=new T.Group();scene.add(jar);
  new Town.Batch().cyl(0,0,0,.148,.148,.29,0x538e88).cyl(0,0,.13,.16,.16,.054,0xf4d078).build(jar);
  const burst=new T.InstancedMesh(Town.geo.taper,new T.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false}),26);
  for(let i=0;i<26;i++)burst.setColorAt(i,new T.Color([white,amber,0xff8050,0xffffbf,0xffcca2][i%5]));
  burst.frustumCulled=false;scene.add(burst);
  const tmp=new T.Object3D(),hit=new T.Sprite(new T.SpriteMaterial({map:shadow,blending:T.AdditiveBlending,color:0xffb174,depthWrite:false}));scene.add(hit);
  const halo=groundMesh(scene,ringGeo,flat(teal,.7));
  function pop(r,e,l){
    const t=r.real-e.at,k=clamp(t/l),x=e.x,y=e.y,z=e.ground?.23:e.type==='impact'?e.clip==='sweep'?.67:1.26:e.type==='connect'?1.21:.14;
    const bright=e.type==='impact'||e.type==='connect',p=t<.045?.5+t*4:1;
    burst.visible=true;hit.visible=bright;burst.count=e.soft?6:e.type==='connect'?13:22;
    hit.material.color.setHex(e.type==='connect'&&e.id==='pan'?0xbaffff:0xffb174);
    pos(hit,x,y,z);hit.scale.setScalar(1.45+k*.91);hit.material.opacity=(e.soft?.18:e.type==='impact'?.39:.54)*Math.exp(-k*8.6);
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
    const group=StreetArt.goods(a);
    group.rotation.y=C.indoor(a)?.angle??Math.sin(a.x)*.34;scene.add(group);return group;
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
    pointer.visible=border.visible=arrow.visible=!s&&r.phase==='play'&&G.panel!=='medic';
    combat(r,cast,pointer.visible&&!G.arm&&!r.task);
    const street=r.street,alarm=street.alarm,still=Stage.reduced(r.settings);
    const age=alarm?(r.t-alarm.at)/1.17:2;
    cover.visible=pointer.visible&&street.cover;
    const urgent=h.bleed||h.hp<29,weak=urgent||C.outOfBreath(r)||Math.min(h.food,h.water)<25;
    const status=street.eyes?'seen':street.tail?'trail':weak?'weak':'';
    rim.visible=pointer.visible&&!!status&&!cover.visible&&!G.arm;
    if(rim.visible){
      rim.geometry=segments[status];
      rim.material.color.setHex(urgent||status==='seen'?0xff694c:0xffbe53);
      rim.material.opacity=still?.91:.84+.14*Math.sin(r.real*(urgent?7.5:4.7));
      pos(rim,h.x,h.y,.088);
    }
    if(cover.visible){
      pos(cover,h.x,h.y,.095);
      cover.geometry.setDrawRange(0,6*Math.floor(60*clamp((r.t-street.start)/CFG.attention.hide)));
      const settle=still?0:Math.sin(Math.PI*clamp((r.t-street.start-CFG.attention.hide)/.42));
      cover.scale.setScalar(1+.22*settle);
      cover.material.opacity=street.hiding?.59+settle*.4:1;
    }
    wave.visible=!still&&pointer.visible&&age<1;
    if(wave.visible){
      pos(wave,alarm.x,alarm.y,.14);
      wave.scale.setScalar(.81+(alarm.radius||CFG.attention.range)*.51*age);
      wave.material.opacity=.93*(1-age);
    }
    if(pointer.visible){
      const marker=street.hiding?0x9bffe7:0x71ffe4;
      pointer.material.color.setHex(marker);arrow.material.color.setHex(marker);
      pos(pointer,h.x,h.y,.076);pointer.rotation.z=h.a;
      pos(border,h.x,h.y,.073);border.rotation.z=h.a;
      pos(arrow,h.x+Math.cos(h.a)*.94,h.y+Math.sin(h.a)*.94,.131);arrow.rotation.set(0,h.a,-TAU/4,'YXZ');
      // Показываем сектор одного ближайшего наблюдателя, когда игрок крадётся.
      let watcher=null,range=10;
      if(h.gait==='sneak'&&!street.eyes)for(const z of r.zombies){
        if(!cast.ids.has(z.id)||z.down>=0||z.stun>r.t||z.state==='hunt')continue;
        const d=dist(h,z);
        if(d<range){watcher=z;range=d;}
      }
      if(watcher){
        if(!arcs[0])arcs.push(fading(scene));
        arcs[count++].aim(r,watcher,range);
      }
      for(const e of r.sound){
        const t=r.t-e.at,u=clamp(t/(e.kind==='step'?.64:1.42));
        if(u>=1||dist(e,h)>e.radius+14||still&&e.kind==='step')continue;
        if(!rings[n])rings.push(groundMesh(scene,ringGeo,flat(white,.49)));
        const ring=rings[n++];ring.visible=true;
        pos(ring,e.x,e.y,.086);ring.scale.setScalar(.04+e.radius*(still?1:1-(1-u)**2));
        ring.material.opacity=(still?.47:e.kind==='step'?.32:.83)*(1-u)**1.62;
        ring.material.color.setHex(e.kind==='jar'?teal:e.kind==='struggle'?0xff5038:e.radius>=8?0xff9659:white);
      }
      if(!still&&r.t-h.push<.52){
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
        jar.visible=true;jar.rotation.z=still?0:k*18;
        const xyz=C.flight(e,k);pos(jar,xyz.x,xyz.y,xyz.z);
      }
      if(!still&&!spark&&r.real-e.at<.5&&(e.type==='impact'||e.type==='connect'&&e.main&&r.real-e.at<.34||e.type==='noise'&&['jar','glass'].includes(e.kind))){
        pop(r,e,e.type==='connect'?.34:.5);spark=true;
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
      if(C.siteOf(a)||a.open&&!C.contents(a)||dist(h,a)>18||!C.see(r,h,a))continue;
      if(!bags.has(a))bags.set(a,parcel(a));
      const b=bags.get(a);b.visible=!s||dist(a,s.focus)>1.8;
      const place=C.indoor(a)||a;
      pos(b,place.x,place.y,place.base??.02);
      const data=b.userData;
      if(data.prize)data.prize.visible=!!a.goods[a.id];
      data.supplies.visible=a.dropped||!!C.count(a.goods)&&!(a.id==='battery'&&data.prize.visible);
      const id=a.open&&a.weapons?.[0]?.id;
      if(id!==b.userData.arm){
        if(data.gear){b.remove(data.gear);data.gear=null;}
        b.userData.arm=id;
        if(id){
          const g=b.userData.gear=Gear.replica(id);
          g.position.set(-.31,.758,.095);g.rotation.set(.05,.21,-1.43);b.add(g);
        }
      }
      if(data.gear)data.gear.position.y=(data.supplies.visible||data.prize?.visible) ? .758 : .148;
    }
  };
}

// Фил не меняет размеры декораций. Когда между ним и объективом есть
// препятствие, просвечивает только участок перед силуэтом. Все слои кузова,
// груза и листвы используют один просвет в проекции камеры, тени остаются целыми.
function sightWindow(town){
  const focus=new T.Vector3(),cache=new Map();
  function masked(source){
    if(cache.has(source))return cache.get(source);
    const material=source.clone();
    material.transparent=true;
    material.onBeforeCompile=shader=>{
      shader.uniforms.streetFocus={value:focus};
      shader.vertexShader='varying vec3 streetPoint;\n'+shader.vertexShader.replace(
        '#include <project_vertex>','#include <project_vertex>\n streetPoint = mvPosition.xyz;');
      // Смещение вниз открывает кольцо под ногами, за крышей машины
      // остаётся виден асфальт. Передние кроны просвечивают чуть шире.
      shader.fragmentShader='varying vec3 streetPoint; uniform vec3 streetFocus;\n'+shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
        float ahead = streetPoint.z - streetFocus.z;
        float coverage = 1.0;
        if (ahead > -0.92) {
          vec2 offset = streetPoint.xy * (streetFocus.z / streetPoint.z) - streetFocus.xy;
          float depth = ahead - clamp(offset.y * 0.72, -0.60, 0.16);
          offset.y = (offset.y + 0.17) * 0.82;
          float radius = smoothstep(-0.32, 0.35, depth) * (1.29 + clamp((ahead-1.8)*0.28, 0.0, 3.5));
          float d = length(offset);
          if (d < radius) {
            coverage = smoothstep(radius*0.72, radius, d);
            if (coverage == 0.0) discard;
          }
        }`).replace('#include <opaque_fragment>','#include <opaque_fragment>\n gl_FragColor.a *= coverage;');
    };
    cache.set(source,material);return material;
  }
  function attach(g){
    g.traverse(o=>{
      if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(masked):masked(o.material);
    });
  }
  town.edges.forEach(attach);
  for(const [g] of town.props)attach(g);
  for(const [g] of town.shrubs)attach(g);
  return (h,cam)=>focus.set(h.x,.94,-h.y).applyMatrix4(cam.matrixWorldInverse);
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
  const town=Town.art(scene),sites=StreetArt.mount(town),sight=sightWindow(town);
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
  function compose(r,s,dt,portrait){
    const h=r.hero,inside=C.room(h),still=Stage.reduced(r.settings);
    const k=1-Math.exp(-dt*(aiming?29:10.1));
    const sw=h.swing;
    // Ширина видимого квартала сохраняется при первом ударе; стая помещается в кадр целиком.
    const threat=r.phase==='play'?C.nearby(r,6):[];
    const streetWidth=inside?12.42:13.9;
    const spread=still?0:smooth(clamp((threat.length-1)/6))*2.15;
    let normal={x:h.x+(still?0:.18*h.vx),y:h.y+.78+(still?0:.18*h.vy),z:.67,
      span:lerp(streetWidth+spread,24.7,aiming),az:-Math.PI*.30,el:lerp(.72,1.18,aiming)};
    if(outro>0&&r.phase==='won'){
      const u=smooth(outro/(still?1.63:.836)),retreat=smooth((outro-1.55)/2.3);
      normal=mixCam(normal,{x:42,y:88.44+5.63*retreat,z:1.48,span:still?11.2:6.37+3.99*retreat,
        az:still?-Math.PI*.5:-1.33-.216*retreat,el:still?.833:.5+.216*retreat},u);
    }
    if(previous!==r){follow=normal;exit=0;cut=null;shot=null;}
    previous=r;
    if(dist(follow,normal)>5)follow=normal;
    else {
      const width=follow.span;
      follow=mixCam(follow,normal,k);
      if(!aiming&&!outro&&width<17.5)follow.span=lerp(width,normal.span,1-Math.exp(-dt*2.7));
    }
    let at=follow;
    if(s){
      const cinema={...s.focus,az:s.azimuth,el:s.elevation,span:s.span};
      if(s.stage==='link'){
        if(!shot)shot=cut||cinema;
        cut=mixCam(shot,cinema,smooth(clamp((r.real-r.fight.at)/(r.fight.linkDuration||CFG.cue.link))));
      }else{shot=null;cut=mixCam(follow,cinema,s.take);}
      at=cut;exit=1;stamp=r.real;
    }else if(exit>0&&cut){
      exit=clamp(1-(r.real-stamp)/(still?.34:.53));
      at=mixCam(follow,cut,smooth(exit));if(!exit)cut=null;
    }
    if(portrait){
      const m=r.survivors.marta;
      at={x:m.x,y:m.y,z:H<650?.39:.472,el:.215,az:angle(m,h)-.447,span:clamp(cam.aspect*3.8,1.72,2.71)};
    }
    const impulse=sw?.landed?clamp(1-(r.t-sw.contact)/.144)*(sw.id==='axe'?.55:.31):0;
    const sh=still?0:s?s.shock:Math.max(impulse,Math.max(0,1-(r.t-h.hurt)/.29)*.57);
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
    face.intensity=1.3+night*5.45+4.7*take+4.4*(s?.shock||0);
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
    const foreground={x:h.x+3.4*Math.cos(a.az),y:h.y+3.4*Math.sin(a.az)};
    town.arch.visible=!shot&&!C.intersects(h,foreground,{x:38.85,y:5.72,w:6.3,h:1.04},.55)&&dist(h,CFG.gate)>3.94;
    sight(h,cam);
    for(const v of town.houses){
      const {x,y,w,h:dy,id,cx,cy}=v.a,d=r.doors[id],vis=Math.abs(h.x-cx)<w*.5+22&&Math.abs(h.y-cy)<dy*.5+28;
      const inside=C.inside(h,v.a),p=C.local(v.a,h),view=C.local(v.a,camPos);
      // Отрезок от плеч Фила до высоты крыши в плане повернутого этажа.
      // У длинного ската сверху видна часть дома сбоку, даже когда x уже за стеной.
      const k=clamp((['cafe','flat','school'].includes(id)?4.9:3.37)/Math.max(.15,cam.position.y-.92));
      const viewRay={x:lerp(p.x,view.x,k),y:lerp(p.y,view.y,k)};
      const over=vis&&C.intersects(p,viewRay,v.a,.59);
      const near=over||Math.abs(p.x-cx)<w/2+.24&&p.y>=y-.28&&p.y<y+dy+4.8;
      const peek=(d.open&&dist(h,v.a.door)<4.5)||dist(h,v.a.win)<3.1;
      const crop=shot&&Math.abs(p.x-cx)<w/2+3.1&&Math.abs(p.y-cy)<dy/2+3.1;
      v.interior.visible=vis&&(inside||near||peek||crop);
      v.loft.visible=vis&&!(inside||near||peek||crop);
      v.heading.visible=v.interior.visible;
      v.backs.visible=vis&&(p.y<y+dy+.1||!over&&Math.abs(p.x-cx)>w*.5+1)&&!(crop&&view.y>y+dy);
      v.boards.visible=d.boards>0;
      v.door.visible=vis&&!d.broken&&!(inside&&p.y-y<2.6&&!d.open)&&!(shot&&dist(h,v.a.door)<3);
      if(v.door.visible){
        const open=d.open?1:0;
        const u=(r.t-d.at)/.38;
        v.door.rotation.y=(u<1?lerp(1-open,open,smooth(u)):open)*1.54;
      }
    }
    for(const [g,o] of town.props){
      const dx=h.x-o.x0,dy=h.y-o.y0;
      g.visible=Math.abs(dx)<23+o.w&&Math.abs(dy)<27+o.h;
      if(!g.visible)continue;
      if(shot&&Math.abs(dx)<o.w/2+3.1&&Math.abs(dy)<o.h/2+3.1){
        const m=o.angle?o:{x:o.x0-o.w*.5,y:o.y0-o.h*.5,w:o.w,h:o.h};
        if(C.intersects(a,camPos,m,.6)||dist({x:o.x0,y:o.y0},h)<1.17)g.visible=false;
      }
    }
    for(const [g,o] of town.shrubs)g.visible=dist(h,o)<27;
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
    signal.material.color.setHex(r.tram?.ready?0x76ffc8:r.tram&&(Stage.reduced(r.settings)||Math.sin(r.t*9)>0)?0xffefb8:r.flags.power?0xffb444:0xef5039);
    const portrait=G.panel==='medic';
    const portraitTime=portrait?(Stage.reduced(r.settings)?.6:(t-G.meetAt)/1000):null;
    const s=Stage.at(r),a=compose(r,s,dt,portrait);
    town.water(r.hero,Stage.reduced(r.settings)?0:r.real);
    light(r,s,a);cutaway(r,s,a);
    if(portrait){
      face.position.set(r.hero.x,2.84,-r.hero.y);face.intensity=6.4;
      cam.near=Math.max(.15,a.d-1.38);cam.updateProjectionMatrix();
    }
    cast.update(r,s,dt,outro,portraitTime,a.az);sites(r);fx(r,cast,s,G);air(r,s,outro);
    renderer.render(scene,cam);
    st++;avg=.972*avg+.028*(performance.now()-t);
  }
  function quality(value){
    const down=value==='low';
    if(low===down)return;low=down;
    renderer.shadowMap.autoUpdate=!low;renderer.shadowMap.enabled=!low;
    renderer.shadowMap.needsUpdate=true;resize(true);
  }
  function walkVector(right,up){
    if(!right&&!up)return {x:0,y:0};
    const az=last.az,forward=up/Math.sin(last.el);
    const scale=Math.min(1,Math.hypot(right,up))/Math.hypot(right,forward);
    return {x:(-right*Math.sin(az)-forward*Math.cos(az))*scale,
      y:(right*Math.cos(az)-forward*Math.sin(az))*scale};
  }
  function metrics(){
    const n=renderer.info;
    const current=circuit.arm.rotation.x===0&&circuit.bulb.material.color.getHex()===0x74ffcc;
    return {actors:cast.ids.size+1,rig:!!cast.avatar.rig,span,frames:st,cost:+avg.toFixed(2),calls:n.render.calls,
      interior:previous&&town.houses.find(o=>o.interior.visible&&C.inside(previous.hero,o.a))?.a.id,current,dry:air.dry(),
      triangles:n.render.triangles,geometries:n.memory.geometries,textures:n.memory.textures,quality:low?'low':'full'};
  }
  resize(true);
  return {draw,resize,metrics,walkVector,ground,project,cast,cam,canvas,quality};
}
return {create};
})();
