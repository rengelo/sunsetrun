"use strict";

// Keep the old quarter mile record at index 0. The longer strip gets a separate best.
const recordSlot=track=>track?2:3;
const stock=()=>({cash:450,season:{year:1973,events:[]},cars:[firstCar()],active:0,wins:0,races:0,badges:0,best:[0,0,0,0],sound:true,musicLevel:35,engineLevel:100,assist:false,claimed:0,career:newCareer()});

const key='sunsetRun.save.1';
let state=stock(),saved=true;

// Guest and account careers use separate slots, so signing out brings the guest career back.
function save(){try{localStorage.setItem(online.slot(),JSON.stringify(state))}catch{saved=false}online.changed()}
const current=()=>state.cars[state.active];
const paintFilter=c=>c.paint===BLACK?'grayscale(1) brightness(.82) contrast(1.46)':c.paint===5?'grayscale(1) brightness(1.7)':'hue-rotate('+hues[c.paint]+'deg)';

function migrateCareer(data){
 data.musicLevel??=35;data.engineLevel??=100;
 delete data.auto; // Shifting follows the fitted gearbox, even on older saves.
 data.best??=[];
 if(!data.assistConfigured)data.assist=false;
 if(!data.season){
   // Older saves recorded test and paid wins in one undifferentiated mask.
   data.previousBadges=data.badges||0;data.badges=0;
   data.season={year:1973,events:[],legacy:true}
 }
 // Days raced before the log existed cannot be checked, so the log starts today.
 // Seasons once had 30 days. Finished ones keep that length, the open one grows to 60.
 const short=data.season.year-1973;
 data.career??=newCareer(short*shortDays+data.season.events.length,data.season.events.length,short);
 data.career.short??=short;
 // Older careers have course badges but no separate final stage. Keep earned titles.
 if(data.season.finalStep==null)data.season.finalStep=(data.badges&768)===768?2:(data.badges&256)?1:0;
 // Installed engines inherit the host model. Bind older loose engines once,
 // preferring the active car, then another owned matching body, then a donor.
 for(const c of data.cars)c.fuel??=16;
 // Reprice the saved issue in place. Never bring back sold or declined ads.
 if(data.lot?.cars)for(const c of data.lot.cars)c.ask=listingPrice(c,data.lot.day);
 for(const c of [...data.cars,...Object.values(data.rivalCars||{}),...Object.values(data.season.parking?.prepared||{}),...(data.lot?.cars||[])]){
   if(c?.mount?.[0])c.mount[0]=enginePart(c.id,c.p[0],c.mount[0].q)
 }
 for(const p of data.spares||[]){
   if(p.g!==0||p.model!=null)continue;
   const owner=[data.cars[data.active],...data.cars].find(c=>c&&(p.make===-1||models[c.id].body===p.make));
   const donor=models.findIndex(m=>m.body===p.make);
   Object.assign(p,enginePart(owner?.id??(donor<0?0:donor),p.l,p.q))
 }
 // Only update Ray's replacement. Cars already won belong to the player.
 if(data.rivalCars?.[RAY])replaceRivalCar(data,RAY,data.rivalCars[RAY]);
 if(data.season.parking?.prepared)delete data.season.parking.prepared[RAY];
 if(data.paper&&!data.paper.edition)data.paper.legacy=true;
 if(data.paper&&data.paper.engineDeclined==null)data.paper.engineDeclined={[data.active!=null?data.cars[data.active]?.id:0]:(data.paper.shopDeclined||0)&6};
 for(let i=0;i<rivals.length;i++)if(data.claimed&(1<<i)&&!data.rivalCars?.[i])replaceRivalCar(data,i,rivals[i][1]);
 return data
}

// Return to whatever the career was in the middle of.
function resumeCareer(){
 if(state.ticketOpen)showTicket();else if(state.season.crown?.pending)showCrown();else if(state.pending)showDamage();else if(!current())emptyGarage()
}
function openCareer(data){
 state=data;rival=track=0;wager=1;adFilter='all';folio=0;
 setVenue('title');recoverInterruptedBet();save();home();resumeCareer()
}
function recoverInterruptedBet(){
 const e=state.season.events.at(-1);
 if(!state.pending&&e?.testInProgress){
   delete e.testInProgress;state.races++;save();return
 }
 if(!state.pending&&e?.result==='Start'&&current()&&(e.wager===2||e.wager===1&&e.stake>0)){
   e.result='Out';state.races++;
   if(e.wager===2)surrender(rivals[e.rival][0]);else state.cash=Math.max(0,state.cash-e.stake);
   save()
 }
}
