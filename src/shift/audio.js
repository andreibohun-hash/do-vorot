// Ночная смена. Синтез улицы, ливня, шагов и акцентов по событиям игры.
const Sound=(()=>{
'use strict';
let ac,bus,buffer,rumble,wind,beat=0,sceneAt=0,nextGasp=0,nextEar=0,enable=true,settings={},sources=0;
const seed={rng:126},rnd=()=>Shift.rand(seed);
let street=null,lastSpot=-10,lastWarning=-10,lastFind=-10,lastBag=-10;
function wake(){
  try{
    if(!ac){
      const CTX=window.AudioContext||window.webkitAudioContext;if(!CTX)return;
      ac=new CTX({latencyHint:'interactive'});
      bus=ac.createGain();bus.gain.value=0;
      const comp=ac.createDynamicsCompressor();comp.threshold.value=-16;comp.knee.value=8;comp.ratio.value=5;
      bus.connect(comp);comp.connect(ac.destination);
      buffer=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);
      const a=buffer.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=rnd()*2-1;
      wind=wash('bandpass',820,.34);
      rumble=wash('lowpass',118,1.3);
      control(settings,enable);
    }
    if(ac.state==='suspended'||ac.state==='interrupted')ac.resume().catch(()=>{});
  }catch{}
}
function wash(type,freq,q){
  const n=ac.createBufferSource(),g=ac.createGain(),f=ac.createBiquadFilter();
  n.buffer=buffer;n.loop=true;f.type=type;f.frequency.value=freq;f.Q.value=q;
  g.gain.value=.0001;n.connect(f);f.connect(g);g.connect(bus);n.start();sources++;return g.gain;
}
function control(s,on=true){
  settings=s;enable=on;
  if(!ac)return;
  bus.gain.cancelScheduledValues(ac.currentTime);
  bus.gain.setTargetAtTime(on&&!s.mute?.68:0,ac.currentTime,.018);
}
function channel(src,len,vol,delay,rise,pan=0){
  const g=ac.createGain(),t=ac.currentTime+delay;
  g.gain.setValueAtTime(.0001,t);
  g.gain.exponentialRampToValueAtTime(Math.max(.00021,vol),t+rise);
  g.gain.exponentialRampToValueAtTime(.0001,t+len);
  if(pan&&ac.createStereoPanner){
    const p=ac.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(bus);
  }else g.connect(bus);
  src.connect(g);sources++;return t;
}
function tone(f,to,d,v,delay=0,wave='sine',rise=.012,pan=0){
  const o=ac.createOscillator(),t=channel(o,d,v,delay,rise,pan);
  o.type=wave;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+d*.8);
  o.start(t);o.stop(t+d+.03);
}
function hiss(f,to,d,v,delay=0,q=.65,rise=.01,pan=0){
  const n=ac.createBufferSource(),b=ac.createBiquadFilter();n.buffer=buffer;n.loop=true;
  const t=channel(b,d,v,delay,rise,pan);
  b.type='bandpass';b.frequency.setValueAtTime(f,t);b.frequency.exponentialRampToValueAtTime(to,t+d);
  b.Q.value=q;n.connect(b);n.start(t,rnd());n.stop(t+d+.03);
}
function chord(root,notes,gain=.085,d=1){
  notes.forEach((s,i)=>{const f=root*2**(s/12);tone(f*1.013,f,d,gain,i*.109,'sine',.018,i%2?.24:-.24);});
}
function kick(scale=1,delay=0){
  tone(122,38,.44,.55*scale,delay);hiss(546,86,.31,.63*scale,delay,.8,.006);
  tone(238,82,.095,.34*scale,delay+.003,'triangle',.003);
}
function vibe(ms){
  if(settings.vibrate&&!Stage.reduced(settings)&&enable&&document.visibilityState==='visible'&&navigator.vibrate)try{navigator.vibrate(ms);}catch{}
}
function ev(e,r){
  if(street!==r){
    street=r;lastSpot=lastWarning=lastFind=lastBag=-10;
    nextGasp=nextEar=0;
  }
  if(e.type==='impact')vibe(e.quiet?19:[18,21,24]);
  if(e.type==='cue')vibe(12);
  if(e.type==='uproar')vibe([28,40,47]);
  if(e.type==='connect'&&e.main)vibe(e.id==='axe'?27:e.dead?18:11);
  if(e.type==='push'&&e.perfect)vibe([10,26,10]);
  if(e.type==='hurt')vibe([19,30,18]);
  if(!ac||settings.mute||!enable)return;
  const h=r.hero,dx=(e.x??h.x)-h.x,dy=(e.y??h.y)-h.y,d=Math.hypot(dx,dy);
  const c=Shift.clamp(dx/10,-.82,.82),v=Shift.clamp(1.13-d/17);
  if(d>22&&!e.here)return;
  switch(e.type){
    case 'noise':
      if(e.kind==='step'&&e.here){
        const soft=h.gait==='sneak',u=soft?.064:h.gait==='run'?.22:.139;
        hiss(370+rnd()*169,95,.21,u,0,.62,.007,h.step%6.3<3.12?-.18:.18);
        hiss(2230,881,.152,u*.31,.023);tone(83+rnd()*19,52,.16,u*.48);
      }else if(e.kind==='jar'||e.kind==='glass'){
        for(let i=0;i<6;i++)tone(731+i*218,679+i*185,.31-i*.028,.069*v,.021*i,'triangle',.002,c);
        hiss(5180,1925,.45,.24*v,.01,.58,.021,c);
      }else if(e.kind==='alarm'||e.kind==='horn'){
        for(let u of [0,.34]){tone(276,280,.31,.1*v,u,'sawtooth',.021,c);tone(340,342,.31,.075*v,u,'triangle',.02,c);}
      }else if(e.kind==='rush')hiss(760,2300,.48,.29);
      break;
    case 'swing':{
      if(e.ground){tone(115,62,.13,.13,.23,'triangle');break;}
      const swing=Shift.weapons[e.id].wind;
      if(e.id==='flare'){tone(340,484,.068,.064,0,'triangle');break;}
      hiss(e.id==='axe'?98:233,e.id==='pan'?3450:1790,swing+.094,e.id==='bare'?.2:.36,
        0,.72,swing*.67,e.side*.48);
      break;
    }
    case 'connect':{
      if(!e.main){hiss(654,156,.21,.23,.041);break;}
      const heavy=e.id==='axe';
      if(e.id==='pan'){
        // Короткое донце и два призвука. Второй зомби не удваивает громкость.
        for(const [f,v] of [[414,.193],[1185,.061],[1724,.053]])tone(f,f*.94,.445,v,0,'sine',.003,c);
      }else if(e.id==='bat'){
        tone(264,149,.17,.19,0,'triangle',.003,c);hiss(2130,490,.185,.28,0,1.3,.005,c);
      }else if(heavy){
        hiss(3200,556,.159,.29,.007,.64,.002,c);tone(126,40,.35,.36,.027,'sine',.007,c);
      }
      kick(heavy?.99:.67);hiss(463,141,.164,.325,0,.49,.004,c);
      if(e.dead){
        const at=e.kind==='loader'?.54:e.id==='pan'?.405:.48;
        kick(e.kind==='loader'?.65:.42,at);hiss(736,92,.324,.29,at,.98,.016,c);
      }
      break;
    }
    case 'shot':
      tone(445,1352,.34,.12,0,'triangle',.014,c);hiss(2198,298,.623,.53,.012,.39,.002,c);
      hiss(4360,2668,.992,.123,.064,1.8,.13,c);kick(.74);break;
    case 'equip':tone(252,387,.072,.062,0,'triangle',.003);hiss(1200,634,.156,.18,.039);break;
    case 'breakArm':hiss(2230,328,.26,.25,.036,2.1,.005);tone(447,134,.263,.1,.049,'triangle');break;
    case 'mended':case 'rack':tone(533,525,.174,.14,.026,'triangle',.006);tone(878,882,.212,.074,.22);break;
    case 'warning':
      tone(229,171,.165,.112,0,'triangle',.012);tone(241,183,.165,.088,.176,'triangle',.01);break;
    case 'uproar':{
      const strong=e.kind==='struggle';
      if(strong){hiss(3940,620,.43,.63,0,.76,.006);tone(432,97,.48,.156,.01,'sawtooth',.04);}
      // Сначала слышен собственный грохот. Потом с разных сторон отзываются ходоки.
      hiss(138,373,.71,.46,.037,.89,.053);
      for(const [i,id] of (e.ids||[]).slice(0,3).entries()){
        const z=Shift.byId(r,id),pan=Shift.clamp(((z?.x??h.x)-h.x)/8,-.81,.81);
        hiss(94+i*23,410-i*33,1.18,.27,.25+i*.172,1.6,.19,pan);
        tone(148-i*16,74+i*6,.78,.073,.28+i*.16,'sawtooth',.15,pan);
      }
      break;
    }
    case 'evade':
      lastSpot=-10;
      hiss(650,166,.61,.112,.02,.78,.131);tone(332,267,.47,.057,.12);
      if(e.n)chord(392,[7,0],.067,.55);
      break;
    case 'find':
      // Когда за тишину и задание награждают вместе, звучит только находка.
      if(r.events.some(a=>a.t===e.t&&a.type==='taken'&&Shift.item[a.id]?.key))break;
      lastFind=r.real;chord(414,[0,7,12],.081,.55);break;
    case 'fight':hiss(120,1511,.49,.43,0,.45,.279);tone(108,43,.77,.39,.02,'sine',.14);break;
    case 'cue':tone(710,703,.32,.115,0,'sine',.005,c);tone(1052,1027,.34,.047,.03);break;
    case 'beat':hiss(160,3010,.345,.7,.01,.58,.224);tone(357,64,.28,.19,.04,'triangle',.097);break;
    case 'impact':
      kick(e.soft?.53:e.quiet?.76:1);hiss(3821,327,.19,e.soft?.16:.28);
      if(!e.soft){
        hiss(370,132,.51,.41,.49,.72,.023,c);
        if(!e.quiet)kick(.54,e.clip==='sweep'?.478:.547);
      }
      break;
    case 'failed':case 'hurt':case 'slip':kick(e.type==='slip'?.29:.86);tone(264,48,.48,.14,0,'triangle');break;
    case 'push':hiss(127,1364,.34,.47,0,.68,.14);kick(.56,.18);
      if(e.perfect){tone(483,696,.23,.077,0,'sine',.005);tone(937,933,.25,.056,.065);}
      break;
    case 'spotted':{
      // Общий акцент, даже когда на Фила разом обернулась вся улица.
      const gap=r.real-lastSpot;lastSpot=r.real;
      if(gap>2.25&&v>.24){
        tone(186,373,.24,.14*v,0,'triangle',.012,c);
        tone(354,289,.32,.11*v,.097,'triangle',.015,-c);
        hiss(94,362,.55,.31*v,0,1.6,.09,c);
      }
      break;
    }
    case 'wind':
      if(v>.24&&r.real-lastWarning>.155){
        lastWarning=r.real;
        hiss(82,314,.65,.38*v,0,1.6,.19,c);tone(131,89,.54,.11*v,0,'sawtooth',.19,c);
      }
      break;
    case 'cry':tone(176,824,1.22,.075*v,0,'sawtooth',.31,c);hiss(730,2450,1.27,.41*v,0,3.8,.22,c);break;
    case 'listen':if(v>.24)hiss(134,324,.65,.16*v,.1,2.1,.17,c);break;
    case 'throw':hiss(431,2312,.48,.24,0,.57,.21);break;
    case 'door':kick(.43);hiss(316,572,.39,.19,.019,7);break;
    case 'vault':case 'bang':kick((e.quiet?.1:.54)*v);break;
    case 'work':hiss(927,352,.71,.12);hiss(626,1793,.63,.1,.4);break;
    case 'power':if(e.quiet){chord(196,[0,7,12],.074,.96);break;}
    // Гудок и аварийный пуск слышны на улице.
    case 'called':case 'arrive':chord(223,[0,7,12],.21,1.72);hiss(88,2026,1.91,.4,0,.5,.26);break;
    case 'dead':chord(147,[0,-5,-9,-12],.21,3);break;
    case 'won':
      kick(.48,.72);tone(809,793,1.39,.12,.87,'sine');tone(1212,1198,1.2,.053,.89,'sine');
      hiss(86,222,2.7,.3,1,.65,.3);chord(220,[0,7,12,16,19,24],.15,3.3);break;
    case 'taken':
      if(Shift.item[e.id]?.key){
        if(r.real-lastFind>.05){
          hiss(2040,460,.19,.16);chord(392,[0,7,16],.128,.78);
          tone(1568,1567,.51,.049,.223);vibe([11,52,16]);
        }
        lastFind=r.real;lastBag=ac.currentTime;break;
      }
      if(ac.currentTime-lastBag<.05)break;
      lastBag=ac.currentTime;hiss(1180,492,.14,.12);tone(468,508,.12,.074);break;
    case 'objective':
      tone(523,523,.24,.093,.055,'triangle');tone(785,784,.43,.09,.19);
      break;
    case 'transfer':case 'use':hiss(1180,492,.14,.12);tone(468,508,.12,.074);break;
    case 'home':chord(247,r.returned?.rescued?.length?[0,7,12,16,19]:[0,3,7,14],.087,1.34);break;
    case 'heal':case 'sleep':case 'follow':case 'build':chord(247,[0,3,7,14],.087,1.34);break;
    case 'loot':if(r.real-lastFind>.25)chord(338,[0,7],.07,.79);break;
    case 'craft':chord(338,[0,7],.07,.79);break;
    case 'gait':{
      const pitch={sneak:294,walk:392,run:523}[e.mode];
      if(pitch)tone(pitch,pitch*1.25,.092,.057,0,'triangle',.003);
      break;
    }
    case 'ui':tone(520,312,.063,.078,0,'triangle',.004);break;
  }
}
function tick(r,pause){
  if(!ac||settings.mute||!enable)return;
  const t=ac.currentTime;
  const nearest=r.zombies.find(z=>z.down<0&&z.state==='hunt'&&Shift.dist(z,r.hero)<9);
  const urgent=!!nearest||r.hero.hp<=29||!!r.tram;
  if(!pause&&t>=nextEar){
    const side=Shift.hear(r).sort((a,b)=>+b.close-+a.close)[0];
    if(side){
      const p=Math.cos(side.a)*.92,scale=side.close?.155:.078;
      hiss(237,112,.26,scale,0,.61,.006,p);hiss(273,109,.27,scale*.78,.46,.61,.009,p);
      hiss(136,270,.98,scale*.56,.6,1.8,.18,p);
      nextEar=t+2.35+rnd()*.63;
    }
  }
  const k=pause?.17:r.fight?.27:1;
  wind.setTargetAtTime(k*(r.weather==='rain'?.056:.009),t,.3);
  rumble.setTargetAtTime(k*(urgent?.16:.11),t,.21);
  if(t>sceneAt&&k===1){
    const n=[0,5,-2,3][Math.floor(r.clock*1.8)%4],base=110*2**(n/12);
    tone(base,base*.994,8,.045,0,'sine',1.6,-.18);
    tone(base*1.5,base*1.502,7,.034,.65,'sine',1.97,.23);
    if(!urgent)tone(base*3,base*2.994,6,.019,1,'sine',2.11,-.37);
    sceneAt=t+5.41+rnd()*3;
  }
  if(t>beat&&(r.fight||urgent)&&!pause){
    kick(.16);kick(.086,.181);beat=t+(r.fight?.68:.88);
  }
  if(t>nextGasp&&!pause&&r.hero.energy<36){hiss(763,264,.7,.11,0,1.6,.18);nextGasp=t+1.15;}
}
return {wake,control,ev,tick,debug:()=>({state:ac?.state||'off',vol:bus?.gain.value||0,sources})};
})();
