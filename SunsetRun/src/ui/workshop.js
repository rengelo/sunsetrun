"use strict";

function selectBay(i){bay=i;workshop()}
function selectGroup(i){group=i;workshop()}
function partPrice(c,i,l){return (l?itemSpec(c.id,i,l)[1]:refitCost(c,i))-(c.p[i]?spareValue(mounted(c,i)):0)}
function fit(l,price=partPrice(current(),group,l)){
 let c=current();
 if(price>state.cash||l===c.p[group]||shopBlocked(group,l))return;
 state.cash-=price;
 if(group===4||!c.p[group])shelve(mounted(c,group));
 replacePart(c,group,l?shopPart(c,group,l):takeStock(c,group)??shopPart(c,group,0));save();home();workshop()
}
function tune(i){current().tune=i-1;save();workshop()}
function gear(i){current().final=[3.08,3.55,4.11][i];save();workshop()}
function paint(i){current().paint=i;save();home();workshop()}
function service(){
 let c=current(),cost=(100-c.health)*4;if(cost>state.cash)return;
 state.cash-=cost;restoreBody(c);save();home();workshop()
}
function estimate(c){
 if(missingParts(c).length)return null;
 const car=driver(c,0);
 let sixty=0,steps=0;
 while(car.s<routes[0][2]&&steps<120*90){
  drive(car,1/120,1,0,0,true,false);
  steps++;
  if(!sixty&&car.v>=26.8224)sixty=steps/120;
 }
 return [sixty.toFixed(2), (steps/120).toFixed(2),Math.round(car.v*2.23694)]
}
const conversionCost=950;
function canConvert(c){return c?.id===0&&(standingsForSeason().ready||champion())&&!race&&!state.pending}
function convertedBuild(c){
 const build={...c,id:3,converted440:true,p:[...c.p],mount:[...(c.mount||[])]};
 replacePart(build,0,enginePart(3,0));
 return build
}
function conversionQuote(){
 const c=current();
 if(!canConvert(c)||page!=='Workshop')return;
 const build=convertedBuild(c),left=state.cash-conversionCost;
 const summary=preview(c)+preview(build);
 const cost=left<0?money(-left)+' short':money(left)+' left after conversion';
 const note='<p class="note">The shop fits a stock 440 V8 and stores your old engine on the shelf. Other parts, paint and tuning stay. This change is permanent.</p>';
 article.scrollTop=0;
 panel('440 conversion','<div class="grid">'+summary+'</div>'+note+bar(cost,btn('Back','workshop()')+btn('Convert for '+money(conversionCost),'convert440()',true,left<0)),label(c),true,{Conversion:conversionCost})
}
function convert440(){
 const c=current();
 if(page!=='Workshop'||!canConvert(c)||state.cash<conversionCost)return;
 state.cash-=conversionCost;shelve(mounted(c,0));Object.assign(c,convertedBuild(c));
 save();home();workshop('<p class="note">440 fitted. Check the gearing under Tune.</p>')
}
function raySetup(c){
 if(!c)return 'Bring a car to Pier Strip.';
 if(missingParts(c).length)return missingNotice(c);
 if(c.id===0)return 'Try the 440 conversion in Workshop, under Parts and Engine.';
 if(enginePaths[c.id].limit<rayHP)return 'Try a Vandal 440, a GTO or a Corvette from the classifieds.';
 if(c.health<94)return 'Service that car before you race me.';
 if(c.p[4]<2||mounted(c,4).q<75)return 'Bring fresh competition tires. You’ll need the grip.';
 if(c.p[0]<2&&stats(c).hp<460)return 'Try the '+enginePaths[c.id].engines[2][0]+'.';
 if(!c.p[3])return 'Try the 4-Speed Automatic for quicker shifts.';
 if(c.final!==3.08||c.tune!==1)return 'Try a 3.08 final drive and High torque peak.';
 if(stats(c).hp<465||mounted(c,3).q<75)return 'Check the intake, exhaust and shift times in the workshop.';
 return 'Meet me on Pier Strip. Bring cash.'
}
function runTest(){
 if(missingParts(current()).length)return bench(0,current().p.indexOf(null));
 let c=current(),baseline=car(c.id),test=estimate(c),stockTime=estimate(baseline),m=stats(c);
 let left='<div>'+art(c)+'<br><small>Current setup</small>'+line('Gearbox',transmission(c).name)+line('Final drive',c.final.toFixed(2))+line('Peak torque',m.peak+' rpm')+line('Output',m.hp+' hp')+'</div>';
 let right='<div><small>Pier Strip simulation · 3,960 ft</small>'+line('60 mph in',+test[0]?test[0]+' s':'Not reached')+line('Elapsed time',test[1]+' s')+line('Trap speed',test[2]+' mph')+line('Factory time',stockTime[1]+' s')+'<br><p class="note">Times include the hills and headwind. They assume a standing start and shifts at 5,840 RPM. The factory car starts at full health. Your result includes current wear.</p></div>';
 if(qualified()&&!champion()){
   const ray=opponent(RAY),target=+estimate(ray[1])[1]+reactionDelay(ray[3]);
   right+=line('Ray with reaction',target.toFixed(2)+' s')+line('You with 0.25 s reaction',(+test[1]+.25).toFixed(2)+' s')+'<p class="note">Pier Strip estimates assume no launch boost. '+(roadFinal()?'For Cliff Road check tire and brake wear.':raySetup(c))+'</p>'
 }
 panel('Performance estimate','<div class="grid">'+left+right+'</div>'+bar(btn('Back to workshop','workshop()'),btn('Race',"openPage('Race')",true)),label(c))
}
function toggleBumpers(){current().stripped=!current().stripped;save();home();workshop()}
function workshop(receipt=''){
 let c=current(),m=stats(c),repair=(100-c.health)*4;
 const missing=missingNotice(c);
 const wear=c.p.filter((_,g)=>mounted(c,g)?.q<100).length;
 let top=tabs(['Parts','Tune','Paint','Body'],bay,'selectBay');
 let body='';
 if(!bay){
 const installed=mounted(c,group);
 let left=partNames.map((name,i)=>{
   const p=mounted(c,i);
   return row(name+'<br><em>'+(p?p.q+'% part life':'Missing')+'</em>',p?partTitle(p):'Empty','selectGroup('+i+')',i===group)
 }).join('');
 let right=art(c)+'<br><small>'+partNames[group]+' / '+partEffect(c,group)+'</small>';
 const order=group===3?[0,1,3,2]:group===0?[0,1,2]:parts[group].map((_,i)=>i);
 right+=order.map(l=>{
   let [name,price,v]=itemSpec(c.id,group,l);
   let fee=partPrice(c,group,l),on=c.p[group]===l;
   if(on&&group>=3)v=+lerp(parts[group][0][2],v,mounted(c,group).q/100).toFixed(3);
   let desc=group<3?(on?m.hp:stats({...c,p:c.p.map((n,g)=>g===group?l:n)}).hp)+' hp total':group===3?transmissions[l].ratios.length+' gears · '+Math.round(v*1000)+' ms per shift':group===4?'+'+v+' g grip':'+'+(v/.3048).toFixed(2)+' ft/s² braking';
   if(group===0)desc+=' · '+(enginePaths[c.id].engines[l][3]+650*c.tune)+' rpm torque peak';
   if(!on&&shopBlocked(group,l))return row(name+'<br><em>'+desc+'</em>',declineTag(),'',false,true);
   return row(name+'<br><em>'+desc+'</em>',on?'Fitted':!l&&!installed&&stockSpare(c,group)?'Refit spare':fee<0?'+'+money(-fee):money(fee),!l&&installed&&spareValue(installed)?"bargain('sellFitted',"+group+")":on||!l?'fit('+l+')':"bargain('shop',"+l+")",on,on)
 }).join('')+'<p class="note">Select an upgrade to negotiate. '+(!installed?'Fit a compatible spare for free or buy a replacement.':group===4?'Removed tires go on your shelf. Tires have no resale value.':installed.l?'Prices include '+money(spareValue(installed))+' for trading in your fitted part. Remove it first to keep it.':'Your factory part goes on the shelf. Check the paper for deals.')+'</p>';
 left+='<div class="row shopLinks">'+btn('Auto parts','turnPaper(0)')+btn('Spares ('+spares().length+')','openMarket(2)')+btn('Sell parts','openMarket(3)')+'</div>';
 if(group===0&&c.id===0){
   right+=canConvert(c)?row('440 conversion<br><em>Stock 440 V8. Compare both builds.</em>',money(conversionCost),'conversionQuote()'):'<p class="note">Beat 8 different rivals on each course to unlock the 440 conversion for '+money(conversionCost)+'.</p>';
 }
 if(installed)right+='<div class="row shopLinks">'+btn('Remove to shelf','removeUpgrade()')+saleButton(installed,true)+'</div>';
 body='<div class="grid"><div>'+left+'</div><div>'+right+'</div></div>'
 }else{
 let info=bay===3?'<small>Body shop</small>'+line('Crash repairs', (c.repairs||0)+' / 3')+line('Bumpers',c.stripped?'Removed':'Fitted')+'<br><p>Removing both bumpers saves 62 lb. Impacts cause 55% more damage without them. The shop stores them for free.</p><br>'+btn(c.stripped?'Refit bumpers':'Remove bumpers','toggleBumpers()')+(c.salvage?'<p class="note">Salvage car. Only fitted upgrades have resale value.</p>':''):bay===1?`<small>Final drive</small>${tabs(['3.08','3.55','4.11'],[3.08,3.55,4.11].indexOf(c.final),'gear')}<p>4.11 gives a stronger launch. With 3.08 you can stay in gear longer.</p><br><small>Torque peak</small>${tabs(['Low','Mid','High'],c.tune+1,'tune')}<p>Peak torque at ${m.peak} RPM. A higher peak favors fast shifts and high revs.</p>${line('First gear at 6,000 RPM',m.box.length?Math.round(6000/m.box[0]/m.final*2*Math.PI*.338/60*2.237)+' mph':'No gearbox')}`:
 '<small>Body color</small><br><div class="row">'+colors.map((n,i)=>`<button title="${n}" aria-label="${n}" style="background:${swatches[i]}" onclick="paint(${i})" class="chip ${c.paint===i?'selected':''}"></button>`).join('')+'</div><br><h3>'+paintName(c)+'</h3><p>Paint is free. Pick a color to apply it.</p>';
 body='<div class="grid">'+preview(c)+'<div>'+info+'</div></div>'
 }
 panel('Workshop',top+receipt+(missing?'<p class="note">'+missing+'</p>':'')+body+bar('<div><b>Car condition · '+c.health+'%</b><br><span class="note">'+(missing?'Incomplete car':wear?wear+' worn '+(wear===1?'part':'parts')+' · Service excludes parts':'All parts at 100%')+'</span></div>',btn(repair?'Service for '+money(repair):wear?'Car serviced':'Fully serviced','service()',false,!repair||repair>state.cash)+btn('Estimate','runTest()',false,!!missing)+btn('Race',"openPage(\'Race\')",true,!!missing)),label(c),true,repair?{Service:repair}:{})
}
