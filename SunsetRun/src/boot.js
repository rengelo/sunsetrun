"use strict";

try{let data=JSON.parse(localStorage.getItem(key));if(data?.cars?.length||data?.noRide&&data?.cars?.length===0)state=migrateCareer(data)}catch{saved=false}

$('#opts').innerHTML=icon('opts');$('#pause').innerHTML=icon('pause');$('.hint').innerHTML=icon('help')+' How to play';
const links=['Garage','Race','Classifieds','My cars'];
$('#menu').innerHTML=links.map(n=>`<button onclick="openPage('${n}')">${icon(n==='Garage'?'Workshop':n)}${n==='Garage'?'<span>Garage<small>Inspect &amp; upgrade</small></span>':n==='Classifieds'?'<span>Classifieds<small>Auto parts &amp; cars</small></span>':n}</button>`).join('');
// Build 44 left unpaid tickets on a permanent game over screen.
if(state.jailed){
 const ticket=state.season.events.at(-1)?.ticket;
 if(ticket?.short){serveJail(state.season,ticket);state.ticketOpen=true}
 delete state.jailed;save()
}
recoverInterruptedBet();home();

window.addEventListener('keydown',e=>{
 if(e.code==='Escape'||race&&e.code==='KeyP'){if(!e.repeat){if(race&&!race.paused)pause();else closePage()}return}
 if(race&&!race.paused){if(e.repeat&&['KeyE','KeyQ'].includes(e.code))return;if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault();input(e.code,true)}
});
window.addEventListener('keyup',e=>input(e.code,false));
window.addEventListener('blur',pause);window.addEventListener('resize',()=>{if(race){resizeRoad();renderRoad(race)}});
for(let evt of ['pointerdown','pointerup','pointercancel','lostpointercapture'])$('#pedals').addEventListener(evt,e=>{
 let el=e.target;if(!el.dataset.k)return;
 let down=evt==='pointerdown';if(down)el.setPointerCapture(e.pointerId);
 el.classList.toggle('down',down);input(el.dataset.k,down)
});
modal.onclick=e=>{if(e.target===modal)closePage()};
initRadio();
if(state.ticketOpen)showTicket();else if(state.season.crown?.pending)showCrown();else if(state.pending)showDamage();else if(!current())emptyGarage();
