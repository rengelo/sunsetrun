"use strict";

function drawScene(r,g,w,h,back){
 const a=r.you,b=r.cpu,hit=a.hit;
 const camera=roadCamera(r,back);
 const {proj,point,H,zoom,yaw,dist,shock}=camera;
 const beam=r.night&&!back?beamProjection(a,r.track,camera):null;
 // Clear the full sky with opaque paint even if an image source is unavailable.
 // The ground below covers the remainder of this frame.
 g.globalAlpha=1;g.globalCompositeOperation='source-over';
 rect(g,r.night?'#101c43':'#947583',0,0,w,Math.max(0,Math.ceil(H)+3));
 const pan=(yaw+(back?Math.PI:0))*zoom*.88;
 const tile=Math.floor(pan/w);
 if(!back)sunset?.(g,pan,H+3);
 for(let j=tile;j<=tile+1;j++){
  const flip=Math.abs(j)%2;g.save();g.translate(Math.round(j*w-pan)+flip*w,0);
  if(flip)g.scale(-1,1);
  (back?mirrorSky:sky)(g,0,0,w,H+3);g.restore()
 }
 if(!back&&r.night&&H>0){
   const mx=w*.73-pan,my=.44*H,mr=Math.min(h*.042,H*.095);
   if(mx>-5*mr&&mx<w+5*mr){
     bloom44(g,mx,my,mr*4.4,'#83bdff',.47);
     moon(g,mx,my,mr)
   }
 }
 const ground=gradient(g,H,h,r.night?['#18213b','#0e1933','#090e22']:['#a05a4a','#703a36','#301f29']);
 rect(g,ground,0,H,w,h-H);
 const poses=[],step=back?-2:2,first=Math.floor((a.s-dist)/step);
 // The strip is straight, so its road shows all the way to the horizon.
 for(let i=0;i<(back?77:r.track?163:430);i++){
   let p=proj((first+i)*step);
   // Cut the hidden end of a hairpin before it projects behind the camera.
   if(i>30&&(p.z<16||p.rx<-.45))break;
   poses.push(p)
 }
 const near=poses.length;
 if(!back&&!r.track){
   // Longer and longer steps carry it the rest of the way, and the last one
   // lies so far off that it meets the horizon exactly.
   for(let s=poses[near-1].s,gap=6;s+gap<3100;gap*=1.25)poses.push(proj(s+=gap));
   const last=poses.at(-1);
   poses.push({...last,s:last.s+30000,z:last.z+30000})
 }else if(!back&&near===163){
   // Around the bends it goes on as far as the trees do.
   const end=a.s+sceneryReach(r.track,back)[1];
   for(let s=poses[near-1].s,gap=6;s<end;gap=Math.min(18,gap*1.06)){
     const p=proj(s+=gap);
     if(p.z<16||p.rx<-.45)break;
     poses.push(p)
   }
 }

 const edge=r.track?11:stripGroundEdge;
 const terrain=terrainView(r.track,back,w,h,camera);
 terrain.paint(g,ground);
 // Only a real change of facing should split the surface or create a crest.
 const spans=[];let gap=false;
 for(let i=0;i<poses.length-1;i++){
   const p=poses[i],q=poses[i+1];
   const L=point(p,-7),R=point(p,7),U=point(q,-7),V=point(q,7);
   // Hills nearer than a far stretch of Cliff Road can hide it.
   if(r.track&&i>=near-1){
     const top=Math.min(U.y,V.y)-1;
     if(Math.max(L.x,R.x,U.x,V.x)<0||Math.min(L.x,R.x,U.x,V.x)>w||terrain.cover(q.z-4,Math.min(U.x,V.x),Math.max(U.x,V.x),top,top+2)===2){gap=true;continue}
   }
   const left=(R.x-L.x)*(L.y-U.y)-(R.y-L.y)*(L.x-U.x);
   const right=(V.x-U.x)*(R.y-V.y)-(V.y-U.y)*(R.x-V.x);
   const facing=(left>0?1:0)|(right>0?2:0);
   let run=spans[spans.length-1];
   if(!run||gap||facing!==run.facing||facing===1||facing===2){
     run={lo:i,hi:i+1,facing};spans.push(run);gap=false
   }else run.hi=i+1
 }
 const tint=gradient(g,H,h,r.night?['#343959','#1c223c','#151a30','#101525']:['#846263','#554551','#393541','#282731']);
 function lane(p,q,u,v,c){
   const A=point(p,u),B=point(p,v),C=point(q,v),D=point(q,u);
   let shapes=marks.get(c);if(!shapes)marks.set(c,shapes=[]);
   shapes.push(A.x,A.y+.8,B.x,B.y+.8,C.x,C.y,D.x,D.y)
 }
 // Markings of one color share a single fill.
 const marks=new Map();
 function paintMarks(){
   for(const [color,shapes] of marks)quads(g,color,shapes);
   marks.clear()
 }
 // One connected ribbon per surface avoids antialiasing gaps between slices.
 function ribbon(left,right,color,lo,hi){
   if(g.direct===true){
     const edges=[];
     for(let j=lo;j<=hi;j++){const a=point(poses[j],left),b=point(poses[j],right);edges.push(a.x,a.y,b.x,b.y)}
     return g.strip(color,edges)
   }
   g.beginPath();
   for(let j=lo;j<=hi;j++){
     const v=point(poses[j],left);
     if(j===lo)g.moveTo(v.x,v.y);else g.lineTo(v.x,v.y)
   }
   for(let j=hi;j>=lo;j--){
     const v=point(poses[j],right);g.lineTo(v.x,v.y)
   }
   g.closePath();g.fillStyle=color;g.fill()
 }
 for(let j=spans.length-1;j>=0;j--){
  const {lo,hi,facing}=spans[j];

  if(facing){
   // Close the ground beneath the ridge before painting the pavement.
   // Keep the fill local so a bend cannot hide a visible stretch alongside it.
   const lip=poses[hi],L=point(lip,-edge),R=point(lip,edge);
   const low=Math.max(H+1,L.y+1,R.y+1);
   if(R.x>L.x&&(hi<poses.length-1||Math.min(L.y,R.y)<H)){
     const bank=Math.max(1,Math.sqrt(Math.max(0,low-Math.min(L.y,R.y))*w)*.64);
     g.beginPath();g.moveTo(L.x-bank,low);
     g.bezierCurveTo(L.x-bank*.6,low,L.x-bank*.45,L.y,L.x,L.y);
     g.lineTo(R.x,R.y);
     g.bezierCurveTo(R.x+bank*.45,R.y,R.x+bank*.6,low,R.x+bank,low);
     g.closePath();g.fillStyle=ground;g.fill()
   }
   ribbon(-edge,edge,ground,lo,hi);
 ribbon(-railLine-.25,railLine+.25,r.night?'#1f2745':'#915643',lo,hi);
 ribbon(-6,6,r.night?'#822c33':'#bc4933',lo,hi);
 ribbon(-5.56,5.56,tint,lo,hi);
 if(beam)beams44(g,beam,poses,point,lo,hi,a.s);
 for(const side of [-1,1]){
   ribbon(5.22*side,5.38*side,'#ffe9b3',lo,hi);
   if(r.track&&lo>=near-1)continue; // Too far to see the tire marks.
   ribbon(1.5*side,1.97*side,'#1c1c2a22',lo,hi);
   ribbon(3.1*side,3.57*side,'#1c1c2a22',lo,hi)
 }
 if(r.track){ribbon(-.18,-.045,'#ffae46',lo,hi);ribbon(.045,.18,'#ffae46',lo,hi)}
 for(let i=hi-1;i>=lo;i--){
  if(i>=near-1)continue;
  let p=poses[i],q=poses[i+1],n=(first+i)*(back?-1:1);
  if(point(q,0).y>h*1.5)continue;
  for(let v of [-1,1]){
    if(n%4<2)lane(p,q,v*5.56,v*6,'#f7c484');
    if(i<58){
     const mark=Math.abs(Math.sin(n*1.96))*4.84+.27;
     lane(p,q,v*mark,v*(mark+.025),'#ffddac19')
    }
  }
  if(!r.track&&n%6<3)lane(p,q,-.085,.085,'#fff0c8');
  if(Math.abs(p.s-r.length)<2||p.s===4)for(let k=0;k<22;k++)lane(p,q,(k-11)*.48,(k-10)*.48,(k+n)%2?'#f8eaca':'#292332');
 }
 paintMarks();
 if(!back)for(const d of [a,b]){
   let prev=null;
   for(const mark of d.marks){
     if(mark.s<Math.max(poses[lo].s,a.s-dist+1)||mark.s>Math.min(poses[hi].s,a.s+260))continue;
     let p=proj(mark.s);
     p.u+=p.rx*mark.x;p.z+=p.rz*mark.x;p.y+=p.bank*mark.x;
     if(prev&&mark.s-prev.s<1.6){
       const alpha='#100e17'+(Math.round(clamp(mark.intensity*.56,0,1)*15)*17).toString(16).padStart(2,'0');
       for(let side of [-.7,.7])lane(prev,p,side-.106,side+.106,alpha);
     }
     prev=p;
   }
 }
 paintMarks();
  }
 }
 drawRoadObjects(r,g,w,h,back,camera,poses,near,first,terrain,ground);
 if(back){
   rect(g,'#719fc119',0,0,w,h);
   return
 }
 const carPos=point(proj(a.s),a.x),cx=carPos.x,cy=carPos.y,cw=2.1*carPos.k;
 drawCar(a,cx,cy,cw,true);
 railSparks(g,a,cx,cy,carPos.k,w,H,zoom);
 if(hit&&hit.age<.48&&!(hit.rail&&!a.failure)){
   const t=hit.age/.48,side=hit.side;
   g.save();
   if(!a.failure||a.failure.kind==='body'){
     g.globalAlpha=shock*.27;rect(g,'#ffab63',0,0,w,h);
     g.globalAlpha=hit.rail?0:1-t*t;
     for(let i=0;i<6+hit.force*29;i++){
       const sign=side||(i%2?1:-1),f=.16+Math.abs(Math.sin(i*28.3))*.75;
       const sx=cx+sign*cw*((side?.44:.21)+f*t*.69);
       const sy=cy-cw*(.15+Math.cos(i*13.9)*.06+Math.sin(i*3.1)*t*.51-t*t*.64);
       const length=cw*(.016+.066*f)*(1-t*.75);
       polygon(g,i%3?'#ffe899':'#ff8728',sx,sy,sx+sign*length,sy+length*(t*2-.5),sx,sy+Math.max(1,cw*.009));
     }
   }
   if(a.failure){
     for(let i=0;i<16;i++){
       const f=(t+i*.061)%1;
       g.globalAlpha=.27*(1-f);
       const size=cw*(.045+f*.23);
       oval(g,i%3?'#302f3c':'#b4a9a2',cx+cw*(.24*Math.sin(i*5)+.12*f),cy-cw*(.46+.76*f),size,size*.86);
     }
   }
   g.restore();
 }
}

