function checkCar(ok,message){if(!ok)throw Error(message)}
const starters=[
 ['Eddie Pike',7,270,2,2],
 ['Hank Mills',4,425,3,3],
 ['Ken Sato',5,432,1,2],
 ['Ray Silva',5,454,BLACK,1],
 ['Toby Nash',7,150,3,0],
 ['Nell Brooks',7,196,0,0],
 ['Vic Moretti',6,350,1,3]
];
for(const [name,id,hp,paintId,gearbox] of starters){
 const i=rivals.findIndex(r=>r[0]===name);
 const c=opponent(i)[1];
 checkCar(c.id===id&&stats(c).hp===hp&&c.paint===paintId&&c.p[3]===gearbox,name);
 if(name==='Eddie Pike')checkCar(c.p.every(tier=>tier===2),'Eddie must be fully upgraded');
}
const old=stock();
old.cars.push(car(5,5));
old.rivalCars={[RAY]:car(5,3)};
state=migrateCareer(old);
checkCar(state.cars[1].paint===5,'Keep previously won cars intact');
const prize=opponent(RAY)[1];
checkCar(prize.paint===BLACK&&paintName(prize)==='Jet black','Black Stingray after load');
state.cars.push(prize);
replaceRivalCar(state,RAY,prize);
checkCar(opponent(RAY)[1].paint===BLACK&&opponent(RAY)[1]!==prize,'Ray replacement');
checkCar(state.cars.at(-1).paint===BLACK,'Prize paint');
console.log('PASS rival builds, saved cars, title prize and Ray rematches');

state=stock();state.sound=false;
checkCar(parking(true).includes(TOBY)&&parking().includes(0),'Two beginner options on day one');
for(const expected of [NELL,0,TOBY]){
 state.season.events.push({result:'Test',wager:0});
 const lot=parking(true);
 checkCar(lot.includes(expected)&&new Set(lot).size===3,'Beginner rotation');
 checkCar(String(parking(true))===String(lot),'Same day diner draw');
}
state=stock();state.sound=false;
checkCar(new Set(drivers).size===rivals.length-1&&!drivers.includes(RAY),'Regular roster');
for(const i of [TOBY,NELL,VIC]){
 checkCar(drivers.includes(i),'Driver in standings');
 for(const course of [0,1]){
   for(let repeat=0;repeat<2;repeat++){
     state.season.parking={format:40,ids:[i],regular:[i],tier:3,day:state.season.events.length,prepared:{}};
     rival=i;track=course;wager=1;state.cash=10000;current().fuel=16;
     const offer=bettingLine();
     checkCar(offer.open>0&&offer.open%5===0&&offer.style.voice,'Valid wager');
     launchRace(offer.open);
     race.finish={win:true,time:35,gap:12};settle();closePage();
     checkCar(badge(i,course),'Saved result');
   }
 }
}
state=migrateCareer(JSON.parse(JSON.stringify(state)));
const scores=standingsForSeason();
checkCar(scores.strip===3&&scores.road===3&&!scores.ready,'Only unique wins count');
for(const i of [TOBY,NELL,VIC]){
 checkCar(badge(i,0)&&badge(i,1),'Both courses saved');
 const next=replaceRivalCar(state,i,opponent(i)[1]);
 checkCar(next.id!==rivals[i][1].id&&stats(next).hp>0,'Valid replacement');
}
checkCar(state.badges===63*2**30&&!badge(0,0)&&!badge(1,1),'No badge collisions');
console.log('PASS diner, wagers, both courses, rematches and saved wins for new drivers');

