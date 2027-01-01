"use strict";

function refreshVenue(){
 if(locationView==='workbay')paintGarage(current()!==parkedCar);
 if(locationView==='diner'&&current())paintDiner()
}

function home(){
 $('#garage').inert=locationView!=='title'||!current()||!modal.hidden;
 if(!current()){$('#hero').style.display='none';$('#spec').innerHTML='';$('#cash').innerHTML=icon('cash')+money(state.cash);return}
 dateChip();
 let c=current(),m=stats(c);
 $('#hero').style.cssText=paintStyle(c);
 $('#wins').innerHTML=icon('wins')+plural(state.wins,'win')+' / '+plural(state.races,'race');
 $('#cash').innerHTML=icon('cash')+money(state.cash);
 $('#sound').innerHTML=icon(state.sound?'on':'off');
 $('#spec').innerHTML=[['Current ride',label(c)],['Power',m.hp+' <span>HP</span>'],['Weight',pounds(m.kg)+' <span>LB</span>'],['Condition',c.health+'%']].map(([a,b])=>'<div><small>'+a+'</small><strong>'+b+'</strong></div>').join('');
}

function cashStrip(amounts,closable=false){
 const figures=Object.entries({Cash:state.cash,...amounts}).map(([name,value])=>
   '<div><small>'+name+'</small><strong>'+money(value)+'</strong></div>').join('');
 const close=closable?'<button aria-label="Close" onclick="closePage()">'+icon('close')+'</button>':'';
 return '<div class="cashStrip"><div class="figures" aria-live="polite">'+figures+'</div>'+close+'</div>'
}
function showDialog(heading,body,style=''){
 const top=article.scrollTop;
 modal.hidden=false;modal.className=style;venue.inert=true;$('#garage').inert=true;
 $('#panelTop').innerHTML=heading;
 article.innerHTML=body;
 $('#panelBottom').innerHTML='';
 // Keep panel navigation and actions outside the scrolling content. Controls
 // nested in a list or form stay with the items they operate on.
 for(const el of document.querySelectorAll('article > .tabs, article > .raceDate'))$('#panelTop').append(el);
 for(const el of document.querySelectorAll('article > .tank, article > .bar'))$('#panelBottom').append(el);
 article.scrollTop=top;
}
function panel(title,body,sub='Garage',closable=true,amounts={}){
 showDialog(cashStrip(amounts,closable)+`<div class="head"><div><small>${sub}</small><h1>${title}</h1></div></div>`,body)
}
function closePage(){
 if(launching)return;
 if(state.ticketOpen)return dismissTicket();
 if(page==='Crown')return dismissCrown(false);
 if(radioCue!=null){radioCue=null;syncRadio()}
 if(!race&&modal.hidden){if(locationView==='diner')goGarage();else if(locationView==='workbay')titleScreen();return}
 if(page==='Trade'&&trade)return cancelTrade();
 if(!current()){if(state.cash>=minPrice())goGarage(false);return}
 if(state.pending&&!race){showDamage();return}
 if(race?.you.failure)return;
 if(race){if(race.paused)resume();return}
 talk=null;modal.hidden=true;page='';venue.inert=false;clearWindshield();home();refreshVenue()
}
function openPage(p){
 if(race||launching)return;
 trade=null;
 talk=null;
 if(!current())return emptyGarage();
 if(state.pending)return;
 if(p==='Garage')return goGarage();
 if(p==='Race')return goDiner();
 if(p==='Classifieds'){section=1;folio=0}
 page=p;idx=p==='My cars'?state.active:0;article.scrollTop=0;show()
}
function show(){
 switch(page){
 case 'Calendar':return calendar();
 case 'Race':return meet();
 case 'Workshop':return workshop();
 case 'Classifieds':case 'My cars':return lot();
 case 'Settings':return settings();
 case 'Guide':return guide();
 case 'About':return about();
 case 'Leaderboards':return leaderboards();
 case 'Review':return reviewScores();
 case 'Account':return account();
 }
}
function toggle(k){
 if(k!=='assist'&&k!=='sound')return;
 state[k]=!state[k];if(k==='assist')state.assistConfigured=true;save();home();if(k==='sound'){audioLevel();syncRadio()}if(!modal.hidden)show()
}

