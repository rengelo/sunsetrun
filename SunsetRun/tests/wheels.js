// The Vandal's front rim triangles share the hub at (1221,384) on the side atlas.
const wheelArt={front:{width:1254},side:{width:1536}};
const wheelDriver=driver(car(0),0);
for(const side of [-1,1]){
 for(const [yaw,lock,visible] of [[.44,.41,true],[.44,0,true],[.32,-.29,false]]){
   const f={w:800,scale:128,floor:270,mesh:[]};
   wheelDriver.lock=side*lock;
   modelFrame(f,wheelDriver,side*yaw,wheelArt,13.8,{front:1.2,rear:1.2});
   const rim=f.mesh.filter(([p,,,atlas])=>atlas===wheelArt.side&&p[3]===1221&&p[4]===384);
   if(!!rim.length!==visible||rim.some(([p])=>Math.sign(p[0]-f.w/2)!==side))
     throw Error('Wrong front rim for yaw '+side*yaw+' and steering '+wheelDriver.lock)
 }
}
console.log('PASS front rim visibility while steering and countersteering');