// SR048. A different parking order alone does not count as a new lineup.
let drawSeed=571730;
Math.random=()=>((drawSeed=Math.imul(drawSeed,1664525)+1013904223>>>0)/4294967296);
for(const ride of [car(0),car(0,0,[1,0,0,0,2,0]),car(5),car(5,0,[2,2,2,2,2,2])]){
 state=stock();state.sound=false;state.cars=[ride];
 let last=[];
 for(let day=0;day<30;day++){
   const lot=parking(true),q=standingsForSeason(),regular=state.season.parking.regular;
   checkCar(new Set(lot).size===3&&lot.some(i=>!last.includes(i)),'Repeated diner trio');
   checkCar(regular.slice(0,2).some(i=>!last.includes(i)),'Ray could displace only fresh rival');
   for(const t of [0,1]){
     if((t?q.road:q.strip)<targetWins)
       checkCar(regular.slice(0,2).some(i=>canEarn(i,t,q)),'No qualifying rival for course '+t);
   }
   checkCar(state.season.parking.history.length===Math.min(day,3),'Wrong visit history');
   state=migrateCareer(JSON.parse(JSON.stringify(state)));
   checkCar(String(parking())===String(lot),'Reload changed diner');
   checkCar(String(parking(true).slice(0,2))===String(regular.slice(0,2)),'Same day reroll');
   last=regular;
   const t=day%2;
   state.season.events.push({rival:regular.find(i=>canEarn(i,t,q))??regular[0],track:t,wager:1,result:'Win'});
 }
 checkCar(standingsForSeason().ready,'Cannot qualify on both courses');
 nextSeason();
 checkCar(parking(true).some(i=>!last.includes(i)),'New season repeated last trio');
}
// Older saves contain the daily draw but no appearance history.
state=stock();state.sound=false;state.cars=[car(0,0,[1,0,0,0,2,0])];
state.season.parking={format:40,day:0,tier:1,regular:[2,7,5],ids:[2,7,5],prepared:{}};
checkCar(String(parking(true))==='2,7,5','Existing draw changed on upgrade');
state.season.events.push({result:'Test',wager:0});
checkCar(parking(true).some(i=>![2,7,5].includes(i)),'Original SR048 trio repeated');
state.cars=[car(5,0,[2,2,2,2,2,2])];
parking(true);
checkCar(state.season.parking.tier===3&&state.season.parking.history.length===1,'Promotion advanced history');
checkCar(state.season.parking.regular.some(i=>![2,7,5].includes(i)),'Promotion lost previous day');
// Force Ray on consecutive days with different wins on each course.
state.season.events=drivers.slice(0,14).map((i,n)=>({rival:i,track:n%2,wager:1,result:'Win'}));
Math.random=()=>0;
const firstVisit=parking(true);
state.season.events.push({result:'Test',wager:0});
const nextVisit=parking(true);
checkCar(firstVisit[2]===RAY&&nextVisit[2]===RAY&&nextVisit.some(i=>!firstVisit.includes(i)),'Ray repeat');
for(const t of [0,1])checkCar(nextVisit.some(i=>canEarn(i,t,standingsForSeason())),'Ray blocked qualification');
console.log('PASS daily rotation, older saves, promotions, season change and Ray eligibility');

// A weak car late in July. Someone who still counts must bring a similar car.
const nearby=[0,NELL,6,1,7];
for(let n=0;n<300;n++){
 state=stock();state.sound=false;state.cars=[car(1,0,[1,1,1,0,1,0])];
 const wins=(t,count)=>nearby.concat(TOBY).map(i=>[Math.random(),i]).sort((a,b)=>a[0]-b[0]).slice(0,count).map(([,i])=>({rival:i,track:t,wager:1,result:'Win'}));
 state.season.events=[...wins(0,4),...wins(1,5)];
 for(let visit=0;visit<4;visit++){
   const lot=parking(true),q=standingsForSeason(),mine=carRating(current());
   const ratio=i=>carRating(opponent(i)[1])/mine;
   checkCar(lot.some(i=>(canEarn(i,0,q)||canEarn(i,1,q))&&ratio(i)>=.75&&ratio(i)<=1.25),'No similar car that counts');
   checkCar(lot.filter(i=>ratio(i)>1.35).length<2,'Two rivals far out of reach');
   state.season.events.push({result:'Test',wager:0})
 }
}
console.log('PASS a similar car that counts, and no more than one far stronger rival');
