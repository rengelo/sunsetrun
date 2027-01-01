"use strict";

// Save the loss before the impact effect so reloading cannot erase the bill.
function registerLoss(){
 if(state.pending)return;
 const d=race.you,f=d.failure;
 if(!f)return;
 const [name,,stake]=race.rival;
 state.races++;
 if(race.event){delete race.event.testInProgress;race.event.result=wager?'Out':'Test'}
 storeCondition(current(),d);
 if(wager)wearParts(current(),race.track);
 const loss=wager===1?stake:0;
 state.cash-=loss;
 // Settle a wreck as a loss first. The fine uses the pursuit peak because
 // the collision itself can bring the car below the speed limit.
 if(f.kind==='body'&&race.patrol?.mode==='chase'){
   chargeTicket(race.event,pursuitTicket(race,f.speed*2.23694,false,true));
 }
 state.pending={...f,wager,loss,name,ticket:race.event?.ticket,damageSaved:true,course:routes[race.track][0],...estimateDamage(current(),f)};
 save()
}
function showDamage(){
 const p=state.pending,c=current();
 if(!p)return;
 wager=0;page='Result';article.scrollTop=0;
 const ticket=p.ticket?(p.ticket.short?'Unpaid '+money(p.ticket.fine)+' ticket. Three days in jail. ':'Speeding fine paid: '+money(p.ticket.fine)+'. '):'';
 const sub=p.course+' / Did not finish / '+label(c);
 if(p.wager===2||(!p.wager&&p.kind!=='body')||(!p.wager&&!p.damageSaved)){
   if(p.wager===2){surrender(p.name);if(!current()&&ticket)state.noRide+=' '+ticket}
   delete state.pending;save();home();
   if(p.wager===2){
     const id=rivals.findIndex(e=>e[0]===p.name);
     return lossPoster({title:'Race lost',course:p.course,opponentCar:opponent(Math.max(0,id))[1],who:p.name,stake:0,bet:2,ride:c,reason:ticket+'Did not finish. '+p.cause+' at '+Math.round(p.speed*2.23694)+' mph. No repair bill.'})
   }
   const note='Test ended. No repair bill. The day, fuel and part wear still count.';
   panel(p.total?'Total loss':p.cause,'<p>'+note+'</p>'+bar(btn('Garage','closePage()'),btn(remaining()?'Race again':'Season results',"openPage('Race')",true)),sub);
   return
 }
 const body=p.kind==='body',engine=p.kind==='engine';
 const history=c.repairs||0;
 const explanation=p.total?(history>=3?'This frame has already been rebuilt three times. It cannot take another repair.':'The impact bent the frame beyond repair.'):
 body?'Repairs restore the car to full condition with stock tires. All other upgrades stay fitted.':
 engine?'The engine, intake and exhaust need replacing. The shop will fit stock parts.':'The transmission failed under load. The shop will fit a stock gearbox.';
 let quote=(p.wager?line('Wager lost',money(p.loss)):line('Free test','No wager'))+line('Crash repairs so far',history)+line('Scrap value',money(p.scrap));
 if(p.ticket)quote+=line(p.ticket.short?'Unpaid ticket':'Speeding fine',money(p.ticket.fine));
 if(!p.total)quote+=line(body?'Repair bill':'Replacement parts',money(p.cost));
 let note=!p.total&&state.cash<p.cost?'You are '+money(p.cost-state.cash)+' short of the repair bill. ':'';
 if(state.cars.length===1)note+='If you scrap your last car, the yard gives you a worn Marlin with no resale value.';
 const fault=p.cause||'Mechanical failure';
 const actions=btn('Scrap for '+money(p.scrap),'scrapAsk()',p.total)+(p.total?'':btn((body?'Repair for ':'Replace for ')+money(p.cost),'resolveDamage(false)',true,state.cash<p.cost));
 const lead=p.total?'Frame beyond repair.':body?'Collision repair · '+money(p.cost):p.cause;
 const headline=p.total?'Total loss':body?'Wiped out':engine?'Engine blown':'Gearbox gone';
 ending({title:headline,kicker:p.course+' &nbsp; / &nbsp; Did not finish',lead,style:'wreck',
   story:ticket+(body?fault+' at '+Math.round(p.speed*2.23694)+' mph. ':'')+explanation+' '+note+
      '<span class="endBalance">'+(p.wager?money(p.loss)+' lost &nbsp; · &nbsp; ':'')+money(state.cash)+' left</span>',
   amounts:p.total?{Scrap:p.scrap}:{Repair:p.cost,Scrap:p.scrap},
   scene:'<div class="rivalHero">'+art(c)+'</div>',details:quote+line('Car',label(c)),actions})
}
function scrapAsk(){
 if(!state.pending)return;
 panel('Scrap your '+models[current().id].name+'?', '<p>The yard keeps the car and all its parts. This is permanent.</p>'+bar(btn('Back','showDamage()'),btn('Scrap for '+money(state.pending.scrap),'resolveDamage(true)',true)),label(current()),false,{Scrap:state.pending.scrap})
}
function resolveDamage(scrap){
 const p=state.pending,c=current();
 if(!p||race||p.wager===2)return;
 if(scrap){
   state.cash+=p.scrap;removeCar(state.active);
   if(!state.cars.length)state.cars.push({...car(1,5,undefined,55),salvage:true})
 }else{
   if(p.total||state.cash<p.cost)return;
   state.cash-=p.cost;
   if(p.kind==='body'){restoreBody(c);c.repairs=(c.repairs||0)+1;replacePart(c,4,shopPart(c,4,0))}
   if(p.kind==='engine'){for(let i=0;i<3;i++)replacePart(c,i,shopPart(c,i,0));c.tune=0}
   if(p.kind==='box'){replacePart(c,3,shopPart(c,3,0));c.final=3.55}
 }
 delete state.pending;save();closePage();
}
function leave(){settle(true)}
function settle(quit=false,rollToStop=false){
 if(!race||race.rollout)return;
 if(race.finish?.police)return settleTicket();
 if(failed(race.you))registerLoss();
 if(!state.pending&&!quit&&!race.finish)return;
 if(state.pending){if(race.staked)radioCue='defeat';stopRace(true);showDamage();return}
 const jumped=!!race.finish?.jumped;
 let r=race,win=!quit&&r.finish.win,c=current(),title=win?'Race won':quit?'Forfeit':'Race lost',result='',prev=champion();
 state.races++;
 const [name,opp,stake]=r.rival;
 if(wager&&!jumped)wearParts(c,r.track);
 storeCondition(c,r.you);
 if(r.event)delete r.event.testInProgress;
 const repeat=win&&r.staked&&r.event.rival!==RAY&&!canEarn(r.event.rival,r.event.track,standingsForSeason());
 if(r.event)r.event.result=!r.staked?'Test':quit?'Out':win?'Win':'Loss';
 if(win&&r.staked){
   state.wins++;
   if(!badge(rival,track))state.badges+=2**(rival*2+track);
   // The car passed the power check at the start. Wear during the win cannot undo it.
   if(r.event.rival===RAY&&r.you.spec.hp>=rayHP&&standingsForSeason().ready&&!prev){
     if(!roadFinal()&&r.event.track===0&&r.event.wager===1)state.season.finalStep=1;
     else if(roadFinal()&&r.event.track===1&&r.event.wager===2)state.season.finalStep=2
   }
 }
 if(!quit&&!jumped&&(!state.best[recordSlot(track)]||r.finish.time<state.best[recordSlot(track)]))state.best[recordSlot(track)]=r.finish.time;
 if(!quit&&!jumped)logFinish(r.event,r.finish.time);
 if(r.proof)online.prove(r);
 if(wager===2){
  if(win){state.cars.push(JSON.parse(JSON.stringify(opp)));state.claimed|=1<<rival;const next=replaceRivalCar(state,rival,opp);result=label(opp)+' added at '+opp.health+'% condition. '+name+' will return in a '+models[next.id].name+'.';wager=0}
  else {result=surrender(name)}
 }else{
   const diff=r.staked?(win?stake:-stake):0;
   state.cash+=diff;result=diff===0?'No money lost.':money(Math.abs(diff))+(win?' won':' lost');
   if(wager&&state.cash<stake)wager=0
 }
 if(champion()&&!prev){state.season.crown={index:state.cars.length-1,time:r.finish.time,pending:true};state.cash+=titleBonus;title='County champion';result+=' · '+money(titleBonus)+' title bonus'}
 let details=quit||jumped?'':line('Your time',r.finish.time.toFixed(2)+' s')+(r.cpu.failure?line(name,'Out of race'):win?line('Winning margin',feet(r.finish.gap)):line(name,r.cpuTime.toFixed(2)+' s')+line('Behind by',r.finish.behind.toFixed(2)+' s'))+line('Your speed',Math.round(r.you.v*2.23694)+' mph')+line('Personal best',state.best[recordSlot(track)]?state.best[recordSlot(track)].toFixed(2)+' s':'No finish yet');
 if(!jumped&&state.cars.includes(c))details+=line('Condition after race',c.health+'%');
 let note=win?(champion()?'':qualified()?(roadFinal()?'Ray will be at the diner for the Cliff Road final.':'When Ray stops by, race for cash on Pier Strip.'):seasonGoal()):c.health<60?'Service the car in the workshop to restore condition.':!r.auto?'Shift up just before the rev limiter.':'Try more power, shorter gearing or better tires.';
 if(repeat&&!champion())note='Rematch won. Qualification unchanged. '+seasonGoal();
 if(!r.staked){
   title=quit?'Test stopped':'Test complete';
   result='No payout or title progress';
   note='Car test · '+costLine()+'.'
 }
 if(jumped){
   r.event.jumped=true;title='False start';
   const why='You selected '+(r.auto?'Drive':'first gear')+' before green.';
   details='<p>'+why+'</p>'+details;
   if(!current())state.noRide='False start. '+why+' '+state.noRide;
   note='Rev in neutral. Wait for GO before pressing E or the right bumper.'
 }
 details+=line('Calendar',calendarLine())+line('Fuel used',r.event.used+' gal');
 if(!remaining())note=(champion()?'Season complete. You won the title.':'Season over. The championship deadline has passed.');
 // Bank the result at the line. Only its presentation waits for the stop.
 save();
 if(rollToStop&&!jumped&&!quit){
   keys={};r.throttle=0;$('#hud').classList?.add('rolling');
   r.rollout={elapsed:0,rest:0,show:showResult,
     side:Math.sign(r.cpu.x-r.you.x)||-1};
   r.time=r.finish.time;
   updateHud();
   r.rollout.split=$('#split').innerHTML;
   return
 }
 showResult();
 function showResult(){
 const wonTitle=!prev&&champion();
 if(!quit&&r.staked)radioCue=wonTitle?'crown':win?'victory':'defeat';
 stopRace();
 if(wonTitle)return showCrown();
 if(jumped||(!win&&r.staked)){
   const margin=quit||jumped?0:r.finish.behind;
   const reason=jumped?'You selected '+(r.auto?'Drive':'first gear')+' before green. Wait for GO.':quit?'You walked away from the race.':'You finished '+(margin<.01?'less than 0.01':margin.toFixed(2))+(margin.toFixed(2)==='1.00'?' second':' seconds')+' behind.';
   return lossPoster({title:jumped?'False start':quit?'Race forfeited':'Race lost',course:routes[r.track][0],opponentCar:opp,who:name,rayWon:!jumped&&!quit&&r.event.rival===4,stake,bet:r.event.wager,ride:c,reason,details:jumped?'':details})
 }
 if(!current())return emptyGarage();page='Result';article.scrollTop=0;
 const prize=win&&r.event.wager===2?btn('Drive won car','drivePrize()'):'';
 panel(title,'<h2 class="gold">'+result+'</h2>'+details+'<br><p>'+note+'</p>'+bar(btn('Garage','closePage()')+prize+btn('Workshop',"openPage(\'Workshop\')"),btn('Race again',"openPage(\'Race\')",true)),routes[track][0]+' / '+name,true,r.event.wager===1?{Won:stake}:{})
 }
}
function drivePrize(){if(page==='Result'&&state.cars.length>1){idx=state.cars.length-1;choose()}}
