// SR053 to SR055. Career totals, garage summary and mirror headlights.
function checkSummary(ok,message){if(!ok)throw Error(message)}
const shows=(wins,races)=>{home();const text=$('#wins').html;checkSummary(text.endsWith(wins+' / '+races),'Expected '+wins+' / '+races+' in '+text.slice(-40))};
state=stock();state.sound=false;state.cash=5000;
shows('0 wins','0 races');
function finishRun(win,bet){
 rival=parking(true).find(i=>i!==RAY);track=0;wager=bet;current().fuel=16;
 launchRace(bet?20:0);race.patrol=null;race.cpuTime=34;
 race.finish={win,time:35,gap:12,behind:1};settle();stopRace();
 state.pending=null;
}
finishRun(true,1);shows('1 win','1 race');
finishRun(false,1);shows('1 win','2 races');
finishRun(true,0);shows('1 win','3 races');
checkSummary(state.races===3,'Header differs from the saved counter');
state=migrateCareer(JSON.parse(localStorage.getItem(key)));shows('1 win','3 races');
// Garage line follows the active car.
const lineFor=c=>'<b>'+label(c)+'</b><span>'+stats(c).hp+' hp · '+c.health+'% condition</span>';
const garageShows=()=>{goGarage(false);checkSummary(venue.html.includes(lineFor(current())),'Garage summary is stale');checkSummary(venue.html.split('class="rideTag"').length===2,'Garage summary repeated')};
state=stock();state.sound=false;state.cash=9000;garageShows();
state.cars.push(car(7));state.active=1;garageShows();
const stockPower=stats(current()).hp;current().p[1]=2;garageShows();
checkSummary(stats(current()).hp>stockPower,'Part did not change the summary');
current().health=63;garageShows();service();garageShows();
checkSummary(current().health===100,'Service not reflected');
// Lamps mirror left and right, and stay put for a straight car.
for(let id=0;id<models.length;id++){
 const d=driver(car(id),0);d.roll=0;
 const [l,r]=mirrorLamps(d,0);
 checkSummary(Math.abs(l[0]+r[0])<1e-9&&Math.abs(l[1]-r[1])<1e-9,'Uneven lamps on '+label(d.c));
 const a=mirrorLamps(d,.4),b=mirrorLamps(d,-.4);
 checkSummary(Math.abs(a[0][0]+b[0][0])<1e-9&&Math.abs(a[1][1]-b[1][1])<1e-9,'Lamps do not mirror on '+label(d.c));
}
// Only the Stingray has extra centres, two in each housing.
const four=mirrorLamps(driver(car(5),0),0);
checkSummary(four.every(l=>l[2]?.length===2&&Math.abs((l[2][0][0]+l[2][1][0])/2-l[0])<1e-9),'Stingray lamps off centre');
checkSummary(mirrorLamps(driver(car(7),0),0).every(l=>l.length===2),'Unexpected paired lamps');
console.log('PASS career totals, garage summary and mirror headlights');
