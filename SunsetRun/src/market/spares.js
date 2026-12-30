"use strict";

// Factory parts have their own retail value, separate from the upgrade price table.
const factoryPrice=[90,25,20,55,0,30];
const resaleBasis=p=>p.l?catalogPrice(p):factoryPrice[p.g];
function spareValue(p,best=false){
 if(!p||p.g===4||p.q<=0)return 0;
 return Math.max(1,Math.floor(resaleBasis(p)*(best ? .65 : .60)*p.q/100))
}
function stockSpare(c,g){
 return spares().find(p=>p.g===g&&!p.l&&p.q>0&&fits(p,c))
}
function refitCost(c,g){
 return stockSpare(c,g)?0:factoryPrice[g]
}
function replacementFor(c,g){
 const stockPart=stockSpare(c,g);
 if(stockPart)return stockPart;
 if(c.p[g])return g===0?enginePart(c.id,0):{g,l:0,q:100,make:g>=4?-1:models[c.id].body};
 return spares().find(p=>p.g===g&&p.q>0&&fits(p,c))
}
function saleButton(p,fitted=false){
 const price=spareValue(p);
 if(!price)return '<span class="noBid">'+(p.g===4?'Tires cannot be sold':'Worn out')+'</span>';
 if(fitted&&!replacementFor(current(),p.g))return '<span class="noBid">Needs a spare</span>';
 return btn('Sell · '+money(price),"bargain('"+(fitted?'sellFitted':'sellPart')+"',"+(fitted?p.g:p.uid)+")",true)
}
function salesDesk(receipt=''){
 const car=current();
 const items=(list,fitted)=>list.map(p=>'<div class="saleItem"><div>'+engraving(p.g)+'<span><b>'+partTitle(p)+'</b><em>'+p.q+'% life · '+application(p)+'</em></span></div>'+saleButton(p,fitted)+'</div>').join('');
 const shelf=spares().slice().reverse();
 const stock=partNames.map((_,g)=>mounted(car,g)).filter(Boolean);
 const left='<div><small>On the shelf · '+shelf.length+'</small>'+(items(shelf,false)||'<p class="note">No spares yet. Fit an upgrade to put the old part here.</p>')+'</div>';
 const right='<div><small>Fitted · '+label(car)+'</small>'+items(stock,true)+'</div>';
 panel('Sell parts',marketTabs()+receipt+'<p class="note saleIntro">Select an offer to negotiate. Fitted parts need a replacement. Check the swap and any cost before accepting.</p><div class="grid saleRows">'+left+right+'</div>'+bar(btn('Browse ads','openMarket(1)'),btn('Workshop',"openPage('Workshop')")),'Garage')
}
function saleReceipt(p,net,note=''){
 return '<p class="swapReceipt" role="status"><b>Sold</b> '+partTitle(p)+' · '+(net<0?'Paid ':'Received ')+money(Math.abs(net))+' · Cash '+money(state.cash)+(note?'<br>'+note:'')+'</p>'
}
function sellFitted(t){
 const c=t.owner,g=t.id,replacement=t.replacement;
 if(replacement.uid!=null){
   const i=spares().indexOf(replacement);
   if(i<0)return;
   spares().splice(i,1)
 }
 replacePart(c,g,replacement);
 const net=t.amount-t.fee;
 state.cash+=net;save();home();
 const receipt=saleReceipt(t.part,net,'Fitted '+partTitle(replacement)+' · '+replacement.q+'% life');
 if(t.origin==='Workshop')workshop(receipt);
 else salesDesk(receipt)
}

function shelve(p){
 if(!p)return;
 state.serial=(state.serial||0)+1;
 spares().push({...p,uid:state.serial})
}
function replacePart(c,g,p){
 if(p&&(p.g!==g||!fits(p,c)))return false;
 c.p[g]=p?.l??null;
 (c.mount??=[])[g]=p?(g===0?enginePart(c.id,p.l,p.q):{g,l:p.l,make:p.make,q:p.q}):null;
 return true
}
function swapPart(c,p){
 const old=mounted(c,p.g);
 if(!replacePart(c,p.g,p))return null;shelve(old);
 return old
}
function takeStock(c,g){
 const rack=spares(),i=rack.findIndex(p=>p.g===g&&!p.l&&p.q>0&&fits(p,c));
 return i<0?null:rack.splice(i,1)[0]
}
function wearParts(c,longRun,practice=false){
 for(let g=0;g<6;g++){
   const p=mounted(c,g);
   if(!p)continue;
   const amount=(longRun?2:1)*(practice?.1:g===4?2:1);
   replacePart(c,g,{...p,q:Math.max(0,Math.round((p.q-amount)*10)/10)})
 }
}

