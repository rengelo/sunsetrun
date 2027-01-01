"use strict";

function start(){
 if(!current())return emptyGarage();
 if(race||state.pending)return;
 if(raceBlock()){openPage('Race');return}
 if(wager)return negotiate();
 launchRace(0)
}

const newSeed=()=>Math.floor(Math.random()*4294967296);
function launchRace(stake){
 if(race||launching||state.pending||!current()||raceBlock()||(wager===1&&(!Number.isInteger(stake)||stake<10||stake>state.cash)))return;
 const entry=opponent(rival);
 entry[2]=stake;
 const event=recordStart(stake);
 // A signed in race waits for the service to record the start and pick the seed.
 if(online.ranked())return requestStart(event,entry);
 beginRace(event,entry,newSeed())
}
function beginRace(event,entry,seed,proof=false){
 race=prepareRace({seed,course:track,you:current(),entry,assist:state.assist});
 Object.assign(race,{event,staked:!!wager,night:event.night,paused:false,count:4,proof});
 keys={};modal.hidden=true;page='';venue.hidden=true;venue.inert=true;$('#garage').hidden=true;canvas.style.display='block';$('#hud').hidden=false;
 $('#hud').classList?.remove('rolling');
 $('#pedals').innerHTML=`
   <div class="steering">
     <button data-k="ArrowLeft" aria-label="Left">◀</button>
     <button data-k="ArrowRight" aria-label="Right">▶</button>
     <button id="engage" data-k="KeyE">${race.auto?'Drive':'1st'}</button>
   </div>
   <div class="braking">
     ${race.auto?'':`<div id="shifts" hidden>
       <button data-k="KeyQ" aria-label="Shift down">−</button>
       <button data-k="KeyE" aria-label="Shift up">+</button>
     </div>`}
     ${track?'<button data-k="Space" aria-label="Handbrake">HB</button>':''}
     <button data-k="ArrowDown">Brake</button>
     <button data-k="ArrowUp">Gas</button>
   </div>`;
 syncRadio();resizeRoad();sprite(current());sprite(entry[1]);try{engine()}catch{stopMotor();sound=null;master=null;roadLoops.clear()}updateHud();renderRoad(race);kick()
}
function kick(){last=performance.now();lag=0;frame=requestAnimationFrame(loop)}
function pause(){
 if(race?.finish?.police)return settle();
 if(race?.rollout)return;
 if(race&&failed(race.you)&&!race.paused){settle();return}
 if(!race||race.paused)return;race.paused=true;cancelAnimationFrame(frame);keys={};audioLevel();
 document.querySelectorAll('#pedals button').forEach(e=>e.classList.remove('down'));
 const instructions=touchRace()?
   'Steer on the left. Gas and Brake are on the right.'+(race.track?' Tap HB for the handbrake.':'')+' On green, tap '+(race.auto?'Drive. Your car shifts automatically.':'1st. Lift off Gas to shift with + or − above the pedals.'):
   'W or ↑ for throttle. S or ↓ to brake. A and D to steer. Tap Space for the handbrake on Cliff Road. Start in neutral. Press E or the right bumper on green for '+(race.auto?'Drive. Your car shifts automatically.':'first gear. Lift to shift. E shifts up and Q shifts down.');
 panel('Paused','<p>'+instructions+' An early shift loses the race.</p><br><p>'+(wager===2?'Leaving forfeits your car.':wager===1?'Leaving forfeits '+money(race.event.stake)+'.':'The test day, fuel, wear and damage still count.')+'</p>'+bar(btn('Leave race','leave()'),btn('Resume','resume()',true)),routes[track][0],false,wager===1?{Bet:race.event.stake}:{})
}
function resume(){modal.hidden=true;race.paused=false;audioLevel();kick()}
// A wreck leaves the broken windshield up behind the result.
function stopRace(wrecked=false){
 const pane=wrecked&&!windshield.hidden;
 cancelAnimationFrame(frame);race=null;audioLevel();keys={};$('#hud').hidden=true;$('#hud').classList?.remove('rolling');canvas.style.display='none';setVenue('workbay');paintGarage(false);home();
 if(pane)holdWindshield()
}
