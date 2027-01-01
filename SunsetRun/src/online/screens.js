"use strict";

const safe=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const boardNames=['Beat Ray','Pier Strip','Cliff Road','Total earnings'],boardKeys=['title','strip','road','earnings'];
let boardTab=0,signInKey=null,choices=null;
const seconds=cs=>(cs/100).toFixed(2)+' s';

// A slow answer must not draw over a page the player has already left.
async function fill(name,work){
 const ticket=fill.ticket=(fill.ticket||0)+1,box=()=>ticket===fill.ticket&&page===name?$('#onlineBox'):null;
 try{const html=await work();if(box())box().innerHTML=html}
 catch(error){if(box())box().innerHTML='<p class="note">'+safe(error.message)+'</p>'}
}
function leaderboards(){
 const who=online.signedIn?btn(safe(online.name||'Profile'),"openPage('Account')"):btn('Sign in',"openPage('Account')",true);
 const rule=['Fewest career days from July 1 to the title. Ties go to the lower horsepower, then the faster Cliff Road final.','Fastest finish. Any car.','Fastest finish. Any car.','Most cash won in one career: bets won in confirmed races, plus title bonuses. Losses are not taken off, and car sales do not count.'][boardTab];
 panel('Leaderboards',tabs(boardNames,boardTab,'pickBoard')+'<p class="note">'+rule+'</p><div id="onlineBox" class="board" aria-live="polite"><p class="note">Loading</p></div>'+
   bar('<span class="note">The service drives every ranked race again to confirm it.</span>',who),'Pacific County');
 fill('Leaderboards',async()=>{
   const {rows,me,review,reviews}=await online.call('GET','/boards/'+boardKeys[boardTab]);
   const top=(reviews==null?'':'<div class="row">'+btn('Scores to review ('+reviews+')',"openPage('Review')")+'</div><br>')+(review?reviewNote(review):'');
   if(!rows.length)return top+'<p class="note">Nobody here yet. '+(online.signedIn?'Go and race.':'Sign in to set the first mark.')+'</p>';
   const titles=boardTab===0,cash=boardTab===3;
   const names=cash?['Earnings','Races','Titles']:titles?['Days','Power','Final']:['Time','Power','Car'];
   const head='<div class="boardRow boardHead"><span>#</span><span>Driver</span>'+names.map(n=>'<span>'+n+'</span>').join('')+'</div>';
   const cells=x=>cash?[money(x.money),x.races,x.titles]:titles?[x.days,x.hp+' hp',(x.surplus?'! ':'')+seconds(x.cs)]:[seconds(x.cs),x.hp+' hp',models[x.car].name];
   const values=([main,...rest])=>'<b>'+main+'</b>'+rest.map(v=>'<span>'+v+'</span>').join('');
   const show=x=>'<button class="boardRow'+(me&&x.player===me.player?' mine':'')+'" onclick="driverCard(\''+safe(x.player)+'\')"><span>'+x.rank+'</span><span>'+safe(x.name)+'</span>'+values(cells(x))+'</button>';
   return top+head+rows.map(show).join('')+(me&&!rows.some(x=>x.player===me.player)?show(me):'')
 })
}
// Honest players rarely see this, so it says what happened and that racing goes on.
function reviewNote(x){
 const score='Your '+(boardTab===3?'total of '+money(x.money):boardTab?'time of '+seconds(x.cs):'title in '+x.days+' days');
 return '<p class="note" role="status">'+(x.rejected?score+' was reviewed and not accepted for this board.':
   score+' is under review and not on the board yet. Your garage is worth more than your winnings explain, so a moderator takes a look first. You can keep racing.')+'</p>'
}
function pickBoard(i){boardTab=i;leaderboards()}
const totalLines=p=>line('Races',p.races)+line('Wins',p.wins)+line('Titles',p.titles)+line('Money won',money(p.money));
function driverCard(id){
 if(!/^[\w-]+$/.test(id))return;
 page='Driver';article.scrollTop=0;
 panel('Driver','<div id="onlineBox"><p class="note">Loading</p></div>'+bar(btn('Leaderboards',"openPage('Leaderboards')"),''),'Pacific County');
 fill('Driver',async()=>{
   const p=await online.call('GET','/players/'+id);
   const hide=online.player?.admin?'<br><small>Moderator</small><div class="row">'+btn('Hide this score',"hideScore('"+boardKeys[boardTab]+"','"+id+"')")+btn('Hide this driver',"hideScore('player','"+id+"')")+'</div>':'';
   return '<h2 class="gold">'+safe(p.name)+'</h2>'+totalLines(p)+hide
 })
}
// Moderators decide per career, because the garage is what looks wrong.
let reviewList=[];
function reviewScores(){
 panel('Scores to review','<p class="note">These careers hold more money, cars and parts than their winnings explain. Their scores stay off the boards until you approve them.</p><br><div id="onlineBox" aria-live="polite"><p class="note">Loading</p></div>'+bar(btn('Leaderboards',"openPage('Leaderboards')"),''),'Moderator');
 fill('Review',async()=>{
   const {waiting,rejected}=await online.call('GET','/admin/reviews');
   reviewList=[...waiting,...rejected];
   const card=(x,i)=>{
     const scores=(x.title?line('Beat Ray',x.title.days+' days · '+x.title.hp+' hp · '+models[x.title.car].name):'')+
       x.best.map((b,t)=>b?line(boardNames[t+1],seconds(b.cs)+' · '+b.hp+' hp · '+models[b.car].name):'').join('')+(x.earnings?line('Total earnings',money(x.earnings.money)):'');
     const no=i<waiting.length;
     return '<h3>'+safe(x.name)+'</h3>'+scores+line('Unexplained',x.surplus>=1e6?'Garage unreadable':money(x.surplus))+line('Career',x.races+' races · '+x.wins+' wins')+
       '<div class="row">'+btn('Approve','decideScore('+i+',true)',no)+(no?btn('Reject','decideScore('+i+',false)'):'')+'</div><br>'
   };
   return (waiting.length?waiting.map(card).join(''):'<p>Nothing to review.</p>')+
     (rejected.length?'<br><small>Rejected</small>'+rejected.map((x,i)=>card(x,i+waiting.length)).join(''):'')
 })
}
async function decideScore(i,approve){
 const x=reviewList[i];if(!x)return;
 try{await online.call('POST','/admin/review',{career:x.career,surplus:x.surplus,approve});openPage('Review')}
 catch(error){$('#onlineBox').innerHTML='<p class="note">'+safe(error.message)+'</p>'}
}
async function hideScore(what,id){
 try{await online.call('POST','/admin/hide',{what,id,hidden:true});openPage('Leaderboards')}
 catch(error){$('#onlineBox').innerHTML='<p class="note">'+safe(error.message)+'</p>'}
}