function quads(g,color,p){
 g.fillStyle=color;g.beginPath();
 for(let i=0;i<p.length;i+=8){
   g.moveTo(p[i],p[i+1]);g.lineTo(p[i+2],p[i+3]);g.lineTo(p[i+4],p[i+5]);g.lineTo(p[i+6],p[i+7]);g.closePath()
 }
 g.fill()
}
// Collect one side's guardrail from far to near and draw it as a few shapes.
function railBatch(g,night){
 const posts=[],lower=[],upper=[],lamps=[[],[]];
 let left=Infinity,right=-Infinity,turn=0;
 function flush(){
   if(left===Infinity)return;
   if(posts.length)quads(g,'#281f2d',posts);
   if(lower.length)quads(g,night?'#303752':'#493843',lower);
   if(upper.length)quads(g,night?'#9eaed2':'#ffc177',upper);
   if(lamps[0].length)quads(g,'#fff4c4',lamps[0]);
   if(lamps[1].length)quads(g,'#ffc262',lamps[1]);
   for(const list of [posts,lower,upper,...lamps])list.length=0;
   left=Infinity;right=-Infinity;turn=0
 }
 // Two upright edges at a and b, cut off where the ground rises in front.
 function strip(list,a,top,bottom,b,top2,bottom2,cutA,cutB){
   if(top>=cutA&&top2>=cutB)return;
   list.push(a,Math.min(bottom,cutA),a,Math.min(top,cutA),b,Math.min(top2,cutB),b,Math.min(bottom2,cutB))
 }
 function add(item,terrain){
   const {depth,n,v,x,y,k,xx,yy,kk}=item;
   const cover=terrain.cover(depth-2,item.left,item.right,item.top,item.bottom);
   if(cover===2)return;
   // Where the rail doubles back it overlaps itself, so keep far before near.
   const side=Math.sign(xx-x);
   if(turn&&side&&side!==turn)flush();
   turn=side||turn;
   const wide=cover&&item.right-item.left>terrain.step*2;
   if(wide){flush();terrain.clip(g,item.left,item.right)}
   const near=cover&&!wide?terrain.ridgeAt(x):Infinity,far=cover&&!wide?terrain.ridgeAt(xx):Infinity;
   left=Math.min(left,item.left);right=Math.max(right,item.right);
   if(n%2===0)strip(posts,x,y-.85*k,y,x+.15*k,y-.85*k,y,near,near);
   strip(lower,x,y-.8*k,y-.45*k,xx,yy-.8*kk,yy-.45*kk,near,far);
   strip(upper,x,y-.89*k,y-.8*k,xx,yy-.89*kk,yy-.8*kk,near,far);
   if(night&&n%4===0){
     const top=y-.76*k,size=Math.max(1,.12*k);
     strip(lamps[v===1?1:0],x,top,top+size,x+Math.max(1,.17*k),top,top+size,near,near)
   }
   if(wide){flush();g.restore()}
 }
 return {add,flush,meets:(a,b)=>left<=b&&right>=a}
}

