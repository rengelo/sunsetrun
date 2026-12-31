"use strict";

// Master De Luxe. The rear, side and nose photos have different scales.
// Keep the original panel landmarks and project one continuous body in metres.
let masterTexture;
function masterPaint(c){
 if(!coupe.naturalHeight)return null;
 masterTexture??=readAtlas(coupe);
 if(!masterTexture?.data)return null;
 const sheet={width:masterTexture.width,data:masterTexture.data.slice()};
 const paint=paintBody(c,sheet,{width:1,data:[]});
 paint.master=sheet;
 return paint
}
const masterMeshes=[];
function masterShell(bare,player){
 const vertices=[],faces=[],treads=[];
 // s is a station in the side elevation. y is measured down from the sheet top.
 function v(x,s,y,u=s,t=y,wheel=0){
  vertices.push([x,(1310-y)/240,(s-25)/255,u,t,wheel]);return vertices.length-1
 }
 function quad(a,b,c,d,light=1){faces.push([a,b,c,light],[a,c,d,light])}
 function join(a,b,light=1){for(let j=1;j<a.length;j++)quad(a[j-1],a[j],b[j],b[j-1],light)}
 const lat=[-1,-.97,-.9,-.76,-.55,-.3,0,.3,.55,.76,.9,.97,1];
 // station, crown, half width, corner setback, shoulder drop, rear texture row and half width
 const profile=[
 [63,1224,.62,29,0,810,183],[69,1192,.665,26,0,787,196],
 [85,1156,.692,24,1,744,202],[120,1117,.706,19,3,703,203],
 [173,1070,.711,13,6,657,203],[234,1043,.713,9,7,631,202],
 [319,1021,.711,7,8,610,199],[365,1007,.704,8,7,596,195],
 [383,977,.68,9,7,562,188],[402,951,.659,10,6,530,181],
 [423,934,.63,14,7,509,174],[449,923,.586,15,12,494,159],
 [492,916,.57,9,14,487,144],[551,913,.57,1,15,483,133],
 [618,914,.566,-5,15,483,131],[657,919,.553,-8,14,486,132],
 [678,928,.552,-9,12],[700,951,.59,-7,7],[724,987,.641,-6,5],
 [743,1008,.69,-3,6],[776,1012,.641,-2,10],[877,1013,.554,0,13],
 [1000,1016,.434,-3,13],[1070,1018,.37,-8,13],[1097,1026,.325,-9,12],
 [1105,1043,.31,-8,8],[1109,1115,.303,-8,5],[1114,1218,.285,-6,0]
 ];
 // Front texture uses the grille, windscreen and bonnet from the front quarter.
 const noseUV=[[600,14,64],[600,33,90],[593,63,102],[584,98,108],[568,106,108],[524,114,120],[470,121,115],[414,127,88],[373,132,67],[351,139,54],[345,151,53],[337,232,51],[317,356,42]];
 const shape=(i,a)=>{
  const [s,y,w,round,drop]=profile[i],b=Math.abs(a)**5;
  return [a*w,s+round*b,y+drop*b]
 };
 for(let i=1;i<profile.length;i++){
   const row=k=>lat.map(a=>{
     const point=shape(k,a);
     if(i<=15)return v(...point,595+a*profile[k][6],profile[k][5]+Math.abs(a)**5*profile[k][4]*.73);
     const [u,t,w]=noseUV[k-15];return v(...point,u+a*w,t+Math.abs(a)**5*(k<20?4:1))
   });
   join(row(i-1),row(i))
 }
 for(const sign of [-1,1]){
   // Extend the same roof edge through the windows and doors into the sill.
   let prior;
   for(let i=0;i<profile.length;i++){
     const [x,s,y]=shape(i,sign);
     const belt=Math.max(1046,y),width=Math.max(Math.abs(x),Math.min(.717,.717-.00061*Math.max(0,s-750)));
     const rim=[v(x,s,y,Math.min(1091,s),y+3),v(sign*width,s,belt,Math.min(1091,s),belt),
       v(sign*(width+.009),s,Math.max(1140,belt),Math.min(1091,s),Math.max(1140,belt)),
       v(sign*(width-.018),s,1224,Math.min(1091,s),1220)];
     if(prior)join(prior,rim,.97);
     prior=rim
   }
   // The running boards and chassis sit between two separate wheel arches.
   const metal=(x,s,y,u,t)=>v(sign*x,s,y,u,t);
   for(const [w0,h0,w1,h1,t0,t1] of [[.66,1217,.93,1240,1231,1243],[.93,1240,.932,1258,1244,1261]]){
     quad(metal(w0,346,h0,422,t0),metal(w1,346,h1,422,t1),metal(w1,860,h1,702,t1),metal(w0,860,h0,702,t0))
   }
   const arches=[
    [[66,1236,87,1244],[83,1181,102,1201],[115,1142,130,1168],[161,1114,166,1142],[211,1094,211,1132],[275,1087,275,1131],[319,1099,320,1137],[359,1123,354,1165],[391,1176,368,1201],[400,1241,369,1241]],
    [[746,1242,913,1255],[787,1172,923,1195],[845,1131,946,1156],[917,1108,978,1137],[977,1099,1004,1132],[1025,1098,1025,1131],[1067,1106,1066,1137],[1107,1136,1101,1163],[1128,1176,1119,1194],[1139,1238,1124,1240]]
   ];
   for(let axle=0;axle<2;axle++){
    const axleS=axle?1025:275;
    // Split UV islands at the fender corners. A triangle must never sample
    // across the transparent space between two views in the source sheet.
    function archRow([s,y,u,t],face){
      const arc=[[axle ? .26 : .48,s,y+29],[.65,s,y+4],[.813,s,y],[.913,s,y+8],[.97,(s+u)*.5,(y+t)*.5],[.985,u,t],[.917,u,t+7]];
      return arc.map(([x,z,h],j)=>{
       if(face==='tail'){
         const tx=[161,197,225,260,269,273,263][j];
         const ty=clamp(661+(y-1087)*1.25,666,810);
         return metal(x,z,h,595+sign*tx,ty+[0,3,0,9,23,36,38][j])
       }
       if(face==='nose')return metal(x,z,h,499+Math.min(4,j)*15,clamp(229+(h-1100)*.72,226,322));
       const ty=clamp(h+[21,10,5,4,0,-4,1][j],1090,1241);
       return metal(x,z,h,clamp(z,100,1122),ty)
      })
    }
    const arch=arches[axle];
    for(let k=1;k<arch.length;k++){
     const face=!axle&&k<=3?'tail':axle&&k>=7?'nose':'side';
     join(archRow(arch[k-1],face),archRow(arch[k],face));
    }
    // Painted aprons close the inner face of each arch.
    for(const i of [0,1,2,6,7,8]){
      const cheek=k=>{
        const [s,y]=arch[k];
        return [metal(.52,s,y+22,567,1103),metal(.57,s,1230,566,1189)]
      };
      join(cheek(i),cheek(i+1),.68)
    }
    if(axle){
      const rows=[[1060,1106,.29,.71],[1102,1129,.27,.754],[1121,1178,.24,.769],[1130,1220,.25,.794]];
      let prevRow;
      for(const [s,y,x0,x1] of rows){
        const row=[metal(x0,s,y,404,256+(y-1106)*.78),metal(x1,s,y,526,255+(y-1106)*.78)];
        if(prevRow)join(prevRow,row,.89);
        prevRow=row
      }
    }
    // Recessed wheel well behind the fender and above the tread.
    const liner=(s,y)=>metal(.696,axleS+s,y,204,1223);
    quad(liner(-112,1125),liner(108,1125),liner(108,1237),liner(-112,1237),.49);
    // Tires have tread, two sidewalls and a recessed polished hub.
    const tread=[];
    let prev;
    for(let i=0;i<=28;i++){
     const a=i*Math.PI/14,c=Math.cos(a),q=Math.sin(a);
     const ring=[[.626,0],[.626,77],[.65,84],[.894,84],[.92,79],[.929,57],[.934,42],[.941,0]].map(([x,r],j)=>{
       const outer=j>=4,rad=Math.min(80,r);
       return v(sign*x,axleS+r*1.065*c,1226+r*q,outer?axleS+rad*c:axleS-74+j,outer?clamp(1226+rad*.97*q,1147,1306):1218,player&&outer?axleS:1)
     });
     if(player)tread.push([ring[2],ring[3]]);
     if(prev)for(let k=1;k<ring.length;k++){
       if(player&&k===3)continue;
       quad(prev[k-1],prev[k],ring[k],ring[k-1],k===3?.6+(i%2)*.18:k<3?.55:1)
     }
     prev=ring
    }
    // The side photo measures downwards, opposite to the other car models.
    if(player)treads.push({axle,rings:tread.reverse()})
   }
   // Separate round headlamp pods beside the grille.
   let priorPod;
   for(let j=0;j<=16;j++){
     const c=Math.cos(j*Math.PI/8),q=Math.sin(j*Math.PI/8);
     const pod=[[1043,5],[1063,37],[1090,39],[1100,33],[1106,26],[1110,0]].map(([s,r],k)=>
       v(sign*(.50+c*r/240),s,1088+q*r,k<2?471+c*3:436+c*r*.75,k<2?180+q*7:191+q*r*.97));
     if(priorPod)join(priorPod,pod);
     priorPod=pod
   }
 }
 // The low chassis closes the gaps under the deck and radiator.
 const dark=(x,s,y)=>v(x,s,y,204,1223);
 quad(dark(-.7,70,1218),dark(.7,70,1218),dark(.7,1114,1218),dark(-.7,1114,1218),.54);
 for(const s of [72,1107])quad(dark(-.73,s,1211),dark(.73,s,1211),dark(.73,s,1260),dark(-.73,s,1260),.44);
 if(!bare)for(const front of [false,true]){
   // The bumper wraps away from the body at each end. Give it a
   // recessed splash apron running from the inside rail to the chassis.
   const lip=front?1144:45,frame=front?1103:83;
   quad(dark(-.625,lip,1215),dark(.625,lip,1215),dark(.73,frame,1211),dark(-.73,frame,1211),.83);
   for(const k of [-.595,.595]){
     quad(dark(k,lip,1215),dark(k,lip,1230),dark(k,frame,1238),dark(k,frame,1211),.68)
   }
   let previous;
   for(let i=0;i<=22;i++){
     const a=(i-11)/11,curve=Math.abs(a)**4;
     const band=[[.06,4,0],[0,0,.28],[0,-1,.7],[.04,5,1]].map(([inset,offset,t])=>
       v(a*.943,(front?1160:30)+(front?-1:1)*(curve*43+offset+inset*100),1205+t*42,595+a*263,817+34*t));
     if(previous)join(previous,band);
     previous=band
   }
 }
 return {vertices,faces,treads}
}
function masterFrame(f,d,yaw,art,D=13.8,mirrorView=false,wheels=null){
 const bare=+!!d.c.stripped,key=bare+(wheels?2:0),mesh=masterMeshes[key]??=masterShell(bare,!!wheels);
 const rotation=wheels?[wheels.rear,wheels.front].map(a=>[Math.cos(a),Math.sin(a)]):null;
 const co=Math.cos(yaw),si=Math.sin(yaw),scale=mirrorView?mirrorUnit/2.1:f.scale;
 const eye=mirrorView?1.32:2.48,origin=mirrorView?mirrorOrigin:f.w/2,floor=mirrorView?mirrorFloor:f.floor;
 function project(x,h,z,u,t,axle){
   const along=mirrorView?4.5-z:z-2.23;
   const depth=D+(mirrorView?0:2.23)+along*co-x*si,gain=D/depth;
   if(!axle)h+=d.roll*.048*x-d.pitch*.024*(z-2.23);
   if(axle>1){
     const [c,s]=rotation[axle===275?0:1],du=u-axle,dv=(t-1226)/.97;
     u=axle+du*c+dv*s;t=1226+(dv*c-du*s)*.97
   }
   return [origin+scale*gain*(x*co+along*si),floor+scale*((eye-h)*gain-eye),depth,u,t]
 }
 const points=mesh.vertices.map(p=>project(...p));
 // Close the edges where the three source photographs meet. Keep the
 // tread dark on rows where the original tire falls outside the photo.
 const enamel=4*(1103*art.master.width+567),rubber=4*(1223*art.master.width+204);
 for(const [a,b,c,light] of mesh.faces)panelTriangle(f,points[a],points[b],points[c],art.master,light,mesh.vertices[a][5]?rubber:enamel);
 const treads=mesh.treads.map(({axle,rings})=>({front:axle,rings:rings.map(([a,b])=>[points[a],points[b]])}));
 const shadows=[];
 for(let i=0;i<=11;i++){
   const p=project(0,0,.46+i*.32,0,0,true),size=scale*D/p[2];
   shadows.push([p[0],p[1],size*.99,size*.15,.15])
 }
 return {lamps:[-1,1].map(s=>project(s*.805,.635,.29)),center:project(0,.37,0),shadows,treads}
}
