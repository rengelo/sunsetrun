"use strict";

// Shared issue number. Reopening the paper and loading a save preserve this day's ads.
function issuePick(day,slot,salt,count){
 let x=Math.imul(day+19,2891336453)^Math.imul(slot+11,747796405)^Math.imul(salt+7,1597334677);
 x=Math.imul(x^(x>>>16),2246822507);
 return ((x^(x>>>13))>>>0)%count
}
// A factory car includes one set of parts. Replacing a part removes its
// factory allowance before adding the value of the actual fitted part.
function carValue(c,rate,best){
 const price=models[c.id].price;
 // Service costs $4 per point. Apply the same deduction on both sides.
 const damage=Math.round((100-c.health)*Math.min(4,price*.004));
 let value=c.salvage?0:Math.round(price*rate)-damage;
 for(let g=0;g<c.p.length;g++){
   const p=mounted(c,g);
   if(c.salvage&&!p?.l)continue;
   if(!c.salvage)value-=spareValue({g,l:0,q:100},best);
   // Used tires have value on the car only.
   value+=g===4&&p?Math.floor(catalogPrice(p)*.45*p.q/100):spareValue(p,best)
 }
 return Math.max(0,value)
}
function resale(c,best=false){
 return carValue(c,best ? .97 : .94,best)
}
function purchaseFloor(c){
 // Even a perfect negotiation must leave a gap above the best resale.
 return resale(c,true)+Math.max(5,Math.round(models[c.id].price*.01))
}
function listingPrice(c,day){
 // Most sellers stay within 1% of book. One in ten starts high.
 // Use the Stingray's daily market adjustment for the 440 too. Otherwise
 // a high ask on one and a discount on the other can erase most of the gap.
 const marketId=c.id===3?5:c.id;
 const roll=day?issuePick(day,marketId,3,10):4;
 const rate=roll===9?1.06:1+(roll%3-1)/100;
 const ask=carValue(c,rate,true);
 return Math.round(ask/5)*5
}
function dailyLot(day){
 if(!day)return listings.map(v=>JSON.parse(JSON.stringify(v)));
 const ids=[1,0,2,3].filter(id=>id!==[3,2,0][(day-1)%3]);
 // Keep the previous rotation and add the coupe in alternating issues.
 ids.push(4+day%3,4+(day+1)%3);
 if(day%2)ids.push(7);
 return ids.map((id,i)=>{
   const pick=(k,n)=>issuePick(day,id,k,n);
   const health=i===0&&day===1?60:60+pick(4,41);
   const kit=[0,0,0,0,0,0];
   if(i||day%2===0)kit[1+pick(2,5)]=1;
   if(i===2&&pick(5,2))kit[1+pick(6,5)]=1;
   const c=car(id,(id*2+day)%colors.length,kit,health);
   c.ask=listingPrice(c,day);
   return c
 })
}
function stockList(){
 if(state.lot?.day!==state.races)state.lot={day:state.races,cars:dailyLot(state.races)};
 return state.lot.cars
}
// The 440 and the Stingray go to proven drivers: three wins for cash or cars in
// each of two models. Anyone who already owns one can keep dealing in them.
const topModels=[3,5],provenWins=3,provenModels=2;
function winsByModel(){
 const wins=models.map(()=>0);
 for(const e of careerLog())if(e.o==='W'&&e.w&&e.c!=null)wins[e.c]++;
 return wins
}
function needsProof(id){
 return topModels.includes(id)&&!state.cars.some(c=>topModels.includes(c.id))&&winsByModel().filter(n=>n>=provenWins).length<provenModels
}
function proofProgress(){
 const wins=winsByModel().map((n,id)=>[Math.min(n,provenWins),id]).filter(v=>v[0]).sort((a,b)=>b[0]-a[0]).slice(0,provenModels);
 return 'Win '+provenWins+' races for cash or cars in each of two models.'+(wins.length?' So far: '+wins.map(([n,id])=>models[id].name+' '+n+'/'+provenWins).join(', ')+'.':'')
}
const forSale=c=>!c.declined&&!needsProof(c.id);
function asking(c){return Math.max(c.ask??listingPrice(c,0),purchaseFloor(c))}
function cheapest(){
 return stockList().filter(forSale).reduce((a,b)=>!a||asking(b)<asking(a)?b:a,null)
}
function minPrice(){const c=cheapest();return c?asking(c):Infinity}
function cheapestLabel(){return cheapest()?money(minPrice()):'None available'}

