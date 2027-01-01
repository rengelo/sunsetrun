"use strict";

const $=q=>document.querySelector(q);
const canvas=$('#road'),painter=glPainter(canvas),ctx=painter||canvas.getContext('2d',{alpha:false});
const mirror=surface(640,136),glass=painter?painter.offscreen(mirror):mirror.getContext('2d',{alpha:false});
let width,height,horizon,focal,sky,sunset,mirrorSky,trees=[],rear=new Image(),sprites=new Map();
rear.src='assets/rear.png';
function surface(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
function gradient(g,y,h,colors){
 const grad=g.createLinearGradient(0,y,0,h);colors.forEach((s,i)=>grad.addColorStop(i/(colors.length-1),s));return grad;
}
function polygon(g,c,...p){
 g.fillStyle=c;g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.closePath();g.fill()
}
function rect(g,c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
function oval(g,c,x,y,w,h){g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill()}
// Static scenery is an immutable snapshot, not a live canvas whose backing
// store can be discarded between frames. Keep the paint routine as a fallback.
function sceneryLayer(w,h,paint){
 let bitmap=null;
 if(typeof OffscreenCanvas==='function'&&OffscreenCanvas.prototype.transferToImageBitmap){
   try{
     const layer=new OffscreenCanvas(w,h),pen=layer.getContext('2d',{willReadFrequently:true});
     paint(pen);
     if(!pen.isContextLost?.())bitmap=layer.transferToImageBitmap()
   }catch{ /* Direct drawing also works in browsers without bitmap transfer. */ }
 }
 return function draw(g,x,y,dw,dh){
   if(bitmap?.width){
     try{g.drawImage(bitmap,x,y,dw,dh);return}catch{bitmap=null}
   }
   g.save();g.translate(x,y);g.scale(dw/w,dh/h);paint(g);g.restore()
 }
}
function buildTree(n){
 return sceneryLayer(360,580,g=>{
 const lean=n%2?54:-31;
 g.translate(180,580);
 const bark='#221e2b';
 polygon(g,bark,-13,0,lean*.8,-245,lean-8,-423,lean+8,-423,lean*.8+17,-245,14,0);
 polygon(g,'#a2462d',10,0,lean*.8+12,-245,lean+7,-420,lean*.8+17,-245,14,0);
 g.translate(lean,-418);
 for(let i=0;i<14;i++){
   let flip=i%2?1:-1,l=68+48*(.5+.5*Math.sin(i*12+n)),a=.98-Math.floor(i/2)*.416;
   g.save();g.scale(flip,1);g.rotate(a);
   let col=['#282334','#352330','#1a1b29'][i%3];
   for(let j=0;j<20;j++){
     let t=j/20,x=t*l,y=l*(1.9*t*t-1.42*t),size=Math.sin(.2+t*2.9)*(18+7*Math.sin(i*j))+4;
     polygon(g,col,x,y-4,x+l/12,y-4+(.19*t-.071)*l,x+size*.66,y+size);
     polygon(g,col,x,y+1,x+l/12,y+(.19*t-.071)*l,x+size*.5,y-size*.34)
   }
   g.restore();
 }
 })
}
function resizeRoad(){
 // Without the graphics card every pixel costs processor time, so draw fewer.
 const scale=Math.min(1.5,devicePixelRatio,(painter?1900:1120)/innerWidth);
 width=canvas.width=Math.floor(innerWidth*scale);height=canvas.height=Math.floor((canvas.clientHeight||innerHeight)*scale);
 if(!painter)ctx.imageSmoothingQuality=glass.imageSmoothingQuality='medium'; // Distant trees stay soft, not speckled.
 horizon=height*.407;focal=Math.min(height*1.35,Math.max(height*.83,width*.83));
 const w=width,h=horizon,night=race?.night;
 const deep=Math.ceil(h+3),r=h*.25;
 // The sky picture repeats, mirrored, as the road turns. The sun stands behind it
 // at one fixed heading, so a turn never brings a second one into view.
 const glow=sceneryLayer(w,deep,g=>rect(g,gradient(g,0,h,['#326077','#947583','#fb7750','#ffa14c','#ffda7e']),0,0,w,h+4));
 const sun=sceneryLayer(Math.ceil(r*5),deep,g=>{
 const halo=g.createRadialGradient(r*2.5,h*.65,r*.7,r*2.5,h*.65,r*2.5);
 halo.addColorStop(0,'#ffd95799');halo.addColorStop(1,'#ffb93300');rect(g,halo,0,0,r*5,h);
 oval(g,'#fff1a7',r*2.5,h*.65,r,r);
 });
 sunset=night?null:(g,pan,tall)=>{
   glow(g,0,0,w,tall);
   const x=w*.69-r*2.5-pan;
   if(x<w&&x>-r*5)sun(g,x,0,Math.ceil(r*5),tall)
 };
 sky=sceneryLayer(w,deep,g=>{
 if(night)return midnight(g,w,h,false);
 for(let i=0;i<26;i++){
  const x=(Math.sin(i*12.98)*.62+.5)*w,y=h*(.22+.56*(.5+.5*Math.sin(i*5)));
  polygon(g,'#feac7777',x,y,x+w*.084,y-h*.017,x+w*.12,y-h*.012,x+w*.27,y-h*.022,x+w*.09,y+h*.008);
 }
 for(let j=0;j<3;j++){
  g.beginPath();g.moveTo(0,h+4);
  for(let i=0;i<=180;i++){
   let u=i/180;
   let high=(.26+.2*Math.cos(u*6.28+.3)+.052*Math.sin(24*u+j*4)+.034*Math.cos(45*u+j)+.012*Math.sin(194*u+j));
   g.lineTo(u*w,h*(1.02-high*(1-j*.25)+j*.035));
  }
  g.lineTo(w,h+4);g.fillStyle=['#a55758','#6a4053','#3d3044'][j];g.fill();
 }
 });
 // The far horizon behind the driver faces away from the setting sun.
 mirrorSky=sceneryLayer(640,96,mg=>{
 if(night)return midnight(mg,640,96,true);
 rect(mg,gradient(mg,0,96,['#786e88','#e69683','#ffe1a3']),0,0,640,96);
 for(let layer=0;layer<3;layer++){
   mg.beginPath();mg.moveTo(0,96);
   for(let j=0;j<=160;j++){
     const u=j/160,t=u*Math.PI*2;
     mg.lineTo(j*4,63+layer*11+(13-3*layer)*Math.cos(2*t+layer)+4*Math.cos(7*t+layer)+1.2*Math.sin(36*t))
   }
   mg.lineTo(640,96);mg.fillStyle=['#a36b77','#745263','#473748'][layer];mg.fill()
 }
 });
 if(!trees.length)trees=[0,1,2].map(buildTree);
 if(race)prepareLandscape(race.track,night);
}
