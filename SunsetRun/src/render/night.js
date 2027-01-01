"use strict";

// Glows are painted once per color and stamped, so night costs no gradients.
const glowStamps=new Map();
function glowStamp(key,stops){
 if(!glowStamps.has(key))glowStamps.set(key,sceneryLayer(128,128,g=>{
   const glow=g.createRadialGradient(64,64,0,64,64,64);
   for(const [at,color] of stops)glow.addColorStop(at,color);
   rect(g,glow,0,0,128,128)
 }));
 return glowStamps.get(key)
}
function bloom44(g,x,y,r,color,alpha=1){
 if(r<.25)return;
 const stamp=glowStamp(color,[[0,color],[.24,color+'72'],[1,color+'00']]);
 g.save();g.globalCompositeOperation='lighter';g.globalAlpha=alpha;
 stamp(g,x-r,y-r,r*2,r*2);g.restore()
}
let moonStamp;
function moon(g,x,y,r){
 moonStamp??=sceneryLayer(128,128,pen=>{
   oval(pen,'#fffae7',64,64,60,60);
   for(let i=0;i<12;i++)oval(pen,'#869cc522',64+60*.64*Math.sin(2.8*i),64+60*.61*Math.cos(4*i),60*.16,60*.12)
 });
 const half=r*64/60;moonStamp(g,x-half,y-half,2*half,2*half)
}
function midnight(g,w,h,mirrorView){
 rect(g,gradient(g,0,h,['#03091e','#101c43','#303569','#815678','#e18a72']),0,0,w,h+4);
 for(let i=0;i<Math.floor(w*.28);i++){
   const x=(Math.sin(i*53.47)*.5+.5)*w,y=(Math.cos(2.07*i)*.5+.5)*h*.72;
   const size=i%12===0?1.5:.75;
   rect(g,i%3?'#d9ebffad':'#fff4cf',x,y,size,size)
 }
 for(let layer=0;layer<3;layer++){
   g.beginPath();g.moveTo(0,h+4);



   for(let j=0;j<=200;j++){
     let u=j/200,offset=mirrorView?2:0;
     const ridge=.697+.103*layer+.084*Math.sin(13*u+layer+offset)+.045*Math.cos(38*u+layer)+.017*Math.sin(115*u+offset)+.007*Math.cos(343*u);
     g.lineTo(u*w,h*ridge)
   }
   g.lineTo(w,h+4);g.fillStyle=['#342e59','#202343','#0f172e'][layer];g.fill();
 }
 for(let j=0;j<110;j++){
   const x=w*(.5+.496*Math.sin(j*13.9)),y=h*(.974+.012*Math.sin(6.11*j)+.01*Math.sin(j*19));
   if(j%8===0)bloom44(g,x,y,4,'#ffbb6c',.48);
   rect(g,j%6?'#ffbf81':'#a2deea',x,y,1.55,1)
 }
}
// Bake both cones once in perspective. A single additive draw replaces the
// overlapping translucent road polygons on every frame.
let beamTexture;
function makeBeamTexture(){
 const image=surface(512,256),g=image.getContext('2d',{willReadFrequently:true});
 const light=g.createLinearGradient(0,256,0,0);
 // Add to the blue night asphalt. Keep blue low so the reflected light
 // reads as warm ivory even where the two lamps overlap.
 light.addColorStop(0,'#ffcd5400');
 light.addColorStop(.18,'#ffce58dc');
 light.addColorStop(.52,'#ffdf75ff');
 light.addColorStop(.70,'#ffdd68ea');
 light.addColorStop(.96,'#ffd45b32');
 light.addColorStop(1,'#ffd45b00');
 g.globalCompositeOperation='lighter';
 // On a level road the projected edges are straight. Use a nominal camera
 // distance of 8 metres and express horizontal offsets in focal lengths.
 function edge(d,lamp,side,spread){
   return 256+760*(lamp*(.61+.022*d)+side*(.66+d*spread))/(8+d)
 }
 for(const lamp of [-1,1]){
   for(let j=0;j<14;j++){
     const spread=.035+.019*j;
     g.globalAlpha=.008+.00255*(13-j);
     polygon(g,light,edge(2,lamp,-1,spread),256,edge(104,lamp,-1,spread),0,
       edge(104,lamp,1,spread),0,edge(2,lamp,1,spread),256)
   }
 }
 image.addEventListener('contextlost',()=>{beamTexture=null});
 return image
}
function beamProjection(a,road,{proj,point,yaw,zoom,H}){
 const p=proj(a.s),origin=point(p,a.x);
 const bearing=Math.asin(clamp(a.vy/Math.max(a.v,5),-.8,.8));
 const angle=clamp((road?station(heading,a.s):0)+a.angle+bearing-yaw,-1.2,1.2);
 const dx=Math.sin(angle),dz=Math.cos(angle);
 const depth=zoom/origin.k;
 // Use the car's exact position, never a rounded road sample. Steering
 // and camera motion move both lamps together, even across a crest.
 function at(d){
   const f=d*dz/(depth+d*dz);
   const x=origin.x+f*(width*.5-origin.x)+zoom*d*dx/(depth+d*dz);
   const surface=proj(a.s+d);
   const y=H+(surface.y+surface.bank*a.x)*zoom/(depth+d*dz);
   return {x,y}
 }
 return {near:at(2),far:at(104),scale:zoom/760,bank:p.bank}
}
function beams44(g,beam,poses,point,lo,hi,s){
 if(poses[hi].s<=s||poses[lo].s>=s+104)return;
 while(poses[lo+1].s<=s)lo++;
 while(poses[hi-1].s>=s+104)hi--;
 const {near,far,scale,bank}=beam;
 if(near.y<=far.y)return;
 if(!beamTexture)beamTexture=makeBeamTexture();
 g.save();
 // Each visible stretch clips the light independently. A nearer hill
 // still covers the road and the beam behind it.
 g.beginPath();
 for(let i=lo;i<=hi;i++){
   const q=point(poses[i],-railLine);
   if(i===lo)g.moveTo(q.x,q.y);else g.lineTo(q.x,q.y)
 }
 for(let i=hi;i>=lo;i--){const q=point(poses[i],railLine);g.lineTo(q.x,q.y)}
 g.closePath();g.clip();
 g.globalCompositeOperation='lighter';
 g.transform(scale,bank*scale,(near.x-far.x)/256,(near.y-far.y)/256,far.x,far.y);
 g.drawImage(beamTexture,-256,0);
 g.restore()
}
function speedBoard(g,v,limit,night){
 const {x,y,k}=v;
 if(k<1||k>240)return;
 g.save();g.translate(x,y);g.scale(k,k);
 rect(g,'#727680',-.042,-2.16,.084,2.16);
 rect(g,'#101621',-.51,-2.64,1.02,1.39);rect(g,night?'#e7ebd8':'#fff6dc',-.48,-2.61,.96,1.33);
 g.textAlign='center';g.fillStyle='#101522';g.font='bold .196px Arial';
 g.fillText('SPEED',0,-2.36);g.fillText('LIMIT',0,-2.14);
 g.font='bold .75px Arial';g.fillText(String(limit),0,-1.43);g.restore()
}
// Lamps are offsets from the bumper in car widths, measured right and up.
// A pair can list its own two bright centres.
function headlights44(g,x,y,size,lamps=[[-.354,.292],[.354,.292]]){
 for(const [right,up,pair] of lamps){
   const xx=x+size*right,yy=y-size*up;
   bloom44(g,xx,yy,size*.45+4,'#ffda79',.92);
   if(pair)for(const [u,v] of pair)oval(g,'#fff8d5',x+size*u,y-size*v,Math.max(.7,size*.034),Math.max(.7,size*.036));
   else oval(g,'#fff8d5',xx,yy,Math.max(1,size*.064),Math.max(1,size*.041))
 }
}
function patrolCar(g,pos,age){
 const size=pos.k*2.15,x=pos.x,y=pos.y;
 g.save();g.translate(x,y);g.scale(size,size);
 oval(g,'#070d1abb',0,-.045,.58,.087);
 for(const side of [-1,1])rect(g,'#070b13',side*.398-.07,-.24,.14,.24);
 polygon(g,'#cbd1d7',-.49,-.25,-.365,-.59,-.31,-.64,.31,-.64,.365,-.59,.49,-.25);
 polygon(g,'#162436',-.39,-.413,-.322,-.584,.322,-.584,.39,-.413);
 polygon(g,'#080f20',-.5,-.35,-.397,-.435,.397,-.435,.5,-.35,.49,-.115,-.49,-.115);
 rect(g,'#c1d4de',-.497,-.188,.994,.055);rect(g,'#8796aa',-.498,-.364,.996,.016);
 for(let i=0;i<4;i++)rect(g,'#8895ad',-.212,-.33+i*.033,.424,.012);
 rect(g,'#fbedbd',-.084,-.174,.168,.077);
 rect(g,'#161925',-.255,-.67,.51,.035);
 for(const side of [-1,1]){
   const c=side===1?'#459cff':'#ff4342',on=side*Math.sin(age*9)>0;
   rect(g,on?'#ffffff':c,side*.174-.068,-.74,.136,.07)
 }
 g.restore();
 headlights44(g,x,y,size);
 for(const side of [-1,1]){
   const pulse=side*Math.sin(age*9)*.5+.5,col=side===1?'#3f90ff':'#ff262a';
   bloom44(g,x+size*.174*side,y-size*.72,9+size*.67,col,.26+.72*pulse)
 }
}
