"use strict";

// Each plot is tied to a course station and a lateral distance in metres.
// The same layout is used for both directions of view and both times of day.
const landscapeArt=new Map();
function landscapePlots(track){
 const end=routes[track][2],plots=[];
 function place(s,x,width,kind){
   // Leave the inside of a tight bend clear, even where it doubles back.
   if(track){
     const px=worldX[s]+Math.cos(heading[s])*x,pz=worldZ[s]-Math.sin(heading[s])*x;
     for(let i=0;i<=end+220;i+=8){
       if((px-worldX[i])**2+(pz-worldZ[i])**2<(width*.5+17)**2)return
     }
   }
   plots.push({s,x,width,kind})
 }
 for(const side of [-1,1]){
   for(let j=0,s=side<0?22:39;s<end+240;j++,s+=27+(j*13%19)){
     const offset=29+Math.round(7*Math.sin(2.4*j+side));
     place(s,side*offset,10+(j*7%9),track&&j%3===0?'rocks':j%2?'scrub':'agave');
     if(!track)place(s+13,side*(36+(j*11%9)),18+(j*7%10),j%3?'scrub':'palms');
   }
   const district=track?['pines','villa','rocks','village','pines','rocks','villa']:
     ['palms','warehouse','palms','court','palms','warehouse'];
   for(let j=0,s=side<0?65:108;s<end+270;j++,s+=64+(j*19%29)){
     const kind=district[(j+(side>0?1:0))%district.length];
     place(s,side*(49+(j*23%22)),kind==='rocks'?32:37+(j*7%12),kind)
   }
   for(let j=0,s=side<0?160:210;s<end+355;j++,s+=116+(j*37%54)){
     const portSide=side<0?j:j+1;
     const kind=track?['village','rocks','village','pines'][portSide%4]:portSide%2?'wharf':'town';
     place(s,side*(95+j*13%36),65+(j*17%20),kind)
   }
 }
 if(track){
   place(274,-79,45,'beacon');
   place(928,83,52,'beacon');
   place(1460,-69,44,'beacon');
   place(2020,80,54,'beacon')
 }else{
   place(115,-52,39,'motel');place(408,60,44,'tank');
   place(718,-62,41,'tank');place(1010,56,39,'motel')
 }
 return plots.sort((a,b)=>a.s-b.s)
}
const landscapes=[landscapePlots(0),landscapePlots(1)];
const landscapeKinds=landscapes.map(plots=>new Set(plots.map(p=>p.kind)));
// Each building in a cluster gets its own stable selection.
const buildingKinds=new Set(['villa','village','beacon','wharf','town','warehouse','court','motel','tank']);
function buildingPhase(plot){return Math.abs(plot.s*31+plot.x*17)%5}
function keepBuilding(phase,index){return (phase+index)%5===0}
function landscapeSprite(kind,night,phase=0){
 const key=kind+(night?'Night':'Day')+(buildingKinds.has(kind)?phase:'');
 if(!landscapeArt.has(key)){
   landscapeArt.set(key,sceneryLayer(400,240,pen=>paintLandscape(pen,kind,night,phase)))
 }
 return landscapeArt.get(key)
}
function prepareLandscape(track,night){
 for(const kind of landscapeKinds[track]){
   for(let phase=0;phase<(buildingKinds.has(kind)?5:1);phase++)landscapeSprite(kind,night,phase)
 }
}


function visibleLandscape(r,w,h,back,camera){
 const {proj,zoom,H,cameraY}=camera,visible=[];
 for(const plot of landscapes[r.track]){
   const p=proj(plot.s),depth=p.z+p.rz*plot.x;
   if(depth<=.5)continue;
   const scale=zoom/depth,x=w*.5+(p.u+p.rx*plot.x)*scale,width=plot.width*scale;
   if(x+width*.5<0||x-width*.5>w)continue;
   // Use world coordinates, even on bends where two stations face each other.
   const angle=r.track?station(heading,plot.s):0;
   const px=r.track?station(worldX,plot.s)+Math.cos(angle)*plot.x:plot.x;
   const pz=r.track?station(worldZ,plot.s)-Math.sin(angle)*plot.x:plot.s;
   // The distant landscape rolls below the horizon. Never fade solid art
   // or discard an entire district when its station crosses a draw limit.
   const drop=Math.max(0,depth-310)**2*.00052;
   const y=H+(cameraY-terrainHeight(r.track,px,pz)+drop)*scale;
   if(y-width*.54>h+12||y+width*.06< -3)continue;
   visible.push({plot,depth,x,y,width})
 }
 return visible.sort((a,b)=>b.depth-a.depth)
}

function drawLandscapeItem(r,g,item,ground){
 const {plot,x,y,width}=item;
 const sprite=landscapeSprite(plot.kind,r.night,buildingPhase(plot));
 g.globalAlpha=1;
 // A level footprint meets the hillside even across the width of a cluster.
 if(ground&&r.track)polygon(g,ground,x-width*.49,y-.5,x+width*.49,y-.5,x+width*.57,y+width*.12,x-width*.57,y+width*.12);
 sprite(g,x-width*.5,y-width*.54,width,width*.6)
}

