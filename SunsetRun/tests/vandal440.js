// SR058. Compare each actual ad with an otherwise identical car in the same issue.
function check440(ok,message){if(!ok)throw Error('SR058: '+message)}
function career440(seed){
 state=stock();state.sound=false;
 // Prices only: earlier seasons already proved this driver (see economy.js).
 for(const c of [0,1])for(let n=0;n<3;n++)state.career.past.push({o:'W',r:0,t:0,w:1,s:20,c,hp:212});
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
career440(1);
const sale302=tradeItem('sellCar',0,1);
for(const [id,gap,best,partsBill,bestParts] of [[3,546,448,3225,2742],[5,796,694,3310,2815]]){
 const deal=tradeItem('buyCar',stockList().findIndex(c=>c.id===id),1);
 check440(deal.base-sale302.base-state.cash===gap&&deal.limit-sale302.limit-state.cash===best,'First issue budget');
 state.cars=[deal.carItem];
 const upgrades=[2,2,2,1,2,2].map((level,g)=>{group=g;return tradeItem('shop',level,1)});
 const bill=key=>upgrades.reduce((sum,t)=>sum+t[key]-t.credit,0);
 check440(bill('base')===partsBill&&bill('limit')===bestParts,'Full build with four speed automatic');
}
career440(1);
const opening=[],negotiated=[];
for(let day=0;day<30;day++){
 state.races=day;
 for(const ad of stockList().filter(c=>c.id===3||c.id===5)){
   state.lot.cars=[3,5].map(id=>{
     const c={...ad,id};
     c.ask=listingPrice(c,day);
     if(id===ad.id)check440(asking(c)===asking(ad),'Ad changed on repricing');
     return c
   });
   const a=tradeItem('buyCar',0,1),b=tradeItem('buyCar',1,1);
   opening.push(a.base/b.base);negotiated.push(a.limit/b.limit);
 }
}
for(const ratios of [opening,negotiated])
 check440(ratios.length===40&&ratios.every(n=>n>=.89&&n<=.92),'Matched prices outside target');
const range=values=>[Math.min(...values),Math.max(...values)].map(n=>(100*n).toFixed(1)+'%').join(' to ');
console.log('PASS SR058 matched ads, opening '+range(opening)+', best offers '+range(negotiated));

// Track the first affordable date independently for each deal, without buying.
// Take the closest eligible opponent, alternate courses, refill after each run.
// Assume clean races with three wins per four starts, or a perfect season.
function budgetDates(seed,perfect){
 career440(seed);
 const dates={};
 while(remaining()){
   const day=state.races+1,ride=current(),q=standingsForSeason(),reserve=130;
   const sale=tradeItem('sellCar',0,.5);
   for(const [index,c] of stockList().entries()){
     if(c.id!==3&&c.id!==5)continue;
     const deal=tradeItem('buyCar',index,.5),serviceBill=(100-c.health)*4;
     for(const price of ['base','limit']){
       if(state.cash+sale[price]>=deal[price]+serviceBill+reserve)
         dates[c.id+price]??=day;
     }
   }
   const choices=parking(true);
   track=+(q.road<q.strip);wager=1;
   const pool=choices.filter(i=>canEarn(i,track,q));
   const gap=i=>Math.abs(carRating(opponent(i)[1])-carRating(ride));
   rival=(pool.length?pool:choices).reduce((a,b)=>gap(a)<gap(b)?a:b);
   const stake=bettingLine().open;
   check440(stake<=state.cash&&!raceBlock(),'Ineligible simulated wager');
   const event=recordStart(stake),win=perfect||state.races%4!==3;
   event.result=win?'Win':'Loss';state.races++;state.cash+=win?stake:-stake;
   wearParts(ride,track);
   const refill=fuelOrder();state.cash-=refill;ride.fuel=Math.min(16,gallons(ride)+refill);
 }
 return dates
}
for(const perfect of [false,true]){
 const trials=Array.from({length:40},(_,i)=>budgetDates(i+1,perfect));
 const report=['3base','3limit','5base','5limit'].map(key=>{
   const days=trials.map(d=>d[key]).sort((a,b)=>a-b);
   check440(days.every(day=>day>1&&day<=30),'Unreachable or free '+key);
   return [days[0],(days[19]+days[20])/2]
 });
 check440(report[0][1]<=report[2][1]&&report[1][1]<=report[3][1],'440 takes longer than Stingray');
 console.log('PASS SR058 '+(perfect?'all wins':'75% wins')+', June first/median, 440 ask/deal, Stingray ask/deal',report);
}
// The old route to an early 440 was two car bets by June 3. Rivals now refuse
// both until they lost for cash on Cliff Road.
career440(1);
for(const i of parking(true)){
 rival=i;track=1;wager=2;negotiate();
 check440(talk&&!talk.pink&&talk.amount===bettingLine().open,'Early car bet with '+rivals[i][0])
}

// Pier Strip, 0.25 second reaction, four speed automatic and a 3.08 final drive.
const tuned={...car(3,0,[2,2,2,1,2,2]),tune:1,final:3.08};
const run={you:driver(tuned,2.32),cpu:driver(rivals[RAY][1],-2.32),time:0,track:0,
 rival:rivals[RAY],event:{rival:RAY},length:routes[0][2],auto:true};
run.cpu.form=rivalForm(run.rival[3],()=>.5);
for(let n=0;n<40*120&&!run.finish;n++){
 run.neutral=n<30;
 advance(run,1/120,{gas:1,brake:0,steer:0})
}
check440(stats(tuned).hp===560&&run.finish?.win&&!run.cpu.failure,'Tuned 440 lost to Ray');
console.log('PASS SR058 no early car wager, tuned 440 beats Ray in '+run.finish.time.toFixed(2)+' s');
