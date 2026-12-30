"use strict";

function goDiner(){
 if(race||state.pending)return;
 if(!current())return emptyGarage();
 if(!remaining())return openPage('Calendar');
 if(missingParts(current()).length)return bench(0,current().p.indexOf(null));
 if(locationView!=='diner')parking(true);
 setVenue('diner');wager=1;paintDiner()
}
function driverArt(i){
 if(i<5)return '<i class="local driver'+i+'"></i>';
 if(i>=TOBY)return '<i class="local challenger" style="background-position:'+(i-TOBY)*50+'% center"></i>';
 const x=(i-5)%5*25,y=i<10?0:100;
 return '<i class="local newcomer" style="background-position:'+x+'% '+y+'%"></i>'
}
function paintDiner(){
 const q=standingsForSeason();
 const cars=parking().map((i,j)=>{
   const [name,c]=opponent(i),m=stats(c);
   const mark=i===RAY?(!qualified()?'Just visiting':champion()?'Rematch':roadFinal()?'Road final':'Drag final'):q.scores[i][0]?(q.scores[i][1]?'Rematch':'Road open'):q.scores[i][1]?'Strip open':'Both open';
   return '<button class="space slot'+j+'" onclick="pickRival('+i+')" aria-label="Challenge '+name+' in the '+label(c)+'"><div class="parked"><div class="shadow"></div>'+art(c)+''+driverArt(i)+'</div>'+
     '<div class="lotTag"><span><strong>'+name+'</strong><em>'+label(c)+' · '+m.hp+' hp'+(state.season.parking.prepared?.[i]?' · Tuned':'')+'</em></span><b>'+mark+' ›</b></div></button>'
 }).join('');
 const foot='<div class="lotFoot"><span><small>Your car</small>'+label(current())+' · '+stats(current()).hp+' hp</span><button onclick="openPage(\'Calendar\')">'+seasonGoal()+' ›</button></div>';
 venue.innerHTML=placeBar(true)+'<div class="lotPrompt">Choose a rival</div><div class="parking">'+cars+'</div>'+foot
}

function raceTabs(names,selected,action,isBet=false){
 const final=titleRace();
 if(!final&&(!isBet||track))return tabs(names,selected,action);
 const course=roadFinal()?1:0;
 return '<div class="tabs">'+names.map((name,i)=>{
   const locked=final?(isBet?i>0&&i!==course+1:wager&&i!==course):i===2;
   return '<button class="'+(selected===i?'selected':'')+'" onclick="'+action+'('+i+')" '+(locked?'disabled':'')+'>'+name+'</button>'
 }).join('')+'</div>'
}
function raceGoal(){
 if(!wager)return 'Free tests never count toward the title.';
 if(champion())return 'County title secured. No second bonus this season.';
 if(titleRace())return roadFinal()?'Win Ray’s car and the '+money(titleBonus)+' title bonus. Lose your car if he wins.':'Beat Ray for cash to unlock the road final. '+(current()?.id===0?'The 440 conversion is available in Workshop under Engine.':'');
 if(qualified())return parking().includes(RAY)?'Ray is at the diner.':'You qualify. Look for Ray on another visit.';
 if(standingsForSeason().ready)return 'Bring at least 400 hp to race Ray.';
 const q=standingsForSeason();
 if(canEarn(rival,track,q))return 'Beat '+rivals[rival][0]+' on '+routes[track][0]+' to advance.';
 return 'Rematch. Win the bet without adding a qualifying win.'+(canEarn(rival,1-track,q)?' Try '+routes[1-track][0]+'.':'')
}