function drawLandscape(r,g,w,h,back,camera,ground){
 for(const item of visibleLandscape(r,w,h,back,camera))drawLandscapeItem(r,g,item,ground)
}

// Small, reusable landscape paintings. All feet and shadows meet at y = 216.
function paintLandscape(g,kind,night,phase=0){
 const ink=night?'#10152c':'#352537',shade=night?'#192039':'#553545';
 const stone=night?'#2d3450':'#a55b4b',rim=night?'#48516b':'#eb935b';
 const stucco=night?'#363957':'#f6ae75',tile=night?'#443247':'#b94b38';
 const green=night?'#162438':'#384043',leaf=night?'#253348':'#73604c';
 const lamp=night?'#ffcf79':'#ffce87',glass=night?'#151d38':'#4a3644';
 const box=(c,...a)=>rect(g,c,...a),poly=(c,...a)=>polygon(g,c,...a);
 const dot=(c,...a)=>oval(g,c,...a);
 function line(c,x,y,u,v,size=2){
   g.strokeStyle=c;g.lineWidth=size;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
 }
 function glow(x,y,r){
   if(night){
     const halo=g.createRadialGradient(x,y,0,x,y,r);
     halo.addColorStop(0,'#ffb74c90');halo.addColorStop(1,'#ff812000');
     dot(halo,x,y,r,r)
   }
   dot(lamp,x,y,2.4,2.4)
 }
 function bush(x,y,r){
   for(let i=0;i<6;i++){
     const a=x+r*(i-2.5)*.49,b=y-r*(.28+.18*Math.sin(i*4+x));
     dot(i%2?green:ink,a,b,r*.63,r*(.42+.1*Math.cos(i+x)));
     dot(leaf,a-2,b-r*.32,r*.39,r*.13)
   }
 }
 function pine(x,y,h){
   box(ink,x-1,y-h,3,h);
   poly(green,x,y-h,x+h*.09,y-h*.45,x+h*.08,y-10,x,y-4,x-h*.09,y-12,x-h*.065,y-h*.68);
   poly(leaf,x,y-h,x-h*.04,y-h*.32,x-h*.07,y-14,x-h*.092,y-h*.58)
 }
 function palm(x,y,h,lean){
   const u=x+lean,v=y-h;
   poly(ink,x-3,y,u-2,v,u+2,v,x+4,y);
   line(stone,x-3,y,u-2,v,1.3);
   for(let j=0;j<12;j++){
     const dx=(j%2?1:-1)*h*(.24+.12*Math.cos(j*2.35)),dy=h*(j/29-.15);
     g.fillStyle=j%3?ink:green;g.beginPath();g.moveTo(u,v);
     g.quadraticCurveTo(u+dx*.7,v+dy*.5-h*.28,u+dx,v+dy);
     for(let k=9;k>0;k--){
       const t=k/10;
       g.lineTo(u+dx*t,v+dy*t-h*t*(1-t)*.36+(k%2?4:0))
     }
     g.fill()
   }
 }
 function windows(x,y,n,step,w,h){
   for(let j=0;j<n;j++){
     const lit=(j*7+Math.floor(x+y))%5<2;
     box(night&&lit?lamp:glass,x+j*step,y,w,h);
     if(w>6)box(shade,x+j*step+w*.5,y,1,h)
   }
 }
 function house(x,y,w,h){
   box(shade,x,y-h,w,h);box(stucco,x,y-h,w*.69,h);
   box(stone,x+w*.16,y-h-13,6,14);
   poly(tile,x-5,y-h+1,x+w*.16,y-h-13,x+w*.8,y-h-13,x+w+5,y-h+1);
   line(ink,x-4,y-h+2,x+w+4,y-h+2,3);
   windows(x+6,y-h+7,4,(w-8)/4,w*.11,h*.31);
   box(ink,x+w*.41,y-h*.49,w*.14,h*.49)
 }
 dot(night?'#060d206e':'#40243955',200,216,185,8);
 if(kind==='agave'||kind==='scrub'||kind==='rocks'){
   if(kind==='rocks'){
     for(const [x,w,h] of [[152,129,82],[220,96,58],[71,94,42],[302,66,34]]){
       poly(shade,x-w*.45,216,x-w*.35,216-h*.65,x,216-h,x+w*.4,216-h*.76,x+w*.64,216);
       poly(stone,x-w*.45,216,x-w*.35,216-h*.65,x,216-h,x+w*.14,216-h*.85,x-w*.08,210);
       poly(rim,x-w*.35,216-h*.65,x,216-h,x+w*.14,216-h*.85,x-w*.08,216-h*.8)
     }
   }
   for(let j=0;j<6;j++)bush(52+j*57,216,8+(j*19%17));
   if(kind==='agave')for(const [x,h] of [[100,39],[146,62],[278,46]]){
     for(let i=-5;i<=5;i++)poly(i%2?green:leaf,x-6,216,x+i*h*.19,216-h*(1-.027*i*i),x+6,216)
   }
   return
 }
 if(kind==='palms'||kind==='pines'){
   for(let i=0;i<8;i++){
     const x=58+i*40,h=67+(i*43)%87;
     if(kind==='palms')palm(x,216,h,14*Math.sin(i*3.6));else pine(x,216,h)
   }
 }else if(kind==='village'||kind==='villa'||kind==='beacon'){
   if(kind==='beacon'){
     poly(ink,48,216,102,188,198,181,292,190,356,216);
     poly(stucco,168,190,182,68,212,68,226,190);
     poly(shade,204,68,212,68,226,190,208,190);
     for(const y of [92,146])poly(tile,181-(y-68)*.11,y,213+(y-68)*.11,y,215+(y-68)*.11,y+17,179-(y-68)*.11,y+17);
     box(ink,172,64,50,7);box(ink,180,40,34,25);
     box(lamp,184,44,26,17);glow(197,52,36);
     poly(tile,175,40,197,24,219,40);line(ink,197,21,197,31,3);
     if(keepBuilding(phase,0))house(221,199,70,30);pine(131,207,82)
   }else{
     pine(62,216,86);pine(87,216,112);pine(331,216,86);
     if(kind==='village'){
       poly(shade,26,216,50,177,115,157,210,141,272,155,318,172,370,216);
       for(let i=0;i<5;i++)if(keepBuilding(phase,i))house(65+i*48,183-Math.sin(i*.8)*24,52,25+(i*11)%16);
       for(let i=0;i<4;i++)if(keepBuilding(phase,i+5))house(42+i*76,216,80,34+(i*13)%21)
     }else{
       if(keepBuilding(phase,0))house(116,216,169,74);
       if(keepBuilding(phase,1))house(81,216,107,39);
       if(keepBuilding(phase,2))house(223,216,92,44);pine(307,216,107)
     }
   }
 }else if(kind==='wharf'||kind==='town'){
   if(kind==='wharf'){
     for(const x of [114,252]){
       const y=x===114?52:78;
       line(ink,x,y,x,211,8);line(ink,x,140,x-33,211,7);line(ink,x,140,x+33,211,7);
       line(ink,x-43,y+50,x+96,y+9,6);line(shade,x,y,x+94,y+9);line(shade,x-40,y+50,x,y);
       box(stone,x-44,y+45,25,16);box(tile,x-10,y+30,30,19);
       line(ink,x+82,y+16,x+82,y+71);box(ink,x+79,y+69,6,6);glow(x,y,10)
     }
   }
   for(let i=0;i<12;i++){
     if(!keepBuilding(phase,i))continue;
     const x=26+i*29,h=kind==='town'?40+(i*37)%85:18+(i*19)%27;
     box(i%2?shade:stone,x,216-h,34,h);box(ink,x+24,216-h,10,h);box(shade,x+6,210-h,14,7);
     for(let y=222-h;y<211;y+=11)windows(x+4,y,3,7,4,5)
   }
 }else if(kind==='warehouse'){
   for(const x of [80,109]){
     box(shade,x,71,13,145);box(rim,x,71,3,145);box(ink,x-2,70,17,5);glow(x+6,68,9)
   }
   for(let j=0;j<4;j++){
     if(!keepBuilding(phase,j))continue;
     const x=52+j*72;
     box(stone,x,156,72,60);poly(shade,x,156,x+65,128,x+72,128,x+72,156);
     box(ink,x+12,177,49,39);windows(x+8,160,6,10,7,9)
   }
 }else{
   palm(328,216,137,12);palm(303,216,95,-5);
   if(keepBuilding(phase,0)){
     box(stone,54,164,258,52);box(stucco,54,170,237,46);
     box(tile,48,156,270,11);windows(61,177,10,23,15,24);
     box(ink,47,194,249,4);
   }
   if(kind==='tank'){
     for(const x of [119,186])line(ink,x,83,x,keepBuilding(phase,0)?178:216,6);
     for(const y of [95,130]){
       line(ink,119,y,186,y+35);line(ink,186,y,119,y+35)
     }
     box(shade,112,46,81,48);box(stone,115,46,47,48);
     poly(ink,103,46,152,24,203,46);box(ink,108,90,90,6);
     for(const y of [54,79])box(ink,112,y,81,3)
   }else if(kind==='motel'){
     line(ink,109,66,109,keepBuilding(phase,0)?171:216,8);
     poly(ink,42,61,173,77,165,124,53,117);poly('#17616a',46,65,169,80,162,120,56,114);
     g.fillStyle=night?'#ffce86':'#ffe6ad';g.font='bold 30px Arial';g.fillText('MOTEL',54,105);
     for(let i=0;i<7;i++)glow(61+i*15,110+i*.55,6);
     glow(151,57,14);line(lamp,151,42,151,72);line(lamp,140,57,162,57)
   }else palm(102,216,153,-15)
 }
 for(let i=0;i<8;i++)bush(39+i*46,216,7+(i*29)%14)
}
