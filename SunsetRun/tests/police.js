function check44(x,desc){if(!x)throw Error(desc)}
let seed44=88;Math.random=()=>((seed44=Math.imul(seed44,1664525)+1013904223>>>0)/4294967296);
function fresh44(t,w,cash=450){
 state=stock();state.cash=cash;state.sound=false;rival=0;track=t;wager=w;goGarage(false);launchRace(w===1?10:0);
 check44(!!race,'start');race.neutral=false;race.time=12;race.you.s=410;race.patrol={station:409,mode:'watch'};
}
for(let t of [0,1]){
 let count=0,stations=new Set();
 for(let i=0;i<10000;i++){let r={track:t,length:1207};assignPatrol(r);if(r.patrol){count++;stations.add(r.patrol.station)}}
 check44(count>1250&&count<1550&&stations.size===count,'14% patrol rate');console.log(routes[t][0],count,'patrols in 10000 starts');
 const dt=1/120;
 for(const speed of [31,61]){
  fresh44(t,0);race.you.v=speed;
  chaseStep(race,dt);
  const first=(speed+(speed===31?5.1:-3.6)*dt)*.9;
  check44(Math.abs(race.patrol.speed-first)<1e-8,'Patrol launch speed');
  stopRace();
 }
 for(let w of [0,1,...(t?[2]:[])]){
  fresh44(t,w);
  race.you.v=race.limit/2.23694;chaseStep(race,dt);check44(race.patrol.mode==='clear','legal');stopRace();
  fresh44(t,w);
  race.you.v=34;chaseStep(race,dt);check44(race.patrol.mode==='chase','siren');
  race.you.v=22;chaseStep(race,dt);settle(false,true);settle();
  check44(!race&&state.cash===430&&state.races===1&&state.cars.length===1&&state.wins===0,'ticket');
  state=migrateCareer(JSON.parse(localStorage.getItem(key)));recoverInterruptedBet();showTicket();dismissTicket();
  check44(!state.ticketOpen&&state.cash===430&&state.races===1&&state.season.events[0].result==='Ticket','reload');
  fresh44(t,w);race.you.v=30;
  for(let i=0;i<2000&&!race.finish;i++)chaseStep(race,dt);
  check44(Math.abs(race.patrol.speed*2.23694-(t?79.2:94.5))<1e-8,'Patrol pursuit speed');
  check44(race.finish.police.fine>20&&race.finish.police.fine<=75,'caught');settle();dismissTicket();
  fresh44(t,w);race.you.v=61;
  for(let i=0;i<1300;i++)chaseStep(race,dt);
  check44(!race.finish&&race.patrol.mode==='escaped'&&state.cash===450,'escape');stopRace();
 }
}
for(const date of [1,3,30,31,32,56,57,58,59,60])for(const cash of [0,19,20,75]){
 state=stock();state.cash=cash;state.sound=false;rival=0;track=1;wager=2;goGarage(false);
 state.season.events=Array.from({length:date-1},()=>({rival:1,track:1,result:'Win',wager:1}));
 // Pick a driver in today's diner rotation before testing the ticket date.
 rival=parking()[0];
 const oldCar=current(),oldFuel=gallons(),before=standingsForSeason().road;
 launchRace(0);check44(race,'start '+date);race.neutral=false;race.time=12;race.you.s=410;race.patrol={station:409,mode:'watch'};
 race.you.v=34;chaseStep(race,1/120);race.you.v=22;chaseStep(race,1/120);settle(false,true);
 const lost=cash<20?Math.min(3,60-date):0;
 check44(state.cash===(cash<20?cash:cash-20)&&state.races===1&&current()===oldCar&&gallons()===oldFuel-3,'money or car');
 check44(state.season.events.length===date+lost&&state.season.events.filter(e=>e.result==='Jail').length===lost&&standingsForSeason().road===before,'date or score');
 check44(article.html.includes((date<32?'July '+date:'August '+(date-31))+', 1973'),'ticket date');
 closePage();check44(!state.ticketOpen&&!state.jailed,'unlock');
 if(remaining()===0){
  check44(page==='Calendar','season results');
  nextSeason();check44(remaining()===60&&state.season.year===1974&&current()===oldCar&&state.cash===(cash<20?cash:cash-20),'next July')
 }
}
console.log('PASS date boundaries, paid and unpaid fines, fuel, car, standings, season rollover')

for(const course of [0,1])for(const bet of [0,1,...(course?[2]:[])]){
 for(const chase of [false,true]){
   fresh44(course,bet,1500);
   if(bet===2)state.cars.push(car(7));
   race.you.v=40;
   if(chase){
     chaseStep(race,1/120);
     chaseMessage(race);
     check44(race.lastAlert.includes('POLICE')&&!/behind|\bft\b/i.test(race.lastAlert),'Police gap');
   }
   damageCar(race.you,105,'Impact',28);
   registerLoss();registerLoss();
   const e=state.season.events[0],ticket=e.ticket;
   const fine=chase?(course?65:50):0;
   const after=1500-(bet===1?10:0)-fine;
   check44((ticket?.fine??0)===fine&&state.cash===after,'Wreck fine');
   check44(state.races===1&&state.season.events.length===1&&state.pending,'Crash counted twice');
   stopRace();state=migrateCareer(JSON.parse(localStorage.getItem(key)));recoverInterruptedBet();
   const bill=state.pending.cost;
   showDamage();
   check44(!chase||article.html.includes('Speeding fine paid'),'Missing crash ticket');
   if(bet!==2)resolveDamage(false);
   check44(state.cash===after-(bet===2?0:bill)&&state.cars.length===1,'Repair or car wager');
   check44(!state.pending&&mounted(current(),4)&&state.races===1,'Pending or incomplete repair');
 }
}
fresh44(0,1,20);race.you.v=40;chaseStep(race,1/120);
damageCar(race.you,105,'Impact',25);settle();
check44(state.cash===10&&state.pending.ticket.short&&remaining()===56,'Unpaid pursuit crash');
state=migrateCareer(JSON.parse(localStorage.getItem(key)));recoverInterruptedBet();showDamage();
check44(remaining()===56&&state.cash===10,'Duplicate jail time');
console.log('PASS pursuit wrecks, wagers, repair bills, unpaid tickets and reloads')
