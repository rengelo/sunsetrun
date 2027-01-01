"use strict";

// Sparks off the guardrail, thrown back from the side of the car that scrapes it.
// Each spark's path follows from its number and the age of the hit, so a frame
// needs no memory of the last one. Distances are metres from the car.
const sparkSpeed=17.88; // 40 mph in m/s.
const sparkColors=[[.16,'#fffbe0'],[.42,'#ffe07a'],[.72,'#ff9a2e'],[1,'#e8481c']];
function railSparks(g,d,x,y,k,w,H,zoom){
 const h=d.hit;
 if(!h?.rail||h.speed<=sparkSpeed)return;
 // A wreck stops the picture at the blow, so show the shower already in the air.
 const age=d.failure?Math.max(h.age,.13):h.age;
 if(age>1)return;
 const heat=clamp((h.speed-sparkSpeed)/28,0,1),side=h.side,distance=zoom/k;
 const scrape=.16+.24*heat,count=Math.round(110+190*heat);
 const roll=n=>{const v=Math.sin(n*12.9898+h.speed*7.13)*43758.5453;return v-Math.floor(v)};
 // Straight behind the car everything shrinks toward the same vanishing point.
 const place=(side,up,back)=>{
   const near=distance-back;
   if(near<1.1)return null;
   const scale=zoom/near,ratio=scale/k;
   return [w*.5+(x-w*.5)*ratio+side*scale,H+(y-H)*ratio-up*scale,scale]
 };
 g.save();
 const glare=Math.max(0,1-age/(scrape+.12));
 if(glare>0){
   const at=place(side*1.05,.55,.3),flicker=.72+.28*Math.sin(age*190);
   if(at)bloom44(g,at[0],at[1],at[2]*(.9+1.5*heat)*flicker,'#ffb347',glare*.9)
 }
 g.globalCompositeOperation='lighter';
 for(let i=0;i<count;i++){
   const born=scrape*roll(i)**1.5,life=.22+.5*roll(i+.37),t=age-born;
   if(t<=0||t>=life)continue;
   const out=-side*(6.6*roll(i+.11)**2-.5),rise=.6+6.4*roll(i+.53),drift=h.speed*(.1+.38*roll(i+.71)),from=1.7*roll(i+.29)-.4;
   const spot=t=>{
     let up=.3+.45*roll(i+.83)+rise*t-4.9*t*t;
     if(up<0)up=Math.abs(up)*.3; // A short hop off the road.
     return place(side*1.05+out*t,up,from+drift*t)
   };
   const head=spot(t),tail=spot(Math.max(0,t-.034));
   if(!head||!tail)continue;
   const old=t/life,dx=head[0]-tail[0],dy=head[1]-tail[1],long=Math.hypot(dx,dy)||1;
   const thick=Math.max(.7,head[2]*(.011+.013*roll(i+.91)))*(1-.45*old),nx=-dy/long*thick,ny=dx/long*thick;
   g.globalAlpha=Math.min(1,1.9*(1-old));
   polygon(g,sparkColors.find(c=>old<=c[0])[1],head[0]+nx,head[1]+ny,head[0]+dx/long*thick,head[1]+dy/long*thick,head[0]-nx,head[1]-ny,tail[0],tail[1])
 }
 g.restore()
}
