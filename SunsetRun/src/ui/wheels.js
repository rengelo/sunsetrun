"use strict";

// Garage wheels that turn while the car rolls in. The art shows each wheel at
// an angle, set deep inside its rim, so turning a crop of the picture would
// bend it. Here the tyre, rim and centre cap stay as painted. Only the spokes
// turn, on the tilted face they belong to, and the rim lip hides their ends.
//
// All numbers are pixels of the 1536 px wide car art, one row per body, front
// wheel first:
//  face [centre x, y, first spoke x, y, a quarter turn on x, y, hub offset x, y]
//  lip  [centre x, y, radius x, y] the opening in the rim
//  cap  [centre x, y, radius x, y] the centre cap
//  arch [y, x] the bodywork above a wheel that sits partly under it
//  copy the only spoke that shows completely, when it is not the first
// The Master De Luxe has smooth mirror caps. Turning does not change how they
// look, so it has no row.
const wheelFaces=[
 [{face:[798.1,376.5,53.8,-27.9,22.7,75.3,6.1,-.9],lip:[817.5,374.8,64.1,99.5],cap:[810,379,12.5,17]},
  {face:[1325.1,372,32.2,-33.9,17.1,62.6,2.4,-.2],lip:[1357.9,371.6,44.2,89.7],cap:[1334.5,371,8.5,15]}],
 [{face:[715.5,897.3,43.7,-39.6,22.9,59.5,4.1,-7.2],lip:[734,893.5,52,79.5],cap:[727,896,10,14.5]},
  {face:[1303.3,889.6,32.2,-24.5,19.5,53.6,6.6,1.5],lip:[1338.1,897.2,51.4,76],cap:[1315,894,9,13],arch:[867,1320],copy:1}],
 [{face:[791.2,380.7,50.7,-31.6,24.8,71.7,4.4,-4],lip:[814.3,380,67.3,93.3],cap:[804,380,12,17]},
  {face:[1312.4,354.1,33.5,-27.4,17.4,66.5,5.3,-.5],lip:[1347.4,359.3,51.9,88],cap:[1324,359.5,9.5,15.5]}],
 [{face:[831.6,370.4,54.2,-32.8,25.9,78.8,6.1,-4.1],lip:[853.9,367.6,67,101.3],cap:[845.5,371,12.5,18]},
  {face:[1329.6,348.8,38.5,-25.3,19.2,75.5,5.9,-.9],lip:[1362.2,350.4,51.3,97.5],cap:[1342.5,353,9.5,17.5]}],
 [{face:[770.9,390.5,49.3,-30.9,23.5,72,5.7,-2.4],lip:[794.9,388,64.4,93],cap:[783,392,11.5,17.5]},
  {face:[1295.9,376.9,31.6,-29.4,18.1,66.6,6.1,-1.8],lip:[1326.4,376.3,48.1,91.2],cap:[1308.5,380,9,17],arch:[301,1321]}]
];
const FACE=256,FIFTH=Math.PI*2/5;

function wheelTags(c){
 return (wheelFaces[models[c.id].body]||[]).map(({lip:[x,y,w,h]})=>{
   // Both compact cars share one sheet; .carArt shows one half of it.
   const top=(y-h)%512;
   return '<canvas class="wheelSpin" width="'+Math.ceil(w*2)+'" height="'+Math.ceil(h*2)+'" style="left:'+(x-w)/15.36+'%;top:'+top/5.12+'%;width:'+Math.ceil(w*2)/15.36+'%;height:'+Math.ceil(h*2)/5.12+'%"></canvas>'
 }).join('')
}

const inEllipse=([cx,cy,rx,ry],x,y,grow=0)=>((x-cx)/(rx+grow))**2+((y-cy)/(ry+grow))**2;

// Flatten the spokes seen in the art into a round, head-on picture of the face.
// Spokes half hidden by the rim borrow a copy of one that shows completely, and
// what the centre cap hides comes from the spokes on its other side.
function flattenFace(art,wheel){
 const [cx,cy,ax,ay,bx,by,hx,hy]=wheel.face,out=new Float32Array(FACE*FACE*3),dot=new Float32Array(3);
 const seen=(x,y)=>inEllipse(wheel.lip,x,y,-2.5)<1&&(!wheel.arch||y>wheel.arch[0]+2+.004*(x-wheel.arch[1])**2);
 const first=wheel.copy||0;
 for(let j=0;j<FACE;j++)for(let i=0;i<FACE;i++){
   const u=(i+.5)/FACE*2.2-1.1,v=(j+.5)/FACE*2.2-1.1,r=Math.hypot(u,v),at=(j*FACE+i)*3;
   const angle=Math.atan2(v,u),fifth=Math.round(angle/FIFTH),off=angle-fifth*FIFTH;
   // Past the spoke ends, and between them near the rim, the wheel is open.
   const solid=clamp((1.045-r)/.02,0,1)*Math.max(clamp((.86-r)/.06,0,1),clamp((.33-Math.abs(off))/.05,0,1));
   const lift=1-Math.min(r*r,1.1);
   let left=1;
   if(solid>0)for(const pick of [[first,1,1,first,first][(fifth+5)%5],1,0,2,3,4]){
     const a=off+pick*FIFTH,s=r*Math.cos(a),t=r*Math.sin(a);
     const x=cx+ax*s+bx*t+hx*lift,y=cy+ay*s+by*t+hy*lift;
     if(!seen(x,y))continue;
     const share=left*clamp((inEllipse(wheel.cap,x,y,1)-1)/.6,0,1);
     if(!share)continue;
     sample(art,x-art.x,y-art.y,dot);
     for(let k=0;k<3;k++)out[at+k]+=dot[k]*share;
     left-=share;
     if(left<.01)break
   }
   for(let k=0;k<3;k++)out[at+k]=(left<1?out[at+k]/(1-left):40)*solid+6*(1-solid)
 }
 return out
}
function sample(art,x,y,out){
 const {data,width,height}=art;
 x=clamp(x-.5,0,width-1.01);y=clamp(y-.5,0,height-1.01);
 const i=x|0,j=y|0,p=x-i,q=y-j,o=(j*width+i)*4,n=o+width*4;
 for(let k=0;k<3;k++)out[k]=(data[o+k]*(1-p)+data[o+4+k]*p)*(1-q)+(data[n+k]*(1-p)+data[n+4+k]*p)*q
}

