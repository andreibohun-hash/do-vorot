// Звук «Двора-барабана». Всё синтезируется в WebAudio, файлов нет.
// Оборот луча — такт из шести ударов: у каждого гнезда своя нота, у каждого заряда свой тембр.
const DrumAudio=(()=>{
'use strict';
const NOTES=[146.83,174.61,196,220,261.63,293.66];       // ре, фа, соль, ля, до, ре — по ходу луча
const PAN=[-.7,-.45,-.15,.15,.45,.7];
let ctx=null,master=null,bus=null,noiseBuf=null,muted=false,bed=null,lastKill=0,lastBash=0,lastNail=0,groanAt=0,seed=977;
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function wake(){
  const AC=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!AC)return false;
  if(!ctx){
    ctx=new AC();
    master=ctx.createGain();master.gain.value=muted?0:.85;
    const comp=ctx.createDynamicsCompressor();
    comp.threshold.value=-16;comp.knee.value=18;comp.ratio.value=5;comp.attack.value=.004;comp.release.value=.2;
    bus=ctx.createGain();bus.connect(comp);comp.connect(master);master.connect(ctx.destination);
    noiseBuf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
    const d=noiseBuf.getChannelData(0);let b=0;
    for(let i=0;i<d.length;i++){const w=rnd()*2-1;b=(b+.04*w)/1.04;d[i]=w*.55+b*6;}
    ambience();
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  return true;
}
function out(pan){
  if(!pan||!ctx.createStereoPanner)return bus;
  const p=ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));p.connect(bus);return p;
}
// Тон: f → f1 за время d, огибающая с атакой a.
function tone(o){
  if(!ctx||muted)return;
  const t=ctx.currentTime+(o.t||0),d=o.d||.2,osc=ctx.createOscillator(),g=ctx.createGain();
  osc.type=o.type||'sine';osc.frequency.setValueAtTime(o.f,t);
  if(o.f1)osc.frequency.exponentialRampToValueAtTime(Math.max(20,o.f1),t+d);
  if(o.vib){const l=ctx.createOscillator(),lg=ctx.createGain();l.frequency.value=o.vib;lg.gain.value=o.vibD||o.f*.04;l.connect(lg);lg.connect(osc.frequency);l.start(t);l.stop(t+d+.05);}
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(o.v||.2,t+(o.a||.004));g.gain.exponentialRampToValueAtTime(.0001,t+d);
  let node=osc;
  if(o.lp){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=o.lp;osc.connect(f);node=f;}
  node.connect(g);g.connect(out(o.pan));osc.start(t);osc.stop(t+d+.05);
}
// Шум через фильтр: щелчки, удары, огонь, шорох.
function noise(o){
  if(!ctx||muted)return;
  const t=ctx.currentTime+(o.t||0),d=o.d||.15,src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();
  src.buffer=noiseBuf;src.loop=true;
  f.type=o.type||'bandpass';f.frequency.setValueAtTime(o.f||1200,t);f.Q.value=o.q||.8;
  if(o.f1)f.frequency.exponentialRampToValueAtTime(o.f1,t+d);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(o.v||.2,t+(o.a||.003));g.gain.exponentialRampToValueAtTime(.0001,t+d);
  src.connect(f);f.connect(g);g.connect(out(o.pan));src.start(t,rnd()*1.5);src.stop(t+d+.05);
}
function ambience(){
  // ночь: тихий ветер и редкий треск бочки
  const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),l=ctx.createOscillator(),lg=ctx.createGain();
  src.buffer=noiseBuf;src.loop=true;f.type='lowpass';f.frequency.value=420;g.gain.value=.05;
  l.frequency.value=.11;lg.gain.value=.022;l.connect(lg);lg.connect(g.gain);
  src.connect(f);f.connect(g);g.connect(bus);src.start();l.start();bed=g;
}
const click=(i,v=.1)=>{noise({f:2600,q:2,d:.03,v,pan:PAN[i]});};
// ---------- удары такта ----------
function beat(e,kind){
  const i=e.nest,n=NOTES[i],pan=PAN[i];
  if(kind==='tick'){click(i,.05);tone({f:n,d:.09,v:.05,type:'triangle',pan});}
  else if(kind==='dry'){click(i,.07);tone({f:n*.5,d:.1,v:.1,type:'triangle',pan});}
  else if(kind==='tint'){
    // усилитель: колокольчик ноты гнезда и свой характер
    tone({f:n*2,d:.5,v:.13,type:'sine',pan});tone({f:n*3.01,d:.3,v:.06,type:'sine',pan});
    if(e.id==='fuel'){noise({f:300,f1:1400,d:.3,v:.16,type:'lowpass',pan});tone({f:90,f1:160,d:.22,v:.12,pan});}
    else if(e.id==='cans'){for(let k=0;k<4;k++)tone({f:1700+rnd()*1500,d:.07,v:.09,type:'square',t:k*.055,pan,lp:5200});noise({f:4200,q:3,d:.25,v:.07,pan});}
    else if(e.id==='spring'){tone({f:n*2,f1:n*4,d:.16,v:.12,type:'triangle',pan});tone({f:n*4,f1:n*2,d:.22,v:.09,type:'triangle',t:.14,pan,vib:22,vibD:n*.5});}
    else if(e.id==='coil'){tone({f:n*4,d:.2,v:.06,type:'sawtooth',vib:70,vibD:n*2,pan,lp:3800});noise({f:5200,q:1.5,d:.14,v:.08,pan});}
  }
}
function fire(e){
  const i=e.nest,n=NOTES[i],pan=PAN[i],boost=1+.18*e.amps.length;
  tone({f:n*.5,f1:n*.25,d:.16,v:.2*boost,pan});          // общий удар барабана
  if(e.id==='flare'){tone({f:210,f1:60,d:.22,v:.24*boost,pan});noise({f:900,f1:2600,d:.45,v:.12,pan});}
  else if(e.id==='disc'){tone({f:420,f1:760,d:.95,v:.07*boost,type:'sawtooth',vib:38,vibD:60,pan,lp:2600});noise({f:3400,q:2.2,d:.3,v:.09,pan});}
  else{noise({f:1800,q:1.2,d:.05,v:.16*boost,pan});}
  if(e.amps.includes('fuel'))noise({f:240,f1:900,d:.35,v:.16,type:'lowpass',pan});
  if(e.amps.includes('coil'))tone({f:1900,f1:700,d:.14,v:.05,type:'sawtooth',vib:90,vibD:500,pan,lp:4200});
}
function event(e,r){
  if(!ctx||muted)return;
  const now=ctx.currentTime;
  switch(e.type){
    case 'tick':beat(e,'tick');break;
    case 'dry':beat(e,'dry');break;
    case 'tint':beat(e,'tint');break;
    case 'fire':fire(e);break;
    case 'echo':{const pan=[-.6,0,.6][e.street];tone({f:520,f1:1040,d:.12,v:.1,type:'triangle',pan});tone({f:1040,f1:620,d:.18,v:.07,type:'triangle',t:.1,pan});break;}
    case 'nail':if(now-lastNail>.03){lastNail=now;const pan=[-.6,0,.6][e.street];noise({f:3600,q:3,d:.035,v:.13,pan});tone({f:1250+rnd()*240,d:.035,v:.05,type:'square',pan,lp:4000});}break;
    case 'blaze':{const pan=[-.6,0,.6][e.street];noise({f:160,f1:1200,d:.5,v:e.fuel?.3:.22,type:'lowpass',pan});tone({f:74,f1:38,d:.4,v:.22,pan});
      for(let k=0;k<5;k++)noise({f:3000+rnd()*2500,q:4,d:.03,v:.05,t:.2+k*.16+rnd()*.1,pan});break;}
    case 'slice':noise({f:5200,q:3.5,d:.05,v:.08});break;
    case 'spark':tone({f:2300,f1:900,d:.08,v:.05,type:'sawtooth',vib:120,vibD:700,lp:5000});noise({f:6000,q:2,d:.05,v:.05});break;
    case 'lure':for(let k=0;k<7;k++)tone({f:1500+rnd()*1900,d:.06,v:.07,type:'square',t:k*.075+rnd()*.03,pan:[-.6,0,.6][e.to],lp:5200});break;
    case 'kill':if(now-lastKill>.06){lastKill=now;const pan=[-.6,0,.6][e.street];noise({f:420,f1:160,d:.12,v:.1,type:'lowpass',pan});
      if(e.kind==='loader'){tone({f:70,f1:34,d:.5,v:.3,pan});noise({f:200,d:.4,v:.2,type:'lowpass',pan});}}break;
    case 'bash':if(now-lastBash>.05||e.heavy){lastBash=now;const pan=[-.6,0,.6][e.street];
      if(e.heavy){tone({f:82,f1:40,d:.3,v:.34,pan});noise({f:500,f1:160,d:.26,v:.24,type:'lowpass',pan});noise({f:3200,q:3,d:.12,v:.08,t:.04,pan});}
      else{noise({f:560,f1:240,d:.08,v:.11,type:'lowpass',pan});tone({f:150,f1:95,d:.07,v:.07,pan});}}break;
    case 'breach':noise({f:900,f1:120,d:1.1,v:.4,type:'lowpass'});tone({f:300,f1:52,d:1.2,v:.3,type:'sawtooth',lp:900});
      for(let k=0;k<3;k++)tone({f:440,f1:330,d:.3,v:.12,type:'square',t:.25+k*.34,lp:1800});break;
    case 'scream':tone({f:980,f1:1500,d:.8,v:.09,type:'sawtooth',vib:27,vibD:130,pan:[-.6,0,.6][e.street],lp:3600});noise({f:2400,q:1.4,d:.7,v:.07});break;
    case 'extra':tone({f:98,d:.5,v:.14,type:'triangle',pan:[-.6,0,.6][e.street]});tone({f:92,d:.5,v:.1,type:'sawtooth',lp:500,t:.05,pan:[-.6,0,.6][e.street]});break;
    case 'take':noise({f:1400,f1:2800,d:.12,v:.09});tone({f:520,f1:880,d:.12,v:.13,type:'triangle',t:.03});break;
    case 'pick':tone({f:440,f1:740,d:.1,v:.12,type:'triangle'});break;
    case 'unload':tone({f:700,f1:420,d:.12,v:.11,type:'triangle'});noise({f:900,d:.05,v:.08});break;
    case 'load':{const n=NOTES[e.nest],pan=PAN[e.nest];tone({f:110,f1:70,d:.1,v:.24,pan});noise({f:2200,q:2,d:.04,v:.13,pan});tone({f:n*2,d:.22,v:.12,type:'triangle',t:.04,pan});break;}
    case 'swap':{const pan=PAN[e.nest];tone({f:120,f1:76,d:.09,v:.22,pan});noise({f:2000,q:2,d:.04,v:.12,pan});tone({f:96,f1:60,d:.1,v:.18,t:.11,pan});noise({f:1500,q:2,d:.05,v:.1,t:.11,pan});break;}
    case 'merge':{const n=NOTES[e.nest],pan=PAN[e.nest];[1,1.5,2,3].slice(0,e.lv+1).forEach((k,j)=>tone({f:n*2*k,d:.3,v:.13,type:'triangle',t:j*.07,pan}));
      noise({f:6500,q:2,d:.3,v:.06,t:.1,pan});tone({f:104,f1:62,d:.14,v:.22,pan});break;}
    case 'knock':tone({f:96,f1:38,d:.28,v:.34});noise({f:700,f1:200,d:.2,v:.24,type:'lowpass'});
      if(e.lost)for(let k=0;k<3;k++)tone({f:900+rnd()*900,d:.05,v:.07,type:'square',t:.1+k*.07,lp:4000});break;
    case 'vault':noise({f:700,f1:1900,d:.14,v:.07});break;
    case 'wave':tone({f:73.4,d:.9,v:.28});tone({f:146.8,d:.7,v:.12,type:'triangle'});noise({f:240,d:.5,v:.12,type:'lowpass'});break;
    case 'calm':tone({f:587,d:.5,v:.08,type:'sine'});tone({f:880,d:.7,v:.07,type:'sine',t:.12});break;
    case 'rest':tone({f:440,d:.5,v:.07});tone({f:659,d:.7,v:.07,t:.1});break;
    case 'found':tone({f:659,d:.2,v:.12,type:'triangle'});tone({f:988,d:.35,v:.11,type:'triangle',t:.08});break;
    case 'horn':for(const f of [233,311])tone({f,d:1.7,v:.2,type:'sawtooth',lp:1500,a:.08});break;
    case 'tram':noise({f:120,f1:420,d:3,v:.4,type:'lowpass',a:.4});for(let k=0;k<4;k++)tone({f:1568,d:.25,v:.1,t:.3+k*.32});break;
    case 'won':[523,659,784,1047].forEach((f,j)=>tone({f,d:.6,v:.14,type:'triangle',t:j*.13}));break;
  }
}
// Стон толпы: редкий, тихий, с той стороны, откуда идут.
function crowd(r,dt){
  if(!ctx||muted||r.phase!=='wave')return;
  groanAt-=dt;
  if(groanAt>0)return;
  const alive=r.zombies.filter(z=>z.down<0);
  groanAt=alive.length?Math.max(.7,3.4-alive.length*.07)+rnd()*1.2:1;
  if(!alive.length)return;
  const z=alive[Math.floor(rnd()*alive.length)],f=z.kind==='loader'?52:z.kind==='runner'?120:78+rnd()*30;
  tone({f,f1:f*.8,d:.7+rnd()*.5,v:.045+Math.min(.05,alive.length*.002),type:'sawtooth',vib:5+rnd()*4,vibD:f*.07,lp:520,a:.12,pan:Math.max(-.8,Math.min(.8,z.x/6))});
}
function step(heavy){noise({f:heavy?340:520,d:.05,v:heavy?.075:.05,type:'lowpass'});if(heavy)tone({f:70,d:.05,v:.05});}
const ui={
  tap(){tone({f:660,d:.05,v:.08,type:'triangle'});},
  grab(){tone({f:420,f1:620,d:.08,v:.1,type:'triangle'});},
  drop(){tone({f:160,f1:100,d:.08,v:.18});noise({f:2000,q:2,d:.03,v:.09});},
  deny(){tone({f:180,f1:140,d:.12,v:.1,type:'square',lp:900});},
  stage(){noise({f:1600,f1:300,d:.32,v:.24,type:'lowpass'});tone({f:210,f1:90,d:.3,v:.16,type:'sawtooth',lp:1200});},
  lost(){[220,185,147,110].forEach((f,j)=>tone({f,d:.9,v:.14,type:'triangle',t:.5+j*.3}));},
  search(){noise({f:1500+rnd()*900,q:1.6,d:.05,v:.05});}
};
function mute(on){muted=!!on;if(master)master.gain.value=muted?0:.85;}
return {wake,event,crowd,step,ui,mute,get on(){return !!ctx&&ctx.state==='running'&&!muted;},state:()=>ctx?ctx.state:'none',NOTES};
})();
