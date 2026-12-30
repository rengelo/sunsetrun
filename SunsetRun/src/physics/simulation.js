"use strict";

function crossTime(r,previous,s,dt){
 return r.time-dt+dt*clamp((r.length-previous)/Math.max(1e-8,s-previous),0,1)
}
function advance(r,dt,key){
 if(failed(r.you)||r.finish)return;
 r.time+=dt;
 const a=r.you,b=r.cpu;
 if(Math.abs(r.time)<1e-10)r.time=0;
 if(r.neutral||r.time<0){
   a.rpm=clamp(a.rpm+(key.gas?2850*key.gas:-3250)*dt,900,6050);
   if(r.time<0)return
 }
 if(r.neutral)a.brake=!!key.brake;
 else if(r.launchPending||r.time<dt){
   a.launch=a.rpm>=2800&&a.rpm<=4100&&!!key.gas;
   r.launchPending=false
 }
 {
  const wasA=a.s,wasB=b.s;
  if(!r.neutral)drive(a,dt,key.gas,key.brake,key.steer,r.auto,r.track,r.assist,key.hand||0);
  if(failed(b)){b.v=0;b.skid=0;b.brake=true}
  else if(r.cpuTime==null)ai(b,r,dt);
  else{
    // Keep rolling at the recorded crossing speed until both cars can brake.
    b.s+=dt*b.v;b.angle*=1-dt*4;b.roll*=1-dt*5;b.skid=0
  }
  if(!b.failure&&!a.failure&&r.cpuTime==null&&a.s<r.length&&b.s<r.length&&Math.abs(a.s-b.s)<4.25&&Math.abs(a.x-b.x)<1.95){
   contact(a,b);
  }
  if(r.cpuTime==null&&b.s>=r.length)r.cpuTime=crossTime(r,wasB,b.s,dt);
  chaseStep(r,dt);if(r.finish)return;
  if(!failed(a)&&a.s>=r.length){
    const time=crossTime(r,wasA,a.s,dt);
    const win=r.cpuTime==null||time<=r.cpuTime;
    const atFinish=lerp(wasB,b.s,clamp((time-r.time+dt)/dt,0,1));
    r.finish={win,time,gap:Math.max(0,r.length-atFinish),speed:a.v,behind:win?0:time-r.cpuTime}
  }
 }
}
