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
