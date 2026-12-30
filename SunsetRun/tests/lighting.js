// SR035 and SR036. Exercise the same projection used by the road renderer.
function checkLight(ok,message){if(!ok)throw Error(message)}
const testDriver=driver(car(0),2.32);
testDriver.v=34;
const nightRace={you:testDriver,cpu:driver(car(1),-2.32),night:true,track:0,length:1207};
nightRace.cpu.s=-500;
resizeRoad();
function lampAt(s){
 testDriver.s=s;
 return beamProjection(testDriver,nightRace.track,roadCamera(nightRace));
}
for(const course of [0,1]){
 nightRace.track=course;
 nightRace.length=routes[course][2];
 testDriver.angle=course?.07:0;
 // The old first illuminated vertex advanced by two metres at s = 2n + 0.4.
 for(let s=0;s<nightRace.length;s+=2){
   const before=lampAt(s+.399),after=lampAt(s+.401);
   for(const end of ['near','far']){
     const a=before[end],b=after[end];
     checkLight(Math.hypot(a.x-b.x,a.y-b.y)<.2,'Beam snapped at '+s);
   }
   checkLight(before.near.y>before.far.y,'Inverted light at '+s);
 }
}
nightRace.track=0;
testDriver.angle=-.1;
const leftLight=lampAt(10);
testDriver.angle=.1;
const rightLight=lampAt(10);
checkLight(leftLight.far.x<leftLight.near.x&&rightLight.far.x>rightLight.near.x,'Beam steering');
testDriver.angle=0;
let draws=0,texture;
const pen=new Proxy(ctx,{get(target,key){
 if(key!=='drawImage')return target[key];
 return image=>{
   if(image!==beamTexture)return;
   if(!texture)texture=image;
   checkLight(image===texture,'Rebuilt light texture');
   draws++;
 };
}});
drawScene(nightRace,pen,width,height,false);
checkLight(draws>0,'Missing beam on a straight');
const firstFrameDraws=draws;
testDriver.s+=.6;
drawScene(nightRace,pen,width,height,false);
checkLight(draws>firstFrameDraws,'Missing beam on next frame');
const forwardDraws=draws;
drawScene(nightRace,pen,mirror.width,mirror.height,true);
nightRace.night=false;
drawScene(nightRace,pen,width,height,false);
checkLight(draws===forwardDraws,'Player beam leaked into mirror or sunset');
console.log('PASS beam continuity, steering, texture reuse, mirror and sunset');