function showOpponent(c){
 const panel=$('#rivalPreview');
 if(!panel||typeof panel.getContext!=='function')return;
 const g=panel.getContext('2d'),d=driver(c,0);
 let angle=.54;
 function render(){
   if(panel!==$('#rivalPreview')||page!=='Race')return;
   g.clearRect(0,0,600,202);
   chaseCar(g,d,300,182,c.id===7?193:214,false,angle,12)
 }
 function update(e){
   const b=panel.getBoundingClientRect();
   angle=clamp((e.clientX-b.left)/b.width*2-1,-1,1);
   render()
 }
 panel.onpointerdown=e=>{panel.setPointerCapture(e.pointerId);update(e)};
 panel.onpointermove=e=>{if(e.buttons===1||e.pointerType==='touch')update(e)};
 panel.onkeydown=e=>{
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
     e.preventDefault();angle=clamp(angle+(e.key==='ArrowRight'?.12:-.12),-1,1);render()
   }
 };
 for(const art of [rear,profileArt,tails,flanks,coupe])if(!art.naturalWidth&&art.addEventListener)art.addEventListener('load',render,{once:true});
 render()
}
function meet(){
 if(!remaining()){page='Calendar';return calendar()}
 if(!parking().includes(rival))return goDiner();
 const [name,c]=opponent(rival);
 const score=standingsForSeason().scores[rival];
 const gearbox=transmission(current());
 const courseMark=t=>rival===4?(champion()||(!t&&roadFinal())?'Won':t?'For cars':'Cash'):score[t]?'Won':'Open';
 const left='<small>'+(titleRace()?(roadFinal()?'Championship final':'Championship qualifier'):'Challenging')+'</small><h2 class="gold">'+name+'</h2>'+line('Car',label(c))+line('Power',stats(c).hp+' hp')+line('Weight',pounds(stats(c).kg)+' lb')+line('Pier Strip',courseMark(0))+line('Cliff Road',courseMark(1))+'<br>'+btn('‹ Diner','goDiner()');
 const right='<div class="rivalStand"><canvas width="600" height="202" tabindex="0" id="rivalPreview" aria-label="Rotate '+label(c)+' with arrow keys or drag"></canvas><div><b>'+label(c)+'</b><span>Drag to rotate</span></div></div><small>'+routes[track][1]+' / '+distanceLeft(routes[track][2])+' / '+(nightOut()?'Night':'Sunset')+' / '+roadLimit(track)+' mph limit</small>'+raceTabs(['Pier Strip','Cliff Road'],track,'pickTrack')+'<small>Stakes</small>'+raceTabs(['Free run','Cash','For cars'],wager,'pickBet',true)+line('Your gearbox',gearbox?.name??'Empty')+'<p class="note">On green, press E for '+(gearbox?.auto?'Drive. Shifts are automatic.':'first gear. Lift to shift with E or Q.')+' An early start loses the race.</p><p class="note">Patrols can stop you for speeding. Fines cost $20 to $75. If you cannot pay, you spend three days in jail.</p>';
 const reason=raceBlock();
 const bet=wager===1&&!reason?bettingLine().open:0;
 const desc=reason||(wager===2?(titleRace()?'Pink slips. ':'Ask for pink slips. ')+wagerTerms():wager===1?'Bet '+money(bet)+(track?'. Accept, counter or walk away.':'. Cash only on Pier Strip.'):'No prize or title progress. Damage and repair costs still apply.');
 const goal=raceGoal();
 const overview='<button class="raceDate" onclick="openPage(\'Calendar\')"><b>'+calendarLine()+'</b><span>'+seasonGoal()+' ›</span></button>';
 const tank='<div class="tank"><div><small>Cost per start</small><b>'+costLine()+'</b></div><div class="row"><b>'+gallons()+' gal left</b>'+fuelButtons()+'</div></div>';
 panel('Race night',overview+'<div class="grid"><div>'+left+'<p class="note">'+goal+'</p></div><div>'+right+'<p class="raceTerms">'+desc+'</p></div></div>'+tank+bar('<div><small>Your ride</small>'+label(current())+' · '+stats(current()).hp+' hp</div>',btn(wager===2?(titleRace()?'Review pink slips':'Propose cars'):wager?'Negotiate':'Start test','start()',true,!!reason)),(state.best[recordSlot(track)]?'Best '+state.best[recordSlot(track)].toFixed(2)+' s':'Pacific County'),true,bet?{...fuelQuote(),Bet:bet}:fuelQuote());
 showOpponent(c)
}
