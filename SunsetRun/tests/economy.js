function checkPrice(ok,message){if(!ok)throw Error(message)}
state=stock();state.sound=false;
const starter=current();
checkPrice(resale(starter)===1504&&state.cash===450,'Starter budget');
const mustang=stockList().find(c=>c.id===4);
checkPrice(resale(starter)+state.cash-asking(mustang)===104,'Mustang balance');
checkPrice(tradeEstimate(asking(mustang)).includes('$104'),'Missing trade estimate');
checkPrice(resale({...car(1),salvage:true})===0,'Free recovery car has resale value');

// Each part earns the same credit fitted or loose. Check every subset of
// the six slots against the most favourable car purchase and sale prices.
let issues=0,combinations=0;
const seenModels=new Set();
for(let day=0;day<30;day++){
 state.races=day;
 const ads=stockList();
 for(const [index,c] of ads.entries()){
   seenModels.add(c.id);issues++;
   state.cars=[c];
   const purchase=tradeItem('buyCar',index,1),sale=tradeItem('sellCar',0,1);
   checkPrice(purchase.limit<=purchase.base&&sale.limit>=sale.base,'Reversed negotiation');
   checkPrice(sale.limit<purchase.limit,'Profitable flip');
   const fixed={...c,health:100};
   checkPrice(resale(fixed,true)-sale.limit<=(100-c.health)*4,'Service creates cash');
   for(let mask=0;mask<64;mask++){
     let loose=0;
     const shell={...c,p:c.p.map((tier,g)=>{
       if(!(mask&(1<<g)))return tier;
       loose+=spareValue(mounted(c,g),true);
       return null
     })};
     checkPrice(resale(shell,true)+loose<=sale.limit,'Stripping a car improves the best offer');
     combinations++
   }
 }
 state.cars=[starter];
 for(let i=0;i<18;i++){
   const deal=tradeItem('buyPart',i,1),part=deal.part;
   const host=car(part.model??(part.make>1?part.make+2:Math.max(0,part.make)));
   const old=mounted(host,part.g),before=resale(host,true);
   checkPrice(replacePart(host,part.g,part),'Ad compatibility');
   checkPrice(deal.limit>=spareValue(part,true),'Profitable loose part');
   checkPrice(resale(host,true)+spareValue(old,true)<=before+deal.limit,'Profitable fitted part');
 }
}
checkPrice(seenModels.size===8,'Missing model');
for(const id of seenModels){
 const fresh=car(id,0,[1,1,1,1,1,1]),worn=car(id,0,fresh.p);
 wearParts(worn,1);
 checkPrice(resale(fresh)>resale(worn)&&resale(fresh,true)>resale(worn,true),'Wear ignored');
 checkPrice(resale(car(id))===Math.round(models[id].price*.94),'Stock offer');
}
// A loaded save must retain its available cars and refusals.
state=stock();state.races=3;
const remainingAds=stockList();
remainingAds.splice(1,1);remainingAds[0].declined=true;
const expected=remainingAds.map(asking);
for(const c of remainingAds)c.ask=9999;
state=migrateCareer(JSON.parse(JSON.stringify(state)));
checkPrice(stockList()[0].declined&&String(stockList().map(asking))===String(expected),'Saved issue changed');
console.log('PASS economy, 8 models, '+issues+' car ads, '+combinations+' part combinations and 540 parts ads');

// SR049. A 440 with a used automatic reproduces the $2,096 Build 57 offer.
// Buy at the advertised price with no other cash and allow for full service.
for(const [id,reserve] of [[0,750],[4,575],[6,300]]){
 state=stock();state.sound=false;state.races=20;state.cash=0;
 const ride=car(3);
 replacePart(ride,3,{g:3,l:1,q:77,make:-1});
 state.cars=[ride];idx=0;
 const ask=asking(stockList().find(c=>c.id===id)),expectedCash=resale(ride)-ask;
 checkPrice(resale(ride)===2446&&expectedCash>=reserve,'Insufficient cash from 440 downgrade');
 checkPrice(tradeEstimate(ask).includes(money(expectedCash)),'Incorrect cash estimate');
 sell();idx=stockList().findIndex(c=>c.id===id);buy();
 checkPrice(current().id===id&&state.cash===expectedCash,'Trade settlement differs from estimate');
 service();
 checkPrice(state.cash>=150&&current().health===100,'Downgrade cannot fund service and races');
}
console.log('PASS 440 trade downs, opening quotes, cash settlement and service');

// The 440 and Stingray need three staked wins in each of two models.
{
 const check=(ok,why)=>{if(!ok)throw Error(why)};
 const win=(c,n,extra)=>{for(let i=0;i<n;i++)state.season.events.push({rival:0,track:0,wager:1,stake:20,result:'Win',car:c,hp:212,...extra})};
 state=stock();state.sound=false;
 check(needsProof(3)&&needsProof(5)&&!needsProof(6)&&!needsProof(4),'Wrong cars locked');
 win(0,9);check(needsProof(3),'One model was enough');
 win(4,2);win(4,5,{wager:0});win(4,5,{result:'Loss'});check(needsProof(3),'Free runs or losses counted');
 check(/Vandal 302 3\/3, Ford Mustang 2\/3/.test(proofProgress()),'Progress text '+proofProgress());
 state.cash=9000;let day=0;while(!stockList().some(c=>c.id===3)&&day<9){state.races++;day++}
 const slot=stockList().findIndex(c=>c.id===3),before=state.cars.length;
 check(!tradeItem('buyCar',slot),'Locked car can be negotiated');
 idx=slot;buy();check(state.cars.length===before&&state.cash===9000,'Locked car sold');
 page='Classifieds';section=0;idx=slot;lot();check(/Proven drivers only/.test(article.html)&&/proven driver/.test(article.html),'No reason shown');
 bankSeason();state.season={year:1974,events:[]};win(4,1);
 check(!needsProof(3)&&!needsProof(5),'Wins from last season lost');
 check(tradeItem('buyCar',slot),'Unlocked car not for sale');
 state=stock();state.cars=[car(5)];check(!needsProof(3),'Owner of a Stingray blocked');
 // Rivals hold back the same cars.
 state=stock();state.cars=[car(0,0,[1,2,2,2,2,2])];rival=3;track=1;wager=2;
 state.season.events.push({rival:3,track:1,wager:1,stake:20,result:'Win',car:0,hp:327});
 check(/proven driver/.test(carBetRefusal(car(3),current())),'Rival bet a 440 too early');
 win(0,2);win(4,3);check(carBetRefusal(car(3),current())==='','Proven driver refused');
 console.log('PASS 440 and Stingray need wins in two models')
}
