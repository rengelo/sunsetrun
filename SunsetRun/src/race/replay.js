"use strict";

// Everything random in a race comes from one number, and every input is taped.
// The online service can then drive the same race again to confirm its result.
function raceRandom(seed){
 let a=seed|0;
 return ()=>{
   a=a+0x6D2B79F5|0;
   let t=Math.imul(a^a>>>15,1|a);
   t=t+Math.imul(t^t>>>7,61|t)^t;
   return ((t^t>>>14)>>>0)/4294967296
 }
}
// entry is [name, car, stake, skills]. The two cars must not change afterwards.
function prepareRace({seed,course,you,entry,assist}){
 const random=raceRandom(seed);
 // Two regular amber intervals, then a fresh hold on all three. Quantize to physics ticks.
 const holdTicks=78+Math.floor(random()*217);
 const lane=random()<.5?-laneCentre:laneCentre;
 const r={you:driver(you,lane),cpu:driver(entry[1],-lane),holdTicks,time:-(120+216+holdTicks)/120,
   length:routes[course][2],auto:transmission(you).auto,assist,rival:entry,track:course,neutral:true,tick:0};
 assignPatrol(r,random);
 r.cpu.form=rivalForm(entry[3],random);
 return r
}
// Triggers and sticks move in 64 steps, so the tape holds exactly what the car felt.
const step64=x=>Math.round(clamp(x,-1,1)*64)/64;
function tapeInput(r,k){
 const now=[k.gas,k.brake,k.steer,k.hand||0].map(x=>Math.round(x*64)),tape=r.tape??={inputs:[],shifts:[]};
 const last=tape.last;
 if(last&&now.every((x,i)=>x===last[i+1]))last[0]++;
 else tape.inputs.push(tape.last=[1,...now]);
}
function tapeShift(r,n,throttle){(r.tape??={inputs:[],shifts:[]}).shifts.push([r.tick,n,Math.round(throttle*64)])}
function closeTape(r){return r.tape?{inputs:r.tape.inputs,shifts:r.tape.shifts}:null}

// One gear request, between two physics ticks. Returns false if it changed nothing.
function applyShift(r,n,throttle){
 if(r.neutral){
   if(n!==1)return false;
   if(r.time<0)r.finish={win:false,jumped:true};
   else{r.neutral=false;r.launchPending=true}
   return true
 }
 if(r.auto)return false;
 powerShift(r.you,n,throttle);
 return true
}
function replayRace(setup,tape){
 const r=prepareRace(setup);
 r.event={};
 let next=0;
 const over=()=>r.finish||failed(r.you);
 const shifts=()=>{
   while(!over()&&next<tape.shifts.length&&tape.shifts[next][0]===r.tick){
     const [,n,throttle]=tape.shifts[next++];
     applyShift(r,n,throttle/64)
   }
 };
 for(const [ticks,gas,brake,steer,hand] of tape.inputs){
   const k={gas:gas/64,brake:brake/64,steer:steer/64,hand:hand/64};
   for(let i=0;i<ticks;i++){
     shifts();
     if(over())return r;
     advance(r,1/120,k);r.tick++
   }
 }
 shifts();
 return r
}
