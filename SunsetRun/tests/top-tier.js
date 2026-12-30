// SR057. Sample all 30 days, including qualification and reloading the draw.
function verifyTop(ok,message){if(!ok)throw Error('SR057: '+message)}
let seed=570057;
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
state=stock();state.sound=false;state.cars=[car(3,0,[2,2,2,2,2,2])];
verifyTop(stats(current()).hp===560,'Vandal benchmark');
const benchmark=current(),seen=new Map(),offered=[];
function timeFor(c,i,track){
 const cpu=driver(c,-2.32),you=driver(benchmark,2.32),entry=rivals[i];
 cpu.form=rivalForm(entry[3],()=>.5);
 const r={cpu,you,track,rival:entry,event:{rival:i},time:0,neutral:true,length:routes[track][2]};
 for(let n=0;n<80*120&&!r.cpuTime;n++)advance(r,1/120,{gas:0,brake:0,steer:0});
 verifyTop(r.cpuTime>0&&!cpu.off&&!cpu.failure,entry[0]+' did not finish cleanly');
 return r.cpuTime
}
const reference=[0,1].map(t=>timeFor(benchmark,3,t));
for(let day=0;day<30;day++){
 const lot=parking(true).slice(),regular=state.season.parking.regular.slice(),q=standingsForSeason();
 if(drivers.some(i=>canEarn(i,0,q)&&canEarn(i,1,q)))
   verifyTop(lot.slice(0,2).some(i=>canEarn(i,0,q)&&canEarn(i,1,q)),'unbeaten driver missing');
 const choices=lot.filter(i=>i!==RAY).map(i=>{
   const c=opponent(i)[1],key=JSON.stringify([i,c]);
   if(!seen.has(key))seen.set(key,{name:rivals[i][0],hp:stats(c).hp,times:[0,1].map(t=>timeFor(c,i,t))});
   return seen.get(key)
 });
 offered.push(choices);
 for(const t of [0,1])if((t?q.road:q.strip)<targetWins)
   verifyTop(regular.slice(0,2).some(i=>canEarn(i,t,q)),'qualification slot lost');
 const saved=JSON.stringify(lot.map(i=>opponent(i)[1]));
 state=migrateCareer(JSON.parse(JSON.stringify(state)));
 verifyTop(JSON.stringify(parking().map(i=>opponent(i)[1]))===saved,'reload changed a car');
 const t=day%2;
 state.season.events.push({rival:regular.find(i=>canEarn(i,t,q))??regular[0],track:t,wager:1,result:'Win'});
}
verifyTop(standingsForSeason().ready,'qualification failed');
const competitive=offered.filter(day=>day.some(c=>c.times.every((time,t)=>time<=reference[t]+2)));
verifyTop(competitive.length>=20,'competitive cars too rare: '+competitive.length);
// Negotiation, acceptance and race start must use the exact car shown at the diner.
state=stock();state.sound=false;state.cash=10000;state.cars=[car(3,0,[2,2,2,2,2,2])];
goGarage(false);goDiner();pickRival(parking()[0]);pickTrack(0);pickBet(1);negotiate();
const agreedCar=JSON.stringify(talk.car),agreedPower=stats(talk.car).hp;
takeDeal();
verifyTop(race&&JSON.stringify(race.cpu.c)===agreedCar&&race.cpu.spec.hp===agreedPower,'car changed after agreement');
stopRace();
console.log('SR057 30 day sample: reference '+reference.map(n=>n.toFixed(2)).join(' / ')+
 ' s; competitive days '+competitive.length+'; offered '+[...seen.values()].map(c=>c.name+' '+c.hp+' hp '+c.times.map(n=>n.toFixed(2)).join('/')).join(', '));
