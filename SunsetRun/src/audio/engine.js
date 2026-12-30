"use strict";

let sound,master,impactSamples,keys={},last,lag,frame;
let motorBus=null,liveMix=null;
const roadLoops=new Map();
const motorRate=24000;
const banks=[0,1,1,0,1,0,0,1]; // cross plane, 1 8 4 3 6 5 7 2
function exhaustState(six,offset){
 return {six,phase:offset,order:0,rpm:900,load:0,amp:0,jitter:0,energy:0,env:0,
   pipe:new Float32Array(512),index:0,bass:0,mid:0,edge:0,air:0,dc:0}
}
// Model separate exhaust paths. Each cylinder produces a short pressure rise,
// expansion and reflected wave. Engine speed changes the intervals, not the pipe length.
function motorSample(e,rpm,load,amp,noise){
 e.rpm+=(rpm-e.rpm)*.0019;
 e.load+=(load-e.load)*.0015;
 e.amp+=(amp-e.amp)*.0028;
 const idle=Math.max(0,1-(e.rpm-900)/1100);
 e.phase+=e.rpm*(e.six?3:4)*(1+e.jitter)/(60*motorRate);
 const i=e.index,pipe=e.pipe;
 if(e.phase>=1){
   e.phase-=1;
   const bank=e.six?e.order%2:banks[e.order];
   e.jitter=noise*(.009+.048*idle);
   const pulse=(bank?.63:1.08)*(1+noise*(.16+idle*.24))*(e.six?.78:1);
   const k=(i+(bank?41:0)+(e.order%3)*3)&511;
   pipe[k]+=pulse;
   pipe[(k+(bank?105:124))&511]-=.47*pulse;
   pipe[(k+(bank?210:248))&511]+=.24*pulse;
   e.order=(e.order+1)%(e.six?6:8)
 }
 const pressure=pipe[i];pipe[i]=0;e.index=(i+1)&511;
 e.energy=.932*e.energy+pressure;
 e.env=.986*e.env+Math.abs(pressure)*.55;
 const gas=e.load,rev=e.rpm/6500;
 e.air+=.44*(noise-e.air);
 e.edge+=(.17+.24*gas)*(e.energy+e.env*(.34+.34*gas)*e.air-e.edge);
 e.mid+=.103*(e.edge-e.mid);
 e.bass+=.043*(e.mid-e.bass);
 e.dc+=.009*(e.bass-e.dc);
 const flow=1.88*(e.bass-e.dc)+(.68+.45*gas)*(e.mid-e.bass)+(.13+.12*gas)*(e.edge-e.mid);
 const hot=flow*(1.15+gas*.55);
 return e.amp*(.89+gas*.50-rev*.16)*hot/(1+Math.abs(hot)*.12)
}

