"use strict";

// Use a private seed for the artwork, independent of the race and replay.
let paperTile,roadTile;
function grainTile(w,h,strength,random){
 const tile=surface(w,h),g=tile.getContext('2d',{willReadFrequently:true});
 const image=g.createImageData(w,h),pixels=image.data;
 for(let i=0;i<pixels.length;i+=4){
   const t=random()-.5;
   if(t>0){pixels[i]=255;pixels[i+1]=233;pixels[i+2]=197}
   pixels[i+3]=Math.abs(t)*strength
 }
 g.putImageData(image,0,0);
 return tile
}

// The paper stays still even as the mountains pan and the horizon bobs.
function printGrain(g,w,h,night){
 if(!paperTile){
   paperTile=grainTile(512,512,13,raceRandom(627));
   paperTile.addEventListener('contextlost',()=>{paperTile=null})
 }
 g.globalAlpha=night?.55:1;
 for(let y=0;y<h;y+=512)for(let x=0;x<w;x+=512){
   const dx=Math.min(512,w-x),dy=Math.min(512,h-y);
   g.drawImage(paperTile,0,0,dx,dy,x,y,dx,dy)
 }
 g.globalAlpha=1
}

// One transparent 16 by 64 metre sheet includes the two dirt shoulders.
// The existing gradients, headlights and fresh tire tracks supply the lighting.
function makeRoadTile(){
 const random=raceRandom(621),tile=grainTile(1024,2048,34,random);
 const g=tile.getContext('2d');
 g.scale(64,32);g.translate(8,0);
 // Worn repairs with chipped edges and a few fine forks in the asphalt.
 for(let i=0;i<10;i++){
   const x=(random()-.5)*8,y=1+6*i+random()*3;
   const w=.38+random()*.81,h=.48+random()*1.5;
   g.beginPath();
   for(let j=0;j<28;j++){
     const a=j*Math.PI/14,r=.88+random()*.14;
     g.lineTo(x+w*r*Math.sign(Math.cos(a))*Math.sqrt(Math.abs(Math.cos(a))),
              y+h*r*Math.sign(Math.sin(a))*Math.sqrt(Math.abs(Math.sin(a))))
   }
   g.closePath();g.fillStyle=i%3?'#100f1c25':'#fac89c0e';g.fill();
 }
 function crack(x,y,dx,dy,n){
   g.beginPath();g.moveTo(x,y);
   for(let j=0;j<n;j++){
     x+=dx+random()*.16-.08;y+=dy+random()*.24-.12;
     if(Math.abs(x)>5.48)break;
     g.lineTo(x,y)
   }
   g.lineWidth=n>8?.027:.016;g.strokeStyle='#120e1c74';g.stroke()
 }
 for(let i=0;i<19;i++){
   const x=(random()-.5)*9,y=2+i*3.2;
   const slope=random()*.22-.11;
   crack(x,y,.10,slope,12);crack(x,y,-.09,random()*.2-.1,9);
   if(random()<.7)crack(x,y,slope,-.11,5)
 }
 // Two faded braking trails. Break up each tire print with lighter streaks.
 for(const [x,y,drift] of [[-2.9,8,.95],[2.25,39,-1.15]]){
   for(const side of [-1,1])for(let j=0;j<7;j++){
     g.beginPath();
     for(let k=0;k<=24;k++){
       const t=k/24;
       g.lineTo(x+side*.74+j*.026+drift*t*t,y+t*11)
     }
     const ink=g.createLinearGradient(0,y,0,y+11);
     ink.addColorStop(0,'#100d1c00');ink.addColorStop(.63,j%3?'#100d1c66':'#100d1c36');
     ink.addColorStop(1,'#100d1c00');g.strokeStyle=ink;g.lineWidth=.028;g.stroke()
   }
 }
 for(const side of [-1,1]){
   // Windblown dust gathers next to the kerb, with pebbles farther out.
   for(let j=0;j<180;j++){
     const x=side*(6.1+random()*.99),y=random()*64;
     oval(g,'#ffb96a0d',x,y,.09+random()*.29,.1+random()*.79)
   }
   for(let j=0;j<2800;j++){
     const x=side*(6.02+random()*1.93),y=random()*64,r=.008+random()**3*.048;
     oval(g,j%3?'#321e2847':'#ffd69963',x,y,r,r*.79)
   }
 }
 tile.addEventListener('contextlost',()=>{roadTile=null});
 return tile
}

// Plain Canvas has affine transforms only. Split a band into small triangles,
// mapping the source rectangle's opposite corners to the two right angles.
function canvasBand(g,tile,point,p,q,side,top,bottom){
 const step=p.z<16?2:p.z<32?4:8,sw=step*tile.width/16;
 const sy=top*tile.height,sh=(bottom-top)*tile.height;
 function triangle(a,b,c,sx,reverse){
   const k=reverse?-1:1;
   g.save();
   g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.lineTo(c.x,c.y);g.closePath();g.clip();
   g.transform(k*(b.x-a.x),k*(b.y-a.y),k*(c.x-a.x),k*(c.y-a.y),a.x,a.y);
   g.drawImage(tile,sx,sy,sw,sh,reverse?-1:0,reverse?-1:0,1,1);
   g.restore()
 }
 for(let x=-8;x<8;x+=step){
   const a=point(p,x*side),b=point(p,(x+step)*side),c=point(q,x*side),d=point(q,(x+step)*side);
   if(Math.min(a.x,b.x,c.x,d.x)>width||Math.max(a.x,b.x,c.x,d.x)<0)continue;
   const sx=(8+x)*tile.width/16;
   triangle(a,b,c,sx,false);
   triangle(d,c,b,sx,true)
 }
}

function roadWear(g,{point,zoom},poses,lo,hi,night){
 // At two metres per section the detail disappears within 64 m. The
 // software renderer can stop earlier, where its smaller image loses detail.
 const reach=g.direct===true?64:44;
 if(lo>=reach/2)return;
 roadTile??=makeRoadTile();
 for(let i=Math.min(hi,reach/2)-1;i>=lo;i--){
   const p=poses[i],q=poses[i+1],tile=Math.floor(p.s/64),side=tile%2?-1:1;
   const top=p.s/64-tile,bottom=q.s/64-tile;
   const a=point(p,-8*side),b=point(p,8*side),c=point(q,-8*side),d=point(q,8*side);
   if(Math.min(a.y,b.y,c.y,d.y)>height)continue;
   g.globalAlpha=(night?.48:1)*clamp(2*(reach-p.z)/reach,0,1);
   if(g.direct===true)g.roadBand(roadTile,a,b,c,d,top,bottom,zoom);
   else canvasBand(g,roadTile,point,p,q,side,top,bottom);
   // Small clumps stand upright, rooted to the same bank as the shoulder.
   for(const verge of [-1,1]){
     const random=raceRandom(p.s+471*verge);
     if(random()>.42)continue;
     const {x,y,k}=point(p,verge*(6.55+random()*1.14));
     if(x<-.2*k||x>width+.2*k||y>height+.2*k)continue;
     const size=(.07+random()*.12)*k;
     for(let j=-2;j<=2;j++){
       const base=x+j*.13*size;
       polygon(g,j%2?'#f7b755a1':'#4a352fab',base,y,base+j*.39*size,y-size*(.49+random()*.68),base+.16*size,y)
     }
   }
 }
 g.globalAlpha=1
}
