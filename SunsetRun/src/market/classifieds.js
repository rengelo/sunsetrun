"use strict";

// The race counter dates each edition. Reopening the paper cannot reroll an ad.
let section=0,folio=0,adFilter='all';
function issue(){
 if(state.paper?.number!==state.races)state.paper={number:state.races,sold:0,edition:28};
 return state.paper
}
function spares(){return state.spares??=[]}
const partTitle=p=>itemSpec(p.model,p.g,p.l)[0]+(p.g===4?' tires':'');
// The 331 Stroker is not for sale. Rivals run it, and older saves keep theirs.
const engineSold=(model,l)=>model!==0||l<2;
const catalogPrice=p=>itemSpec(p.model,p.g,p.l)[1];
const fits=(p,c)=>p.g===0?p.model===c.id:p.make===-1||models[c.id].body===p.make;
const modelTags=['Vandal 302','Marlin Six','Marlin V8','Vandal 440','Mustang','Stingray','GTO','Master De Luxe'];
const application=p=>p.g===0?modelTags[p.model]:['Vandal','Marlin','Mustang','Corvette','GTO','Master De Luxe'][p.make]||'All cars';
function partAd(i){
 const n=state.races,side=Math.floor(i/6);
 // The first two engine ads rotate through all models. Page three has
 // one listing for each body family, alternating the two shared bodies.
 function ad(g,l,q,make,rate){
   let p={g,l,q,make};
   if(g===0){
     const id=side<2?(n*2+side)%models.length:make===0?(Math.floor(n/2)%2?3:0):make===1?(Math.floor(n/2)%2?2:1):make+2;
     p=enginePart(id,engineSold(id,l)?l:1,q)
   }
   return {...p,price:Math.ceil(catalogPrice(p)*rate*q/100)}
 }
 if(side===2){
   const slot=i%6,pick=(k,m)=>issuePick(n,i,k+30,m);
   const make=(slot+n)%6;
   const g=(make+n)%4;
   const l=1+pick(2,g===3?3:2);
   const q=pick(6,6)===0?100:52+pick(4,46);
   return ad(g,l,q,make,.70+pick(5,21)/100)
 }
 // The first two pages cover all six groups.
 if(n>0&&!issue().legacy){
   const g=(i+n*(side?5:1)+side*2)%6;
   const pick=(k,m)=>issuePick(n,i,k+30,m);
   const first=1+((g+n+Math.floor(n/3))%2);
   const l=g===3&&n%3===side?3:(!side||((g+n)%3===0)?first:3-first);
   const make=g>=4||!side?-1:pick(3,6)-1;
   const q=pick(6,6)===0?100:52+pick(4,46);
   return ad(g,l,q,make,.70+pick(5,21)/100)
 }
 const g=i%6;
 const pick=(k,m)=>Math.floor(Math.abs(Math.sin(17+n*23+i*47+k*61))*100003)%m;
 const l=1+((n+side+Math.floor(g/3))%2);
 const make=g>=4||!side?-1:((g+n)%2);
 const q=(i+n)%5===2?100:52+pick(1,46);
 return ad(g,l,q,make,.67+pick(2,23)/100)
}