// Each voice runs continuously on the browser audio thread. Slow rendering
// can delay a pitch change but cannot drain a queue of short sound chunks.
function makeRoadLoop(name,generate){
 if(roadLoops.has(name))return roadLoops.get(name);
 const n=motorRate*2,join=motorRate/10;
 const data=sound.createBuffer(1,n,motorRate),out=data.getChannelData(0);
 let sum=0;
 for(let i=0;i<join;i++)generate();
 for(let i=0;i<n;i++)out[i]=generate();
 for(let i=0;i<join;i++){
   const k=.5-.5*Math.cos(Math.PI*i/join);
   out[i]=out[i]*k+generate()*(1-k)
 }
 for(const v of out)sum+=v;
 const mean=sum/n;
 let energy=0,peak=0;
 for(let i=0;i<n;i++){
   out[i]-=mean;energy+=out[i]*out[i];peak=Math.max(peak,Math.abs(out[i]))
 }
 const gain=Math.min(.94/peak,.235/Math.sqrt(energy/n));
 for(let i=0;i<n;i++)out[i]*=gain;
 roadLoops.set(name,data);return data
}
function motorLoop(six,rpm){
 const e=exhaustState(six,1);
 e.rpm=rpm;e.load=.55;e.amp=1;
 let warm=0;
 return makeRoadLoop('block'+six+rpm,()=>{
   const firing=motorSample(e,rpm,.55,1,Math.random()*2-1);
   warm+=.24*(firing-warm);return warm
 })
}
function treadLoop(){
 // Broad tread scrub with short, irregular resonances from slipping rubber.
 // Each resonator is excited by surface noise, so none can hold a pure note.
 function band(hz,width){
   const r=Math.exp(-Math.PI*width/motorRate);
   const f=2*r*Math.cos(2*Math.PI*hz/motorRate),g=r*r;
   let y=0,z=0;
   return x=>{
     const v=x+f*y-g*z;
     const out=(v-z)*Math.sqrt(1-r);
     z=y;y=v;return out
   }
 }
 const tread=band(465,340),sidewall=band(682,53),rub=band(805,21);
 const edge=band(1004,98),grain=band(1425,500);
 let rough=0,flex=0,low=0;
 return makeRoadLoop('rubber',()=>{
   const n=Math.random()*2-1;
   flex+=.002*(n-flex);
   rough+=.41*(n-rough);
   low+=.077*(rough-low);
   const pressure=clamp(.79+5*flex,.3,1.1);
   const scrape=.32*tread(n)+.53*sidewall(n)+pressure*rub(n)
     +.3*edge(n)+.14*grain(n)+.36*(rough-low);
   return Math.tanh(scrape*.78)
 })
}

