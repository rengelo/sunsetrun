"use strict";

// Four nested ovals make one soft shadow. Paint them once and stamp the result.
const shadowStamps=new Map(),shadowReach=[1.32,1.57];
function shadowStamp(alpha){
 if(!shadowStamps.has(alpha))shadowStamps.set(alpha,sceneryLayer(128,64,g=>{
   g.globalAlpha=alpha*.53;
   for(let j=0;j<4;j++)oval(g,'#07040b',64,32,64*(.81+.16*j)/shadowReach[0],32*(.55+.33*j)/shadowReach[1])
 }));
 return shadowStamps.get(alpha)
}
// Keep visual rotation out of the replay state. Distance divided by the
// tire radius gives the angle rolled, including during the finish rollout.
function wheelRotation(view,d){
 if(view.driver!==d){
   view.driver=d;
   view.wheels={s:d.s,front:0,rear:0}
 }
 const wheels=view.wheels,radius=d.c.id===7?.35:.379;
 const step=(d.s-wheels.s)/radius;
 wheels.s=d.s;
 wheels.front+=step;
 if(d.hand<=.6)wheels.rear+=step;
 return wheels
}
function chaseCar(g,d,x,y,w,self,viewAngle,distance=13.8){
 const view=carViews[self?0:1];
 if(!loadPaint(d.c,view,self)){
   const alternate=sprite(d.c);
   if(alternate)g.drawImage(alternate,x-w*.5,y-w*.65,w,w*.65);
   return
 }
 // Reduce raster work with distance. Even distant cars use the full mesh.
 const direct=g.direct===true;
 let frameBuffer=view.buffer;
 const res=self?clamp(Math.round(w*1.28/16)*16,224,384):w<52?64:w<96?112:w<136?160:w<180?208:w<224?256:w<264?304:352;
 if(!frameBuffer||!frameBuffer.mesh===direct||frameBuffer.res!==res||frameBuffer.master!==(d.c.id===7)){
   // Leave room above the roof at the minimum chase distance.
   const w=Math.ceil(res*2.7),h=Math.ceil(res*(d.c.id===7?1.16:1.08));
   frameBuffer=view.buffer={master:d.c.id===7,res,w,h,scale:res/2.1,floor:res*(d.c.id===7?.97:.915)};
   // The graphics card fills in the panels itself. Otherwise do it pixel by pixel.
   if(direct)frameBuffer.mesh=[];
   else{
     const canvas=surface(w,h),buffer=canvas.getContext('2d',{willReadFrequently:true}),image=buffer.createImageData(w,h);
     Object.assign(frameBuffer,{canvas,buffer,image,pixels:image.data,z:new Float32Array(w*h)})
   }
 }
 const f=frameBuffer;
 const wheels=self?wheelRotation(view,d):null;
 const straight=Math.abs(viewAngle)<.003&&Math.abs(d.lock)<.003&&Math.abs(d.roll)<.02;
 const key=straight?view.art.id+':'+Math.round(d.pitch*20)+':'+Math.round(distance*4):null;
 const redraw=!straight||key!==f.key||direct&&!g.holds(f);
 if(redraw){
   if(direct)f.mesh.length=0;else{f.pixels.fill(0);f.z.fill(Infinity)}
   f.anchors=modelFrame(f,d,viewAngle,view.art,distance,wheels);
   f.key=key;
   // Straight ahead only the tread moves. Retain the panels and their
   // depth so the fenders still hide the upper part of each rolling tire.
   if(wheels&&straight){
     if(direct)f.bodyPanels=f.mesh.length;
     else{
       f.bodyDepth??=new Float32Array(f.z.length);
       f.bodyDepth.set(f.z)
     }
   }
 }
 if(redraw||wheels&&wheels.front!==f.spin){
   if(wheels){
     if(!redraw){
       if(direct)f.mesh.length=f.bodyPanels;
       else f.z.set(f.bodyDepth)
     }
     for(const {front,rings} of f.anchors.treads)playerTread(f,rings,front?wheels.front:wheels.rear);
     f.spin=wheels.front
   }
   if(direct)g.model(f)
 }
 // Only cache the mesh calculation. Restage its retained pixels on every
 // draw, including identical frames while waiting for the starting lights.
 if(f.buffer?.isContextLost?.()===true){
   f.canvas=surface(f.w,f.h);
   f.buffer=f.canvas.getContext('2d',{willReadFrequently:true})
 }
 // Upload only the columns the projected body can occupy. A straight
 // car uses less than half the canvas reserved for a broadside view.
 const half=Math.min(f.w/2,Math.ceil(res*(.59+1.24*Math.abs(Math.sin(viewAngle)))));
 const start=Math.floor(f.w/2-half),span=f.w-2*start;
 if(!direct)f.buffer.putImageData(f.image,0,0,start,0,span,f.h);
 const {center,lamps}=f.anchors;
 const ratio=w/res,left=x-f.w*ratio*.5,top=y-f.floor*ratio;
 g.save();
 for(const [xx,yy,rx,ry,alpha] of f.anchors.shadows){
   const reachX=rx*ratio*shadowReach[0],reachY=ry*ratio*shadowReach[1];
   shadowStamp(alpha)(g,left+xx*ratio-reachX,top+yy*ratio-reachY,2*reachX,2*reachY)
 }
 g.globalAlpha=1;
 g.imageSmoothingEnabled=true;
 const spot=[start,0,span,f.h,left+start*ratio,top,span*ratio,f.h*ratio];
 if(direct)g.drawModel(f,...spot);else g.drawImage(f.canvas,...spot);
 if(w>115&&d.c.id!==7){
   g.save();g.translate(left+center[0]*ratio,top+center[1]*ratio);
   g.rotate(Math.atan2(lamps[1][1]-lamps[0][1],lamps[1][0]-lamps[0][0]));
   g.fillStyle='#45220d';g.font='900 '+w*.039+'px Arial';g.textAlign='center';g.fillText('SUNSET',0,0,w*.135*Math.cos(viewAngle));g.restore()
 }
 if(d.brake||race?.night){
   if(!d.brake)g.globalAlpha*=.46;
   g.globalCompositeOperation='lighter';
   for(const p of lamps){
     const xx=left+p[0]*ratio,yy=top+p[1]*ratio;
     const radius=w*.145;
     glowStamp('tail',[[0,'#ff4014df'],[.4,'#ff1a0955'],[1,'#ff220000']])(g,xx-radius,yy-radius,2*radius,2*radius);
     oval(g,'#ff6319aa',xx,yy,w*((classics[models[d.c.id].body-2]?.span/900)||(models[d.c.id].body?.033:.102))*Math.cos(viewAngle),w*.018)
   }
 }
 g.restore()
}
function drawCar(d,x,y,w,self,bearing=0,distance=13.8){
 const headingOffset=self?d.cam:bearing;
 const limit=self?.74:1.26;
 const sight=clamp(d.angle+Math.asin(clamp(d.vy/Math.max(d.v,5),-.8,.8))-headingOffset,-limit,limit);
 chaseCar(ctx,d,x,y,w,self,sight,distance);
 if((d.skid>.42||d.off||!self&&d.slip>.06)&&d.v>1){
   const t0=d.s*.098,depth=w*.49;
   const rx=x-depth*1.33*Math.sin(sight);
   for(let i=0;i<10;i++){
     let t=(t0+i*.273)%1;
     ctx.globalAlpha=(1-t)*Math.min(.32,d.off?.29:d.skid*.31);
     oval(ctx,d.off?'#d2a071':'#efe2cf',rx+w*((i%2?.36:-.36)*(1+t*.39)+d.angle*t*.48),y-w*(.07-t*.14),w*(.036+.113*t),w*(.032+.072*t))
   }
   ctx.globalAlpha=1
 }
}
