// The race log must describe a career exactly, through seasons, jail, reloads and files.
(()=>{
function checkLog(ok,message){if(!ok)throw Error(message)}
const drive1=(finish,bet=1)=>{
 rival=parking()[0];track=0;wager=bet;current().fuel=16;current().health=100;state.pending=undefined;delete state.pending;
 launchRace(bet?10:0);checkLog(race,'No start: '+raceBlock());
 checkLog(careerLog().at(-1).o==='S','Start not logged');
 race.cpuTime=39;race.finish=finish;settle()
};
state=stock();state.cash=5000;state.sound=false;goGarage(false);
const firstID=state.career.id;
checkLog(/^[0-9a-f]{32}$/.test(firstID)&&state.career.start===0,'New career');
drive1({win:true,time:39.126,gap:3});
let last=careerLog().at(-1);
checkLog(last.o==='W'&&last.cs===3913&&last.v===courseVersion[0]&&last.hp===203&&last.s===10&&last.c===1,'Win entry '+JSON.stringify(last));
drive1({win:false,time:40,behind:1});checkLog(careerLog()[1].o==='L','Loss entry');
drive1({win:false,jumped:true});last=careerLog()[2];checkLog(last.o==='L'&&last.cs===undefined,'False start entry');
drive1({win:true,time:39,gap:1},0);last=careerLog()[3];checkLog(last.o==='T'&&last.cs===3900&&last.s===0,'Test entry');
state.cash=0;drive1({police:{fine:20,speed:80,limit:65,peak:90}},0);
checkLog(careerLog().slice(4).map(e=>e.o).join('')==='PJJJ','Ticket and jail');
delete state.ticketOpen;state.cash=5000;
// Reloading during a race turns the start into a forfeit.
rival=parking()[0];track=0;wager=1;current().fuel=16;launchRace(10);
state=readCareer(JSON.stringify(state));race=null;recoverInterruptedBet();
checkLog(careerLog().at(-1).o==='O','Reload is a forfeit');
while(remaining())state.season.events.push({result:'Jail'});
nextSeason();
checkLog(careerLog().length===30&&state.season.events.length===0,'Season not banked');
drive1({win:true,time:39,gap:1});
checkLog(careerLog().length===31&&careerLog()[30].o==='W'&&state.career.id===firstID,'Second season');
// Careers from before the log keep playing, and their log starts today.
const older=JSON.parse(JSON.stringify(state));delete older.career;
const moved=readCareer(JSON.stringify(older));
checkLog(moved.career.start===31&&careerLog(moved).length===0,'Older career');
for(const bad of ['{}','[]','null','{"cars":[{"id":99,"p":[]}],"cash":1}'])try{readCareer(bad);throw 1}catch(e){checkLog(e!==1,'Accepted '+bad)}
for(const text of ['<img src=x>','a"b',"1);alert(1)//",'x`y`'])try{readCareer(JSON.stringify({...state,noRide:text}));throw 1}catch(e){checkLog(e!==1,'Accepted markup '+text)}
checkLog(!online.address&&!online.account&&!online.ranked(),'Guest only build is online');
console.log('PASS race log, seasons, jail, forfeits, older careers and career files')
})();