function account(){
 if(!online.signedIn)return signIn();
 panel('Profile','<div id="onlineBox"><p class="note">Loading</p></div>'+bar(btn('Leaderboards',"openPage('Leaderboards')"),btn('Sign out','signOut()')),online.status());
 fill('Account',async()=>{
   const [p,{careers}]=await Promise.all([online.call('GET','/me'),online.call('GET','/careers')]);
   online.rename(p);
   const old=careers.map(c=>line(c.races+' races · '+c.wins+' wins','Until '+new Date(c.until).toLocaleDateString())+btn('Download',"downloadOld('"+safe(c.id)+"')")).join('');
   const name='<label for="driverName">Display name</label><div class="customPrice"><input id="driverName" maxlength="16" autocomplete="off" value="'+safe(p.name)+'">'+btn('Save','saveName()')+'</div><p class="note" id="nameNote" role="status">3 to 16 letters or numbers. Everyone can see it.</p>';
   const unproven=online.unproven?'<p class="note">'+safe(online.unproven)+'</p>':'';
   return '<div class="grid"><div>'+name+(old?'<br><small>Replaced careers</small>'+old:'')+'</div><div>'+totalLines(p)+unproven+'<br>'+btn('Delete my account','deleteAsk()')+'</div></div>'
 })
}
async function saveName(){
 const note=$('#nameNote');
 try{const {name}=await online.call('PUT','/me',{name:$('#driverName').value});online.rename({...online.player,name});note.textContent='Saved.'}
 catch(error){note.textContent=error.message}
}
function deleteAsk(){
 panel('Delete your account?','<p>This erases your name, scores and online careers. The career you are playing stays in this browser as a guest career.</p><p class="note" id="deleteNote" role="status"></p>'+bar(btn('Cancel',"openPage('Account')"),btn('Delete my account','deleteAccount()',true)))
}
async function deleteAccount(){
 try{
   await online.call('DELETE','/me');
   const mine=state;online.forget();
   mine.career.id=newCareer().id;openCareer(mine)
 }catch(error){$('#deleteNote').textContent=error.message}
}

