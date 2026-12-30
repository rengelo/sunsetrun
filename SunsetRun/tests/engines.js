function ok(v,s){if(!v)throw Error(s)}
state=stock();state.cash=1e6;
for(let i=0;i<models.length;i++){
 const c=car(i);
 const top=car(i,0,[2,2,2,1,2,2]);
 console.log(i,models[i].name,stats(c).hp,estimate(c),stats(top).hp,estimate(top));
 let max=0;
 for(let e=0;e<3;e++)for(let a=0;a<3;a++)for(let x=0;x<3;x++)for(let t of [-1,0,1]){
  const build=car(i,0,[e,a,x,2,2,2]);build.tune=t;
  const s=stats(build);max=Math.max(max,s.hp);
  ok(s.hp>=models[i].hp&&s.hp<=s.maxHP,'limit');
  wearParts(build,1);ok(stats(build).hp<=s.hp,'wear');
 }
 ok(max===enginePaths[i].limit,'max '+i);
 for(let j=0;j<models.length;j++)for(let n=0;n<3;n++){
   const eng=enginePart(j,n);
   ok(fits(eng,c)===(i===j)&&!!partPreview(c,eng)===(i===j),'fit '+i+' '+j);
   const other=car(i);
   ok(replacePart(other,0,eng)===(i===j)&&other.p[0]===(i===j?n:0),'engine write');
   if(i!==j){ok(swapPart(other,eng)===null&&!other.p[0],'invalid swap')}
 }
 ok(!fits({g:0,l:1,make:-1},c),'universal');
 state.cars=[c];state.active=0;goGarage(false);bench(0,0);
 ok(article.html.includes(stats(c).engineName)&&!article.html.includes('Model limit')&&article.html.includes(stats(c).hp+' hp'),'workshop label');
 const t=tradeItem('shop',2);ok(t.part.model===i&&fits(t.part,c)&&t.base===enginePaths[i].engines[2][1],'pricing');
 fit(2);ok(c.p[0]===2&&mounted(c,0).model===i,'fit shop');
 wearParts(c,true);removeUpgrade();ok(!c.p[0],'remove');
 const p=spares().at(-1);ok(p.q===98&&p.model===i,'shelved');
 state.cars.push(car((i+1)%models.length));state.active=1;useSpare(p.uid,true);
 ok(spares().includes(p)&&current().p[0]===0,'reject wrong car');
 state.active=0;useSpare(p.uid,true);ok(mounted(c,0).q===98&&mounted(c,0).model===i,'refit');
}
let coverage=new Set();
for(let day=0;day<45;day++){
 state.races=day;const bodies=new Set();
 for(let ad=0;ad<18;ad++){
   const p=partAd(ad);
   ok(p.price>0&&p.price<catalogPrice(p),'price');if(ad>=12)bodies.add(p.make);
   if(p.g)continue;
   ok(p.make>=0&&application(p)!=='All cars','no universal');
   ok(models.map((_,x)=>car(x)).filter(c=>fits(p,c)).length===1,'one host');
   coverage.add(p.model)
 }
 ok(bodies.size===6&&!bodies.has(-1),'third page')
}
ok(coverage.size===8,'all engines');
state=stock();state.cars=[car(2,0,[1,1,0,0,0,0]),car(0)];state.cars[0].mount=[{g:0,l:1,q:78,make:-1}];state.spares=[{uid:1,g:0,l:2,q:65,make:-1},{uid:2,g:0,l:1,q:45,make:0}];state=migrateCareer(JSON.parse(JSON.stringify(state)));
ok(mounted(current(),0).model===2&&mounted(current(),0).q===78,'save');
ok(state.spares[0].model===2&&state.spares[1].model===0,'legacy spares');
state.active=1;state=migrateCareer(JSON.parse(JSON.stringify(state)));ok(state.spares[0].model===2,'locked on second load');
state.cash=5000;state.season.finalStep=2;
bench(0,0);fit(2);conversionQuote();convert440();
ok(current().id===3&&mounted(current(),0).model===3&&current().p[0]===0&&spares().at(-1).model===0&&!fits(spares().at(-1),current()),'440 swap');
console.log('PASS engines, wear, exact fitment, trade, migration, classified coverage and 440 conversion')
