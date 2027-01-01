"use strict";

// The race has one possible speed check. All pursuit distances are in metres.
// Draw once at the start so the encounter rate does not depend on frame rate.
const roadLimit=t=>t?55:65;
const patrolChance=.14;
const patrolPace=.90;
function nightOut(day=state.season.events.length,year=state.season.year){
 return (day*2+year-1973)%5>=3
}
function assignPatrol(r,random=Math.random){
 r.limit=roadLimit(r.track);
 if(random()<patrolChance)r.patrol={station:r.length*(.23+.32*random()),mode:'watch'}
}
function chaseStep(r,dt){
 const p=r.patrol,a=r.you;
 if(!p||r.neutral||a.failure||r.finish)return;
 const mph=a.v*2.23694;
 if(p.mode==='watch'){
   if(a.s<p.station)return;
   if(mph<=r.limit){p.mode='clear';return}
   Object.assign(p,{mode:'chase',age:0,gap:56,early:Math.max(3,(a.v-r.limit/2.23694)/6.7+1),speed:a.v*patrolPace,peak:mph});
 }
 if(p.mode!=='chase')return;
 p.age+=dt;p.peak=Math.max(mph,p.peak);
 // Scale the whole speed curve so the patrol also starts slower on a fast pass.
 const target=(r.track?88:105)*patrolPace/2.23694;
 p.speed+=clamp(target-p.speed,-3.6*dt*patrolPace,5.1*dt*patrolPace);
 p.gap+=(a.v-p.speed)*dt;
 const yielded=mph<=r.limit,early=yielded&&p.age<=p.early;
 if(yielded||p.age>p.early&&p.gap<=5){
   r.finish={police:pursuitTicket(r,mph,early,yielded)};
 }else if(p.gap>=102||a.s>=r.length){
   p.mode='escaped';p.until=r.time+2.25;r.event.escaped=true
 }
}
function pursuitTicket(r,mph,early=false,usePeak=false){
 const p=r.patrol,peak=Math.max(mph,p.peak);
 const excess=Math.max(1,Math.round((usePeak?peak:mph)-r.limit));
 const fine=early?20:Math.min(75,20+Math.ceil(excess/4)*5);
 p.mode='stopped';
 return {fine,early,speed:Math.round(mph),limit:r.limit,peak:Math.round(peak)}
}
function sirenFrame(){
 const p=race?.patrol,v=motorBus;
 if(!v||!sound)return;
 const active=p?.mode==='chase';
 if(active&&!v.siren){
   const osc=sound.createOscillator(),gain=sound.createGain();
   osc.type='triangle';osc.frequency.value=585;gain.gain.value=0;
   osc.connect(gain);gain.connect(v.bus);osc.start();
   v.siren={osc,gain};v.all.push({source:osc})
 }
 if(!v.siren)return;
 const {osc,gain}=v.siren;
 if(active)osc.frequency.setTargetAtTime(810-260*Math.cos(p.age*4.8),sound.currentTime,.028);
 gain.gain.setTargetAtTime(active?.44+.4*clamp(1-p.gap/80,0,1):0,sound.currentTime,.035)
}
function chaseMessage(r){
 const p=r.patrol,box=$('#alert44');
 if(!box)return;
 let html='';
 if(!r.rollout&&!r.you.failure&&!r.finish&&p){
   if(p.mode==='chase'){
     html='<b>POLICE</b><span>'+(p.age<=p.early?'Brake to '+r.limit+' mph for $20':'Slow down or outrun them')+'</span>'
   }else if(p.mode==='escaped'&&r.time<p.until)html='<b>Patrol lost</b><span>No fine</span>'
 }
 if(html!==r.lastAlert){
   r.lastAlert=html;box.hidden=!html;box.innerHTML=html;box.className=p?.mode==='escaped'?'clear44':''
 }
}
// The ticket date already counts as a race. Jail only uses future days in this season.
function serveJail(season,ticket){
 if(ticket.jailDays!=null)return;
 ticket.jailDays=Math.min(3,Math.max(0,seasonDays-season.events.length));
 for(let d=0;d<ticket.jailDays;d++)season.events.push({result:'Jail'})
}
function chargeTicket(ev,t){
 if(ev.ticket)return;
 ev.ticket=t;
 t.short=state.cash<t.fine;
 if(t.short)serveJail(state.season,t);
 else state.cash-=t.fine;
 t.balance=state.cash
}
function settleTicket(){
 const r=race,ev=r.event,t=r.finish.police;
 if(ev.ticket)return;
 ev.result='Ticket';delete ev.testInProgress;
 state.races++;
 if(r.staked)wearParts(current(),r.track);
 storeCondition(current(),r.you);
 chargeTicket(ev,t);state.ticketOpen=true;
 save();stopRace();showTicket()
}
function showTicket(){
 const events=state.season.events,ev=events.findLast(e=>e.ticket),t=ev.ticket;
 const issued=events.indexOf(ev);
 const release=remaining()?'You can race again on '+dateName(events.length)+'.':'The season is over. You can race again next July.';
 page='Ticket';
 const note=t.short?'You could not pay the '+money(t.fine)+' fine. You served three days in jail instead. '+release:
  t.early?'You slowed to the posted limit when the siren sounded.':'The patrol caught you after a pursuit.';
 const bet=ev.wager===2?'You keep your car.':ev.wager?'Your '+money(ev.stake)+' wager is cancelled.':'No wager.';
 const action=btn(!remaining()?'Season results':t.short?'View calendar':'Garage','dismissTicket()',true);
 const slip='<section class="citation44"><div class="policeSeal">★</div><small>Pacific County &nbsp; / &nbsp; Traffic Division</small><h2>Speeding ticket</h2>'+
   line('Issued',dateName(issued)+', '+state.season.year)+line('Course',routes[ev.track][0])+line('Limit',t.limit+' mph')+line('Peak speed',t.peak+' mph')+
   '<div class="amount44"><span>'+(t.short?'Fine waived':'Fine paid')+'</span><strong>'+money(t.fine)+'</strong></div></section>';
 panel(t.short?'County jail':'Pulled over','<div class="grid">'+slip+'<div class="verdict44"><small>'+(t.short?'Time served':'Race called off')+'</small><h2>'+(t.short?'Three days in jail':t.early?'You pulled over':'Caught speeding')+'</h2><p>'+note+'</p><p>'+bet+' No win or time recorded.</p>'+line('Fuel used',ev.used+' gal')+line('Cash',money(t.balance))+'</div></div>'+bar('<span class="note">'+calendarLine()+'</span>',action),'Highway patrol &nbsp; / &nbsp; '+(ev.night?'Night':'Sunset'),false,{[t.short?'Waived':'Fine paid']:t.fine})
}
function dismissTicket(){
 const review=!remaining()||state.season.events.at(-1)?.result==='Jail';
 delete state.ticketOpen;save();goGarage(false);
 if(review)openPage('Calendar')
}