// Road surfaces stay connected. Composite upright objects, both guardrails,
// vehicles and distant scenery in one camera space, clipped by nearer ground.
function drawRoadObjects(r,g,w,h,back,camera,poses,near,first,terrain,ground){
 const {proj,point,zoom,yaw,H}=camera,a=r.you,b=r.cpu;
 const items=visibleLandscape(r,w,h,back,camera);
 function enqueue(depth,left,right,top,bottom,paint,margin=1){
   if(depth>.5&&left<=w&&right>=0)items.push({depth,left,right,top,bottom,paint,margin})
 }
 const rails=[railBatch(g,r.night),railBatch(g,r.night)];
 // Far guardrail and plants are smaller than a pixel. The road goes on without them.
 for(let i=0;i<Math.min(near-1,painter?230:162);i++){
   const p=poses[i],q=poses[i+1],n=(first+i)*(back?-1:1);
   for(const v of [-1,1]){
     const start=point(p,v*railLine),end=point(q,v*railLine);
     const {x,y,k}=start,xx=end.x,yy=end.y,kk=end.k;
     if(y>h*1.8&&yy>h*1.8)continue;
     const depth=(zoom/k+zoom/kk)*.5,left=Math.min(x,xx)-1,right=Math.max(x+.16*k,xx)+1;
     if(depth>.5&&left<=w&&right>=0)items.push({rail:rails[v===1?1:0],depth,left,right,n,v,x,y,k,xx,yy,kk,
       top:Math.min(y-.89*k,yy-.89*kk),bottom:Math.max(y,yy)})
   }
 }
 // Trees, poles and signs stand every 14 metres and reach much farther than the
 // guardrail. They grow from nothing in the distance, so none pops into view.
 const [full,reach]=sceneryReach(r.track,back),way=back?-1:1;
 for(let j=Math.ceil(poses[0].s*way/14)*way,s;(s=j*14,(s-a.s)*way<reach);j+=way){
   const p=proj(s),grow=Math.min(1,(reach-(s-a.s)*way)/(reach-full));
   // Nothing here is taller or stands farther out than 25 metres.
   if(p.z>40&&Math.abs(p.u)-25>p.z*w*.5/zoom+25)continue;
   // Past a hairpin the course can lead back beside the camera.
   if((s-a.s)*way>50&&p.z<16)continue;
   for(const v of [-1,1]){
     const board=!back&&v===1&&s>=0&&s%280===70;
     if(board){
       const sign=point(p,signOffset);
       enqueue(zoom/sign.k,sign.x-sign.k,sign.x+sign.k,sign.y-2.7*sign.k,sign.y,
         ()=>speedBoard(g,{...sign,k:sign.k*grow},r.limit??roadLimit(r.track),r.night))
     }
     if(!(board&&r.track))queueScenery(p,j,v,r,camera,g,back,enqueue,grow)
   }
 }
 const from=poses[0].s,to=poses.at(-1).s;
 if(!back&&from<=r.length&&to>r.length){
   const gate=proj(r.length),left=point(gate,-railLine),right=point(gate,railLine),mid=point(gate,0);
   enqueue(gate.z,left.x,right.x+right.k,Math.min(left.y-6*left.k,right.y-6*right.k)-1,Math.max(left.y,right.y),()=>{
     for(const t of [left,right])rect(g,'#231e28',t.x,t.y-6*t.k,.26*t.k,t.k*6);
     polygon(g,'#181821',left.x,left.y-6*left.k,right.x,right.y-6*right.k,right.x,right.y-4.52*right.k,left.x,left.y-4.52*left.k);
     g.textAlign='center';g.font=mid.k*1.18+'px Impact, sans-serif';g.fillStyle='#ffcb5c';g.fillText('FINISH',mid.x,mid.y-mid.k*4.77)
   })
 }
 if(back){
   const patrol=r.patrol;
   if(patrol?.mode==='chase'){
     const s=a.s-Math.max(6,patrol.gap),unit=point(proj(s),clamp(a.x*.72,-3.6,3.6));
     if(s<=from&&s>to)enqueue(zoom/unit.k,unit.x-4*unit.k,unit.x+4*unit.k,-Infinity,unit.y,
       ()=>patrolCar(g,unit,patrol.age),3)
   }
   const direction=b.angle+Math.asin(clamp(b.vy/Math.max(8,b.v),-.8,.8));
   const nose=b.s+1.85*Math.cos(direction);
   if(b.s<a.s-1.6&&nose<=from&&nose>to){
     const pos=point(proj(nose),b.x+Math.sin(direction)*1.85);
     enqueue(zoom/pos.k,pos.x-4*pos.k,pos.x+4*pos.k,-Infinity,pos.y,()=>{
       const view=yaw-(r.track?station(heading,b.s):0)-direction;
       reflectedCar(g,b,pos,view,r.night);
       if(r.night)headlights44(g,pos.x,pos.y,2.1*pos.k,mirrorLamps(b,mirrorAngle(view,pos.x)))
     },3)
   }
 }else if(b.s>=from&&b.s<to){
   // The car model turns around its middle, so place the middle on the road. Placing the
   // rear there instead pushes a car alongside out of its lane.
   const pos=point(proj(b.s),b.x),pivot=2.23,mid=point(proj(b.s+pivot),b.x);
   const reach=clamp(zoom/mid.k-pivot,6,320),size=2.1*mid.k*(reach+pivot)/reach;
   const floor=mid.y+size/2.1*2.48*pivot/(reach+pivot);
   if(pos.y<h*6)enqueue(zoom/pos.k,mid.x-1.5*size,mid.x+1.5*size,-Infinity,Math.max(pos.y,floor)+size*.3,()=>{
     const sightline=yaw+Math.atan2(mid.x-w*.5,zoom);
     const roadHeading=r.track?station(heading,b.s):0;
     drawCar(b,mid.x,floor,size,false,sightline-roadHeading,reach);
     railSparks(g,b,pos.x,pos.y,pos.k,w,H,zoom)
   },4)
 }
 items.sort((a,b)=>b.depth-a.depth);
 for(const item of items){
   if(item.rail){item.rail.add(item,terrain);continue}
   let {left,right,top,bottom,depth}=item;
   if(item.plot){
     const {x,y,width}=item;
     if(terrain.hidden(depth-1,x-width*.5,x+width*.5,y-width*.54))continue;
     left=x-width*.57;right=x+width*.57;top=y-width*.54;bottom=y+width*.12;depth-=1
   }else depth-=item.margin;
   const cover=terrain.cover(depth,left,right,top,bottom);
   if(cover===2)continue;
   // Farther guardrail waits to be drawn together, until something overlaps it.
   for(const rail of rails)if(rail.meets(left,right))rail.flush();
   if(cover)terrain.clip(g,left,right);
   if(item.plot)drawLandscapeItem(r,g,item,ground);else item.paint();
   if(cover)g.restore()
 }
 for(const rail of rails)rail.flush()
}
