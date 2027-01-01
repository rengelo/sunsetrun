"use strict";

// Distances from the centreline in metres. The race stops the middle of a car at 6.65,
// so the rail stands half a car's width farther out, where its side meets the steel.
const railLine=7.85, signOffset=railLine+.9;
// The strip's slopes must support
// the whole row of bushes, including the outermost crown.
const palmOffset=railLine+1, shrubOffset=8, shrubDrift=3, shrubCount=6, shrubSpacing=.55, shrubRadius=.8;
const stripGroundEdge=Math.ceil(palmOffset+shrubOffset+shrubDrift+(shrubCount-1)*shrubSpacing+shrubRadius);

// Small shrubs are stamped from a picture, which is far cheaper than an outline.
const shrubColors=['#4c3033','#3b2932'],shrubStamps=[];
function shrub(g,odd,x,y,rx,ry){
 if(rx>24)return oval(g,shrubColors[odd],x,y,rx,ry);
 const large=rx>7,n=odd+(large?2:0),size=large?48:14;
 shrubStamps[n]??=sceneryLayer(size+2,size+2,pen=>oval(pen,shrubColors[odd],size/2+1,size/2+1,size/2,size/2));
 const fx=rx*(size+2)/size,fy=ry*(size+2)/size;
 shrubStamps[n](g,x-fx,y-fy,2*fx,2*fy)
}
// Full size up to the first distance, gone at the second, in metres.
function sceneryReach(track,back){
 if(back)return [90,painter?290:200];
 return track?painter?[400,700]:[250,500]:painter?[700,1300]:[320,800]
}
function queueScenery(stationPose,j,side,r,camera,g,back,enqueue,grow=1){
 const {point,zoom,H,cameraY}=camera,s=stationPose.s;
 function root(offset){
   const p=point(stationPose,offset);
   const angle=r.track?station(heading,s):0;
   const x=r.track?station(worldX,s)+Math.cos(angle)*offset:offset;
   const z=r.track?station(worldZ,s)-Math.sin(angle)*offset:s;
   p.y=H+(cameraY-terrainHeight(r.track,x,z))*p.k;
   p.depth=zoom/p.k;p.k*=grow;
   return p
 }
 if(j%5===0){
   const {x,y,k,depth}=root(side*(palmOffset+1.2));
   enqueue(depth,x-1.1*k,x+1.3*k,y-7.8*k,y,()=>{
     rect(g,'#23202c',x,y-k*7.7,.18*k,7.7*k);rect(g,'#29202b',x-1.1*k,y-k*7,2.4*k,.16*k);
     rect(g,'#f28a51',x,y-7.7*k,k*.04,k*7.7)
   })
 }else if((j+side)%3===0||j%4===0){
   const {x,y,k,depth}=root(side*palmOffset),h=(8+Math.sin(j*23+side)*2.8)*k;
   enqueue(depth,x-h*.31,x+h*.31,y-h,y+.1*k,()=>{
     oval(g,'#0e0b204d',x,y,.64*k,.09*k);
     trees[Math.abs(j)%3](g,x-h*.31,y-h,h*.62,h)
   })
 }else if(shrubRadius*zoom*grow>stationPose.z*.7){ // Else too small to see.
   const offset=side*(palmOffset+shrubOffset+shrubDrift*Math.sin(j*9));
   // One row stands side by side at nearly one depth, so it is one object.
   const row=[];let depth=Infinity,left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
   for(let i=0;i<shrubCount;i++){
     const {x,y,k,depth:away}=root(offset+i*shrubSpacing),radius=k*(.53+.25*Math.cos(j+i)),wide=k*shrubRadius;
     if(x+wide<0||x-wide>g.canvas.width)continue;
     row.push([i%2,x,y-radius*.89,wide,radius,away]);
     depth=Math.min(depth,away);left=Math.min(left,x-wide);right=Math.max(right,x+wide);
     top=Math.min(top,y-radius*1.89);bottom=Math.max(bottom,y+radius*.11)
   }
   if(row.length)enqueue(depth,left,right,top,bottom,()=>{
     row.sort((a,b)=>b[5]-a[5]);
     for(const [odd,x,y,rx,ry] of row)shrub(g,odd,x,y,rx,ry)
   })
 }
 if(!back&&r.track&&Math.abs(curvature(s))>.002&&side*curvature(s)<0){
   const post=point(stationPose,side*signOffset),{x:a,y}=post,z=post.k*grow;
   enqueue(zoom/post.k,a-.64*z,a+.64*z,y-2.3*z,y,()=>{
     rect(g,'#241822',a,y-z*2,z*.09,z*2);rect(g,'#ffbf35',a-.64*z,y-2.25*z,1.28*z,1.23*z);
     polygon(g,'#201e23',a+side*z*.52,y-2.19*z,a+side*z*.04,y-2.19*z,a-side*z*.5,y-1.63*z,a+side*z*.04,y-1.09*z,a+side*z*.52,y-1.09*z,a,y-1.63*z)
   })
 }
}
// Sample a fixed centreline in world metres. Each track station has its own
// right vector, so the two sides of a curve have different depths and radii.
const heading=[0],worldX=[0],worldZ=[0],altitude=[0],pierHeight=[0];
// Include the braking area and the full camera horizon beyond Cliff Road.
for(let s=1;s<=3150;s++){
 const dh=curvature(s-.5),mid=heading[s-1]+dh*.5;
 heading[s]=heading[s-1]+dh;
 worldX[s]=worldX[s-1]+Math.sin(mid);
 worldZ[s]=worldZ[s-1]+Math.cos(mid);
 altitude[s]=altitude[s-1]+grade(s-.5);
 pierHeight[s]=pierHeight[s-1]+pierGrade(s-.5);
}
function station(table,s){
 const n=Math.floor(s);
 if(n<0)return table===worldZ?s:0;
 if(n>=table.length-1)return table.at(-1)+(s-table.length+1)*(table.at(-1)-table.at(-2));
 return lerp(table[n],table[n+1],s-n)
}


