"use strict";

// A season is 60 race days, July 1 to August 29. Seasons finished before this
// rule had 30, and career.short counts them, so old race logs keep their dates.
const seasonDays=60,shortDays=30;
function remaining(){return seasonDays-state.season.events.length}
// Calendar date of a race day, counted from 0.
function raceDate(i){return i<31?['July',i+1]:['August',i-30]}
const dateName=i=>raceDate(i).join(' ');
const lastDate=dateName(seasonDays-1);
function nowDate(season=state.season){return raceDate(Math.min(seasonDays-1,season.events.length))}
// Race days since the career's first July, across all seasons.
function careerDay({season,career}=state){
 const years=season.year-1973;
 return career.short*shortDays+(years-career.short)*seasonDays+season.events.length
}
function today(){const [month,day]=nowDate();return month.slice(0,3)+' '+day}
function timeLeft(){return remaining()===0?'Season over':remaining()===1?'Final day':remaining()+' days left'}
function calendarLine(){return today()+' · '+timeLeft()}
function gallons(c=current()){return c.fuel??16}
function fuelCost(){return track?3:1.5}
function testWear(){return track?.2:.1}
function dateChip(){
 const [month,day]=nowDate();
 $('#calendarButton').innerHTML='<span class="tear">'+month.slice(0,3).toUpperCase()+'<b>'+day+'</b></span><span class="when"><strong>Calendar</strong><span>'+timeLeft()+' · '+gallons()+' gal</span></span>';
 $('#seasonYear').textContent=state.season.year
}
function recordStart(stake){
 const c=current(),used=fuelCost();
 c.fuel=gallons(c)-used;
 if(!wager)wearParts(c,track,true);
 const event={rival,track,wager,stake,used,night:nightOut(),result:wager?'Start':'Test',car:c.id,hp:stats(c).hp};
 if(!wager)event.testInProgress=true;
 state.season.events.push(event);
 save();return event
}
function fuelOrder(){return Math.min(Math.ceil(16-gallons()),state.cash)}
function fuelAction(n){return n>=16-gallons()?'Fill tank':'Add '+n+' gal'}
function fuelQuote(){
 const price=fuelOrder();
 return price?{[fuelAction(price)]:price}:{}
}
function fuelButtons(){
 const room=16-gallons(),can=fuelOrder();
 if(!can)return room?'<span class="note">Fuel costs $1 per gallon.</span>':'<span class="note">Tank full</span>';
 return (can>1?btn('1 gal · $1','refuel(1)'):'')+btn(fuelAction(can)+' · '+money(can),'refuel('+can+')')
}
function refuel(n){
 const c=current();
 if(race||state.pending||!Number.isInteger(n)||n<1||n>state.cash||n>Math.ceil(16-gallons()))return;
 c.fuel=Math.min(16,gallons()+n);state.cash-=n;save();home();show()
}

function calendar(month=+(nowDate()[0]==='August')){
 const {year,events}=state.season,n=remaining(),won=champion();
 const start=(new Date(Date.UTC(year,6+month,1)).getUTCDay()+6)%7;
 let grid=['Mo','Tu','We','Th','Fr','Sa','Su'].map(day=>'<b>'+day+'</b>').join('')+'<i></i>'.repeat(start);
 const first=month*31;
 for(let i=first;i<first+31;i++){
   if(i>=seasonDays){grid+='<div class="idle" title="No racing">'+raceDate(i)[1]+'</div>';continue}
   const e=events[i],now=i===events.length;
   const tag=e?e.result:now?'Today':i===seasonDays-1?'Final':'';
   const hint=e?.result==='Jail'?'County jail / Unpaid speeding ticket':e?(e.jumped?'False start / ':'')+routes[e.track][0]+' / '+rivals[e.rival][0]+' / '+(e.night?'Night / ':'')+(e.ticket?(e.ticket.short?'Jail in place of ':'Ticket ')+money(e.ticket.fine):e.wager?e.result:'Car test')+(e.wager===2?' / Cars':e.stake?' / '+money(e.stake):''):'';
   grid+='<div class="'+(now?'today':e?.result==='Jail'?'custody':e?'past':i===seasonDays-1?'deadline':'')+'" title="'+hint+'">'+raceDate(i)[1]+'<span>'+tag+'</span></div>'
 }
 const stage='<div class="month"><div class="between"><h3>'+raceDate(first)[0]+' '+year+'</h3><b>'+timeLeft()+'</b>'+btn(month?'‹ July':'August ›','calendar('+(1-month)+')')+'</div><div class="dates">'+grid+'</div></div>';
 const q=standingsForSeason();
 const mark=won=>won?'<b class="earned">Won</b>':'<span>Open</span>';
 const standings='<div class="qualRows"><div class="qualLine qualHead"><span>Rival</span><span>Pier Strip</span><span>Cliff Road</span></div>'+
   drivers.map(i=>'<div class="qualLine"><span>'+rivals[i][0]+'</span>'+q.scores[i].map(mark).join('')+'</div>').join('')+'</div>';
 const status=won?'Defeated':!n?'Season over':!qualified(q)?(q.ready?'Needs 400 hp':'Locked'):roadFinal()?'Road final':'Drag final';
 const ray='<div class="rayRow"><div class="stat"><span>'+rivals[4][0]+'</span><b>'+status+'</b></div><em class="rayAdvice">“'+rayAdvice(q)+'”</em></div>';
 const message=n?(won?'Title secured. The rest of the summer is yours to race.':qualified(q)?'Ray usually stops by. Beat him for cash on Pier Strip, then for cars on Cliff Road. He returns for the road final and the last two days. The title pays '+money(titleBonus)+'.':rayRequirements+' Bet cash on the strip and cash or cars on the road.'):
 (won?'You won the county title.':'The championship deadline passed without a title.')+' Start the next season with your cars, spares, cash and records. Qualification starts over.';
 const right='<div class="standings"><small>'+seasonGoal(q)+'</small>'+ray+'<p class="note plan">'+message+'</p>'+standings+'</div>';
 const left='<div>'+stage+'<p class="note plan">One day per start. Tests give no credit. Out means a crash or retirement. Jail costs the next three race days.</p></div>';
 const tank='<div class="tank"><div><small>'+models[current().id].name+' / Fuel</small><b>'+gallons()+' of 16 gal</b></div><div class="row">'+fuelButtons()+'</div></div>';
 panel(n?'Championship calendar':won?'Season won':'Season over','<div class="grid">'+left+right+'</div>'+tank+
 bar(btn('Garage','closePage()'),n?btn('Race night',"openPage('Race')",true):btn('Start July '+(year+1),'nextSeason()',true)),'Deadline '+lastDate+', '+year,true,fuelQuote());
}
function nextSeason(){
 if(remaining()||race||state.pending)return;
 setVenue('workbay');paintGarage(false);page='Calendar';
 const last=state.season.parking;
 bankSeason();
 state.season={year:state.season.year+1,events:[]};state.badges=0;
 // Remember the last visitors without carrying over the old field or standings.
 if(last)state.season.parking={day:-1,ids:last.regular||last.ids};
 wager=1;rival=track=0;save();home();calendar()
}
