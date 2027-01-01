"use strict";

function roadCamera(r,back=false){
 const a=r.you,w=back?mirror.width:width,h=back?mirror.height:height,road=r.track;
 const direction=back?-1:1;
 const zoom=back?w*.46:focal*(1-.116*clamp((a.v-12)/46,0,1));
 const angle=road?station(heading,a.s):0;
 const x0=(road?station(worldX,a.s):0)+a.x*Math.cos(angle);
 const z0=(road?station(worldZ,a.s):a.s)-a.x*Math.sin(angle);
 const heights=road?altitude:pierHeight;
 const height0=station(heights,a.s);
 const slope=road?grade(a.s):pierGrade(a.s);
 const bend=road?station(heading,a.s+clamp(7+a.v*.32,7,23))-angle:0;
 const orbit=angle+a.cam;
 const look=clamp(bend*.27-a.cam*.32,-.082,.082)*Math.min(1,w/h);
 const bearing=Math.asin(clamp(a.vy/Math.max(a.v,8),-.8,.8));
 const yaw=back?angle+bearing+a.angle:orbit+look,sy=Math.sin(yaw),cy=Math.cos(yaw);
 const eye=back?1.32:2.65+.07*a.pitch,dist=back?-1:eye*zoom/(h*.418);
 const cx=x0-dist*Math.sin(back?yaw:orbit),cz=z0-dist*Math.cos(back?yaw:orbit);
 const cameraY=height0+eye-slope*dist-(back&&road?a.x*curvature(a.s)*2.65:0);
 const hit=a.hit,shock=hit?hit.force*Math.max(0,1-hit.age/.38)**2:0;
 const shake=shock*Math.cos((hit?.age||0)*71)*h*.018+((a.bump?.0018:.00045)*Math.sin(a.s*1.35)+(a.off?.0062*Math.sin(a.s*1.35)+.0036*Math.sin(a.s*3.7+1):0))*Math.min(1,a.v/18)*h;
 const H=back?h*.39-zoom*(slope+.012*a.pitch):horizon+zoom*(slope+.012*a.pitch)+shake;
 function proj(s){
   const t=road?station(heading,s):0;
   const dx=(road?station(worldX,s):0)-cx,dz=(road?station(worldZ,s):s)-cz;
   return {s,u:dx*cy-dz*sy,z:direction*(dx*sy+dz*cy),y:cameraY-station(heights,s),
      rx:Math.cos(t-yaw),rz:direction*Math.sin(yaw-t),bank:road?curvature(s)*2.65:0};
 }
 function point(p,offset){
   const k=zoom/Math.max(.5,p.z+p.rz*offset);
   return {x:w*.5+(p.u+p.rx*offset)*k,y:H+(p.y+p.bank*offset)*k,k,s:p.s};
 }
 return {proj,point,H,zoom,yaw,dist,shock,cx,cz,cameraY,sy,cy,direction};
}
// Composite the rear view onto the same visible surface as the track.
// The body of the mirror is sized in drawing pixels, including its bezel.
function mirrorBounds(){
 const portrait=innerWidth<=innerHeight,compact=innerWidth<=600||portrait;
 // Leave the pause button and a gap outside the mirror on small phones.
 const room=portrait?Math.min(.70,.95-112/innerWidth):Math.min(.39,Math.max(.28,.92-352/innerWidth));
 const w=Math.min(width*room,height*(compact?.54:.73));
 const h=w*mirror.height/mirror.width;
 return {x:(width-w)*.5,y:height*(compact?.02:.026),w,h}
}
let mirrorArt=null;
function drawMirror(g){
 const {x,y,w,h}=mirrorBounds();
 const rim=h*.071,mid=x+w*.5;
 function surround(g,inset){
   const l=x+inset,t=y+inset,r=x+w-inset,b=y+h-inset;
   const rad=h*.16-inset*.44;
   g.beginPath();
   g.moveTo(l+rad,t);g.lineTo(r-rad,t);
   g.quadraticCurveTo(r,t,r,t+rad);
   g.lineTo(r-rim*.8,b-rad);g.quadraticCurveTo(r-rim,b,r-rim-rad,b);
   g.lineTo(l+rim+rad,b);g.quadraticCurveTo(l+rim,b,l+rim*.8,b-rad);
   g.lineTo(l,t+rad);g.quadraticCurveTo(l,t,l+rad,t);
   g.closePath()
 }
 // The frame, its soft shadow and the shine on the glass only change with the
 // window size, so keep them as two pictures.
 const key=width+'x'+height+':'+w,left=Math.floor(x-3*rim),wide=Math.ceil(w+6*rim),tall=Math.ceil(y+h+4*rim);
 if(mirrorArt?.key!==key)mirrorArt={key,frame:sceneryLayer(wide,tall,g=>{
   g.translate(-left,0);
   // Mirror stem, bright metal trim, dark rubber surround.
   rect(g,'#0c1017',mid-h*.081,0,h*.162,y+rim);
   rect(g,'#746963',mid-h*.056,0,h*.038,y+rim);
   g.shadowColor='#080a10b3';g.shadowBlur=rim;g.shadowOffsetY=rim*.7;
   surround(g,0);g.fillStyle=gradient(g,y,y+h,['#fff0cd','#bcaaa1','#494753','#32303b','#d5bba0']);g.fill();
   g.shadowBlur=0;g.shadowOffsetY=0;g.shadowColor='transparent';
   surround(g,rim*.24);g.fillStyle='#101119';g.fill()
 }),shine:sceneryLayer(wide,tall,g=>{
   g.translate(-left,0);
   const sheen=g.createLinearGradient(x,y,x+w,y+h);
   for(const [a,c] of [[0,'#ffffff00'],[.075,'#ffffff00'],[.076,'#ffffff15'],[.18,'#ffffff00'],[.84,'#ffffff00'],[1,'#00051926']])sheen.addColorStop(a,c);
   surround(g,rim);g.fillStyle=sheen;g.fill()
 })};
 g.save();
 g.globalAlpha=1;
 g.globalCompositeOperation='source-over';
 mirrorArt.frame(g,left,0,wide,tall);
 surround(g,rim);g.clip();
 g.drawImage(mirror,x+rim,y+rim,w-2*rim,h-2*rim);
 g.restore();
 mirrorArt.shine(g,left,0,wide,tall)
}
function refreshRoadGraphics(){
 trees=[];mirrorArt=null;landscapeArt.clear();reflections.clear();sprites.clear();
 if(race){resizeRoad();renderRoad(race)}
}
canvas.addEventListener('contextrestored',refreshRoadGraphics);
mirror.addEventListener('contextrestored',refreshRoadGraphics);
function renderRoad(r){
 drawScene(r,ctx,width,height,false);
 drawScene(r,glass,mirror.width,mirror.height,true);
 drawMirror(ctx);
 painter?.present()
}