// Build a continuous height field around the curved road. Project each grid
// sample onto the nearest road segment; flatten the banking past the shoulders.
// On Pier Strip the same height profile runs across the entire valley.
function cliffTerrain(){
 const cell=3,pad=96;
 const left=Math.floor(Math.min(...worldX)-pad),top=Math.floor(Math.min(...worldZ)-pad);
 const cols=Math.ceil((Math.max(...worldX)+pad-left)/cell)+1;
 const rows=Math.ceil((Math.max(...worldZ)+pad-top)/cell)+1;
 const field=new Float32Array(rows*cols),nearest=new Float32Array(rows*cols).fill(Infinity);
 for(let s=0;s+5<worldX.length;s+=5){
   const x0=worldX[s],z0=worldZ[s],dx=worldX[s+5]-x0,dz=worldZ[s+5]-z0;
   const len2=dx*dx+dz*dz,bank=curvature(s+2.5)*2.65;
   const col=Math.floor((x0-left)/cell),row=Math.floor((z0-top)/cell);
   for(let j=row-29;j<=row+29;j++)for(let i=col-29;i<=col+29;i++){
     const x=left+i*cell-x0,z=top+j*cell-z0,k=j*cols+i;
     const t=Math.max(0,Math.min(1,(x*dx+z*dz)/len2));
     const d2=(x-t*dx)**2+(z-t*dz)**2;
     if(d2>=nearest[k]||d2>=80*80)continue;
     nearest[k]=d2;
     const side=(x*dz-z*dx)/5,d=Math.sqrt(d2);
     const level=altitude[s]+t*(altitude[s+5]-altitude[s]);
     const shoulder=bank*side*Math.min(1,Math.max(0,(24-d)/15));
     const f=Math.min(1,(80-d)/54);
     field[k]=(level-shoulder)*f*f*(3-2*f)
   }
 }
 return (x,z)=>{
   const u=(x-left)/cell,v=(z-top)/cell,i=Math.floor(u),j=Math.floor(v);
   if(i<0||j<0||i>=cols-1||j>=rows-1)return 0;
   const k=j*cols+i,t=u-i;
   const a=field[k]+t*(field[k+1]-field[k]);
   const b=field[k+cols]+t*(field[k+cols+1]-field[k+cols]);
   return a+(v-j)*(b-a)
 }
}
const cliffHeight=cliffTerrain();
function terrainHeight(track,x,z){
 if(track)return cliffHeight(x,z);
 const i=Math.floor(z);
 if(i<0)return 0;
 if(i>=pierHeight.length-1)return pierHeight.at(-1);
 return pierHeight[i]+(z-i)*(pierHeight[i+1]-pierHeight[i])
}

