"use strict";

// Quotes belong to a single item and expire when the player leaves the dialog.
let trade=null;
function declineTag(){return '<span class="declineTag">Negotiation declined</span>'}
function partBlocked(i){return !!((issue().sold|issue().declined)&(1<<i))}
function shopBit(g,l){return 1<<(3*g+l)}
function shopBlocked(g,l){
 if(!g)return !!(issue().engineDeclined?.[current().id]&(1<<l));
 return !!(l&&(issue().shopDeclined&shopBit(g,l)))
}
function declinePurchase(t){
 if(t.kind==='buyCar')t.carItem.declined=true;
 else if(t.kind==='buyPart')issue().declined|=1<<t.id;
 else if(t.kind==='shop'){
   if(t.part.g===0)(issue().engineDeclined??={})[t.part.model]|=1<<t.id;
   else issue().shopDeclined|=shopBit(t.part.g,t.id)
 }
 else return;
 if(!current()&&state.cash<minPrice())state.noRide='Negotiation declined. No affordable car remains in this issue.';
 save()
}
function tradeItem(kind,id,mood=Math.random()){
 const owner=current(),sale=kind==='sellCar'||kind==='sellPart'||kind==='sellFitted';
 let carItem,part,base,credit=0,replacement,fee=0;
 if(kind==='buyCar'||kind==='sellCar'){
   carItem=(sale?state.cars:stockList())[id];
   if(!carItem)return;
   if(!sale&&carItem.declined)return;
   base=sale?resale(carItem):asking(carItem)
 }else if(!owner)return;
 else if(kind==='buyPart'){
   if(id<0||id>17||partBlocked(id))return;
   part=partAd(id);base=part.price
 }else if(kind==='sellFitted'){
   if(id<0||id>=partNames.length)return;
   part=mounted(owner,id);if(!part)return;
   base=spareValue(part);
   replacement=replacementFor(owner,id);
   if(!base||!replacement)return;
   if(replacement.uid==null)fee=factoryPrice[id]
 }else if(kind==='sellPart'){
   part=spares().find(a=>a.uid===id);
   if(!part||!spareValue(part))return;
   base=spareValue(part)
 }else if(kind==='shop'){
   if(id<=0||!itemSpec(owner.id,group,id)||group===0&&!engineSold(owner.id,id)||id===owner.p[group]||shopBlocked(group,id))return;
   part=shopPart(owner,group,id);base=catalogPrice(part);
   credit=owner.p[group]?spareValue(mounted(owner,group)):0
 }else return;
 const quality=carItem?carItem.health:part.q;
 // Draw patience once per negotiation. The same quote is used through confirmation.
 let limit;
 if(kind==='sellCar')limit=Math.round(lerp(base,resale(carItem,true),.3+.7*mood));
 else if(kind==='buyCar')limit=Math.max(purchaseFloor(carItem),Math.round(base*(.99-.03*mood)));
 else if(kind==='shop')limit=Math.round(base*(.95-.10*mood));
 else{
   const ceiling=spareValue(part,true);
   // Vary the discount even on a bargain ad, keeping purchase above the best resale.
   if(sale)limit=base+Math.ceil(Math.max(0,ceiling-base)*(.08+.92*mood));
   else if(part.g===4)limit=base-Math.round(base*(.02+.10*mood));
   else limit=base-Math.round(Math.min(base-ceiling,base*.22)*(.35+.65*mood))
 }
 return {kind,id,owner,carItem,part,base,credit,fee,replacement,sale,limit,mood,quality,day:state.races,
    name:carItem?label(carItem):partTitle(part),person:sale?'Buyer':kind==='shop'?'Mechanic':'Seller'}
}
function bargain(kind,id){
 if(race||state.pending||!Number.isInteger(id))return;
 const item=tradeItem(kind,id);if(!item)return;
 trade={...item,origin:page,amount:item.base,turns:0,done:item.limit===item.base,
   reply:item.sale?'I can offer '+money(item.base)+'.':'I’m asking '+money(item.base)+'.'};
 if(kind==='shop')trade.preview=partPreview(item.owner,item.part);
 page='Trade';article.scrollTop=0;showTrade()
}
function cancelTrade(){
 const t=trade;if(!t)return;
 trade=null;page=t.origin;article.scrollTop=0;
 if(t.kind==='buyCar'&&!current()&&t.closed)return emptyGarage();
 if(t.kind==='buyPart')return inspectPart(t.id);
 if(t.kind==='sellPart')return section===3?salesDesk():inspectSpare(t.id);
 if(t.kind==='sellFitted')return t.origin==='Workshop'?workshop():salesDesk();
 if(t.kind==='shop')return workshop();
 idx=t.id;lot()
}
// Compare the overreach with the opening price so cheap parts and expensive cars use the same scale.
function walksAway(gap,opening,attempt,strict=false){
 const excess=gap/Math.max(1,opening)-.10;
 if(excess<=0)return false;
 const chance=Math.min(.92,excess*(strict?2.45:1.9)*(attempt>1?1.45:1));
 return Math.random()<chance
}
function offerPrice(n){
 const t=trade;if(!t||page!=='Trade'||t.done)return;
 const error=$('#priceError');
 if(!Number.isSafeInteger(n)||n<=0||n>999999)return error.textContent='Enter a positive amount in whole dollars.';
 if(!t.sale&&n>state.cash+t.credit)return error.textContent='You can cover up to '+money(state.cash+t.credit)+'.';
 if(t.sale?n<=t.amount:n>=t.amount)return error.textContent=t.sale?'Ask for more than '+money(t.amount)+'.':'Offer less than '+money(t.amount)+'.';
 t.turns++;t.bid=n;
 const gap=t.sale?n-t.limit:t.limit-n;
 if(gap<=0){
   t.amount=n;t.done=true;t.agreed=true;t.reply='Deal. '+money(n)+' works for me.'
 }else if(walksAway(gap,t.base,t.turns,t.mood<.3)){
   t.closed=t.done=true;
   t.reply=t.sale?'You’re asking too much. I’m out.':'That’s too low. I’m done here.'
 }else if(gap>t.base*.22){
   t.closed=t.turns>=2;t.done=t.closed;
   t.reply=t.closed?'No deal. I’m done bargaining.':t.sale?'That’s too much. Come down a bit.':'Too low. Give me a serious offer.'
 }else{
   const next=t.turns===1?Math.round((t.amount+t.limit)/2):t.limit;
   t.amount=next;t.done=t.turns>=2||next===t.limit;
   t.reply=(t.done?'My final price is ':t.sale?'I could go up to ':'I can come down to ')+money(next)+'.'
 }
 if(t.closed&&!t.sale)declinePurchase(t);
 showTrade()
}
function showTrade(){
 const t=trade,amount=t.amount,net=amount-t.credit-t.fee;
 const balance=state.cash+(t.sale?net:-net),last=t.kind==='sellCar'&&state.cars.length===1;
 const flow=(t.sale?net>=0:net<0)?'You receive':'You pay';
 const amounts=t.closed?{}:{...(t.credit||t.fee?{Offer:amount}:{}),[flow]:Math.abs(net)};
 const item='<div class="paper ticket tradeItem">'+(t.carItem?art(t.carItem):engraving(t.part.g))+
   '<em>'+(t.carItem?paintName(t.carItem)+' · '+stats(t.carItem).hp+' hp':partNames[t.part.g]+' · '+application(t.part))+'</em><strong>'+t.name+'</strong>'+
   line('Condition',t.quality+'%')+line(t.sale?'Opening offer':'Asking price',money(t.base))+'</div>';
 const title=t.closed?(t.sale?'No deal':'Negotiation declined'):t.agreed?'Agreed price':t.done?'Final price':t.turns?'Current offer':t.sale?'Buyer offers':'Seller asks';
 const summary='<div class="tradeSummary"><small>'+title+'</small><h2 class="gold">'+(t.closed?(t.sale?'Declined':'Unavailable'):money(amount))+'</h2>'+
   (t.closed?'':(t.credit?line('Trade credit',money(t.credit)):'')+(t.fee?line('New factory part',money(t.fee)):'')+line(flow,money(Math.abs(net)))+line(balance<0?'Short by':'Cash after deal',money(Math.abs(balance))))+'</div>';
 const chat='<div class="bids" aria-live="polite">'+(t.bid?'<p><b>You</b> '+money(t.bid)+'</p>':'')+'<p><b>'+t.person+'</b> '+t.reply+'</p></div>';
 let bids='';
 if(!t.done){
   const rates=t.kind==='sellCar'?[1.02,1.04,1.06]:t.kind==='buyCar'?[.88,.92,.96]:t.sale?[1.04,1.10,1.20]:[.80,.90,.96];
   const options=[...new Set(rates.map(x=>Math.round(amount*x)))].filter(n=>n>0&&n!==amount);
   const max=state.cash+t.credit;
   if(!t.sale&&max>0&&max<amount&&!options.includes(max))options.push(max);
   const initial=t.sale?Math.ceil(amount*(t.carItem?1.04:1.08)):Math.min(Math.floor(amount*.90),max);
   bids='<small>'+(t.sale?'Ask for more':'Make a lower offer')+'</small><div class="haggle"><div class="row">'+options.map(n=>btn(money(n),'offerPrice('+n+')',false,!t.sale&&n>max)).join('')+
   '</div><div class="customPrice"><label>$ <input id="priceBid" aria-label="Your price in dollars" type="number" inputmode="numeric" min="1" step="1" max="999999" value="'+initial+'"></label>'+btn('Send offer','submitPrice()')+'</div></div><p id="priceError" role="alert"></p>'
 }
 let note=t.kind==='shop'?t.preview.effect+' The new part will be installed.'+(t.credit?' Your fitted part is included in the trade.':''):
   t.kind==='buyPart'&&!fits(t.part,current())?'This part only fits a '+application(t.part)+'. You can store it.':
   t.kind==='sellCar'?'Sale includes all fitted parts.':'';
 if(t.kind==='sellFitted')note='Selling from '+label(t.owner)+'. We’ll fit '+partTitle(t.replacement)+' ('+t.replacement.q+'% life) '+(t.fee?'for '+money(t.fee):'from your shelf at no charge')+'.';
 if(t.kind==='sellPart')note='Selling one spare from your shelf. Your fitted parts stay on the car.';
 if(!current()&&t.kind==='buyCar'&&stockList().filter(v=>!v.declined&&asking(v)<=state.cash).length===1&&t.base<=state.cash)note='Last affordable car. If this seller walks away, your career ends.';
 if(last)note='Last car. Cheapest listing · '+cheapestLabel()+'. '+(balance<minPrice()?'Selling at this price ends your career.':'You must buy another car before racing.');
 let controls='';
 if(!t.closed){
   if(t.kind==='buyPart'){
     const install=fits(t.part,current());
     controls=btn('Buy to store','finishTrade(false)',!install,balance<0)+(install?btn('Buy and fit','finishTrade(true)',true,balance<0):'')
   }else controls=btn(t.sale?(last&&balance<minPrice()?'Sell and end career':net<0?'Sell and pay '+money(-net):'Sell for '+money(amount)):t.kind==='shop'?'Buy and fit':'Buy for '+money(amount),'finishTrade(false)',true,balance<0)
 }
 panel(t.sale?'Negotiate sale':'Negotiate price','<div class="grid tradeTop">'+item+summary+'</div>'+chat+bids+
   (t.closed&&!t.sale?'<p class="note tradeNote">'+(!current()&&state.cash<minPrice()?state.noRide:'This offer is closed for this issue. Choose another listing or return after your next run.')+'</p>':note&&!t.closed?'<p class="note tradeNote">'+note+'</p>':'')+bar(btn(t.closed?'Back':'Walk away','cancelTrade()'),'<div class="row">'+controls+'</div>'),
   (t.kind==='shop'?'Workshop':'Classifieds'),!!current(),amounts);
 if(!t.done)$('#priceBid').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();submitPrice()}}
}
function submitPrice(){offerPrice(Number($('#priceBid').value))}
function finishTrade(install){
 const t=trade;
 if(!t||t.closed||page!=='Trade'||race||state.pending)return;
 const now=tradeItem(t.kind,t.id,t.mood);
 if(!now||now.limit!==t.limit||now.part?.g!==t.part?.g||now.day!==t.day||now.owner!==t.owner||now.carItem!==t.carItem||now.base!==t.base||now.credit!==t.credit||now.name!==t.name||now.quality!==t.quality)return;
 if(t.kind==='sellFitted'&&(now.fee!==t.fee||now.replacement.uid!==t.replacement.uid||now.replacement.q!==t.replacement.q||state.cash+t.amount<t.fee))return;
 if(t.kind==='sellPart'&&t.part!==now.part||!t.sale&&t.amount>state.cash+t.credit)return;
 if(install&&(t.kind!=='buyPart'||!fits(t.part,current())))return;
 trade=null;page=t.origin;
 switch(t.kind){
 case 'buyCar':idx=t.id;return buy(t.amount);
 case 'sellCar':idx=t.id;return sell(t.amount);
 case 'buyPart':return buyPart(t.id,install,t.amount);
 case 'sellFitted':return sellFitted(t);
 case 'sellPart':return useSpare(t.id,false,t.amount);
 case 'shop':return fit(t.id,t.amount-t.credit)
 }
}
