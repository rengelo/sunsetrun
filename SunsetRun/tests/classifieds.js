function ok(v,s){if(!v)throw Error(s)}
state=stock();state.cash=10000;state.sound=false;goGarage(false);
let seen=0;
for(let n=0;n<30;n++){
 state.races=n;openPage('Classifieds');const ed=issue();ed.sold=1<<12;ed.declined=1<<7;
 const snapshot=JSON.stringify(state);
 for(let id=0;id<models.length;id++){
  const ref=Array.from({length:18},(_,k)=>k).filter(i=>{let p=partAd(i);return p.g===0?p.model===id:p.make===-1||p.make===models[id].body});
  filterAds(String(id));ok(folio===0,'reset page');
  const pages=Math.ceil(ref.length/6),found=[];
  for(let f=0;f<pages;f++){
   turnPaper(f);
   ok(article.html.includes('PAGE '+(f+1)+' OF '+pages),'pages');
   ok(article.html.includes('Next page')===(f<pages-1),'next');
   ok(article.html.includes('Previous')===(f>0),'previous');
   for(let match of article.html.matchAll(/onclick="inspectPart\((\d+)\)" (disabled)?/g)){
    const slot=+match[1];found.push(slot);ok(!!match[2]===partBlocked(slot),'disabled')
   }
  }
  ok(String(ref)===String(found),'matching ads');seen+=found.length
 }
 ok(snapshot===JSON.stringify(state),'no changes to issue or career');
 filterAds('all');ok(folio===0&&article.html.includes('18 ADS'),'all')
}
state.races=0;state.cars=[car(0),car(3)];state.active=0;filterAds('mine');
ok(article.html.includes('inspectPart(0)'),'302');
state.active=1;openPage('Classifieds');ok(!article.html.includes('inspectPart(0)'),'440');
console.log('PASS 8 models across 30 issues, '+seen+' matching slots, navigation, SOLD and declined, current car, reset')