// The game makes a secret and shows the service only its fingerprint. The code
// from the sign-in window then unlocks the account for this copy of the game.
const text64=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
async function signIn(note=''){
 page='Account';signInKey=null;
 const draw=ready=>panel('Sign in','<p>Sign in with your free itch.io account to keep one career on every device and enter the leaderboards. The game never sees your password or email.</p><p>Only a career that starts while you are signed in can rank for the title.</p>'+
   '<label for="signCode">Code from the sign-in window, if the game asks for it</label><div class="customPrice"><input id="signCode" maxlength="8" autocomplete="off" spellcheck="false">'+btn('Use code',"useCode($('#signCode').value)")+'</div><p class="note" id="signNote" role="status">'+safe(note)+'</p>'+
   bar('<a class="note" target="_blank" rel="noopener" href="'+safe(online.address)+'/privacy">Privacy</a>',btn('Sign in with itch.io','openSignIn()',true,!ready)),'Leaderboards');
 draw(false);
 if(!globalThis.crypto?.subtle)return;
 const secret=text64(crypto.getRandomValues(new Uint8Array(32)));
 const claim=text64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret))));
 signInKey={secret,claim};
 if(page==='Account'&&!online.signedIn)draw(true)
}
function openSignIn(){
 if(!signInKey)return;
 const target=online.address+'/auth/start?claim='+signInKey.claim+'&origin='+encodeURIComponent(location.origin);
 const opened=window.open(target,'sunsetRunSignIn','popup,width=560,height=720');
 $('#signNote').textContent=opened?'Finish in the itch.io window.':'Your browser blocked the window. Allow pop-ups for this page and try again.'
}
async function useCode(code){
 if(!signInKey)return;
 const {secret}=signInKey;
 try{
   const got=await online.call('POST','/auth/claim',{secret,code:String(code)});
   signInKey=null;
   const guest=online.account?null:JSON.stringify(state);
   online.signIn(got.key,got.expires);
   await openAccount(false,guest)
 }catch(error){const note=$('#signNote');if(note)note.textContent=error.message}
}
window.addEventListener('message',e=>{
 if(online.address&&e.origin===new URL(online.address).origin&&e.data?.sunsetRun==='code')useCode(e.data.code)
});

