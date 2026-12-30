const out=surface(800,500),g=out.getContext('2d');
// Group solid pixels in eight directions and transparent ones in four.
// Background connected to the outside of the frame is not an enclosed gap.
function inspect(w,h,data){
 const a=new Uint8Array(w*h),q=new Int32Array(w*h);let parts=[],holes=[],border=0,area=0;
 for(let i=0;i<a.length;i++){a[i]=data[i*4+3]>96?1:0; area+=a[i]}
 for(let i=0;i<a.length;i++){
  const type=a[i];if(type>1)continue;
  let n=1,edge=false;q[0]=i;a[i]=2;
  for(let t=0;t<n;t++){
    const j=q[t],x=j%w;
    if(j<w||j>=a.length-w||x===0||x===w-1)edge=true;
    for(let d=-1;d<=1;d++)for(let k=-1;k<=1;k++){
      if(!type&&d*k||x+d<0||x+d>=w)continue;
      let p=j+d+k*w;if(a[p]===type){q[n++]=p;a[p]=2}
    }
  }
  if(type){parts.push(n);if(edge)border++}else if(!edge)holes.push(n)
 }
 const largest=ar=>Math.max(0,...ar);
 return [area,border,largest(holes),parts.sort((a,b)=>b-a)[1]||0]
}
const angles=[0,.05,.22,.38,.52,.65,.76,.9,1,1.12,1.22];
for(let id=0;id<8;id++){
 const c=car(id,id===5?6:0),d=driver(c,0);
 for(let back of [0,1]){
 let max=[0,0,0],at=[0,0,0],sum=[0,0,0];
 for(let a of angles)for(let k of back?[0]:[-1,1]){
  const D=k===1?6:11;
  d.roll=.78*k;d.pitch=.53*k;d.lock=.14*k;
  let stats;
  if(back){
   const f=frontSprite(c,a),im=f.getContext('2d').getImageData(0,0,f.width,f.height);
   stats=inspect(im.width,im.height,im.data);
  }else{
   chaseCar(g,d,400,390,265,false,a*k,D);const f=carViews[1].buffer;
   stats=inspect(f.w,f.h,f.pixels)
  }
  if(stats[0]<512 || stats[1] || stats[2]>16 || stats[3]>3)
    throw Error('Silhouette regression '+JSON.stringify({id,back,a,k,stats}));
  stats.slice(1).forEach((v,i)=>{if(v>max[i]){max[i]=v;at[i]=k*a}sum[i]+=v})
 }
 console.log(id,back?'front':'chase','border/holes/detached',max,at,sum)
 }
}
