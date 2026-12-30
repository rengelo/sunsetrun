// SR050. Test the actual drawing pass with the same cameras as the road.
function checkScene(ok,message){if(!ok)throw Error(message)}
const courseView={you:driver(car(0),0),track:0,night:false};
// Store the pass state locally. The mock context returns a function for every read.
const scenePen=Object.create(ctx);
resizeRoad();
for(const track of [0,1]){
 courseView.track=track;
 const plots=landscapes[track];
 checkScene(JSON.stringify(plots)===JSON.stringify(landscapePlots(track)),'Scenery changed on restart');
 for(const side of [-1,1]){
   for(const [lo,hi] of [[22,40],[40,90],[90,135]]){
     checkScene(plots.some(p=>p.x*side>=lo&&p.x*side<hi),'Missing scenery band');
   }
 }
 for(const night of [false,true]){
   courseView.night=night;
   prepareLandscape(track,night);
   const cached=landscapeArt.size;
   for(let s=0;s<routes[track][2]+40;s+=31){
     courseView.you.s=s;
     for(const back of [false,true]){
       drawLandscape(courseView,scenePen,back?mirror.width:width,back?mirror.height:height,
         back,roadCamera(courseView,back),'#111');
       checkScene(scenePen.globalAlpha===1,'Scenery altered opacity of road');
     }
   }
   checkScene(cached===landscapeArt.size,'Scenery prepared during race');
 }
}
// SR052. Count each building in every cluster, including single buildings.
const buildingsPerPlot={villa:3,village:9,beacon:1,wharf:12,town:12,warehouse:4,court:1,motel:1,tank:1};
for(const track of [0,1]){
 let before=0,after=0;
 for(const plot of landscapes[track]){
   const count=buildingsPerPlot[plot.kind]||0;
   before+=count;
   for(let i=0;i<count;i++)if(keepBuilding(buildingPhase(plot),i))after++;
 }
 const ratio=after/before;
 checkScene(ratio>.16&&ratio<.24,'Building count outside target on course '+track+': '+after+'/'+before);
 console.log('Buildings on course '+track+': '+after+'/'+before);
}
checkScene(landscapes[0].some(p=>p.kind==='palms'&&Math.abs(p.x)>=36&&Math.abs(p.x)<45),
 'Missing extra strip vegetation');
// Building sprites must be drawn at full opacity in both views and times of day.
const alphaPlots=landscapes[0],alphaSamples=[];
landscapes[0]=[{s:80,x:25,width:20,kind:'warehouse'}];
for(const night of [false,true])for(const back of [false,true]){
 courseView.you.s=back?120:0;courseView.night=night;courseView.track=0;
 const key='warehouse'+(night?'Night':'Day')+buildingPhase(landscapes[0][0]);
 const saved=landscapeArt.get(key);
 landscapeArt.set(key,g=>alphaSamples.push(g.globalAlpha));
 drawLandscape(courseView,scenePen,back?mirror.width:width,back?mirror.height:height,back,roadCamera(courseView,back),'#111');
 if(saved)landscapeArt.set(key,saved);else landscapeArt.delete(key);
}
landscapes[0]=alphaPlots;
checkScene(alphaSamples.length===4&&alphaSamples.every(alpha=>alpha===1),'Buildings are translucent');
// Two objects on the same initial sightline must separate as the car advances.
courseView.track=0;
const original=landscapes[0],positions=[];
landscapes[0]=[80,200].map(s=>({s,x:s*.28,width:12,kind:'test'}));
landscapeArt.set('testNight',(g,x,y,w)=>positions.push(x+w/2));
for(const s of [0,5]){
 courseView.you.s=s;
 drawLandscape(courseView,ctx,width,height,false,roadCamera(courseView),'#111');
}
landscapes[0]=original;
landscapeArt.delete('testNight');
const [far0,near0,far1,near1]=positions;
checkScene(near1-near0>far1-far0&&far1>far0,'Lost relative motion between scenery bands');

// Check camera motion and actual terrain clipping at a rolling crest.
for(const track of [0,1])for(const back of [false,true]){
 const w=back?mirror.width:width,h=back?mirror.height:height;
 courseView.track=track;
 courseView.you.v=34;
 courseView.you.x=-2.32;
 const stations=track?[119,214,470,780,1480,1796]:[90,313,576,752,928,1130];
 for(const start of stations){
   let prev;
   for(let s=start-3;s<=start+3;s++){
     courseView.you.s=s;
     const c=roadCamera(courseView,back),items=visibleLandscape(courseView,w,h,back,c);
     const now=new Map(items.map(v=>[v.plot,v]));
     if(prev)for(const [a,b] of [[prev,now],[now,prev]])for(const [plot,v] of a){
       if(!b.has(plot)&&v.x>0&&v.x<w&&v.y>0&&v.y-v.width*.54<h&&v.depth<700)
         throw Error('Abrupt scenery change at '+s+' on '+track+' '+plot.kind)
     }
     prev=now
   }
 }
}
courseView.track=0;courseView.you.s=200;
const hillCamera=roadCamera(courseView,false),hill=terrainView(0,false,width,height,hillCamera);
const behind=hillCamera.point(hillCamera.proj(500),0);
const before=hillCamera.point(hillCamera.proj(225),0);
checkScene(hill.cover(hillCamera.proj(500).z,behind.x-3,behind.x+3,behind.y-3,behind.y),
  'Distant valley visible through crest');
checkScene(!hill.cover(hillCamera.proj(225).z-3,before.x-3,before.x+3,before.y-3,before.y),
  'Foreground hidden by distant hill');
// The strip looks farther than Cliff Road. Racing Cliff Road first must not
// leave the strip's far hills out, or trees behind them show through the road.
terrainViews[0]={};
terrainView(1,false,width,height,hillCamera);
const later=terrainView(0,false,width,height,hillCamera);
for(const s of [500,900,1200,1400]){
 const p=hillCamera.proj(s),v=hillCamera.point(p,0);
 checkScene(later.cover(p.z,v.x-3,v.x+3,height*2,height*2+1)===2,'Far hills missing after a race on Cliff Road')
}
// Other solid scenery must not become translucent at distance.
const vegetationAlpha=[];
landscapes[0]=[{s:80,x:25,width:20,kind:'palms'}];
for(const night of [false,true])for(const back of [false,true]){
 courseView.you.s=back?120:0;courseView.night=night;courseView.track=0;
 const key='palms'+(night?'Night':'Day'),saved=landscapeArt.get(key);
 landscapeArt.set(key,g=>vegetationAlpha.push(g.globalAlpha));
 drawLandscape(courseView,scenePen,back?mirror.width:width,back?mirror.height:height,back,roadCamera(courseView,back),'#111');
 if(saved)landscapeArt.set(key,saved);else landscapeArt.delete(key);
}
landscapes[0]=original;
checkScene(vegetationAlpha.length===4&&vegetationAlpha.every(alpha=>alpha===1),'Vegetation is translucent');
console.log('PASS scenery placement, depth ordering, opacity, night and sunset, forward and mirror views');