// For each line of sight record the highest ground encountered up to each
// depth. Distant trees and buildings then emerge over the crest roof first.
// Rows of ground lie 2, 5 and then 20 metres apart.
const rowDepth=row=>row<=50?row*2:row<=112?100+(row-50)*5:410+(row-112)*20;
const depthRow=depth=>depth<=100?depth*.5:depth<=410?50+(depth-100)*.2:112+(depth-410)*.05;
const terrainViews=[{},{}];
function terrainView(track,back,w,h,camera){
 const {cx,cz,sy,cy,direction,cameraY,zoom,H}=camera;
 const view=terrainViews[+back],columns=back?64:112,step=w/columns;
 const stride=columns+1,rows=back?90:track?127:157;
 // Both courses share this, so it has room for the longer view of the strip.
 const heights=view.heights??=new Float32Array(stride*158);
 heights.fill(h,0,stride);
 const dz=direction*cy,dx=direction*sy;
 for(let row=1;row<=rows;row++){
   const depth=rowDepth(row);
   const scale=zoom/depth,du=step/scale;
   let x=cx+depth*dx-w*.5*cy/scale,z=cz+depth*dz+w*.5*sy/scale;
   for(let i=0,k=row*stride;i<=columns;i++,k++,x+=cy*du,z-=sy*du){
     heights[k]=Math.min(heights[k-stride],H+(cameraY-terrainHeight(track,x,z))*scale)
   }
 }
 function paint(g,ground){
   if(g.direct===true){
     const edges=[];
     for(let i=0;i<=columns;i++)edges.push(i*step,Math.min(H,heights[rows*stride+i]),i*step,h);
     return g.strip(ground,edges)
   }
   g.beginPath();g.moveTo(0,h);
   for(let i=0;i<=columns;i++)g.lineTo(i*step,Math.min(H,heights[rows*stride+i]));
   g.lineTo(w,h);g.closePath();g.fillStyle=ground;g.fill()
 }
 // Where the ground nearer than this depth hides an object: 0 nowhere,
 // 1 in part, 2 everywhere. Clipping is slow, so do it only for part.
 let row0=0,part=0;
 const ridge=i=>{const a=heights[row0+i];return a+part*(heights[row0+i+stride]-a)+.35};
 function cover(depth,left,right,top,bottom){
   const row=Math.min(rows-1,depthRow(depth));
   if(row<2||right<0||left>w)return 0;
   row0=Math.floor(row)*stride;part=row-Math.floor(row);
   const lo=Math.max(0,Math.floor(left/step)),hi=Math.min(columns,Math.ceil(right/step));
   let cut=false,seen=false;
   for(let i=lo;i<=hi;i++){const y=ridge(i);if(y<bottom)cut=true;if(y+1>=top)seen=true}
   return !cut?0:seen?1:2
 }
 // Call these straight after cover, which picks the depth.
 function clip(g,left,right){
   const lo=Math.max(0,Math.floor(left/step)),hi=Math.min(columns,Math.ceil(right/step));
   let high=Infinity,low=-Infinity;
   for(let i=lo;i<=hi;i++){const y=ridge(i);high=Math.min(high,y);low=Math.max(low,y)}
   g.save();g.beginPath();
   // A level edge needs only a rectangle, which graphics cards clip cheaply.
   if(low-high<1)g.rect(lo*step,0,(hi-lo)*step,Math.max(0,Math.round((low+high)/2)));
   else{
     g.moveTo(lo*step,0);
     for(let i=lo;i<=hi;i++)g.lineTo(i*step,ridge(i));
     g.lineTo(hi*step,0);g.closePath()
   }
   g.clip()
 }
 function ridgeAt(x){
   const u=clamp(x/step,0,columns-.001),i=Math.floor(u),a=ridge(i);
   return a+(u-i)*(ridge(i+1)-a)
 }
 // Skip a sprite only if its entire rectangle is below nearer terrain.
 function hidden(depth,left,right,top){
   const row=Math.min(rows-1,Math.floor(depthRow(depth)));
   if(row<2)return false;
   const lo=Math.max(0,Math.floor(left/step)),hi=Math.min(columns,Math.ceil(right/step));
   for(let i=lo;i<=hi;i++)if(heights[row*stride+i]+1>=top)return false;
   return true
 }
 return {paint,cover,clip,ridgeAt,hidden,step}
}
