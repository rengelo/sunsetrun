"use strict";

// Accounts and leaderboards. The service only accepts the game on itch.io, so
// anywhere else it stays guest only: every online button disappears and nothing
// below contacts a server. An empty address does the same everywhere.
const serviceAddress='https://sunset-run.sunsetrun.workers.dev';
let launching=null;

const online=(()=>{
 const memory='sunsetRun.online',host=globalThis.location?.hostname||'';
 // A local test page may point at a local service.
 const address=(host.endsWith('.itch.zone')?serviceAddress:host==='127.0.0.1'&&new URLSearchParams(location.search).get('service'))||'';
 let me=null,busy=null,timer=null,wait=0,trouble='',halted='';
 const load=()=>{try{return JSON.parse(localStorage.getItem(memory))}catch{return null}};
 if(address)me=load();
 const remember=()=>{try{me?localStorage.setItem(memory,JSON.stringify(me)):localStorage.removeItem(memory)}catch{}};

 class Refused extends Error{constructor(status,data){super(data?.error||'The service did not answer.');this.status=status;this.reason=data?.reason}}
 async function call(method,path,body){
   const headers={};
   if(me?.key)headers.Authorization='Bearer '+me.key;
   if(body)headers['Content-Type']='application/json';
   let answer,data;
   try{
     answer=await fetch(address+path,{method,headers,body:body&&JSON.stringify(body),signal:AbortSignal.timeout(15000)});
     data=await answer.json()
   }catch{throw new Refused(0,{error:'No connection to the leaderboards.'})}
   if(!answer.ok)throw new Refused(answer.status,data);
   return data
 }

 const upload=()=>JSON.stringify({...state,career:{...state.career,log:careerLog()}});
 // One request at a time. "setup" asks the service to start the race that was just logged.
 async function send(setup){
   while(busy)await busy.catch(()=>{});
   const text=upload(),mine=me;
   const run=async()=>{
     const body={rev:me.rev||0,save:text,replace:state.career.id!==me.career};
     if(me.proof)body.proof=me.proof;
     if(setup)body.setup=setup;
     const got=await call('PUT','/career',body);
     if(me!==mine)return got;
     Object.assign(me,{rev:got.rev,career:JSON.parse(text).career.id});
     if(body.proof===me.proof)delete me.proof;
     if(got.unproven)me.unproven=got.unproven;
     if(upload()===text)delete me.dirty;
     trouble='';wait=0;remember();
     return got
   };
   busy=run();
   try{return await busy}finally{busy=null}
 }
 function later(ms){clearTimeout(timer);timer=setTimeout(flush,ms)}
 async function flush(){
   if(!me?.key||halted||!me.dirty||launching||race&&!race.rollout)return;
   try{await send();if(me?.dirty)later(3000)}
   catch(error){problem(error)}
 }
 function problem(error){
   trouble=error.message;
   if(error.status===401){delete me.key;remember();return}
   if([403,409,422].includes(error.status)){halted=error.reason||'version';if(!race&&!launching)showConflict(halted,error.message);return}
   wait=Math.min(120000,Math.max(10000,wait*2));later(wait)
 }

 return {
   address,call,send,Refused,
   get account(){return !!me},
   get name(){return me?.name},
   get signedIn(){return !!me?.key},
   get halted(){return halted},
   get unproven(){return me?.unproven},
   slot:()=>me?'sunsetRun.account':key,
   ranked:()=>!!me?.key&&!halted,
   changed(){if(me){me.dirty=true;remember();if(!launching)later(3000)}},
   prove(r){me.proof=closeTape(r);remember()},
   status(){
     if(!me)return 'Autosave on this browser';
     if(!me.key)return 'Saved on this browser. Sign in again to save to your account.';
     if(halted)return 'Not saving to your account';
     return trouble?'Saved on this browser. Your account will catch up.':'Autosave on this browser and your account'
   },
   signIn(key,expires){me={...(me||{}),key,expires};halted='';remember()},
   rename(player){Object.assign(me,{name:player.name,id:player.id,admin:player.admin});remember()},
   adopt(career){Object.assign(me,{career:career?.id,rev:career?.rev||0});delete me.dirty;halted='';trouble='';remember()},
   forget(){clearTimeout(timer);me=null;halted=trouble='';remember()},
   get player(){return me},
   problem,flush,
   resume(){halted='';this.changed()},
   begin(){if(me?.key)openAccount(true)}
 }
})();

// The start is saved before this request, as with every race. Leaving now forfeits.
async function requestStart(event,entry){
 const setup={you:JSON.parse(JSON.stringify(current())),car:JSON.parse(JSON.stringify(entry[1])),assist:!!state.assist};
 launching={event,entry};
 panel('Rolling up','<p>Checking in with the leaderboards.</p>',routes[track][0],false);
 try{
   const {seed}=await online.send(setup);
   if(!Number.isInteger(seed))throw Error('The leaderboards did not register this start.');
   launching=null;beginRace(event,entry,seed,true)
 }catch(error){
   launching.setup=true;
   panel('No ranked start','<p>'+error.message+'</p><p>You can race anyway. This race counts in your career, but a win or time will not reach the leaderboards, and neither will a title in this career.</p>'+
     bar(btn('Race unranked','startUnranked()'),btn('Try again','retryStart()',true)),routes[track][0],false)
 }
}
function retryStart(){if(launching?.setup)requestStart(launching.event,launching.entry)}
function startUnranked(){
 if(!launching?.setup)return;
 const {event,entry}=launching;
 launching=null;beginRace(event,entry,newSeed())
}
