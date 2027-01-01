function checkFigure(name,amount){
 const strip=$('#panelTop').html.split('<div class="head">')[0];
 if(!strip.includes('<small>'+name+'</small><strong>'+money(amount)+'</strong>'))
   throw Error('Missing '+name+' '+amount+' in '+strip.slice(0,320))
}
state=stock();state.sound=false;state.cash=8500;
goGarage(false);openMarket(0);
checkFigure('Asking',asking(stockList()[0]));
selectCar(1);checkFigure('Asking',asking(stockList()[1]));
openMarket(1);inspectPart(0);
checkFigure('Asking',partAd(0).price);
bargain('buyPart',0);
checkFigure('You pay',trade.amount);
if(!trade.done)offerPrice(trade.limit);
checkFigure('You pay',trade.amount);
const cost=trade.amount;
finishTrade(false);
checkFigure('Cash',8500-cost);
current().health=80;bench(0,0);
checkFigure('Service',80);service();
checkFigure('Cash',8500-cost-80);
if($('#panelTop').html.includes('<small>Service</small>'))throw Error('Stale service quote');
current().fuel=10;openPage('Calendar');checkFigure('Fill tank',6);
refuel(1);checkFigure('Cash',8500-cost-81);checkFigure('Fill tank',5);
goDiner();pickRival(parking()[0]);pickTrack(0);pickBet(1);
checkFigure('Bet',bettingLine().open);
negotiate();checkFigure('Bet',talk.amount);
goDiner();pickRival(parking()[0]);pickBet(0);
if($('#panelTop').html.includes('<small>Bet</small>'))throw Error('Stale wager');
console.log('PASS car and part prices, balance after purchase, service, refuelling and wagers');
