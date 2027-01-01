"use strict";

// Start with the existing damage. Keep fractions between races, but display whole percentages.
function damagePercent(d){return Math.min(100,Math.floor(d.damage))}
function storeCondition(c,d){
 const points=damagePercent(d);
 c.health=100-points;
 const fraction=d.damage-points;
 if(fraction>0&&points<100)c.damageFraction=fraction;else delete c.damageFraction
}
function restoreBody(c){c.health=100;delete c.damageFraction}
function failed(d){
 if(!d.failure&&d.damage>=100)d.failure={cause:'Wrecked',speed:d.v,impact:d.damage,kind:'body'};
 if(d.failure?.kind==='body')d.damage=100;
 return !!d.failure
}
function damageCar(d,amount,cause,speed=d.v){
 if(failed(d)||amount<=0)return;
 d.damage+=amount;
 if(d.damage>=100||catastrophic(amount,speed)){
   d.damage=100;d.failure={cause,speed,impact:amount,kind:'body'}
 }
}
function hitCar(d,closing,side,cause,speed=d.v){
 const blow=(1.1*exact.pow(closing,1.67)+.12*speed*closing+speed*.10)*(d.c.stripped?1.55:1);
 if(closing<.25&&speed<2)return;
 d.hit={age:0,side,rail:cause==='Guardrail',speed,force:clamp(blow/85,.09,1)};
 d.bump=.48;
 // The body takes half the blow. Sound and shake keep its full force.
 damageCar(d,blow*.5,cause,speed);
}
function powerShift(d,step,throttle){
 const old=d.gear;
 shift(d,step);
 if(d.gear===old)return;
 if(d.gear>old&&d.rpm>=5550&&d.rpm<6370)d.cut*=.68;
 if(failed(d)||throttle<.65||d.rpm<3500)return;
 d.stress+=throttle*(.105+.14*clamp((d.rpm-3500)/2800,0,1));
 if(d.stress>=1)d.failure={kind:'box',cause:'Transmission failure',speed:d.v};
}
function catastrophic(impact,speed){return impact>=160||(speed>=57&&impact>=50)}
function estimateDamage(c,f){
 const past=c.repairs||0,stockValue=models[c.id].price;
 const scrap=c.salvage?0:Math.round(resale(c)*.23);
 if(f.kind!=='body')return {cost:f.kind==='box'?95:210,scrap,total:false};
 const total=past>=3||f.impact>=160||f.speed>=57;
 const cost=Math.round((65+.035*stockValue+.151*square(f.speed)+.46*f.impact)*(1+.18*past));
 return {cost,scrap,total};
}
function contact(a,b){
 const side=a.x>b.x?1:-1;
 if(Math.abs(a.s-b.s)>3.85){
   const front=a.s>b.s?a:b,back=front===a?b:a;
   const closing=Math.max(0,back.v-front.v);
   if(closing>0&&!back.contact){
     hitCar(back,closing*.73,0,'Front impact');
     hitCar(front,closing*.56,0,'Rear impact',back.v);
     front.contact=back.contact=.45;
     front.v=Math.min(86,front.v+.18*closing);
     back.v=Math.max(0,front.v-.25*closing-.5);
   }
   back.s=Math.max(0,front.s-4.26);
 }else{
   const closing=Math.max(0,(b.vy-a.vy)*side),mid=(a.x+b.x)*.5;
   a.x=mid+side*.985;b.x=mid-side*.985;
   if(closing<=0)return;
   const massA=a.spec.kg/(a.spec.kg+b.spec.kg),kick=closing*1.52;
   a.vy+=side*kick*(1-massA);b.vy-=side*kick*massA;
   if(a.contact||closing<.45)return;
   a.contact=b.contact=.48;
   for(const [d,sign] of [[a,side],[b,-side]]){
     hitCar(d,closing*.8,-sign,'Side impact');
     d.yaw+=sign*Math.min(.55,closing*.09);
     d.v*=1-clamp(.014*closing,0,.12);
   }
   if(!b.retaliate&&!b.cooldown&&b.v>12){b.retaliate=1.1;b.cooldown=4}
 }
}