const untouched=data=>!data.races&&!data.season.events.length&&data.season.year===1973&&data.cars.length===1&&data.cash===450;
// Settle which career this account plays. "returning" means the page just opened
// with a known account. "guest" holds the career played before signing in.
async function openAccount(returning,guest=null){
 try{
   online.rename(await online.call('GET','/me'));
   const answer=await online.call(returning?'GET':'POST',returning?'/career':'/career/take');
   if(returning&&!answer.device)return halt('device','This career is open on another device.');
   const theirs=answer.career,mine=online.player;
   if(guest!==null){
     const local=readCareer(guest);
     if(!theirs){
       // Nothing online yet, so the guest career moves into the account.
       if(untouched(local))local.career=newCareer();
       online.adopt(null);localStorage.removeItem(key);openCareer(local);await online.flush();return openPage('Account')
     }
     if(untouched(local))return useTheirs(theirs);
     return choose2(local,theirs,'guest')
   }
   if(!theirs||theirs.id===mine.career&&theirs.rev===mine.rev){if(mine.dirty)online.resume();if(!returning)closePage();return}
   if(!mine.dirty)return useTheirs(theirs);
   choose2(state,theirs,'account')
 }catch(error){
   online.problem(error);
   if(!returning)throw error
 }
}
function useTheirs(career){
 const data=readCareer(career.save);
 online.adopt(career);openCareer(data);
 if(current()&&!state.pending&&!state.ticketOpen&&!state.season.crown?.pending){page='Welcome';panel('Welcome back','<p>'+safe(online.name)+', your account career is loaded.</p>'+careerLines(state)+bar('',btn('Garage','closePage()',true)),'Account')}
}
const careerLines=c=>line('Date',nowDate(c.season).join(' ')+', '+c.season.year)+line('Cash',money(c.cash))+line('Cars',c.cars.length)+line('Wins',c.wins);
function choose2(local,theirs,from){
 choices={local,theirs,from};page='Choose';article.scrollTop=0;
 const remote=readCareer(theirs.save);
 panel('Choose a career','<p>Your account holds one career. The other one is kept, not mixed in.</p><div class="grid" id="careers2"><div><small>'+(from==='guest'?'Guest career in this browser':'Career in this browser')+'</small>'+careerLines(local)+btn('Play this one','pickCareer(true)',true)+'<p class="note">'+(from==='guest'?'It started as a guest, so its title will not rank. The account career stays in your profile for 30 days.':'The account career stays in your profile for 30 days if it is a different one.')+'</p></div><div><small>Career in your account</small>'+careerLines(remote)+btn('Play this one','pickCareer(false)',true)+'<p class="note">'+(from==='guest'?'Your guest career returns when you sign out.':'Download the career in this browser first if you want to keep it.')+'</p>'+btn('Download this browser’s career','downloadLocal()')+'</div></div>','Account',false)
}
async function pickCareer(mine){
 if(!choices)return;
 const {local,theirs,from}=choices;choices=null;
 if(!mine)return useTheirs(theirs);
 online.adopt(theirs);
 if(from==='guest')localStorage.removeItem(key);
 openCareer(local);await online.flush()
}
function downloadLocal(){if(choices)giveFile(JSON.stringify(choices.local))}
function halt(reason,message){online.problem(new online.Refused(409,{error:message,reason}))}
function showConflict(reason,message){
 if(race||launching)return;
 page='Conflict';article.scrollTop=0;
 const text=reason==='device'?'Your account is in use on another device or tab. This copy stopped saving to it. Playing here loads the latest saved career.':'Load the career stored in your account to go on. Download this one first if you want to keep it.';
 panel('Account not saving','<p>'+safe(message)+'</p><p>'+text+'</p><p class="note" id="conflictNote" role="status"></p>'+bar('<div class="row">'+btn('Sign out','signOut()')+btn('Download career','downloadCareer()')+'</div>',btn(reason==='device'?'Play here':'Load account career','loadTheirs()',true)),'Account',false)
}
async function loadTheirs(){
 try{
   const {career}=await online.call('POST','/career/take');
   if(career)useTheirs(career);else{online.resume();closePage()}
 }catch(error){$('#conflictNote').textContent=error.message}
}
async function signOut(){
 if(online.signedIn&&!online.halted)await online.flush();
 if(online.signedIn)await online.call('DELETE','/session').catch(()=>{});
 online.forget();localStorage.removeItem('sunsetRun.account');
 let guest=null;
 try{guest=readCareer(localStorage.getItem(key))}catch{}
 openCareer(guest||stock());if(current()&&!state.pending)closePage()
}

// Files work for everyone, with or without an account.
function careerFiles(){return '<div class="stat"><span>Career file</span><div class="row">'+btn('Download','downloadCareer()')+btn('Load','loadCareer()')+'</div></div><p class="note" id="fileNote" role="status"></p>'}
function giveFile(text){
 const link=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
 link.href=url;link.download='sunset-run-career.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),10000)
}
function downloadCareer(){giveFile(JSON.stringify(state))}
async function downloadOld(id){try{giveFile((await online.call('GET','/careers/'+id)).save)}catch(error){$('#nameNote').textContent=error.message}}
function loadCareer(){
 const input=document.createElement('input');input.type='file';input.accept='.json,application/json';
 input.onchange=async()=>{
   try{
     const data=readCareer(await input.files[0].text());
     choices={file:data};page='Load';
     panel('Load this career?',careerLines(data)+'<p>It replaces the career you are playing now.</p>'+bar(btn('Cancel',"openPage('Settings')"),btn('Load career','useFile()',true)),'Settings')
   }catch{$('#fileNote').textContent='This file is not a Sunset Run career.'}
 };
 input.click()
}
function useFile(){if(choices?.file){const {file}=choices;choices=null;openCareer(file);if(current()&&!state.pending&&!state.ticketOpen)closePage()}}
