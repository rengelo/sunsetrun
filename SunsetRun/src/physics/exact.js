"use strict";

// Browsers round Math.sin, tanh and exp differently in the last digit. Over a
// whole race that changes the finish time, so the service could not repeat a
// race from another browser. These versions use only + - * / and sqrt, which
// every browser computes identically. Constants come from FreeBSD's msun.
const exact=(()=>{
 const HALF=1.5707963267341256,TAIL=6.077100506506192e-11;
 const sinCore=(x,y)=>{
   const z=x*x,r=8.33333333332248946124e-3+z*(-1.98412698298579493134e-4+z*(2.75573137070700676789e-6+z*(-2.50507602534068634195e-8+z*1.58969099521155010221e-10)));
   return x-(z*(.5*y-z*x*r)-y+z*x*1.66666666666666324348e-1)
 };
 const cosCore=(x,y)=>{
   const z=x*x,r=z*(4.16666666666666019037e-2+z*(-1.38888888888741095749e-3+z*(2.48015872894767294178e-5+z*(-2.75573143513906633035e-7+z*(2.08757232129817482790e-9+z*-1.13596475577881948265e-11)))));
   const h=.5*z,w=1-h;
   return w+(1-w-h+(z*r-x*y))
 };
 // Track positions and angles stay far below the range where this reduction loses digits.
 function turn(x,shift){
   const n=Math.round(x/1.5707963267948966),r=x-n*HALF,w=n*TAIL,y=r-w,t=r-y-w,q=((n+shift)%4+4)%4;
   return q===0?sinCore(y,t):q===1?cosCore(y,t):q===2?-sinCore(y,t):-cosCore(y,t)
 }
 const sin=x=>turn(x,0),cos=x=>turn(x,1),tan=x=>sin(x)/cos(x);
 const A=[3.33333333333329318027e-1,-1.99999999998764832476e-1,1.42857142725034663711e-1,-1.11111104054623557880e-1,9.09088713343650656196e-2,-7.69187620504482999495e-2,6.66107313738753120669e-2,-5.83357013379057348645e-2,4.97687799461593236017e-2,-3.65315727442169155270e-2,1.62858201153657823623e-2];
 function atan(v){
   let x=Math.abs(v),hi=0,lo=0;
   if(x>=2.4375){x=-1/x;hi=1.57079632679489655800;lo=6.12323399573676603587e-17}
   else if(x>=1.1875){x=(x-1.5)/(1+1.5*x);hi=9.82793723247329054082e-1;lo=1.39033110312309984516e-17}
   else if(x>=.6875){x=(x-1)/(x+1);hi=7.85398163397448278999e-1;lo=3.06161699786838301793e-17}
   else if(x>=.4375){x=(2*x-1)/(2+x);hi=4.63647609000806093515e-1;lo=2.26987774529616870924e-17}
   const z=x*x;let s=0;
   for(let i=10;i>=0;i--)s=A[i]+z*s;
   const r=hi-(x*z*s-lo-x);
   return v<0?-r:r
 }
 function atan2(y,x){
   if(x>0)return atan(y/x);
   if(x<0)return y<0?atan(y/x)-Math.PI:atan(y/x)+Math.PI;
   return y>0?Math.PI/2:y<0?-Math.PI/2:0
 }
 const asin=x=>atan2(x,Math.sqrt((1-x)*(1+x)));
 function exp(x){
   if(x<-700)return 0;
   if(x>700)return Infinity;
   const k=Math.round(x/6.93147180559945286227e-1),hi=x-k*6.93147180369123816490e-1,lo=k*1.90821492927058770002e-10,r=hi-lo,t=r*r;
   const c=r-t*(1.66666666666666019037e-1+t*(-2.77777777770155933842e-3+t*(6.61375632143793436117e-5+t*(-1.65339022054652515390e-6+t*4.13813679705723846039e-8))));
   let y=1-(lo-r*c/(2-c)-hi);
   for(let i=k;i>0;i--)y*=2;
   for(let i=k;i<0;i++)y*=.5;
   return y
 }
 function tanh(x){
   const a=Math.abs(x);
   if(a>20)return x<0?-1:1;
   // Near zero the exponential form loses digits, so use the series there.
   let y;
   if(a<.02){const z=x*x;y=a*(1-z*(1/3-z*(2/15-z*(17/315))))}
   else y=1-2/(exp(2*a)+1);
   return x<0?-y:y
 }
 function log(x){
   let k=0;
   while(x>=1.4142135623730951){x*=.5;k++}
   while(x<.7071067811865476){x*=2;k--}
   const f=x-1,s=f/(2+f),z=s*s,h=.5*f*f;
   const r=z*(6.666666666666735130e-1+z*(3.999999999940941908e-1+z*(2.857142874366239149e-1+z*(2.222219843214978396e-1+z*(1.818357216161805012e-1+z*(1.531383769920937332e-1+z*1.479819860511658591e-1))))));
   return k*6.93147180369123816490e-1-(h-(s*(h+r)+k*1.90821492927058770002e-10)-f)
 }
 const pow=(x,p)=>x>0?exp(p*log(x)):0;
 return {sin,cos,tan,atan2,asin,exp,tanh,pow}
})();
const square=x=>x*x;