function roadVoice(buffer,output){
 const source=sound.createBufferSource(),gain=sound.createGain();
 source.buffer=buffer;source.loop=true;gain.gain.value=0;
 source.connect(gain);gain.connect(output);
 return {source,gain:gain.gain,rate:source.playbackRate}
}
function startMotor(){
 const bus=sound.createGain(),filter=sound.createBiquadFilter();
 filter.type='lowpass';filter.frequency.value=650;filter.Q.value=.55;
 filter.connect(bus);bus.connect(master);
 const six=d=>d.c.id===1||d.c.id===7;
 const engines=[1200,2400,4800].map(rpm=>roadVoice(motorLoop(six(race.you),rpm),filter));
 const rival=roadVoice(motorLoop(six(race.cpu),2400),filter);
 const tyre=roadVoice(treadLoop(),bus);
 let rumble=0;
 const dirt=roadVoice(makeRoadLoop('gravel',()=>rumble+=.055*(Math.random()*2-1-rumble)),bus);
 motorBus={bus,filter,engines,rival,tyre,dirt,all:[...engines,rival,tyre,dirt]};
 liveMix={};
 const start=sound.currentTime+.008;
 for(const v of motorBus.all)v.source.start(start,v===rival?.37:0);
 soundFrame(true)
}
function stopMotor(){
 if(!motorBus)return;
 const old=motorBus,now=sound.currentTime;
 old.bus.gain.setTargetAtTime(0,now,.009);
 old.tyre.source.onended=()=>old.bus.disconnect();
 for(const v of old.all)v.source.stop(now+.065);
 motorBus=null;liveMix=null
}
function readRoadAudio(m,r){
 const d=r.you,other=r.cpu;
 const throttle=clamp(r.throttle||0,0,1);
 m.demand=d.failure?0:d.cut>0?.16:(r.neutral?.65:1)*throttle;
 m.rpm=d.rpm;m.otherRPM=other.rpm;
 m.near=other.failure?0:.46/(1+Math.abs(other.s-d.s)/13);
 const rolling=clamp((d.v-1.6)/5.5,0,1);
 const brake=d.brake&&!r.rollout?clamp((-d.ax-4.9)/4.3,0,1)*.84:0;
 const lateral=clamp((Math.abs(d.ay)/(9.81*d.spec.grip)-.58)/.40,0,1);
 const spin=clamp(d.slip*3.4,0,1)*clamp(d.v/2,0,1);
 const scrub=Math.max(d.slide,d.push*.9,d.hand,brake,d.skid,lateral*.9,d.scrubAudio||0);
 const strength=Math.max(scrub*rolling,spin);
 m.skid=(d.failure||r.neutral||d.off)?0:Math.sqrt(clamp((strength-.028)/.83,0,1));
 m.loose=!d.failure&&d.off?clamp(d.v/16,0,1):0;
 m.pitch=clamp(782+2.6*d.v+114*m.skid+53*d.push-58*d.hand,730,1080);
 m.car=d.failure?0:(d.cut>0?1.88:1.75+1.4*m.demand)*(1-.28*m.skid);
}
function soundFrame(initial=false){
 if(!motorBus||!race||race.paused||!state.sound)return;
 sirenFrame();
 const m=liveMix,v=motorBus,now=sound.currentTime;
 readRoadAudio(m,race);
 const set=(p,x,t)=>{
   if(initial)p.value=x;
   else if(p.goal!==x)p.setTargetAtTime(x,now,t);
   p.goal=x
 };
 const band=clamp(Math.log2(m.rpm/1200),0,2);
 for(let i=0;i<3;i++){
   const part=v.engines[i];
   const weight=Math.cos(Math.min(1,Math.abs(band-i))*Math.PI*.5);
   set(part.rate,m.rpm/(1200<<i),.047);
   set(part.gain,m.car*weight,.047)
 }
 set(v.filter.frequency,520+.058*m.rpm+360*m.demand,.068);
 set(v.rival.rate,m.otherRPM/2400,.052);set(v.rival.gain,m.near,.06);
 set(v.tyre.rate,m.pitch/930,.065);
 set(v.tyre.gain,1.9*.65*m.skid,m.skid>0?.038:.092);
 set(v.dirt.rate,.82+Math.min(1,race.you.v/55),.055);set(v.dirt.gain,1.42*m.loose,.045)
}
function audioLevel(){
 if(!master)return;
 const on=state.sound&&race&&!race.paused;
 if(!on){master.gain.setTargetAtTime(0,sound.currentTime,.009);stopMotor();return}
 if(sound.state!=='running')sound.resume().catch(()=>{});
 if(!motorBus)startMotor();
 master.gain.setTargetAtTime(.0011*state.engineLevel,sound.currentTime,.018)
}
function engine(){
 if(!window.AudioContext)return;
 if(!sound){
  sound=new AudioContext();master=sound.createGain();master.gain.value=0;master.connect(sound.destination);
  impactSamples=sound.createBuffer(1,sound.sampleRate,sound.sampleRate);
  const channel=impactSamples.getChannelData(0);
  for(let i=0;i<channel.length;i++)channel[i]=2*Math.random()-1;
 }
 audioLevel()
}


function tone(hz){
 if(!sound)return;
 const node=sound.createOscillator(),vol=sound.createGain();node.frequency.value=hz;
 vol.gain.value=.8;vol.gain.exponentialRampToValueAtTime(.001,sound.currentTime+.24);node.connect(vol);vol.connect(master);node.start();node.stop(sound.currentTime+.27)
}

function impactAudio(d){
 const h=d.hit;
 if(!h||h.played||!sound||!state.sound)return;
 h.played=true;
 const now=sound.currentTime,amp=sound.createGain(),filter=sound.createBiquadFilter(),noise=sound.createBufferSource();
 noise.buffer=impactSamples;filter.type='lowpass';filter.frequency.setValueAtTime(3800,now);filter.frequency.exponentialRampToValueAtTime(140,now+.29);
 amp.gain.setValueAtTime(.55+3.4*h.force,now);amp.gain.exponentialRampToValueAtTime(.001,now+.4);
 noise.connect(filter);filter.connect(amp);amp.connect(master);noise.start();noise.stop(now+.42);
 tone(68+42*h.force)
}