// For each canvas pixel over the spokes, find its place on the flat face.
function wheelPixels(wheel,width,height){
 const [cx,cy,ax,ay,bx,by,hx,hy]=wheel.face,det=ax*by-ay*bx,list=[];
 const [lx,ly,rx,ry]=wheel.lip,soft=(limit,value,band)=>clamp((limit-value)/band,0,1);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   const x=lx-rx+i+.5,y=ly-ry+j+.5;
   let lift=0,u=0,v=0;
   for(let n=0;n<14;n++){
     const dx=x-cx-hx*lift,dy=y-cy-hy*lift;
     u=(by*dx-bx*dy)/det;v=(ax*dy-ay*dx)/det;
     lift=(lift+1-Math.min(u*u+v*v,1.1))/2
   }
   // On the near side the lip covers the painted spoke ends only while parked,
   // so darkness has to reach all the way out to it.
   const far=Math.hypot(u,v),near=u<-.5*far;
   if(near&&far>1.05){u*=1.05/far;v*=1.05/far}
   let a=(near?1:soft(1.045,far,.03))*soft(1,inEllipse(wheel.lip,x,y,-1),.04)*soft(-1,-inEllipse(wheel.cap,x,y),.12);
   if(wheel.arch)a*=soft(y,wheel.arch[0]+.004*(x-wheel.arch[1])**2,2);
   if(a>0)list.push((j*width+i)*4,u/2.2*FACE,v/2.2*FACE,a)
 }
 return new Float32Array(list)
}

function paintWheel(w,turn,blur){
 const {face,pixels,image}=w,out=image.data,n=1+Math.min(7,Math.ceil(blur/5));
 // The last degrees fade into the parked art, so nothing jumps as it stops.
 const show=Math.min(1,turn/8)*255,turns=[];
 for(let k=0;k<n;k++){const a=(turn+blur*k/n)*Math.PI/180;turns.push(Math.cos(a),Math.sin(a))}
 for(let p=0;p<pixels.length;p+=4){
   const o=pixels[p],u=pixels[p+1],v=pixels[p+2];
   let r=0,g=0,b=0;
   for(let k=0;k<n*2;k+=2){
     const x=u*turns[k]+v*turns[k+1]+FACE/2-.5,y=v*turns[k]-u*turns[k+1]+FACE/2-.5;
     const i=x|0,j=y|0,s=x-i,t=y-j,c=(j*FACE+i)*3,d=c+FACE*3;
     const e=(1-s)*(1-t),f=s*(1-t),h=(1-s)*t,m=s*t;
     r+=face[c]*e+face[c+3]*f+face[d]*h+face[d+3]*m;
     g+=face[c+1]*e+face[c+4]*f+face[d+1]*h+face[d+4]*m;
     b+=face[c+2]*e+face[c+5]*f+face[d+2]*h+face[d+5]*m
   }
   out[o]=r/n;out[o+1]=g/n;out[o+2]=b/n;out[o+3]=pixels[p+3]*show
 }
 w.g.putImageData(image,0,0)
}

// Follows --spin, which CSS runs from three turns to 0 along with the car.
async function rollWheels(box,c){
 const tags=[...box.querySelectorAll?.('.wheelSpin')||[]];
 if(!tags.length)return;
 const spin=tag=>parseFloat(getComputedStyle(tag).getPropertyValue('--spin'))||0;
 if(!spin(tags[0]))return;
 const url=getComputedStyle(tags[0].parentNode).backgroundImage.match(/url\("?(.*?)"?\)/)?.[1];
 if(!url)return;
 const sheet=new Image();sheet.src=url;
 try{await sheet.decode()}catch{return}
 const wheels=tags.map((tag,i)=>{
   const wheel=wheelFaces[models[c.id].body][i],[x,y,w,h]=wheel.lip,g=tag.getContext('2d');
   const part=document.createElement('canvas'),left=Math.floor(x-w),top=Math.floor(y-h);
   part.width=tag.width+2;part.height=tag.height+2;
   const pen=part.getContext('2d',{willReadFrequently:true});
   pen.drawImage(sheet,-left,-top);
   const art=pen.getImageData(0,0,part.width,part.height);
   return {g,face:flattenFace({data:art.data,width:part.width,height:part.height,x:left,y:top},wheel),pixels:wheelPixels(wheel,tag.width,tag.height),image:g.createImageData(tag.width,tag.height)}
 });
 let last=spin(tags[0]);
 (function step(){
   if(!tags[0].isConnected)return;
   const turn=spin(tags[0]);
   for(const w of wheels)paintWheel(w,turn,clamp((last-turn)*.7,0,36));
   last=turn;
   if(turn>0)requestAnimationFrame(step)
 })()
}
