"use strict";

// The reflection shows the front of the pursuing car, including its
// paint, grille and lights. All coordinates here are in car widths.
// Reuse the showroom artwork and the race car's profile. The mirror looks
// at the opposite end of the car, with the bumper as its projection origin.
const noseArt=new Image(),reflections=new Map();
if(typeof getComputedStyle==='function'){
 if(noseArt.addEventListener)noseArt.addEventListener('load',garagePanels,{once:true});
 const url=getComputedStyle($('#hero')).backgroundImage;
 if(url.startsWith('url('))noseArt.src=url.slice(4,-1).replace(/^["']|["']$/g,'')
}
let noseAtlas,flankAtlas;
const mirrorUnit=160,mirrorOrigin=102,mirrorFloor=130,mirrorSteps=80;
// The Stingray's four lamps rotate out of the nose at night. Each housing is
// a flat panel with two round lamps, in car widths: centre, half width, height.
const openLamps={x:.33,half:.118,low:.284,high:.391,gap:.0565,radius:.047,front:0,back:.10};
let lampSheet;
function lampAtlas(red,green,blue){
 if(lampSheet)return lampSheet;
 const {half,low,high,gap,radius}=openLamps,scale=250,sub=3;
 const width=Math.round(half*2*scale),rows=Math.round((high-low)*scale),data=new Uint8ClampedArray(width*rows*4);
 for(let y=0;y<rows;y++)for(let x=0;x<width;x++){
   const sum=[0,0,0];
   for(let i=0;i<sub*sub;i++){
     const u=(x+(i%sub+.5)/sub)/scale-half,v=(y+(Math.floor(i/sub)+.5)/sub)/scale-(high-low)/2;
     const r=Math.hypot(Math.abs(u)-gap,v)/radius;
     // Lens, chrome rim, shadow around the rim, then painted housing.
     const tone=r<.8?[255-26*r*r,252-30*r*r,232-34*r*r]:r<1?[186-60*v/radius,190-60*v/radius,196-60*v/radius]:
       r<1.1?[24,20,22]:[red*.8,green*.8,blue*.8];
     for(let l=0;l<3;l++)sum[l]+=tone[l]
   }
   const k=4*(y*width+x);
   for(let l=0;l<3;l++)data[k+l]=sum[l]/(sub*sub);
   data[k+3]=255
 }
 return lampSheet={width,data}
}
function frontMesh(f,classic,angle,front,side,stripped=false,detail=null,lit=false){
 const cos=Math.cos(angle),sin=Math.sin(angle);
 function V(x,h,z,u,v){
   const depth=6+z*cos-x*sin,k=6/depth;
   return [mirrorOrigin+mirrorUnit*(x*cos+z*sin)*k,mirrorFloor-mirrorUnit*(.63+(h-.63)*k),depth,u,v]
 }
 const enamel=4*((classic?772:245)*front.width+282);
 const paint=4*((classic?826:308)*side.width+780);
 function quad(a,b,c,d,tex=front,light=1,solid=tex===front?enamel:-1){
   panelTriangle(f,a,b,c,tex,light,solid);panelTriangle(f,c,d,a,tex,light,solid)
 }
 // Each contour rectifies one transverse strip of the showroom artwork.
 // Height, depth, half width, left and right UV, edge drop, wrap.
 const contours=classic?[
   [.082,.016,.478,44,960,637,962,0,.038],
   [.17,0,.50,52,895,648,894,0,.05],
   [.264,.045,.464,76,832,575,833,.003,.055],
   [.38,.052,.485,59,760,578,752,.003,.06],
   [.45,.094,.463,76,715,585,709,.024,.065],
   [.495,.71,.448,310,688,647,689,.012,0],
   [.504,.74,.404,509,669,930,690,.009,0],
   [.682,.95,.352,567,581,900,570,.031,.01],
   [.717,1.14,.322,642,557,890,550,.037,.006]
 ]:[
   [.116,.035,.465,68,413,642,414,0,.046],
   [.221,0,.50,28,349,671,349,0,.054],
   [.27,.018,.49,34,322,668,321,0,.054],
   [.405,.041,.485,39,229,639,225,.002,.048],
   [.426,.10,.464,68,205,604,205,.01,.036],
   [.472,.78,.453,199,168,659,168,.008,.01],
   [.482,.8,.391,558,147,981,165,.005,.01],
   [.646,1.10,.318,632,63,1003,46,.021,.005],
   [.671,1.29,.29,702,46,970,32,.024,0]
 ];
 if(detail===classics[3]){
   const rows=[[.085,.06,.41,137,394,494,395],[.159,0,.49,88,388,508,394],
     [.204,.03,.484,90,361,512,373],[.405,.075,.476,131,232,524,228],
     [.502,.125,.434,202,176,488,176],[.538,.65,.378,289,134,630,129],
     [.555,.78,.372,486,103,718,112],[.753,.97,.312,534,48,713,45],[.779,1.19,.281,562,32,710,24]];
   rows.forEach(([h,z,r,x,y,u,v],i)=>contours[i].splice(0,7,h,z,r,x*1536/1199,y*512/476,u*1536/1199,v*512/476))
 }else if(detail){
   const [a,y,b,bumper,base,glass,low,pillar,roof,high,right,top]=detail.grille;
   const U=u=>u*1536/1254,V=v=>(v-detail.nose[0])*512/(detail.nose[1]-detail.nose[0]);
   const rows=[[a+35,base-10,b-25,base-10],[a,bumper+16,b,bumper+16],[a,bumper,b,bumper],[a,y,b,y],[a+35,y-12,b-18,y-12],[a+130,low+19,b+55,low+19],[glass,low,pillar,low],[roof,high+5,right,top+7],[roof+40,high-5,right-12,top-5]];
   rows.forEach(([l,t,r,v],i)=>contours[i].splice(3,4,U(l),V(t),U(r),V(v)))
 }
 if(stripped)for(let i=0;i<2;i++){contours[i][1]=.09-i*.014;contours[i][2]-=.034}
 const rows=contours.map(([h,z,r,u1,v1,u2,v2,drop,wrap],i)=>Array.from({length:17},(_,j)=>{
   const a=j/16,t=2*a-1,edge=t**4;
   if(classic&&i<=5){
     const u=[340,337,320,320,338,497][i];
     return V(t*r,h-drop*edge,z+wrap*edge,u+(u1-u)*Math.abs(t),v1)
   }
   if(!classic&&!detail&&i>=4&&i<=5){
     const u=i===4?[68,224,304,346,448,604]:[200,318,384,425,545,741],q=[0,.30,.466,.534,.7,1];
     let n=1;while(a>q[n])n++;
     return V(t*r,h-drop*edge,z+wrap*edge,u[n-1]+(u[n]-u[n-1])*(a-q[n-1])/(q[n]-q[n-1]),v1)
   }
   const rise=i===8?(classic?12:5):i===7?(classic?14:7):0;
   return V(t*r,h-drop*edge,z+wrap*edge,u1+(u2-u1)*a,v1+(v2-v1)*a-rise*(1-t*t))
 }));
 for(let i=1;i<rows.length;i++)for(let j=1;j<=16;j++){
   const a=rows[i-1],b=rows[i];
   if(!classic&&!detail&&i===5){
     const mid=n=>{
       const p=a[n],q=b[n],v=[];
       for(let k=0;k<5;k++)v[k]=(p[k]+q[k])*.5;
       v[3]-=15;
       return v
     };
     const l=mid(j-1),r=mid(j);
     quad(a[j-1],a[j],r,l);quad(l,r,b[j],b[j-1])
   }else quad(a[j-1],a[j],b[j],b[j-1])
 }
 if(!classic&&!detail){
   quad(V(-.164,.454,.48,416,158),V(.164,.454,.48,617,158),
        V(.136,.51,.51,594,128),V(-.136,.51,.51,439,130))
 }
 if(lit&&detail===classics[1]){
   const {x,half,low,high,front:z0,back}=openLamps,tex=lampAtlas(...front.data.slice(enamel,enamel+3));
   const w=tex.width,h=tex.data.length/w/4;
   for(const sign of [-1,1]){
     const l=sign*x-half,r=sign*x+half;
     quad(V(l,low,z0,0,h),V(r,low,z0,w,h),V(r,high,z0,w,0),V(l,high,z0,0,0),tex,1,0);
     quad(V(l,high,z0,1,1),V(r,high,z0,1,1),V(r,high,back,1,1),V(l,high,back,1,1),tex,1.1,0);
     for(const e of [l,r])quad(V(e,low,z0,1,1),V(e,high,z0,1,1),V(e,high,back,1,1),V(e,low,back,1,1),tex,.7,0)
   }
 }
 // Tires and shadow under the front valance.
 const tread=(x,h,z)=>V(x,h,z,165+Math.abs(x)*108,classic?967+(.18-h)*115:428+(.18-h)*287);
 for(const sign of [-1,1]){
   const l=sign*.315,r=sign*.477;
   quad(tread(l+.013*sign,0,.34),tread(r-.014*sign,0,.34),tread(r,.033,.25),tread(l,.033,.25),front,.6);
   quad(tread(l,.033,.25),tread(r,.033,.25),tread(r,.23,.17),tread(l,.23,.17),front,.74)
 }
 quad(tread(-.41,.066,.24),tread(.41,.066,.24),tread(.41,.19,.2),tread(-.41,.19,.2),front,.28);
 // Use the same wheels, door panels, glass and roofline as the chase view.
 const y=classic?1005:500,top=classic?695:195;
 const P=(u,v,x=.472)=>V(x,(y-v)*.00149,(1490-u)*.00153,u,v);
 for(let u=40;u<1490;u+=50){
   quad(P(u,y),P(u+50,y),P(u+50,top),P(u,top),side,.96)
 }
 // The near fender meets the actual edge of the grille and hood.
 // Derive UVs from the contour height, independent of camera angle.
 const sideUV=(p,u,v)=>[...p.slice(0,3),u,v];
 const corner=i=>{
   const [h,z]=contours[i],drop=contours[i][7];
   const u=clamp(1490-z/.00153,970,1460),v=y-(h-drop)/.00149;
   return [sideUV(rows[i][16],u,v),P(Math.min(u,1350),Math.max(v,top))]
 };
 let prev=corner(0);
 for(let i=1;i<=6;i++){
   const next=corner(i);
   quad(prev[0],prev[1],next[1],next[0],side,.96,paint);
   prev=next
 }
 const belt=classic?1040:detail===classics[1]?886:967,pillar=classic?940:detail===classics[1]?726:855,roof=classic?552:463;
 const A=rows[6][16],B=rows[7][16],C=rows[8][16];
 const post=sideUV(A,belt,top),cap=sideUV(B,pillar,classic?572:92),peak=sideUV(C,pillar-90,classic?553:83);
 const end=P(roof,classic?578:99,.317),tail=P(300,top,.391);
 quad(post,cap,end,tail,side,1,paint);
 panelTriangle(f,cap,peak,end,side,1,paint);
 quad(post,tail,P(300,top+25),prev[1],side,1,paint);
 // Join the roof to the far windscreen edge and both rear pillars.
 const far=P(roof,classic?578:99,-.317);
 quad(peak,sideUV(rows[8][0],pillar-90,classic?553:83),far,end,side,.96,paint);
 quad(end,far,P(300,top,-.391),tail,side,.82,paint)
}
function frontSprite(c,angle,night=false){
 const lit=night&&models[c.id].body===3;
 const step=Math.round(Math.abs(angle)*mirrorSteps),k=c.id+':'+c.paint+(c.stripped?':bare':'')+(lit?':lit':'')+':'+step;
 if(reflections.has(k))return reflections.get(k);
 if(c.id===7){
   if(!coupe.naturalHeight)return null;
   const w=Math.ceil(mirrorOrigin+mirrorUnit*(.62+2.25*Math.sin(step/mirrorSteps))),h=156;
   const canvas=surface(w,h),g=canvas.getContext('2d',{willReadFrequently:true}),im=g.createImageData(w,h);
   const view=carViews[1];
   if(!loadPaint(c,view,false))return null;
   masterFrame({w,h,pixels:im.data,z:new Float32Array(w*h).fill(Infinity)},driver(c,0),step/mirrorSteps,view.art,12,true);
   g.putImageData(im,0,0);
   if(reflections.size>=120)reflections.delete(reflections.keys().next().value);
   reflections.set(k,canvas);return canvas
 }
 if(!noseArt.naturalWidth||!profileArt.naturalWidth)return null;
 const body=models[c.id].body,detail=classics[body-2];
 let nose,side;
 if(detail){
   nose=classicSheet(body,'front',c.stripped)?.atlas;side=classicSheet(body,'side',c.stripped)?.atlas
 }else{
   noseAtlas??=readAtlas(noseArt);flankAtlas??=readAtlas(profileArt);
   nose=c.stripped?bareSheet(noseArt)?.atlas:noseAtlas;
   side=c.stripped?bareSheet(profileArt)?.atlas:flankAtlas
 }
 if(!nose?.data||!side?.data)return null;
 const w=Math.ceil(mirrorOrigin+mirrorUnit*(.57+2.25*Math.sin(step/mirrorSteps))),h=144;
 const raw=surface(w,h),g=raw.getContext('2d',{willReadFrequently:true}),im=g.createImageData(w,h);
 frontMesh({w,h,pixels:im.data,z:new Float32Array(w*h).fill(Infinity)},body===1,step/mirrorSteps,nose,side,c.stripped,detail,lit);
 g.putImageData(im,0,0);
 const frame=surface(w,h),out=frame.getContext('2d',{willReadFrequently:true});
 out.filter=paintFilter(c);
 out.drawImage(raw,0,0);
 if(reflections.size>=120)reflections.delete(reflections.keys().next().value);
 reflections.set(k,frame);
 return frame
}
// The glass has a wide field of view. Keep the two cars' relative heading
// separate from lane offset, with only a small perspective cue at the edges.
function mirrorAngle(relativeHeading,x){
 const offset=(x-mirror.width*.5)/(mirror.width*.5);
 return clamp(relativeHeading-.085*Math.tanh(offset),-1.22,1.22)
}
// Lamp centres on the painted nose, in car widths: half spacing, height, depth.
// The Vandal and GTO have paired lamps, so use the middle of each pair. The
// Stingray uses its open housings, with a bright centre on each of the four lamps.
const noseLamps=[[.342,.343,.041],[.40,.367,.085],[.41,.35,.075],[openLamps.x,(openLamps.low+openLamps.high)/2,openLamps.front,openLamps.gap],[.417,.325,.065],[.238,.44,.152]];
// Project them exactly like the nose artwork, including its turn and roll.
function mirrorLamps(d,angle){
 const [half,height,depth,gap]=noseLamps[models[d.c.id].body];
 const step=Math.round(Math.abs(angle)*mirrorSteps),turn=step/mirrorSteps,flip=angle<0?-1:1;
 const co=Math.cos(turn),si=Math.sin(turn),roll=-d.roll*.035;
 const place=x=>{
   const k=6/(6+depth*co-x*si),right=flip*(x*co+depth*si)*k,up=.63+(height-.63)*k;
   return [right*Math.cos(roll)+up*Math.sin(roll),up*Math.cos(roll)-right*Math.sin(roll)]
 };
 return [-half,half].map(x=>gap?[...place(x),[place(x-gap),place(x+gap)]]:place(x))
}
function reflectedCar(g,d,p,view=0,night=false){
 const w=2.1*p.k;
 if(p.x<-w*2.7||p.x>mirror.width+w*2.7||w<2)return;
 const angle=mirrorAngle(view,p.x);
 const frame=frontSprite(d.c,angle,night);
 if(!frame)return;
 g.save();g.translate(p.x,p.y);g.rotate(-d.roll*.035);
 g.scale(angle<-.5/mirrorSteps?-w:w,w);
 const shift=.76*Math.sin(Math.abs(angle));
 oval(g,'#0b0913ad',shift,-.04,.55+shift,.078);
 g.drawImage(frame,-mirrorOrigin/mirrorUnit,-mirrorFloor/mirrorUnit,frame.width/mirrorUnit,frame.height/mirrorUnit);
 g.restore()
}
