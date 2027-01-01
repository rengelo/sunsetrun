"use strict";

function driver(c,x){
 return {spec:stats(c),c,x,s:0,v:0,vy:0,rpm:900,gear:0,cut:0,steer:0,rackRate:0,pedal:0,pressure:0,hand:0,load:0,lift:0,ax:0,ay:0,angle:0,yaw:0,roll:0,rollRate:0,lock:0,pitch:0,pitchRate:0,slide:0,push:0,cam:0,skid:0,marks:[],slip:0,off:false,brake:false,bump:0,contact:0,rail:0,heat:0,stress:0,damage:100-c.health+(c.damageFraction||0),retaliate:0,cooldown:0};
}
function rpmAt(d,g=d.gear){return d.v*d.spec.final*d.spec.box[g]*60/(2*Math.PI*.338)}
function shift(d,n){
 const g=d.gear+n;
 if(d.cut>0||g<0||g>=d.spec.box.length||rpmAt(d,g)>6530)return;
 d.gear=g; d.cut=d.spec.shift;
}
// Current speed limit given future grip and the distance available to brake.
function pace(d,fraction=.84,decel=.68){
 let speed=100;
 for(let f=0;f<=250;f+=5){
   const bend=Math.abs(curvature(d.s+f));
   if(bend>.0001)speed=Math.min(speed,Math.sqrt(fraction*d.spec.grip*9.81/bend+2*f*d.spec.stop*decel));
 }
 return speed
}