function settings(){
 panel('Settings',row('Steering assist',state.assist?'On':'Off',"toggle('assist')")+row('All sound',state.sound?'On':'Off',"toggle('sound')")+volumeRow('Engine','engineLevel')+volumeRow('Music','musicLevel')+careerFiles()+'<p class="note">Steering assist steadies the car as it slides and helps you unwind the wheel. Turn it off for full control of steering and countersteering.</p>'+bar('<div>'+state.races+' starts · '+state.wins+' wins<br><span class="note">'+(saved?online.status():'Storage unavailable. Progress lasts until you close the game.')+'</span></div>',btn('Reset career','resetAsk()')))
}
function resetAsk(){panel('Reset career?','<p>This erases your cars, spares, records and cash'+(online.account?'. Your account keeps the old career for 30 days.':' in this browser.')+'</p>'+bar(btn('Cancel','settings()'),btn('Erase progress','resetGame()',true)))}
function resetGame(){adFilter='all';folio=0;state=stock();save();rival=track=0;wager=1;goGarage()}
function guide(){
 panel('How to play',`<div class="grid"><div><h3>Garage</h3><p>Click the hood, wheels, gearbox or body to inspect your car. Use the workbench to fit parts and the shelf to manage spares.</p><h3>Race night</h3><p>Choose Race to visit the diner. Select a parked car or its driver. Three rivals stop by each race day. Their cars, your recent results and the drivers you still need to beat shape the lineup. Going home costs nothing.</p><h3>Highway patrol</h3><p>Speeding can start a chase on either course, even on free runs. Brake to the posted limit right away for a $20 fine or outrun the patrol. Get caught later and pay up to $75. A police stop cancels the wager. Wrecking the car during a chase costs you both the wager and the fine. If you cannot pay, you spend three days in jail instead. You keep your cash and miss the next three race dates, up to ${lastDate}.</p><h3>Win the coast</h3><p>Open Calendar to see your progress. You have 60 race days, from July 1 through ${lastDate}. Each start consumes a day and fuel, even if you leave or crash. A full tank holds 16 gallons. Pier Strip uses 1.5 gallons per start. Cliff Road uses 3. Refuel in Calendar or Race Night.</p><p>Choose Cash to hear a rival’s opening bet. Win or lose the amount you agree on. Offer a different amount or walk away for free. Each driver has a limit that depends on the course, your cars and recent results. Push too hard and the driver may walk away on your first offer. Check the final terms before you race. Quitting or reloading a race costs you the wager.</p><p>Beat 8 different opponents on each course. The two groups can differ. Bring a car with at least 400 hp to race Ray. After 5 wins against different drivers on each course he may drop in just to talk. Once you qualify, Ray usually visits and stays for the day. He always returns for the road final and the last two days of the season while you qualify. Race for cash on Pier Strip. On Cliff Road you can bet cash or cars. A driver bets a car only when yours is a fair match and you already beat them there for cash this season. Otherwise they offer cash. A rematch against the same driver on the same course still pays but gives no extra qualifying win, even if the driver changes cars. Check the calendar for Ray’s advice. Beat him for cash on the strip, then race for cars on the road to claim the title and ${money(titleBonus)}. Lose the final and you lose your car, but you keep the strip win.</p><p>Free runs are car tests. They pay nothing and give no trophies. They cause light part wear. Body damage carries over. Wrecks require repairs or scrapping, even in a test. The workshop estimate only calculates performance.</p><br><h3>Auto parts</h3><p>Open Classifieds to inspect parts. Ads change after each race. Engines fit one exact model. Compare performance before you buy. Removing a part to the shelf is free. Refit all six parts before racing. Store spares for any car or fit them in the workshop. Staked races wear out upgrades. Cliff Road costs twice as much wear. Servicing restores the car, not worn parts. Negotiate prices in Classifieds, My cars, Spares and the workshop. Enter a price or choose an offer. Each buyer and seller has a different limit. A low bid or a high asking price can end talks on the first try. A seller who walks away blocks that listing or workshop upgrade until your next run. Other listings remain available. Confirm the final deal to exchange money and ownership. Walking away costs nothing. In Classifieds, select Sell parts to sell spares or fitted parts. A fitted upgrade uses a factory spare when available, otherwise the workshop charges for a replacement. Keep a compatible spare to sell a fitted factory part. Tires have no resale value.</p><br><h3>Damage</h3><p>Damage starts at 100% minus garage condition. Each point of damage costs one point of condition. At zero condition the run ends. Only servicing or repairs restore condition. A crash costs the wager. You can bet your only car. If you lose your last car, you must afford a listed replacement or your career ends. A repaired car gets stock tires. Severe crashes or a fourth wreck can cost you the car.</p><p>The fitted gearbox controls shifting. Change it in the workshop. With a manual, lift to shift. Shifting under power strains the gearbox. Holding redline can blow the engine.</p></div><div><h3>Controls</h3>${line('Accelerate','W or ↑')}${line('Brake','S or ↓')}${line('Steer','A D or ← →')}${line('Handbrake','Space')}${line('Drive or first','E on green')}${line('Manual up / down','E / Q')}${line('Pause','Esc or P')}${line('Frame rate on / off','F')}<br><p>Start in neutral. The last amber holds for a different time each race. Rev freely with W or ↑. Wait for green and GO, then press E, the right bumper or the screen button to engage Drive or first gear. Shift early and you lose the race and your bet immediately. Aim for 2,800 to 4,100 RPM when you engage. In manual, shift up near 6,000 RPM.</p><br><p>Gamepad controls use the left stick for steering, triggers for throttle and brake, the bottom face button for the handbrake and bumpers for shifting.</p></div></div>`+bar(btn('Settings',"openPage('Settings')"),btn('Choose race',"openPage('Race')",true)),'Pacific County  /  '+state.season.year)
}
