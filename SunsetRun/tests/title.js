function checkTitle(ok,message){if(!ok)throw Error(message)}
const realStats=stats;
let playerHP=400;
stats=c=>c===current()?{...realStats(c),hp:playerHP}:realStats(c);
function prepareTitle(wins=8){
 state=stock();state.sound=false;state.cash=10000;
 state.cars=[car(5,1,[2,2,2,1,2,2])];
 for(const id of drivers.slice(0,wins))for(const course of [0,1])
   state.season.events.push({rival:id,track:course,wager:1,result:'Win'});
}
prepareTitle();
for(const hp of [399,400])for(const wins of [7,8]){
 prepareTitle(wins);playerHP=hp;
 const chance=rayChance(standingsForSeason());
 checkTitle(chance===(wins===8&&hp===400?.85:.15),'Qualification boundary '+hp+' hp, '+wins+' wins');
}
prepareTitle();playerHP=400;
let seed=123456,appearances=0;
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
for(let i=0;i<2000;i++){
 state.season.parking=undefined;
 if(parking(true).includes(RAY))appearances++;
}
checkTitle(appearances>=1600&&appearances<=1800,'Qualified visit rate '+appearances);
Math.random=()=>0;
checkTitle(parking(true).includes(RAY),'Ray did not arrive');
state=migrateCareer(JSON.parse(JSON.stringify(state)));
Math.random=()=>.99;
checkTitle(parking(true).includes(RAY),'Ray left after garage or reload');
// Promotion must retain Ray even when the regular field is redrawn.
state.season.parking.tier=-1;
checkTitle(parking().includes(RAY),'Ray left after a garage upgrade');
prepareTitle();
while(state.season.events.length<58)state.season.events.push({result:'Test',wager:0});
checkTitle(parking(true).includes(RAY),'Ray missing on August 28');
rival=RAY;track=0;wager=1;current().fuel=16;
launchRace(10);
race.finish={win:true,time:35,gap:12};settle();
checkTitle(state.season.finalStep===1&&remaining()===1,'Strip win did not unlock the final day');
state=migrateCareer(JSON.parse(JSON.stringify(state)));
checkTitle(parking(true).includes(RAY),'Ray missing for road final after reload');
rival=RAY;track=1;wager=2;current().fuel=16;
checkTitle(!raceBlock(),'Road final blocked: '+raceBlock());
launchRace(0);
race.finish={win:true,time:80,gap:12};settle();
checkTitle(champion()&&remaining()===0,'Road final did not award the title on August 29');
stats=realStats;
console.log('PASS SR059 Ray qualification, visits, garage, reload and last two days');
