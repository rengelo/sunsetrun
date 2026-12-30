"use strict";

function partEffect(c,g){
 if(c.p[g]===null)return 'Empty';
 const s=stats(c);
 return g<3?s.hp+' hp':g===3?Math.round(s.shift*1000)+' ms per shift':g===4?+s.grip.toFixed(3)+' g grip':(Math.min(s.stop,s.grip*9.81)/.3048).toFixed(2)+' ft/s² braking'
}
// Use the same car, wear, gearing and driving model as the workbench test.
function brakeDistance(c){
 const d=driver(c,0);
 d.v=26.8224;d.gear=2;
 for(let i=0;i<720&&d.v>0;i++)drive(d,1/120,0,1,0,true,false);
 return d.s/.3048
}
function drivingEffect(c,test,g){
 if(missingParts(test).length)return missingNotice(test);
 if(missingParts(c).length)return 'This fills the last empty slot. The car can run again.';
 const a=stats(c),b=stats(test);
 if(g<3){
   const hp=b.hp-a.hp;
   if(!hp)return 'At this condition, engine power and acceleration stay the same.';
   const difference=Math.round((Number(estimate(c)[1])-Number(estimate(test)[1]))*100);
   const power=(hp>0?'Adds ':'Costs you ')+Math.abs(hp)+' hp. ';
   return power+(difference?'Estimated Pier Strip time '+(difference>0?'drops':'rises')+' by '+(Math.abs(difference)/100).toFixed(2)+' s.':'The estimated Pier Strip time stays the same.')
 }
 if(g===3){
   const behavior=transmission(test).auto?'Shifts automatically. ':'Shift with E and Q. ';
   const ms=Math.round(a.shift*1000)-Math.round(b.shift*1000);
   if(ms===0)return behavior+'Shift time stays the same at this condition.';
   return behavior+(ms>0?'Saves '+ms+' ms per shift.':'Each shift takes '+Math.abs(ms)+' ms longer.')
 }
 if(g===4){
   const grip=Math.round(b.grip*1000)-Math.round(a.grip*1000);
   return grip>0?'More grip lets you carry more speed through corners and reduces wheelspin.':grip<0?'Less grip means more wheelspin and lower cornering speeds.':'At this condition, grip and cornering speed stay the same.'
 }
 const feetSaved=Math.round(brakeDistance(c)-brakeDistance(test));
 if(!feetSaved){
   if(b.stop>a.stop&&a.stop>=a.grip*9.81)return 'Your tires already limit hard braking. These brakes alone will not shorten a stop.';
   return 'Stopping distance from 60 mph stays about the same.'
 }
 return 'From 60 mph, expect to stop about '+Math.abs(feetSaved)+' ft '+(feetSaved>0?'sooner.':'farther down the road.')
}
function partPreview(c,p){
 if(!fits(p,c))return null;
 const test={...c,p:[...c.p],mount:[...(c.mount||[])]};
 replacePart(test,p.g,p);
 return {change:partEffect(c,p.g)+' → '+partEffect(test,p.g),effect:drivingEffect(c,test,p.g)}
}
function comparison(p){
 const c=current(),old=mounted(c,p.g),report=partPreview(c,p);
 const change=!p.q?'Worn out':report?report.change:'Does not fit this car';
 const effect=!p.q?'This part has no remaining performance benefit.':report?report.effect:['The engine determines how much power reaches the gearbox.','The intake affects engine power and acceleration.','The exhaust affects engine power and acceleration.','The gearbox sets the shift controls, ratios and shift time.','Tires affect cornering, wheelspin and braking.','Brakes affect how much road you need to stop.'][p.g];
 const storage=!report?'You can store this for a '+application(p)+'.':!p.q?'This part is worn out and cannot be fitted.':old?'Your '+partTitle(old)+' will go on the shelf.':'This fits the empty slot.';
 return '<div class="grid"><div class="paper ticket">'+engraving(p.g)+'<em>'+partNames[p.g]+' · '+application(p)+'</em><strong>'+partTitle(p)+'</strong>'+line('Condition',p.q+'%')+line('New retail',money(resaleBasis(p)))+'</div><div><small>Active car</small><h3>'+label(c)+'</h3>'+line('Fitted',old?partTitle(old)+' · '+old.q+'%':'Empty')+'<div class="partImpact"><b class="gold">'+change+'</b><p>'+effect+'</p></div><p class="note">'+storage+(p.g===4?' Tires cannot be resold.':'')+'</p></div></div>'
}
