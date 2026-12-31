function checkPrice(ok,message){if(!ok)throw Error(message)}
state=stock();state.sound=false;
const starter=current();
checkPrice(starter.id===1&&stats(starter).hp===203&&stats(starter).hp<stats(car(0)).hp,'Starter car');
checkPrice(resale(starter)===1098&&state.cash===450,'Starter budget');
// Two 302s, one fully upgraded and one won with a full street kit, stay below a 440 or Stingray.
const pair=resale(car(0,0,[1,2,2,2,2,2]))+resale(car(0,0,[1,1,1,1,1,1]));
checkPrice(pair<asking(car(3))&&pair<asking(car(5)),'Two 302s buy a 440');
const mustang=stockList().find(c=>c.id===4);
checkPrice(asking(mustang)-resale(starter)-state.cash===302,'Mustang balance');
checkPrice(tradeEstimate(asking(mustang)).includes('$302'),'Missing trade estimate');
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
     // Buyers discount a whole 302 with its parts, so there stripping pays more. It must never beat the purchase.
     checkPrice(resale(shell,true)+loose<=(models[c.id].resale?purchase.limit-1:sale.limit),'Stripping a car improves the best offer');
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
 checkPrice(resale(car(id))===Math.round(models[id].price*.94*(models[id].resale??1)),'Stock offer');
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
 checkPrice(resale(ride)===3010&&expectedCash>=reserve,'Insufficient cash from 440 downgrade');
 checkPrice(tradeEstimate(ask).includes(money(expectedCash)),'Incorrect cash estimate');
 sell();idx=stockList().findIndex(c=>c.id===id);buy();
 checkPrice(current().id===id&&state.cash===expectedCash,'Trade settlement differs from estimate');
 service();
 checkPrice(state.cash>=150&&current().health===100,'Downgrade cannot fund service and races');
}
console.log('PASS 440 trade downs, opening quotes, cash settlement and service');
