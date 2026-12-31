"use strict";

const icons={
Leaderboards:'M4 21V12h5v9m0 0V4h6v17m0 0v-6h5v6M2 21h20',
Race:'M4 21V4m0 1C9 1 13 9 21 4v11c-8 5-12-3-17 1M9 5v10m6-9v10M4 10c6-4 10 5 17 0',
Workshop:'M21 7a6 6 0 0 1-7.9 6L6 20a2.3 2.3 0 0 1-3-3l7-7A6 6 0 0 1 17 2l-4 4 4 4 4-4Z',
Classifieds:'M5 19V4h16v15a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8h3m4 0h8M9 12h8M9 16h3m3 0h2',
'My cars':'M3 11l2-6h14l2 6v8H3ZM3 11h18M6 15h2m8 0h2M5 19v2m14-2v2',
wins:'M7 3h10v5q0 7-5 7T7 8ZM7 5H3q0 7 5 7m9-7h4q0 7-5 7m-4 3v5m-4 1h8',
cash:'M2 5h20v14H2zM9 12a3 3 0 1 0 6 0 3 3 0 0 0-6 0M5 12h.2M19 12h.2',
on:'M3 9h4l5-5v16l-5-5H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
off:'M3 9h4l5-5v16l-5-5H3Zm13 1 5 5m0-5-5 5',
opts:'M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6M10 2h4l.7 2.4 2 .9 2.4-1 2.2 3.4-1.6 2 .1 3.5 1.7 2-2.2 3.5-2.5-.8-2 1.1-.8 3h-4l-.8-3-2-1.1-2.5.8-2.2-3.5 1.7-2 .1-3.5-1.6-2 2.2-3.4 2.4 1 2-.9Z',
help:'M2 12a10 10 0 1 0 20 0 10 10 0 0 0-20 0M9 9a3 3 0 1 1 4 3q-1 0-1 2m0 3h.1',
about:'M2 12a10 10 0 1 0 20 0 10 10 0 0 0-20 0M12 11v6m0-10h.1',
close:'M5 5l14 14m0-14L5 19',pause:'M8 5v14m8 0V5',check:'M4 12l5 5L20 6'
};
const icon=n=>'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[n]+'"/></svg>';
const money=x=>'$'+x.toLocaleString('en-US');

const paintStyle=c=>models[c.id].body>=2?(c.id===7?'aspect-ratio:1199/476;':'')+'--model:var(--ride'+models[c.id].body+(c.stripped?'bare':'')+');background-image:var(--model);background-size:100% 100%;filter:'+paintFilter(c):(c.stripped?'background-image:var(--bareCar);':'')+'background-position:center '+(models[c.id].body?'bottom':'top')+';filter:'+paintFilter(c);
const plural=(n,word)=>n+' '+word+(n===1?'':'s');
const label=c=>(c.converted440?models[0].year:models[c.id].year)+' '+models[c.id].name;
const art=c=>'<div class="carArt" style="'+paintStyle(c)+'"></div>';
const valueLabel=value=>'<b'+(/^[+]?\$\d/.test(value)?' class="price"':'')+'>'+value+'</b>';
const line=(a,b)=>'<div class="stat"><span>'+a+'</span>'+valueLabel(b)+'</div>';
const btn=(a,b,p=false,dis=false)=>`<button class="btn ${p?'primary':''}" onclick="${b}" ${dis?'disabled':''}>${a}</button>`;
const tabs=(names,sel,action)=>'<div class="tabs">'+names.map((a,i)=>`<button class="${i===sel?'selected':''}" onclick="${action}(${i})">${a}</button>`).join('')+'</div>';
const row=(a,b,action,on=false,dis=false)=>`<button class="choice ${on?'selected':''}" onclick="${action}" ${dis?'disabled':''}><span>${a}</span>${valueLabel(b)}</button>`;
const bar=(a,b)=>'<div class="bar">'+a+b+'</div>';
let page='',rival=0,track=0,wager=1,group=0,bay=0,idx=0,race=null;
const modal=$('#modal'),article=$('article');

function feet(m){return (m/.3048).toFixed(1)+' ft'}
function distanceLeft(m){return m>=1609.344?(m/1609.344).toFixed(2)+' mi':Math.max(0,Math.ceil(m/.3048-1e-8))+' ft'}

function pounds(kg){return Math.round(kg/.45359237).toLocaleString('en-US')}

function preview(c){
 const m=stats(c);
 return '<div class="preview"><small>'+paintName(c)+'</small><h2>'+label(c)+'</h2>'+art(c)+line('Engine',m.engineName)+line('Power',m.hp+' hp')+line('Weight',pounds(m.kg)+' lb')+line('Grip',Number(m.grip.toFixed(3))+' g')+line('Gearbox',transmission(c)?.name??'Empty')+line('Condition',c.health+'%')+(missingNotice(c)?'<p class="note">'+missingNotice(c)+'</p>':'')+'</div>'
}
