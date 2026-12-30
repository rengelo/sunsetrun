"use strict";

// Each driver has one qualifying win per course, regardless of car or stake. Rebuild from the season log for older saves.
function standingsForSeason(){
 const scores=rivals.map(()=>[0,0]);
 for(const e of state.season.events){
   if(e.rival===RAY||e.result!=='Win'||e.jumped||!(e.wager===1||e.wager===2)||!scores[e.rival])continue;
   if(e.track===0||e.track===1)scores[e.rival][e.track]=1
 }
 const count=t=>scores.reduce((total,p)=>total+p[t],0);
 const strip=count(0),road=count(1),beaten=scores.filter(p=>p[0]||p[1]).length;
 return {scores,strip,road,beaten,ready:strip>=targetWins&&road>=targetWins}
}
function champion(){return state.season.finalStep===2}
function qualified(q=standingsForSeason()){return q.ready&&!!current()&&stats(current()).hp>=rayHP}
function rayChance(q){
 if(qualified(q))return !champion()&&(roadFinal()||remaining()<=2)?1:.85;
 return q.strip>=5&&q.road>=5 ? .15 : 0
}
function rayRefusal(){
 const q=standingsForSeason(),lines=q.ready?rayMotorQuips:rayQuips;
 const remark=lines[state.season.parking.quip];
 page='Ray';article.scrollTop=0;talk=null;
 panel('Ray Silva','<div class="rayStop"><div class="parked">'+art(opponent(RAY)[1])+'<i class="local driver4"></i></div><div><blockquote>“'+remark+'”</blockquote><p class="note">'+rayRequirements+'</p>'+line('Pier Strip',q.strip+' / 8')+line('Cliff Road',q.road+' / 8')+line('Your car',stats(current()).hp+' hp')+'</div></div>'+bar('',btn('Back to diner','closePage()',true)),'Diner')
}
function roadFinal(){return state.season.finalStep===1}
function titleRace(){return rival===4&&qualified()&&!champion()}
function seasonGoal(q=standingsForSeason()){
 if(champion())return 'County champion';
 if(qualified(q))return roadFinal()?'Ray · Cliff Road for cars':'Ray · Pier Strip for cash';
 if(q.ready)return 'Ray · '+stats(current()).hp+' / 400 hp';
 return 'Pier Strip '+Math.min(targetWins,q.strip)+'/8 · Cliff Road '+Math.min(targetWins,q.road)+'/8'
}
function rayAdvice(q){
 if(champion())return 'You got me. The county’s yours.';
 if(!remaining())return 'Summer’s over. Find me next June.';
 if(qualified(q))return roadFinal()?'Cliff Road. Your keys against mine.':raySetup(current());
 if(q.ready){
   const c=current();
   if(c?.id===0)return 'Bring 400 hp. The 440 conversion is open at the workshop.';
   if(c&&enginePaths[c.id].limit<rayHP)return 'Bring a different car with at least 400 hp.';
   return 'Bring a car with at least 400 hp.'
 }
 if(!q.strip&&!q.road)return 'Eight different drivers on each course. Make it count.';
 const here=parking(),courses=q.strip<=q.road?[0,1]:[1,0];
 for(const course of courses){
   if((course?q.road:q.strip)>=targetWins)continue;
   const target=here.find(i=>canEarn(i,course,q));
   if(target!==undefined)return 'Beat '+rivals[target][0]+' on '+routes[course][0]+'.'
 }
 return 'See who pulls in tomorrow.'
}
function canEarn(i,t,q){return i!==RAY&&q.scores[i]?.[t]===0}
function finalRule(){
 if(!titleRace()||!wager)return '';
 if(roadFinal())return track!==1||wager!==2?'The final is on Cliff Road for pink slips.':'';
 return track!==0||wager!==1?'First beat Ray on Pier Strip for cash.':''
}

const titleBonus=2000;
function raceBlock(){
 if(!current())return 'Choose a car first.';
 const missing=missingNotice(current());
 if(missing)return missing;
 if(!track&&wager===2)return 'Pier Strip is cash only. Race for cars on Cliff Road.';
 if(!remaining())return 'The season is over.';
 if(rival===RAY&&!qualified())return rayRequirements;
 const rule=finalRule();if(rule)return rule;
 if(!parking().includes(rival))return 'This driver is not at the diner today.';
 if(gallons()<fuelCost())return 'Refuel before starting. This course needs '+fuelCost()+' gal.';
 if(wager===1&&state.cash<10)return 'You need at least $10 to make a cash offer.';

 return ''
}
function costLine(){
 return '1 day · '+fuelCost()+' gal'+(wager?'':' · '+testWear()+'% part wear')
}

function showCrown(){
 const award=state.season.crown,car=state.cars[award.index];
 if(!car)return dismissCrown(false);
 if(page==='Crown'&&radio.crown)radio.crown.currentTime=0;
 radioCue='crown';
 setVenue('workbay');page='Crown';venue.className='workbay crowned';
 const banner='<div class="laurel44"><div class="county44"><i></i>Pacific County &nbsp; / &nbsp; '+state.season.year+'<i></i></div><h1>County <em>Champion</em></h1><p>You beat Ray on Cliff Road. The Stingray is yours.</p></div>';
 const plate='<div class="prizes44"><div><small>Cliff Road</small>'+award.time.toFixed(2)+' s</div><div><small>Pink slip</small>'+label(car)+'</div><div><small>Title bonus</small>+'+money(titleBonus)+'</div></div>';
 const buttons='<div class="actions44">'+btn('Replay','showCrown()')+btn('Garage','dismissCrown(false)')+btn('Drive Stingray','dismissCrown(true)',true)+'</div>';
 venue.innerHTML='<div class="spot44"></div>'+banner+paintGarage(true,car)+'<div class="award44">'+plate+buttons+'</div>'
}
function dismissCrown(drive){
 const award=state.season.crown;
 if(!award?.pending)return;
 if(drive&&state.cars[award.index])state.active=award.index;
 delete award.pending;radioCue=null;save();goGarage(false);home()
}
