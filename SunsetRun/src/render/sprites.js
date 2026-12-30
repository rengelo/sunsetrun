"use strict";

// With the chrome removed, the recessed mounting panel and its bolt holes show.
function exposedPanels(atlas,face,custom=null){
 const {width:w}=atlas,p=atlas.data;
 const panel=(x0,x1,y0,y1,curve,ends,holes,cut,plate)=>{
   for(let x=x0;x<=x1;x++){
     const a=(x-x0)/(x1-x0),edge=(2*a-1)**6;
     const top=Math.round(y0+curve*edge),base=Math.round(y1-ends*edge);
     const hole=holes.some(u=>Math.abs(x-u)<(face==='rear'&&y0<500?17:35));
     for(let y=top-(hole?(face==='rear'?50:37):0);y<=y1+(face==='front'?34:12);y++){
       const i=(y*w+x)*4;
       if(!p[i+3])continue;
       if(plate&&Math.abs(x-627)<=plate[0]&&y>=plate[1]&&y<=plate[2])continue;
       if(y<top){
         if(y0===320&&y<312||y0===379&&y<364)continue;
         const u=holes.find(t=>Math.abs(t-x)<36);const j=(y*w+u+(u<300?42:-42))*4;
         for(let l=0;l<3;l++)p[i+l]=p[j+l];
         continue
       }
       if(y>base){
         if(face==='front'&&x0>100&&y>y1+8)continue;
         if(face==='front'&&x0<100&&x>cut[1]&&p[i]>p[i+1]*1.6)continue;
         if(x<cut[0]||x>cut[1]||face==='front'&&x0<100&&x>350&&y>y1+33-ends*edge)p[i+3]=0;
         else if(!plate||y<plate[2]){const tone=face==='front'?Math.round(19-14*Math.min(1,(y-base)/23)):14;p[i]=tone;p[i+1]=tone-1;p[i+2]=tone}
         continue
       }
       const h=(y-top)/(base-top);
       let val=(.76+.22*Math.cos(a*11))*(h<.06?25:h<.1?148:115-64*h+33*Math.exp(-((h-.19)**2)*220));
       if(h>.81)val=h>.87?18:45;
       if(hole){
         const u=holes.find(t=>Math.abs(t-x)<36);
         const r=Math.hypot((u-x)/1.2,y-top-15);
         if(r<8)val=r<5?9:r<6?103:36
       }
       if(face==='front'&&x0<100){
         const dx=Math.abs(x-(x0+x1)/2);
         if(dx<118-26*h&&h>.24&&h<.79)val=(x%23<3||h>.69)?39:9;
         if(dx>201+17*h&&dx<273-12*h&&h>.27&&h<.71)val=h>.61?49:12
       }
       if(face==='rear'&&h>.38&&h<.75&&Math.abs(x-627)>277&&Math.abs(x-627)<348)val=h>.62?39:15;
       p[i]=val;p[i+1]=val*.115+6;p[i+2]=val*.09+6
     }
   }
 };
 if(custom){
   const [x0,x1,y0,y1]=custom;
   panel(x0,x1,y0,y1,-3,9,[],[x0+36,x1-30]);
   return atlas
 }
 if(face==='front'){
   panel(16,680,320,392,-4,26,[195,416],[125,661]);
   panel(26,654,891,945,-5,17,[166,421],[128,635]);
   panel(1470,1534,277,348,-3,4,[],[1471,1493]);
   panel(1464,1520,854,925,-4,4,[],[1464,1480])
 }else if(face==='rear'){
   panel(174,1080,379,482,1,16,[509,744],[214,1040],[77,431,510]);
   panel(171,1083,1063,1165,0,13,[425,822],[213,1041],[85,1089,1171])
 }else{
   panel(25,101,292,380,0,3,[],[67,101]);
   panel(1404,1510,332,414,4,3,[],[1404,1478]);
   panel(20,122,839,921,0,5,[],[72,122]);
   panel(1371,1520,857,937,0,3,[],[1371,1471])
 }
 return atlas
}
// Three production bodies share the projection rig. Align each picture to its
// own axles, windows, lamps and bumper before mapping it to the mesh.
const classics=[
 {side:[16,300,1022,1240,60,185,342,443],nose:[2,448],rims:[52.4,74.5,86,70],rear:[7,58,187,276,345,389,432,507,554,601],half:414,light:331,span:58,grille:[53,190,554,276,362,396,136,782,496,37,810,28]},
 {side:[15,325,1011,1243,469,590,730,840],nose:[449,862],rims:[55,72.7,87,68.6],rear:[596,629,748,883,927,963,969,1054,1092,1159],half:422,light:278,span:77,grille:[50,672,555,718,796,497,564,841,556,478,856,470]},
 {side:[4,310,1028,1250,871,992,1143,1240],nose:[865,1254],rims:[50.9,76.8,85.3,74.6],rear:[1161,1198,1324,1439,1496,1546,1591,1676,1716,1766],half:435,light:271,span:128,grille:[35,1010,523,1126,1194,385,972,742,459,889,767,886]}
,
 {side:[23,273,1024,1181,910,1044,1227,1312],nose:[0,476],rims:[50.2,76.4,82.5,69.1],rear:[478,511,597,686,752,800,837,861,880,930],half:290,light:338,span:21,grille:[82,211,520,355,424,473,108,735,528,23,728,9]}
];
const coupe=new Image();
const showroom=new Image(),tails=new Image(),flanks=new Image();
const sheets=new Map();
function classicSheet(id,face,bare=false){
 const key=id+face+bare;
 if(sheets.has(key))return sheets.get(key);
 const spec=classics[id-2],pic=id===5?coupe:face==='rear'?tails:face==='front'?showroom:flanks;
 if(!pic.naturalHeight)return null;
 const s=surface(face==='rear'?1254:1536,face==='rear'?615:512);
 const g=s.getContext('2d',{willReadFrequently:true});
 if(bare){
   g.drawImage(classicSheet(id,face).s,0,0)
 }else if(face==='front'){
   const [start,end]=spec.nose;
   g.drawImage(pic,0,start,pic.naturalWidth,end-start,0,0,s.width,s.height)
 }else if(face==='rear'){
   const y=[10,58,177,294,346,387,435,506,542,606],half=spec.half;
   for(let i=1;i<y.length;i++){
     g.drawImage(pic,(id===5?595:443)-half,spec.rear[i-1],2*half,spec.rear[i]-spec.rear[i-1],186,y[i-1],882,y[i]-y[i-1])
   }
 }else{
   const [left,rearAxle,frontAxle,right,top,belt,hub,bottom]=spec.side;
   const cols=[left,rearAxle,frontAxle,right],rows=[top,belt,hub,bottom];
   const u=[31,374,1221,1506],v=[57,200,384,502];
   for(let i=1;i<u.length;i++)for(let j=1;j<v.length;j++){
     g.drawImage(pic,cols[i-1],rows[j-1],cols[i]-cols[i-1],rows[j]-rows[j-1],u[i-1],v[j-1],u[i]-u[i-1],v[j]-v[j-1])
   }
 }
 if(id===5&&!bare){
   if(face==='rear')g.clearRect(420,570,410,45);
   if(face==='side'){g.clearRect(0,0,555,82);g.clearRect(889,0,647,82)}
 }
 const frame=g.getImageData(0,0,s.width,s.height);
 const atlas={width:s.width,data:frame.data};
 if(bare){
   if(face==='front'){
     const [a,,b,y,z]=spec.grille,scale=512/(spec.nose[1]-spec.nose[0]);
     exposedPanels(atlas,face,[Math.round(a*1536/pic.naturalWidth)-18,Math.round(b*1536/pic.naturalWidth)+18,Math.round((y-spec.nose[0])*scale),Math.round((z-spec.nose[0])*scale)-9])
   }else exposedPanels(atlas,face);
   g.putImageData(frame,0,0)
 }
 const value={s,atlas};sheets.set(key,value);return value
}
function showClassics(first=2,last=4){
 if(!document.documentElement?.style)return;
 for(let id=first;id<=last;id++)for(const bare of [false,true]){
   const sheet=classicSheet(id,'front',bare);
   if(sheet)document.documentElement.style.setProperty('--ride'+id+(bare?'bare':''),'url("'+sheet.s.toDataURL('image/webp',.94)+'")')
 }
}
showroom.onload=()=>showClassics();
coupe.onload=()=>showClassics(5,5);
coupe.src='assets/master.png';
showroom.src='assets/showroom.png';
tails.src='assets/tails.png';
flanks.src='assets/flanks.png';


