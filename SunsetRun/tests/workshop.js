function verifySlot(ok,msg){if(!ok)throw Error(msg)}
function verifyParked(g){
 const before=JSON.stringify(state);
 for(const t of [0,1])for(const w of [0,1,2]){
   track=t;wager=w;
   verifySlot(raceBlock().includes(partNames[g]),'Missing part not reported');
   launchRace(w===1?10:0);
   verifySlot(!race&&JSON.stringify(state)===before,'Incomplete car started or spent resources');
 }
 verifySlot(estimate(current())===null,'Incomplete car ran a simulation');
}
for(const tier of [0,2]){
 state=stock();state.cash=0;state.sound=false;
 state.cars=[car(7,0,Array(6).fill(tier))];
 wearParts(current(),1);
 const original=stats(current()).hp;
 goGarage(false);
 for(let g=0;g<6;g++){
   bench(0,g);removeUpgrade();removeUpgrade();
   verifySlot(!mounted(current(),g)&&spares().length===g+1&&state.cash===0,'Removal or duplicate');
   const p=spares().at(-1);
   verifySlot(p.g===g&&p.l===tier&&p.q===(g===4?96:98),'Shelf lost condition');
   verifySlot(g!==0||p.model===7,'Engine lost model');
   state=migrateCareer(JSON.parse(localStorage.getItem(key)));
   verifyParked(g);
   verifySlot(!tradeItem('sellFitted',g),'Sold an empty slot');
   verifySlot(comparison(p).includes('Empty'),'Comparison assumes factory part');
 }
 for(let z=0;z<4;z++)inspectZone(z);
 for(let tab=0;tab<4;tab++){
   bench(tab,3);
   verifySlot(!/NaN|Infinity|undefined|Model limit/.test(article.html),'Broken empty workshop view');
 }
 openMarket(3);openPage('My cars');goDiner();
 verifySlot(page==='Workshop'&&!race,'Missing parts bypassed at diner');
 for(let g=5;g>=0;g--){
   const p=spares().at(-1);
   useSpare(p.uid,true);
   verifySlot(mounted(current(),g).q===p.q&&spares().length===g&&!state.cash,'Refit failed');
   verifySlot(!article.html.includes('Returned to shelf'),'Phantom returned part');
   if(g)verifyParked(g-1);
 }
 verifySlot(stats(current()).hp===original,'Power changed after refitting');
 wager=0;track=0;rival=parking()[0];launchRace(0);
 verifySlot(race&&race.auto===(tier===0),'Refitted car cannot start');
 stopRace()
}
state=stock();state.cars=[car(0)];state.cash=1000;state.sound=false;goGarage(false);bench(0,0);
fit(1);const cashBefore=state.cash,savedFactory=spares()[0];
removeUpgrade();
verifySlot(spares().includes(savedFactory)&&spares().length===2&&state.cash===cashBefore,'Forced factory swap');
fit(0);
verifySlot(current().p[0]===0&&state.cash===cashBefore&&spares().length===1,'Explicit stock refit');
for(let i=0;i<models.length;i++){
 const c=car(i,0,[2,2,2,2,2,2]);
 const sheet=preview(c);
 verifySlot(!sheet.includes('Model limit')&&sheet.includes(enginePaths[i].limit+' hp'),'Show actual power only');
}
state=stock();state.sound=false;
state.cars=[car(3,0,[2,2,2,3,2,2])];
for(const id of drivers.slice(0,8))for(const track of [0,1]){
 state.season.events.push({rival:id,track,wager:1,result:'Win'});
}
runTest();
const rayStrip=(+estimate(opponent(RAY)[1])[1]+.15).toFixed(2);
verifySlot(article.html.includes('Ray with reaction')&&article.html.includes(rayStrip+' s'),'Ray reaction estimate');
console.log('PASS stock and upgrade removal, persistence, all six slots, race restrictions, refits and Ray estimate')


