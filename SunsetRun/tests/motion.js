const scene=surface(880,450),g=scene.getContext('2d',{willReadFrequently:true});
let count=0,maxJump=0;
for(const stripped of [false,true])for(let i=0;i<8;i++){
 const c=car(i,i===5?BLACK:0);c.stripped=stripped;
 const d=driver(c,0);
 for(const night of [true,false]){
  race={night};let prior;
  for(let n=0;n<45;n++){
   const t=n/44,w=18+t*285;
   d.s=380+n;d.roll=.31*Math.cos(t*9);d.pitch=.2*Math.sin(t*8);d.lock=.11*Math.sin(t*5);
   const yaw=.86*Math.sin(t*5.2);
   chaseCar(g,d,440,350,w,false,yaw,Math.max(6,1920/w-2.23));
   const f=carViews[1].buffer;
   let area=0,minX=f.w,maxX=0,minY=f.h,maxY=0;
   for(let p=0;p<f.w*f.h;p++)if(f.pixels[p*4+3]){
    area++;
    const x=p%f.w,y=(p/f.w)|0;
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)
   }
   if(!minX||!minY||maxX>=f.w-1||maxY>=f.h-1||area<.15*f.res**2)throw Error('Missing or clipped '+[i,n,area,minX,minY,maxX,maxY]);
   const start=Math.floor(f.w/2-Math.min(f.w/2,Math.ceil(f.res*(.59+1.24*Math.abs(Math.sin(yaw))))));
   if(minX<start||maxX>=f.w-start)throw Error('Partial upload clipped a car');
   const normalized=area/f.res**2;
   if(prior)maxJump=Math.max(maxJump,Math.abs(normalized/prior-1));
   prior=normalized;
   count++
  }
 }
}
console.log('motion',count,'max change',maxJump)

if(count!==1440||maxJump>.2)throw Error('Unexpected shape change');
