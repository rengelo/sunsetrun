"use strict";

// Two bits per rival now exceed the 32 bits of JavaScript bitwise operations.
function badge(i,t){return Math.floor(state.badges/2**(i*2+t))%2===1}

// A driver's limits stay fixed for a given day and matchup, even after a reload.
const bettors=[
 {min:.35,extra:.14,pinks:.65,road:1.13,voice:'Keep it friendly. How about '},
 {min:.52,extra:.26,pinks:.50,road:1.22,voice:'I like my chances. Put up '},
 {min:.62,extra:.12,pinks:.34,road:1.30,voice:'I came here for a real race. Make it '},
 {min:.50,extra:.34,pinks:.58,road:1.19,voice:'You brought that car? Let’s see it run for '},
 {min:.70,extra:.23,pinks:.45,road:1.34,voice:'You wanted a shot at me. Bring '},
 {min:.36,extra:.16,pinks:.63,road:1.10,voice:'I’ve got gas money and '},
 {min:.46,extra:.22,pinks:.54,road:1.19,voice:'One clean run for '},
 {min:.48,extra:.27,pinks:.50,road:1.21,voice:'Let’s put a number on it. '},
 {min:.58,extra:.29,pinks:.52,road:1.23,voice:'Losing costs you '},
 {min:.54,extra:.32,pinks:.57,road:1.18,voice:'I’ll switch off the jukebox for '},
 {min:.59,extra:.31,pinks:.49,road:1.28,voice:'Make it worth the drive. '},
 {min:.56,extra:.34,pinks:.55,road:1.21,voice:'I’ll put up '},
 {min:.62,extra:.24,pinks:.46,road:1.27,voice:'One run. No excuses. '},
 {min:.60,extra:.32,pinks:.51,road:1.24,voice:'I’ve got a new set of tires to pay for. '},
 {min:.61,extra:.30,pinks:.48,road:1.25,voice:'I’ll risk '},
 {min:.32,extra:.10,pinks:.50,road:1.10,voice:'First week out here. I can risk '},
 {min:.43,extra:.18,pinks:.58,road:1.16,voice:'This old Chevy still has a few tricks. Put up '},
 {min:.56,extra:.28,pinks:.49,road:1.22,voice:'The Pontiac drinks premium. Make it '}
];
let talk=null;
// Rivals risk their car only when it rates from 10% below to 30% above yours, and
// only after losing to you for cash on Cliff Road this season. Even then some want
// the car home that night. Otherwise they put up cash instead.
const carBetRange=[.9,1.3];
const roadCashWin=i=>state.season.events.some(e=>e.rival===i&&e.track===1&&e.wager===1&&e.result==='Win'&&!e.jumped);
function carBetRefusal(car,you){
 if(!track)return 'Keys change hands on Cliff Road. Down here it’s cash.';
 if(!roadCashWin(rival))return 'Beat me for cash up here first. Then we can talk about keys.';
 // The rating counts weight, grip and gearbox. Say so when it disagrees with the horsepower on screen.
 const ratio=carRating(car)/carRating(you),power=stats(you).hp-stats(car).hp;
 if(ratio>carBetRange[1])return power>0?'You’ve got the power, but mine is the quicker car. Bring one that can run with it.':'My keys against that? Bring a car that can run with mine.';
 if(ratio<carBetRange[0])return power<0?'I’ve got more power, but yours is the quicker car up here. I’m keeping my keys.':'Your car is quicker than mine. I’m keeping my keys.';
 return ''
}
// Scale each cash offer once, after the original $5 rounding.
const cashBet=x=>Math.max(10,Math.round(Math.round(x/5)*7/10)*5);
function bettingLine(){
 const [name,car,base]=opponent(rival),style=bettors[rival],you=current();
 const {events}=state.season;
 const day=careerDay();
 const form=events.filter(e=>e.rival===rival&&e.wager&&e.result!=='Start'&&e.result!=='Ticket').slice(-3);
 const beaten=form.filter(e=>e.result==='Win').length;
 const their=stats(car),our=stats(you);
 const advantage=(our.hp/our.kg)/(their.hp/their.kg)*(track?our.grip/their.grip:1);
 const roll=salt=>{
   let x=Math.imul(day+1,2891336453)^Math.imul(rival+11,747796405)^Math.imul(track+salt,1597334677);
   x=Math.imul(x^(x>>>16),2246822507);
   return ((x^(x>>>13))>>>0)/4294967296
 };
 const confidence=clamp(1.05-.38*(advantage-1)-.10*beaten+.05*(form.length-beaten),.52,1.22);
 const baseOffer=Math.round(base*(track?style.road:1)*(.78+.36*roll(2))*confidence/5)*5;
 const open=cashBet(baseOffer);
 const min=cashBet(baseOffer*style.min);
 const max=cashBet(baseOffer*(1+style.extra+.15*roll(8)));
 const chance=clamp(style.pinks+(track?.26:0)+.17*(1-advantage)-.15*beaten,.12,.95);
 let refusal=carBetRefusal(car,you);
 if(!refusal&&roll(13)>chance)refusal='Not tonight. I need this car to get home.';
 if(titleRace()&&roadFinal()&&track===1)refusal='';
 return {name,car,style,baseOffer,open,min,max,refusal,strict:roll(21)<.46}
}
function negotiate(){
 if(raceBlock())return;
 const line=bettingLine(),pink=wager===2;
 page='Terms';article.scrollTop=0;
 talk={...line,owner:current(),course:track,driver:rival,day:remaining(),year:state.season.year,
   amount:line.open,pink:pink&&!line.refusal,attempts:0,log:[],firm:false};
 if(pink){
   talk.log.push(['You','Both cars. Winner takes the keys.']);
   talk.log.push([line.name,line.refusal?line.refusal+' I’ll put up '+money(line.open)+' instead.':'All right. Winner drives home with both cars.'])
 }else talk.log.push([line.name,line.style.voice+money(line.open)+(rival===0?'?':'.')]);
 drawTerms()
}
function counterOptions(t){
 if(t.firm||t.pink)return [];
 if(t.initialBid!=null){
   // Split the remaining gap into quarters, keeping only interior $5 amounts.
   const low=Math.min(t.initialBid,t.amount),high=Math.max(t.initialBid,t.amount);
   const amounts=[.25,.5,.75].map(f=>5*Math.round(lerp(low,high,f)/5));
   return [...new Set(amounts)].filter(n=>n>low&&n<high&&n!==t.last&&n<=state.cash)
 }
 const candidates=[.5,.8,1.15,1.55].map(f=>cashBet(t.baseOffer*f));
 if(state.cash<t.amount&&state.cash>=10)candidates.unshift(5*Math.floor(state.cash/5));
 return [...new Set(candidates)].filter(n=>n!==t.amount&&n!==t.last).sort((a,b)=>a-b)
}
function counterBid(n){
 const t=talk;
 if(page!=='Terms'||!t||t.firm||t.pink||n>state.cash||!counterOptions(t).includes(n))return;
 t.refused=false;t.attempts++;t.initialBid??=n;t.last=n;t.log.push(['You','How about '+money(n)+'?']);
 let reply;
 if(n>=t.min&&n<=t.max){
   t.amount=n;t.firm=true;t.accepted=true;
   reply='Deal. '+money(n)+' it is.'
 }else if(walksAway(Math.max(t.min-n,n-t.max),t.open,t.attempts,t.strict)){
   t.refused=t.firm=true;
   reply=n<t.min?'Not worth the gas. Find another driver.':'I’m not risking that much. Find another driver.'
 }else if(t.strict&&(n>t.max||n<t.min*.8)){
   t.refused=true;t.firm=t.attempts>=2;
   reply=t.firm?'No deal. I’m done talking.':n<t.min?'That won’t cover my gas. Try a higher number.':'I’m not putting up that much. Make me a smaller offer.'
 }else{
   const low=n<t.min;
   t.amount=low?t.min:t.max;
   t.firm=t.attempts>=2;
   reply=(low?'Too low. My minimum is ':'Too rich for me. My limit is ')+money(t.amount)+'.'+(t.firm?' Final offer.':'')
 }
 if(!t.firm&&!counterOptions(t).length){
   t.firm=true;
   if(t.refused)reply='No deal.'
 }
 t.log.push([t.name,reply]);drawTerms()
}
function drawTerms(){
 const t=talk,price=t.refused?'No deal':t.pink?'Both cars':money(t.amount),short=!t.pink&&t.amount>state.cash;
 const status=t.refused?'Offer refused':t.pink||t.accepted?'Agreed':t.firm?'Final offer':t.attempts||wager===2?'Counteroffer':'Opening offer';
 const chat=t.log.slice(-3).map(([who,words])=>'<p><b>'+who+'</b> '+words+'</p>').join('');
 const car='<div class="dealCar">'+art(t.car)+'<div><strong>'+t.name+'</strong><span>'+label(t.car)+' · '+stats(t.car).hp+' hp</span></div></div>';
 const quote='<div class="dealPrice"><small>'+status+'</small><strong>'+price+'</strong><span>'+(t.refused?(t.firm?'Talks ended':'One more try'):t.pink?'Winner takes both':short?'You need '+money(t.amount-state.cash)+' more':'Cash bet')+'</span></div>';
 const options=counterOptions(t);
 const bids=!options.length?'':'<div class="offers"><small>Make a counteroffer</small><div>'+options.map(n=>btn(money(n),'counterBid('+n+')',false,n>state.cash)).join('')+'</div></div>';
 const terms=(t.pink?wagerTerms():'Repairs cost extra.')+' '+raceGoal();
 const ended=t.refused&&t.firm;
 const controls=btn(ended?'Back to diner':'Walk away',"openPage('Race')")+(t.refused?'':btn(t.pink?'Risk my car':(t.accepted?'Race':'Accept')+' · Risk '+price,'takeDeal()',true,short));
 panel(routes[track][0],'<div class="negotiation">'+car+quote+'</div><div class="bids" aria-live="polite">'+chat+'</div>'+bids+
 '<p class="note dealInfo">'+(ended?'The driver walked away. No wager placed.':terms+' Quitting or reloading after the start forfeits the bet.')+'</p>'+
 bar('<div><small>'+label(current())+'</small>'+(ended?'No race':costLine())+'</div>','<div class="row">'+controls+'</div>'),
 'Race night / '+today(),true,t.refused||t.pink?{}:{Bet:t.amount})
}
function takeDeal(){
 const t=talk;
 if(!t||t.refused||page!=='Terms'||race||state.pending)return;
 if(t.owner!==current()||t.course!==track||t.driver!==rival||t.day!==remaining()||t.year!==state.season.year||t.car!==opponent(rival)[1]||raceBlock())return openPage('Race');
 if(!t.pink&&t.amount>state.cash)return;
 wager=t.pink?2:1;
 talk=null;launchRace(t.pink?0:t.amount)
}
function pickRival(i){
 if(race||state.pending||!current()||locationView!=='diner'||!remaining()||!parking().includes(i))return;
 if(i===RAY&&!qualified())return rayRefusal();
 rival=i;
 if(titleRace()){track=roadFinal()?1:0;wager=track+1}
 page='Race';article.scrollTop=0;meet()
}
function pickTrack(i){
 if(titleRace()&&wager&&i!==(roadFinal()?1:0))return;
 track=i;
 meet()
}
function pickBet(i){
 if(titleRace()&&i){
   const required=roadFinal()?1:0;
   if(i!==required+1)return;
   track=required
 }
 wager=i;meet()
}
