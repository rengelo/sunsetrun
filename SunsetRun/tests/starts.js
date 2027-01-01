function verifyLane(ok,msg){if(!ok)throw Error(msg)}
const seededDraw=raceRandom;
for(const course of [0,1])for(const bet of [0,1])for(const draw of [.49,.51]){
 state=stock();state.sound=false;
 goGarage(false);goDiner();pickRival(parking()[0]);pickTrack(course);pickBet(bet);
 const lengthLabel=distanceLeft(routes[course][2]);
 verifyLane(article.html.includes(routes[course][1]+' / '+lengthLabel+' / '),'Diner shows wrong course length');
 raceRandom=()=>()=>draw;
 try{launchRace(bet?50:0)}finally{raceRandom=seededDraw}
 const side=draw<.5?-laneCentre:laneCentre;
 verifyLane(race?.track===course&&race.time<0,'Missing staging');
 verifyLane($('#tele').html.endsWith(lengthLabel),'Starting distance differs from diner');
 const staged=()=>race.you.x===side&&race.cpu.x===-side;
 verifyLane(staged(),'Incorrect grid');
 pause();resume();
 for(let tick=0;race.time<0&&tick<650;tick++){
   advance(race,1/120,{gas:1,brake:0,steer:1});
   verifyLane(staged(),'Lane changed before green');
 }
 verifyLane(race.time===0&&staged(),'Lane changed at green');
 stopRace()
}
console.log('PASS both lanes, courses, free and cash starts, pause and countdown through green');

touchLayout.matches=true;
for(const auto of [true,false]){
 state=stock();state.sound=false;current().p[3]=auto?0:3;
 goGarage(false);goDiner();pickRival(parking()[0]);pickTrack(1);pickBet(0);launchRace(0);
 const pedals=$('#pedals').html,engage=$('#engage'),label=auto?'Drive':'1st';
 verifyLane($('#count').html.includes('Tap '+label+' on green'),'Missing touch start hint');
 verifyLane(pedals.split('</div>')[0].includes('data-k="KeyE">'+label),'Launch button outside steering group');
 verifyLane(pedals.includes('data-k="KeyQ"')===!auto,'Incorrect manual controls');
 engage.hidden=false; // The test DOM defaults every queried element to hidden.
 race.time=0;updateHud();
 input('ArrowUp',true);input('KeyE',true);input('KeyE',false);
 verifyLane(!race.neutral&&controls().gas===1&&race.tape.shifts.length===1,'Launch while holding gas');
 input('ArrowUp',false);
 verifyLane(engage.hidden,'Launch button still visible after launch');
 if(!auto){
   verifyLane(pedals.split('class="braking">')[1].includes('id="shifts"')&&!$('#shifts').hidden,'Missing manual shifts above pedals');
   input('ArrowLeft',true);
   input('KeyE',true);input('KeyE',false);
   verifyLane(race.you.gear===1&&controls().steer===-1,'Upshift interrupted steering');
   race.you.cut=0;input('KeyQ',true);input('KeyQ',false);
   verifyLane(race.you.gear===0&&controls().steer===-1,'Downshift interrupted steering')
 }
 stopRace()
}
console.log('PASS touch launch with held throttle and manual shift buttons');
