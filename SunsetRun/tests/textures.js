// The same section of pavement must retain its texture coordinates even
// when the camera crosses a section boundary or the tile flips at 64 m.
function checkWear(ok,message){if(!ok)throw Error(message)}
const wearRace={you:driver(car(0),2.32),track:0};
resizeRoad();
const bands=[],draws=[];
const wearPen=Object.create(ctx);
Object.assign(wearPen,{
 direct:true,
 roadBand(tile,a,b,c,d,top,bottom){
   bands.push({tile,s:a.s,top,bottom,x:a.x,right:b.x,alpha:this.globalAlpha})
 },
 drawImage(...args){draws.push(args)}
});
function wearFrame(s,night=false){
 wearRace.you.s=s;
 const camera=roadCamera(wearRace);
 const first=2*Math.floor((s-camera.dist)/2);
 const poses=Array.from({length:40},(_,i)=>camera.proj(first+i*2));
 bands.length=draws.length=0;
 printGrain(wearPen,width,Math.ceil(camera.H),night);
 roadWear(wearPen,camera,poses,0,39,night);
 checkWear(wearPen.globalAlpha===1,'Road wear dimmed the markings');
 return bands.find(b=>b.s===64)
}
const firstBand=wearFrame(59);
const paper=draws[0],previous=bands.find(b=>b.s===62);
checkWear(previous.bottom===1&&firstBand.top===0&&firstBand.bottom===2/64,'Texture seam');
checkWear(previous.x<previous.right&&firstBand.x>firstBand.right,'Missing alternating tile');
checkWear(bands[0].alpha<firstBand.alpha,'Distant wear did not fade');
const moved=wearFrame(61.5);
checkWear(firstBand.tile===moved.tile&&firstBand.top===moved.top&&firstBand.x!==moved.x,'Sliding road texture');
// The horizon may change the crop height, but never the scale or origin.
checkWear(draws[0][0]===paper[0]&&draws.every(([,u,v,w,h,x,y,dw,dh])=>
 u===0&&v===0&&x%512===0&&y%512===0&&dw===w&&dh===h),'Sky grain moved or regenerated');
checkWear(wearFrame(61.5,true).alpha<moved.alpha,'Wear too bright at night');
wearPen.direct=false;
wearFrame(61.5);
const crops=draws.filter(([tile])=>tile===firstBand.tile);
checkWear(crops.length>0&&crops.every(([,x,y,w,h])=>x>=0&&y>=0&&x+w<=roadTile.width&&y+h<=roadTile.height),
 'Invalid Canvas road texture crop');
console.log('PASS road texture projection, reuse, distance, night, Canvas and stationary sky grain');