function drive(d,dt,gas,brake,steer,auto,road,assist=false,hand=0,cpu=false){
 if(failed(d))return;
 const m=d.spec, v=d.v, k=road?curvature(d.s):0;
 d.cut=Math.max(0,d.cut-dt);d.bump=Math.max(0,d.bump-dt);
 if(d.hit)d.hit.age+=dt;
 for(const k of ['contact','rail','cooldown','retaliate'])d[k]=Math.max(0,d[k]-dt);
 // The verge costs grip and speed, and shakes the view. Only the rail does damage.
 d.off=Math.abs(d.x)>5.35;
 // The strip keeps its immediate throttle response.
 if(road){
   d.hand=lerp(d.hand,hand,dt*(hand?19:10));
   d.pressure=lerp(d.pressure,brake,dt*(brake?14:21));
   d.lift=Math.max(d.lift*(1-dt*3.1),d.pedal-gas);
   d.pedal=lerp(d.pedal,brake||hand?0:gas,dt*(gas?10:17));
   gas=d.pedal<.015?0:d.pedal;brake=d.pressure;
 }
 d.brake=brake>.08||d.hand>.15;
 if(auto){if(rpmAt(d)>5840)shift(d,1);else if(rpmAt(d)<3000&&d.gear>0)shift(d,-1)}
 const rpm=rpmAt(d), clutch=Math.max(900+gas*1650,rpm);
 d.rpm=lerp(d.rpm,d.cut?Math.max(950,d.rpm-300):Math.min(6600,clutch),dt*15);
 const power=m.hp*745.7*.86;
 const peak=m.peak;
 const torque=Math.min(power/(clutch*Math.PI/30),power/(5450*Math.PI/30)*(1.08-.000000049*square(clutch-peak)));
 const force=torque*m.box[d.gear]*m.final/.338;
 const raw=(rpm>6500||d.cut?0:Math.max(0,force)*gas/m.kg);
 const mu=m.grip*9.81*(d.off?.68:1);
 const cap=mu*.665;
 d.slip=Math.max(0,raw/cap-1);
 const launch=d.launch&&d.s<18?1.12:1;
 const acc=Math.min(raw*launch,cap*launch)*(1-Math.min(.19,d.slip*.19));
 const decel=Math.min(mu,m.stop)*brake;
 const airSpeed=road?v:v+pierWind;
 const drag=(.43*airSpeed*airSpeed+175)/m.kg + (gas?0:.65)+(d.off?Math.min(1,v/15)*(3.4+.22*v):0);
 // Steering rack and pedal travel are continuous even with digital controls.
 const rolling=clamp(v/9,0,1);
 if(cpu){
   // The rival controller is calibrated for the original rack response.
   const reversing=steer*d.steer<0||steer*d.angle<-.04;
   const omega=road?(reversing?26:steer===0?21:21-clamp(v/55,0,1)*4):(reversing?24:steer===0?21:18-clamp(v/55,0,1)*5);
   d.rackRate+=dt*(omega*omega*(steer-d.steer)-2*omega*d.rackRate);
   d.steer=clamp(d.steer+dt*d.rackRate,-1,1);
 }else{
   // Exact damped spring step. Ease into countersteer and back out again
   // without switching rates abruptly as the wheel crosses centre.
   const speed=clamp(v/55,0,1);
   const response=road?24.8-4.9*speed:21.3-6.2*speed;
   const release=clamp(1-Math.abs(steer)*4,0,1);
   const reverse=clamp(Math.max(-steer*d.steer*3,-steer*d.angle*10),0,1);
   const omega=lerp(lerp(response,24.5,release),road?30.5:28,reverse*reverse*(3-2*reverse));
   const offset=d.steer-steer,rate=d.rackRate+omega*offset,decay=exact.exp(-omega*dt);
   d.steer=clamp(steer+(offset+rate*dt)*decay,-1,1);
   d.rackRate=(d.rackRate-omega*rate*dt)*decay;
 }
 const rack=d.steer*(1-(road?(cpu?.07:.045):.17)*(1-Math.abs(d.steer)));

 const along=acc-decel-d.hand*mu*.39;
 let progress;
 if(road){
   // Body heading = course over the ground + sideslip. Yaw rate is
   // independent of road heading. Coordinates are metres, seconds, radians.
   const L=m.wheelbase??(m.body?2.91:2.76),front=L*.46,rear=L-front;
   const course=exact.asin(clamp(d.vy/Math.max(.1,v),-.8,.8));
   const slip=d.angle,absSlip=Math.abs(slip);
   const maxLock=Math.min(.48,1.27*L*mu/(v*v+36)+.076);
   // Ease the centering force while the driver actively turns in.
   const settle=1-.23*Math.abs(rack);
   const help=assist?clamp(.2*k*v*v/mu-(.32*d.vy+.55*d.yaw)*settle,-1.32,1.32):0;
   const counter=clamp(-rack*Math.sign(slip),0,1)*clamp((absSlip-.045)*9,0,1);
   const active=clamp((v-12)/9,0,1);
   const driven=clamp((Math.abs(rack)-.68)*3.3,0,1)*active*gas*clamp(1.2-Math.abs(d.vy)*.21,.2,1);
   const caster=Math.sign(slip)*clamp(absSlip-.05,0,.24)*.67*(1-driven)*(assist?1:.4);
   const steering=clamp((rack+help)*maxLock-caster+counter*rack*.145,-.54,.54);
   d.lock=steering;
   // Pitch moves normal load between axles. Longitudinal demand takes
   // away cornering grip, especially at the driven rear wheels.
   d.load=lerp(d.load,clamp((drag-along)/9.81,-.8,1),dt*8);
   const share=clamp(rear/L+.136*d.load+.026*d.lift,.39,.73);
   const nf=mu*share,nr=mu*(1-share);
   const frontCap=Math.sqrt(Math.max(.04,square(nf*1.076)-square(.62*decel)));
   const rearUse=clamp(Math.abs(acc-.32*decel)/nr,0,.98);
   const rearCap=nr*Math.sqrt(1-.58*square(rearUse))*(1-.81*d.hand)*(1-.305*driven);
   const forward=Math.max(5,v*exact.cos(slip)),cross=v*exact.sin(slip);
   const af=steering+exact.atan2(cross-front*d.yaw,forward);
   const ar=exact.atan2(cross+rear*d.yaw,forward);
   // Report tyre scrub before a full slide. This does not change forces or grip.
   d.scrubAudio=clamp((Math.max(Math.abs(af),Math.abs(ar))-.048)/.113,0,1)*clamp((v-4)/8,0,1);
   const loose=clamp((Math.abs(ar)-.092)/.21,0,1);
   const fyf=frontCap*exact.tanh(af*15.3)*(1-.085*clamp((Math.abs(af)-.18)*3,0,1));
   const fyr=rearCap*exact.tanh(ar*16)*(1-loose*(.11+.19*gas));
   const fx=along-drag;
   const force=fyf*exact.cos(steering)+fyr;
   const lateral=force*exact.cos(slip)+fx*exact.sin(slip)+9.81*k*2.65*rolling;
   const scrub=Math.abs(fyf*exact.sin(steering))+.56*Math.abs(force*exact.sin(slip))+square(absSlip)*v*.82;
   const low=clamp((v-4)/6,0,1),kin=v*exact.tan(steering)/L;
   const damper=assist?1.58:1.45;
   const yawTorque=(front*fyf*exact.cos(steering)-rear*fyr)/(L*L*.235);
   const align=(damper+2.1*counter)*d.yaw+(5.8+counter*10)*slip;
   const control=assist?clamp((Math.abs(d.vy)-1.2)*.45,0,1)*(d.yaw*1.75+slip*9):0;
   const yawAccel=yawTorque-align-control;
   d.yaw=clamp(d.yaw+dt*lerp((kin-d.yaw)*12,yawAccel,low),-1.6,1.6);
   const rate=lerp(kin,lateral/Math.max(v,5),low);
   d.angle=clamp(slip+dt*(d.yaw-rate-(1-low)*slip*9),-.71,.71);
   d.ay=lerp(d.ay,rate*v,dt*14);
   d.slide=lerp(d.slide,clamp((Math.abs(ar)-.065)*6+d.hand*.56,0,1)*low,dt*10);
   d.push=lerp(d.push,clamp((Math.abs(af)-.08)*7,0,1)*(1-loose)*low,dt*10);
   d.ax=fx-scrub-9.81*grade(d.s)*rolling-(Math.abs(d.x)>6.23?Math.min(1,v/20)*(3+.19*v):0);
   d.v=clamp(v+d.ax*dt,0,86);
   // Progress along the centreline depends on the radius of the actual line.
   const ds=d.v*exact.cos(course)/Math.max(.8,1-k*d.x);
   const next=clamp(course+dt*(rate-k*ds),-.82,.82);
   d.vy=d.v*exact.sin(next);
   progress=ds;
 }else{
   d.ax=along-drag-9.81*pierGrade(d.s)*rolling;
   d.v=clamp(v+d.ax*dt,0,86);
   d.ay=lerp(d.ay,rack*mu*rolling,dt*13);
   d.vy=clamp(d.vy+(d.ay-d.vy*1.9)*dt,-d.v*.48,d.v*.48);
   progress=Math.sqrt(Math.max(0,d.v*d.v-d.vy*d.vy));
 }
 d.rollRate+=dt*(88*(d.ay/mu-d.roll)-13*d.rollRate);
 d.roll+=dt*d.rollRate;
 d.x+=d.vy*dt;
 if(!auto&&!d.failure){
   d.heat=clamp(d.heat+dt*(rpm>=6420&&gas>.7?1/3.2:-.55),0,1);
   if(d.heat>=1)d.failure={kind:'engine',cause:'Blown engine',speed:v};
 }
 if(Math.abs(d.x)>6.65){
   const side=Math.sign(d.x),impact=Math.abs(d.vy);
   d.x=side*6.61;d.vy=-side*Math.max(1.05,impact*.31);d.yaw=-side*.33;d.angle*=.48;
   if(!d.rail){
     hitCar(d,impact,side,'Guardrail');
     d.v*=1-clamp(.105+impact*.035,.14,.36);d.rail=.56;
   }
 }
 // Damped suspension and an independent camera boom. Lag is expressed
 // in world heading so entering a bend doesn't instantly swivel the view.
 d.pitchRate+=dt*(95*(clamp(-d.ax/9,-1,1)*clamp(d.v/2,0,1)-d.pitch)-14*d.pitchRate);
 d.pitch+=dt*d.pitchRate;
 const courseAngle=exact.asin(clamp(d.vy/Math.max(9,d.v),-.8,.8));
 const follow=clamp(courseAngle*.62+d.angle*.17,-.28,.28);
 d.cam=lerp(d.cam-k*progress*dt,follow,1-exact.exp(-dt*6.8));
 d.skid=clamp(Math.max(d.slide,d.push*.76,d.hand,d.slip*.57,(Math.abs(d.ay)/mu-.83)*2.6)*rolling,0,1);
 if(d.skid>.24&&!d.off){
   const last=d.marks.at(-1);
   if(!last||d.s-last.s>.55)d.marks.push({s:d.s,x:d.x-1.48*exact.sin(d.angle),intensity:d.skid});
 }
 while(d.marks.length&&d.s-d.marks[0].s>85)d.marks.shift();
 if(!failed(d))d.s+=progress*dt;
}
