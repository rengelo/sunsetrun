"use strict";

// The race log is one entry per calendar day, from the first day of a career.
// The leaderboards read nothing else, so days, wins and money come from here.
// "short" counts the seasons finished when a season had 30 days.
const newCareer=(start=0,skip=0,short=0)=>({id:randomText(16),start,skip,short,past:[]});
function randomText(size){
 const bytes=new Uint8Array(size);
 if(globalThis.crypto?.getRandomValues)crypto.getRandomValues(bytes);
 else for(let i=0;i<size;i++)bytes[i]=Math.floor(Math.random()*256);
 return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
}
const logCodes={Start:'S',Test:'T',Win:'W',Loss:'L',Out:'O',Ticket:'P'};
function logEntry(e){
 if(e.result==='Jail')return {o:'J'};
 const entry={o:e.testInProgress?'S':logCodes[e.result],r:e.rival,t:e.track,w:e.wager,s:e.wager===1?e.stake:0,c:e.car,hp:e.hp};
 if(e.cs!=null)Object.assign(entry,{cs:e.cs,v:e.v});
 return entry
}
// "skip" leaves out the days raced before careers had a log.
function careerLog({career,season}=state){return career.past.concat(season.events.slice(career.skip).map(logEntry))}
function bankSeason(){state.career.past=careerLog();state.career.skip=0}
function logFinish(e,time){e.cs=Math.round(time*100);e.v=courseVersion[e.track]}

// Careers can arrive as files from other people. Saved text ends up inside the
// page, so refuse anything beyond plain words.
function plainCareer(x,depth=0){
 if(typeof x==='string')return x.length<400&&/^[\w\s.,:$%’·+-]*$/.test(x);
 if(typeof x==='number')return Number.isFinite(x);
 if(x===null||typeof x==='boolean')return true;
 return depth<9&&typeof x==='object'&&Object.entries(x).every(([k,v])=>/^\w+$/.test(k)&&plainCareer(v,depth+1))
}
function readCareer(text){
 const data=JSON.parse(text);
 if(!data||!Array.isArray(data.cars)||!Number.isFinite(data.cash)||!plainCareer(data)||!(data.cars.length||data.noRide)||
   !data.cars.every(c=>models[c.id]&&Array.isArray(c.p)))throw Error('Not a Sunset Run career');
 return migrateCareer(data)
}
