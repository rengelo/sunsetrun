"use strict";

// Two repeats let a tread block scroll past the texture seam. Both renderers
// sample the same rubber, with longitudinal grooves and angled shoulder cuts.
let treadAtlas;
function playerTread(f,rings,spin){
 if(!treadAtlas){
   const width=64,data=new Uint8ClampedArray(width*65*4);
   for(let y=0;y<65;y++)for(let x=0;x<width;x++){
     const edge=Math.abs(x-31.5),row=(y+edge*.55)%32;
     const groove=edge<2||Math.abs(edge-17)<2;
     const shade=groove?8:row<6?12:row<10?67:39;
     const light=shade*(1-.38*(edge/32)**4),p=(y*width+x)*4;
     data[p]=light;data[p+1]=light;data[p+2]=light+3;data[p+3]=255
   }
   treadAtlas={width,data}
 }
 // The 28 facets span 14 tread blocks. Slide the texture, keeping the
 // contact patch and silhouette steady as the wheel turns.
 const offset=(spin*14/Math.PI%2)*16;
 const uv=(p,u,v)=>[p[0],p[1],p[2],u,v];
 for(let i=0;i<28;i++){
   const v=offset+(i%2)*16,light=.85-.31*Math.abs(Math.sin((i+.5)*Math.PI/14));
   const a=uv(rings[i][0],0,v),b=uv(rings[i][1],62,v);
   const c=uv(rings[i+1][1],62,v+16),d=uv(rings[i+1][0],0,v+16);
   panelTriangle(f,a,b,c,treadAtlas,light);panelTriangle(f,c,d,a,treadAtlas,light)
 }
}

