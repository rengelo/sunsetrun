"use strict";

// A wreck shatters the windshield across the whole window. The last race picture
// is copied once, cut into shards and covered in cracks, then stays still behind the result.
const windshield=$('#windshield');
const wreckPause=1.7; // Seconds of broken glass before the result appears.

function breakWindshield(r){
 const w=width,h=height,random=raceRandom(r.tick*7919+1),g=windshield.getContext('2d');
 windshield.width=w;windshield.height=h;
 const side=r.you.hit?.side||0,unit=Math.max(w,h)/1000;
 const x=w*(.5+.2*side+.05*(random()-.5)),y=h*(.4+.06*(random()-.5));
 g.fillStyle='#090a10';g.fillRect(0,0,w,h);
 wideView(g,w,h);
 const web=crackWeb(x,y,Math.hypot(w,h),random);
 for(const shard of web.shards)drawShard(g,shard,w,h,unit,random);
 // A second, smaller blow where a loose panel hit the glass.
 const across=side?-side:random()<.5?-1:1;
 const small=crackWeb(w*(.5+.32*across),h*(.24+.44*random()),h*.3,random,13);
 for(const line of small.lines)drawCrack(g,line,unit*.7,random,.62);
 for(const line of web.lines)drawCrack(g,line,unit,random,1);
 crushedGlass(g,x,y,unit,random);
 const shade=g.createRadialGradient(w*.5,h*.5,Math.min(w,h)*.35,w*.5,h*.5,Math.hypot(w,h)*.56);
 shade.addColorStop(0,'#05060c00');shade.addColorStop(1,'#05060cb8');
 g.fillStyle=shade;g.fillRect(0,0,w,h);
 windshield.style.setProperty?.('--hitX',100*x/w+'%');windshield.style.setProperty?.('--hitY',100*y/h+'%');
 windshield.className='breaking';windshield.hidden=false
}
function holdWindshield(){windshield.className='';windshield.hidden=false}
function clearWindshield(){windshield.hidden=true}
// Cracks run outward from the blow, joined by broken rings that widen with distance.
// The points between them are shared, so neighbouring shards meet without gaps.
function crackWeb(x,y,reach,random,spokes=32){
 const angles=[],grid=[],lines=[],shards=[],rings=[0];
 for(let i=0;i<spokes;i++)angles.push((i+.72*(random()-.5))*2*Math.PI/spokes);
 for(let r=reach*.017;r<reach;r*=1.4+.16*random())rings.push(r);
 rings.push(reach*1.3);
 for(const a of angles){
   let bend=0;
   grid.push(rings.map((r,j)=>{
     bend+=(random()-.5)*.1;
     const d=r*(j?1+.26*(random()-.5):0),t=a+bend;
     return [x+d*Math.cos(t),y+d*Math.sin(t)]
   }))
 }
 for(let i=0;i<spokes;i++){
   const a=grid[i],b=grid[(i+1)%spokes];
   lines.push({points:a,kind:'spoke'});
   for(let j=1;j<rings.length;j++){
     shards.push(j===1?[a[0],a[1],b[1]]:[a[j-1],a[j],b[j],b[j-1]]);
     // Rings break up further out.
     if(j<rings.length-1&&random()<1.12-.085*j)lines.push({points:[a[j],b[j]],kind:'ring'});
     if(j>2&&random()<.38)lines.push({points:[a[j-1],b[j]],kind:'hair'})
   }
 }
 return {lines,shards}
}
// A little larger than the window, so a shifted shard never shows the picture's edge.
function wideView(g,w,h){g.drawImage(canvas,-.012*w,-.012*h,1.024*w,1.024*h)}
// Each shard bends the view a little differently and catches its own light.
function drawShard(g,points,w,h,unit,random){
 const slip=unit*13,dx=(random()-.5)*slip,dy=(random()-.5)*slip,zoom=1+.022*random();
 const cx=points.reduce((s,p)=>s+p[0],0)/points.length,cy=points.reduce((s,p)=>s+p[1],0)/points.length;
 g.save();g.beginPath();
 points.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));
 g.closePath();g.clip();
 g.translate(cx+dx,cy+dy);g.scale(zoom,zoom);g.translate(-cx,-cy);
 wideView(g,w,h);
 g.setTransform(1,0,0,1,0,0);
 const light=random();
 g.fillStyle=light>.8?'rgba(255,240,214,'+(.06+.16*random())+')':'rgba(8,10,20,'+.3*light+')';
 g.fillRect(0,0,w,h);
 g.restore()
}
function drawCrack(g,{points,kind},unit,random,strength){
 const weight=kind==='spoke'?1:kind==='ring'?.72:.36;
 for(let i=1;i<points.length;i++){
   const [ax,ay]=points[i-1],[bx,by]=points[i],long=Math.hypot(bx-ax,by-ay);
   if(long<1)continue;
   const kink=(random()-.5)*long*.09,mx=(ax+bx)/2-(by-ay)/long*kink,my=(ay+by)/2+(bx-ax)/long*kink;
   const fade=strength*(.55+.45*random());
   // Dark gap, pale edge, and a thin glint along part of it.
   for(const [shift,thick,color] of [[1.1,2.3,'rgba(5,7,14,'+.62*fade+')'],[0,1.25,'rgba(222,236,240,'+.74*fade+')'],[-.5,.5,'rgba(255,255,255,'+.9*fade+')']]){
     g.strokeStyle=color;g.lineWidth=thick*weight*unit;
     g.beginPath();g.moveTo(ax+shift*unit,ay+shift*unit);g.lineTo(mx+shift*unit,my+shift*unit);g.lineTo(bx+shift*unit,by+shift*unit);g.stroke()
   }
 }
}
function crushedGlass(g,x,y,unit,random){
 const frost=g.createRadialGradient(x,y,0,x,y,unit*62);
 frost.addColorStop(0,'rgba(236,243,244,.8)');frost.addColorStop(.3,'rgba(214,226,230,.36)');frost.addColorStop(1,'rgba(200,215,222,0)');
 g.fillStyle=frost;g.fillRect(x-unit*62,y-unit*62,unit*124,unit*124);
 for(let i=0;i<420;i++){
   const a=random()*Math.PI*2,d=unit*78*random()**1.8,s=unit*(1+4.2*random()),px=x+d*Math.cos(a),py=y+d*Math.sin(a);
   g.fillStyle=random()<.3?'rgba(14,18,28,.55)':'rgba(240,247,248,'+(.25+.6*random())+')';
   g.beginPath();g.moveTo(px,py-s);g.lineTo(px+s*random(),py+s*.4);g.lineTo(px-s*random(),py+s*.7);g.closePath();g.fill()
 }
}