function selectCar(i){idx=i;lot()}
function tradeEstimate(price){
 const ride=current();
 if(!ride)return '';
 const offer=resale(ride),left=state.cash+offer-price;
 return line('Offer for your '+models[ride.id].name,money(offer))+
   line(left<0?'Short after selling':'Cash after both deals',money(Math.abs(left)))+
   '<p class="note">Estimate at opening prices. Sell separately in My cars.</p>'
}
function lot(){
 if(!current())section=0;
 if(page==='Classifieds'&&section)return section===1?newsstand():section===3?salesDesk():spareRack();
 const buying=page==='Classifieds',list=buying?stockList():state.cars;
 if(buying&&!list.length)return panel('Classifieds',marketTabs()+'<p class="note">Sold out. New cars after your next run.</p>','Issue '+(state.races+1));
 idx=clamp(idx,0,list.length-1);
 const c=list[idx],price=buying?asking(c):resale(c);
 let left=list.map((v,i)=>row(label(v)+'<br><em>'+paintName(v)+' · '+stats(v).hp+' hp · '+v.health+'%'+(buying&&needsProof(v.id)?' · Proven drivers only':'')+'</em>',buying?v.declined?declineTag():money(asking(v)):state.active===i?'Driving':'#'+(i+1),'selectCar('+i+')',idx===i)).join('');
 let actions=buying?c.declined?btn('Negotiation declined','',false,true):needsProof(c.id)?btn('Proven drivers only','',false,true):btn('Negotiate purchase',"bargain('buyCar',"+idx+")",true):btn('Drive','choose()',true,state.active===idx)+btn('Negotiate sale',"bargain('sellCar',"+idx+")");

 panel(current()?page:'Buy a replacement',(!current()?'<p>'+state.noRide+' Choose a car to continue.</p><br>':buying?marketTabs():'')+'<div class="grid"><div>'+left+'</div>'+'<div>'+preview(c)+(buying&&forSale(c)?tradeEstimate(price):'')+'</div></div>'+bar('<span class="note">'+(buying?c.declined?'Negotiation declined. New listings after your next run.':needsProof(c.id)?'The seller wants a proven driver. '+proofProgress():'Asking '+money(price)+' · '+(!current()&&list.filter(v=>forSale(v)&&asking(v)<=state.cash).length===1?'Losing your last affordable offer ends your career.':'New stock after each run'):'Buyer offers '+money(price)+(list.length===1?' · Last car':' · Includes fitted parts'))+'</span>','<div class="row">'+actions+'</div>'),(buying?'Classifieds / Issue '+(state.races+1):'Garage'),true,buying?(c.declined?{}:{Asking:price}):{Offer:price})
}
function buy(price){
 const list=stockList(),c=list[idx];if(!c||!forSale(c))return;
 const cost=price??asking(c);if(cost>state.cash)return;
 list.splice(idx,1);
 delete c.ask;

 delete state.noRide;state.cash-=cost;state.active=state.cars.push(JSON.parse(JSON.stringify(c)))-1;save();goGarage()
}
function choose(){state.active=idx;save();goGarage()}
function removeCar(i){state.cars.splice(i,1);if(state.active>=i)state.active=Math.max(0,state.active-1)}
function sell(price=resale(state.cars[idx])){
 const c=state.cars[idx];if(!c)return;
 state.cash+=price;removeCar(idx);
 if(!current())state.noRide='You sold your '+models[c.id].name+' for '+money(price)+'.';
 save();home();if(!current())return emptyGarage();openPage('My cars')
}