function modelFrame(f,d,yaw,art,D=13.8,wheels=null){
 if(d.c.id===7)return masterFrame(f,d,yaw,art,D,false,wheels);
 const body=models[d.c.id].body,old=body===1,detail=classics[body-2],back=art.front,side=art.side;
 const cos=Math.cos(yaw),sin=Math.sin(yaw),roll=d.roll*.048,pitch=d.pitch*.024;
 const eye=2.48,scale=f.scale,z0=2.23,bodyWidth=2.07;
 const unit=bodyWidth/900,baseY=(old?713:674)*unit;
 const V=(x,h,z,u,v,axle=false)=>{
    const depth=D+z0+(z-z0)*cos-x*sin;
    const gain=D/depth;
    const height=h*(body===3 ? .91 : body===2 ? .97 : 1)+(axle?0:roll*x-pitch*(z-z0));
    return [f.w*.5+scale*gain*(x*cos+(z-z0)*sin),f.floor+scale*((eye-height)*gain-eye),depth,u,v]
 };
 const enamel=4*((old?800:264)*back.width+473),doorPaint=4*((old?826:308)*side.width+780);
 const panel=(a,b,c,e,tex=back,light=1,solid=-1)=>{
   panelTriangle(f,a,b,c,tex,light,solid);panelTriangle(f,c,e,a,tex,light,solid)
 };
 const uv=(a,u,v)=>[a[0],a[1],a[2],u,v];
 const skin=(x,y,z,offset=0)=>{
   // The source texture is calibrated at a fixed distance.
   const gain=(13.8+z)/13.8;
   return V(x*unit*gain,eye-(eye-baseY+(y-offset)*unit)*gain,z,627+x,y)
 };
 const off=old?612:0;
 const B=(u,v,z)=>skin(u,v+off,z,off);
 const row=(v,span,z,round,drop)=>[-1,-.974,-.908,-.78,-.56,-.30,0,.30,.56,.78,.908,.974,1].map(t=>{
   const roundness=Math.pow(Math.abs(t),5);
   return B(span*t,v+drop*roundness,z+round*roundness)
 });
 // Horizontal contours follow the wraparound bumper and the deck crown.
 const bands=old?[
   [556,411,.065,.132,0],[529,435,.028,.12,0],[497,441,.022,.13,0],
   [465,442,.028,.137,0],[447,421,.073,.12,0],[388,419,.105,.11,-2],
   [334,432,.113,.104,-4],[268,420,.135,.11,-8],[226,425,.145,.096,-16],
   [204,419,.235,.06,-2],[186,333,.96,.08,18],[170,324,1.04,.08,15],
   [78,300,1.36,.06,18],[48,286,1.54,.06,19],[19,250,2.1,0,25],[10,230,2.49,0,27]
 ]:[
   [481,397,.074,.125,0],[461,415,.04,.134,0],[418,441,.021,.144,0],
   [399,441,.033,.128,0],[382,428,.084,.1,0],[346,436,.109,.123,0],
   [298,436,.125,.11,0],[278,430,.161,.112,0],[244,410,.234,.103,-2],
   [211,377,.489,.071,7],[177,340,.88,.065,4],[161,329,.98,.08,8],
   [63,269,1.49,.07,21],[46,252,1.63,.05,19],[28,229,2.1,0,18],[17,218,2.42,0,17]
 ];
 if(d.c.stripped)for(let i=0;i<4;i++){bands[i][1]-=i===0?13:18;bands[i][2]=.152-i*.012}
 const sections=bands.map(a=>row(...a));
 for(let n=1;n<sections.length;n++){
   const prev=sections[n-1],next=sections[n];
   for(let i=1;i<next.length;i++){
    panel(prev[i-1],prev[i],next[i],next[i-1],back,1+.065*sin*(i-6)/6,n>=4?enamel:-1)
   }
 }
 // The plate and exhaust tips move with the valance when the bumper is off.
 const plateZ=d.c.stripped?.142:.013;
 const rearPatch=(u1,v1,u2,v2,z)=>panel(B(u1,v1,z),B(u2,v1,z),B(u2,v2,z),B(u1,v2,z));
 if(!old)rearPatch(-101,435,101,513,plateZ);
 // A recessed lower valance, floor pan and sill anchor the rear suspension.
 const black=(x,y,z)=>V(x,y,z,966,old?1192:539);
 const dark=(a,b,c,e,p=.45)=>panel(a,b,c,e,back,p);
 for(let i of [-1,1]){
    dark(black(i*.80,.30,.48),black(i*.945,.245,4.46),black(i*.935,.47,4.48),black(i*.90,.47,.27));
    dark(black(i*.79,.28,.46),black(i*.83,.23,4.47),black(i*.97,.31,4.48),black(i*.86,.33,.31));
 }
 dark(black(-.80,.29,.45),black(.80,.29,.45),black(.92,.258,4.43),black(-.92,.258,4.43));
 dark(black(-.78,.318,.24),black(.78,.318,.24),black(.885,.515,.22),black(-.885,.515,.22),.21);
 dark(black(-.70,.227,.54),black(.70,.227,.54),black(.72,.413,.54),black(-.72,.413,.54),.16);
 // Give the plate and exhaust tips real depth. The rear texture alone
 // becomes a sliver of floating chrome when seen from the next lane.
 const metal=(x,y,z)=>uv(B(x,y,z),966,old?1192:539);
 const returnPanel=(x,top,bottom,z,inset,light)=>{
   dark(metal(x,top,z),metal(x,bottom,z),metal(x,bottom,inset),metal(x,top,inset),light)
 };
 for(const sign of [-1,1]){
   if(body===0&&!d.c.stripped){
     rearPatch(sign*94,381,sign*139,505,.012);
     returnPanel(sign*132,393,495,.013,.162,.76)
   }
   if(!old)returnPanel(sign*85,438,506,plateZ,.25,.58);
   const pipe=sign*(old?243:body===2?227:body===3?235:body===4?250:232);
   const tipZ=d.c.stripped?.147:.095,tipY=old?575:514;
   rearPatch(pipe-27,tipY-26,pipe+27,tipY+21,tipZ);
   const arc=(angle,z)=>metal(pipe+22*Math.cos(angle),tipY+20*Math.sin(angle),z);
   for(let j=0;j<10;j++){
     const a=j*Math.PI/5,b=(j+1)*Math.PI/5;
     dark(arc(a,tipZ),arc(b,tipZ),arc(b,.49),arc(a,.49),.8-.49*Math.sin(a))
   }
 }
 const low=old?551:476,base=old?572:501;
 dark(metal(-365,low,.17),metal(365,low,.17),metal(333,base,.18),metal(-333,base,.18),.4);
 dark(metal(-333,base,.18),metal(333,base,.18),metal(320,base,.49),metal(-320,base,.49),.32);
 const center=B(0,old?527:484,plateZ);
 const lamps=[-1,1].map(k=>B(k*(detail?.light??(old?379:268)),old?334:346,.11));
 // Separate rolling tires with tread, inset machined wheels and steering knuckles.
 const rubber=4*((old?1192:545)*back.width+966);
 const U0=old?40:43,U1=old?1493:1490,L=4.62;
 const sx=z=>U0+(U1-U0)*z/L;
 const frontZ=old?3.85:3.76,rearZ=old?1.04:1.05;
 const cameraX=(D+z0)*sin,cameraZ=z0-(D+z0)*cos;
 const treads=[];
 for(const sign of [-1,1]){
   for(const zc of [frontZ,rearZ]){
     const front=zc===frontZ;
     const lock=front?d.lock:0,dx=Math.cos(lock),dz=Math.sin(lock);
     const U=old?1253:(front?1221:374),V0=old?890:384;
     const radius=.379,half=.164,xx=.824*sign;
     function point(theta,across,rad,u,v){
       const length=Math.cos(theta)*rad;
       return V(xx+across*dx+length*dz,radius+Math.sin(theta)*rad,zc+length*dx-across*dz,u,v,true)
     }
     function tirePoint(a,edge){
       const t=sign*edge;
       return point(a,half*t,radius,627+sign*(detail?342+47*edge:311+61*edge),detail?564+21*Math.sin(a):old?1192+25*Math.sin(a):544+41*Math.sin(a))
     }
     // A recessed liner fills the arch above the tire as the steering
     // angle changes. Its outside edge stays inside the tread.
     const liner=(z,h)=>V(sign*.78,h,zc+z,966,old?1192:545);
     dark(liner(-.54,.29),liner(.56,.29),liner(.56,.82),liner(-.54,.82),.43);
     const spin=wheels?(front?wheels.front:wheels.rear):(d.hand>.6&&!front)?0:d.s/radius;
     function rimPoint(a,rad,tx){
       return point(a,sign*half,rad,U+tx*Math.cos(a+spin),V0-tx*Math.sin(a+spin))
     }
     // Match the rim to the tread, including the inside face seen
     // through the opposite arch.
     const hub=rimPoint(0,0,0);
     const tireSide=4*(V0*side.width+U-95);
     const inner=point(0,-sign*half,0,966,old?1192:545);
     // The axle follows the across direction in point(): (dx, 0, -dz).
     const alongAxle=sign*(dx*(cameraX-xx)-dz*(cameraZ-zc));
     const outside=alongAxle>half;
     const rings=wheels?[]:null;
     for(let j=0;j<28;j++){
       const a=j*Math.PI/14,b=(j+1)*Math.PI/14;
       const l=tirePoint(a,-1),r=tirePoint(b,-1);
       if(rings)rings.push([l,tirePoint(a,1)]);
       else panel(l,tirePoint(a,1),tirePoint(b,1),r,back,.69-.21*Math.sin(a),rubber);
       if(outside){
         panelTriangle(f,hub,rimPoint(a,radius,old?101:107),rimPoint(b,radius,old?101:107),side,.94,tireSide)
       }else if(alongAxle < -half){
         panelTriangle(f,inner,l,r,back,.35,rubber)
       }
     }
     if(rings){rings.push(rings[0]);treads.push({front,rings})}
   }
 }
 // Use the very same edge vertices for the roof, windscreen, hood
 // and side glass. Only the texture coordinates change at a seam.
 const leading=row(old?22:32,old?238:218,old?2.85:2.68,0,old?31:16);
 const roofEdge=sections[15];
 for(let i=1;i<13;i++)panel(roofEdge[i-1],roofEdge[i],leading[i],leading[i-1],back,1,enamel);
 const hood=[[.91,.982,old?3.28:3.12,236],[.962,.923,3.84,245],[.974,body===3?.73:.81,4.60,262]].map(
   ([x,h,z,v])=>[-1,1].map(k=>V(k*x,h,z,627+k*351,off+v)));
 const glass=hood[0].map((p,i)=>uv(p,i?842:412,off+139));
 panel(uv(leading[0],412,off+99),uv(leading[12],842,off+99),glass[1],glass[0],back,.88,enamel);
 for(let i=1;i<hood.length;i++)panel(hood[i-1][0],hood[i-1][1],hood[i][1],hood[i][0],back,1,enamel);
 // Side atlas landmarks, from the rear shoulder to the front of the roof.
 const trim=old?[[65,702],[349,686],[389,664],[442,597],[515,563],[707,545],[870,560],[938,580],[1042,687],[1244,684],[1477,707]]:
   body===3?[[78,266],[174,220],[270,178],[318,158],[433,106],[505,92],[618,81],[687,84],[738,98],[893,196],[1211,204],[1430,265]]:
   body===2?[[78,218],[180,203],[312,178],[341,162],[499,108],[550,94],[679,78],[755,77],[807,89],[959,198],[1230,200],[1444,235]]:
   [[78,211],[188,194],[312,172],[355,147],[490,97],[542,84],[679,77],[807,83],[866,94],[1003,195],[1251,213],[1465,249]];
 const stations=trim.map(([u])=>clamp((u-U0)*L/(U1-U0),.39,4.6));
 stations[0]=.39;stations[stations.length-1]=4.60;
 const cuts=[.56,1.63,3.26,4.32,4.52];
 for(const z of [rearZ,frontZ])for(let i=-8;i<=8;i++)cuts.push(z+.42*i/8);
 cuts.sort((a,b)=>a-b);
 for(const sign of [-1,1]){
   const edge=i=>sections[i][sign>0?12:0];
   const lum=.95+.085*sign*sin,upper=old?703:body===3?244:201,lower=old?943:428;
   const door=(z,v,u=sx(z))=>{
     const hem=clamp((v-upper)/(lower-upper),0,1);
     const lift=.12*clamp((.69-z)/.30,0,1)+.14*clamp((z-4.17)/.43,0,1);
     const h=.208+(lower-v)*(old?.00302:.00308)-.08*Math.max(0,z-3.5)+hem*lift;
     const belt=1.008+.017*Math.cos((h-.78)*5)-.048*Math.pow(Math.abs(z-2.27)/2.36,6);
     return V(belt*sign,h,z,u,v+(!old&&z>4.06?Math.max(0,z-4.06)*99*clamp((lower-v)/200,0,1):0))
   };
   const arch=z=>{
     const q=Math.min(Math.abs(z-rearZ),Math.abs(z-frontZ));
     return q>=.42?lower:Math.min(lower,(old?890:384)-Math.sqrt(Math.max(0,.42*.42-q*q))*278+(old&&z<2?51:0))
   };
   const endAt=old?9:8;
   const outline=sections.slice(endAt).map((_,i)=>edge(i+endAt));
   outline.push(leading[sign>0?12:0],...hood.map(pair=>pair[sign>0?1:0]));

   const shoulder=outline.map((p,i)=>uv(p,...trim[i]));
   const flank=(a,b,c,e,solid)=>panel(a,b,c,e,side,lum,solid?doorPaint:-1);
   // Subdivide both edges at each wheel arch. The belt line has no
   // unmatched spans and the rolling tire stays separate from the body.
   const run=z=>{
     const t=arch(z);
     return [upper,upper+.2*(t-upper),upper+.52*(t-upper),t].map(v=>door(z,v))
   };
   let prev=run(.39),cursor=0;
   for(let i=1;i<stations.length;i++){
     const a=shoulder[i-1],b=shoulder[i];
     while(true){
       const last=cursor===cuts.length||cuts[cursor]>=stations[i]-1e-6;
       const z=last?stations[i]:cuts[cursor++];
       if(!last&&z<=stations[i-1]+1e-6)continue;
       const next=run(z);
       for(let k=1;k<prev.length;k++)flank(prev[k-1],prev[k],next[k],next[k-1],k===1);
       panelTriangle(f,a,prev[0],next[0],side,lum,doorPaint);
       if(last)panelTriangle(f,a,next[0],b,side,lum,doorPaint);
       prev=next;
       if(last)break
     }
   }
   // Close the tip between the hood and the rolled upper edge of the fender.
   const tip=shoulder[shoulder.length-1];
   const lip=door(4.6,upper+50,1440);
   panelTriangle(f,tip,prev[0],lip,side,lum,doorPaint);
   let last=null;
   for(let j=0;j<=endAt;j++){
     const v=lower-(lower-upper)*j/endAt;
     const a=uv(edge(j),U0+(old?32:10),v),b=door(.39,v);
     if(last)panel(last[0],last[1],b,a,side,lum,j>=4?doorPaint:-1);
     last=[a,b]
   }
   // The mirror stalk extends inside the door so its base cannot float.
   const m=(u,v)=>V(sign*(1.014+u*.0023),1.042-v*.0022,2.74,627+sign*((detail?[371,312,343][body-2]:337)+u),(detail?[162,156,163][body-2]:old?775:143)+v);
   const stalk=(s,h,dx)=>V(sign*s,h,2.77,627+sign*306,off+397+dx);
   panel(stalk(.876,.867,4),stalk(.925,.867,4),stalk(1.031,1.04,18),stalk(.994,1.04,18),back,.88,enamel);
   panel(m(-29,-29),m(32,-29),m(32,26),m(-29,26),back,1)
 }
 // Contact patches follow the tire positions during yaw.
 const shadows=[];
 for(let j=0;j<=10;j++){
   const p=V(0,0,.62+j*.35,0,0,true);
   const spread=scale*D/p[2];
   shadows.push([p[0],p[1],spread*1.05,spread*.177,.156])
 }
 for(const z of [frontZ,rearZ])for(const x of [-.824,.824]){
   const p=V(x,0,z,0,0,true);
   shadows.push([p[0],p[1],scale*.304,scale*.066,.31])
 }
 return {center,lamps,shadows,treads}
}