function inspectPart(i){
 if(!Number.isInteger(i)||i<0||i>17||partBlocked(i))return newsstand();
 const p=partAd(i),short=p.price>state.cash;
 article.scrollTop=0;
 const hint=short?money(p.price-state.cash)+' above your budget':money(catalogPrice(p)-p.price)+' below retail';
 panel('Inspect part',comparison(p)+bar('<span class="note">Asking '+money(p.price)+' · '+hint+'</span>','<div class="row">'+btn('Pass','openMarket(1)')+btn('Negotiate price',"bargain('buyPart',"+i+")",true)+'</div>'),'Classifieds',true,{Asking:p.price})
}
function buyPart(i,install,price=partAd(i).price){
 if(!Number.isInteger(i)||i<0||i>17||partBlocked(i))return;
 const c=current(),p=partAd(i);
 if(price>state.cash||install&&!fits(p,c))return;
 state.cash-=price;issue().sold|=1<<i;
 if(install)swapPart(c,p);
 else shelve(p);
 save();home();openMarket(1)
}
function spareRack(swap=''){
 const list=spares().slice().reverse().map(p=>'<div class="rackRow">'+row(partTitle(p)+' · '+p.q+'%<br><em>'+partNames[p.g]+' / '+application(p)+'</em>',fits(p,current())?'Inspect ›':'Other car ›','inspectSpare('+p.uid+')')+saleButton(p)+'</div>').join('');
 panel('Classifieds',marketTabs()+swap+(list||'<p>Your shelf is empty. Buy a part to store or remove an upgrade in the workshop.</p>')+
   bar(btn('Browse ads','openMarket(1)'),btn('Workshop',"openPage('Workshop')",true)),label(current()))
}
function inspectSpare(uid){
 const p=spares().find(a=>a.uid===uid);if(!p)return;
 article.scrollTop=0;
 const offer=spareValue(p);
 panel('Spare part',comparison(p)+bar(btn('Back','openMarket(2)')+
   (offer?btn('Sell · '+money(offer),"bargain('sellPart',"+uid+")"):btn('Discard','confirmSale('+uid+')')),
   btn('Fit for free','useSpare('+uid+',true)',true,!fits(p,current())||!p.q)),label(current()),true,{Offer:offer})
}
function confirmSale(uid){
 const p=spares().find(a=>a.uid===uid);if(!p)return;
 const offer=spareValue(p);
 panel(offer?'Sell part?':'Discard part?',line(partTitle(p),p.q+'%')+bar(btn('Keep it','inspectSpare('+uid+')'),btn(offer?'Accept '+money(offer):'Discard for $0','useSpare('+uid+',false)',true)),'Garage',true,{Offer:offer})
}
function useSpare(uid,install,price){
 const list=spares(),i=list.findIndex(a=>a.uid===uid),p=list[i],c=current();
 if(!p||install&&(!fits(p,c)||!p.q))return;
 list.splice(i,1);
 const old=install?swapPart(c,p):null;
 if(!install)state.cash+=price??spareValue(p);
 save();home();
 if(install){
   group=p.g;bay=0;section=2;article.scrollTop=0;
   const returned=old?' · <b>Returned to shelf</b> '+partTitle(old)+' ('+old.q+'%)':'';
   spareRack('<p class="swapReceipt"><b>Fitted</b> '+partTitle(p)+returned+'</p>')
 }else if(price>0){article.scrollTop=0;const msg=saleReceipt(p,price);if(section===3)salesDesk(msg);else spareRack(msg)}else openMarket(2)
}
function removeUpgrade(){
 const c=current();
 if(!c||race||state.pending||page!=='Workshop')return;
 const p=mounted(c,group);
 if(!p)return;
 shelve(p);replacePart(c,group,null);
 save();home();workshop()
}
