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

