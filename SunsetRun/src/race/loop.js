"use strict";

// The race simulation is complete. Coast, then progressively load the brakes.
function slowCar(d,age,dt){
 const ramp=clamp((age-.12)/.44,0,1);
 const pressure=ramp*ramp*(3-2*ramp);
 const decel=1.15+.00028*d.v*d.v+.91*Math.min(d.spec.stop,d.spec.grip*9.81)*pressure;
 const was=d.v;
 d.v=Math.max(0,was-dt*decel);d.s+=(was+d.v)*.5*dt;
 d.ax=(d.v-was)/dt;d.brake=pressure>.08;
 d.pitchRate+=dt*(95*(clamp(-d.ax/9,0,1)*clamp(d.v/3,0,1)-d.pitch)-14*d.pitchRate);
 d.pitch+=dt*d.pitchRate;
 const fade=Math.exp(-6*dt);
 d.x=clamp(d.x+d.vy*dt,-6.61,6.61);
 for(const key of ['vy','ay','angle','cam','steer','roll','yaw','skid','slide','push','hand','slip','scrubAudio'])d[key]=(d[key]||0)*fade;
 d.cut=0;d.pedal=0;d.off=Math.abs(d.x)>5.35;
 if(d.hit)d.hit.age+=dt;
 if(d.gear>0&&rpmAt(d)<1900)d.gear--;
 d.rpm=lerp(d.rpm,Math.max(900,rpmAt(d)),1-Math.exp(-dt*12))
}
function runOut(r,dt){
 const o=r.rollout,a=r.you,b=r.cpu;
 o.elapsed+=dt;
 slowCar(a,o.elapsed,dt);
 if(!b.failure){
   if(b.s<r.length)b.s+=b.v*dt;
   else{
     o.braking=(o.braking||0)+dt;
     slowCar(b,o.braking,dt)
   }
   // Give a trailing car room to cross the line while the player slows down.
   if(Math.abs(b.s-a.s)<28&&o.side*(b.x-a.x)<2.65){
     const side=o.side*a.x>2.65?-o.side:o.side;
     b.x+=clamp(a.x+2.7*side-b.x,-3*dt,3*dt)
   }
 }
 if(!a.v)o.rest+=dt
}
function loop(now){
 if(!race||race.paused)return;
 lag+=Math.min(.15,(now-last)/1000);last=now;
 if(race.rollout){
   const r=race;
   while(lag+1e-10>=1/120){runOut(r,1/120);lag=Math.max(0,lag-1/120)}
   renderRoad(r);soundFrame();
   if(!r.hudTime||now-r.hudTime>=40||!r.you.v){updateHud();r.hudTime=now}
   if(r.rollout.rest>=.4){r.rollout.show();return}
   frame=requestAnimationFrame(loop);return
 }
 const k=controls();
 if(!race)return;
 for(const pedal in k)k[pedal]=step64(k[pedal]);
 race.throttle=k.gas;
 while(lag+1e-10>=1/120&&!race.finish&&!failed(race.you)){
   tapeInput(race,k);advance(race,1/120,k);race.tick++;
   lag=Math.max(0,lag-1/120)
 }
 const d=race.you;
 if(!failed(d)&&d.c.health!==100-damagePercent(d)){
   storeCondition(d.c,d);save()
 }
 if(failed(d)){
   registerLoss();
   if(race.crashTime===undefined){
     keys={};race.finish=null;
     race.crashTime=now;updateHud();if(!d.hit||d.hit.age>.35)d.hit={age:0,side:0,force:.75};
   }
   d.hit.age=(now-race.crashTime)/1000;
   if(d.hit.age>(d.failure.kind==='body'?wreckPause:.52)){settle();return}
 }
 renderRoad(race);soundFrame();impactAudio(d);
 // Copy the picture in the same step as it was drawn. WebGL discards it afterwards.
 if(d.failure?.kind==='body'&&windshield.hidden)breakWindshield(race);
 if(d.failure){frame=requestAnimationFrame(loop);return}
 if(race.finish){settle(false,true);if(race?.rollout)frame=requestAnimationFrame(loop);return}
 if((race.neutral&&race.count!==startSignal(race))||!race.hudTime||now-race.hudTime>45){updateHud();race.hudTime=now}
 frame=requestAnimationFrame(loop)
}
