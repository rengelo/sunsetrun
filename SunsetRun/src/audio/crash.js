"use strict";

// Crash sounds are made once, before the first race, from four parts: the thud of the
// body, sheet metal folding, loose panels ringing and, in a wreck, the windshield.
const crashSounds={};

// Decaying ring of a struck panel or splinter. Mixed into out from sample at.
function ring(out,rate,at,hz,life,level){
 const turn=2*Math.PI*hz/rate,fall=Math.exp(-1/(life*rate)),end=Math.min(out.length,at+Math.ceil(life*rate*6));
 const k=2*Math.cos(turn)*fall,q=fall*fall;
 let y1=0,y2=-Math.sin(turn)*level/fall;
 for(let i=at;i<end;i++){const y=k*y1-q*y2;y2=y1;y1=y;out[i]+=y}
}
// Short bursts of noise, each through its own band. Many of them make a crunch.
function crumple(out,rate,at,hz,width,life,level,random){
 const r=Math.exp(-Math.PI*width/rate),k=2*r*Math.cos(2*Math.PI*hz/rate),q=r*r,drive=level*Math.sqrt(1-r)*1.6;
 const end=Math.min(out.length,at+Math.ceil(life*rate*5)),fall=Math.exp(-1/(life*rate)),attack=.0012*rate;
 let y1=0,y2=0,gain=1;
 for(let i=at;i<end;i++){
   const x=(random()*2-1)*gain*Math.min(1,(i-at)/attack);gain*=fall;
   const y=x+k*y1-q*y2;out[i]+=(y-y2)*drive;y2=y1;y1=y
 }
}
function thud(out,rate,at,high,low,life,level){
 let phase=0;
 for(let i=at,end=Math.min(out.length,at+Math.ceil(life*rate*6));i<end;i++){
   const t=(i-at)/rate;
   phase+=2*Math.PI*(low+(high-low)*Math.exp(-t/.035))/rate;
   out[i]+=level*Math.sin(phase)*Math.exp(-t/life)*Math.min(1,t/.002)
 }
}
// kind: knock for a light touch, crunch for a hard hit, rail for the guardrail, wreck for the end.
function crashWave(kind,rate,random){
 const big=kind==='wreck',light=kind==='knock',rail=kind==='rail';
 const out=new Float32Array(Math.ceil(rate*(big?2.6:light?.45:rail?1.1:.95)));
 const at=s=>Math.floor(s*rate),between=(a,b)=>a+(b-a)*random();
 thud(out,rate,0,big?150:light?190:165,big?36:light?74:48,big?.17:light?.045:.1,big?1.15:light?.5:.9);
 crumple(out,rate,0,light?900:1500,light?900:2600,light?.014:.022,light?.5:1,random);
 const folds=big?46:light?5:20,span=big?.62:light?.05:.26;
 for(let i=0;i<folds;i++){
   const t=span*random()**1.9;
   crumple(out,rate,at(t),between(240,light?1100:2700),between(140,900),between(.008,big?.05:.03),between(.25,.8)*(1-.6*t/span)*(light?.5:1),random)
 }
 // Panels ring off key with each other, so no note stands out.
 for(let i=0;i<(big?16:light?3:9);i++)ring(out,rate,at(random()*span*.5),between(rail?420:210,rail?2900:1750),between(.03,rail?.24:.13),between(.03,.1)*(light?.5:1));
 if(rail){
   // The side of the car drags along the steel and over its posts.
   for(let t=.05;t<.72;t+=between(.012,.034))crumple(out,rate,at(t),between(1300,4300),between(300,1100),between(.01,.03),.36*(1-t/.78),random);
   for(let t=.11;t<.6;t+=.13)thud(out,rate,at(t),130,62,.03,.34*(1-t/.7))
 }
 if(big){
   // A second blow as the car drops, then the glass bursts and rains down.
   thud(out,rate,at(.21),110,40,.1,.62);crumple(out,rate,at(.21),700,1500,.05,.55,random);
   for(let i=0;i<14;i++)crumple(out,rate,at(.035+.1*random()),between(3200,9500),between(1800,4200),between(.02,.085),between(.3,.62),random);
   for(let i=0;i<190;i++){
     const t=.04+1.75*random()**2.3;
     ring(out,rate,at(t),between(2300,9800),between(.006,.05),between(.03,.15)*(1-.72*t/1.8))
   }
   for(let i=0;i<9;i++)crumple(out,rate,at(between(.5,1.5)),between(2600,6000),2400,between(.008,.02),between(.06,.15),random)
 }
 // Round off the loudest moments so the blow sounds dense and never clips.
 let peak=0;
 for(let i=0;i<out.length;i++){out[i]=Math.tanh(out[i]*(light?1:1.5));peak=Math.max(peak,Math.abs(out[i]))}
 const fade=Math.floor(rate*.08);
 for(let i=0;i<out.length;i++)out[i]*=.95/peak*Math.min(1,(out.length-i)/fade);
 return out
}
function prepareCrashes(){
 for(const kind of ['knock','crunch','rail','wreck']){
   const wave=crashWave(kind,sound.sampleRate,Math.random),clip=sound.createBuffer(1,wave.length,sound.sampleRate);
   clip.getChannelData(0).set(wave);crashSounds[kind]=clip
 }
}
function impactAudio(d){
 const h=d.hit,f=d.failure;
 if(!h||h.played||!sound||!state.sound)return;
 h.played=true;
 const wreck=f?.kind==='body';
 // A blown engine or gearbox fails with a clank, not a collision.
 const kind=wreck?'wreck':f||h.force<.22?'knock':h.rail?'rail':'crunch';
 if(!crashSounds[kind])return;
 const force=wreck?1:clamp(h.force,.09,1),now=sound.currentTime;
 const source=sound.createBufferSource(),tone=sound.createBiquadFilter(),amp=sound.createGain(),pan=sound.createStereoPanner();
 source.buffer=crashSounds[kind];source.playbackRate.value=wreck?1:.9+.22*Math.random();
 // Harder hits are brighter as well as louder.
 tone.type='lowpass';tone.frequency.value=wreck?15000:2400+11000*force;
 pan.pan.value=wreck?0:.45*clamp(h.side||0,-1,1);
 // Straight to the output, so the last glass still falls when the result opens.
 amp.gain.value=.0011*state.engineLevel*(wreck?6.2:1.6+4.6*force);
 source.connect(tone);tone.connect(amp);amp.connect(pan);pan.connect(sound.destination);
 source.start(now)
}
