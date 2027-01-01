function verifyBid(ok,msg){if(!ok)throw Error(msg)}
state=stock();state.cash=1000;state.sound=false;
for(const [initialBid,amount,expected] of [[180,140,[150,160,170]],[100,140,[110,120,130]],[145,140,[]],[130,140,[135]],[140,140,[]]]){
 const picks=counterOptions({initialBid,amount});
 verifyBid(JSON.stringify(picks)===JSON.stringify(expected),'Unexpected choices '+picks);
}
Math.random=()=>.999;
for(const up of [true,false]){
 wager=1;track=0;rival=0;goDiner();negotiate();
 const t=talk;
 Object.assign(t,{amount:100,open:100,baseOffer:143,min:65,max:140,strict:false});
 const first=up?155:50;
 counterBid(first);
 const options=counterOptions(t);
 verifyBid(t.initialBid===first&&t.amount===(up?140:65)&&options.length,'Missing negotiation');
 verifyBid(options.every(n=>n%5===0&&n>Math.min(first,t.amount)&&n<Math.max(first,t.amount)),'Outside original bounds');
 counterBid(100);
 verifyBid(t.attempts===1,'Accepted stale opening offer');
 counterBid(options[0]);
 verifyBid(t.initialBid===first&&t.firm&&!counterOptions(t).length,'Final offer still negotiable');
}
console.log('PASS counteroffers in both directions, narrow gaps and final offers')

// Car bets: always possible to ask. Rivals answer with cash until the match is
// fair and they lost for cash on Cliff Road this season.
state=stock();state.sound=false;state.cash=1000;Math.random=()=>.5;
goGarage(false);goDiner();
const beatForCash=(i,extra)=>state.season.events.push({rival:i,track:1,wager:1,stake:50,result:'Win',...extra});
const refusalFor=(i,mine,theirs,t=1)=>{
 state.cars=[mine];state.active=0;state.season.parking=null;(state.rivalCars??={})[i]=theirs;
 rival=i;track=t;wager=2;return carBetRefusal(opponent(i)[1],mine)
};
const strong=()=>car(3,0,[2,2,2,2,2,2]);
// Every mix of course, cash win and match. The reason must be the one that applies:
// the course first, then the cash win, and the cars only after that.
for(const [name,mine,theirs,line] of [
 ['far stronger rival',car(0),strong(),/^My keys against that/],
 ['stronger rival with less power',car(0,0,[1,0,0,0,0,0]),car(4,0,[0,1,0,2,2,1]),/^You’ve got the power/],
 ['far weaker rival',strong(),car(0),/^Your car is quicker/],
 ['weaker rival with more power',car(1,0,[0,0,1,2,2,1]),car(0,0,[0,1,1,0,0,0]),/^I’ve got more power/],
 ['fair match',car(0),car(0),/^$/]
])for(const course of [0,1])for(const beaten of [false,true]){
 state.season.events=[];if(beaten)beatForCash(0);
 const said=refusalFor(0,mine,theirs,course),want=!course?/^Keys change hands on Cliff Road/:!beaten?/^Beat me for cash/:line;
 verifyBid(want.test(said),name+', course '+course+', beaten '+beaten+': '+said);
}
state.season.events=[];
verifyBid(/for cash up here first/.test(refusalFor(0,car(0),car(0))),'Car bet before a cash win');
for(const [note,event] of Object.entries({strip:{track:0},loss:{result:'Loss'},cars:{wager:2},jump:{jumped:true},other:{rival:1}})){
 state.season.events=[];beatForCash(0,event);
 verifyBid(refusalFor(0,car(0),car(0)),'Counted '+note);
}
state.season.events=[];beatForCash(0);
verifyBid(refusalFor(0,car(0),car(0))==='','Fair rematch refused');
verifyBid(refusalFor(0,strong(),car(0))&&refusalFor(0,car(0),strong()),'Cash win skipped the match check');
verifyBid(/Cliff Road/.test(refusalFor(0,car(0),car(0),0)),'Car bet on Pier Strip');

// A rival may be up to 30% better or 10% worse. Just outside, they keep the car.
{
 const rated=carRating,mine=car(0),theirs=car(1);let gap=1;
 carRating=c=>c.id===1?200*gap:200;
 for(const [value,ok] of [[.89,false],[.91,true],[1.29,true],[1.31,false]]){
  gap=value;state.season.events=[];beatForCash(0);rival=0;track=1;
  verifyBid((carBetRefusal(theirs,mine)==='')===ok,'Car bet against a rival rated '+value)
 }
 carRating=rated
}

// Winning Jo's Marlin on the first days paid for a GTO. Jo keeps the keys. Nell and the two 302 drivers do not.
{
 state=stock();for(const i of [0,1,6,NELL])beatForCash(i);
 const answer=i=>{rival=i;track=1;wager=2;return carBetRefusal(rivals[i][1],current())};
 verifyBid(/quicker than mine/.test(answer(0)),'Jo bets against the starting Marlin');
 verifyBid(!answer(1)&&!answer(6),'No fair first car bet');
 verifyBid(!answer(NELL),'Nell refuses the starting Marlin');
}

// Through the screens, on both courses, with the button always enabled.
for(const course of [0,1]){
 race=null;
 state=stock();state.sound=false;state.cash=1000;
 goGarage(false);goDiner();pickRival(parking()[0]);pickTrack(course);pickBet(2);
 const tab=/<button[^>]*onclick="pickBet\(2\)"[^>]*>/.exec(article.html)[0];
 verifyBid(wager===2&&track===course&&!/disabled/.test(tab)&&!raceBlock(),'For cars disabled');
 start();
 verifyBid(page==='Terms'&&!talk.pink&&article.html.includes(money(talk.amount))&&talk.log[1][1].includes('I’ll put up'),'No counteroffer');
 const stake=talk.amount;takeDeal();
 verifyBid(race?.event.wager===1&&race.event.stake===stake&&state.cars.length===1,'Counteroffer is not a cash race');
}
// After a cash win, some days they agree and some days they want the car home.
const answers=new Set();
for(let day=1;day<25;day++){
 state=stock();state.sound=false;for(let n=0;n<day;n++)beatForCash(1);
 state.season.events.slice(1).forEach(e=>e.wager=0);
 rival=1;track=1;wager=2;answers.add(bettingLine().refusal);
}
verifyBid(answers.has('')&&answers.size===2,'Answers '+[...answers]);
console.log('PASS car bets need a fair match and a cash win, with cash counteroffers on both courses')