const bareSheets=new Map();
function bareSheet(im){
 if(bareSheets.has(im))return bareSheets.get(im);
 if(!im.naturalWidth)return null;
 const s=surface(im.naturalWidth,im.naturalHeight),g=s.getContext('2d',{willReadFrequently:true});
 if(!g.getImageData)return null;
 g.drawImage(im,0,0);
 const frame=g.getImageData(0,0,s.width,s.height);
 if(!frame?.data)return null;
 const atlas=exposedPanels({width:s.width,data:frame.data},im===rear?'rear':im===noseArt?'front':'side');
 g.putImageData(frame,0,0);
 const result={atlas,s};bareSheets.set(im,result);return result
}
function garagePanels(){
 const body=bareSheet(noseArt);
 if(body?.s.toDataURL&&document.documentElement?.style)document.documentElement.style.setProperty('--bareCar','url("'+body.s.toDataURL()+'")')
}
function sprite(c){
 let id=models[c.id].body,k=id+':'+c.paint+(c.stripped?':bare':'');
 if(sprites.has(k))return sprites.get(k);
 if(!rear.naturalWidth)return null;
 let s=surface(620,410),g=s.getContext('2d',{willReadFrequently:true});
 if(id>=2){
   const sheet=classicSheet(id,'rear',c.stripped);
   if(!sheet)return null;
   g.filter=paintFilter(c);g.drawImage(sheet.s,164,3,927,606,0,0,620,410);
   sprites.set(k,s);return s
 }
 g.filter=paintFilter(c);
 g.drawImage(c.stripped?bareSheet(rear)?.s||rear:rear,164,id?611:3,927,id?645:606,0,0,620,410);
 if(c.paint){
  g.filter='none';
  for(let side of [-1,1]){
    let x=164+463+side*(id?382:275),y=id?947:345,ww=id?35:103;
    g.drawImage(rear,x-ww,y-19,ww*2,38,(x-164-ww)/927*620,(y-19-(id?611:3))/(id?645:606)*410,ww*2/927*620,25)
  }
 }
 sprites.set(k,s);return s
}