function marketTabs(){
 return tabs(['Cars','Auto parts','Spares ('+spares().length+')','Sell parts'],section,'openMarket')
}
function openMarket(n){
 page='Classifieds';section=n;idx=0;article.scrollTop=0;lot()
}
const adsPerPage=6,adsPerIssue=18;
function turnPaper(n){
 if(Number.isInteger(n)&&n>=0&&n*adsPerPage<adsPerIssue){folio=n;openMarket(1)}
}
function filterAds(value){
 if(value!=='all'&&value!=='mine'&&!models[value])return;
 adFilter=value;
 turnPaper(0);
 const id=value==='all'?'allAds':value==='mine'?'myAds':'adModel';
 $('#'+id)?.focus?.({preventScroll:true})
}
function adControls(){
 const options=modelTags.map((name,i)=>'<option value="'+i+'"'+(adFilter===String(i)?' selected':'')+'>'+name+'</option>').join('');
 return '<div class="adFilters" role="group" aria-label="Filter parts by car">'+
   '<button id="allAds" aria-pressed="'+(adFilter==='all')+'" onclick="filterAds(this.value)" value="all">All cars</button>'+
   '<button id="myAds" aria-pressed="'+(adFilter==='mine')+'" onclick="filterAds(this.value)" value="mine" title="Fits your '+modelTags[current().id]+'">My car</button>'+
   '<select id="adModel" aria-label="Filter by model" class="'+(adFilter==='all'||adFilter==='mine'?'':'chosen')+'" onchange="filterAds(this.value)"><option disabled value=""'+(adFilter==='all'||adFilter==='mine'?' selected':'')+'>By model</option>'+options+'</select></div>'
}
const partArt=[
 'M5 18h8v-5h7v5h12l4-4h7v21h-6l-4-4h-5l-4 5H12v-6H5ZM9 9h21M19 9v4M2 21v7M16 21l-3 5h6l-2 5',
 'M8 11h32v8H8zM13 19v13h22V19M8 36h32M16 11V7h16v4M17 25h5m5 0h4M6 14H3m39 0h3',
 'M6 8v14q0 8 8 8h20v7H12Q1 37 1 24V8ZM14 8v12q0 4 5 4h15v6M21 8v8q0 2 4 2h9v6M28 8v5h6v5M34 22h7v12h-7M41 25h5v6h-5',
 'M4 10h8l6 5h14l5 5h7v8h-7l-6 5H18l-6 5H4ZM12 10v28M18 15v18M24 15v18M30 15v18M22 15V9h8l3-4',
 'M24 4a20 20 0 1 0 .01 0M24 11a13 13 0 1 0 .01 0M24 19a5 5 0 1 0 .01 0M24 11v8m5 5h8m-13 5v8m-5-13h-8',
 'M36 9a19 19 0 1 0 0 30M24 16a8 8 0 1 0 .01 0M24 22v4M12 19h1m1 12h1m7 6h1m-1-26h1M35 10q16 12 0 28l-5-6q7-8 0-16Z'
];
const engraving=g=>'<svg class="engraving" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+partArt[g]+'"/></svg>';
function newsstand(){
 const ed=issue(),target=adFilter==='all'?null:adFilter==='mine'?current():{id:Number(adFilter)};
 // Keep original issue slots for purchases, sold stamps and declined offers.
 const ads=[];
 for(let i=0;i<adsPerIssue;i++){
   const p=partAd(i);
   if(!target||fits(p,target))ads.push({i,p})
 }
 const pages=Math.max(1,Math.ceil(ads.length/adsPerPage));
 folio=Math.min(folio,pages-1);
 let cards='';
 for(const {i,p} of ads.slice(folio*adsPerPage,(folio+1)*adsPerPage)){
   const sold=ed.sold&(1<<i),declined=ed.declined&(1<<i);
   cards+='<button class="ad" onclick="inspectPart('+i+')" '+(sold||declined?'disabled':'')+'>'+engraving(p.g)+'<span><em>'+partNames[p.g]+' · '+application(p)+'</em><strong>'+partTitle(p)+'</strong><span>'+(p.q===100?'New in box':p.q+'% condition')+'</span></span><b>'+(sold?'SOLD':declined?declineTag():money(p.price))+'</b></button>'
 }
 const count=ads.length+(ads.length===1?' AD':' ADS');
 const paper='<div class="paper"><div class="mast"><strong>Pacific County Post</strong><span aria-live="polite">ISSUE '+(ed.number+1)+' &nbsp; / &nbsp; '+count+' &nbsp; / &nbsp; PAGE '+(folio+1)+' OF '+pages+'</span></div>'+adControls()+'<div class="adgrid">'+(cards||'<p class="noAds">No matching parts in this issue.</p>')+'</div></div>';
 panel('Classifieds',marketTabs()+paper+bar('<span class="note">Select an ad to inspect. New issue after each race.</span>','<div class="row">'+(folio?btn('‹ Previous','turnPaper('+(folio-1)+')'):'')+(folio+1<pages?btn('Next page ›','turnPaper('+(folio+1)+')'):'')+'</div>'),label(current()))
}
